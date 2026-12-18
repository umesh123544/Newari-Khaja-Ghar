import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileAudio,
  Loader2,
  Mic,
  MicOff,
  Radio,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

type TranscribeMode = 'live' | 'upload';

function float32PcmToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function AudioTranscribePanel() {
  const [mode, setMode] = useState<TranscribeMode>('live');

  // Shared transcript output
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Live streaming state (refs used inside audio callback to prevent stale closures)
  const [liveActive, setLiveActive] = useState(false);
  const [liveConnecting, setLiveConnecting] = useState(false);
  const liveActiveRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Pre-recorded / Upload state
  const [clipRecording, setClipRecording] = useState(false);
  const [transcribingClip, setTranscribingClip] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const clipStreamRef = useRef<MediaStream | null>(null);

  const stopLiveSession = useCallback(() => {
    liveActiveRef.current = false;
    setLiveActive(false);
    setLiveConnecting(false);
    setInterimTranscript('');

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, []);

  const stopClipRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setClipRecording(false);
  }, []);

  useEffect(() => {
    return () => {
      stopLiveSession();
      if (clipStreamRef.current) {
        clipStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [stopLiveSession]);

  const startLiveSession = async () => {
    if (liveActiveRef.current || liveConnecting) return;
    setError(null);
    setLiveConnecting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/api/transcribe-live`);
      wsRef.current = ws;

      const audioCtx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(audioCtx.destination);

      processor.onaudioprocess = (ev) => {
        if (!liveActiveRef.current) return;
        const socket = wsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;
        const pcmBase64 = float32PcmToBase64(ev.inputBuffer.getChannelData(0));
        socket.send(JSON.stringify({ audio: pcmBase64 }));
      };

      ws.onopen = () => {
        liveActiveRef.current = true;
        setLiveConnecting(false);
        setLiveActive(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            interimTranscript?: string;
            transcript?: string;
            error?: string;
          };
          if (msg.error) {
            setError(msg.error);
            stopLiveSession();
            return;
          }
          if (msg.interimTranscript) {
            setInterimTranscript(msg.interimTranscript);
          }
          if (msg.transcript) {
            setInterimTranscript('');
            setFinalTranscript((prev) =>
              prev ? `${prev.trimEnd()} ${msg.transcript!.trim()}` : msg.transcript!.trim()
            );
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onerror = () => {
        setError('Live transcription WebSocket connection failed.');
        stopLiveSession();
      };

      ws.onclose = () => {
        if (liveActiveRef.current) {
          stopLiveSession();
        }
      };
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Microphone access denied or unavailable for live transcription.'
      );
      stopLiveSession();
    }
  };

  const transcribeBlobOrBuffer = async (buffer: ArrayBuffer, mimeType: string, label: string) => {
    setTranscribingClip(true);
    setSelectedFileName(label);
    setError(null);

    try {
      const audioBase64 = arrayBufferToBase64(buffer);
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
        }),
      });
      const data = await safeParseJsonResponse<{ text?: string; error?: string }>(res);
      if (!res.ok || !data) {
        setError(
          data?.error ||
            'Audio transcription AI server is currently unavailable. Try again later or play the 3D city offline.'
        );
        return;
      }

      const text = (data.text || '').trim();
      if (!text) {
        setError('No speech detected in the audio.');
        return;
      }

      setFinalTranscript((prev) => (prev ? `${prev}\n\n${text}` : text));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error transcribing audio.');
    } finally {
      setTranscribingClip(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 14 * 1024 * 1024) {
      setError('Audio file exceeds 14 MB limit. Please choose a shorter clip.');
      return;
    }
    const buffer = await file.arrayBuffer();
    await transcribeBlobOrBuffer(buffer, file.type || 'audio/mp3', file.name);
    e.target.value = '';
  };

  const startClipRecording = async () => {
    if (clipRecording || transcribingClip) return;
    setError(null);
    recordedChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      clipStreamRef.current = stream;

      const mimeCandidate = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeCandidate
        ? new MediaRecorder(stream, { mimeType: mimeCandidate })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        clipStreamRef.current = null;
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recordedChunksRef.current, { type: mime });
        void blob.arrayBuffer().then((buf) => transcribeBlobOrBuffer(buf, mime, 'Mic Recording'));
      };

      recorder.start();
      setClipRecording(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Microphone permission denied or unavailable.'
      );
    }
  };

  const handleCopy = async () => {
    const full = [finalTranscript, interimTranscript].filter(Boolean).join(' ').trim();
    if (!full) return;
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex flex-col gap-3 select-text touch-auto">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 bg-slate-900 border border-slate-700 p-1.5 rounded-xl">
        <button
          type="button"
          onClick={() => {
            setMode('live');
          }}
          className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            mode === 'live'
              ? 'bg-amber-500 text-slate-950'
              : 'bg-transparent hover:bg-slate-800 text-slate-300'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>Live Microphone (gemini-3.5-transcribe-live)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            stopLiveSession();
            setMode('upload');
          }}
          className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            mode === 'upload'
              ? 'bg-amber-500 text-slate-950'
              : 'bg-transparent hover:bg-slate-800 text-slate-300'
          }`}
        >
          <FileAudio className="w-4 h-4" />
          <span>Audio File / Clip (gemini-3.5-transcribe)</span>
        </button>
      </div>

      {/* Controls Box */}
      {mode === 'live' ? (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-white">Real-Time Speech-to-Text</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Speaks directly to Gemini Live transcription (Nepali, English, & multilingual auto-detect).
            </p>
          </div>

          {!liveActive ? (
            <button
              type="button"
              disabled={liveConnecting}
              onClick={() => void startLiveSession()}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              {liveConnecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connecting Mic...</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>Start Live Mic</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopLiveSession}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <MicOff className="w-4 h-4" />
              <span>Stop Listening</span>
            </button>
          )}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-white">Record Clip or Upload Audio</p>
            <p className="text-xs text-slate-400 mt-0.5">
              {selectedFileName
                ? `Last input: ${selectedFileName}`
                : 'Supports MP3, WAV, WebM, M4A, OGG, FLAC (up to 14 MB).'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!clipRecording ? (
              <button
                type="button"
                disabled={transcribingClip}
                onClick={() => void startClipRecording()}
                className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>Record Clip</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopClipRecording}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Stop & Transcribe</span>
              </button>
            )}

            <label className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Upload Audio</span>
              <input
                type="file"
                accept="audio/*"
                disabled={transcribingClip || clipRecording}
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      )}

      {error && (
        <div className="px-3 py-2 rounded-xl bg-rose-950 border border-rose-700 text-rose-200 text-xs">
          {error}
        </div>
      )}

      {/* Transcript Output Panel */}
      <div className="rounded-xl bg-slate-900 border border-slate-700 flex flex-col">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Transcript
            </span>
            {liveActive && (
              <span className="text-[11px] font-bold text-emerald-300">● Listening</span>
            )}
            {transcribingClip && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                <Loader2 className="w-3 h-3 animate-spin" />
                Transcribing...
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!finalTranscript && !interimTranscript}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFinalTranscript('');
                setInterimTranscript('');
                setError(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="min-h-[220px] max-h-[320px] overflow-y-auto p-3.5 text-sm leading-relaxed text-slate-100 whitespace-pre-wrap">
          {finalTranscript || interimTranscript ? (
            <>
              <span>{finalTranscript}</span>
              {interimTranscript && (
                <span className="text-amber-300/80 italic">
                  {finalTranscript ? ` ${interimTranscript}` : interimTranscript}
                </span>
              )}
            </>
          ) : (
            <span className="text-slate-500 text-xs">
              Transcribed speech will appear here...
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
