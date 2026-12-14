import { useState } from 'react';
import { Bot, MapPin, Mic, X } from 'lucide-react';
import { GoogleMapsExplorerPanel } from './GoogleMapsExplorerPanel';
import { GeminiChatPanel } from './GeminiChatPanel';
import { AudioTranscribePanel } from './AudioTranscribePanel';

export type StudioTabId = 'maps' | 'chat' | 'transcribe';

interface FeatureStudioModalProps {
  initialTab?: StudioTabId;
  onClose: () => void;
}

const TABS: { id: StudioTabId; label: string; icon: typeof MapPin }[] = [
  { id: 'maps', label: 'Google Maps & Data', icon: MapPin },
  { id: 'chat', label: 'Gemini Chat', icon: Bot },
  { id: 'transcribe', label: 'Transcribe Audio', icon: Mic },
];

export function FeatureStudioModal({
  initialTab = 'maps',
  onClose,
}: FeatureStudioModalProps) {
  const [activeTab, setActiveTab] = useState<StudioTabId>(initialTab);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-2 sm:p-4 overflow-hidden pointer-events-auto select-text touch-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Google Maps and Gemini Studio"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        } else {
          e.stopPropagation();
        }
      }}
    >
      <div className="w-full max-w-6xl max-h-[94dvh] flex flex-col rounded-2xl bg-slate-950 border border-slate-700 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-slate-900 shrink-0">
          <div>
            <h2 className="font-display text-base sm:text-xl text-amber-300 leading-tight">
              Kathmandu Explorer · Maps & Gemini Hub
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Real-world Google Maps & Places, Grounded Q&A, Gemini Chatbot, and Speech Transcription
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI and Maps Hub"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 px-3 sm:px-4 py-2 bg-slate-900 border-b border-slate-800 shrink-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 touch-auto">
          {activeTab === 'maps' && <GoogleMapsExplorerPanel />}
          {activeTab === 'chat' && <GeminiChatPanel />}
          {activeTab === 'transcribe' && <AudioTranscribePanel />}
        </div>
      </div>
    </div>
  );
}
