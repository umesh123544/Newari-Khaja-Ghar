import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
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
const MAX_CACHE_ENTRIES = 420;
const DISK_CACHE_DIR = path.resolve(__dirname, '.tts-cache');
const ttsCache = new Map<string, string>();
const ttsInFlight = new Map<string, Promise<string>>();
const unaryTtsCooldownUntil = new Map<string, number>();

try {
  fs.mkdirSync(DISK_CACHE_DIR, { recursive: true });
} catch {
  // Ignore if filesystem is read-only
}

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

const liveAi = geminiApiKey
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

function getCacheFilePath(key: string): string {
  const hash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 32);
  return path.join(DISK_CACHE_DIR, `${hash}.b64`);
}

function getCachedTts(key: string): string | undefined {
  const mem = ttsCache.get(key);
  if (mem) {
    // Refresh LRU order
    ttsCache.delete(key);
    ttsCache.set(key, mem);
    return mem;
  }
  try {
    const filePath = getCacheFilePath(key);
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf-8').trim();
      if (data.length > 64) {
        setMemoryCachedTts(key, data);
        return data;
      }
    }
  } catch {
    // ignore disk read errors
  }
  return undefined;
}

function setMemoryCachedTts(key: string, audioBase64: string) {
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, audioBase64);
}

function setCachedTts(key: string, audioBase64: string) {
  setMemoryCachedTts(key, audioBase64);
  try {
    const filePath = getCacheFilePath(key);
    fs.writeFile(filePath, audioBase64, 'utf-8', () => {});
  } catch {
    // ignore disk write errors
  }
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
      reject(new Error('Gemini Live voice timed out.'));
    }, 11000);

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

async function withTransientRetry<T>(
  fn: () => Promise<T>,
  retries = 2,
  retryOn429 = false
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      const is503 = msg.includes('503') || msg.includes('UNAVAILABLE');
      const is429 = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
      if ((!is503 && !(retryOn429 && is429)) || attempt === retries) break;
      const delayMs = is429 ? 950 * (attempt + 1) : 450 * (attempt + 1);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

async function synthesizeTtsAudio(
  rawText: string,
  voiceName: string,
  style: string,
  cacheKey: string
): Promise<string> {
  const existing = ttsInFlight.get(cacheKey);
  if (existing) return existing;

  const task = (async () => {
    let lastErr: unknown = null;
    const now = Date.now();
    for (const ttsModel of ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const) {
      if ((unaryTtsCooldownUntil.get(ttsModel) ?? 0) > now) {
        continue;
      }
      try {
        const response = await withTransientRetry(
          () =>
            ttsAi!.models.generateContent({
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
            }),
          1,
          true
        );

        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

        if (base64Audio) {
          setCachedTts(cacheKey, base64Audio);
          return base64Audio;
        }
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
          unaryTtsCooldownUntil.set(ttsModel, Date.now() + 20_000);
        }
      }
    }

    try {
      const liveWavBase64 = await synthesizeWithGeminiLive(rawText, voiceName, style);
      setCachedTts(cacheKey, liveWavBase64);
      return liveWavBase64;
    } catch (liveErr) {
      throw liveErr ?? lastErr ?? new Error('Failed to generate AI voice audio.');
    }
  })().finally(() => {
    ttsInFlight.delete(cacheKey);
  });

  ttsInFlight.set(cacheKey, task);
  return task;
}

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);

  // Scoped higher body limit for pre-recorded/uploaded audio transcription
  app.post('/api/transcribe', express.json({ limit: '20mb' }), async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY || !ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      audioBase64?: unknown;
      mimeType?: unknown;
      prompt?: unknown;
    };

    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : '';
    const allowedMimes = new Set([
      'audio/mp3',
      'audio/mpeg',
      'audio/wav',
      'audio/x-wav',
      'audio/webm',
      'audio/ogg',
      'audio/mp4',
      'audio/aac',
      'audio/flac',
      'audio/x-m4a',
      'audio/m4a',
    ]);
    const mimeType = allowedMimes.has(rawMime) ? rawMime : 'audio/webm';
    const promptText =
      typeof body.prompt === 'string' && body.prompt.trim().length > 0
        ? body.prompt.trim().slice(0, 300)
        : 'Transcribe this audio accurately with proper punctuation. Preserve Nepali (Devanagari or Roman) and English words naturally.';

    if (!audioBase64 || audioBase64.length < 32) {
      res.status(400).json({ error: 'Please provide a valid audio clip to transcribe.' });
      return;
    }

    try {
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioBase64,
                },
              },
              { text: promptText },
            ],
          },
        })
      );

      res.json({ text: (response.text ?? '').trim() });
    } catch (err) {
      const { status, message } = extractGeminiError(
        err,
        'Failed to transcribe audio.'
      );
      res.status(status).json({ error: message });
    }
  });

  app.use(express.json({ limit: '512kb' }));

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
    const cached = getCachedTts(cacheKey);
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

    try {
      const base64Audio = await synthesizeTtsAudio(rawText, voiceName, style, cacheKey);
      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', cached: false });
    } catch (err) {
      const { status, message } = extractGeminiError(
        err,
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

  app.post('/api/maps-grounding', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY || !ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      query?: unknown;
      latitude?: unknown;
      longitude?: unknown;
    };

    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 500) : '';
    if (!query) {
      res.status(400).json({ error: 'Please enter a place or location question.' });
      return;
    }

    const lat = typeof body.latitude === 'number' && Number.isFinite(body.latitude) ? body.latitude : null;
    const lng = typeof body.longitude === 'number' && Number.isFinite(body.longitude) ? body.longitude : null;
    const hasLatLng =
      lat !== null &&
      lng !== null &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180;

    try {
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: query,
          config: {
            tools: [{ googleMaps: {} }],
            ...(hasLatLng
              ? {
                  toolConfig: {
                    retrievalConfig: {
                      latLng: {
                        latitude: lat,
                        longitude: lng,
                      },
                    },
                  },
                }
              : {}),
          },
        })
      );

      interface ReviewSnippetOut {
        text?: string;
        uri?: string;
      }

      interface GroundedPlaceOut {
        title: string;
        uri: string;
        placeId?: string;
        reviewSnippets: ReviewSnippetOut[];
      }

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const places: GroundedPlaceOut[] = [];

      for (const chunk of chunks as Array<{
        maps?: {
          uri?: string;
          title?: string;
          placeId?: string;
          placeAnswerSources?: {
            reviewSnippets?: Array<{
              uri?: string;
              reviewUri?: string;
              text?: string;
              snippet?: string;
            }>;
          };
        };
      }>) {
        const m = chunk?.maps;
        if (!m?.uri) continue;
        if (seenUris.has(m.uri)) continue;
        seenUris.add(m.uri);

        const rawSnippets = m.placeAnswerSources?.reviewSnippets ?? [];
        const reviewSnippets: ReviewSnippetOut[] = rawSnippets
          .map((s) => ({
            text: typeof s.text === 'string' ? s.text : typeof s.snippet === 'string' ? s.snippet : undefined,
            uri: typeof s.uri === 'string' ? s.uri : typeof s.reviewUri === 'string' ? s.reviewUri : undefined,
          }))
          .filter((s) => Boolean(s.text || s.uri));

        places.push({
          title: m.title || 'View on Google Maps',
          uri: m.uri,
          placeId: m.placeId,
          reviewSnippets,
        });
      }

      res.json({
        text: (response.text ?? '').trim(),
        places,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(
        err,
        'Failed to fetch Google Maps grounded response.'
      );
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY || !ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      messages?: unknown;
      model?: unknown;
      systemInstruction?: unknown;
    };

    const allowedChatModels = new Set(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
    const selectedModel =
      typeof body.model === 'string' && allowedChatModels.has(body.model)
        ? body.model
        : 'gemini-4-hydrogen';

    const systemInstruction =
      typeof body.systemInstruction === 'string' && body.systemInstruction.trim().length > 0
        ? body.systemInstruction.trim().slice(0, 1200)
        : 'You are a friendly, knowledgeable Nepal & Kathmandu City companion. Help players explore Kathmandu, Pokhara, Bhaktapur, Chitwan, Nagarkot, Newari cuisine, culture, and gameplay tips clearly and concisely.';

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Please send at least one chat message.' });
      return;
    }

    const contents = body.messages
      .slice(-40)
      .map((item) => {
        const m = (item ?? {}) as { role?: unknown; text?: unknown };
        const text = typeof m.text === 'string' ? m.text.trim().slice(0, 4000) : '';
        if (!text) return null;
        return {
          role: m.role === 'model' ? ('model' as const) : ('user' as const),
          parts: [{ text }],
        };
      })
      .filter((x): x is { role: 'user' | 'model'; parts: { text: string }[] } => x !== null);

    if (contents.length === 0) {
      res.status(400).json({ error: 'Chat message cannot be empty.' });
      return;
    }

    try {
      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents,
          config: {
            systemInstruction,
          },
        })
      );

      res.json({
        text: (response.text ?? '').trim(),
        model: selectedModel,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(
        err,
        'Failed to generate chat response.'
      );
      res.status(status).json({ error: message });
    }
  });

  // Live microphone speech-to-text WebSocket bridge (gemini-3.5-transcribe-live)
  // Use noServer: true so non-/api/transcribe-live upgrades (such as Vite's client socket) are not aborted.
  const transcribeWss = new WebSocketServer({ noServer: true });
  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/api/transcribe-live') {
      transcribeWss.handleUpgrade(req, socket, head, (ws) => {
        transcribeWss.emit('connection', ws, req);
      });
    }
  });

  transcribeWss.on('connection', (clientWs: WebSocket) => {
    if (!process.env.GEMINI_API_KEY || !liveAi) {
      clientWs.send(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
        })
      );
      clientWs.close();
      return;
    }

    let closed = false;
    let sessionRef: {
      sendRealtimeInput: (input: { audio: { data: string; mimeType: string } }) => void;
      close: () => void;
    } | null = null;
    const pendingAudioChunks: string[] = [];

    const sendSafe = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    liveAi.live
      .connect({
        model: 'gemini-3.5-transcribe-live',
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {
            languageCodes: [],
          },
        },
        callbacks: {
          onopen: () => {
            sendSafe({ ready: true });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent as
              | {
                  interimInputTranscription?: { text?: string };
                  inputTranscription?: { text?: string };
                }
              | undefined;
            if (content?.interimInputTranscription?.text) {
              sendSafe({ interimTranscript: content.interimInputTranscription.text });
            }
            if (content?.inputTranscription?.text) {
              sendSafe({ transcript: content.inputTranscription.text });
            }
          },
          onerror: (err: unknown) => {
            const { message } = extractGeminiError(
              err,
              'Live transcription connection error.'
            );
            sendSafe({ error: message });
          },
          onclose: () => {
            if (!closed) {
              closed = true;
              sendSafe({ closed: true });
            }
          },
        },
      })
      .then((session) => {
        if (closed) {
          try {
            session.close();
          } catch {
            // ignore
          }
          return;
        }
        sessionRef = session as unknown as typeof sessionRef;
        while (pendingAudioChunks.length > 0 && sessionRef) {
          const chunk = pendingAudioChunks.shift()!;
          sessionRef.sendRealtimeInput({
            audio: { data: chunk, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      })
      .catch((err: unknown) => {
        const { message } = extractGeminiError(
          err,
          'Could not connect to live transcription model.'
        );
        sendSafe({ error: message });
        clientWs.close();
      });

    clientWs.on('message', (data) => {
      try {
        const parsed = JSON.parse(data.toString()) as { audio?: unknown };
        if (typeof parsed.audio !== 'string' || !parsed.audio) return;
        if (sessionRef) {
          sessionRef.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (pendingAudioChunks.length < 32) {
          pendingAudioChunks.push(parsed.audio);
        }
      } catch {
        // ignore malformed client frame
      }
    });

    clientWs.on('close', () => {
      closed = true;
      try {
        sessionRef?.close();
      } catch {
        // ignore
      }
      sessionRef = null;
    });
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
    // Self-unregister any leftover vite-plugin-pwa dev service worker from earlier dev runs
    app.get('/dev-sw.js', (_req: Request, res: Response) => {
      res
        .status(200)
        .set({
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        })
        .send(
          `self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',()=>{self.registration.unregister().catch(()=>{});});`
        );
    });

    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled ? { server: httpServer } : false,
        ws: { server: httpServer },
        allowedHosts: true,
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
