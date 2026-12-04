import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudRain,
  Flame,
  Maximize2,
  Minimize2,
  Pause,
  ShoppingBag,
  Star,
  Sun,
  Target,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  getDailyStreakReward,
  getLocalDateKey,
  loadStoredStreak,
  previewDailyStreak,
  recordDailyVisit,
  saveStoredStreak,
  type DailyStreakState,
  type StreakVisitStatus,
} from './game/streak';
import {
  COMBO_WINDOW_SEC,
  CUSTOMER_ARCHETYPES,
  DECORATIONS,
  DISHES,
  EQUIPMENT,
  GALLA_DENOMINATIONS,
  INGREDIENTS,
  INITIAL_GALLA_COUNTS,
  calculateCustomerTip,
  generateCustomerPayment,
  getComboBoost,
  getCustomerArchetype,
  getDailyMissionForDay,
  getDayTargetSales,
  getDishEffectivePrice,
  getNextWeather,
  getShopBonuses,
  getStartingWeatherForDay,
  getWeatherDefinition,
  pickWeightedCustomerDish,
  type DailyMissionDefinition,
  type DecorId,
  type DishId,
  type EquipmentId,
  type IngredientId,
  type WeatherType,
} from './game/data';
import { nepaliAudio, type NepaliSubtitleEvent } from './audio/nepaliAudio';
import { TitleScreen } from './components/TitleScreen';
import {
  Khaja3DViewport,
  type ActiveCustomer3D,
  type PrepStation3D,
  type ReadyPlate3D,
} from './components/Khaja3DViewport';
import type { ClickAction } from './three/NewariKhaja3DEngine';
import type { RupeeDenomination } from './components/NepaliNote';
import { BazaarShopModal } from './components/BazaarShopModal';
import { DaySummaryModal, PauseModal } from './components/GameModals';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useLocalDateTime } from './utils/localDateTime';
import {
  enterFullscreen,
  isFullscreenSupported,
  isInFullscreen,
  isMobileViewport,
  toggleFullscreen,
} from './utils/fullscreen';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'DAY_SUMMARY';

interface PersistentSave {
  money: number;
  day: number;
  xp: number;
  unlockedDishes: DishId[];
  ownedDecor: DecorId[];
  ownedEquipment: EquipmentId[];
  totalServed: number;
  streak?: DailyStreakState;
}

const SAVE_KEY = 'newari_khaja_ghar_3d_v1';
const DAY_DURATION_SEC = 90;
const WEATHER_PHASE_SEC = 30;

const INITIAL_SAVE: PersistentSave = {
  money: 200,
  day: 1,
  xp: 0,
  unlockedDishes: ['chiura_choila', 'bara', 'aalu_tama'],
  ownedDecor: [],
  ownedEquipment: [],
  totalServed: 0,
};

function loadSave(): PersistentSave | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistentSave>;
    if (!parsed || typeof parsed.money !== 'number' || !Array.isArray(parsed.unlockedDishes)) {
      return null;
    }
    return {
      money: parsed.money,
      day: parsed.day ?? 1,
      xp: parsed.xp ?? 0,
      unlockedDishes: parsed.unlockedDishes,
      ownedDecor: parsed.ownedDecor ?? [],
      ownedEquipment: parsed.ownedEquipment ?? [],
      totalServed: parsed.totalServed ?? 0,
      streak: parsed.streak,
    };
  } catch {
    return null;
  }
}

function makeInitialStations(count: number): PrepStation3D[] {
  return Array.from({ length: count }, (_, slotIndex) => ({
    slotIndex,
    targetDishId: null,
    addedIngredients: [],
    cooking: false,
    cookProgress: 0,
    cookDuration: 2,
    ready: false,
  }));
}

function toNepaliDigits(num: number): string {
  const map = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return String(num)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? map[Number(ch)] : ch))
    .join('');
}

function isSubsetIngredients(have: IngredientId[], recipe: IngredientId[]): boolean {
  const counts = new Map<IngredientId, number>();
  for (const id of recipe) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const id of have) {
    const rem = counts.get(id) ?? 0;
    if (rem <= 0) return false;
    counts.set(id, rem - 1);
  }
  return true;
}

function isExactIngredients(have: IngredientId[], recipe: IngredientId[]): boolean {
  return have.length === recipe.length && isSubsetIngredients(have, recipe);
}

export default function App() {
  const existingSave = useMemo(() => loadSave(), []);
  const localClock = useLocalDateTime();

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [bazaarOpen, setBazaarOpen] = useState(false);

  // Career state
  const [money, setMoney] = useState<number>(existingSave?.money ?? INITIAL_SAVE.money);
  const [day, setDay] = useState<number>(existingSave?.day ?? INITIAL_SAVE.day);
  const [xp, setXp] = useState<number>(existingSave?.xp ?? INITIAL_SAVE.xp);
  const [unlockedDishes, setUnlockedDishes] = useState<DishId[]>(
    existingSave?.unlockedDishes ?? INITIAL_SAVE.unlockedDishes
  );
  const [ownedDecor, setOwnedDecor] = useState<DecorId[]>(
    existingSave?.ownedDecor ?? INITIAL_SAVE.ownedDecor
  );
  const [ownedEquipment, setOwnedEquipment] = useState<EquipmentId[]>(
    existingSave?.ownedEquipment ?? INITIAL_SAVE.ownedEquipment
  );
  const [totalServed, setTotalServed] = useState<number>(
    existingSave?.totalServed ?? INITIAL_SAVE.totalServed
  );
  const [streakState, setStreakState] = useState<DailyStreakState>(() =>
    loadStoredStreak(existingSave?.streak)
  );
  const streakReward = useMemo(
    () => getDailyStreakReward(Math.max(1, streakState.streakCount)),
    [streakState.streakCount]
  );

  const bonuses = useMemo(
    () => getShopBonuses(ownedDecor, ownedEquipment, xp),
    [ownedDecor, ownedEquipment, xp]
  );

  // Day runtime state
  const [dayTimeLeft, setDayTimeLeft] = useState<number>(DAY_DURATION_SEC);
  const [daySales, setDaySales] = useState<number>(0);
  const [dayTips, setDayTips] = useState<number>(0);
  const [dayStreakBonusRs, setDayStreakBonusRs] = useState<number>(0);
  const [dayStreakBonusXp, setDayStreakBonusXp] = useState<number>(0);
  const [customersServedToday, setCustomersServedToday] = useState<number>(0);
  const [customersLostToday, setCustomersLostToday] = useState<number>(0);
  const [reputation, setReputation] = useState<number>(5);
  const [comboCount, setComboCount] = useState<number>(0);
  const [comboTimeLeft, setComboTimeLeft] = useState<number>(0);
  const [bestComboToday, setBestComboToday] = useState<number>(0);
  const [streakBanner, setStreakBanner] = useState<{
    id: number;
    status: StreakVisitStatus;
    streakCount: number;
    previousStreak: number;
    bonusPct: number;
    multiplier: number;
  } | null>(null);

  const [dailyMission, setDailyMission] = useState<DailyMissionDefinition>(() =>
    getDailyMissionForDay(
      existingSave?.day ?? INITIAL_SAVE.day,
      bonuses.tier.level,
      existingSave?.unlockedDishes ?? INITIAL_SAVE.unlockedDishes
    )
  );
  const [missionFastServedCount, setMissionFastServedCount] = useState<number>(0);
  const [missionFavoritesServedCount, setMissionFavoritesServedCount] = useState<number>(0);
  const [missionDishServedCount, setMissionDishServedCount] = useState<number>(0);
  const [missionClaimed, setMissionClaimed] = useState<boolean>(false);
  const [missionCollapsed, setMissionCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 || window.innerHeight < 560 : false
  );
  const [missionBanner, setMissionBanner] = useState<{
    id: string;
    title: string;
    rewardRs: number;
    rewardXp: number;
  } | null>(null);

  const [weather, setWeather] = useState<WeatherType>(() =>
    getStartingWeatherForDay(existingSave?.day ?? INITIAL_SAVE.day)
  );
  const [weatherBanner, setWeatherBanner] = useState<{
    id: number;
    weather: WeatherType;
  } | null>(null);
  const weatherTimerRef = useRef<number>(WEATHER_PHASE_SEC);

  const comboBoost = useMemo(
    () => getComboBoost(comboCount, comboTimeLeft > 0),
    [comboCount, comboTimeLeft]
  );

  const [flameOn, setFlameOn] = useState<boolean>(false);
  const [panOnStove, setPanOnStove] = useState<boolean>(false);
  const [customers, setCustomers] = useState<ActiveCustomer3D[]>([]);
  const [stations, setStations] = useState<PrepStation3D[]>(() =>
    makeInitialStations(bonuses.burnerCount)
  );
  const [selectedStationIndex, setSelectedStationIndex] = useState<number>(0);
  const [readyTray, setReadyTray] = useState<ReadyPlate3D[]>([]);

  // Galla cash drawer
  const [activePayingCustomerId, setActivePayingCustomerId] = useState<string | null>(null);
  const [changeGivenNotes, setChangeGivenNotes] = useState<RupeeDenomination[]>([]);
  const [gallaCounts, setGallaCounts] = useState<Record<RupeeDenomination, number>>(() => ({
    ...INITIAL_GALLA_COUNTS,
  }));

  // Audio, Radio News, Fullscreen & Nepali AI Voice
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isInFullscreen());
  const canFullscreen = isFullscreenSupported();
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [radioSpeaking, setRadioSpeaking] = useState(false);
  const [radioNewsBusy, setRadioNewsBusy] = useState(false);
  const [radioNews, setRadioNews] = useState<{
    id: number;
    nepali: string;
    roman: string;
  } | null>(null);
  const [subtitle, setSubtitle] = useState<NepaliSubtitleEvent | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [earnPopup, setEarnPopup] = useState<{
    id: number;
    amount: number;
    tip: number;
    streakBonusRs?: number;
    streakDays?: number;
    combo?: number;
    xpMultiplier?: number;
    reason?: string | null;
  } | null>(null);
  const [levelUpBanner, setLevelUpBanner] = useState<{
    level: number;
    title: string;
    nepaliTitle: string;
    rewardRs: number;
    nepaliUnlockSummary: string;
  } | null>(null);

  const prevLevelRef = useRef<number>(bonuses.tier.level);
  const radioNewsBusyRef = useRef(false);
  const radioRequestIdRef = useRef(0);

  const spawnTimerRef = useRef<number>(0.8);
  const uidCounterRef = useRef<number>(1);
  const warnedCustomerIdsRef = useRef<Set<string>>(new Set());
  const prevCustomerPhaseRef = useRef<Map<string, ActiveCustomer3D['phase']>>(new Map());
  const lostProcessedIdsRef = useRef<Set<string>>(new Set());

  const stateRef = useRef({
    gameState,
    bazaarOpen,
    flameOn,
    panOnStove,
    customers,
    stations,
    readyTray,
    dayTimeLeft,
    unlockedDishes,
    ownedEquipment,
    bonuses,
    day,
    comboCount,
    comboTimeLeft,
    comboBoost,
    activePayingCustomerId,
    dailyMissionTargetDishId: dailyMission.targetDishId,
    weather,
    streakState,
    streakReward,
  });

  stateRef.current = {
    gameState,
    bazaarOpen,
    flameOn,
    panOnStove,
    customers,
    stations,
    readyTray,
    dayTimeLeft,
    unlockedDishes,
    ownedEquipment,
    bonuses,
    day,
    comboCount,
    comboTimeLeft,
    comboBoost,
    activePayingCustomerId,
    dailyMissionTargetDishId: dailyMission.targetDishId,
    weather,
    streakState,
    streakReward,
  };

  // Persist progress
  useEffect(() => {
    if (gameState === 'TITLE_MENU' && !existingSave) return;
    const payload: PersistentSave = {
      money,
      day,
      xp,
      unlockedDishes,
      ownedDecor,
      ownedEquipment,
      totalServed,
      streak: streakState,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
    saveStoredStreak(streakState);
  }, [
    money,
    day,
    xp,
    unlockedDishes,
    ownedDecor,
    ownedEquipment,
    totalServed,
    streakState,
    gameState,
    existingSave,
  ]);

  // Ensure mobile browsers / installed PWAs allow free portrait <-> landscape auto-rotation
  useEffect(() => {
    try {
      const orientation = window.screen?.orientation as
        | (ScreenOrientation & { unlock?: () => void })
        | undefined;
      orientation?.unlock?.();
    } catch {
      // ignore unsupported orientation API
    }
  }, []);

  // Subtitles & AI Voice status
  useEffect(() => {
    let timer: number | undefined;
    let errTimer: number | undefined;
    const unsub = nepaliAudio.subscribeSubtitles((evt) => {
      setSubtitle(evt);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setSubtitle((curr) => (curr?.id === evt.id ? null : curr));
      }, 3600);
    });
    const unsubErr = nepaliAudio.subscribeVoiceError((err) => {
      setVoiceError(err);
      if (errTimer) window.clearTimeout(errTimer);
      if (err) {
        errTimer = window.setTimeout(() => {
          setVoiceError(null);
        }, 4500);
      }
    });
    return () => {
      unsub();
      unsubErr();
      if (timer) window.clearTimeout(timer);
      if (errTimer) window.clearTimeout(errTimer);
    };
  }, []);

  // Level-up reward & celebration
  useEffect(() => {
    const newLevel = bonuses.tier.level;
    if (gameState === 'TITLE_MENU') {
      prevLevelRef.current = newLevel;
      return;
    }
    if (newLevel > prevLevelRef.current) {
      prevLevelRef.current = newLevel;
      const tier = bonuses.tier;
      if (tier.rewardRs > 0) {
        setMoney((m) => m + tier.rewardRs);
      }
      setLevelUpBanner({
        level: tier.level,
        title: tier.title,
        nepaliTitle: tier.nepaliTitle,
        rewardRs: tier.rewardRs,
        nepaliUnlockSummary: tier.nepaliUnlockSummary,
      });
      nepaliAudio.playLevelUp();
      nepaliAudio.speakNepali(
        'Kaji Dai',
        `बधाई छ साहुजी! अब तपाईंको पसल लेभल ${tier.level} मा पुग्यो!`,
        `Badhai chha Sahuji! Aba tapai ko pasal Level ${tier.level} ma pugyo!`,
        { priority: true }
      );
      const t = window.setTimeout(() => {
        setLevelUpBanner((curr) => (curr?.level === tier.level ? null : curr));
      }, 5200);
      return () => window.clearTimeout(t);
    }
  }, [bonuses.tier, gameState]);

  // Continuous natural frying oil sizzle while flame + cooking
  useEffect(() => {
    const anyCooking =
      gameState === 'PLAYING' &&
      !bazaarOpen &&
      !muted &&
      flameOn &&
      stations.some((s) => s.cooking && !s.ready && (s.slotIndex !== 0 || panOnStove));
    nepaliAudio.setCookingSizzle(anyCooking);
    return () => nepaliAudio.setCookingSizzle(false);
  }, [gameState, bazaarOpen, muted, flameOn, panOnStove, stations]);

  // Match stations to burner count
  useEffect(() => {
    setStations((prev) => {
      if (prev.length === bonuses.burnerCount) return prev;
      if (prev.length < bonuses.burnerCount) {
        const next = [...prev];
        for (let i = prev.length; i < bonuses.burnerCount; i++) {
          next.push({
            slotIndex: i,
            targetDishId: null,
            addedIngredients: [],
            cooking: false,
            cookProgress: 0,
            cookDuration: 2,
            ready: false,
          });
        }
        return next;
      }
      return prev.slice(0, bonuses.burnerCount);
    });
  }, [bonuses.burnerCount]);

  const turnRadioOff = useCallback(() => {
    radioRequestIdRef.current += 1;
    radioNewsBusyRef.current = false;
    setMusicEnabled(false);
    setRadioSpeaking(false);
    setRadioNewsBusy(false);
    setRadioNews(null);
    nepaliAudio.stopRadio();
  }, []);

  const exitToTitleMenu = useCallback(() => {
    turnRadioOff();
    nepaliAudio.setCookingSizzle(false);
    nepaliAudio.setRainAmbiance(false);
    setBazaarOpen(false);
    setActivePayingCustomerId(null);
    setGameState('TITLE_MENU');
  }, [turnRadioOff]);

  const triggerRadioNews = useCallback(async () => {
    if (radioNewsBusyRef.current || stateRef.current.gameState !== 'PLAYING') return;
    const reqId = ++radioRequestIdRef.current;
    radioNewsBusyRef.current = true;
    setRadioNewsBusy(true);
    setRadioSpeaking(true);
    nepaliAudio.playRadioTune();

    try {
      const res = await fetch('/api/radio-news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          day: stateRef.current.day,
          shopLevel: stateRef.current.bonuses.tier.level,
          topicSeed: Math.floor(Math.random() * 1000),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        nepali?: string;
        roman?: string;
        error?: string;
      };
      if (
        reqId !== radioRequestIdRef.current ||
        stateRef.current.gameState !== 'PLAYING'
      ) {
        setRadioSpeaking(false);
        return;
      }
      if (!res.ok || !data.nepali || !data.roman) {
        setRadioSpeaking(false);
        return;
      }

      setVoiceError(null);
      const newsId = Date.now();
      setRadioNews({ id: newsId, nepali: data.nepali, roman: data.roman });
      nepaliAudio.speakRadioNews(data.nepali, data.roman, () => {
        setRadioSpeaking(false);
      });
      window.setTimeout(() => {
        setRadioNews((curr) => (curr?.id === newsId ? null : curr));
      }, 9500);
    } catch {
      setRadioSpeaking(false);
    } finally {
      if (reqId === radioRequestIdRef.current) {
        radioNewsBusyRef.current = false;
        setRadioNewsBusy(false);
      }
    }
  }, []);

  // Ensure radio & ambient sounds always turn off on Main Menu and silence broadcasts when not actively playing
  useEffect(() => {
    if (gameState === 'TITLE_MENU') {
      turnRadioOff();
      nepaliAudio.setCookingSizzle(false);
      nepaliAudio.setRainAmbiance(false);
    } else if (gameState !== 'PLAYING') {
      radioRequestIdRef.current += 1;
      radioNewsBusyRef.current = false;
      setRadioSpeaking(false);
      setRadioNewsBusy(false);
      setRadioNews(null);
      nepaliAudio.stopRadio();
    }
  }, [gameState, turnRadioOff]);

  useEffect(() => {
    if (gameState === 'PLAYING' && !window.history.state?.newariKhajaGame) {
      window.history.pushState({ newariKhajaGame: true }, '');
    }
  }, [gameState]);

  useEffect(() => {
    const handlePopState = () => {
      if (stateRef.current.gameState !== 'TITLE_MENU') {
        exitToTitleMenu();
      } else {
        turnRadioOff();
      }
    };
    const handlePageHide = () => {
      turnRadioOff();
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pagehide', handlePageHide);
    const handleFsChange = () => setIsFullscreen(isInFullscreen());
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, [exitToTitleMenu, turnRadioOff]);

  // Folk music (pauses cleanly while Radio Samachar anchor is speaking)
  useEffect(() => {
    if (gameState === 'PLAYING' && !muted && musicEnabled && !bazaarOpen && !radioSpeaking) {
      nepaliAudio.startFolkMusic();
    } else {
      nepaliAudio.stopFolkMusic();
    }
    return () => nepaliAudio.stopFolkMusic();
  }, [gameState, muted, musicEnabled, bazaarOpen, radioSpeaking]);

  // Subtle cozy rain ambiance when raining outside
  useEffect(() => {
    const rainActive = gameState === 'PLAYING' && !bazaarOpen && !muted && weather === 'rainy';
    nepaliAudio.setRainAmbiance(rainActive);
    return () => nepaliAudio.setRainAmbiance(false);
  }, [gameState, bazaarOpen, muted, weather]);

  // Periodic Radio Samachar while radio stays ON
  useEffect(() => {
    if (gameState !== 'PLAYING' || muted || !musicEnabled || bazaarOpen) return;
    const initialTimer = window.setTimeout(() => {
      void triggerRadioNews();
    }, 6500);
    const interval = window.setInterval(() => {
      void triggerRadioNews();
    }, 38000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [gameState, muted, musicEnabled, bazaarOpen, triggerRadioNews]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      nepaliAudio.setMuted(next, next);
      return next;
    });
  }, []);

  const commitDailyStreakVisit = useCallback((announceFirstDay = false) => {
    const { nextState, status, previousStreak } = recordDailyVisit(
      stateRef.current.streakState,
      new Date()
    );
    stateRef.current.streakState = nextState;
    stateRef.current.streakReward = getDailyStreakReward(Math.max(1, nextState.streakCount));
    setStreakState(nextState);
    saveStoredStreak(nextState);

    if (
      status === 'continued' ||
      status === 'reset' ||
      (status === 'started' && announceFirstDay)
    ) {
      const reward = getDailyStreakReward(nextState.streakCount);
      const bannerId = Date.now();
      setStreakBanner({
        id: bannerId,
        status,
        streakCount: nextState.streakCount,
        previousStreak,
        bonusPct: reward.bonusPct,
        multiplier: reward.revenueMultiplier,
      });
      window.setTimeout(() => {
        setStreakBanner((curr) => (curr?.id === bannerId ? null : curr));
      }, 5200);
    }
  }, []);

  // Automatically record streak progression if midnight crosses while playing
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const todayKey = getLocalDateKey();
    if (streakState.lastPlayedDate && streakState.lastPlayedDate !== todayKey) {
      commitDailyStreakVisit(false);
    }
  }, [gameState, localClock.dateText, streakState.lastPlayedDate, commitDailyStreakVisit]);

  const resetDayBoard = useCallback((burnerCount: number) => {
    setDayTimeLeft(DAY_DURATION_SEC);
    setDaySales(0);
    setDayTips(0);
    setDayStreakBonusRs(0);
    setDayStreakBonusXp(0);
    setCustomersServedToday(0);
    setCustomersLostToday(0);
    setReputation(5);
    setComboCount(0);
    setComboTimeLeft(0);
    setBestComboToday(0);
    setMissionFastServedCount(0);
    setMissionFavoritesServedCount(0);
    setMissionDishServedCount(0);
    setMissionClaimed(false);
    setMissionBanner(null);
    setWeatherBanner(null);
    weatherTimerRef.current = WEATHER_PHASE_SEC;
    setPanOnStove(false);
    setCustomers([]);
    setReadyTray([]);
    setStations(makeInitialStations(burnerCount));
    setSelectedStationIndex(0);
    setActivePayingCustomerId(null);
    setChangeGivenNotes([]);
    setGallaCounts({ ...INITIAL_GALLA_COUNTS });
    spawnTimerRef.current = 0.6;
    warnedCustomerIdsRef.current.clear();
    prevCustomerPhaseRef.current.clear();
    lostProcessedIdsRef.current.clear();
  }, []);

  const startNewCareer = useCallback(() => {
    nepaliAudio.unlock();
    if (isMobileViewport()) {
      void enterFullscreen(true);
    }
    commitDailyStreakVisit(true);
    prevLevelRef.current = 1;
    setMoney(INITIAL_SAVE.money);
    setDay(1);
    setXp(0);
    setLevelUpBanner(null);
    setUnlockedDishes([...INITIAL_SAVE.unlockedDishes]);
    setOwnedDecor([]);
    setOwnedEquipment([]);
    setTotalServed(0);
    setFlameOn(false);
    setWeather(getStartingWeatherForDay(1));
    setDailyMission(getDailyMissionForDay(1, 1, [...INITIAL_SAVE.unlockedDishes]));
    resetDayBoard(2);
    setBazaarOpen(false);
    setGameState('PLAYING');
    nepaliAudio.playShopUpgrade();
    nepaliAudio.speakNepali(
      'Kaji Dai',
      'जोजोलपा! नेवारी खाजा घर खुल्यो है!',
      'Jojolapa! Newari Khaja Ghar khulyo hai!',
      { priority: true }
    );
  }, [commitDailyStreakVisit, resetDayBoard]);

  const continueCareer = useCallback(() => {
    nepaliAudio.unlock();
    if (isMobileViewport()) {
      void enterFullscreen(true);
    }
    commitDailyStreakVisit(false);
    setWeather(getStartingWeatherForDay(day));
    setDailyMission(getDailyMissionForDay(day, bonuses.tier.level, unlockedDishes));
    resetDayBoard(bonuses.burnerCount);
    setBazaarOpen(false);
    setGameState('PLAYING');
    nepaliAudio.playShopUpgrade();
    nepaliAudio.speakNepali(
      'Kaji Dai',
      'जोजोलपा! आज पनि मिठो खाजा बेचौँ!',
      'Jojolapa! Aaja pani mitho khaja bechau!',
      { priority: true }
    );
  }, [
    commitDailyStreakVisit,
    day,
    bonuses.tier.level,
    bonuses.burnerCount,
    unlockedDishes,
    resetDayBoard,
  ]);

  const startNextDay = useCallback(() => {
    nepaliAudio.unlock();
    commitDailyStreakVisit(false);
    const nextDay = day + 1;
    setDay(nextDay);
    setWeather(getStartingWeatherForDay(nextDay));
    setDailyMission(getDailyMissionForDay(nextDay, bonuses.tier.level, unlockedDishes));
    resetDayBoard(bonuses.burnerCount);
    setGameState('PLAYING');
    nepaliAudio.playShopUpgrade();
    nepaliAudio.speakNepali(
      'Kaji Dai',
      'नयाँ दिन सुरु भयो! स्वागतम्!',
      'Naya din suru bhayo! Swagatam!',
      { priority: true }
    );
  }, [
    commitDailyStreakVisit,
    day,
    bonuses.tier.level,
    bonuses.burnerCount,
    unlockedDishes,
    resetDayBoard,
  ]);

  const spawnCustomer = useCallback(() => {
    const {
      customers: currCustomers,
      bonuses: currBonuses,
      unlockedDishes: dishesPool,
      day: currDay,
      weather: currWeather,
    } = stateRef.current;

    const weatherDef = getWeatherDefinition(currWeather);

    const activeOccupying = currCustomers.filter((c) => c.phase !== 'walking_out');
    if (activeOccupying.length >= currBonuses.maxCustomers) return;

    const occupiedSlots = new Set(activeOccupying.map((c) => c.slotIndex));
    const freeSlots: number[] = [];
    for (let i = 0; i < currBonuses.maxCustomers; i++) {
      if (!occupiedSlots.has(i)) freeSlots.push(i);
    }
    if (freeSlots.length === 0) return;

    const slotIndex = freeSlots[Math.floor(Math.random() * freeSlots.length)];
    const eligibleArchetypes = CUSTOMER_ARCHETYPES.filter(
      (a) => a.minShopLevel <= currBonuses.tier.level
    );
    const archetype =
      eligibleArchetypes[Math.floor(Math.random() * eligibleArchetypes.length)];

    const maxItems = Math.min(currBonuses.tier.maxOrderItems, currDay >= 2 ? 3 : 2);
    const minItems = Math.min(maxItems, archetype.minOrderItems ?? 1);
    let orderCount =
      maxItems >= 3 && Math.random() < 0.28
        ? 3
        : maxItems >= 2 && Math.random() < 0.48
        ? 2
        : 1;
    orderCount = Math.max(minItems, orderCount);

    const orders: { dishId: DishId; served: boolean }[] = [];
    let billAmount = 0;
    for (let i = 0; i < orderCount; i++) {
      const chosenId = pickWeightedCustomerDish(
        dishesPool,
        archetype.favorites,
        currWeather
      );
      orders.push({ dishId: chosenId, served: false });

      const dishDef = DISHES.find((d) => d.id === chosenId)!;
      billAmount += getDishEffectivePrice(
        dishDef,
        currBonuses.priceMultiplier,
        currBonuses.drinkBonusRs
      );
    }

    const payment = generateCustomerPayment(billAmount, archetype.paymentStyle);
    const patienceMax =
      (archetype.patienceSec + (orderCount - 1) * 7) *
      currBonuses.patienceMultiplier *
      weatherDef.patienceMultiplier;

    const fromLeft = Math.random() < 0.5;
    const newCustomer: ActiveCustomer3D = {
      instanceId: `cust_${uidCounterRef.current++}`,
      slotIndex,
      archetypeId: archetype.id,
      name: archetype.label,
      nepaliName: archetype.nepaliLabel,
      phase: 'walking_in',
      walkX: fromLeft ? -1.1 : 1.1,
      approach: 0,
      stridePhase: 0,
      orders,
      billAmount,
      paidNotes: payment.notes,
      paidTotal: payment.totalPaid,
      patienceLeft: patienceMax,
      maxPatience: patienceMax,
      tipMultiplier: archetype.tipMultiplier,
    };

    setCustomers((prev) => [...prev, newCustomer]);
  }, []);

  // Move finished dishes (st.ready === true) onto readyTray safely outside React's state updater
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const freeSlots = bonuses.trayCapacity - readyTray.length;
    if (freeSlots <= 0) return;

    const readyStations = stations.filter((st) => st.ready && st.targetDishId);
    if (readyStations.length === 0) return;

    const toMove = readyStations.slice(0, freeSlots);
    const moveSlots = new Set(toMove.map((s) => s.slotIndex));
    const newPlates: ReadyPlate3D[] = toMove.map((s) => ({
      id: `plate_${uidCounterRef.current++}`,
      dishId: s.targetDishId!,
    }));

    setStations((prev) =>
      prev.map((s) =>
        moveSlots.has(s.slotIndex)
          ? {
              ...s,
              targetDishId: null,
              addedIngredients: [],
              cooking: false,
              cookProgress: 0,
              ready: false,
            }
          : s
      )
    );
    setReadyTray((prev) => [...prev, ...newPlates]);
    nepaliAudio.playDishReady();
  }, [gameState, stations, readyTray.length, bonuses.trayCapacity]);

  // Handle customer arrival, low-patience warning, and impatient exit audio/counters purely from state transitions
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const prevMap = prevCustomerPhaseRef.current;
    const activeIds = new Set(customers.map((c) => c.instanceId));
    for (const id of prevMap.keys()) {
      if (!activeIds.has(id)) {
        prevMap.delete(id);
        warnedCustomerIdsRef.current.delete(id);
        lostProcessedIdsRef.current.delete(id);
      }
    }

    let lostNow = 0;
    for (const c of customers) {
      const prevPhase = prevMap.get(c.instanceId);
      if (prevPhase === 'walking_in' && c.phase === 'ordering') {
        nepaliAudio.playCustomerArrive();
        const firstDish = DISHES.find((d) => d.id === c.orders[0]?.dishId);
        if (firstDish) {
          nepaliAudio.speakNepali(
            c.name,
            `दाई, एक प्लेट ${firstDish.nepaliName} दिनुस् न!`,
            `Dai, ek plate ${firstDish.romanName} dinus na!`
          );
        }
      }

      if (
        c.phase === 'ordering' &&
        c.patienceLeft / c.maxPatience < 0.25 &&
        !warnedCustomerIdsRef.current.has(c.instanceId)
      ) {
        warnedCustomerIdsRef.current.add(c.instanceId);
        nepaliAudio.speakNepali(
          'Customer',
          'अलि छिटो गरौँ न दाई!',
          'Ali chhito garau na dai!'
        );
      }

      if (
        prevPhase === 'ordering' &&
        c.phase === 'walking_out' &&
        !lostProcessedIdsRef.current.has(c.instanceId)
      ) {
        lostProcessedIdsRef.current.add(c.instanceId);
        lostNow++;
      }

      prevMap.set(c.instanceId, c.phase);
    }

    if (lostNow > 0) {
      setCustomersLostToday((n) => n + lostNow);
      setReputation((r) => Math.max(1, r - lostNow));
      setComboCount(0);
      setComboTimeLeft(0);
      nepaliAudio.playCustomerAngry();
      nepaliAudio.speakNepali(
        'Customer',
        'ढिलो भयो दाई, म गएँ!',
        'Dhilo bhayo dai, ma gaye!',
        { pitch: 0.9 }
      );
    }
  }, [gameState, customers]);

  // Frame tick driven by Three.js engine loop
  const handleTick = useCallback(
    (dt: number) => {
      const {
        gameState: gs,
        bazaarOpen: bOpen,
        dayTimeLeft: timeLeft,
        bonuses: currBonuses,
        customers: currCustomers,
        flameOn: isFlameOn,
      } = stateRef.current;

      if (gs !== 'PLAYING' || bOpen) return;

      // 1. Day clock & active combo countdown (pauses while Galla cash drawer is open)
      const nextTimeLeft = Math.max(0, timeLeft - dt);
      setDayTimeLeft(nextTimeLeft);

      if (!stateRef.current.activePayingCustomerId && stateRef.current.comboTimeLeft > 0) {
        const nextComboTime = Math.max(0, stateRef.current.comboTimeLeft - dt);
        setComboTimeLeft(nextComboTime);
        if (nextComboTime <= 0) {
          setComboCount(0);
        }
      }

      // 1b. Dynamic weather cycle (Sunny -> Cloudy -> Rainy -> Sunny every ~30s)
      if (nextTimeLeft > 12) {
        weatherTimerRef.current -= dt;
        if (weatherTimerRef.current <= 0) {
          weatherTimerRef.current = WEATHER_PHASE_SEC;
          const nextWeather = getNextWeather(stateRef.current.weather);
          stateRef.current.weather = nextWeather;
          setWeather(nextWeather);
          const bannerId = Date.now();
          setWeatherBanner({ id: bannerId, weather: nextWeather });
          window.setTimeout(() => {
            setWeatherBanner((curr) => (curr?.id === bannerId ? null : curr));
          }, 4000);
          if (nextWeather === 'rainy') {
            nepaliAudio.speakNepali(
              'Kaji Dai',
              'पानी पर्न थाल्यो! अब आलु तामा झोल धेरै बिक्छ है!',
              'Pani parna thalyo! Aba Aalu Tama jhol dherai bikchha hai!'
            );
          }
        }
      }

      // 2. Spawn customers (combo reputation buzz & active weather adjust traffic)
      if (nextTimeLeft > 6) {
        const weatherDef = getWeatherDefinition(stateRef.current.weather);
        spawnTimerRef.current -=
          dt *
          currBonuses.trafficMultiplier *
          stateRef.current.comboBoost.trafficBonusMultiplier *
          weatherDef.trafficMultiplier;
        if (spawnTimerRef.current <= 0) {
          spawnCustomer();
          const baseInterval = Math.max(3.4, 6.4 - stateRef.current.day * 0.2);
          spawnTimerRef.current = baseInterval + Math.random() * 2.0;
        }
      }

      // 3. Advance cooking stations (requires stove flame ON for heated dishes!)
      setStations((prevStations) => {
        let changed = false;
        const next = prevStations.map((st) => {
          if (!st.cooking || st.ready || !st.targetDishId) return st;
          if (!isFlameOn) return st; // Heat dishes only cook when gas flame is ON!
          changed = true;
          const prog = st.cookProgress + dt / st.cookDuration;
          if (prog >= 1) {
            return { ...st, cooking: false, cookProgress: 1, ready: true };
          }
          return { ...st, cookProgress: prog };
        });

        return changed ? next : prevStations;
      });

      // 4. Advance walking & waiting customers
      setCustomers((prev) => {
        if (prev.length === 0) return prev;
        const nextList: ActiveCustomer3D[] = [];
        for (const c of prev) {
          if (c.phase === 'walking_in') {
            const nextApproach = Math.min(1, c.approach + dt * 0.65);
            if (nextApproach >= 1) {
              nextList.push({
                ...c,
                phase: 'ordering',
                approach: 1,
                stridePhase: 0,
              });
            } else {
              nextList.push({
                ...c,
                approach: nextApproach,
                stridePhase: c.stridePhase + dt * 11,
              });
            }
          } else if (c.phase === 'walking_out') {
            const nextApproach = Math.max(0, c.approach - dt * 0.8);
            const exitDir = c.slotIndex <= 1 ? -0.38 : 0.38;
            const nextWalkX = c.walkX + exitDir * dt;
            if (nextWalkX > -1.35 && nextWalkX < 1.35) {
              nextList.push({
                ...c,
                approach: nextApproach,
                walkX: nextWalkX,
                stridePhase: c.stridePhase + dt * 11,
              });
            }
          } else {
            const nextPatience = c.patienceLeft - dt;
            if (nextPatience <= 0) {
              nextList.push({
                ...c,
                phase: 'walking_out',
                walkX: c.slotIndex === 0 ? -0.25 : c.slotIndex === 1 ? 0 : 0.25,
                approach: 0.9,
              });
            } else {
              nextList.push({ ...c, patienceLeft: nextPatience });
            }
          }
        }
        return nextList;
      });

      // 5. End of day check
      const stillAtCounter = currCustomers.some((c) => c.phase !== 'walking_out');
      if (nextTimeLeft <= 0 && !stillAtCounter) {
        const baseEndXp = 60;
        const endDayXp = Math.round(baseEndXp * stateRef.current.streakReward.xpMultiplier);
        const bonusXp = Math.max(0, endDayXp - baseEndXp);
        setXp((prevXp) => prevXp + endDayXp);
        if (bonusXp > 0) {
          setDayStreakBonusXp((prev) => prev + bonusXp);
        }
        setGameState('DAY_SUMMARY');
        nepaliAudio.playDayComplete();
        nepaliAudio.speakNepali(
          'Kaji Dai',
          'आजको पसल बन्द भयो! राम्रो व्यापार भयो!',
          'Aaja ko pasal banda bhayo! Ramro byapar bhayo!',
          { priority: true }
        );
      }
    },
    [spawnCustomer]
  );

  const isHeatStationSlot = useCallback((slotIndex: number, equipment: EquipmentId[]) => {
    if (slotIndex === 0) return true;
    if (slotIndex === 1) return equipment.includes('extra_stove_3');
    return true;
  }, []);

  // Dish preparation handlers
  const handleStartDishOnStation = useCallback(
    (dishId: DishId) => {
      if (gameState !== 'PLAYING' || bazaarOpen) return;
      if (!unlockedDishes.includes(dishId)) return;
      const dishDef = DISHES.find((d) => d.id === dishId);
      if (!dishDef) return;

      if (dishDef.needsHeat && !stateRef.current.panOnStove) {
        nepaliAudio.playIngredientDrop();
        nepaliAudio.speakNepali(
          'Kaji Dai',
          'पहिले भाँडा ग्यासमाथि राख्नुस् है!',
          'Paila bhadha gas mathi rakhnus hai!'
        );
        return;
      }

      const currStations = stateRef.current.stations;
      const existingMatch = currStations.find(
        (s) => s.targetDishId === dishId && !s.cooking && !s.ready
      );
      if (existingMatch) {
        setSelectedStationIndex(existingMatch.slotIndex);
        return;
      }

      const equip = stateRef.current.ownedEquipment;
      let targetIdx = -1;
      if (!dishDef.needsHeat && currStations[1] && !currStations[1].targetDishId) {
        targetIdx = 1;
      } else if (dishDef.needsHeat) {
        const freeHeat = currStations.find(
          (s) => !s.targetDishId && isHeatStationSlot(s.slotIndex, equip)
        );
        if (freeHeat) targetIdx = freeHeat.slotIndex;
      } else {
        const selected = currStations[selectedStationIndex];
        if (selected && !selected.targetDishId) {
          targetIdx = selectedStationIndex;
        } else {
          targetIdx = currStations.findIndex((s) => s.targetDishId === null);
        }
      }
      if (targetIdx === -1) return;

      nepaliAudio.playIngredientDrop();
      setSelectedStationIndex(targetIdx);
      setStations((prev) =>
        prev.map((s) =>
          s.slotIndex === targetIdx
            ? {
                ...s,
                targetDishId: dishId,
                addedIngredients: [],
                cooking: false,
                cookProgress: 0,
                ready: false,
              }
            : s
        )
      );
    },
    [gameState, bazaarOpen, unlockedDishes, selectedStationIndex, isHeatStationSlot]
  );

  const handleAddIngredient = useCallback(
    (ingredientId: IngredientId) => {
      if (gameState !== 'PLAYING' || bazaarOpen) return;
      const currStations = stateRef.current.stations;
      const neededDishes = new Set<DishId>();
      for (const c of stateRef.current.customers) {
        if (c.phase === 'ordering') {
          for (const o of c.orders) {
            if (!o.served) neededDishes.add(o.dishId);
          }
        }
      }

      const unlockedList = DISHES.filter((d) => unlockedDishes.includes(d.id));
      const equip = stateRef.current.ownedEquipment;

      // 1. Try adding to an already started station (order-independent!)
      const stationOrder = [
        selectedStationIndex,
        ...currStations.map((s) => s.slotIndex).filter((i) => i !== selectedStationIndex),
      ];
      let targetIdx = -1;
      for (const idx of stationOrder) {
        const st = currStations[idx];
        if (!st || st.cooking || st.ready || st.addedIngredients.length === 0) continue;
        const canHeatHere = isHeatStationSlot(idx, equip);
        const candidateSet = [...st.addedIngredients, ingredientId];
        const fitsStationDish =
          st.targetDishId &&
          isSubsetIngredients(
            candidateSet,
            DISHES.find((d) => d.id === st.targetDishId)?.recipe ?? []
          );
        const fitsAnyUnlocked = unlockedList.some(
          (d) => (canHeatHere || !d.needsHeat) && isSubsetIngredients(candidateSet, d.recipe)
        );
        if (fitsStationDish || fitsAnyUnlocked) {
          targetIdx = idx;
          break;
        }
      }

      // 2. Also check an empty station that already had targetDishId manually picked
      if (targetIdx === -1) {
        for (const idx of stationOrder) {
          const st = currStations[idx];
          if (!st || st.cooking || st.ready || !st.targetDishId || st.addedIngredients.length > 0) {
            continue;
          }
          const def = DISHES.find((d) => d.id === st.targetDishId);
          if (def && isSubsetIngredients([ingredientId], def.recipe)) {
            targetIdx = idx;
            break;
          }
        }
      }

      // 3. Otherwise start directly on a free station by clicking any ingredient!
      if (targetIdx === -1) {
        const matchingDishes = unlockedList.filter((d) =>
          isSubsetIngredients([ingredientId], d.recipe)
        );
        if (matchingDishes.length === 0) return;

        const orderedMatches = matchingDishes.filter((d) => neededDishes.has(d.id));
        const preferredDish = orderedMatches[0] ?? matchingDishes[0];

        if (preferredDish.needsHeat) {
          if (!stateRef.current.panOnStove && currStations[0]?.targetDishId === null) {
            nepaliAudio.playIngredientDrop();
            nepaliAudio.speakNepali(
              'Kaji Dai',
              'पहिले भाँडा ग्यासमाथि राख्नुस् है!',
              'Paila bhadha gas mathi rakhnus hai!'
            );
            return;
          }
          const heatSlot = [0, 2, 3].find(
            (i) =>
              currStations[i] &&
              currStations[i].targetDishId === null &&
              (i !== 0 || stateRef.current.panOnStove)
          );
          if (heatSlot !== undefined) {
            targetIdx = heatSlot;
          } else if (
            currStations[1] &&
            currStations[1].targetDishId === null &&
            isHeatStationSlot(1, equip)
          ) {
            targetIdx = 1;
          } else {
            if (!stateRef.current.panOnStove) {
              nepaliAudio.playIngredientDrop();
              nepaliAudio.speakNepali(
                'Kaji Dai',
                'पहिले भाँडा ग्यासमाथि राख्नुस् है!',
                'Paila bhadha gas mathi rakhnus hai!'
              );
              return;
            }
            return;
          }
        } else {
          if (currStations[1] && currStations[1].targetDishId === null) {
            targetIdx = 1;
          } else {
            targetIdx = currStations.findIndex(
              (s) => s.targetDishId === null && (s.slotIndex !== 0 || stateRef.current.panOnStove)
            );
          }
        }
      }

      if (targetIdx === -1) return;

      const existing = currStations[targetIdx];
      const nextIngredients = [...existing.addedIngredients, ingredientId];

      // Find exact recipe matches & partial recipe matches
      const canHeatTarget = isHeatStationSlot(targetIdx, equip);
      const exactMatches = unlockedList.filter(
        (d) => (canHeatTarget || !d.needsHeat) && isExactIngredients(nextIngredients, d.recipe)
      );
      const partialMatches = unlockedList.filter(
        (d) => (canHeatTarget || !d.needsHeat) && isSubsetIngredients(nextIngredients, d.recipe)
      );

      // Avoid auto-finishing Chiura Choila (3 items) when customer only wants Samay Baji (4 items)
      let completedDish: (typeof exactMatches)[number] | null =
        exactMatches.find((d) => d.id === existing.targetDishId) ??
        exactMatches.find((d) => neededDishes.has(d.id)) ??
        exactMatches[0] ??
        null;

      if (
        completedDish?.id === 'chiura_choila' &&
        existing.targetDishId !== 'chiura_choila' &&
        !neededDishes.has('chiura_choila') &&
        neededDishes.has('samay_baji') &&
        unlockedDishes.includes('samay_baji')
      ) {
        completedDish = null;
      }

      setSelectedStationIndex(targetIdx);

      if (completedDish) {
        if (completedDish.needsHeat) {
          if (targetIdx === 0 && !stateRef.current.panOnStove) {
            nepaliAudio.playIngredientDrop();
            nepaliAudio.speakNepali(
              'Kaji Dai',
              'पहिले भाँडा ग्यासमाथि राख्नुस् है!',
              'Paila bhadha gas mathi rakhnus hai!'
            );
            return;
          }
          nepaliAudio.playSizzle();
          const duration = Math.max(
            0.85,
            completedDish.cookTimeSec / bonuses.speedMultiplier
          );
          setStations((prev) =>
            prev.map((s) =>
              s.slotIndex === targetIdx
                ? {
                    ...s,
                    targetDishId: completedDish!.id,
                    addedIngredients: nextIngredients,
                    cooking: true,
                    cookProgress: 0,
                    cookDuration: duration,
                    ready: false,
                  }
                : s
            )
          );
        } else if (stateRef.current.readyTray.length < bonuses.trayCapacity) {
          nepaliAudio.playDishReady();
          setReadyTray((prev) => [
            ...prev,
            { id: `plate_${uidCounterRef.current++}`, dishId: completedDish!.id },
          ]);
          setStations((prev) =>
            prev.map((s) =>
              s.slotIndex === targetIdx
                ? {
                    ...s,
                    targetDishId: null,
                    addedIngredients: [],
                    cooking: false,
                    cookProgress: 0,
                    ready: false,
                  }
                : s
            )
          );
        } else {
          // Tray is temporarily full: hold finished dish on station until a plate is served
          setStations((prev) =>
            prev.map((s) =>
              s.slotIndex === targetIdx
                ? {
                    ...s,
                    targetDishId: completedDish!.id,
                    addedIngredients: nextIngredients,
                    cooking: false,
                    cookProgress: 1,
                    ready: true,
                  }
                : s
            )
          );
        }
        return;
      }

      const bestPartial =
        partialMatches.find(
          (d) => d.id === existing.targetDishId && isSubsetIngredients(nextIngredients, d.recipe)
        ) ??
        partialMatches.find((d) => neededDishes.has(d.id)) ??
        partialMatches.sort((a, b) => a.recipe.length - b.recipe.length)[0];

      if (!bestPartial) return;

      nepaliAudio.playIngredientDrop();
      setStations((prev) =>
        prev.map((s) =>
          s.slotIndex === targetIdx
            ? { ...s, targetDishId: bestPartial.id, addedIngredients: nextIngredients }
            : s
        )
      );
    },
    [gameState, bazaarOpen, selectedStationIndex, unlockedDishes, bonuses, isHeatStationSlot]
  );

  const handleServeCustomer = useCallback((customerId: string) => {
    const currCustomers = stateRef.current.customers;
    const currTray = stateRef.current.readyTray;
    const target = currCustomers.find((c) => c.instanceId === customerId);
    if (!target) return;

    if (target.phase === 'paying') {
      setActivePayingCustomerId(customerId);
      setChangeGivenNotes([]);
      return;
    }

    if (target.phase !== 'ordering') return;

    const nextTray = [...currTray];
    let servedCount = 0;
    let favServedCount = 0;
    let targetDishServedCount = 0;
    const archetype = getCustomerArchetype(target.archetypeId);
    const missionDishId = stateRef.current.dailyMissionTargetDishId;
    const updatedOrders = target.orders.map((order) => {
      if (order.served) return order;
      const idx = nextTray.findIndex((p) => p.dishId === order.dishId);
      if (idx !== -1) {
        nextTray.splice(idx, 1);
        servedCount++;
        if (archetype.favorites.includes(order.dishId)) {
          favServedCount++;
        }
        if (missionDishId && order.dishId === missionDishId) {
          targetDishServedCount++;
        }
        return { ...order, served: true };
      }
      return order;
    });

    if (servedCount === 0) return;
    stateRef.current.readyTray = nextTray;
    setReadyTray(nextTray);
    if (favServedCount > 0) {
      setMissionFavoritesServedCount((n) => n + favServedCount);
    }
    if (targetDishServedCount > 0) {
      setMissionDishServedCount((n) => n + targetDishServedCount);
    }
    const baseServeXp = Math.round(servedCount * 20 * stateRef.current.comboBoost.xpMultiplier);
    const serveXp = Math.round(baseServeXp * stateRef.current.streakReward.xpMultiplier);
    const serveStreakXp = Math.max(0, serveXp - baseServeXp);
    setXp((prev) => prev + serveXp);
    if (serveStreakXp > 0) {
      setDayStreakBonusXp((prev) => prev + serveStreakXp);
    }
    nepaliAudio.playIngredientDrop();

    const allServed = updatedOrders.every((o) => o.served);
    if (allServed) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.instanceId === customerId
            ? {
                ...c,
                orders: updatedOrders,
                phase: 'paying',
                patienceLeft: Math.min(c.maxPatience, c.patienceLeft + 10),
              }
            : c
        )
      );
      setActivePayingCustomerId(customerId);
      setChangeGivenNotes([]);
      nepaliAudio.speakNepali(
        target.name,
        `मिठो छ दाई! यो रु. ${target.paidTotal} लिनुस्!`,
        `Mitho chha dai! Yo Rs. ${target.paidTotal} linus!`
      );
    } else {
      setCustomers((prev) =>
        prev.map((c) =>
          c.instanceId === customerId
            ? {
                ...c,
                orders: updatedOrders,
                patienceLeft: Math.min(c.maxPatience, c.patienceLeft + 6),
              }
            : c
        )
      );
    }
  }, []);

  const handleQuickServePlate = useCallback((plateId: string) => {
    const currTray = stateRef.current.readyTray;
    const currCustomers = stateRef.current.customers;
    const plate = currTray.find((p) => p.id === plateId);
    if (!plate) return;

    const candidates = currCustomers
      .filter(
        (c) =>
          c.phase === 'ordering' &&
          c.orders.some((o) => !o.served && o.dishId === plate.dishId)
      )
      .sort((a, b) => a.patienceLeft - b.patienceLeft);

    if (candidates.length === 0) return;
    const target = candidates[0];

    const nextTray = currTray.filter((p) => p.id !== plateId);
    stateRef.current.readyTray = nextTray;
    setReadyTray(nextTray);
    const archetype = getCustomerArchetype(target.archetypeId);
    if (archetype.favorites.includes(plate.dishId)) {
      setMissionFavoritesServedCount((n) => n + 1);
    }
    if (stateRef.current.dailyMissionTargetDishId === plate.dishId) {
      setMissionDishServedCount((n) => n + 1);
    }
    const baseServeXp = Math.round(20 * stateRef.current.comboBoost.xpMultiplier);
    const serveXp = Math.round(baseServeXp * stateRef.current.streakReward.xpMultiplier);
    const serveStreakXp = Math.max(0, serveXp - baseServeXp);
    setXp((prev) => prev + serveXp);
    if (serveStreakXp > 0) {
      setDayStreakBonusXp((prev) => prev + serveStreakXp);
    }
    nepaliAudio.playIngredientDrop();

    let marked = false;
    const updatedOrders = target.orders.map((o) => {
      if (!marked && !o.served && o.dishId === plate.dishId) {
        marked = true;
        return { ...o, served: true };
      }
      return o;
    });

    const allServed = updatedOrders.every((o) => o.served);
    if (allServed) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.instanceId === target.instanceId
            ? {
                ...c,
                orders: updatedOrders,
                phase: 'paying',
                patienceLeft: Math.min(c.maxPatience, c.patienceLeft + 10),
              }
            : c
        )
      );
      setActivePayingCustomerId(target.instanceId);
      setChangeGivenNotes([]);
      nepaliAudio.speakNepali(
        target.name,
        `लिनुस् पैसा रु. ${target.paidTotal}!`,
        `Linus paisa Rs. ${target.paidTotal}!`
      );
    } else {
      setCustomers((prev) =>
        prev.map((c) =>
          c.instanceId === target.instanceId
            ? {
                ...c,
                orders: updatedOrders,
                patienceLeft: Math.min(c.maxPatience, c.patienceLeft + 6),
              }
            : c
        )
      );
    }
  }, []);

  // Unified 3D raycast & projected label click dispatcher
  const handle3DAction = useCallback(
    (action: ClickAction) => {
      if (gameState !== 'PLAYING' || bazaarOpen) return;

      const currStations = stateRef.current.stations;
      const currTray = stateRef.current.readyTray;
      const currCustomers = stateRef.current.customers;
      const currBonuses = stateRef.current.bonuses;

      switch (action.type) {
        case 'place_pan':
          setPanOnStove(true);
          setSelectedStationIndex(0);
          nepaliAudio.playIngredientDrop();
          nepaliAudio.speakNepali(
            'Kaji Dai',
            'भाँडा ग्यासमाथि राख्यो!',
            'Bhadha gas mathi rakhyo!'
          );
          break;
        case 'toggle_flame':
          setFlameOn((f) => {
            const next = !f;
            if (next) nepaliAudio.playSizzle();
            else nepaliAudio.playIngredientDrop();
            return next;
          });
          break;
        case 'ingredient':
          handleAddIngredient(action.id);
          break;
        case 'station': {
          const st = currStations[action.index];
          if (st?.ready && st.targetDishId && currTray.length < currBonuses.trayCapacity) {
            setReadyTray((prev) => [
              ...prev,
              { id: `plate_${uidCounterRef.current++}`, dishId: st.targetDishId! },
            ]);
            setStations((prev) =>
              prev.map((s) =>
                s.slotIndex === action.index
                  ? {
                      ...s,
                      targetDishId: null,
                      addedIngredients: [],
                      cooking: false,
                      cookProgress: 0,
                      ready: false,
                    }
                  : s
              )
            );
            nepaliAudio.playDishReady();
          } else {
            setSelectedStationIndex(action.index);
          }
          break;
        }
        case 'ready_plate':
          handleQuickServePlate(action.plateId);
          break;
        case 'tray_serve': {
          const matchingPlate = currTray.find((p) =>
            currCustomers.some(
              (c) =>
                c.phase === 'ordering' &&
                c.orders.some((o) => !o.served && o.dishId === p.dishId)
            )
          );
          if (matchingPlate) {
            handleQuickServePlate(matchingPlate.id);
          } else if (currTray[0]) {
            handleQuickServePlate(currTray[0].id);
          }
          break;
        }
        case 'customer':
          handleServeCustomer(action.customerId);
          break;
        case 'galla': {
          const paying = currCustomers.find((c) => c.phase === 'paying');
          if (paying) {
            setActivePayingCustomerId(paying.instanceId);
            setChangeGivenNotes([]);
          }
          break;
        }
        case 'khata':
          setBazaarOpen(true);
          break;
        case 'radio':
          if (!musicEnabled) {
            setMusicEnabled(true);
            void triggerRadioNews();
          } else {
            turnRadioOff();
            nepaliAudio.playIngredientDrop();
          }
          break;
        case 'radio_news':
          setMusicEnabled(true);
          void triggerRadioNews();
          break;
        case 'dustbin':
          setStations((prev) =>
            prev.map((s) =>
              s.slotIndex === selectedStationIndex
                ? {
                    ...s,
                    targetDishId: null,
                    addedIngredients: [],
                    cooking: false,
                    cookProgress: 0,
                    ready: false,
                  }
                : s
            )
          );
          nepaliAudio.playIngredientDrop();
          break;
        case 'bucket':
          nepaliAudio.playSizzle();
          break;
        case 'dog':
          nepaliAudio.playDogBark(true);
          break;
      }
    },
    [
      gameState,
      bazaarOpen,
      handleAddIngredient,
      handleQuickServePlate,
      handleServeCustomer,
      selectedStationIndex,
      musicEnabled,
      triggerRadioNews,
      turnRadioOff,
    ]
  );

  // Complete Galla cash collection & send happy customer walking down the road!
  const handleCompleteCashTransaction = useCallback(() => {
    const payingList = customers.filter((c) => c.phase === 'paying');
    const target =
      payingList.find((c) => c.instanceId === activePayingCustomerId) ?? payingList[0];
    if (!target) return;

    const changeDue = Math.max(0, target.paidTotal - target.billAmount);
    const changeGiven = changeGivenNotes.reduce((a, b) => a + b, 0);
    if (changeDue > 0 && changeGiven !== changeDue) return;

    const isChain = stateRef.current.comboTimeLeft > 0;
    const nextCombo = isChain ? stateRef.current.comboCount + 1 : 1;
    const nextComboBoost = getComboBoost(nextCombo, true);
    setComboCount(nextCombo);
    setComboTimeLeft(COMBO_WINDOW_SEC);
    setBestComboToday((b) => Math.max(b, nextCombo));
    if (nextCombo >= 2) {
      setReputation((r) => Math.min(5, r + 1));
    }

    const patienceRatio = target.patienceLeft / target.maxPatience;
    if (patienceRatio >= 0.5) {
      setMissionFastServedCount((n) => n + 1);
    }
    const tipResult = calculateCustomerTip(
      target.archetypeId,
      target.billAmount,
      target.orders,
      patienceRatio,
      bonuses.tipMultiplier * nextComboBoost.tipBonusMultiplier
    );
    const tip = tipResult.tip;
    const baseEarned = target.billAmount + tip;
    const activeStreak = stateRef.current.streakReward;
    const streakRevenueBonus =
      activeStreak.revenueMultiplier > 1
        ? Math.max(1, Math.round(baseEarned * (activeStreak.revenueMultiplier - 1)))
        : 0;
    const netEarned = baseEarned + streakRevenueBonus;
    const baseXp = Math.round((35 + tipResult.xpBonus) * nextComboBoost.xpMultiplier);
    const gainedXp = Math.round(baseXp * activeStreak.xpMultiplier);
    const streakXpBonus = Math.max(0, gainedXp - baseXp);

    setMoney((m) => m + netEarned);
    setDaySales((s) => s + netEarned);
    setDayTips((t) => t + tip);
    if (streakRevenueBonus > 0) {
      setDayStreakBonusRs((s) => s + streakRevenueBonus);
    }
    if (streakXpBonus > 0) {
      setDayStreakBonusXp((x) => x + streakXpBonus);
    }
    setCustomersServedToday((n) => n + 1);
    setTotalServed((n) => n + 1);
    setXp((prev) => prev + gainedXp);
    setGallaCounts((prev) => {
      const next = { ...prev };
      for (const note of target.paidNotes) {
        next[note] = (next[note] ?? 0) + 1;
      }
      for (const note of changeGivenNotes) {
        next[note] = Math.max(0, (next[note] ?? 0) - 1);
      }
      return next;
    });
    const popupId = Date.now();
    setEarnPopup({
      id: popupId,
      amount: netEarned,
      tip,
      streakBonusRs: streakRevenueBonus,
      streakDays: activeStreak.streakCount,
      combo: nextCombo >= 2 ? nextCombo : 0,
      xpMultiplier: nextComboBoost.xpMultiplier,
      reason: tipResult.reasonNepali,
    });
    window.setTimeout(() => {
      setEarnPopup((curr) => (curr?.id === popupId ? null : curr));
    }, 2600);
    if (nextCombo >= 3) {
      nepaliAudio.playShopUpgrade();
    } else if (nextCombo === 2) {
      nepaliAudio.playDishReady();
    }

    warnedCustomerIdsRef.current.delete(target.instanceId);
    setCustomers((prev) =>
      prev.map((c) =>
        c.instanceId === target.instanceId
          ? {
              ...c,
              phase: 'walking_out',
              walkX: c.slotIndex === 0 ? -0.28 : c.slotIndex === 1 ? 0 : 0.28,
              approach: 1,
            }
          : c
      )
    );

    setActivePayingCustomerId(null);
    setChangeGivenNotes([]);
    nepaliAudio.playCashRegister();
    nepaliAudio.speakNepali(
      target.name,
      'धन्यवाद साहुजी! फेरि आउँछु!',
      'Dhanyabad Sahuji! Feri aauchhu!'
    );
  }, [customers, activePayingCustomerId, changeGivenNotes, bonuses]);

  const handleAutoFillChange = useCallback(() => {
    const payingList = customers.filter((c) => c.phase === 'paying');
    const target =
      payingList.find((c) => c.instanceId === activePayingCustomerId) ?? payingList[0];
    if (!target) return;

    const changeDue = Math.max(0, target.paidTotal - target.billAmount);
    if (changeDue === 0) {
      setChangeGivenNotes([]);
      return;
    }

    const tempCounts = { ...gallaCounts };
    const picked: RupeeDenomination[] = [];
    let rem = changeDue;

    for (const d of GALLA_DENOMINATIONS) {
      while (rem >= d && (tempCounts[d] ?? 0) > 0) {
        picked.push(d);
        tempCounts[d] -= 1;
        rem -= d;
      }
    }

    // If Galla ran out of small notes, exchange/top-up small notes from neighbor shop
    if (rem > 0) {
      const topUp: Partial<Record<RupeeDenomination, number>> = {};
      for (const d of GALLA_DENOMINATIONS) {
        while (rem >= d) {
          picked.push(d);
          topUp[d] = (topUp[d] ?? 0) + 1;
          rem -= d;
        }
      }
      setGallaCounts((prev) => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(topUp)) {
          const denom = Number(k) as RupeeDenomination;
          next[denom] = (next[denom] ?? 0) + (v ?? 0);
        }
        return next;
      });
      nepaliAudio.speakNepali(
        'Kaji Dai',
        'छिमेकी पसलबाट खुद्रा साटेर मिल्यो!',
        'Chhimeki pasal bata khudra satera milyo!'
      );
    }

    nepaliAudio.playIngredientDrop();
    setChangeGivenNotes(picked);
  }, [customers, activePayingCustomerId, gallaCounts]);

  // Bazaar Purchases
  const handleBuyDish = useCallback(
    (id: DishId) => {
      const dish = DISHES.find((d) => d.id === id);
      if (!dish || unlockedDishes.includes(id)) return;
      if (money < dish.unlockCost || bonuses.tier.level < dish.requiredShopLevel) return;
      setMoney((m) => m - dish.unlockCost);
      setUnlockedDishes((prev) => [...prev, id]);
      setXp((prev) => prev + 35);
      nepaliAudio.playShopUpgrade();
      nepaliAudio.speakNepali(
        'Kaji Dai',
        `बधाई छ! अब ${dish.nepaliName} पनि पाइन्छ!`,
        `Badhai chha! Aba ${dish.romanName} pani painchha!`,
        { priority: true }
      );
    },
    [money, unlockedDishes, bonuses.tier.level]
  );

  const handleBuyDecor = useCallback(
    (id: DecorId) => {
      const decor = DECORATIONS.find((d) => d.id === id);
      if (!decor || ownedDecor.includes(id) || money < decor.cost) return;
      setMoney((m) => m - decor.cost);
      setOwnedDecor((prev) => [...prev, id]);
      setXp((prev) => prev + 45);
      nepaliAudio.playShopUpgrade();
      nepaliAudio.speakNepali(
        'Kaji Dai',
        'वाह! पसल झन् राम्रो देखियो!',
        'Wah! Pasal jhan ramro dekhiyo!',
        { priority: true }
      );
    },
    [money, ownedDecor]
  );

  const handleBuyEquipment = useCallback(
    (id: EquipmentId) => {
      const equip = EQUIPMENT.find((e) => e.id === id);
      if (!equip || ownedEquipment.includes(id) || money < equip.cost) return;
      if (id === 'extra_stove_4' && !ownedEquipment.includes('extra_stove_3')) return;
      setMoney((m) => m - equip.cost);
      setOwnedEquipment((prev) => [...prev, id]);
      setXp((prev) => prev + 45);
      nepaliAudio.playShopUpgrade();
      nepaliAudio.speakNepali(
        'Kaji Dai',
        'नयाँ सामान आयो, अब छिटो पाक्छ!',
        'Naya saman aayo, aba chhito pakchha!',
        { priority: true }
      );
    },
    [money, ownedEquipment]
  );

  const handleResetProgress = useCallback(() => {
    const freshStreak: DailyStreakState = {
      streakCount: 0,
      lastPlayedDate: null,
      bestStreak: 0,
    };
    stateRef.current.streakState = freshStreak;
    stateRef.current.streakReward = getDailyStreakReward(1);
    setStreakState(freshStreak);
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    saveStoredStreak(freshStreak);
    startNewCareer();
  }, [startNewCareer]);

  // Keyboard shortcuts (F flame, B shop, M mute, Esc pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState === 'TITLE_MENU') return;

      if (e.key === 'Escape') {
        if (bazaarOpen) setBazaarOpen(false);
        else if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        if (gameState === 'PLAYING' && !bazaarOpen) {
          setFlameOn((f) => {
            const next = !f;
            if (next) nepaliAudio.playSizzle();
            return next;
          });
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        toggleMute();
        return;
      }

      if (e.key === 'b' || e.key === 'B') {
        if (gameState === 'PLAYING' || gameState === 'DAY_SUMMARY') {
          setBazaarOpen((o) => !o);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, bazaarOpen, toggleMute]);


  const missionProgress = useMemo(() => {
    switch (dailyMission.kind) {
      case 'serve_no_walkouts':
        return customersServedToday;
      case 'fast_service':
        return missionFastServedCount;
      case 'combo_streak':
        return bestComboToday;
      case 'favorite_dishes':
        return missionFavoritesServedCount;
      case 'specific_dish':
        return missionDishServedCount;
      case 'tips_earned':
        return dayTips;
      default:
        return 0;
    }
  }, [
    dailyMission.kind,
    customersServedToday,
    missionFastServedCount,
    bestComboToday,
    missionFavoritesServedCount,
    missionDishServedCount,
    dayTips,
  ]);

  const missionFailed =
    dailyMission.kind === 'serve_no_walkouts' && !missionClaimed && customersLostToday > 0;
  const missionCompleted =
    missionClaimed || (!missionFailed && missionProgress >= dailyMission.target);

  useEffect(() => {
    if (gameState !== 'PLAYING' || !missionCompleted || missionClaimed) return;
    setMissionClaimed(true);
    setMoney((m) => m + dailyMission.rewardRs);
    setXp((prev) => prev + dailyMission.rewardXp);
    setMissionBanner({
      id: dailyMission.id,
      title: dailyMission.title,
      rewardRs: dailyMission.rewardRs,
      rewardXp: dailyMission.rewardXp,
    });
    nepaliAudio.playShopUpgrade();
    nepaliAudio.speakNepali(
      'Kaji Dai',
      'स्याबास साहुजी! आजको मिसन पूरा भयो!',
      'Syabas Sahuji! Aaja ko mission pura bhayo!'
    );
    const t = window.setTimeout(() => {
      setMissionBanner((curr) => (curr?.id === dailyMission.id ? null : curr));
    }, 4500);
    return () => window.clearTimeout(t);
  }, [gameState, missionCompleted, missionClaimed, dailyMission]);

  if (gameState === 'TITLE_MENU') {
    const savedTier = getShopBonuses(ownedDecor, ownedEquipment, xp).tier;
    const streakPreview = previewDailyStreak(streakState);
    return (
      <TitleScreen
        hasSavedGame={Boolean(existingSave)}
        savedDay={day}
        savedMoney={money}
        savedShopTitle={`Lv.${savedTier.level} · ${savedTier.title}`}
        streakCount={streakPreview.displayStreakCount}
        bestStreak={streakState.bestStreak}
        streakStatus={streakPreview.status}
        streakReward={streakPreview.reward}
        muted={muted}
        onToggleMute={toggleMute}
        onStartNew={startNewCareer}
        onContinue={continueCareer}
      />
    );
  }

  const dayTarget = getDayTargetSales(day, bonuses.tier.level);
  const weatherDef = getWeatherDefinition(weather);

  return (
    <div className="fixed inset-0 w-screen h-dvh overflow-hidden bg-[#140e0b] text-[#fbf6ee] touch-none">
      <Khaja3DViewport
        flameOn={flameOn}
        panOnStove={panOnStove}
        radioOn={musicEnabled && !muted}
        radioNewsBusy={radioNewsBusy}
        weather={weather}
        unlockedDishes={unlockedDishes}
        ownedDecor={ownedDecor}
        ownedEquipment={ownedEquipment}
        priceMultiplier={bonuses.priceMultiplier}
        tipMultiplier={bonuses.tipMultiplier * comboBoost.tipBonusMultiplier}
        drinkBonusRs={bonuses.drinkBonusRs}
        maxCustomers={bonuses.maxCustomers}
        stations={stations}
        selectedStationIndex={selectedStationIndex}
        readyTray={readyTray}
        customers={customers}
        activePayingCustomerId={activePayingCustomerId}
        gallaCounts={gallaCounts}
        changeGivenNotes={changeGivenNotes}
        onTick={handleTick}
        on3DAction={handle3DAction}
        onStartDishOnStation={handleStartDishOnStation}
        onAddChangeNote={(val) => {
          nepaliAudio.playIngredientDrop();
          setChangeGivenNotes((prev) => [...prev, val]);
        }}
        onRemoveChangeNote={(idx) => {
          nepaliAudio.playIngredientDrop();
          setChangeGivenNotes((prev) => prev.filter((_, i) => i !== idx));
        }}
        onResetChangeNotes={() => {
          nepaliAudio.playIngredientDrop();
          setChangeGivenNotes([]);
        }}
        onAutoFillChange={handleAutoFillChange}
        onCompleteCashTransaction={handleCompleteCashTransaction}
        onCloseGallaDrawer={() => setActivePayingCustomerId(null)}
      />

      {/* UNIFIED COMPACT TOP HUD BAR (prevents left/right pill collisions on mobile landscape) */}
      <div className="pointer-events-none fixed top-0 inset-x-0 z-20 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-1.5 sm:px-3 sm:pt-2 flex items-start justify-between gap-2">
        {/* LEFT STATUS PILL (Day · Lv · Local Time · Weather) */}
        <div
          title={weatherDef.effectSummary}
          className="pointer-events-auto flex flex-col gap-1 px-2.5 py-1 lg:px-3.5 lg:py-2 rounded-xl bg-[#382315]/95 border border-amber-800/70 shadow-lg text-[11px] sm:text-xs font-semibold text-amber-100 min-w-0 max-w-[54vw] sm:max-w-none"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap overflow-hidden">
            <span className="text-amber-300 shrink-0">दिन {toNepaliDigits(day)}</span>
            <span aria-hidden="true" className="text-amber-500/70">·</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-[#140e0b] font-extrabold text-[10px] sm:text-[11px] shrink-0">
              Lv.{bonuses.tier.level}
            </span>
            <span className="hidden lg:inline text-amber-200/90 text-[11px] shrink-0">
              {bonuses.tier.nepaliTitle}
            </span>
            <span aria-hidden="true" className="text-amber-500/70">·</span>
            <span
              className="font-mono-tabular text-amber-100 shrink-0"
              title={`Local Date & Time (${localClock.regionLabel})`}
            >
              <span className="hidden md:inline">{localClock.compactDateText} · </span>
              {localClock.timeText}
            </span>
            <span className="hidden xl:inline text-[10px] text-amber-200/75 shrink-0">
              ({localClock.regionLabel})
            </span>
            <span aria-hidden="true" className="text-amber-500/70">·</span>
            <span
              className={`inline-flex items-center gap-1 shrink-0 ${
                weather === 'rainy'
                  ? 'text-sky-300'
                  : weather === 'cloudy'
                    ? 'text-slate-200'
                    : 'text-amber-300'
              }`}
            >
              {weather === 'rainy' ? (
                <CloudRain className="w-3.5 h-3.5 shrink-0" />
              ) : weather === 'cloudy' ? (
                <Cloud className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Sun className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{weatherDef.label}</span>
            </span>
            <span aria-hidden="true" className="text-amber-500/70">·</span>
            <span
              className="inline-flex items-center gap-1 text-orange-300 shrink-0 font-mono-tabular"
              title={`Daily Streak: ${streakReward.streakCount} consecutive day(s) · ${streakReward.revenueMultiplier}× Revenue & XP (+${streakReward.bonusPct}%)`}
            >
              <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span>{streakReward.streakCount}d</span>
              {streakReward.bonusPct > 0 && (
                <span className="hidden sm:inline text-emerald-300">
                  · {streakReward.revenueMultiplier}×
                </span>
              )}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2">
            <div className="flex-1 h-1.5 min-w-[110px] rounded-full bg-[#1e120a] overflow-hidden border border-amber-900/60">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${bonuses.levelProgress.progressPct}%` }}
              />
            </div>
            <span className="text-[10px] font-mono-tabular text-amber-200/85">
              {bonuses.levelProgress.nextTier
                ? `${bonuses.levelProgress.effectiveXp}/${bonuses.levelProgress.nextTargetXp} XP`
                : 'MAX LV'}
            </span>
          </div>

          <div className="hidden xl:flex items-center gap-1.5 text-[10px] font-medium text-amber-200/85 whitespace-nowrap">
            <span>{weatherDef.nepaliLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{weatherDef.effectSummary}</span>
          </div>
        </div>

        {/* RIGHT CONTROLS PILL (Sales · Stars · Bazaar · Mute · Pause) */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 px-2.5 py-1 lg:px-3.5 lg:py-1.5 rounded-xl bg-[#382315]/95 border border-amber-800/70 shadow-lg shrink-0">
          <div className="text-[11px] sm:text-xs whitespace-nowrap">
            <span className="hidden lg:inline text-amber-200/80 mr-1.5">आजको बिक्री</span>
            <span className="font-bold font-mono-tabular text-amber-300 text-xs sm:text-sm">
              रु {daySales.toLocaleString()}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-0.5 text-amber-400">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={`w-3.5 h-3.5 ${i < reputation ? 'fill-amber-400' : 'opacity-25'}`}
              />
            ))}
            {comboBoost.repBonus > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-orange-500 text-[#140e0b] text-[10px] font-extrabold">
                +{comboBoost.repBonus}★
              </span>
            )}
          </div>

          <button
            onClick={() => setBazaarOpen(true)}
            className="relative flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#140e0b] text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>बजार · रु {money.toLocaleString()}</span>
            {DISHES.some(
              (d) =>
                !unlockedDishes.includes(d.id) &&
                money >= d.unlockCost &&
                bonuses.tier.level >= d.requiredShopLevel
            ) && (
              <span className="ml-0.5 px-1 sm:px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold">
                नयाँ!
              </span>
            )}
          </button>

          <button
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 rounded-full bg-[#4e321e] hover:bg-[#613f26] text-amber-200 cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>

          {canFullscreen && (
            <button
              onClick={() => {
                void toggleFullscreen().then(setIsFullscreen);
              }}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Full Screen'}
              className="p-1.5 rounded-full bg-[#4e321e] hover:bg-[#613f26] text-amber-200 cursor-pointer shrink-0"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
          )}

          <button
            onClick={() => setGameState((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'))}
            aria-label="Pause game"
            className="p-1.5 rounded-full bg-[#4e321e] hover:bg-[#613f26] text-amber-200 cursor-pointer shrink-0"
          >
            <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>

      {earnPopup && (
        <div
          key={earnPopup.id}
          className={`pointer-events-none fixed right-2 sm:right-3 z-30 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold border border-emerald-200 shadow-lg whitespace-nowrap ${
            comboTimeLeft > 0 ? 'top-24 lg:top-28' : 'top-12 lg:top-16'
          }`}
        >
          +रु {earnPopup.amount}{' '}
          {earnPopup.tip > 0
            ? `(Tip +रु ${earnPopup.tip}${earnPopup.reason ? ` · ${earnPopup.reason}` : ''})`
            : ''}
          {earnPopup.streakBonusRs && earnPopup.streakBonusRs > 0
            ? ` · 🔥${earnPopup.streakDays}d +रु ${earnPopup.streakBonusRs}`
            : ''}
          {earnPopup.combo && earnPopup.combo >= 2
            ? ` · ⚡${earnPopup.combo}× (${earnPopup.xpMultiplier}× XP)`
            : ''}
        </div>
      )}

      {/* BACK-TO-BACK CUSTOMER COMBO COUNTER PILL */}
      {comboTimeLeft > 0 && comboCount >= 1 && (
        <div className="pointer-events-none fixed top-11 right-2 lg:top-16 lg:right-3 z-20">
          <div
            className={`px-2.5 py-1 lg:px-3 lg:py-1.5 rounded-xl border shadow-lg transition-all ${
              comboBoost.active
                ? 'bg-gradient-to-r from-[#7c2d12]/95 via-[#9a3412]/95 to-[#b45309]/95 border-amber-300 text-amber-50'
                : 'bg-[#2a1a10]/92 border-amber-700/70 text-amber-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs font-extrabold whitespace-nowrap">
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                {comboBoost.active ? (
                  <span>{comboCount}× COMBO!</span>
                ) : (
                  <span>Streak 1/{COMBO_WINDOW_SEC}s</span>
                )}
              </span>

              {comboBoost.active ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-300 text-[#140e0b] text-[10px] font-black font-mono-tabular">
                  {comboBoost.xpMultiplier}× XP · +{comboBoost.repBonus}★
                </span>
              ) : (
                <span className="hidden sm:inline text-[10px] font-medium text-amber-200/85">
                  अर्को छिटो दिनुस् → 1.5× XP
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-1.5">
              <div className="flex-1 h-1.5 min-w-[85px] sm:min-w-[110px] rounded-full bg-black/40 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${
                    comboBoost.active
                      ? 'bg-gradient-to-r from-yellow-300 via-amber-400 to-emerald-400'
                      : 'bg-amber-400'
                  }`}
                  style={{
                    width: `${Math.min(100, Math.round((comboTimeLeft / COMBO_WINDOW_SEC) * 100))}%`,
                  }}
                />
              </div>
              <span className="text-[9px] font-mono-tabular text-amber-200">
                {Math.ceil(comboTimeLeft)}s
              </span>
            </div>
          </div>
        </div>
      )}

      {/* DAILY MISSION OBJECTIVE CORNER WIDGET (top-left below header, away from 3D stove/ingredients) */}
      <div className="pointer-events-none fixed top-11 left-2 lg:top-[84px] lg:left-3 z-20">
        <div
          className={`pointer-events-auto rounded-xl border shadow-lg transition-colors ${
            missionCompleted
              ? 'bg-[#17281d]/95 border-emerald-500/70 text-emerald-50'
              : missionFailed
                ? 'bg-[#2a1515]/95 border-red-500/60 text-red-50'
                : 'bg-[#2a1a10]/95 border-amber-800/70 text-amber-50'
          } ${missionCollapsed ? 'px-2.5 py-1' : 'px-3 py-2 w-[210px] sm:w-[245px]'}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold">
              {missionCompleted ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : missionFailed ? (
                <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              ) : (
                <Target className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span className="truncate">
                {missionCollapsed
                  ? `Mission: ${Math.min(missionProgress, dailyMission.target)}/${dailyMission.target}`
                  : `Daily Mission · ${dailyMission.nepaliTitle}`}
              </span>
            </div>
            <button
              onClick={() => setMissionCollapsed((c) => !c)}
              aria-label={missionCollapsed ? 'Expand daily mission' : 'Collapse daily mission'}
              className="p-0.5 rounded hover:bg-white/10 text-amber-200/80 cursor-pointer shrink-0"
            >
              {missionCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {!missionCollapsed && (
            <>
              <p className="mt-1 text-[11px] leading-snug text-stone-200">
                {dailyMission.description}
              </p>

              <div className="mt-1.5 flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-black/45 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      missionCompleted
                        ? 'bg-emerald-400'
                        : missionFailed
                          ? 'bg-red-400'
                          : 'bg-amber-400'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((missionProgress / Math.max(1, dailyMission.target)) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] font-mono-tabular font-semibold text-amber-200 shrink-0">
                  {dailyMission.kind === 'tips_earned'
                    ? `रु ${Math.min(missionProgress, dailyMission.target)}/${dailyMission.target}`
                    : `${Math.min(missionProgress, dailyMission.target)}/${dailyMission.target}`}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between text-[10px] font-mono-tabular">
                {missionCompleted ? (
                  <span className="text-emerald-300 font-semibold">
                    Cleared · +रु {dailyMission.rewardRs} · +{dailyMission.rewardXp} XP
                  </span>
                ) : missionFailed ? (
                  <span className="text-red-300 font-semibold">
                    Failed (customer left)
                  </span>
                ) : (
                  <span className="text-amber-300/90">
                    Reward: +रु {dailyMission.rewardRs} · +{dailyMission.rewardXp} XP
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* DAILY MISSION COMPLETE CELEBRATION BANNER */}
      {missionBanner && (
        <div className="pointer-events-auto fixed top-14 lg:top-20 left-1/2 -translate-x-1/2 z-30 w-max max-w-[90vw]">
          <button
            onClick={() => setMissionBanner(null)}
            className="flex flex-col items-center px-5 py-2.5 rounded-xl bg-emerald-700 border border-emerald-300 text-white shadow-2xl cursor-pointer"
          >
            <span className="text-xs font-bold text-emerald-100">
              Daily Mission Complete · आजको मिसन पूरा!
            </span>
            <span className="text-sm font-extrabold">
              {missionBanner.title} · +रु {missionBanner.rewardRs} · +{missionBanner.rewardXp} XP
            </span>
          </button>
        </div>
      )}

      {/* DAILY STREAK WELCOME / MULTIPLIER TOAST BANNER */}
      {streakBanner && !missionBanner && (
        <div className="pointer-events-auto fixed top-14 lg:top-20 left-1/2 -translate-x-1/2 z-30 w-max max-w-[90vw]">
          <button
            onClick={() => setStreakBanner(null)}
            className="flex flex-col items-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7c2d12] via-[#b45309] to-[#7c2d12] border border-amber-300 text-amber-50 shadow-2xl cursor-pointer"
          >
            <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {streakBanner.status === 'continued'
                  ? `Daily Streak Day ${streakBanner.streakCount} · लगातार ${toNepaliDigits(streakBanner.streakCount)} दिन!`
                  : streakBanner.status === 'reset'
                    ? `Streak Reset (was ${streakBanner.previousStreak}d) · नयाँ सुरुवात!`
                    : 'Day 1 Streak Started · पहिलो दिन!'}
              </span>
            </span>
            <span className="text-sm font-extrabold font-mono-tabular">
              {streakBanner.bonusPct > 0
                ? `${streakBanner.multiplier}× Revenue & XP Active (+${streakBanner.bonusPct}%)`
                : 'Return tomorrow to unlock 1.1× Revenue & XP!'}
            </span>
          </button>
        </div>
      )}

      {/* WEATHER CHANGE TOAST BANNER */}
      {weatherBanner && !missionBanner && !streakBanner && (
        <div className="pointer-events-none fixed top-12 lg:top-20 left-1/2 -translate-x-1/2 z-20 w-max max-w-[90vw]">
          <div className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-[#1e293b]/95 border border-sky-400/60 text-sky-100 shadow-xl text-xs font-semibold">
            {weatherBanner.weather === 'rainy' ? (
              <CloudRain className="w-4 h-4 text-sky-300 shrink-0" />
            ) : weatherBanner.weather === 'cloudy' ? (
              <Cloud className="w-4 h-4 text-slate-200 shrink-0" />
            ) : (
              <Sun className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <span>
              {getWeatherDefinition(weatherBanner.weather).label} ·{' '}
              {getWeatherDefinition(weatherBanner.weather).nepaliEffectSummary}
            </span>
          </div>
        </div>
      )}

      {/* RETRO RADIO SAMACHAR TICKER BANNER */}
      {radioNews && !muted && (
        <div
          key={radioNews.id}
          className="pointer-events-none fixed top-12 lg:top-16 left-1/2 -translate-x-1/2 z-20 w-max max-w-[92vw] sm:max-w-xl px-2 sm:px-4"
        >
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1e293b]/95 border border-amber-400/70 shadow-xl text-[11px] sm:text-xs text-amber-100">
            <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold shrink-0">
              📻 रेडियो समाचार
            </span>
            <span className="font-semibold text-amber-50">{radioNews.nepali}</span>
          </div>
        </div>
      )}

      {/* LEVEL-UP CELEBRATION BANNER */}
      {levelUpBanner && (
        <div className="pointer-events-auto fixed top-20 left-1/2 -translate-x-1/2 z-30 w-max max-w-[90vw]">
          <button
            onClick={() => setLevelUpBanner(null)}
            className="flex flex-col items-center px-6 py-3 rounded-2xl bg-gradient-to-r from-[#b45309] via-[#d97706] to-[#b45309] text-white border-2 border-amber-200 shadow-2xl cursor-pointer animate-bounce"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-amber-100">
              🎉 Level Up! · {levelUpBanner.nepaliTitle}
            </span>
            <span className="text-lg font-extrabold text-white">
              Level {levelUpBanner.level} Unlocked
              {levelUpBanner.rewardRs > 0 ? ` · +रु ${levelUpBanner.rewardRs} Bonus!` : ''}
            </span>
            <span className="text-xs font-medium text-amber-50 mt-0.5">
              {levelUpBanner.nepaliUnlockSummary}
            </span>
          </button>
        </div>
      )}

      {/* SUBTLE NEPALI AI VOICE SUBTITLE TOAST */}
      {subtitle && (
        <div
          key={subtitle.id}
          className="pointer-events-none fixed bottom-16 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-lg bg-[#1c120d]/92 border border-amber-700/60 text-center shadow-lg"
        >
          <span className="text-xs font-semibold text-amber-200 mr-2">{subtitle.nepali}</span>
          <span className="text-[11px] text-stone-300">
            ({subtitle.speaker}: {subtitle.roman})
          </span>
        </div>
      )}

      {/* AI VOICE CONFIG/API ERROR TOAST (Only shown if /api/tts reports an issue) */}
      {voiceError && !muted && (
        <div className="pointer-events-auto fixed bottom-3 right-3 z-20 max-w-xs px-3 py-1.5 rounded-lg bg-red-950/95 border border-red-600/70 text-[11px] text-red-100 shadow-lg flex items-center gap-2">
          <span className="flex-1">AI Voice: {voiceError}</span>
          <button
            onClick={() => setVoiceError(null)}
            className="text-red-300 hover:text-white font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* MODALS */}
      {gameState === 'DAY_SUMMARY' && !bazaarOpen && (
        <DaySummaryModal
          day={day}
          daySales={daySales}
          dayTarget={dayTarget}
          dayTips={dayTips}
          customersServed={customersServedToday}
          customersLost={customersLostToday}
          bestCombo={bestComboToday}
          dailyStreak={{
            streakCount: streakReward.streakCount,
            bestStreak: streakState.bestStreak,
            multiplier: streakReward.revenueMultiplier,
            bonusPct: streakReward.bonusPct,
            nextMultiplier: streakReward.nextRevenueMultiplier,
            nextBonusPct: streakReward.nextBonusPct,
            earnedBonusRs: dayStreakBonusRs,
            earnedBonusXp: dayStreakBonusXp,
          }}
          dailyMission={{
            title: dailyMission.title,
            nepaliTitle: dailyMission.nepaliTitle,
            description: dailyMission.description,
            progress: missionProgress,
            target: dailyMission.target,
            completed: missionCompleted,
            failed: missionFailed,
            rewardRs: dailyMission.rewardRs,
            rewardXp: dailyMission.rewardXp,
          }}
          shopLevelTitle={bonuses.tier.title}
          shopLevel={bonuses.tier.level}
          xpProgressPct={bonuses.levelProgress.progressPct}
          effectiveXp={bonuses.levelProgress.effectiveXp}
          nextTargetXp={bonuses.levelProgress.nextTargetXp}
          nextLevelTitle={bonuses.levelProgress.nextTier?.nepaliTitle ?? null}
          totalMoney={money}
          onOpenBazaar={() => setBazaarOpen(true)}
          onNextDay={startNextDay}
        />
      )}

      {gameState === 'PAUSED' && !bazaarOpen && (
        <PauseModal
          streakCount={streakReward.streakCount}
          streakMultiplier={streakReward.revenueMultiplier}
          streakBonusPct={streakReward.bonusPct}
          onResume={() => setGameState('PLAYING')}
          onOpenBazaar={() => setBazaarOpen(true)}
          onExitToTitle={() => {
            if (window.history.state?.newariKhajaGame) {
              window.history.replaceState(null, '');
            }
            exitToTitleMenu();
          }}
          onResetProgress={handleResetProgress}
        />
      )}

      {bazaarOpen && (
        <BazaarShopModal
          money={money}
          shopLevel={bonuses.tier.level}
          shopLevelTitle={bonuses.tier.nepaliTitle}
          xpProgressPct={bonuses.levelProgress.progressPct}
          effectiveXp={bonuses.levelProgress.effectiveXp}
          nextTargetXp={bonuses.levelProgress.nextTargetXp}
          decorScore={bonuses.decorScore}
          unlockedDishes={unlockedDishes}
          ownedDecor={ownedDecor}
          ownedEquipment={ownedEquipment}
          onBuyDish={handleBuyDish}
          onBuyDecor={handleBuyDecor}
          onBuyEquipment={handleBuyEquipment}
          onClose={() => setBazaarOpen(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
