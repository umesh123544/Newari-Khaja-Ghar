import { CheckCircle2, Flame, Target, XCircle } from 'lucide-react';
import { PWAInstallButton, ShareGameButton } from './PWAInstallButton';

interface DaySummaryMission {
  title: string;
  nepaliTitle: string;
  description: string;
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
  shopLevelTitle: string;
  shopLevel: number;
  xpProgressPct: number;
  effectiveXp: number;
  nextTargetXp: number;
  nextLevelTitle: string | null;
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
  nextLevelTitle,
  totalMoney,
  onOpenBazaar,
  onNextDay,
}: DaySummaryModalProps) {
  const goalMet = daySales >= dayTarget;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-summary-title"
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-xl bg-[#1f1612] border border-amber-900/50 text-[#fbf6ee] p-5 sm:p-8 shadow-2xl">
        <div className="flex items-start gap-4 mb-5">
          <img
            src="/src/assets/images/shop_owner_dai_1796187021777.jpg"
            alt="Newari Khaja Ghar owner portrait"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-lg object-cover border border-amber-700/50 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-amber-300">
              Day {day} Closed · दिन {day} समाप्त
            </p>
            <h2 id="day-summary-title" className="font-display text-2xl font-bold text-amber-50 mt-0.5">
              {goalMet ? 'Ramro Byapar! · राम्रो व्यापार!' : 'Good Effort Today!'}
            </h2>
            <p className="text-xs text-stone-300 mt-1">
              Level {shopLevel}: {shopLevelTitle}
            </p>
            <div className="mt-2">
              <div className="h-2 w-full rounded-full bg-[#140e0b] overflow-hidden border border-amber-900/50">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400"
                  style={{ width: `${xpProgressPct}%` }}
                />
              </div>
              <p className="text-[11px] text-amber-200/80 mt-1 font-mono-tabular">
                {nextLevelTitle
                  ? `XP ${effectiveXp}/${nextTargetXp} → Next: ${nextLevelTitle}`
                  : `MAX LEVEL REACHED (${effectiveXp} XP)`}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="p-3.5 rounded-lg bg-[#16100d] border border-amber-900/30">
            <p className="text-xs text-stone-400">Today&apos;s Sales</p>
            <p className="text-xl font-bold font-mono-tabular text-amber-300 mt-0.5">
              Rs. {daySales.toLocaleString()}
            </p>
            <p className="text-xs text-stone-400 mt-0.5 font-mono-tabular">
              Goal: Rs. {dayTarget.toLocaleString()}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#16100d] border border-amber-900/30">
            <p className="text-xs text-stone-400">Total Cash</p>
            <p className="text-xl font-bold font-mono-tabular text-emerald-400 mt-0.5">
              Rs. {totalMoney.toLocaleString()}
            </p>
            <p className="text-xs text-stone-400 mt-0.5 font-mono-tabular">
              Tips: Rs. {dayTips.toLocaleString()}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#16100d] border border-amber-900/30">
            <p className="text-xs text-stone-400">Customers Served</p>
            <p className="text-lg font-semibold font-mono-tabular text-stone-100 mt-0.5">
              {customersServed} Happy
            </p>
            {bestCombo >= 2 && (
              <p className="text-xs text-amber-400 mt-0.5 font-mono-tabular">
                Best Streak: ⚡ {bestCombo}× Combo
              </p>
            )}
          </div>
          <div className="p-3.5 rounded-lg bg-[#16100d] border border-amber-900/30">
            <p className="text-xs text-stone-400">Walked Away</p>
            <p className="text-lg font-semibold font-mono-tabular text-stone-100 mt-0.5">
              {customersLost} Left
            </p>
          </div>
        </div>

        {dailyStreak && (
          <div className="mb-3 p-3.5 rounded-lg bg-[#16100d] border border-orange-700/45 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-200">
                <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                <span>
                  Daily Return Streak · {dailyStreak.streakCount} Day
                  {dailyStreak.streakCount === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-stone-300 mt-0.5 font-mono-tabular">
                {dailyStreak.bonusPct > 0
                  ? `${dailyStreak.multiplier}× Revenue & XP Active (+${dailyStreak.bonusPct}%)`
                  : 'Play again tomorrow to unlock 1.1× Revenue & XP (+10%)'}
              </p>
            </div>
            <div className="text-right shrink-0 font-mono-tabular">
              {dailyStreak.bonusPct > 0 ? (
                <>
                  <p className="text-xs font-bold text-emerald-400">
                    +रु {dailyStreak.earnedBonusRs.toLocaleString()} · +{dailyStreak.earnedBonusXp} XP
                  </p>
                  <p className="text-[11px] text-amber-300/80">
                    Tomorrow: {dailyStreak.nextMultiplier}×
                  </p>
                </>
              ) : (
                <p className="text-xs font-semibold text-amber-300">
                  Best: {dailyStreak.bestStreak}d
                </p>
              )}
            </div>
          </div>
        )}

        {dailyMission && (
          <div className="mb-6 p-3.5 rounded-lg bg-[#16100d] border border-amber-900/40 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                {dailyMission.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : dailyMission.failed ? (
                  <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                ) : (
                  <Target className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <span className="truncate">
                  Daily Mission · {dailyMission.nepaliTitle}
                </span>
              </div>
              <p className="text-xs text-stone-300 mt-0.5">{dailyMission.description}</p>
            </div>
            <div className="text-right shrink-0">
              {dailyMission.completed ? (
                <p className="text-xs font-bold text-emerald-400 font-mono-tabular">
                  Cleared · +रु {dailyMission.rewardRs} · +{dailyMission.rewardXp} XP
                </p>
              ) : dailyMission.failed ? (
                <p className="text-xs font-semibold text-red-400">Failed</p>
              ) : (
                <p className="text-xs font-semibold text-amber-300 font-mono-tabular">
                  {Math.min(dailyMission.progress, dailyMission.target)}/{dailyMission.target}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={onOpenBazaar}
            className="px-5 py-2.5 rounded-lg bg-[#2d201a] hover:bg-[#3a2921] border border-amber-800/50 text-amber-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Buy Food &amp; Decor
          </button>
          <button
            onClick={onNextDay}
            className="px-6 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#140e0b] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Start Day {day + 1} · भोलि खोलौँ
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  streakCount: number;
  streakMultiplier: number;
  streakBonusPct: number;
  onResume: () => void;
  onOpenBazaar: () => void;
  onExitToTitle: () => void;
  onResetProgress: () => void;
}

export function PauseModal({
  streakCount,
  streakMultiplier,
  streakBonusPct,
  onResume,
  onOpenBazaar,
  onExitToTitle,
  onResetProgress,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-xl bg-[#1f1612] border border-amber-900/50 text-[#fbf6ee] p-6 shadow-2xl">
        <h2 id="pause-title" className="font-display text-2xl font-bold text-amber-100">
          Shop Paused · पसल रोकियो
        </h2>
        <p className="text-sm text-stone-300 mt-1">
          Take a sip of chiya or visit Ason Bazaar to upgrade your Khaja Ghar.
        </p>
        <p className="mt-2 mb-5 flex items-center gap-1.5 text-xs font-mono-tabular text-orange-200">
          <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
          <span>
            Daily Streak: {streakCount}d · {streakMultiplier}× Revenue &amp; XP
            {streakBonusPct > 0 ? ` (+${streakBonusPct}%)` : ''}
          </span>
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#140e0b] font-semibold text-sm transition-colors cursor-pointer"
          >
            Resume Shop
          </button>
          <button
            onClick={onOpenBazaar}
            className="w-full py-2.5 px-4 rounded-lg bg-[#2c1f19] hover:bg-[#3b2a22] border border-amber-900/40 text-amber-100 font-medium text-sm transition-colors cursor-pointer"
          >
            Open Bazaar Shop
          </button>
          <PWAInstallButton variant="menu" />
          <ShareGameButton variant="menu" />
          <button
            onClick={onExitToTitle}
            className="w-full py-2.5 px-4 rounded-lg bg-[#241914] hover:bg-[#31221b] text-stone-200 font-medium text-sm transition-colors cursor-pointer"
          >
            Back to Title Screen
          </button>
          <button
            onClick={onResetProgress}
            className="w-full py-2 px-4 rounded-lg text-red-300/90 hover:text-red-200 hover:bg-red-950/30 text-xs font-medium transition-colors cursor-pointer mt-2"
          >
            Reset All Shop Progress
          </button>
        </div>
      </div>
    </div>
  );
}
