import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type LiveServerMessage,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
const MAX_CACHE_ENTRIES = 180;
const ttsCache = new Map<string, string>();
const unaryTtsCooldownUntil = new Map<string, number>();

const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsAi = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function setCachedTts(key: string, audioBase64: string) {
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, audioBase64);
}

function pcm24kToWavBase64(pcmChunks: Buffer[]): string {
  const pcm = Buffer.concat(pcmChunks);
  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString('base64');
}

async function synthesizeWithGeminiLive(
  text: string,
  voiceName: string,
  style: string
): Promise<string> {
  if (!ttsAi) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  const pcmChunks: Buffer[] = [];
  let settled = false;
  let sessionRef: {
    sendClientContent: (params: unknown) => void;
    close: () => void;
  } | null = null;

  return new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        sessionRef?.close();
      } catch {
        // ignore
      }
      if (pcmChunks.length > 0) {
        resolve(pcm24kToWavBase64(pcmChunks));
      } else {
        reject(new Error('Gemini Live voice timed out.'));
      }
    }, 9000);

    const finishSuccess = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try {
        sessionRef?.close();
      } catch {
        // ignore
      }
      if (pcmChunks.length === 0) {
        reject(new Error('Gemini Live returned empty audio.'));
        return;
      }
      resolve(pcm24kToWavBase64(pcmChunks));
    };

    const finishError = (err: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try {
        sessionRef?.close();
      } catch {
        // ignore
      }
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    ttsAi.live
      .connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          systemInstruction:
            `You are a native Nepali voice actor from Kathmandu. Vocal style: ${style}. Pronounce Devanagari Nepali words clearly, naturally, and expressively at a normal conversational pace. Read aloud ONLY the exact phrase provided by the user verbatim—never translate, answer, or add any extra words.`,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const parts = message.serverContent?.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                pcmChunks.push(Buffer.from(part.inlineData.data, 'base64'));
              }
            }
            if (message.serverContent?.turnComplete) {
              finishSuccess();
            }
          },
          onerror: (e: unknown) => {
            finishError(e);
          },
          onclose: () => {
            if (!settled && pcmChunks.length > 0) {
              finishSuccess();
            }
          },
        },
      })
      .then((session) => {
        sessionRef = session as unknown as typeof sessionRef;
        if (settled) {
          try {
            session.close();
          } catch {
            // ignore
          }
          return;
        }
        session.sendClientContent({
          turns: [
            {
              role: 'user',
              parts: [
                {
                  text: `Read aloud ONLY this exact Nepali text verbatim (no greeting, no reply, no extra words): ${text}`,
                },
              ],
            },
          ],
          turnComplete: true,
        });
      })
      .catch(finishError);
  });
}

function extractGeminiError(err: unknown, fallback: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : fallback;
  console.error('[Gemini Server Error]', raw);
  const status =
    raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')
      ? 429
      : raw.includes('403') || raw.includes('PERMISSION_DENIED')
      ? 403
      : raw.includes('400') || raw.includes('INVALID_ARGUMENT')
      ? 400
      : raw.includes('503') || raw.includes('UNAVAILABLE')
      ? 503
      : 500;
  if (status === 503) return { status, message: 'AI service temporarily busy. Please try again shortly.' };
  if (status === 429) return { status, message: `AI rate limit reached (429): ${raw.slice(0, 180)}` };
  if (status === 403) return { status, message: 'Check GEMINI_API_KEY in Settings > Secrets.' };
  if (status === 400) return { status, message: `Invalid AI request: ${raw.slice(0, 180)}` };
  return { status, message: fallback };
}

async function withTransientRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === retries) break;
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/tts', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      text?: unknown;
      voiceName?: unknown;
      style?: unknown;
    };

    const cleanedInput = typeof body.text === 'string'
      ? body.text
          .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
          .replace(/[•|]+/g, ', ')
          .replace(/\s+/g, ' ')
          .trim()
      : '';
    if (!cleanedInput || cleanedInput.length > 360) {
      res.status(400).json({ error: 'Invalid text for speech synthesis.' });
      return;
    }
    const rawText = cleanedInput;

    const requestedVoice = typeof body.voiceName === 'string' ? body.voiceName : 'Charon';
    const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Charon';
    const style =
      typeof body.style === 'string' && body.style.trim().length > 0
        ? body.style.trim().slice(0, 200)
        : 'Clear, expressive native Kathmandu Nepali voice reading Devanagari text naturally with crisp pronunciation.';

    const cacheKey = `${voiceName}::${style}::${rawText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
      return;
    }

    if (!process.env.GEMINI_API_KEY || !ttsAi) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    let lastErr: unknown = null;
    const now = Date.now();
    for (const ttsModel of ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const) {
      if ((unaryTtsCooldownUntil.get(ttsModel) ?? 0) > now) {
        continue;
      }
      try {
        const response = await withTransientRetry(() =>
          ttsAi.models.generateContent({
            model: ttsModel,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: rawText,
                    speechMetadata: {
                      style,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          })
        );

        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

        if (base64Audio) {
          setCachedTts(cacheKey, base64Audio);
          res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', cached: false });
          return;
        }
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
          unaryTtsCooldownUntil.set(ttsModel, Date.now() + 180_000);
        }
      }
    }

    try {
      const liveWavBase64 = await synthesizeWithGeminiLive(rawText, voiceName, style);
      setCachedTts(cacheKey, liveWavBase64);
      res.json({ audioBase64: liveWavBase64, mimeType: 'audio/wav', cached: false });
      return;
    } catch (liveErr) {
      const { status, message } = extractGeminiError(
        liveErr ?? lastErr,
        'Failed to generate AI voice audio.'
      );
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/radio-news', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY || !ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      day?: unknown;
      shopLevel?: unknown;
      topicSeed?: unknown;
    };
    const day = typeof body.day === 'number' ? body.day : 1;
    const shopLevel = typeof body.shopLevel === 'number' ? body.shopLevel : 1;
    const topicSeed =
      typeof body.topicSeed === 'number' ? body.topicSeed : Math.floor(Math.random() * 100);

    try {
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents:
            `Generate 1 short, authentic Nepali Radio Nepal Samachar bulletin (max 190 characters in Devanagari) suitable for listening at a Kathmandu Newari Khaja Ghar on Day ${day}, Shop Level ${shopLevel}. Topic variation #${topicSeed}: pick one varied local angle such as Kathmandu Valley weather, Ason/Indrachowk bazaar rush, Sajha bus/road traffic, Bhaktapur Juju Dhau demand, or growing craze for fresh Newari Yomari/Choila/Bara. Start naturally with "रेडियो समाचार:" and end cleanly. Return JSON with "nepali" (Devanagari) and "roman" (concise Roman Nepali translation).`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                nepali: { type: Type.STRING },
                roman: { type: Type.STRING },
              },
              required: ['nepali', 'roman'],
            },
          },
        })
      );

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as { nepali?: string; roman?: string };
      if (!parsed.nepali || !parsed.roman) {
        res.status(502).json({ error: 'Radio news model returned incomplete bulletin.' });
        return;
      }

      res.json({
        nepali: parsed.nepali.trim().slice(0, 240),
        roman: parsed.roman.trim().slice(0, 240),
      });
    } catch (err) {
      const { status, message } = extractGeminiError(
        err,
        'Failed to generate radio news bulletin.'
      );
      res.status(status).json({ error: message });
    }
  });

  const resolveShareOrigin = (req: Request): string => {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    if (typeof host === 'string' && host.length > 0) {
      const cleanHost = host.split(',')[0].trim();
      const isLocal = cleanHost.startsWith('localhost') || cleanHost.startsWith('127.0.0.1');
      if (!isLocal) {
        const forwardedProto = req.headers['x-forwarded-proto'];
        const proto =
          typeof forwardedProto === 'string' && forwardedProto.length > 0
            ? forwardedProto.split(',')[0].trim()
            : 'https';
        return `${proto}://${cleanHost}`;
      }
    }
    if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
    return '';
  };

  const rewriteShareMeta = (html: string, origin: string): string => {
    if (!origin) return html;
    return html
      .replaceAll(
        'https://ais-pre-uphxambgkgpztvw4xosz3f-593734341288.asia-southeast1.run.app/og-share-card.jpg',
        `${origin}/og-share-card.jpg`
      )
      .replaceAll(
        'https://ais-pre-uphxambgkgpztvw4xosz3f-593734341288.asia-southeast1.run.app/',
        `${origin}/`
      );
  };

  const isProduction =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });

    app.get(['/', '/index.html'], async (req: Request, res: Response, next) => {
      try {
        const rawHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res
          .status(200)
          .set({ 'Content-Type': 'text/html' })
          .send(rewriteShareMeta(transformed, resolveShareOrigin(req)));
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    const rawIndexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');

    const sendResolvedHtml = (req: Request, res: Response) => {
      res.type('html').send(rewriteShareMeta(rawIndexHtml, resolveShareOrigin(req)));
    };

    app.get(['/', '/index.html'], sendResolvedHtml);
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('og-share-card.jpg') || filePath.endsWith('.png')) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    app.use(sendResolvedHtml);
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Newari Khaja Ghar server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
