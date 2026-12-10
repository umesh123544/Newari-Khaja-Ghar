interface DaySummaryMission {
  title?: string;
  nepaliTitle?: string;
  description?: string;
  progress: number;
  target: number;
  completed: boolean;
  failed: boolean;
  rewardRs: number;
  rewardXp: number;
}

interface DaySummaryStreak {
  streakCount: number;
  bestStreak: number;
  multiplier: number;
  bonusPct: number;
  nextMultiplier: number;
  nextBonusPct: number;
  earnedBonusRs: number;
  earnedBonusXp: number;
}

interface DaySummaryModalProps {
  day: number;
  daySales: number;
  dayTarget: number;
  dayTips: number;
  customersServed: number;
  customersLost: number;
  bestCombo?: number;
  dailyStreak?: DaySummaryStreak;
  dailyMission?: DaySummaryMission;
  shopLevelTitle?: string;
  shopLevel: number;
  xpProgressPct: number;
  effectiveXp: number;
  nextTargetXp: number;
  nextLevelTitle?: string | null;
  totalMoney: number;
  shopName?: string;
  ownerName?: string;
  onOpenBazaar: () => void;
  onNextDay: () => void;
}

export function DaySummaryModal({
  day,
  daySales,
  dayTarget,
  dayTips,
  customersServed,
  customersLost,
  bestCombo = 0,
  dailyStreak,
  dailyMission,
  shopLevelTitle,
  shopLevel,
  xpProgressPct,
  effectiveXp,
  nextTargetXp,
  totalMoney,
  shopName = 'Newari Khaja Ghar',
  ownerName = 'साहुजी',
  onOpenBazaar,
  onNextDay,
}: DaySummaryModalProps) {
  const goalMet = daySales >= dayTarget;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Day Summary"
    >
      <div className="@container w-full max-w-2xl max-h-[94%] flex flex-col rounded-xl sm:rounded-2xl bg-[#fbf6ee] border-2 border-[#d5ba91] text-[#2b1810] shadow-2xl overflow-hidden">
        {/* Light Cream Header matching Bazaar Shop */}
        <div className="flex items-center gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[#dfd0b4] bg-[#f3e7d1] shrink-0">
          <img
            src="/src/assets/images/shop_owner_dai_1796187021777.jpg"
            alt="Shop owner"
            referrerPolicy="no-referrer"
            className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl object-cover border-2 border-[#d5ba91] shadow-xs shrink-0"
          />
          <div className="flex-1 min-w-0 font-mono-tabular">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-sm sm:text-base text-[#4a2a14] font-extrabold leading-tight truncate">
                  दिन {day} समाप्त · {shopName}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-amber-500 text-[#1c1008] text-xs font-extrabold shrink-0">
                  Lv.{shopLevel}
                </span>
              </div>
              <span
                className={`text-xs font-extrabold ${
                  goalMet ? 'text-emerald-700' : 'text-[#92400e]'
                }`}
              >
                {goalMet ? 'लक्ष्य पूरा · Goal Met!' : 'राम्रो प्रयास · Keep Going'}
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#6b4426] font-sans truncate shrink-0">
                {ownerName}{shopLevelTitle ? ` · ${shopLevelTitle}` : ''}
              </span>
              <div className="h-2 flex-1 rounded-full bg-[#e5d5b5] overflow-hidden border border-[#c8a97e]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500"
                  style={{ width: `${xpProgressPct}%` }}
                />
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-[#5c3a21] shrink-0">
                {effectiveXp}/{nextTargetXp} XP
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable Inner Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-5 py-3 flex flex-col gap-2.5">
          {/* Stat Grid */}
          <div className="grid grid-cols-2 @md:grid-cols-4 gap-2 font-mono-tabular">
            <div className="p-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex flex-col justify-between gap-1">
              <span className="text-[11px] font-semibold text-[#5c402c] font-sans">
                आजको बिक्री · Sales
              </span>
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-base font-extrabold text-[#b45309]">
                  रु {daySales.toLocaleString()}
                </span>
                <span className="text-[10px] font-semibold text-[#7a5a41]">
                  / {dayTarget.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex flex-col justify-between gap-1">
              <span className="text-[11px] font-semibold text-[#5c402c] font-sans">
                जम्मा पैसा · Cash
              </span>
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-base font-extrabold text-emerald-700">
                  रु {totalMoney.toLocaleString()}
                </span>
                <span className="text-[10px] font-bold text-emerald-600">
                  +{dayTips.toLocaleString()} tip
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex flex-col justify-between gap-1">
              <span className="text-[11px] font-semibold text-[#5c402c] font-sans">
                सेवा · Served
              </span>
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-base font-extrabold text-[#2b1810]">{customersServed}</span>
                {bestCombo >= 2 && (
                  <span className="text-[10px] font-bold text-[#b45309]">
                    {bestCombo}× Combo
                  </span>
                )}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex flex-col justify-between gap-1">
              <span className="text-[11px] font-semibold text-[#5c402c] font-sans">
                फर्किएका · Lost
              </span>
              <span
                className={`text-base font-extrabold ${
                  customersLost > 0 ? 'text-red-700' : 'text-[#2b1810]'
                }`}
              >
                {customersLost}
              </span>
            </div>
          </div>

          {/* Daily Streak & Daily Mission Row */}
          {(dailyStreak || dailyMission) && (
            <div className="grid grid-cols-1 @md:grid-cols-2 gap-2 font-mono-tabular">
              {dailyStreak && (
                <div className="px-3 py-2 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#92400e] font-sans">
                    स्ट्रीक · {dailyStreak.streakCount} दिन ({dailyStreak.multiplier}×)
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 shrink-0">
                    {dailyStreak.earnedBonusRs > 0 && <span>+रु {dailyStreak.earnedBonusRs}</span>}
                    {dailyStreak.earnedBonusXp > 0 && (
                      <span className="text-[#b45309]">+{dailyStreak.earnedBonusXp} XP</span>
                    )}
                  </div>
                </div>
              )}

              {dailyMission && (
                <div className="px-3 py-2 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold font-sans truncate ${
                      dailyMission.completed
                        ? 'text-emerald-700'
                        : dailyMission.failed
                          ? 'text-red-700'
                          : 'text-[#3b200f]'
                    }`}
                  >
                    {dailyMission.nepaliTitle ?? dailyMission.title} (
                    {Math.min(dailyMission.progress, dailyMission.target)}/{dailyMission.target})
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 shrink-0">
                    <span>+रु {dailyMission.rewardRs}</span>
                    <span className="text-[#b45309]">+{dailyMission.rewardXp} XP</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bottom Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              onClick={onOpenBazaar}
              className="px-4 py-2 rounded-xl bg-[#ead7b7] hover:bg-[#dfc59a] border border-[#d5ba91] text-[#3b200f] transition-colors cursor-pointer text-xs sm:text-sm font-bold"
            >
              बजार पसल · Shop
            </button>
            <button
              onClick={onNextDay}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1c1008] border border-amber-600/40 shadow-sm text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
            >
              दिन {day + 1} सुरु · Next Day
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  streakCount: number;
  streakMultiplier: number;
  streakBonusPct?: number;
  shopName?: string;
  ownerName?: string;
  onResume: () => void;
  onOpenBazaar: () => void;
  onOpenSettings?: () => void;
  onExitToTitle: () => void;
  onResetProgress: () => void;
}

export function PauseModal({
  streakCount,
  streakMultiplier,
  streakBonusPct = 0,
  shopName = 'Newari Khaja Ghar',
  ownerName = 'साहुजी',
  onResume,
  onOpenBazaar,
  onOpenSettings,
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
        {/* Light Cream Header matching Bazaar Shop */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#dfd0b4] bg-[#f3e7d1]">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg text-[#4a2a14] font-extrabold leading-tight truncate">
              मेनु · {shopName}
            </h2>
            <p className="text-[11px] font-medium text-[#6b4426] truncate">
              साहुजी: {ownerName} · पसल रोकिएको छ
            </p>
          </div>

          <div className="text-xs font-extrabold text-[#92400e] font-mono-tabular text-right">
            <span>{streakCount} दिन</span>
            <span className="text-[#5c3a21]">
              {' '}
              · {streakMultiplier}×{streakBonusPct > 0 ? ` (+${streakBonusPct}%)` : ''}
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
            onClick={onOpenBazaar}
            className="py-3 px-3 rounded-xl bg-[#fffdf8] hover:bg-[#f6ead4] border border-[#d5ba91] text-[#3b200f] text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-xs"
          >
            बजार पसल · Shop
          </button>
          {onOpenSettings && (
            <button
              onClick={onOpenSettings}
              className="col-span-2 py-2.5 px-3 rounded-xl bg-[#f3e7d1] hover:bg-[#ead7b7] border border-[#d5ba91] text-[#3b200f] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              ⚙️ सेटिङ (मोबाइल स्मूथ र जॉयस्टिक) · Settings
            </button>
          )}
          <button
            onClick={onExitToTitle}
            className="py-3 px-3 rounded-xl bg-[#fffdf8] hover:bg-[#f6ead4] border border-[#d5ba91] text-[#4a2a14] text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-xs"
          >
            मुख्य मेनु · Home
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
