interface PauseModalProps {
  playerName?: string;
  cash: number;
  day: number;
  onResume: () => void;
  onTeleportHome: () => void;
  onOpenSettings?: () => void;
  onOpenStudio?: () => void;
  onExitToTitle: () => void;
  onResetProgress: () => void;
}

export function PauseModal({
  playerName = 'आरव · Hero',
  cash,
  day,
  onResume,
  onTeleportHome,
  onOpenSettings,
  onOpenStudio,
  onExitToTitle,
  onResetProgress,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
    >
      <div className="w-full max-w-md max-h-[94%] overflow-hidden rounded-2xl bg-[#fbf6ee] border-2 border-[#d5ba91] text-[#2b1810] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#dfd0b4] bg-[#f3e7d1]">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg text-[#4a2a14] font-extrabold leading-tight truncate">
              मेनु · Kathmandu City
            </h2>
            <p className="text-[11px] font-medium text-[#6b4426] truncate">
              पात्र: {playerName} · Open World Paused
            </p>
          </div>

          <div className="text-xs font-extrabold text-[#92400e] font-mono-tabular text-right shrink-0">
            <span>दिन {day}</span>
            <span className="text-emerald-700 block text-[11px]">
              रु {cash.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Clean Action Grid */}
        <div className="p-4 sm:p-5 grid grid-cols-2 gap-2.5 w-full bg-[#fbf6ee]">
          <button
            onClick={onResume}
            className="py-3 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1c1008] border border-amber-600/40 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shadow-sm"
          >
            फेरि खेल्नुस् · Resume
          </button>
          <button
            onClick={onTeleportHome}
            className="py-3 px-3 rounded-xl bg-[#fffdf8] hover:bg-[#f6ead4] border border-[#d5ba91] text-[#3b200f] text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-xs"
          >
            🏠 घर जानुस् · Go Home
          </button>
          {onOpenSettings && (
            <button
              onClick={onOpenSettings}
              className="col-span-2 py-2.5 px-3 rounded-xl bg-[#f3e7d1] hover:bg-[#ead7b7] border border-[#d5ba91] text-[#3b200f] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              ⚙️ सेटिङ (मोबाइल स्मूथ र जॉयस्टिक) · Settings
            </button>
          )}
          {onOpenStudio && (
            <button
              onClick={onOpenStudio}
              className="col-span-2 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-200 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              🗺️ Google Maps, Grounding, Gemini Chat & Audio Transcribe
            </button>
          )}
          <button
            onClick={onExitToTitle}
            className="py-3 px-3 rounded-xl bg-[#fffdf8] hover:bg-[#f6ead4] border border-[#d5ba91] text-[#4a2a14] text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-xs"
          >
            मुख्य मेनु · Title
          </button>
          <button
            onClick={onResetProgress}
            className="py-3 px-3 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-xs"
          >
            नयाँ सुरु · Reset
          </button>
        </div>
      </div>
    </div>
  );
}
