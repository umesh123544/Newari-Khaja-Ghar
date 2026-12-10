import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  Cloud,
  CloudRain,
  Coins,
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
} from 'lucide-react';
import {
  getDailyStreakReward,
  getLocalDateKey,
  loadStoredStreak,
  recordDailyVisit,
  saveStoredStreak,
  type DailyStreakState,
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
import { nepaliAudio } from './audio/nepaliAudio';
import { TitleScreen } from './components/TitleScreen';
import {
  Khaja3DViewport,
  type ActionToast3D,
  type ActiveCustomer3D,
  type PrepStation3D,
  type ReadyPlate3D,
} from './components/Khaja3DViewport';
import type { ClickAction, PlayMode } from './three/NewariKhaja3DEngine';
import type { RupeeDenomination } from './components/NepaliNote';
import { BazaarShopModal } from './components/BazaarShopModal';
import { DaySummaryModal, PauseModal } from './components/GameModals';
import { SettingsModal } from './components/SettingsModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useLocalDateTime } from './utils/localDateTime';
import {
  DEFAULT_GAME_SETTINGS,
  loadGameSettings,
  saveGameSettings,
  type GameSettings,
} from './game/settings';
import {
  isFullscreenSupported,
  isInFullscreen,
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

function buildCustomerOrderSpeech(
  orders: { dishId: DishId; served: boolean }[],
  isReminder = false
): { nepali: string; roman: string } | null {
  const remaining = orders.filter((o) => !o.served);
  if (remaining.length === 0) return null;

  const counts = new Map<DishId, number>();
  for (const item of remaining) {
    counts.set(item.dishId, (counts.get(item.dishId) ?? 0) + 1);
  }

  const nepCountWord = (n: number) =>
    n === 1 ? 'एक' : n === 2 ? 'दुई' : n === 3 ? 'तीन' : `${n}`;
  const romCountWord = (n: number) =>
    n === 1 ? 'ek' : n === 2 ? 'dui' : n === 3 ? 'tin' : `${n}`;

  const nepParts: string[] = [];
  const romParts: string[] = [];

  for (const [dishId, count] of counts.entries()) {
    const def = DISHES.find((d) => d.id === dishId);
    if (!def) continue;
    const unitNep = def.isDrink ? 'गिलास' : def.id === 'juju_dhau' ? 'कचौरा' : 'प्लेट';
    const unitRom = def.isDrink ? 'glass' : def.id === 'juju_dhau' ? 'kachaura' : 'plate';
    nepParts.push(`${nepCountWord(count)} ${unitNep} ${def.nepaliName}`);
    romParts.push(`${romCountWord(count)} ${unitRom} ${def.romanName}`);
  }

  if (nepParts.length === 0) return null;

  const joinNep = (parts: string[]) =>
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} र ${parts[parts.length - 1]}`;
  const joinRom = (parts: string[]) =>
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} ra ${parts[parts.length - 1]}`;

  if (isReminder) {
    return {
      nepali: `दाई, मलाई अझै ${joinNep(nepParts)} दिनुस् न!`,
      roman: `Dai, malai ajhai ${joinRom(romParts)} dinus na!`,
    };
  }

  return {
    nepali: `दाई, मलाई ${joinNep(nepParts)} दिनुस् न!`,
    roman: `Dai, malai ${joinRom(romParts)} dinus na!`,
  };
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
    stirred: false,
  }));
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
  const initialSave = useMemo(() => loadSave(), []);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => Boolean(initialSave));
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const localClock = useLocalDateTime();

  const displayShopName = settings.shopName.trim() || DEFAULT_GAME_SETTINGS.shopName;
  const displayOwnerName = settings.ownerName.trim() || DEFAULT_GAME_SETTINGS.ownerName;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [sceneReady, setSceneReady] = useState(false);
  const [bazaarOpen, setBazaarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>('shop');
  const [streetGameOver, setStreetGameOver] = useState(false);
  const [streetResetSignal, setStreetResetSignal] = useState(0);

  // Career state
  const [money, setMoney] = useState<number>(initialSave?.money ?? INITIAL_SAVE.money);
  const [day, setDay] = useState<number>(initialSave?.day ?? INITIAL_SAVE.day);
  const [xp, setXp] = useState<number>(initialSave?.xp ?? INITIAL_SAVE.xp);
  const [unlockedDishes, setUnlockedDishes] = useState<DishId[]>(
    initialSave?.unlockedDishes ?? INITIAL_SAVE.unlockedDishes
  );
  const [ownedDecor, setOwnedDecor] = useState<DecorId[]>(
    initialSave?.ownedDecor ?? INITIAL_SAVE.ownedDecor
  );
  const [ownedEquipment, setOwnedEquipment] = useState<EquipmentId[]>(
    initialSave?.ownedEquipment ?? INITIAL_SAVE.ownedEquipment
  );
  const [totalServed, setTotalServed] = useState<number>(
    initialSave?.totalServed ?? INITIAL_SAVE.totalServed
  );
  const [streakState, setStreakState] = useState<DailyStreakState>(() =>
    loadStoredStreak(initialSave?.streak)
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
  const dayTimeLeftRef = useRef<number>(DAY_DURATION_SEC);
  const [daySales, setDaySales] = useState<number>(0);
  const [dayTips, setDayTips] = useState<number>(0);
  const [dayStreakBonusRs, setDayStreakBonusRs] = useState<number>(0);
  const [dayStreakBonusXp, setDayStreakBonusXp] = useState<number>(0);
  const [customersServedToday, setCustomersServedToday] = useState<number>(0);
  const [customersLostToday, setCustomersLostToday] = useState<number>(0);
  const [reputation, setReputation] = useState<number>(5);
  const [comboCount, setComboCount] = useState<number>(0);
  const [comboTimeLeft, setComboTimeLeft] = useState<number>(0);
  const comboTimeLeftRef = useRef<number>(0);
  const comboUiAccumRef = useRef<number>(0);
  const patienceUiAccumRef = useRef<number>(0);
  const [bestComboToday, setBestComboToday] = useState<number>(0);

  const [dailyMission, setDailyMission] = useState<DailyMissionDefinition>(() =>
    getDailyMissionForDay(
      initialSave?.day ?? INITIAL_SAVE.day,
      bonuses.tier.level,
      initialSave?.unlockedDishes ?? INITIAL_SAVE.unlockedDishes
    )
  );
  const [missionFastServedCount, setMissionFastServedCount] = useState<number>(0);
  const [missionFavoritesServedCount, setMissionFavoritesServedCount] = useState<number>(0);
  const [missionDishServedCount, setMissionDishServedCount] = useState<number>(0);
  const [missionClaimed, setMissionClaimed] = useState<boolean>(false);

  const [weather, setWeather] = useState<WeatherType>(() =>
    getStartingWeatherForDay(initialSave?.day ?? INITIAL_SAVE.day)
  );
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
  const [radioNewsBusy, setRadioNewsBusy] = useState(false);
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
  const [actionToast, setActionToast] = useState<ActionToast3D | null>(null);

  const prevLevelRef = useRef<number>(bonuses.tier.level);
  const radioNewsBusyRef = useRef(false);
  const radioRequestIdRef = useRef(0);

  const spawnTimerRef = useRef<number>(1.0);
  const waveRemainingRef = useRef<number>(0);
  const uidCounterRef = useRef<number>(1);
  const warnedCustomerIdsRef = useRef<Set<string>>(new Set());
  const prevCustomerPhaseRef = useRef<Map<string, ActiveCustomer3D['phase']>>(new Map());
  const lostProcessedIdsRef = useRef<Set<string>>(new Set());
  const strayGoodwillCooldownRef = useRef<number>(0);

  const stateRef = useRef({
    gameState,
    sceneReady,
    bazaarOpen,
    playMode,
    streetGameOver,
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
    sceneReady,
    bazaarOpen,
    playMode,
    streetGameOver,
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
    if (gameState === 'TITLE_MENU' && !hasSavedGame) return;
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
      if (!hasSavedGame) {
        setHasSavedGame(true);
      }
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
    hasSavedGame,
  ]);


  // Log AI Voice API issues silently without cluttering gameplay with text
  useEffect(() => {
    const unsubErr = nepaliAudio.subscribeVoiceError((err) => {
      if (err) {
        console.warn('[NepaliAudio]', err);
      }
    });
    return () => {
      unsubErr();
    };
  }, []);

  // Level-up reward & audio celebration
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
      nepaliAudio.playLevelUp();
      nepaliAudio.speakNepali(
        'Kaji Dai',
        `बधाई छ ${displayOwnerName}! अब तपाईंको पसल लेभल ${tier.level} मा पुग्यो!`,
        `Badhai chha ${displayOwnerName}! Aba tapai ko pasal Level ${tier.level} ma pugyo!`,
        { priority: true }
      );
    }
  }, [bonuses.tier, gameState, displayOwnerName]);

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
    setRadioNewsBusy(false);
    nepaliAudio.stopRadio();
  }, []);

  const exitToTitleMenu = useCallback(() => {
    turnRadioOff();
    nepaliAudio.setCookingSizzle(false);
    nepaliAudio.setRainAmbiance(false);
    setBazaarOpen(false);
    setSettingsOpen(false);
    setActivePayingCustomerId(null);
    setStreetGameOver(false);
    setSceneReady(false);
    setStreetResetSignal((s) => s + 1);
    setGameState('TITLE_MENU');
  }, [turnRadioOff]);

  const triggerRadioNews = useCallback(async () => {
    if (radioNewsBusyRef.current || stateRef.current.gameState !== 'PLAYING') return;
    const reqId = ++radioRequestIdRef.current;
    radioNewsBusyRef.current = true;
    setRadioNewsBusy(true);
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
        return;
      }
      if (!res.ok || !data.nepali || !data.roman) {
        return;
      }

      nepaliAudio.speakRadioNews(data.nepali, data.roman);
    } catch {
      // ignore radio network errors
    } finally {
      if (reqId === radioRequestIdRef.current) {
        radioNewsBusyRef.current = false;
        setRadioNewsBusy(false);
      }
    }
  }, []);

  // Sync Settings + Master Mute with Audio Engine and keep Title-page-only Newari Folk Music
  useEffect(() => {
    saveGameSettings(settings);
    const sfxMuted = muted || !settings.sfxEnabled;
    const voiceMuted = muted || !settings.voiceEnabled;
    const musicMuted = muted || !settings.titleMusicEnabled || gameState !== 'TITLE_MENU';
    nepaliAudio.setMuted(sfxMuted, voiceMuted, musicMuted);
  }, [settings, muted, gameState]);

  // Stop ambient sounds & in-game radio when on Title Screen or non-PLAYING screens
  useEffect(() => {
    if (gameState !== 'PLAYING') {
      radioRequestIdRef.current += 1;
      radioNewsBusyRef.current = false;
      setMusicEnabled(false);
      setRadioNewsBusy(false);
      nepaliAudio.setCookingSizzle(false);
      nepaliAudio.setRainAmbiance(false);
    }
  }, [gameState]);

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

  // Newari folk music plays ONLY on the Title Screen and stops immediately upon entering the game
  useEffect(() => {
    if (gameState === 'TITLE_MENU' && !muted && settings.titleMusicEnabled) {
      nepaliAudio.startFolkMusic();
    } else {
      nepaliAudio.stopFolkMusic();
    }
    return () => nepaliAudio.stopFolkMusic();
  }, [gameState, muted, settings.titleMusicEnabled]);

  // Subtle cozy rain ambiance when raining outside
  useEffect(() => {
    const rainActive =
      sceneReady &&
      gameState === 'PLAYING' &&
      !bazaarOpen &&
      !muted &&
      settings.sfxEnabled &&
      weather === 'rainy';
    nepaliAudio.setRainAmbiance(rainActive);
    return () => nepaliAudio.setRainAmbiance(false);
  }, [sceneReady, gameState, bazaarOpen, muted, settings.sfxEnabled, weather]);

  // Periodic Radio Samachar while radio stays ON
  useEffect(() => {
    if (gameState !== 'PLAYING' || muted || !musicEnabled || bazaarOpen) return;
    const interval = window.setInterval(() => {
      void triggerRadioNews();
    }, 36000);
    return () => {
      window.clearInterval(interval);
    };
  }, [gameState, muted, musicEnabled, bazaarOpen, triggerRadioNews]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (!next) {
        nepaliAudio.unlock();
      }
      return next;
    });
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    nepaliAudio.unlock();
    setSettings(next);
  }, []);

  const triggerActionToast = useCallback(
    (text: string, tone: ActionToast3D['tone'] = 'gold') => {
      const id = Date.now() + Math.random();
      setActionToast({ id, text, tone });
      window.setTimeout(() => {
        setActionToast((curr) => (curr?.id === id ? null : curr));
      }, 1700);
    },
    []
  );

  const commitDailyStreakVisit = useCallback(() => {
    const { nextState } = recordDailyVisit(
      stateRef.current.streakState,
      new Date()
    );
    stateRef.current.streakState = nextState;
    stateRef.current.streakReward = getDailyStreakReward(Math.max(1, nextState.streakCount));
    setStreakState(nextState);
    saveStoredStreak(nextState);
  }, []);

  // Automatically record streak progression if midnight crosses while playing
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const todayKey = getLocalDateKey();
    if (streakState.lastPlayedDate && streakState.lastPlayedDate !== todayKey) {
      commitDailyStreakVisit();
    }
  }, [gameState, localClock.dateText, streakState.lastPlayedDate, commitDailyStreakVisit]);

  const resetDayBoard = useCallback((burnerCount: number) => {
    dayTimeLeftRef.current = DAY_DURATION_SEC;
    setDayTimeLeft(DAY_DURATION_SEC);
    setDaySales(0);
    setDayTips(0);
    setDayStreakBonusRs(0);
    setDayStreakBonusXp(0);
    setCustomersServedToday(0);
    setCustomersLostToday(0);
    setReputation(5);
    setComboCount(0);
    comboTimeLeftRef.current = 0;
    comboUiAccumRef.current = 0;
    patienceUiAccumRef.current = 0;
    setComboTimeLeft(0);
    setBestComboToday(0);
    setMissionFastServedCount(0);
    setMissionFavoritesServedCount(0);
    setMissionDishServedCount(0);
    setMissionClaimed(false);
    weatherTimerRef.current = WEATHER_PHASE_SEC;
    setPanOnStove(true);
    setCustomers([]);
    setReadyTray([]);
    setStations(makeInitialStations(burnerCount));
    setSelectedStationIndex(0);
    setActivePayingCustomerId(null);
    setChangeGivenNotes([]);
    setGallaCounts({ ...INITIAL_GALLA_COUNTS });
    setPlayMode('shop');
    stateRef.current.playMode = 'shop';
    spawnTimerRef.current = 0.8;
    waveRemainingRef.current = 0;
    warnedCustomerIdsRef.current.clear();
    prevCustomerPhaseRef.current.clear();
    lostProcessedIdsRef.current.clear();
  }, []);

  const startNewCareer = useCallback(() => {
    nepaliAudio.unlock();
    commitDailyStreakVisit();
    prevLevelRef.current = 1;
    setMoney(INITIAL_SAVE.money);
    setDay(1);
    setXp(0);
    setUnlockedDishes([...INITIAL_SAVE.unlockedDishes]);
    setOwnedDecor([]);
    setOwnedEquipment([]);
    setTotalServed(0);
    setFlameOn(false);
    setWeather(getStartingWeatherForDay(1));
    setDailyMission(getDailyMissionForDay(1, 1, [...INITIAL_SAVE.unlockedDishes]));
    resetDayBoard(2);
    setStreetGameOver(false);
    setStreetResetSignal((s) => s + 1);
    setBazaarOpen(false);
    setMusicEnabled(false);
    nepaliAudio.stopFolkMusic();
    setGameState('PLAYING');
    nepaliAudio.playShopUpgrade();
  }, [commitDailyStreakVisit, resetDayBoard]);

  const continueCareer = useCallback(() => {
    nepaliAudio.unlock();
    commitDailyStreakVisit();
    setWeather(getStartingWeatherForDay(day));
    setDailyMission(getDailyMissionForDay(day, bonuses.tier.level, unlockedDishes));
    resetDayBoard(bonuses.burnerCount);
    setStreetGameOver(false);
    setStreetResetSignal((s) => s + 1);
    setBazaarOpen(false);
    setMusicEnabled(false);
    nepaliAudio.stopFolkMusic();
    setGameState('PLAYING');
    nepaliAudio.playShopUpgrade();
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
    commitDailyStreakVisit();
    const nextDay = day + 1;
    setDay(nextDay);
    setWeather(getStartingWeatherForDay(nextDay));
    setDailyMission(getDailyMissionForDay(nextDay, bonuses.tier.level, unlockedDishes));
    resetDayBoard(bonuses.burnerCount);
    setGameState('PLAYING');
    nepaliAudio.playShopUpgrade();
  }, [
    commitDailyStreakVisit,
    day,
    bonuses.tier.level,
    bonuses.burnerCount,
    unlockedDishes,
    resetDayBoard,
  ]);

  const spawnCustomer = useCallback((): boolean => {
    const {
      customers: currCustomers,
      bonuses: currBonuses,
      unlockedDishes: dishesPool,
      day: currDay,
      weather: currWeather,
    } = stateRef.current;

    const weatherDef = getWeatherDefinition(currWeather);

    const activeOccupying = currCustomers.filter((c) => c.phase !== 'walking_out');
    if (activeOccupying.length >= currBonuses.maxCustomers) return false;

    const occupiedSlots = new Set(activeOccupying.map((c) => c.slotIndex));
    const freeSlots: number[] = [];
    for (let i = 0; i < currBonuses.maxCustomers; i++) {
      if (!occupiedSlots.has(i)) freeSlots.push(i);
    }
    if (freeSlots.length === 0) return false;

    const slotIndex = freeSlots[Math.floor(Math.random() * freeSlots.length)];
    const eligibleArchetypes = CUSTOMER_ARCHETYPES.filter(
      (a) => a.minShopLevel <= currBonuses.tier.level
    );
    const archetype =
      eligibleArchetypes[Math.floor(Math.random() * eligibleArchetypes.length)];

    const level = currBonuses.tier.level;
    const maxItems =
      level === 1 && currDay === 1
        ? 1
        : Math.min(currBonuses.tier.maxOrderItems, currDay >= 2 ? 3 : 2);
    const minItems = Math.min(maxItems, archetype.minOrderItems ?? 1);
    let orderCount =
      maxItems >= 3 && Math.random() < Math.min(0.42, 0.16 + Math.max(0, level - 3) * 0.08)
        ? 3
        : maxItems >= 2 && Math.random() < (level === 1 ? 0.25 : 0.45)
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
    const easyPatienceBoost = currDay <= 3 ? 1.28 : 1.15;
    const patienceMax =
      (archetype.patienceSec + (orderCount - 1) * 7) *
      currBonuses.patienceMultiplier *
      weatherDef.patienceMultiplier *
      easyPatienceBoost;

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
    const arrivalSpeech = buildCustomerOrderSpeech(orders, false);
    if (arrivalSpeech) {
      nepaliAudio.prewarmNepali(newCustomer.name, arrivalSpeech.nepali);
    }
    return true;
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
      perfectChef: Boolean(s.stirred),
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
              stirred: false,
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
        const orderSpeech = buildCustomerOrderSpeech(c.orders, false);
        if (orderSpeech) {
          nepaliAudio.speakNepali(
            c.name,
            orderSpeech.nepali,
            orderSpeech.roman,
            { queue: true }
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
      comboTimeLeftRef.current = 0;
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
        sceneReady: ready,
        bazaarOpen: bOpen,
        bonuses: currBonuses,
        customers: currCustomers,
        flameOn: isFlameOn,
      } = stateRef.current;

      if (!ready || gs !== 'PLAYING' || bOpen || stateRef.current.streetGameOver) return;

      const pauseShopTimers =
        Boolean(stateRef.current.activePayingCustomerId) ||
        stateRef.current.playMode === 'street';

      // 1. Day clock & active combo countdown (paused while Galla drawer is open or roaming street!)
      const prevTimeLeft = dayTimeLeftRef.current;
      const nextTimeLeft = pauseShopTimers ? prevTimeLeft : Math.max(0, prevTimeLeft - dt);
      if (!pauseShopTimers) {
        dayTimeLeftRef.current = nextTimeLeft;
        if (Math.ceil(nextTimeLeft) !== Math.ceil(prevTimeLeft) || nextTimeLeft <= 0) {
          setDayTimeLeft(nextTimeLeft);
        }
      }

      if (!pauseShopTimers && comboTimeLeftRef.current > 0) {
        const nextComboTime = Math.max(0, comboTimeLeftRef.current - dt);
        comboTimeLeftRef.current = nextComboTime;
        comboUiAccumRef.current += dt;
        if (nextComboTime <= 0) {
          comboUiAccumRef.current = 0;
          setComboTimeLeft(0);
          setComboCount(0);
        } else if (comboUiAccumRef.current >= 0.1) {
          comboUiAccumRef.current = 0;
          setComboTimeLeft(nextComboTime);
        }
      }

      // 1b. Dynamic weather cycle (Sunny -> Cloudy -> Rainy -> Sunny every ~30s)
      if (!pauseShopTimers && nextTimeLeft > 12) {
        weatherTimerRef.current -= dt;
        if (weatherTimerRef.current <= 0) {
          weatherTimerRef.current = WEATHER_PHASE_SEC;
          const nextWeather = getNextWeather(stateRef.current.weather);
          stateRef.current.weather = nextWeather;
          setWeather(nextWeather);
          if (nextWeather === 'rainy') {
            nepaliAudio.speakNepali(
              'Kaji Dai',
              'पानी पर्न थाल्यो! अब आलु तामा झोल धेरै बिक्छ है!',
              'Pani parna thalyo! Aba Aalu Tama jhol dherai bikchha hai!'
            );
          }
        }
      }

      // 2. Strict level-based wave customer spawning:
      const activeOccupyingCount = currCustomers.filter((c) => c.phase !== 'walking_out').length;
      if (nextTimeLeft <= 6) {
        waveRemainingRef.current = 0;
      } else if (!pauseShopTimers && waveRemainingRef.current === 0 && activeOccupyingCount === 0) {
        if (nextTimeLeft > 12) {
          spawnTimerRef.current -= dt;
          if (spawnTimerRef.current <= 0) {
            waveRemainingRef.current = Math.min(10, Math.max(1, currBonuses.tier.level));
            spawnTimerRef.current = 0;
          }
        }
      }

      if (!pauseShopTimers && nextTimeLeft > 6 && waveRemainingRef.current > 0) {
        if (activeOccupyingCount < currBonuses.maxCustomers) {
          spawnTimerRef.current -= dt;
          if (spawnTimerRef.current <= 0) {
            const spawned = spawnCustomer();
            if (spawned) {
              waveRemainingRef.current = Math.max(0, waveRemainingRef.current - 1);
              spawnTimerRef.current = waveRemainingRef.current > 0 ? 0.65 : 1.0;
            } else {
              spawnTimerRef.current = 0.4;
            }
          }
        }
      }

      // 3. Advance cooking stations (Fever combo cooks 25% faster!)
      const feverCookBoost = stateRef.current.comboBoost.active ? 1.25 : 1;
      setStations((prevStations) => {
        let changed = false;
        const next = prevStations.map((st) => {
          if (!st.cooking || st.ready || !st.targetDishId) return st;
          if (!isFlameOn) return st; // Heat dishes only cook when gas flame is ON!
          changed = true;
          const prog = st.cookProgress + (dt * feverCookBoost) / st.cookDuration;
          if (prog >= 1) {
            return { ...st, cooking: false, cookProgress: 1, ready: true };
          }
          return { ...st, cookProgress: prog };
        });

        return changed ? next : prevStations;
      });

      // 4. Advance walking & waiting customers (throttled patience ticks, zero allocation when idle/Street mode)
      let patienceStep = 0;
      if (!pauseShopTimers) {
        patienceUiAccumRef.current += dt;
        if (patienceUiAccumRef.current >= 0.1) {
          patienceStep = patienceUiAccumRef.current;
          patienceUiAccumRef.current = 0;
        }
      }

      setCustomers((prev) => {
        if (prev.length === 0) return prev;
        let changed = false;
        const nextList: ActiveCustomer3D[] = [];
        for (const c of prev) {
          if (c.phase === 'walking_in') {
            changed = true;
            const nextApproach = Math.min(1, c.approach + dt * 0.72);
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
            changed = true;
            const nextApproach = Math.max(0, c.approach - dt * 0.8);
            const isLeftSide =
              currBonuses.maxCustomers === 1
                ? true
                : currBonuses.maxCustomers === 2
                  ? c.slotIndex === 0
                  : c.slotIndex <= 1;
            const exitDir = isLeftSide ? -0.38 : 0.38;
            const nextWalkX = c.walkX + exitDir * dt;
            if (nextWalkX > -1.35 && nextWalkX < 1.35) {
              nextList.push({
                ...c,
                approach: nextApproach,
                walkX: nextWalkX,
                stridePhase: c.stridePhase + dt * 11,
              });
            }
          } else if (pauseShopTimers || patienceStep <= 0) {
            nextList.push(c);
          } else {
            changed = true;
            const nextPatience = c.patienceLeft - patienceStep;
            if (nextPatience <= 0) {
              const startWalkX =
                currBonuses.maxCustomers === 1
                  ? 0
                  : currBonuses.maxCustomers === 2
                    ? c.slotIndex === 0
                      ? -0.18
                      : 0.18
                    : currBonuses.maxCustomers === 3
                      ? c.slotIndex === 0
                        ? -0.28
                        : c.slotIndex === 1
                          ? 0
                          : 0.28
                      : c.slotIndex === 0
                        ? -0.33
                        : c.slotIndex === 1
                          ? -0.11
                          : c.slotIndex === 2
                            ? 0.11
                            : 0.33;
              nextList.push({
                ...c,
                phase: 'walking_out',
                walkX: startWalkX,
                approach: 0.9,
              });
            } else {
              nextList.push({ ...c, patienceLeft: nextPatience });
            }
          }
        }
        return changed ? nextList : prev;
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
        stateRef.current.panOnStove = true;
        setPanOnStove(true);
        if (settings.autoLightStove) {
          stateRef.current.flameOn = true;
          setFlameOn(true);
        }
      } else if (dishDef.needsHeat && settings.autoLightStove && !stateRef.current.flameOn) {
        stateRef.current.flameOn = true;
        setFlameOn(true);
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
                stirred: false,
              }
            : s
        )
      );
    },
    [
      gameState,
      bazaarOpen,
      unlockedDishes,
      selectedStationIndex,
      isHeatStationSlot,
      settings.autoLightStove,
    ]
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
          if (!stateRef.current.panOnStove) {
            stateRef.current.panOnStove = true;
            setPanOnStove(true);
            stateRef.current.flameOn = true;
            setFlameOn(true);
          }
          const heatSlot = [0, 2, 3].find(
            (i) => currStations[i] && currStations[i].targetDishId === null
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
            return;
          }
        } else {
          if (currStations[1] && currStations[1].targetDishId === null) {
            targetIdx = 1;
          } else {
            targetIdx = currStations.findIndex((s) => s.targetDishId === null);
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
            stateRef.current.panOnStove = true;
            setPanOnStove(true);
          }
          if (!stateRef.current.flameOn) {
            stateRef.current.flameOn = true;
            setFlameOn(true);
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
                    stirred: false,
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
                    stirred: false,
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
    let chefBonusRs = 0;
    let favServedCount = 0;
    let targetDishServedCount = 0;
    const archetype = getCustomerArchetype(target.archetypeId);
    const missionDishId = stateRef.current.dailyMissionTargetDishId;
    const updatedOrders = target.orders.map((order) => {
      if (order.served) return order;
      const idx = nextTray.findIndex((p) => p.dishId === order.dishId);
      if (idx !== -1) {
        const matchedPlate = nextTray[idx];
        nextTray.splice(idx, 1);
        servedCount++;
        if (matchedPlate?.perfectChef) {
          chefBonusRs += 15;
        }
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

    if (servedCount === 0) {
      const repeatSpeech = buildCustomerOrderSpeech(target.orders, true);
      if (repeatSpeech) {
        nepaliAudio.playCustomerArrive();
        nepaliAudio.speakNepali(
          target.name,
          repeatSpeech.nepali,
          repeatSpeech.roman,
          { priority: true }
        );
      }
      return;
    }
    stateRef.current.readyTray = nextTray;
    setReadyTray(nextTray);
    if (favServedCount > 0) {
      setMissionFavoritesServedCount((n) => n + favServedCount);
    }
    if (targetDishServedCount > 0) {
      setMissionDishServedCount((n) => n + targetDishServedCount);
    }
    if (chefBonusRs > 0) {
      setMoney((m) => m + chefBonusRs);
      setDaySales((s) => s + chefBonusRs);
      setDayTips((t) => t + chefBonusRs);
      triggerActionToast(`⭐ Chef Touch! +Rs ${chefBonusRs} Tip`, 'gold');
    }
    const baseServeXp = Math.round(
      (servedCount * 20 + (chefBonusRs > 0 ? 10 : 0)) * stateRef.current.comboBoost.xpMultiplier
    );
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
        'मिठो छ दाई! यो पैसा लिनुस्!',
        'Mitho chha dai! Yo paisa linus!'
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
  }, [triggerActionToast]);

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
    const chefBonusRs = plate.perfectChef ? 15 : 0;
    if (chefBonusRs > 0) {
      setMoney((m) => m + chefBonusRs);
      setDaySales((s) => s + chefBonusRs);
      setDayTips((t) => t + chefBonusRs);
      triggerActionToast('⭐ Chef Touch! +Rs 15 Tip', 'gold');
    }
    const baseServeXp = Math.round(
      (20 + (chefBonusRs > 0 ? 10 : 0)) * stateRef.current.comboBoost.xpMultiplier
    );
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
        'लिनुस् पैसा साहुजी!',
        'Linus paisa Sahuji!'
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
  }, [triggerActionToast]);

  // Unified 3D raycast & projected label click dispatcher
  const handle3DAction = useCallback(
    (action: ClickAction) => {
      if (gameState !== 'PLAYING' || bazaarOpen) return;
      nepaliAudio.unlock();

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
              {
                id: `plate_${uidCounterRef.current++}`,
                dishId: st.targetDishId!,
                perfectChef: Boolean(st.stirred),
              },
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
                      stirred: false,
                    }
                  : s
              )
            );
            nepaliAudio.playDishReady();
          } else if (st?.cooking && !st.ready) {
            if (!stateRef.current.flameOn) {
              stateRef.current.flameOn = true;
              setFlameOn(true);
            }
            nepaliAudio.playSizzle();
            if (!st.stirred) {
              triggerActionToast('⭐ Chef Stir! +28% Speed & Bonus', 'amber');
            }
            setStations((prev) =>
              prev.map((s) => {
                if (s.slotIndex !== action.index || !s.cooking || s.ready) return s;
                const boosted = s.cookProgress + 0.28;
                if (boosted >= 1) {
                  return { ...s, cooking: false, cookProgress: 1, ready: true, stirred: true };
                }
                return { ...s, cookProgress: boosted, stirred: true };
              })
            );
          } else {
            setSelectedStationIndex(action.index);
          }
          break;
        }
        case 'stir_station': {
          const st = currStations[action.index];
          if (st?.cooking && !st.ready) {
            if (!stateRef.current.flameOn) {
              stateRef.current.flameOn = true;
              setFlameOn(true);
            }
            nepaliAudio.playSizzle();
            if (!st.stirred) {
              triggerActionToast('⭐ Chef Stir! +28% Speed & Bonus', 'amber');
            }
            setStations((prev) =>
              prev.map((s) => {
                if (s.slotIndex !== action.index || !s.cooking || s.ready) return s;
                const boosted = s.cookProgress + 0.28;
                if (boosted >= 1) {
                  return { ...s, cooking: false, cookProgress: 1, ready: true, stirred: true };
                }
                return { ...s, cookProgress: boosted, stirred: true };
              })
            );
          }
          break;
        }
        case 'clear_station':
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
                    stirred: false,
                  }
                : s
            )
          );
          nepaliAudio.playIngredientDrop();
          break;
        case 'ready_plate':
          handleQuickServePlate(action.plateId);
          break;
        case 'clear_plate':
          setReadyTray((prev) => prev.filter((p) => p.id !== action.plateId));
          nepaliAudio.playIngredientDrop();
          triggerActionToast('🗑️ Plate cleared', 'amber');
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
        case 'stray_dog':
        case 'stray_cat': {
          if (action.type === 'stray_dog') {
            nepaliAudio.playDogBark(true);
          } else {
            nepaliAudio.playCatMeow(true);
          }
          const now = Date.now();
          if (now - strayGoodwillCooldownRef.current > 12000) {
            strayGoodwillCooldownRef.current = now;
            setCustomers((prev) =>
              prev.map((c) =>
                c.phase === 'ordering' || c.phase === 'paying'
                  ? { ...c, patienceLeft: Math.min(c.maxPatience, c.patienceLeft + 2.0) }
                  : c
              )
            );
            triggerActionToast('🐾 Happy Pet! +2s Customer Patience', 'green');
          }
          break;
        }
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
      triggerActionToast,
    ]
  );

  // Complete Galla cash collection & send happy customer walking down the road!
  const completeCashTransactionWithNotes = useCallback(
    (target: ActiveCustomer3D, givenNotes: RupeeDenomination[]) => {
      const changeDue = Math.max(0, target.paidTotal - target.billAmount);
      const changeGiven = givenNotes.reduce((a, b) => a + b, 0);
      if (changeDue > 0 && changeGiven !== changeDue) return;

      const isChain = comboTimeLeftRef.current > 0;
      const nextCombo = isChain ? stateRef.current.comboCount + 1 : 1;
      const nextComboBoost = getComboBoost(nextCombo, true);
      setComboCount(nextCombo);
      comboTimeLeftRef.current = COMBO_WINDOW_SEC;
      comboUiAccumRef.current = 0;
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
        for (const note of givenNotes) {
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
        triggerActionToast(`🔥 ${nextCombo}× Combo Fever! Faster Cook!`, 'green');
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
                walkX:
                  bonuses.maxCustomers === 1
                    ? 0
                    : bonuses.maxCustomers === 2
                      ? c.slotIndex === 0
                        ? -0.18
                        : 0.18
                      : bonuses.maxCustomers === 3
                        ? c.slotIndex === 0
                          ? -0.28
                          : c.slotIndex === 1
                            ? 0
                            : 0.28
                        : c.slotIndex === 0
                          ? -0.33
                          : c.slotIndex === 1
                            ? -0.11
                            : c.slotIndex === 2
                              ? 0.11
                              : 0.33,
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
    },
    [bonuses, triggerActionToast]
  );

  const handleCompleteCashTransaction = useCallback(() => {
    const payingList = customers.filter((c) => c.phase === 'paying');
    const target =
      payingList.find((c) => c.instanceId === activePayingCustomerId) ?? payingList[0];
    if (!target) return;
    completeCashTransactionWithNotes(target, changeGivenNotes);
  }, [customers, activePayingCustomerId, changeGivenNotes, completeCashTransactionWithNotes]);

  const computeAutoChangeNotes = useCallback(
    (target: ActiveCustomer3D): RupeeDenomination[] => {
      const changeDue = Math.max(0, target.paidTotal - target.billAmount);
      if (changeDue === 0) return [];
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
      }
      return picked;
    },
    [gallaCounts]
  );

  const handleQuickCollectCash = useCallback(() => {
    const payingList = customers.filter((c) => c.phase === 'paying');
    const target =
      payingList.find((c) => c.instanceId === activePayingCustomerId) ?? payingList[0];
    if (!target) return;
    const picked = computeAutoChangeNotes(target);
    completeCashTransactionWithNotes(target, picked);
  }, [customers, activePayingCustomerId, computeAutoChangeNotes, completeCashTransactionWithNotes]);

  const handleAutoFillChange = useCallback(() => {
    const payingList = customers.filter((c) => c.phase === 'paying');
    const target =
      payingList.find((c) => c.instanceId === activePayingCustomerId) ?? payingList[0];
    if (!target) return;

    const picked = computeAutoChangeNotes(target);
    nepaliAudio.playIngredientDrop();
    setChangeGivenNotes(picked);
  }, [customers, activePayingCustomerId, computeAutoChangeNotes]);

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

  const resetSavedData = useCallback(() => {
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
    setHasSavedGame(false);
    setMoney(INITIAL_SAVE.money);
    setDay(1);
    setXp(0);
    setUnlockedDishes([...INITIAL_SAVE.unlockedDishes]);
    setOwnedDecor([]);
    setOwnedEquipment([]);
    setTotalServed(0);
  }, []);

  const handleResetProgress = useCallback(() => {
    resetSavedData();
    startNewCareer();
  }, [resetSavedData, startNewCareer]);

  const handlePlayModeChange = useCallback((mode: PlayMode) => {
    setPlayMode(mode);
    stateRef.current.playMode = mode;
  }, []);

  const handleStreetCashEarned = useCallback(
    (amount: number, reason: string) => {
      if (amount <= 0) return;
      setMoney((m) => m + amount);
      setXp((prev) => prev + 15);
      const popupId = Date.now() + Math.random();
      setEarnPopup({
        id: popupId,
        amount,
        tip: 0,
        reason,
      });
      window.setTimeout(() => {
        setEarnPopup((curr) => (curr?.id === popupId ? null : curr));
      }, 2200);
      triggerActionToast(`${reason} +Rs ${amount}`, 'gold');
    },
    [triggerActionToast]
  );

  // Keyboard shortcuts (F flame in shop, B shop, M mute, Esc pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState === 'TITLE_MENU') return;

      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else if (bazaarOpen) setBazaarOpen(false);
        else if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        if (gameState === 'PLAYING' && !bazaarOpen && stateRef.current.playMode !== 'street') {
          setFlameOn((f) => {
            const next = !f;
            if (next) nepaliAudio.playSizzle();
            return next;
          });
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        if (stateRef.current.playMode !== 'street') {
          toggleMute();
        }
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
  }, [gameState, bazaarOpen, settingsOpen, toggleMute]);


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
    nepaliAudio.playShopUpgrade();
    nepaliAudio.speakNepali(
      'Kaji Dai',
      `स्याबास ${displayOwnerName}! आजको मिसन पूरा भयो!`,
      `Syabas ${displayOwnerName}! Aaja ko mission pura bhayo!`
    );
  }, [gameState, missionCompleted, missionClaimed, dailyMission, displayOwnerName]);

  const dayTarget = getDayTargetSales(day, bonuses.tier.level);

  return (
    <div className="game-auto-landscape fixed inset-0 w-screen h-dvh overflow-hidden bg-[#140e0b] text-[#fbf6ee] touch-none">
      {gameState === 'TITLE_MENU' ? (
        <TitleScreen
          hasSavedGame={hasSavedGame}
          muted={muted}
          settings={settings}
          onToggleMute={toggleMute}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={resetSavedData}
          onStartNew={startNewCareer}
          onContinue={continueCareer}
        />
      ) : (
        <>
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
        showGuideArrow={settings.showGuideArrow}
        feverActive={comboBoost.active}
        actionToast={actionToast}
        resetSignal={streetResetSignal}
        graphics={settings.graphics}
        touchControls={settings.touchControls}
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
        onQuickCollectCash={handleQuickCollectCash}
        onCloseGallaDrawer={() => setActivePayingCustomerId(null)}
        onStreetCashEarned={handleStreetCashEarned}
        onPlayModeChange={handlePlayModeChange}
        onStreetGameOverChange={setStreetGameOver}
        onStreetRestartGame={handleResetProgress}
        onStreetExitToMenu={exitToTitleMenu}
        onSceneReadyChange={setSceneReady}
      />

      {/* COMPACT ICON & NUMBER ONLY TOP HUD BAR */}
      <div className="pointer-events-none fixed top-0 inset-x-0 z-20 pl-[max(0.35rem,env(safe-area-inset-left))] pr-[max(0.35rem,env(safe-area-inset-right))] pt-1 sm:px-3 sm:pt-2 flex items-start justify-between gap-1.5 sm:gap-2">
        {/* LEFT STATUS PILL (Icons + numbers only) */}
        <div className="pointer-events-auto flex flex-col gap-1 px-1.5 py-1 sm:px-2.5 lg:px-3 lg:py-1.5 rounded-xl bg-[#382315]/95 border border-amber-800/70 shadow-lg text-[10px] sm:text-xs font-semibold text-amber-100 min-w-0">
          <div className="flex items-center gap-1 sm:gap-2 whitespace-nowrap">
            <span className="inline-flex items-center gap-0.5 sm:gap-1 text-amber-300 font-mono-tabular shrink-0">
              <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>{day}</span>
            </span>
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-amber-500 text-[#140e0b] font-extrabold text-[9px] sm:text-[11px] font-mono-tabular shrink-0">
              {bonuses.tier.level}★
            </span>
            <span className="inline-flex items-center gap-0.5 sm:gap-1 font-mono-tabular text-amber-100 shrink-0">
              <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 shrink-0" />
              <span>{localClock.timeText}</span>
            </span>
            <span
              className={`inline-flex items-center shrink-0 ${
                weather === 'rainy'
                  ? 'text-sky-300'
                  : weather === 'cloudy'
                    ? 'text-slate-200'
                    : 'text-amber-300'
              }`}
            >
              {weather === 'rainy' ? (
                <CloudRain className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              ) : weather === 'cloudy' ? (
                <Cloud className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              ) : (
                <Sun className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              )}
            </span>
            <span className="inline-flex items-center gap-0.5 text-orange-300 shrink-0 font-mono-tabular">
              <Flame className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-orange-400 shrink-0" />
              <span>{streakReward.streakCount}</span>
            </span>
            <span className="inline-flex items-center gap-0.5 font-mono-tabular shrink-0">
              <Target
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                  missionCompleted
                    ? 'text-emerald-400'
                    : missionFailed
                      ? 'text-red-400'
                      : 'text-amber-400'
                }`}
              />
              <span>
                {Math.min(missionProgress, dailyMission.target)}/{dailyMission.target}
              </span>
            </span>
          </div>

          <div className="hidden lg:block h-1 w-full rounded-full bg-[#1e120a] overflow-hidden border border-amber-900/60">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${bonuses.levelProgress.progressPct}%` }}
            />
          </div>
        </div>

        {/* RIGHT CONTROLS PILL (Numbers + icon buttons only) */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 px-1.5 py-1 sm:px-2.5 lg:px-3 lg:py-1.5 rounded-xl bg-[#382315]/95 border border-amber-800/70 shadow-lg shrink-0">
          <span className="inline-flex items-center gap-0.5 sm:gap-1 font-bold font-mono-tabular text-amber-300 text-[10px] sm:text-sm whitespace-nowrap">
            <Coins className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
            <span>{daySales.toLocaleString()}</span>
          </span>

          <div className="hidden lg:flex items-center gap-0.5 text-amber-400">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={`w-3.5 h-3.5 ${i < reputation ? 'fill-amber-400' : 'opacity-25'}`}
              />
            ))}
            {comboBoost.repBonus > 0 && (
              <span className="ml-1 px-1 py-0.5 rounded-full bg-orange-500 text-[#140e0b] text-[10px] font-extrabold font-mono-tabular">
                +{comboBoost.repBonus}★
              </span>
            )}
          </div>

          <button
            onClick={() => setBazaarOpen(true)}
            aria-label="Open Shop"
            className="relative flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#140e0b] text-[11px] sm:text-xs font-bold font-mono-tabular cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>{money.toLocaleString()}</span>
            {DISHES.some(
              (d) =>
                !unlockedDishes.includes(d.id) &&
                money >= d.unlockCost &&
                bonuses.tier.level >= d.requiredShopLevel
            ) && (
              <span className="w-2 h-2 rounded-full bg-emerald-600 ring-1 ring-white shrink-0" />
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
          className={`pointer-events-none fixed right-2 sm:right-3 z-30 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-extrabold font-mono-tabular border border-emerald-200 shadow-lg whitespace-nowrap flex items-center gap-1 ${
            comboTimeLeft > 0 ? 'top-20 lg:top-24' : 'top-12 lg:top-14'
          }`}
        >
          <Coins className="w-3 h-3 shrink-0" />
          <span>+{earnPopup.amount}</span>
        </div>
      )}

      {/* BACK-TO-BACK COMBO COUNTER PILL (Icon + multiplier + bar only) */}
      {playMode === 'shop' && comboTimeLeft > 0 && comboCount >= 1 && (
        <div className="pointer-events-none fixed top-11 right-2 lg:top-14 lg:right-3 z-20">
          <div
            className={`px-2.5 py-1 rounded-xl border shadow-lg transition-all ${
              comboBoost.active
                ? 'bg-gradient-to-r from-[#7c2d12]/95 via-[#9a3412]/95 to-[#b45309]/95 border-amber-300 text-amber-50'
                : 'bg-[#2a1a10]/92 border-amber-700/70 text-amber-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold font-mono-tabular whitespace-nowrap">
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                <span>{comboCount}×</span>
              </span>
              <span className="text-[10px] text-amber-200">{Math.ceil(comboTimeLeft)}s</span>
            </div>

            <div className="mt-1 h-1.5 min-w-[72px] rounded-full bg-black/40 overflow-hidden">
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
          </div>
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
          shopName={displayShopName}
          ownerName={displayOwnerName}
          onOpenBazaar={() => setBazaarOpen(true)}
          onNextDay={startNextDay}
        />
      )}

      {gameState === 'PAUSED' && !bazaarOpen && !settingsOpen && (
        <PauseModal
          streakCount={streakReward.streakCount}
          streakMultiplier={streakReward.revenueMultiplier}
          streakBonusPct={streakReward.bonusPct}
          shopName={displayShopName}
          ownerName={displayOwnerName}
          onResume={() => setGameState('PLAYING')}
          onOpenBazaar={() => setBazaarOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onExitToTitle={() => {
            if (window.history.state?.newariKhajaGame) {
              window.history.replaceState(null, '');
            }
            exitToTitleMenu();
          }}
          onResetProgress={handleResetProgress}
        />
      )}

      {settingsOpen && !bazaarOpen && (
        <SettingsModal
          settings={settings}
          hasSavedGame={hasSavedGame}
          onChange={handleUpdateSettings}
          onResetProgress={() => {
            setSettingsOpen(false);
            handleResetProgress();
          }}
          onClose={() => setSettingsOpen(false)}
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
        </>
      )}
    </div>
  );
}
