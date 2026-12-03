import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, ShoppingBag, Star, Volume2, VolumeX } from 'lucide-react';
import {
  CUSTOMER_ARCHETYPES,
  DECORATIONS,
  DISHES,
  EQUIPMENT,
  GALLA_DENOMINATIONS,
  INGREDIENTS,
  INITIAL_GALLA_COUNTS,
  generateCustomerPayment,
  getDayTargetSales,
  getDishEffectivePrice,
  getShopBonuses,
  type DecorId,
  type DishId,
  type EquipmentId,
  type IngredientId,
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

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'DAY_SUMMARY';

interface PersistentSave {
  money: number;
  day: number;
  xp: number;
  unlockedDishes: DishId[];
  ownedDecor: DecorId[];
  ownedEquipment: EquipmentId[];
  totalServed: number;
}

const SAVE_KEY = 'newari_khaja_ghar_3d_v1';
const DAY_DURATION_SEC = 90;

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

  const bonuses = useMemo(
    () => getShopBonuses(ownedDecor, ownedEquipment, xp),
    [ownedDecor, ownedEquipment, xp]
  );

  // Day runtime state
  const [dayTimeLeft, setDayTimeLeft] = useState<number>(DAY_DURATION_SEC);
  const [daySales, setDaySales] = useState<number>(0);
  const [dayTips, setDayTips] = useState<number>(0);
  const [customersServedToday, setCustomersServedToday] = useState<number>(0);
  const [customersLostToday, setCustomersLostToday] = useState<number>(0);
  const [reputation, setReputation] = useState<number>(5);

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

  // Audio, Radio News & Nepali AI Voice
  const [muted, setMuted] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [radioSpeaking, setRadioSpeaking] = useState(false);
  const [radioNewsBusy, setRadioNewsBusy] = useState(false);
  const [radioNews, setRadioNews] = useState<{
    id: number;
    nepali: string;
    roman: string;
  } | null>(null);
  const [subtitle, setSubtitle] = useState<NepaliSubtitleEvent | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [earnPopup, setEarnPopup] = useState<{ id: number; amount: number; tip: number } | null>(
    null
  );
  const [levelUpBanner, setLevelUpBanner] = useState<{
    level: number;
    title: string;
    nepaliTitle: string;
    rewardRs: number;
    nepaliUnlockSummary: string;
  } | null>(null);

  const prevLevelRef = useRef<number>(bonuses.tier.level);
  const radioNewsBusyRef = useRef(false);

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
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [money, day, xp, unlockedDishes, ownedDecor, ownedEquipment, totalServed, gameState, existingSave]);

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

  const triggerRadioNews = useCallback(async () => {
    if (radioNewsBusyRef.current) return;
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
      radioNewsBusyRef.current = false;
      setRadioNewsBusy(false);
    }
  }, []);

  // Folk music (pauses cleanly while Radio Samachar anchor is speaking)
  useEffect(() => {
    if (gameState === 'PLAYING' && !muted && musicEnabled && !bazaarOpen && !radioSpeaking) {
      nepaliAudio.startFolkMusic();
    } else {
      nepaliAudio.stopFolkMusic();
    }
    return () => nepaliAudio.stopFolkMusic();
  }, [gameState, muted, musicEnabled, bazaarOpen, radioSpeaking]);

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

  const resetDayBoard = useCallback((burnerCount: number) => {
    setDayTimeLeft(DAY_DURATION_SEC);
    setDaySales(0);
    setDayTips(0);
    setCustomersServedToday(0);
    setCustomersLostToday(0);
    setReputation(5);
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
  }, [resetDayBoard]);

  const continueCareer = useCallback(() => {
    nepaliAudio.unlock();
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
  }, [bonuses.burnerCount, resetDayBoard]);

  const startNextDay = useCallback(() => {
    nepaliAudio.unlock();
    setDay((d) => d + 1);
    resetDayBoard(bonuses.burnerCount);
    setGameState('PLAYING');
    nepaliAudio.playShopUpgrade();
    nepaliAudio.speakNepali(
      'Kaji Dai',
      'नयाँ दिन सुरु भयो! स्वागतम्!',
      'Naya din suru bhayo! Swagatam!',
      { priority: true }
    );
  }, [bonuses.burnerCount, resetDayBoard]);

  const spawnCustomer = useCallback(() => {
    const {
      customers: currCustomers,
      bonuses: currBonuses,
      unlockedDishes: dishesPool,
      day: currDay,
    } = stateRef.current;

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
    const orderCount =
      maxItems >= 3 && Math.random() < 0.28
        ? 3
        : maxItems >= 2 && Math.random() < 0.48
        ? 2
        : 1;

    const orders: { dishId: DishId; served: boolean }[] = [];
    let billAmount = 0;
    for (let i = 0; i < orderCount; i++) {
      const favUnlocked = archetype.favorites.filter((f) => dishesPool.includes(f));
      const useFav = favUnlocked.length > 0 && Math.random() < 0.6;
      const chosenId = useFav
        ? favUnlocked[Math.floor(Math.random() * favUnlocked.length)]
        : dishesPool[Math.floor(Math.random() * dishesPool.length)];
      orders.push({ dishId: chosenId, served: false });

      const dishDef = DISHES.find((d) => d.id === chosenId)!;
      billAmount += getDishEffectivePrice(
        dishDef,
        currBonuses.priceMultiplier,
        currBonuses.drinkBonusRs
      );
    }

    const payment = generateCustomerPayment(billAmount);
    const patienceMax =
      (archetype.patienceSec + (orderCount - 1) * 7) * currBonuses.patienceMultiplier;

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

      // 1. Day clock
      const nextTimeLeft = Math.max(0, timeLeft - dt);
      setDayTimeLeft(nextTimeLeft);

      // 2. Spawn customers
      if (nextTimeLeft > 6) {
        spawnTimerRef.current -= dt * currBonuses.trafficMultiplier;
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
        setXp((prevXp) => prevXp + 60);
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
    const updatedOrders = target.orders.map((order) => {
      if (order.served) return order;
      const idx = nextTray.findIndex((p) => p.dishId === order.dishId);
      if (idx !== -1) {
        nextTray.splice(idx, 1);
        servedCount++;
        return { ...order, served: true };
      }
      return order;
    });

    if (servedCount === 0) return;
    stateRef.current.readyTray = nextTray;
    setReadyTray(nextTray);
    setXp((prev) => prev + servedCount * 20);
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
    setXp((prev) => prev + 20);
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
            setMusicEnabled(false);
            setRadioSpeaking(false);
            setRadioNews(null);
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

    const patienceRatio = target.patienceLeft / target.maxPatience;
    const tipRaw =
      target.billAmount *
      (patienceRatio > 0.5 ? 0.2 : patienceRatio > 0.25 ? 0.1 : 0) *
      target.tipMultiplier *
      bonuses.tipMultiplier;
    const tip = Math.round(tipRaw / 5) * 5;
    const netEarned = target.billAmount + tip;

    setMoney((m) => m + netEarned);
    setDaySales((s) => s + netEarned);
    setDayTips((t) => t + tip);
    setCustomersServedToday((n) => n + 1);
    setTotalServed((n) => n + 1);
    setXp((prev) => prev + 35 + (tip > 0 ? 15 : 0));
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
    setEarnPopup({ id: popupId, amount: netEarned, tip });
    window.setTimeout(() => {
      setEarnPopup((curr) => (curr?.id === popupId ? null : curr));
    }, 2400);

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
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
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

  // Guided top-center prompt text (matching screenshot style!)
  const guideText = useMemo(() => {
    const paying = customers.find((c) => c.phase === 'paying');
    if (paying) {
      return `👉 ${paying.nepaliName} le Rs. ${paying.paidTotal} diyo — Customer ko cash wa Galla ma click garnus!`;
    }
    const readyMatch = readyTray.find((p) =>
      customers.some(
        (c) => c.phase === 'ordering' && c.orders.some((o) => !o.served && o.dishId === p.dishId)
      )
    );
    if (readyMatch) {
      const dish = DISHES.find((d) => d.id === readyMatch.dishId)!;
      return `👉 ${dish.romanName} plate ma basyo — Tyo plate ma click garera customer lai dinus!`;
    }
    if (readyTray.length >= bonuses.trayCapacity) {
      return '👉 प्लेट भरियो! पहिले ग्राहकलाई मिल्ने खाजा दिनुस्!';
    }
    if (!panOnStove) {
      return '👉 Suru: भाँडा (Bhadha) ma click garera gas mathi rakhnus!';
    }
    const cookingSt = stations.find((s) => s.cooking);
    if (cookingSt && !flameOn) {
      return "👉 'आगो ON' garnus (F) — taaki khaja pakoos!";
    }
    if (cookingSt?.targetDishId) {
      const def = DISHES.find((d) => d.id === cookingSt.targetDishId);
      if (def) {
        return `👉 🔥 ${def.romanName} पाक्दैछ... (केही सेकेन्ड पर्खनुस्!)`;
      }
    }
    const activeSt =
      stations[selectedStationIndex]?.targetDishId && !stations[selectedStationIndex]?.cooking
        ? stations[selectedStationIndex]
        : stations.find((s) => s.targetDishId && !s.cooking && !s.ready);
    if (activeSt?.targetDishId) {
      const def = DISHES.find((d) => d.id === activeSt.targetDishId);
      const nextIngId = def?.recipe.find((id) => !activeSt.addedIngredients.includes(id));
      const ing = INGREDIENTS.find((i) => i.id === nextIngId);
      if (ing) {
        return `👉 ${def?.romanName}: Aba ${ing.nepaliName} (${ing.name}) ma click garnus!`;
      }
    }
    if (readyTray.length > 0) {
      const dish = DISHES.find((d) => d.id === readyTray[0].dishId)!;
      return `👉 ${dish.romanName} plate ma tayar chha! Customer aayepachhi dinus!`;
    }
    const waiting = customers.find((c) => c.phase === 'ordering');
    if (waiting) {
      const firstOrder = waiting.orders.find((o) => !o.served);
      const d = firstOrder ? DISHES.find((x) => x.id === firstOrder.dishId) : null;
      if (d) {
        const ingLabels = d.recipe
          .map((id) => INGREDIENTS.find((i) => i.id === id)?.nepaliName ?? id)
          .join(' + ');
        return `👉 ${waiting.nepaliName}: ${d.romanName} banauna ${ingLabels} click garnus!`;
      }
    }
    return "👉 Bhadha gas mathi chha! Customer aayepachhi samagri click garera pakaaunus!";
  }, [customers, readyTray, bonuses.trayCapacity, panOnStove, stations, selectedStationIndex, flameOn]);

  // Animated Nepali Shop Clock (बिहान ६:०० -> बेलुका ६:००)
  const clockLabel = useMemo(() => {
    const progress = 1 - dayTimeLeft / DAY_DURATION_SEC;
    const totalMinutes = Math.floor(6 * 60 + progress * 12 * 60);
    const hour24 = Math.floor(totalMinutes / 60);
    const min = Math.floor((totalMinutes % 60) / 15) * 15;
    const period = hour24 < 12 ? 'बिहान' : hour24 < 17 ? 'दिउँसो' : 'बेलुका';
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    return `${period} ${toNepaliDigits(hour12)}:${toNepaliDigits(min).padStart(2, '०')}`;
  }, [dayTimeLeft]);

  if (gameState === 'TITLE_MENU') {
    const savedTier = getShopBonuses(ownedDecor, ownedEquipment, xp).tier;
    return (
      <TitleScreen
        hasSavedGame={Boolean(existingSave)}
        savedDay={day}
        savedMoney={money}
        savedShopTitle={`Lv.${savedTier.level} · ${savedTier.title}`}
        muted={muted}
        onToggleMute={toggleMute}
        onStartNew={startNewCareer}
        onContinue={continueCareer}
      />
    );
  }

  const dayTarget = getDayTargetSales(day, bonuses.tier.level);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#140e0b] text-[#fbf6ee]">
      <Khaja3DViewport
        flameOn={flameOn}
        panOnStove={panOnStove}
        radioOn={musicEnabled && !muted}
        radioNewsBusy={radioNewsBusy}
        unlockedDishes={unlockedDishes}
        ownedDecor={ownedDecor}
        ownedEquipment={ownedEquipment}
        priceMultiplier={bonuses.priceMultiplier}
        drinkBonusRs={bonuses.drinkBonusRs}
        maxCustomers={bonuses.maxCustomers}
        stations={stations}
        selectedStationIndex={selectedStationIndex}
        readyTray={readyTray}
        customers={customers}
        activePayingCustomerId={activePayingCustomerId}
        gallaCounts={gallaCounts}
        changeGivenNotes={changeGivenNotes}
        guideText={guideText}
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

      {/* TOP-LEFT PILL (Day + Level + XP Bar + Clock) */}
      <div className="pointer-events-none fixed top-3 left-3 z-20">
        <div className="pointer-events-auto flex flex-col gap-1 px-3.5 py-2 rounded-xl bg-[#382315]/95 border border-amber-800/70 shadow-lg text-xs font-semibold text-amber-100">
          <div className="flex items-center gap-2">
            <span className="text-amber-300">दिन {toNepaliDigits(day)}</span>
            <span aria-hidden="true">·</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-[#140e0b] font-extrabold text-[11px]">
              Lv.{bonuses.tier.level}
            </span>
            <span className="hidden md:inline text-amber-200/90 text-[11px]">
              {bonuses.tier.nepaliTitle}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{clockLabel}</span>
          </div>
          <div className="flex items-center gap-2">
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
        </div>
      </div>

      {/* TOP-RIGHT PILL (Matches reference screenshot: आजको बिक्री रु · ★ · 🔊 · ⏸️ + Shop) */}
      <div className="pointer-events-none fixed top-3 right-3 z-20 flex items-center gap-2">
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-[#382315]/95 border border-amber-800/70 shadow-lg">
          <div className="text-xs">
            <span className="text-amber-200/80 mr-1.5">आजको बिक्री</span>
            <span className="font-bold font-mono-tabular text-amber-300 text-sm">
              रु {daySales.toLocaleString()}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-0.5 text-amber-400">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={`w-3.5 h-3.5 ${i < reputation ? 'fill-amber-400' : 'opacity-25'}`}
              />
            ))}
          </div>

          <button
            onClick={() => setBazaarOpen(true)}
            className="relative flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#140e0b] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>बजार · रु {money.toLocaleString()}</span>
            {DISHES.some(
              (d) =>
                !unlockedDishes.includes(d.id) &&
                money >= d.unlockCost &&
                bonuses.tier.level >= d.requiredShopLevel
            ) && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold animate-pulse">
                नयाँ डिश!
              </span>
            )}
          </button>

          <button
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 rounded-full bg-[#4e321e] hover:bg-[#613f26] text-amber-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setGameState((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'))}
            aria-label="Pause game"
            className="p-1.5 rounded-full bg-[#4e321e] hover:bg-[#613f26] text-amber-200 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {earnPopup && (
          <div
            key={earnPopup.id}
            className="fixed top-14 right-4 z-30 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold border border-emerald-200 shadow-lg animate-bounce"
          >
            +रु {earnPopup.amount} {earnPopup.tip > 0 ? `(Tip +रु ${earnPopup.tip})` : ''}
          </div>
        )}
      </div>

      {/* RETRO RADIO SAMACHAR TICKER BANNER */}
      {radioNews && !muted && (
        <div
          key={radioNews.id}
          className="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-20 max-w-xl px-4"
        >
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#1e293b]/95 border border-amber-400/70 shadow-xl text-xs text-amber-100">
            <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold shrink-0 animate-pulse">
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
          onResume={() => setGameState('PLAYING')}
          onOpenBazaar={() => setBazaarOpen(true)}
          onExitToTitle={() => {
            nepaliAudio.stopFolkMusic();
            setGameState('TITLE_MENU');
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
