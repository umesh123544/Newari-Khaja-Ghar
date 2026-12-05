import {
  Calendar,
  CheckCircle2,
  Coins,
  Flame,
  Frown,
  Home,
  Pause,
  Play,
  ShoppingBag,
  Smile,
  Sparkles,
  Star,
  Target,
  Trash2,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react';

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
  onOpenBazaar,
  onNextDay,
}: DaySummaryModalProps) {
  const goalMet = daySales >= dayTarget;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Day Summary"
    >
      <div className="@container w-full max-w-2xl max-h-[94%] overflow-y-auto rounded-xl sm:rounded-2xl bg-[#1f1612] border border-amber-900/60 text-[#fbf6ee] p-3.5 sm:p-5 shadow-2xl flex flex-col gap-2.5 sm:gap-3">
        {/* Header: Portrait + Title + Level + XP bar */}
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/shop_owner_dai_1796187021777.jpg"
            alt="Shop owner"
            referrerPolicy="no-referrer"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover border border-amber-700/60 shrink-0"
          />
          <div className="flex-1 min-w-0 font-mono-tabular">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#140e0b] border border-amber-800/60 text-amber-300 text-xs sm:text-sm font-extrabold">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>दिन {day} समाप्त · Day {day}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500 text-[#140e0b] text-xs font-extrabold">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span>Lv.{shopLevel}</span>
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  goalMet
                    ? 'bg-emerald-600/25 border border-emerald-500/60 text-emerald-300'
                    : 'bg-amber-950/60 border border-amber-700/50 text-amber-300'
                }`}
              >
                {goalMet && <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>{goalMet ? 'लक्ष्य पूरा · Goal Met!' : 'राम्रो प्रयास · Keep Going'}</span>
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2">
              {shopLevelTitle && (
                <span className="text-[11px] text-amber-200/80 font-sans truncate shrink-0">
                  {shopLevelTitle}
                </span>
              )}
              <div className="h-2 flex-1 rounded-full bg-[#140e0b] overflow-hidden border border-amber-900/50">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400"
                  style={{ width: `${xpProgressPct}%` }}
                />
              </div>
              <span className="text-[10px] sm:text-[11px] text-amber-200/80 shrink-0">
                {effectiveXp}/{nextTargetXp} XP
              </span>
            </div>
          </div>
        </div>

        {/* Stat Grid with Nepali/English labels */}
        <div className="grid grid-cols-2 @md:grid-cols-4 gap-2 font-mono-tabular">
          <div className="p-2.5 rounded-xl bg-[#16100d] border border-amber-900/35 flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between text-[11px] text-stone-400 font-sans">
              <span>आजको बिक्री · Sales</span>
              <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-base font-extrabold text-amber-300">
                रु {daySales.toLocaleString()}
              </span>
              <span className="text-[10px] text-stone-400">/ {dayTarget.toLocaleString()}</span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#16100d] border border-amber-900/35 flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between text-[11px] text-stone-400 font-sans">
              <span>जम्मा पैसा · Cash</span>
              <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-base font-extrabold text-emerald-400">
                रु {totalMoney.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-300/80 flex items-center gap-0.5">
                <Sparkles className="w-2.5 h-2.5" />+{dayTips.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#16100d] border border-amber-900/35 flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between text-[11px] text-stone-400 font-sans">
              <span>सेवा · Served</span>
              <Smile className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-base font-extrabold text-stone-100">{customersServed}</span>
              {bestCombo >= 2 && (
                <span className="text-[10px] text-amber-400 flex items-center gap-0.5">
                  <Zap className="w-2.5 h-2.5" />
                  {bestCombo}× Combo
                </span>
              )}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#16100d] border border-amber-900/35 flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between text-[11px] text-stone-400 font-sans">
              <span>फर्किएका · Lost</span>
              <Frown className="w-4 h-4 text-red-400 shrink-0" />
            </div>
            <span className="text-base font-extrabold text-stone-100">{customersLost}</span>
          </div>
        </div>

        {/* Daily Streak & Daily Mission Row */}
        {(dailyStreak || dailyMission) && (
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-2 font-mono-tabular">
            {dailyStreak && (
              <div className="px-3 py-2 rounded-xl bg-[#16100d] border border-orange-700/45 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-orange-300">
                  <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                  <span className="font-sans">
                    स्ट्रीक · {dailyStreak.streakCount} दिन ({dailyStreak.multiplier}×)
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-400 shrink-0">
                  {dailyStreak.earnedBonusRs > 0 && <span>+रु {dailyStreak.earnedBonusRs}</span>}
                  {dailyStreak.earnedBonusXp > 0 && (
                    <span className="text-amber-300">+{dailyStreak.earnedBonusXp} XP</span>
                  )}
                </div>
              </div>
            )}

            {dailyMission && (
              <div className="px-3 py-2 rounded-xl bg-[#16100d] border border-amber-900/40 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold min-w-0">
                  {dailyMission.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : dailyMission.failed ? (
                    <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                  ) : (
                    <Target className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span className="font-sans truncate">
                    {dailyMission.nepaliTitle ?? dailyMission.title} (
                    {Math.min(dailyMission.progress, dailyMission.target)}/{dailyMission.target})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400 shrink-0">
                  <span>+रु {dailyMission.rewardRs}</span>
                  <span className="text-amber-300">+{dailyMission.rewardXp} XP</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-0.5">
          <button
            onClick={onOpenBazaar}
            className="px-4 py-2 rounded-xl bg-[#2d201a] hover:bg-[#3a2921] border border-amber-800/60 text-amber-200 transition-colors cursor-pointer flex items-center gap-2 text-xs sm:text-sm font-bold"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>बजार पसल · Shop</span>
          </button>
          <button
            onClick={onNextDay}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e0b] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer flex items-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>दिन {day + 1} सुरु · Next Day</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  streakCount: number;
  streakMultiplier: number;
  streakBonusPct?: number;
  onResume: () => void;
  onOpenBazaar: () => void;
  onExitToTitle: () => void;
  onResetProgress: () => void;
}

export function PauseModal({
  streakCount,
  streakMultiplier,
  streakBonusPct = 0,
  onResume,
  onOpenBazaar,
  onExitToTitle,
  onResetProgress,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
    >
      <div className="w-full max-w-md max-h-[94%] overflow-hidden rounded-2xl bg-[#1f1612] border border-amber-900/60 text-[#fbf6ee] p-4 sm:p-5 shadow-2xl flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#2c1f19] border border-amber-800/60 text-amber-300">
              <Pause className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg text-amber-200 leading-tight">
                मेनु · Game Menu
              </h2>
              <p className="text-[11px] text-stone-400">पसल रोकिएको छ · Paused</p>
            </div>
          </div>

          <div className="px-2.5 py-1 rounded-xl bg-[#140e0b] border border-orange-700/50 text-xs font-extrabold text-orange-300 flex items-center gap-1.5 font-mono-tabular">
            <Flame className="w-4 h-4 text-orange-400" />
            <span>{streakCount} दिन</span>
            <span className="text-amber-300">
              · {streakMultiplier}×{streakBonusPct > 0 ? ` (+${streakBonusPct}%)` : ''}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 w-full">
          <button
            onClick={onResume}
            className="py-3 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e0b] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-2 shadow"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>फेरि खेल्नुस् · Resume</span>
          </button>
          <button
            onClick={onOpenBazaar}
            className="py-3 px-3 rounded-xl bg-[#2c1f19] hover:bg-[#3b2a22] border border-amber-800/50 text-amber-200 text-xs sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>बजार पसल · Shop</span>
          </button>
          <button
            onClick={onExitToTitle}
            className="py-3 px-3 rounded-xl bg-[#241914] hover:bg-[#31221b] border border-amber-900/40 text-stone-200 text-xs sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>मुख्य मेनु · Home</span>
          </button>
          <button
            onClick={onResetProgress}
            className="py-3 px-3 rounded-xl bg-[#241914] hover:bg-red-950/60 border border-red-900/40 text-red-400 text-xs sm:text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>नयाँ सुरु · Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
