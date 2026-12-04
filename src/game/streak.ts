export interface DailyStreakState {
  streakCount: number;
  lastPlayedDate: string | null;
  bestStreak: number;
}

export interface DailyStreakReward {
  streakCount: number;
  revenueMultiplier: number;
  xpMultiplier: number;
  bonusPct: number;
  nextStreakCount: number;
  nextRevenueMultiplier: number;
  nextBonusPct: number;
  tierLabel: string;
  nepaliLabel: string;
}

export type StreakVisitStatus = 'started' | 'continued' | 'same_day' | 'reset';

export const STREAK_LADDER: readonly { day: number; multiplier: number; label: string }[] = [
  { day: 1, multiplier: 1.0, label: 'Base' },
  { day: 2, multiplier: 1.1, label: '+10%' },
  { day: 3, multiplier: 1.2, label: '+20%' },
  { day: 4, multiplier: 1.3, label: '+30%' },
  { day: 5, multiplier: 1.4, label: '+40%' },
  { day: 6, multiplier: 1.5, label: '+50%' },
  { day: 7, multiplier: 1.75, label: '+75%' },
];

export const INITIAL_STREAK_STATE: DailyStreakState = {
  streakCount: 0,
  lastPlayedDate: null,
  bestStreak: 0,
};

export const STREAK_STORAGE_KEY = 'newari_khaja_streak_v1';

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffCalendarDays(fromKey: string, toKey: string): number {
  const fromParts = fromKey.split('-').map(Number);
  const toParts = toKey.split('-').map(Number);
  if (
    fromParts.length !== 3 ||
    toParts.length !== 3 ||
    fromParts.some((n) => !Number.isFinite(n)) ||
    toParts.some((n) => !Number.isFinite(n))
  ) {
    return 999;
  }
  const fromUtc = Date.UTC(fromParts[0], fromParts[1] - 1, fromParts[2]);
  const toUtc = Date.UTC(toParts[0], toParts[1] - 1, toParts[2]);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function getMultiplierForStreakDay(streakDays: number): number {
  if (streakDays <= 1) return 1.0;
  if (streakDays >= 7) return 1.75;
  const entry = STREAK_LADDER.find((item) => item.day === streakDays);
  return entry ? entry.multiplier : 1.0;
}

export function getDailyStreakReward(streakCount: number): DailyStreakReward {
  const safeCount = Math.max(0, Math.floor(streakCount));
  const revenueMultiplier = getMultiplierForStreakDay(safeCount);
  const xpMultiplier = revenueMultiplier;
  const bonusPct = Math.round((revenueMultiplier - 1) * 100);

  const nextStreakCount = safeCount <= 0 ? 1 : safeCount + 1;
  const nextRevenueMultiplier = getMultiplierForStreakDay(nextStreakCount);
  const nextBonusPct = Math.round((nextRevenueMultiplier - 1) * 100);

  let tierLabel = 'Day 1';
  let nepaliLabel = 'पहिलो दिन';
  if (safeCount >= 7) {
    tierLabel = 'Master Sahuji';
    nepaliLabel = 'मास्टर साहुजी स्ट्रीक';
  } else if (safeCount >= 5) {
    tierLabel = 'Heritage Streak';
    nepaliLabel = 'लगातार पाक्कला';
  } else if (safeCount >= 2) {
    tierLabel = 'Returning Chef';
    nepaliLabel = 'नियमित साहुजी';
  }

  return {
    streakCount: safeCount,
    revenueMultiplier,
    xpMultiplier,
    bonusPct,
    nextStreakCount,
    nextRevenueMultiplier,
    nextBonusPct,
    tierLabel,
    nepaliLabel,
  };
}

export function recordDailyVisit(
  state: DailyStreakState,
  now: Date = new Date()
): {
  nextState: DailyStreakState;
  status: StreakVisitStatus;
  previousStreak: number;
} {
  const todayKey = getLocalDateKey(now);
  const prevCount = Math.max(0, Math.floor(state.streakCount || 0));
  const prevBest = Math.max(prevCount, Math.floor(state.bestStreak || 0));

  if (!state.lastPlayedDate || prevCount <= 0) {
    return {
      nextState: {
        streakCount: 1,
        lastPlayedDate: todayKey,
        bestStreak: Math.max(1, prevBest),
      },
      status: 'started',
      previousStreak: 0,
    };
  }

  const diff = diffCalendarDays(state.lastPlayedDate, todayKey);
  if (diff === 0) {
    return {
      nextState: {
        streakCount: prevCount,
        lastPlayedDate: state.lastPlayedDate,
        bestStreak: prevBest,
      },
      status: 'same_day',
      previousStreak: prevCount,
    };
  }

  if (diff === 1) {
    const nextCount = prevCount + 1;
    return {
      nextState: {
        streakCount: nextCount,
        lastPlayedDate: todayKey,
        bestStreak: Math.max(prevBest, nextCount),
      },
      status: 'continued',
      previousStreak: prevCount,
    };
  }

  // If device clock moved backward temporarily, keep existing streak safely
  if (diff < 0) {
    return {
      nextState: {
        streakCount: prevCount,
        lastPlayedDate: state.lastPlayedDate,
        bestStreak: prevBest,
      },
      status: 'same_day',
      previousStreak: prevCount,
    };
  }

  // Missed one or more calendar days: reset streak back to Day 1
  return {
    nextState: {
      streakCount: 1,
      lastPlayedDate: todayKey,
      bestStreak: prevBest,
    },
    status: 'reset',
    previousStreak: prevCount,
  };
}

export function previewDailyStreak(
  state: DailyStreakState,
  now: Date = new Date()
): {
  displayStreakCount: number;
  reward: DailyStreakReward;
  status: 'new' | 'active_today' | 'ready_to_continue' | 'broken';
} {
  const todayKey = getLocalDateKey(now);
  const prevCount = Math.max(0, Math.floor(state.streakCount || 0));

  if (!state.lastPlayedDate || prevCount <= 0) {
    return {
      displayStreakCount: 0,
      reward: getDailyStreakReward(1),
      status: 'new',
    };
  }

  const diff = diffCalendarDays(state.lastPlayedDate, todayKey);
  if (diff <= 0) {
    return {
      displayStreakCount: prevCount,
      reward: getDailyStreakReward(prevCount),
      status: 'active_today',
    };
  }

  if (diff === 1) {
    const nextCount = prevCount + 1;
    return {
      displayStreakCount: nextCount,
      reward: getDailyStreakReward(nextCount),
      status: 'ready_to_continue',
    };
  }

  return {
    displayStreakCount: 0,
    reward: getDailyStreakReward(1),
    status: 'broken',
  };
}

export function loadStoredStreak(fallback?: Partial<DailyStreakState> | null): DailyStreakState {
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyStreakState>;
      if (parsed && typeof parsed.streakCount === 'number') {
        return {
          streakCount: Math.max(0, Math.floor(parsed.streakCount)),
          lastPlayedDate: typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : null,
          bestStreak: Math.max(
            Math.max(0, Math.floor(parsed.streakCount)),
            typeof parsed.bestStreak === 'number' ? Math.floor(parsed.bestStreak) : 0
          ),
        };
      }
    }
  } catch {
    // ignore storage read error
  }

  if (fallback && typeof fallback.streakCount === 'number') {
    const count = Math.max(0, Math.floor(fallback.streakCount));
    return {
      streakCount: count,
      lastPlayedDate: typeof fallback.lastPlayedDate === 'string' ? fallback.lastPlayedDate : null,
      bestStreak: Math.max(
        count,
        typeof fallback.bestStreak === 'number' ? Math.floor(fallback.bestStreak) : 0
      ),
    };
  }

  return { ...INITIAL_STREAK_STATE };
}

export function saveStoredStreak(state: DailyStreakState): void {
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage write error
  }
}
