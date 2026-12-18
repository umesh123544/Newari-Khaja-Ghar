import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, RotateCcw, Send, Sparkles, User } from 'lucide-react';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  model?: string;
}

interface PersonaPreset {
  id: string;
  label: string;
  instruction: string;
}

const PERSONA_PRESETS: PersonaPreset[] = [
  {
    id: 'guide',
    label: 'Kathmandu Guide',
    instruction:
      'You are an enthusiastic local Kathmandu City guide. Help the user with Nepal travel, Kathmandu, Pokhara, Bhaktapur, Chitwan, Nagarkot, local culture, and gameplay exploration tips.',
  },
  {
    id: 'chef',
    label: 'Newari Khaja Chef',
    instruction:
      'You are a master Newari Khaja Ghar chef in Ason, Kathmandu. Explain authentic dishes like Yomari, Choila, Bara, Chatamari, Samay Baji, and Juju Dhau with ingredients and cultural context.',
  },
  {
    id: 'translator',
    label: 'Nepali Language Buddy',
    instruction:
      'You are a friendly Nepali-English language tutor. Translate phrases into natural spoken Nepali (both Devanagari and Roman Nepali) and explain pronunciation clearly.',
  },
];

const QUICK_PROMPTS = [
  'What is in a traditional Newari Samay Baji platter?',
  'Plan a 1-day sightseeing loop in Kathmandu & Bhaktapur',
  'Teach me 5 useful Nepali phrases for street shopping',
];

export function GeminiChatPanel() {
  const [model, setModel] = useState<'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'>(
    'gemini-4-hydrogen'
  );
  const [personaId, setPersonaId] = useState<string>('guide');
  const [systemInstruction, setSystemInstruction] = useState<string>(
    PERSONA_PRESETS[0].instruction
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSelectPersona = (preset: PersonaPreset) => {
    setPersonaId(preset.id);
    setSystemInstruction(preset.instruction);
  };

  const handleSend = async (textOverride?: string) => {
    const promptText = (textOverride ?? input).trim();
    if (!promptText || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: promptText,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          systemInstruction,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = await safeParseJsonResponse<{ text?: string; model?: string; error?: string }>(
        res
      );
      if (!res.ok || !data) {
        setError(
          data?.error ||
            'AI chat backend is unavailable on this host. Full 3D Kathmandu City gameplay works normally.'
        );
        return;
      }

      const replyText = (data.text || '').trim();
      if (!replyText) {
        setError('Gemini returned an empty response.');
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: replyText,
          model: data.model || model,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error sending message.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 h-[520px] sm:h-[540px] select-text touch-auto">
      {/* Top Controls: Model + Persona + Clear */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-slate-700 rounded-xl p-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {PERSONA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPersona(p)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                personaId === p.id
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={model}
            onChange={(e) =>
              setModel(e.target.value as 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite')
            }
            aria-label="Gemini chat model"
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-cyan-200 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            <option value="gemini-4-hydrogen">gemini-4-hydrogen (Balanced)</option>
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast)</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Scrollable Conversation Thread */}
      <div className="flex-1 min-h-0 overflow-y-auto rounded-xl bg-slate-900 border border-slate-700 p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 gap-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-800 border border-amber-500/40 flex items-center justify-center text-amber-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Gemini Conversation Assistant</p>
              <p className="text-xs text-slate-400 mt-1 max-w-md">
                Ask anything about Kathmandu Valley, Newari food, Nepali phrases, or sightseeing routes.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 max-w-lg">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void handleSend(qp)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-cyan-200 cursor-pointer"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                    isUser
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-950 border border-slate-700 text-slate-100'
                  }`}
                >
                  {msg.text}
                </div>

                {isUser && (
                  <div className="w-7 h-7 rounded-lg bg-cyan-600/25 border border-cyan-400/40 flex items-center justify-center text-cyan-200 shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-amber-300">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Thinking...</span>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl bg-rose-950 border border-rose-700 text-rose-200 text-xs shrink-0">
          {error}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message Gemini..."
          className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white select-text touch-auto"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer inline-flex items-center gap-1.5 shrink-0"
        >
          <Send className="w-4 h-4" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
