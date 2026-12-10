import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Flame,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  Utensils,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DISHES,
  INGREDIENTS,
  getCustomerArchetype,
  type CustomerArchetypeId,
  type DecorId,
  type DishId,
  type EquipmentId,
  type IngredientId,
  type WeatherType,
} from '../game/data';
import {
  getDefaultTouchPositions,
  type GraphicsSettings,
  type TouchControlSettings,
  type TouchControlSlotId,
} from '../game/settings';
import {
  NewariKhaja3DEngine,
  type ClickAction,
  type EngineSceneSync,
  type PlayMode,
  type ProjectedPoint,
  type StreetHudSnapshot,
} from '../three/NewariKhaja3DEngine';
import { DishIllustration } from './DishIllustration';
import { GallaModal } from './GallaModal';
import { IngredientIllustration } from './IngredientIllustration';
import type { RupeeDenomination } from './NepaliNote';
import { StreetAreaMap } from './StreetAreaMap';

export type CustomerPhase = 'walking_in' | 'ordering' | 'paying' | 'walking_out';

export interface ActiveCustomer3D {
  instanceId: string;
  slotIndex: number;
  archetypeId: CustomerArchetypeId;
  name: string;
  nepaliName: string;
  phase: CustomerPhase;
  walkX: number; // -1..1
  approach: number; // 0..1
  stridePhase: number;
  orders: { dishId: DishId; served: boolean }[];
  billAmount: number;
  paidNotes: RupeeDenomination[];
  paidTotal: number;
  patienceLeft: number;
  maxPatience: number;
  tipMultiplier: number;
}

export interface PrepStation3D {
  slotIndex: number;
  targetDishId: DishId | null;
  addedIngredients: IngredientId[];
  cooking: boolean;
  cookProgress: number;
  cookDuration: number;
  ready: boolean;
  stirred?: boolean;
}

export interface ReadyPlate3D {
  id: string;
  dishId: DishId;
  perfectChef?: boolean;
}

export interface ActionToast3D {
  id: number;
  text: string;
  tone: 'gold' | 'green' | 'amber';
}

interface VisualRecipePreview {
  id: number;
  dishId: DishId;
  fromHover?: boolean;
}

const SHORT_ING_NAME: Record<IngredientId, string> = {
  chiura: 'Chiura',
  choila_meat: 'Choila',
  mustard_achar: 'Achar',
  lentil_batter: 'Bara Mix',
  egg: 'Egg',
  aalu_tama_mix: 'Aalu Tama',
  tama_masala: 'Tama',
  yomari_dough: 'Yomari',
  rice_batter: 'Chatamari',
  kataro_curd: 'Juju Curd',
  salicha_cup: 'Salicha',
  aila_pour: 'Aila',
};

const ROW1_ING_SET = new Set<IngredientId>([
  'chiura',
  'choila_meat',
  'mustard_achar',
  'yomari_dough',
  'rice_batter',
  'salicha_cup',
]);

interface Khaja3DViewportProps {
  flameOn: boolean;
  panOnStove: boolean;
  radioOn: boolean;
  radioNewsBusy: boolean;
  weather: WeatherType;
  unlockedDishes: DishId[];
  ownedDecor: DecorId[];
  ownedEquipment: EquipmentId[];
  priceMultiplier: number;
  tipMultiplier: number;
  drinkBonusRs: number;
  maxCustomers: number;
  stations: PrepStation3D[];
  selectedStationIndex: number;
  readyTray: ReadyPlate3D[];
  customers: ActiveCustomer3D[];
  activePayingCustomerId: string | null;
  gallaCounts: Record<RupeeDenomination, number>;
  changeGivenNotes: RupeeDenomination[];
  showGuideArrow?: boolean;
  feverActive?: boolean;
  actionToast?: ActionToast3D | null;
  resetSignal?: number;
  graphics: GraphicsSettings;
  touchControls: TouchControlSettings;
  onTick: (dt: number) => void;
  on3DAction: (action: ClickAction) => void;
  onStartDishOnStation: (dishId: DishId) => void;
  onAddChangeNote: (val: RupeeDenomination) => void;
  onRemoveChangeNote: (index: number) => void;
  onResetChangeNotes: () => void;
  onAutoFillChange: () => void;
  onCompleteCashTransaction: () => void;
  onQuickCollectCash?: () => void;
  onCloseGallaDrawer: () => void;
  onStreetCashEarned?: (amount: number, reason: string) => void;
  onPlayModeChange?: (mode: PlayMode) => void;
  onStreetGameOverChange?: (isGameOver: boolean) => void;
  onStreetRestartGame?: () => void;
  onStreetExitToMenu?: () => void;
  onSceneReadyChange?: (ready: boolean) => void;
}

const DEFAULT_STREET_HUD: StreetHudSnapshot = {
  mode: 'shop',
  hp: 100,
  maxHp: 100,
  isGameOver: false,
  heroHurtAt: 0,
  wantedStars: 0,
  isDriving: false,
  drivingVehicle: null,
  drivingVehicleHp: 100,
  drivingVehicleMaxHp: 100,
  drivingVehicleStage: null,
  nearbyVehicle: null,
  canEnterShop: false,
  comboHits: 0,
  speedKmh: 0,
  altitudeM: 0,
  eventText: null,
  eventId: 0,
  streetName: 'Newari Khaja Ghar',
  radar: {
    heroX: -1.65,
    heroZ: 1.98,
    heroRotY: Math.PI,
    vehicles: [],
    npcs: [],
  },
};

export function Khaja3DViewport({
  flameOn,
  panOnStove,
  radioOn,
  radioNewsBusy,
  weather,
  unlockedDishes,
  ownedDecor,
  ownedEquipment,
  priceMultiplier,
  tipMultiplier,
  drinkBonusRs,
  maxCustomers,
  stations,
  selectedStationIndex,
  readyTray,
  customers,
  activePayingCustomerId,
  gallaCounts,
  changeGivenNotes,
  showGuideArrow = true,
  feverActive = false,
  actionToast = null,
  resetSignal = 0,
  graphics,
  touchControls,
  onTick,
  on3DAction,
  onStartDishOnStation,
  onAddChangeNote,
  onRemoveChangeNote,
  onResetChangeNotes,
  onAutoFillChange,
  onCompleteCashTransaction,
  onQuickCollectCash,
  onCloseGallaDrawer,
  onStreetCashEarned,
  onPlayModeChange,
  onStreetGameOverChange,
  onStreetRestartGame,
  onStreetExitToMenu,
  onSceneReadyChange,
}: Khaja3DViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<NewariKhaja3DEngine | null>(null);
  const initialGraphicsRef = useRef(graphics);
  const initialSensitivityRef = useRef(touchControls.sensitivity);
  const [projected, setProjected] = useState<Record<string, ProjectedPoint>>({});
  const [loadState, setLoadState] = useState<{
    progress: number;
    label: string;
    ready: boolean;
    dismissed: boolean;
  }>({
    progress: 6,
    label: '3D ग्राफिक्स सुरु हुँदैछ...',
    ready: false,
    dismissed: false,
  });
  const [streetHud, setStreetHud] = useState<StreetHudSnapshot>(DEFAULT_STREET_HUD);
  const [streetMapOpen, setStreetMapOpen] = useState(false);
  const [bloodFlash, setBloodFlash] = useState(false);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [brakeHeldUi, setBrakeHeldUi] = useState(false);
  const [steerLeftUi, setSteerLeftUi] = useState(false);
  const [steerRightUi, setSteerRightUi] = useState(false);
  const [gasHeldUi, setGasHeldUi] = useState(false);
  const [isTouchOrMobile, setIsTouchOrMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia('(max-width: 767px), (hover: none), (pointer: coarse)').matches;
  });
  const joyActiveRef = useRef<number | null>(null);
  const joyCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysDownRef = useRef(new Set<string>());
  const joyVecRef = useRef({ x: 0, y: 0 });
  const brakeHeldRef = useRef(false);
  const brakePointerRef = useRef<number | null>(null);
  const steerLeftRef = useRef<number | null>(null);
  const steerRightRef = useRef<number | null>(null);
  const gasRef = useRef<number | null>(null);

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [mobileCookOpen, setMobileCookOpen] = useState(false);
  const [previewDish, setPreviewDish] = useState<VisualRecipePreview | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  const onTickRef = useRef(onTick);
  const onActionRef = useRef(on3DAction);
  const onStreetCashRef = useRef(onStreetCashEarned);
  const onPlayModeRef = useRef(onPlayModeChange);
  const onStreetGameOverRef = useRef(onStreetGameOverChange);
  const onSceneReadyRef = useRef(onSceneReadyChange);
  const lastStreetModeRef = useRef<PlayMode>('shop');
  const lastGameOverRef = useRef(false);
  const lastHurtAtRef = useRef(0);
  const stationsRef = useRef(stations);
  onTickRef.current = onTick;
  onActionRef.current = on3DAction;
  onStreetCashRef.current = onStreetCashEarned;
  onPlayModeRef.current = onPlayModeChange;
  onStreetGameOverRef.current = onStreetGameOverChange;
  onSceneReadyRef.current = onSceneReadyChange;
  stationsRef.current = stations;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px), (hover: none), (pointer: coarse)');
    const sync = () => setIsTouchOrMobile(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  const showDishPreview = useCallback((dishId: DishId, fromHover = false) => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    const nextId = Date.now() + Math.random();
    setPreviewDish({ id: nextId, dishId, fromHover });
    if (!fromHover) {
      previewTimerRef.current = window.setTimeout(() => {
        setPreviewDish((curr) => (curr?.id === nextId ? null : curr));
      }, 2800);
    }
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new NewariKhaja3DEngine(
      el,
      (action) => {
        if (action.type === 'dog') {
          engine.triggerDogBark(false);
        } else if (action.type === 'stray_dog') {
          engine.triggerStrayDog(true, false);
        } else if (action.type === 'stray_cat') {
          engine.triggerStrayCat(true, false);
        } else if (action.type === 'stir_station') {
          engine.triggerStirBurst(action.index);
        } else if (action.type === 'station') {
          const st = stationsRef.current[action.index];
          if (st?.cooking) {
            engine.triggerStirBurst(action.index);
          }
        }
        onActionRef.current(action);
      },
      (dt, proj) => {
        onTickRef.current(dt);
        if (proj) {
          setProjected(proj);
        }
      },
      undefined,
      (snap) => {
        setStreetHud(snap);
        if (lastStreetModeRef.current !== snap.mode) {
          lastStreetModeRef.current = snap.mode;
          onPlayModeRef.current?.(snap.mode);
        }
        if (lastGameOverRef.current !== snap.isGameOver) {
          lastGameOverRef.current = snap.isGameOver;
          onStreetGameOverRef.current?.(snap.isGameOver);
        }
      },
      (amount, reason) => {
        onStreetCashRef.current?.(amount, reason);
      },
      (progress, label, ready) => {
        setLoadState((prev) => ({
          progress,
          label,
          ready,
          dismissed: prev.dismissed,
        }));
        if (ready) {
          onSceneReadyRef.current?.(true);
        }
      },
      initialGraphicsRef.current,
      initialSensitivityRef.current
    );
    engineRef.current = engine;

    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
      onSceneReadyRef.current?.(false);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.applyPerformanceSettings(graphics, touchControls.sensitivity);
  }, [graphics, touchControls.sensitivity]);

  useEffect(() => {
    if (!loadState.ready || loadState.dismissed) return;
    const timer = window.setTimeout(() => {
      setLoadState((prev) => (prev.ready ? { ...prev, dismissed: true } : prev));
    }, 260);
    return () => window.clearTimeout(timer);
  }, [loadState.ready, loadState.dismissed]);

  const clearSteerAndGasButtons = useCallback(() => {
    steerLeftRef.current = null;
    steerRightRef.current = null;
    gasRef.current = null;
    setSteerLeftUi(false);
    setSteerRightUi(false);
    setGasHeldUi(false);
  }, []);

  useEffect(() => {
    if (!resetSignal) return;
    keysDownRef.current.clear();
    joyActiveRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    brakePointerRef.current = null;
    brakeHeldRef.current = false;
    clearSteerAndGasButtons();
    setJoyKnob({ x: 0, y: 0 });
    setBrakeHeldUi(false);
    setStreetMapOpen(false);
    setBloodFlash(false);
    lastHurtAtRef.current = 0;
    lastStreetModeRef.current = 'shop';
    lastGameOverRef.current = false;
    engineRef.current?.resetStreetSandbox();
    const snap = engineRef.current?.getStreetSnapshot();
    if (snap) setStreetHud(snap);
  }, [resetSignal, clearSteerAndGasButtons]);

  useEffect(() => {
    if (!streetHud.heroHurtAt || streetHud.heroHurtAt === lastHurtAtRef.current) return;
    lastHurtAtRef.current = streetHud.heroHurtAt;
    setBloodFlash(true);
    const timer = window.setTimeout(() => setBloodFlash(false), 320);
    return () => window.clearTimeout(timer);
  }, [streetHud.heroHurtAt]);

  const pushCombinedStreetInput = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const isDriving = Boolean(engine.getStreetSnapshot()?.isDriving);
    const keys = keysDownRef.current;
    let kx = 0;
    let ky = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ky += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown') || (isDriving && keys.has('Space'))) ky -= 1;
    const btnX =
      (steerRightRef.current !== null ? 1 : 0) - (steerLeftRef.current !== null ? 1 : 0);
    const btnY = isDriving && gasRef.current !== null ? 1 : 0;
    const mx = Math.max(-1, Math.min(1, kx + joyVecRef.current.x + btnX));
    let my = Math.max(-1, Math.min(1, ky + joyVecRef.current.y + btnY));
    if (isDriving && brakeHeldRef.current) {
      my = -1;
    }
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    engine.setStreetInput(mx, my, sprint);
  }, []);

  useEffect(() => {
    if (streetHud.isDriving && touchControls.drivingMode === 'buttons') return;
    if (
      steerLeftRef.current !== null ||
      steerRightRef.current !== null ||
      gasRef.current !== null
    ) {
      clearSteerAndGasButtons();
      pushCombinedStreetInput();
    }
  }, [
    streetHud.isDriving,
    touchControls.drivingMode,
    clearSteerAndGasButtons,
    pushCombinedStreetInput,
  ]);

  useEffect(() => {
    if (streetHud.isDriving) return;
    if (brakeHeldRef.current || brakePointerRef.current !== null) {
      brakePointerRef.current = null;
      brakeHeldRef.current = false;
      setBrakeHeldUi(false);
      pushCombinedStreetInput();
    }
  }, [streetHud.isDriving, pushCombinedStreetInput]);

  const toggleStreetMode = useCallback(() => {
    if (streetHud.isGameOver) return;
    const engine = engineRef.current;
    if (!engine) return;
    const next: PlayMode = streetHud.mode === 'shop' ? 'street' : 'shop';
    keysDownRef.current.clear();
    joyActiveRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    brakePointerRef.current = null;
    brakeHeldRef.current = false;
    clearSteerAndGasButtons();
    setJoyKnob({ x: 0, y: 0 });
    setBrakeHeldUi(false);
    setStreetMapOpen(false);
    engine.setStreetInput(0, 0, false);
    engine.setPlayMode(next);
  }, [streetHud.mode, streetHud.isGameOver, clearSteerAndGasButtons]);

  // Street GTA Vice City Keyboard Controls (laptop shortcuts remain active invisibly)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (streetHud.isGameOver) return;

      if (e.code === 'KeyV' || e.code === 'Tab') {
        e.preventDefault();
        toggleStreetMode();
        return;
      }

      const activeMode = engineRef.current?.getPlayMode() ?? streetHud.mode;
      if (activeMode !== 'street') return;

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        keysDownRef.current.add(e.code);
        pushCombinedStreetInput();
        return;
      }

      if (e.code === 'Space' || e.code === 'KeyJ') {
        e.preventDefault();
        if (e.code === 'Space' && engineRef.current?.getStreetSnapshot()?.isDriving) {
          keysDownRef.current.add('Space');
          pushCombinedStreetInput();
        } else {
          engineRef.current?.triggerStreetPunch();
        }
        return;
      }

      if (
        e.code === 'KeyE' ||
        e.code === 'KeyF' ||
        e.key === 'f' ||
        e.key === 'F' ||
        e.key === 'e' ||
        e.key === 'E'
      ) {
        e.preventDefault();
        e.stopPropagation();
        engineRef.current?.triggerStreetVehicleAction();
        return;
      }

      if (e.code === 'KeyH') {
        e.preventDefault();
        engineRef.current?.triggerStreetHorn();
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        setStreetMapOpen((prev) => !prev);
        return;
      }

      if (e.code === 'Escape' && streetMapOpen) {
        e.preventDefault();
        setStreetMapOpen(false);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (keysDownRef.current.delete(e.code)) {
        pushCombinedStreetInput();
      }
    };

    const handleBlur = () => {
      keysDownRef.current.clear();
      joyActiveRef.current = null;
      joyVecRef.current = { x: 0, y: 0 };
      brakePointerRef.current = null;
      brakeHeldRef.current = false;
      clearSteerAndGasButtons();
      setJoyKnob({ x: 0, y: 0 });
      setBrakeHeldUi(false);
      engineRef.current?.setStreetInput(0, 0, false);
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [streetHud.mode, streetHud.isGameOver, streetMapOpen, toggleStreetMode, pushCombinedStreetInput, clearSteerAndGasButtons]);

  // Sync game state to Three.js scene
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const payload: EngineSceneSync = {
      flameOn,
      panOnStove,
      radioOn,
      weather,
      unlockedDishes,
      ownedDecor,
      ownedEquipment,
      priceMultiplier,
      drinkBonusRs,
      stations,
      readyTray,
      customers,
      maxCustomers,
    };
    engine.syncState(payload);
  }, [
    flameOn,
    panOnStove,
    radioOn,
    weather,
    unlockedDishes,
    ownedDecor,
    ownedEquipment,
    priceMultiplier,
    drinkBonusRs,
    stations,
    readyTray,
    customers,
    maxCustomers,
  ]);

  const activeStation = stations[selectedStationIndex] ?? stations[0];
  const highlightedIngredients = new Set<IngredientId>();
  const inProgressStation =
    activeStation?.targetDishId && !activeStation.cooking && !activeStation.ready
      ? activeStation
      : stations.find((s) => s.targetDishId && !s.cooking && !s.ready);

  if (inProgressStation?.targetDishId) {
    const def = DISHES.find((d) => d.id === inProgressStation.targetDishId);
    if (def) {
      def.recipe.forEach((id) => {
        if (!inProgressStation.addedIngredients.includes(id)) {
          highlightedIngredients.add(id);
        }
      });
    }
  } else {
    const firstWaiting = customers.find((c) => c.phase === 'ordering');
    const firstOrder = firstWaiting?.orders.find((o) => !o.served);
    const dishDef = firstOrder ? DISHES.find((d) => d.id === firstOrder.dishId) : null;
    if (dishDef) {
      dishDef.recipe.forEach((id) => highlightedIngredients.add(id));
    }
  }

  const activePayingCustomer =
    customers.find(
      (c) => c.phase === 'paying' && c.instanceId === activePayingCustomerId
    ) ?? null;

  const visibleIngredients = useMemo(
    () =>
      INGREDIENTS.filter(
        (ing) => !ing.unlockWithDish || unlockedDishes.includes(ing.unlockWithDish)
      ),
    [unlockedDishes]
  );

  // Determine which dish recipe strip should be shown at bottom-center so player sees needed ingredients
  const firstWaitingOrder = customers
    .find((c) => c.phase === 'ordering')
    ?.orders.find((o) => !o.served);
  const recipeGuideStation = inProgressStation ?? null;
  const activeCookingOrReadyStation =
    activeStation?.targetDishId && (activeStation.cooking || activeStation.ready)
      ? activeStation
      : stations.find((s) => s.targetDishId && (s.cooking || s.ready)) ?? null;
  const recipeGuideDishId: DishId | null =
    previewDish?.dishId ??
    recipeGuideStation?.targetDishId ??
    activeCookingOrReadyStation?.targetDishId ??
    firstWaitingOrder?.dishId ??
    null;
  const recipeGuideDish = recipeGuideDishId
    ? DISHES.find((d) => d.id === recipeGuideDishId) ?? null
    : null;
  const recipeAddedList: IngredientId[] =
    recipeGuideDish &&
    recipeGuideStation?.targetDishId === recipeGuideDish.id
      ? recipeGuideStation.addedIngredients
      : recipeGuideDish &&
          activeCookingOrReadyStation?.targetDishId === recipeGuideDish.id
        ? recipeGuideDish.recipe
        : [];
  const nextRecipeIngredientId: IngredientId | null =
    recipeGuideDish?.recipe.find((id) => !recipeAddedList.includes(id)) ?? null;

  const stovePos = projected['station_0'];
  const boardPos = projected['station_1'];
  const station2Pos = projected['station_2'];
  const bhadhaPos = projected['bhadha_stand'];
  const flamePos = projected['flame'];
  const trayPos = projected['tray'];
  const trayPlatePos = projected['tray_plate'];
  const gallaPos = projected['galla'];
  const radioPos = projected['radio'];
  const dogBarkPos = projected['dog_bark'];
  const strayDogPawPos = projected['stray_dog_paw'];
  const strayDogHeartPos = projected['stray_dog_heart'];
  const strayCatCatPos = projected['stray_cat_cat'];
  const strayCatHeartPos = projected['stray_cat_heart'];

  // Screen-space collision-avoidance solver so customer bubbles NEVER overlap each other
  const placedCustomerBubbles = useMemo(() => {
    const items: {
      id: string;
      kind: 'order' | 'cash';
      x: number;
      y: number;
      halfW: number;
      h: number;
    }[] = [];
    const maxW = Math.max(320, viewportSize.width);
    const maxBottomY = Math.max(180, viewportSize.height - 175);

    for (const c of customers) {
      if (c.phase === 'ordering') {
        const pt = projected[`cust_${c.instanceId}`];
        if (!pt || !pt.visible) continue;
        items.push({
          id: c.instanceId,
          kind: 'order',
          x: Math.min(maxW - 56, Math.max(56, pt.x)),
          y: Math.min(maxBottomY, Math.max(60, pt.y)),
          halfW: 52,
          h: 44,
        });
      } else if (c.phase === 'paying') {
        const pt = projected[`cust_cash_${c.instanceId}`];
        if (!pt || !pt.visible) continue;
        items.push({
          id: c.instanceId,
          kind: 'cash',
          x: Math.min(maxW - 44, Math.max(44, pt.x)),
          y: Math.min(maxBottomY + 25, Math.max(82, pt.y)),
          halfW: 38,
          h: 34,
        });
      }
    }

    items.sort((a, b) => a.x - b.x);
    for (let iter = 0; iter < 5; iter++) {
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const minDx = a.halfW + b.halfW + 6;
          const minDy = Math.max(a.h, b.h) * 0.78;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
            const push = (minDx - Math.abs(dx)) * 0.52;
            const sign = dx >= 0 ? 1 : -1;
            a.x -= sign * push;
            b.x += sign * push;
          }
        }
      }
      for (const it of items) {
        it.x = Math.min(maxW - it.halfW - 6, Math.max(it.halfW + 6, it.x));
      }
    }

    const map: Record<string, { x: number; y: number }> = {};
    for (const it of items) {
      map[`${it.kind}_${it.id}`] = { x: it.x, y: it.y };
    }
    return map;
  }, [customers, projected, viewportSize]);

  // Screen-space collision-avoidance solver so counter ingredient labels NEVER overlap each other or docks
  const placedIngredientLabels = useMemo(() => {
    const maxW = Math.max(320, viewportSize.width);
    const maxH = Math.max(240, viewportSize.height);
    const dockSafeY = maxH - 102;

    const obstacles: { x: number; y: number; halfW: number; halfH: number }[] = [];
    if (flamePos?.visible) {
      obstacles.push({ x: flamePos.x, y: flamePos.y + 18, halfW: 20, halfH: 18 });
    }
    if (boardPos?.visible && stations[1]?.targetDishId) {
      obstacles.push({ x: boardPos.x, y: boardPos.y + 24, halfW: 40, halfH: 16 });
    }
    if (station2Pos?.visible && stations[2]?.targetDishId) {
      obstacles.push({ x: station2Pos.x, y: station2Pos.y + 22, halfW: 40, halfH: 16 });
    }
    if (trayPos?.visible && readyTray.length > 0) {
      obstacles.push({ x: trayPos.x, y: Math.max(88, trayPos.y - 20), halfW: 54, halfH: 20 });
    }

    const nodes = visibleIngredients
      .map((ing) => {
        const pt = projected[`ing_${ing.id}`];
        if (!pt || !pt.visible) return null;
        const shortLabel = SHORT_ING_NAME[ing.id] ?? ing.name;
        const isRow1 = ROW1_ING_SET.has(ing.id);
        const halfW = Math.max(22, shortLabel.length * 3.25 + 11);
        const halfH = 10.5;
        return {
          id: ing.id,
          label: shortLabel,
          isRow1,
          x: pt.x,
          y: isRow1 ? pt.y - 11 : pt.y + 10,
          halfW,
          halfH,
        };
      })
      .filter((n): n is NonNullable<typeof n> => n !== null);

    nodes.sort((a, b) => a.x - b.x);
    for (let iter = 0; iter < 6; iter++) {
      for (const n of nodes) {
        n.x = Math.min(maxW - n.halfW - 6, Math.max(n.halfW + 6, n.x));
        n.y = Math.min(dockSafeY, Math.max(76, n.y));

        for (const obs of obstacles) {
          const minDx = n.halfW + obs.halfW + 4;
          const minDy = n.halfH + obs.halfH + 4;
          const dx = n.x - obs.x;
          const dy = n.y - obs.y;
          if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
            const ox = minDx - Math.abs(dx);
            const oy = minDy - Math.abs(dy);
            if (oy <= ox) {
              n.y += (dy >= 0 ? 1 : -1) * oy;
            } else {
              n.x += (dx >= 0 ? 1 : -1) * ox;
            }
          }
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const minDx = a.halfW + b.halfW + 6;
          const minDy = a.halfH + b.halfH + 4;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
            const ox = minDx - Math.abs(dx);
            const oy = minDy - Math.abs(dy);
            if (a.isRow1 === b.isRow1 || ox <= oy * 1.6) {
              const pushX = ox * 0.52;
              const signX = dx >= 0 ? 1 : -1;
              a.x -= signX * pushX;
              b.x += signX * pushX;
            } else {
              const pushY = oy * 0.55;
              const signY = dy >= 0 ? 1 : -1;
              a.y -= signY * pushY;
              b.y += signY * pushY;
            }
          }
        }
      }
    }

    const out: Record<string, { x: number; y: number; label: string }> = {};
    for (const n of nodes) {
      out[n.id] = {
        x: Math.min(maxW - n.halfW - 6, Math.max(n.halfW + 6, n.x)),
        y: Math.min(dockSafeY, Math.max(76, n.y)),
        label: n.label,
      };
    }
    return out;
  }, [visibleIngredients, projected, viewportSize, flamePos, boardPos, station2Pos, trayPos, stations, readyTray.length]);

  // Compute exact bouncing golden arrow target so player sees the next tap immediately
  let arrowTarget: { pt: ProjectedPoint; yOffset: number } | null = null;
  const payingWaiting = customers.find((c) => c.phase === 'paying');
  const readyMatchPlate = readyTray.find((p) =>
    customers.some(
      (c) =>
        c.phase === 'ordering' &&
        c.orders.some((o) => !o.served && o.dishId === p.dishId)
    )
  );
  const servingCustomer = readyMatchPlate
    ? customers.find(
        (c) =>
          c.phase === 'ordering' &&
          c.orders.some((o) => !o.served && o.dishId === readyMatchPlate.dishId)
      )
    : undefined;
  const cookingStation = stations.find((s) => s.cooking);
  const readyStation = stations.find((s) => s.ready);

  if (activePayingCustomer) {
    arrowTarget = null;
  } else if (payingWaiting) {
    const cashPt = projected[`cust_cash_${payingWaiting.instanceId}`];
    if (cashPt?.visible) {
      arrowTarget = { pt: cashPt, yOffset: -18 };
    } else if (gallaPos?.visible) {
      arrowTarget = { pt: gallaPos, yOffset: -36 };
    }
  } else if (readyMatchPlate && servingCustomer) {
    const plateTargetPt = trayPlatePos?.visible ? trayPlatePos : trayPos;
    if (plateTargetPt?.visible) {
      arrowTarget = { pt: plateTargetPt, yOffset: -26 };
    }
  } else if (readyStation) {
    const stPt = projected[`station_${readyStation.slotIndex}`];
    if (stPt?.visible) {
      arrowTarget = { pt: stPt, yOffset: -24 };
    }
  } else if (cookingStation && !flameOn && flamePos?.visible) {
    arrowTarget = { pt: flamePos, yOffset: -24 };
  } else if (inProgressStation?.targetDishId) {
    const def = DISHES.find((d) => d.id === inProgressStation.targetDishId);
    const nextIngId = def?.recipe.find(
      (id) => !inProgressStation.addedIngredients.includes(id)
    );
    const ingPt = nextIngId ? projected[`ing_${nextIngId}`] : undefined;
    if (ingPt?.visible) {
      arrowTarget = { pt: ingPt, yOffset: -40 };
    }
  } else if (firstWaitingOrder) {
    const firstDish = DISHES.find((d) => d.id === firstWaitingOrder.dishId) ?? null;
    if (firstDish) {
      const firstIngId = firstDish.recipe[0];
      const ingPt = firstIngId ? projected[`ing_${firstIngId}`] : undefined;
      if (ingPt?.visible) {
        arrowTarget = { pt: ingPt, yOffset: -40 };
      }
    }
  }

  const showTouchHud =
    touchControls.visibility === 'always' ||
    (touchControls.visibility === 'auto' && isTouchOrMobile);
  const defaultTouchSlots = useMemo(
    () => getDefaultTouchPositions(touchControls.handedness),
    [touchControls.handedness]
  );
  const getTouchSlotStyle = useCallback(
    (slot: TouchControlSlotId, scale: number) => {
      const pos = touchControls.positions[slot] ?? defaultTouchSlots[slot];
      return {
        left: `${pos.xPct}%`,
        bottom: `${pos.yPct}%`,
        opacity: touchControls.opacity,
        transform: `translate(-50%, 50%) scale(${scale})`,
      };
    },
    [touchControls.positions, touchControls.opacity, defaultTouchSlots]
  );

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#1a120d] touch-none">
      {/* ISOLATED 3D WEBGL CANVAS CONTAINER */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full touch-none" />

      {/* FLOATING MICRO-FEEDBACK TOAST (Stir bonus / Serve tip / Stray goodwill) */}
      {actionToast && (
        <div
          key={actionToast.id}
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 top-12 sm:top-14 z-30 px-3 py-1 rounded-full text-xs font-extrabold border shadow-lg whitespace-nowrap flex items-center gap-1.5 animate-bounce ${
            actionToast.tone === 'green'
              ? 'bg-emerald-600 text-white border-emerald-200'
              : actionToast.tone === 'gold'
                ? 'bg-amber-400 text-[#2b1406] border-white'
                : 'bg-orange-600 text-white border-amber-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{actionToast.text}</span>
        </div>
      )}

      {/* PROJECTED 3D SCENE OVERLAYS (Shop Cooking Mode Only) */}
      {streetHud.mode === 'shop' && (
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {/* 0. Street Dog & Shopfront Stray Animal Icon Bubbles */}
        {dogBarkPos && dogBarkPos.visible && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-10 animate-bounce"
            style={{ left: `${dogBarkPos.x}px`, top: `${Math.max(48, dogBarkPos.y)}px` }}
          >
            <div className="px-1.5 py-0.5 rounded-full bg-white/95 text-[#7c2d12] border-2 border-[#b45309] shadow-md text-xs leading-none">
              🐾
            </div>
          </div>
        )}
        {(strayDogPawPos?.visible || strayDogHeartPos?.visible) && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-10 animate-bounce"
            style={{
              left: `${(strayDogHeartPos?.visible ? strayDogHeartPos : strayDogPawPos)!.x}px`,
              top: `${Math.max(48, (strayDogHeartPos?.visible ? strayDogHeartPos : strayDogPawPos)!.y)}px`,
            }}
          >
            <div className="px-1.5 py-0.5 rounded-full bg-[#fffdf7]/95 text-[#7c2d12] border border-[#b45309]/80 shadow-md text-xs leading-none">
              {strayDogHeartPos?.visible ? '💛' : '🐾'}
            </div>
          </div>
        )}
        {(strayCatCatPos?.visible || strayCatHeartPos?.visible) && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full z-10 animate-bounce"
            style={{
              left: `${(strayCatHeartPos?.visible ? strayCatHeartPos : strayCatCatPos)!.x}px`,
              top: `${Math.max(48, (strayCatHeartPos?.visible ? strayCatHeartPos : strayCatCatPos)!.y)}px`,
            }}
          >
            <div className="px-1.5 py-0.5 rounded-full bg-[#fffdf7]/95 text-[#7c2d12] border border-[#b45309]/80 shadow-md text-xs leading-none">
              {strayCatHeartPos?.visible ? '💛' : '🐱'}
            </div>
          </div>
        )}

        {/* 1. Non-Overlapping Customer Order Bubbles with 1-Tap Serve & Favorite Star */}
        {customers.map((c) => {
          if (c.phase !== 'ordering') return null;
          const pos = placedCustomerBubbles[`order_${c.instanceId}`];
          if (!pos) return null;

          const unservedCounts = new Map<DishId, number>();
          for (const o of c.orders) {
            if (!o.served) {
              unservedCounts.set(o.dishId, (unservedCounts.get(o.dishId) ?? 0) + 1);
            }
          }
          const orderEntries = Array.from(unservedCounts.entries());
          if (orderEntries.length === 0) return null;

          const archetype = getCustomerArchetype(c.archetypeId);
          const patienceRatio = Math.max(0, c.patienceLeft / c.maxPatience);
          const patienceBarColor =
            patienceRatio > 0.55
              ? 'bg-emerald-500'
              : patienceRatio > 0.25
                ? 'bg-amber-500'
                : 'bg-red-500';

          return (
            <div
              key={`order_${c.instanceId}`}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full"
              style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
            >
              <div className="min-w-[74px] max-w-[116px] rounded-lg bg-[#fffdf6]/95 text-[#2a1608] border border-[#b45309]/80 shadow-md overflow-hidden">
                <div className="flex flex-col gap-0.5 p-0.5">
                  {orderEntries.map(([dishId, count]) => {
                    const dish = DISHES.find((d) => d.id === dishId);
                    if (!dish) return null;
                    const isReady = readyTray.some((p) => p.dishId === dishId);
                    const isFav = archetype.favorites.includes(dishId);
                    return (
                      <button
                        key={dishId}
                        type="button"
                        onClick={() => {
                          if (isReady) {
                            onActionRef.current({ type: 'customer', customerId: c.instanceId });
                          } else {
                            showDishPreview(dishId);
                            onStartDishOnStation(dishId);
                          }
                        }}
                        aria-label={`Order: ${dish.romanName}`}
                        className={`w-full flex items-center justify-between gap-1 px-1 py-0.5 rounded text-left cursor-pointer transition-colors ${
                          isReady
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-1 ring-emerald-200 animate-pulse'
                            : 'hover:bg-amber-100/80 text-[#2a1608]'
                        }`}
                      >
                        <span className="flex items-center gap-1 min-w-0">
                          <DishIllustration dishId={dishId} className="w-3.5 h-3.5 shrink-0" />
                          <span className="text-[9px] sm:text-[10px] font-bold leading-tight truncate">
                            {count > 1 ? `${count}× ` : ''}
                            {dish.romanName}
                          </span>
                        </span>
                        {isReady ? (
                          <span className="text-[8px] font-extrabold uppercase shrink-0">✓</span>
                        ) : isFav ? (
                          <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-400 shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                <div className="h-[3px] w-full bg-stone-300/90">
                  <div
                    className={`h-full transition-all duration-150 ${patienceBarColor}`}
                    style={{ width: `${Math.round(patienceRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}

        {/* 1b. Non-Overlapping Cash Collect Pill on Counter when Customer is Paying */}
        {customers.map((c) => {
          if (c.phase !== 'paying') return null;
          const pos = placedCustomerBubbles[`cash_${c.instanceId}`];
          if (!pos) return null;

          const patienceRatio = Math.max(0, c.patienceLeft / c.maxPatience);
          const patienceBarColor =
            patienceRatio > 0.55
              ? 'bg-emerald-500'
              : patienceRatio > 0.25
                ? 'bg-amber-500'
                : 'bg-red-500';

          return (
            <div
              key={c.instanceId}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full"
              style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
            >
              <div className="min-w-[68px] rounded-lg bg-[#fdf6e7] text-[#1c1512] border border-[#a16207] shadow-lg overflow-hidden">
                <button
                  onClick={() =>
                    onActionRef.current({ type: 'customer', customerId: c.instanceId })
                  }
                  aria-label="Collect cash"
                  className="w-full px-2 py-1 flex items-center justify-center gap-1 bg-emerald-50 hover:bg-emerald-100 cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="text-xs font-extrabold font-mono-tabular text-emerald-900">
                    {c.paidTotal}
                  </span>
                </button>
                <div className="h-1 w-full bg-stone-300">
                  <div
                    className={`h-full ${patienceBarColor}`}
                    style={{ width: `${Math.round(patienceRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}

        {/* 2. Stove Heat Thermometer Gauge + Interactive Cooking Controls (Progress / Stir / Serve / Clear) */}
        {stovePos && stovePos.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-1"
            style={{ left: `${Math.max(24, stovePos.x - 58)}px`, top: `${stovePos.y + 38}px` }}
          >
            <div className="w-2.5 sm:w-3 h-14 sm:h-20 rounded-full bg-[#241812] border border-amber-700/70 p-0.5 flex flex-col justify-end overflow-hidden">
              <div
                className="w-full rounded-full transition-all duration-100"
                style={{
                  height: `${Math.round(
                    (stations[0]?.cooking
                      ? stations[0].cookProgress
                      : flameOn
                        ? 0.35
                        : 0.08) * 100
                  )}%`,
                  background: 'linear-gradient(to top, #16a34a, #f59e0b, #dc2626)',
                }}
              />
            </div>

            {stations[0]?.targetDishId && (
              <div className="pointer-events-auto flex items-center gap-1">
                <button
                  onClick={() => {
                    if (stations[0].cooking) {
                      engineRef.current?.triggerStirBurst(0);
                      onActionRef.current({ type: 'stir_station', index: 0 });
                    } else {
                      onActionRef.current({ type: 'station', index: 0 });
                    }
                  }}
                  aria-label="Primary stove dish"
                  className={`px-2 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shadow cursor-pointer ${
                    stations[0].ready
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-200 ring-2 ring-emerald-300'
                      : stations[0].cooking
                        ? 'bg-orange-600/95 hover:bg-orange-500 text-white border-amber-200'
                        : 'bg-[#1d130e]/95 border-amber-700/70 text-amber-200'
                  }`}
                >
                  <DishIllustration dishId={stations[0].targetDishId} className="w-4 h-4 shrink-0" />
                  <span className="font-mono-tabular">
                    {stations[0].ready
                      ? '✓'
                      : stations[0].cooking
                        ? `${stations[0].stirred ? '⭐' : '🥄'}${Math.round(stations[0].cookProgress * 100)}%`
                        : `${stations[0].addedIngredients.length}/${
                            DISHES.find((d) => d.id === stations[0].targetDishId)?.recipe.length
                          }`}
                  </span>
                </button>

                {!stations[0].cooking && !stations[0].ready && (
                  <button
                    onClick={() => onActionRef.current({ type: 'clear_station', index: 0 })}
                    aria-label="Clear stove"
                    className="p-1 rounded-full bg-[#2a1a10]/95 hover:bg-red-900 border border-amber-800/70 text-red-300 shadow cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. Icon-only Flame Toggle Button */}
        {flamePos && flamePos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'toggle_flame' })}
            aria-label="Toggle flame"
            className={`pointer-events-auto absolute -translate-x-1/2 w-8 h-8 flex items-center justify-center rounded-full border shadow cursor-pointer ${
              flameOn
                ? 'bg-orange-600 text-white border-amber-300'
                : 'bg-[#2a1a10]/95 text-amber-300/75 border-amber-800/70'
            }`}
            style={{ left: `${flamePos.x}px`, top: `${flamePos.y + 4}px` }}
          >
            <Flame className="w-4 h-4" />
          </button>
        )}

        {/* 3b. Icon-only Pan Button when resting beside Gas Stove */}
        {!panOnStove && bhadhaPos && bhadhaPos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'place_pan' })}
            aria-label="Place pan"
            className="pointer-events-auto absolute -translate-x-1/2 w-8 h-8 flex items-center justify-center rounded-full bg-amber-400 hover:bg-amber-300 text-sm border-2 border-white shadow-lg cursor-pointer animate-bounce"
            style={{ left: `${bhadhaPos.x}px`, top: `${bhadhaPos.y}px` }}
          >
            🍳
          </button>
        )}

        {/* 3c. Station 1 (Tapari Prep Board / 3rd Stove) Visual Status + Stir/Clear */}
        {boardPos && boardPos.visible && stations[1]?.targetDishId && (
          <div
            className="pointer-events-auto absolute -translate-x-1/2 flex items-center gap-1"
            style={{ left: `${boardPos.x}px`, top: `${boardPos.y + 14}px` }}
          >
            <button
              onClick={() => {
                if (stations[1].cooking) {
                  engineRef.current?.triggerStirBurst(1);
                  onActionRef.current({ type: 'stir_station', index: 1 });
                } else {
                  onActionRef.current({ type: 'station', index: 1 });
                }
              }}
              aria-label="Station 2"
              className={`px-2 py-0.5 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shadow cursor-pointer ${
                stations[1].ready
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-200 ring-2 ring-emerald-300'
                  : stations[1].cooking
                    ? 'bg-orange-600/95 hover:bg-orange-500 text-white border-amber-200'
                    : 'bg-[#1d130e]/95 border-amber-700/70 text-amber-200'
              }`}
            >
              <DishIllustration dishId={stations[1].targetDishId} className="w-4 h-4 shrink-0" />
              <span className="font-mono-tabular">
                {stations[1].ready
                  ? '✓'
                  : stations[1].cooking
                    ? `${stations[1].stirred ? '⭐' : '🥄'}${Math.round(stations[1].cookProgress * 100)}%`
                    : `${stations[1].addedIngredients.length}/${
                        DISHES.find((d) => d.id === stations[1].targetDishId)?.recipe.length
                      }`}
              </span>
            </button>

            {!stations[1].cooking && !stations[1].ready && (
              <button
                onClick={() => onActionRef.current({ type: 'clear_station', index: 1 })}
                aria-label="Clear board"
                className="p-1 rounded-full bg-[#2a1a10]/95 hover:bg-red-900 border border-amber-800/70 text-red-300 shadow cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* 3d. Station 2 (4th Stove) Visual Status + Stir/Clear */}
        {station2Pos && station2Pos.visible && stations[2]?.targetDishId && (
          <div
            className="pointer-events-auto absolute -translate-x-1/2 flex items-center gap-1"
            style={{ left: `${station2Pos.x}px`, top: `${station2Pos.y + 12}px` }}
          >
            <button
              onClick={() => {
                if (stations[2].cooking) {
                  engineRef.current?.triggerStirBurst(2);
                  onActionRef.current({ type: 'stir_station', index: 2 });
                } else {
                  onActionRef.current({ type: 'station', index: 2 });
                }
              }}
              aria-label="Station 3"
              className={`px-2 py-0.5 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shadow cursor-pointer ${
                stations[2].ready
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-200 ring-2 ring-emerald-300'
                  : stations[2].cooking
                    ? 'bg-orange-600/95 hover:bg-orange-500 text-white border-amber-200'
                    : 'bg-[#1d130e]/95 border-amber-700/70 text-amber-200'
              }`}
            >
              <DishIllustration dishId={stations[2].targetDishId} className="w-4 h-4 shrink-0" />
              <span className="font-mono-tabular">
                {stations[2].ready
                  ? '✓'
                  : stations[2].cooking
                    ? `${stations[2].stirred ? '⭐' : '🥄'}${Math.round(stations[2].cookProgress * 100)}%`
                    : `${stations[2].addedIngredients.length}/${
                        DISHES.find((d) => d.id === stations[2].targetDishId)?.recipe.length
                      }`}
              </span>
            </button>

            {!stations[2].cooking && !stations[2].ready && (
              <button
                onClick={() => onActionRef.current({ type: 'clear_station', index: 2 })}
                aria-label="Clear stove 3"
                className="p-1 rounded-full bg-[#2a1a10]/95 hover:bg-red-900 border border-amber-800/70 text-red-300 shadow cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* 4. Non-Overlapping Counter Ingredient Labels (Row 1 above bowls, Row 2 below bowls) */}
        {visibleIngredients.map((ing) => {
          const placed = placedIngredientLabels[ing.id];
          if (!placed) return null;
          const isNeeded = highlightedIngredients.has(ing.id);
          const isImmediateNext = nextRecipeIngredientId === ing.id;
          return (
            <button
              key={ing.id}
              type="button"
              title={`${ing.name} · ${ing.nepaliName} (${ing.hotkey})`}
              aria-label={`Add ${ing.name}`}
              onClick={() => onActionRef.current({ type: 'ingredient', id: ing.id })}
              className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md border text-[9px] sm:text-[10px] font-bold leading-none whitespace-nowrap shadow cursor-pointer transition-transform active:scale-95 ${
                isImmediateNext
                  ? 'bg-amber-400 hover:bg-amber-300 text-[#2b1406] border-white ring-2 ring-yellow-300 z-20 animate-pulse'
                  : isNeeded
                    ? 'bg-amber-300/95 hover:bg-amber-200 text-[#2b1406] border-amber-100 ring-1 ring-amber-300 z-10'
                    : 'bg-[#1c120d]/90 hover:bg-[#2c1d15] text-amber-100/90 border-amber-800/65'
              }`}
              style={{ left: `${placed.x}px`, top: `${placed.y}px` }}
            >
              {placed.label}
            </button>
          );
        })}

        {/* 5. Ready Plate / Tray Quick-Serve Buttons cleanly positioned ABOVE the tray */}
        {trayPos && trayPos.visible && readyTray.length > 0 && (
          <div
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full flex flex-wrap justify-center items-center gap-1.5 max-w-[260px]"
            style={{ left: `${trayPos.x}px`, top: `${Math.max(88, trayPos.y - 6)}px` }}
          >
            {readyTray.map((plate) => {
              const waitingCust = customers.find(
                (c) =>
                  c.phase === 'ordering' &&
                  c.orders.some((o) => !o.served && o.dishId === plate.dishId)
              );
              return (
                <div key={plate.id} className="flex items-center gap-0.5">
                  <button
                    aria-label="Serve dish"
                    onClick={() => onActionRef.current({ type: 'ready_plate', plateId: plate.id })}
                    className={`min-h-[30px] px-2 py-1 rounded-full text-white text-[11px] font-bold border shadow cursor-pointer flex items-center gap-1 ${
                      waitingCust
                        ? 'bg-emerald-600 hover:bg-emerald-500 border-white ring-2 ring-emerald-300'
                        : 'bg-emerald-800 hover:bg-emerald-700 border-emerald-300'
                    }`}
                  >
                    <DishIllustration dishId={plate.dishId} className="w-4 h-4 shrink-0" />
                    {plate.perfectChef && <span className="text-[10px] leading-none">⭐</span>}
                    {waitingCust && <Utensils className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                  {!waitingCust && (
                    <button
                      aria-label="Discard unused plate"
                      title="Discard plate"
                      onClick={() => onActionRef.current({ type: 'clear_plate', plateId: plate.id })}
                      className="w-5 h-5 rounded-full bg-red-900/90 hover:bg-red-700 text-red-100 border border-red-300/70 flex items-center justify-center shadow cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 6. Icon-only Radio & Samachar buttons */}
        {radioPos && radioPos.visible && (
          <div
            className="pointer-events-auto absolute -translate-x-1/2 flex items-center gap-1"
            style={{ left: `${radioPos.x}px`, top: `${radioPos.y}px` }}
          >
            <button
              onClick={() => onActionRef.current({ type: 'radio' })}
              aria-label={radioOn ? 'Turn radio off' : 'Turn radio on'}
              className={`w-7 h-7 flex items-center justify-center rounded-full text-xs border shadow cursor-pointer ${
                radioOn
                  ? 'bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-300'
                  : 'bg-[#2a1a10]/95 hover:bg-[#3c2618] text-amber-200 border-amber-800/70'
              }`}
            >
              📻
            </button>
            {radioOn && (
              <button
                onClick={() => onActionRef.current({ type: 'radio_news' })}
                disabled={radioNewsBusy}
                aria-label="Play Radio"
                className="w-7 h-7 flex items-center justify-center rounded-full bg-amber-500 hover:bg-amber-400 text-[#140e0b] text-xs font-bold border border-amber-200 shadow cursor-pointer disabled:opacity-60"
              >
                {radioNewsBusy ? '⏳' : '📰'}
              </button>
            )}
          </div>
        )}

        {/* 7. Dynamic Bouncing Golden Guide Arrow */}
        {showGuideArrow && arrowTarget && arrowTarget.pt.visible && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full flex flex-col items-center z-20 animate-bounce"
            style={{
              left: `${arrowTarget.pt.x}px`,
              top: `${Math.max(82, arrowTarget.pt.y + arrowTarget.yOffset)}px`,
            }}
          >
            <svg
              width="28"
              height="26"
              viewBox="0 0 28 26"
              className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
              aria-hidden="true"
            >
              <path
                d="M10 2 H18 V14 H25 L14 24 L3 14 H10 Z"
                fill="#facc15"
                stroke="#78350f"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        )}
      </div>
      )}

      {/* COORDINATED BOTTOM DOCK (Shop Mode): Menu (Left) + Clear Named Recipe Board (Center) + Camera & Street Toggle (Right) */}
      {streetHud.mode === 'shop' && (
      <div className="pointer-events-none fixed bottom-1.5 inset-x-1.5 sm:bottom-2 sm:inset-x-2 z-20 flex items-end justify-between gap-2">
        {/* LEFT: QUICK DISH STARTER MENU */}
        <div className="flex flex-col items-start gap-1 shrink-0">
          {mobileCookOpen && (
            <div className="pointer-events-auto lg:hidden flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#fbf6ee]/95 border-2 border-[#d5ba91] shadow-xl max-w-[calc(100vw-1rem)] max-h-[42dvh] overflow-y-auto overscroll-contain">
              {DISHES.filter((d) => unlockedDishes.includes(d.id)).map((dish) => {
                const isCurrent = activeStation?.targetDishId === dish.id;
                return (
                  <button
                    key={dish.id}
                    onClick={() => {
                      showDishPreview(dish.id);
                      onStartDishOnStation(dish.id);
                      setMobileCookOpen(false);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 border ${
                      isCurrent
                        ? 'bg-amber-500 text-[#1c1008] border-amber-600/40 ring-2 ring-amber-300'
                        : 'bg-[#fffdf8] hover:bg-[#f6ead4] text-[#3b200f] border-[#dfc8a2]'
                    }`}
                  >
                    <DishIllustration dishId={dish.id} className="w-5 h-5 shrink-0" />
                    <span className="whitespace-nowrap">{dish.romanName}</span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            onClick={() => setMobileCookOpen((o) => !o)}
            className="pointer-events-auto lg:hidden flex items-center min-h-[30px] px-3 py-1 rounded-lg bg-[#fbf6ee]/95 hover:bg-[#f3e7d1] border border-[#d5ba91] text-[11px] font-extrabold text-[#3b200f] shadow-lg cursor-pointer whitespace-nowrap"
          >
            <span>मेनु · Menu</span>
          </button>

          <div className="pointer-events-auto hidden lg:flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-lg bg-[#fbf6ee]/95 border border-[#d5ba91] shadow-lg max-w-[330px] xl:max-w-[420px] max-h-24 overflow-y-auto overscroll-contain">
            {DISHES.filter((d) => unlockedDishes.includes(d.id)).map((dish) => {
              const isCurrent = activeStation?.targetDishId === dish.id;
              return (
                <button
                  key={dish.id}
                  onMouseEnter={() => showDishPreview(dish.id, true)}
                  onMouseLeave={() =>
                    setPreviewDish((curr) => (curr?.fromHover ? null : curr))
                  }
                  onClick={() => {
                    showDishPreview(dish.id);
                    onStartDishOnStation(dish.id);
                  }}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors shrink-0 border ${
                    isCurrent
                      ? 'bg-amber-500 text-[#1c1008] border-amber-600/40 ring-2 ring-amber-300'
                      : 'bg-[#fffdf8] hover:bg-[#f6ead4] text-[#3b200f] border-[#dfc8a2]'
                  }`}
                >
                  <DishIllustration dishId={dish.id} className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">{dish.romanName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* CENTER: ERGONOMIC NAMED RECIPE GUIDE & ACTIVE COOKING BAR */}
        <div className="flex-1 flex justify-center min-w-0">
          {recipeGuideDish && !activePayingCustomer && (
            <div
              className={`pointer-events-auto flex flex-col gap-1 px-2.5 py-1.5 rounded-xl bg-[#1c120d]/95 border shadow-xl max-w-full overflow-x-auto ${
                feverActive ? 'border-yellow-300 ring-2 ring-amber-400/60' : 'border-amber-600/75'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-bold text-amber-200 whitespace-nowrap border-b border-amber-800/60 pb-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <DishIllustration dishId={recipeGuideDish.id} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span className="text-[#fff8ed] truncate">{recipeGuideDish.romanName}</span>
                  <span className="hidden sm:inline text-amber-300/80 font-normal">·</span>
                  <span className="hidden sm:inline text-amber-300/90 font-semibold truncate">
                    {recipeGuideDish.nepaliName}
                  </span>
                </div>
                <span className="text-[9px] sm:text-[10px] font-semibold text-amber-300/90 shrink-0 flex items-center gap-1.5">
                  {feverActive && (
                    <span className="px-1.5 py-0.5 rounded bg-orange-600 text-white text-[9px] font-extrabold">
                      🔥 Fever
                    </span>
                  )}
                  <span>{recipeGuideDish.needsHeat ? '🔥 Stove' : '🍽️ No Heat'}</span>
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5">
                {recipeGuideDish.recipe.map((ingId, idx) => {
                  const ing = INGREDIENTS.find((item) => item.id === ingId);
                  if (!ing) return null;
                  const added = recipeAddedList.includes(ingId);
                  const isNextStep = nextRecipeIngredientId === ingId;
                  return (
                    <div key={`${recipeGuideDish.id}-${ingId}-${idx}`} className="flex items-center gap-1 shrink-0">
                      {idx > 0 && (
                        <span className="text-amber-400/80 text-[10px] font-extrabold">→</span>
                      )}
                      <button
                        type="button"
                        title={`${ing.name} (${ing.nepaliName})`}
                        aria-label={`Add ${ing.name}`}
                        onClick={() => onActionRef.current({ type: 'ingredient', id: ingId })}
                        className={`relative flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md border transition-transform active:scale-95 cursor-pointer shrink-0 ${
                          added
                            ? 'bg-emerald-900/80 border-emerald-400 text-emerald-100'
                            : isNextStep
                              ? 'bg-amber-500 hover:bg-amber-400 border-white text-[#1c1008] ring-2 ring-yellow-300'
                              : 'bg-[#2c1d15] hover:bg-[#3f2a1e] border-amber-500/70 text-[#fff8ed]'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full text-[9px] font-extrabold flex items-center justify-center shrink-0 ${
                            added
                              ? 'bg-emerald-500 text-white'
                              : isNextStep
                                ? 'bg-[#1c1008] text-amber-300'
                                : 'bg-amber-800/80 text-amber-200'
                          }`}
                        >
                          {added ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : idx + 1}
                        </span>
                        <IngredientIllustration
                          ingredientId={ingId}
                          className="w-4 h-4 sm:w-5 sm:h-5 shrink-0"
                        />
                        <span className="text-[9px] sm:text-[10px] font-bold leading-none whitespace-nowrap">
                          {SHORT_ING_NAME[ingId] ?? ing.name}
                        </span>
                      </button>
                    </div>
                  );
                })}

                {activeCookingOrReadyStation?.cooking &&
                  activeCookingOrReadyStation.targetDishId === recipeGuideDish.id && (
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.triggerStirBurst(activeCookingOrReadyStation.slotIndex);
                        onActionRef.current({
                          type: 'stir_station',
                          index: activeCookingOrReadyStation.slotIndex,
                        });
                      }}
                      className="ml-1 px-2.5 py-1 rounded-md bg-orange-600 hover:bg-orange-500 text-white border border-amber-200 text-[10px] font-extrabold whitespace-nowrap cursor-pointer shadow animate-pulse"
                    >
                      🥄 Stir {Math.round(activeCookingOrReadyStation.cookProgress * 100)}%
                    </button>
                  )}

                {recipeGuideDish.needsHeat && !activeCookingOrReadyStation?.cooking && (
                  <button
                    type="button"
                    title={flameOn ? 'Flame On' : 'Turn Flame On'}
                    aria-label="Toggle stove flame"
                    onClick={() => onActionRef.current({ type: 'toggle_flame' })}
                    className={`flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md border text-[9px] sm:text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                      flameOn
                        ? 'bg-emerald-900/80 border-emerald-400 text-emerald-100'
                        : 'bg-orange-950/95 hover:bg-orange-900 border-orange-400 text-orange-200 animate-pulse'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>{flameOn ? 'On ✓' : 'Light'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: STEP OUT (GTA STREET) + 360° CAMERA ZOOM & RESET VIEW CONTROLS */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              toggleStreetMode();
            }}
            title="Step outside shop — Street Roam"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#0891b2] via-[#0e7490] to-[#db2777] hover:brightness-110 text-white border border-cyan-200/80 text-[11px] font-extrabold shadow-lg cursor-pointer whitespace-nowrap"
          >
            <span>🕶️</span>
            <span className="hidden sm:inline">Street Roam</span>
            <span className="sm:hidden">Street</span>
          </button>

          <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#1c120d]/92 border border-amber-800/60 shadow-lg">
            <button
              onClick={() => engineRef.current?.zoomCamera(0.8)}
              aria-label="Zoom in"
              className="p-1.5 rounded bg-[#2c1d15] hover:bg-[#3d291d] text-amber-200 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={() => engineRef.current?.zoomCamera(1.25)}
              aria-label="Zoom out"
              className="p-1.5 rounded bg-[#2c1d15] hover:bg-[#3d291d] text-amber-200 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={() => engineRef.current?.resetCamera()}
              aria-label="Reset camera"
              className="p-1.5 rounded bg-[#2c1d15] hover:bg-[#3d291d] text-amber-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </div>
      )}

      {/* GTA VICE CITY STREET ROAM HUD (Active when Hero steps out of the shop) */}
      {streetHud.mode === 'street' && (
        <>
          {/* Crimson Blood Damage Screen Vignette Flash & Low-HP Warning */}
          {(bloodFlash || streetHud.hp <= 30 || streetHud.isGameOver) && (
            <div
              className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-200"
              style={{
                background: streetHud.isGameOver
                  ? 'radial-gradient(circle at center, rgba(127,29,29,0.22) 28%, rgba(153,27,27,0.72) 100%)'
                  : bloodFlash
                    ? 'radial-gradient(circle at center, rgba(185,28,28,0) 42%, rgba(220,38,38,0.68) 100%)'
                    : 'radial-gradient(circle at center, rgba(185,28,28,0) 58%, rgba(153,27,27,0.34) 100%)',
              }}
            />
          )}

          {!streetHud.isGameOver ? (
            <>
              <StreetAreaMap
                hud={streetHud}
                open={streetMapOpen}
                onToggleOpen={() => setStreetMapOpen((prev) => !prev)}
              />

              {/* Top-Right Vice City HP & Wanted Stars Cluster */}
              <div className="pointer-events-none fixed top-12 sm:top-14 right-2 sm:right-3 z-20 flex flex-col items-end gap-1.5">
                <div className="px-3 py-1.5 rounded-xl bg-[#090d16]/88 border border-cyan-400/70 shadow-[0_0_18px_rgba(34,211,238,0.28)] flex flex-col items-end gap-1">
                  <div className="flex items-center gap-2 text-xs font-extrabold font-mono-tabular">
                    <span className="text-pink-400">❤️ HP</span>
                    <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden border border-pink-400/50">
                      <div
                        className="h-full bg-gradient-to-r from-pink-500 to-rose-400 transition-all duration-150"
                        style={{ width: `${Math.round((streetHud.hp / streetHud.maxHp) * 100)}%` }}
                      />
                    </div>
                    <span className="text-white">{streetHud.hp}</span>
                  </div>

                  <div className="flex items-center gap-1 text-sm leading-none">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span
                        key={i}
                        className={
                          i < streetHud.wantedStars
                            ? 'text-cyan-300 drop-shadow-[0_0_6px_rgba(34,211,238,0.9)]'
                            : 'text-slate-600'
                        }
                      >
                        ★
                      </span>
                    ))}
                    {streetHud.isDriving && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-300/60 text-cyan-200 text-[10px] font-mono-tabular font-bold">
                        {streetHud.speedKmh} km/h
                        {streetHud.drivingVehicle === 'plane' ||
                        streetHud.drivingVehicle === 'helicopter'
                          ? ` · Alt ${streetHud.altitudeM}m`
                          : ''}
                      </span>
                    )}
                  </div>
                </div>

                {streetHud.isDriving &&
                  streetHud.drivingVehicleStage &&
                  streetHud.drivingVehicleStage !== 'healthy' && (
                    <div
                      className={`px-3 py-1 rounded-xl border shadow-lg flex items-center gap-2 text-[11px] font-extrabold font-mono-tabular ${
                        streetHud.drivingVehicleStage === 'burning'
                          ? 'bg-red-950/92 border-orange-400 text-orange-200 animate-pulse'
                          : 'bg-[#090d16]/90 border-amber-400/75 text-amber-200'
                      }`}
                    >
                      <span>
                        {streetHud.drivingVehicleStage === 'burning'
                          ? '🔥 आगो! निस्कनुहोस्!'
                          : '💨 धुवाँ'}
                      </span>
                      <div className="w-16 h-2 rounded-full bg-slate-800 overflow-hidden border border-white/20">
                        <div
                          className={`h-full transition-all duration-150 ${
                            streetHud.drivingVehicleStage === 'burning'
                              ? 'bg-gradient-to-r from-red-500 to-amber-400'
                              : 'bg-gradient-to-r from-amber-500 to-yellow-300'
                          }`}
                          style={{
                            width: `${Math.max(
                              0,
                              Math.min(
                                100,
                                Math.round(
                                  (streetHud.drivingVehicleHp /
                                    Math.max(1, streetHud.drivingVehicleMaxHp)) *
                                    100
                                )
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                {streetHud.comboHits >= 2 && (
                  <div className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-pink-600 to-amber-500 text-white text-xs font-extrabold border border-yellow-200 shadow-lg">
                    🔥 {streetHud.comboHits}× Brawl Combo
                  </div>
                )}
              </div>

              {/* Center Action Event Banner */}
              {streetHud.eventText && (
                <div
                  key={streetHud.eventId}
                  className="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full bg-[#0b1322]/92 border border-cyan-300 text-cyan-100 text-xs font-extrabold shadow-[0_0_16px_rgba(34,211,238,0.35)] whitespace-nowrap"
                >
                  {streetHud.eventText}
                </div>
              )}

              {/* Customizable Mobile / Touch On-Screen Street Controls */}
              {showTouchHud && (
                <>
                  {/* 1. Analog Joystick OR Driving Steer + Gas Pad at 'joystick' slot */}
                  <div
                    className="pointer-events-auto fixed z-20 flex items-center justify-center touch-none select-none"
                    style={getTouchSlotStyle('joystick', touchControls.joystickSize)}
                  >
                    {streetHud.isDriving && touchControls.drivingMode === 'buttons' ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Steer left"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture(e.pointerId);
                            steerLeftRef.current = e.pointerId;
                            setSteerLeftUi(true);
                            pushCombinedStreetInput();
                          }}
                          onPointerUp={(e) => {
                            if (steerLeftRef.current !== e.pointerId) return;
                            steerLeftRef.current = null;
                            setSteerLeftUi(false);
                            pushCombinedStreetInput();
                          }}
                          onPointerCancel={(e) => {
                            if (steerLeftRef.current !== e.pointerId) return;
                            steerLeftRef.current = null;
                            setSteerLeftUi(false);
                            pushCombinedStreetInput();
                          }}
                          onLostPointerCapture={() => {
                            steerLeftRef.current = null;
                            setSteerLeftUi(false);
                            pushCombinedStreetInput();
                          }}
                          className={`min-w-[52px] min-h-[52px] rounded-2xl border-2 flex items-center justify-center shadow-xl touch-none select-none cursor-pointer transition-transform ${
                            steerLeftUi
                              ? 'bg-cyan-500 border-white text-[#08121f] scale-95'
                              : 'bg-[#090d16]/85 border-cyan-400/80 text-cyan-100'
                          }`}
                        >
                          <ChevronLeft className="w-7 h-7" />
                        </button>

                        <button
                          type="button"
                          aria-label="Accelerate"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture(e.pointerId);
                            gasRef.current = e.pointerId;
                            setGasHeldUi(true);
                            pushCombinedStreetInput();
                          }}
                          onPointerUp={(e) => {
                            if (gasRef.current !== e.pointerId) return;
                            gasRef.current = null;
                            setGasHeldUi(false);
                            pushCombinedStreetInput();
                          }}
                          onPointerCancel={(e) => {
                            if (gasRef.current !== e.pointerId) return;
                            gasRef.current = null;
                            setGasHeldUi(false);
                            pushCombinedStreetInput();
                          }}
                          onLostPointerCapture={() => {
                            gasRef.current = null;
                            setGasHeldUi(false);
                            pushCombinedStreetInput();
                          }}
                          className={`min-w-[52px] min-h-[52px] px-2 rounded-2xl border-2 flex flex-col items-center justify-center text-[11px] font-extrabold shadow-xl touch-none select-none cursor-pointer transition-transform ${
                            gasHeldUi
                              ? 'bg-emerald-500 border-white text-[#041d12] scale-95'
                              : 'bg-[#0b251c]/88 border-emerald-400/80 text-emerald-100'
                          }`}
                        >
                          <span className="text-base leading-none">⛽</span>
                          <span className="leading-none mt-0.5">Go</span>
                        </button>

                        <button
                          type="button"
                          aria-label="Steer right"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture(e.pointerId);
                            steerRightRef.current = e.pointerId;
                            setSteerRightUi(true);
                            pushCombinedStreetInput();
                          }}
                          onPointerUp={(e) => {
                            if (steerRightRef.current !== e.pointerId) return;
                            steerRightRef.current = null;
                            setSteerRightUi(false);
                            pushCombinedStreetInput();
                          }}
                          onPointerCancel={(e) => {
                            if (steerRightRef.current !== e.pointerId) return;
                            steerRightRef.current = null;
                            setSteerRightUi(false);
                            pushCombinedStreetInput();
                          }}
                          onLostPointerCapture={() => {
                            steerRightRef.current = null;
                            setSteerRightUi(false);
                            pushCombinedStreetInput();
                          }}
                          className={`min-w-[52px] min-h-[52px] rounded-2xl border-2 flex items-center justify-center shadow-xl touch-none select-none cursor-pointer transition-transform ${
                            steerRightUi
                              ? 'bg-cyan-500 border-white text-[#08121f] scale-95'
                              : 'bg-[#090d16]/85 border-cyan-400/80 text-cyan-100'
                          }`}
                        >
                          <ChevronRight className="w-7 h-7" />
                        </button>
                      </div>
                    ) : (
                      <div
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          joyActiveRef.current = e.pointerId;
                          const rect = e.currentTarget.getBoundingClientRect();
                          joyCenterRef.current = {
                            x: rect.left + rect.width / 2,
                            y: rect.top + rect.height / 2,
                          };
                        }}
                        onPointerMove={(e) => {
                          if (joyActiveRef.current !== e.pointerId) return;
                          const dx = e.clientX - joyCenterRef.current.x;
                          const dy = e.clientY - joyCenterRef.current.y;
                          const maxR = 28 * touchControls.joystickSize;
                          const dist = Math.hypot(dx, dy);
                          const clamped = Math.min(maxR, dist);
                          const nx = dist > 1 ? (dx / dist) * (clamped / maxR) : 0;
                          const ny = dist > 1 ? -(dy / dist) * (clamped / maxR) : 0;
                          joyVecRef.current = { x: nx, y: ny };
                          setJoyKnob({ x: nx * 28, y: -ny * 28 });
                          pushCombinedStreetInput();
                        }}
                        onPointerUp={(e) => {
                          if (joyActiveRef.current !== e.pointerId) return;
                          joyActiveRef.current = null;
                          joyVecRef.current = { x: 0, y: 0 };
                          setJoyKnob({ x: 0, y: 0 });
                          pushCombinedStreetInput();
                        }}
                        onPointerCancel={() => {
                          joyActiveRef.current = null;
                          joyVecRef.current = { x: 0, y: 0 };
                          setJoyKnob({ x: 0, y: 0 });
                          pushCombinedStreetInput();
                        }}
                        className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#090d16]/72 border-2 border-cyan-400/75 shadow-[0_0_16px_rgba(34,211,238,0.25)] touch-none select-none flex items-center justify-center"
                      >
                        <div
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-cyan-400 to-pink-500 border-2 border-white shadow-lg pointer-events-none"
                          style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* 2. Primary Action: Fight (on foot) / Horn (driving) */}
                  <button
                    type="button"
                    onClick={() =>
                      streetHud.isDriving
                        ? engineRef.current?.triggerStreetHorn()
                        : engineRef.current?.triggerStreetPunch()
                    }
                    style={getTouchSlotStyle('primaryAction', touchControls.buttonSize)}
                    className={`pointer-events-auto fixed z-20 active:scale-95 border-2 font-extrabold shadow-xl cursor-pointer whitespace-nowrap touch-none select-none ${
                      streetHud.isDriving
                        ? 'min-h-[44px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e0b] border-amber-100 text-xs sm:text-sm'
                        : 'min-h-[44px] px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-110 text-white border-pink-200 text-xs sm:text-sm'
                    }`}
                  >
                    {streetHud.isDriving ? '📢 Horn' : '👊 Fight'}
                  </button>

                  {/* 3. Vehicle Action: Hijack / Board Plane / Exit Ride */}
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerStreetVehicleAction()}
                    onMouseDown={(e) => e.stopPropagation()}
                    style={getTouchSlotStyle('vehicleAction', touchControls.buttonSize)}
                    className={`pointer-events-auto fixed z-20 min-h-[44px] px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl active:scale-95 text-white border-2 text-xs sm:text-sm font-extrabold shadow-xl cursor-pointer whitespace-nowrap touch-none select-none ${
                      streetHud.isDriving
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 border-cyan-100'
                        : streetHud.nearbyVehicle
                          ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 border-cyan-100 animate-pulse'
                          : 'bg-[#0f172a]/92 hover:bg-slate-800 border-cyan-500/50 text-cyan-200'
                    }`}
                  >
                    {streetHud.isDriving
                      ? '🚪 Exit Ride'
                      : streetHud.nearbyVehicle === 'plane'
                        ? '✈️ Board Plane'
                        : streetHud.nearbyVehicle === 'helicopter'
                          ? '🚁 Board Heli'
                          : streetHud.nearbyVehicle
                            ? `🏍️ Hijack ${
                                streetHud.nearbyVehicle === 'car'
                                  ? 'Car'
                                  : streetHud.nearbyVehicle === 'sajha_bus'
                                    ? 'Bus'
                                    : streetHud.nearbyVehicle === 'safa_tempo'
                                      ? 'Tempo'
                                      : streetHud.nearbyVehicle === 'scooter'
                                        ? 'Scooter'
                                        : 'Bike'
                              }`
                            : '🚗 Hijack'}
                  </button>

                  {/* 4. Back to Pasal Action */}
                  {!streetHud.isDriving && (
                    <button
                      type="button"
                      onClick={toggleStreetMode}
                      style={getTouchSlotStyle('shopAction', touchControls.buttonSize)}
                      className={`pointer-events-auto fixed z-20 min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-extrabold border shadow-lg cursor-pointer whitespace-nowrap touch-none select-none ${
                        streetHud.canEnterShop
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-200 ring-2 ring-emerald-300 animate-bounce'
                          : 'bg-[#1c120d]/92 hover:bg-[#2c1d15] text-amber-200 border-amber-600/70'
                      }`}
                    >
                      🏪 Back to Pasal
                    </button>
                  )}

                  {/* 5. Brake / Reverse Pedal when driving (plus compact Pasal return pill above) */}
                  {streetHud.isDriving && (
                    <button
                      type="button"
                      aria-label="Brake and reverse"
                      style={getTouchSlotStyle('brakeAction', touchControls.buttonSize)}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        brakePointerRef.current = e.pointerId;
                        brakeHeldRef.current = true;
                        setBrakeHeldUi(true);
                        pushCombinedStreetInput();
                      }}
                      onPointerUp={(e) => {
                        if (brakePointerRef.current !== e.pointerId) return;
                        brakePointerRef.current = null;
                        brakeHeldRef.current = false;
                        setBrakeHeldUi(false);
                        pushCombinedStreetInput();
                      }}
                      onPointerCancel={(e) => {
                        if (brakePointerRef.current !== e.pointerId) return;
                        brakePointerRef.current = null;
                        brakeHeldRef.current = false;
                        setBrakeHeldUi(false);
                        pushCombinedStreetInput();
                      }}
                      onLostPointerCapture={() => {
                        brakePointerRef.current = null;
                        brakeHeldRef.current = false;
                        setBrakeHeldUi(false);
                        pushCombinedStreetInput();
                      }}
                      className={`pointer-events-auto fixed z-20 min-w-[80px] min-h-[54px] sm:min-w-[90px] sm:min-h-[60px] px-3.5 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 text-xs sm:text-sm font-extrabold shadow-xl touch-none select-none cursor-pointer transition-colors ${
                        brakeHeldUi
                          ? 'bg-red-600 border-red-100 text-white shadow-inner'
                          : 'bg-[#2b0f14]/94 hover:bg-[#3f161d] border-rose-400/85 text-rose-100'
                      }`}
                    >
                      <span className="text-base sm:text-lg leading-none">🛑</span>
                      <span className="whitespace-nowrap leading-none">Brake</span>
                    </button>
                  )}
                </>
              )}
            </>
          ) : (
            <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
              <div className="w-full max-w-md rounded-2xl border-2 border-red-500/85 bg-gradient-to-b from-[#2b090c] via-[#180709] to-[#110506] p-6 text-center shadow-[0_24px_60px_rgba(127,29,29,0.75)]">
                <div className="mx-auto mb-3 inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-950 border-2 border-red-500 text-3xl shadow-lg">
                  💀
                </div>
                <div className="text-xs font-extrabold tracking-[0.28em] uppercase text-red-400">
                  WASTED
                </div>
                <h2 className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-white">
                  GAME OVER
                </h2>
                <p className="mt-2 text-sm text-red-100/90 leading-relaxed">
                  तपाईँ सडकमै ढल्नुभयो! अब शुरूबाट फेरि खेल्नुहोस्।
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => onStreetRestartGame?.()}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 active:scale-95 text-white font-extrabold text-sm border border-red-200 shadow-lg cursor-pointer"
                  >
                    🔄 शुरूबाट खेल्नुहोस् · Restart from Beginning
                  </button>
                  <button
                    type="button"
                    onClick={() => onStreetExitToMenu?.()}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#2a1517] hover:bg-[#3b1e21] text-red-100 font-bold text-sm border border-red-800/70 cursor-pointer"
                  >
                    🏠 मुख्य मेनु · Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* VISUAL GALLA MODAL */}
      {activePayingCustomer && (
        <GallaModal
          customer={activePayingCustomer}
          priceMultiplier={priceMultiplier}
          tipMultiplier={tipMultiplier}
          drinkBonusRs={drinkBonusRs}
          gallaCounts={gallaCounts}
          changeGivenNotes={changeGivenNotes}
          onAddChangeNote={onAddChangeNote}
          onRemoveChangeNote={onRemoveChangeNote}
          onResetChangeNotes={onResetChangeNotes}
          onAutoFillChange={onAutoFillChange}
          onCompleteCashTransaction={onCompleteCashTransaction}
          onQuickCollect={onQuickCollectCash}
          onClose={onCloseGallaDrawer}
        />
      )}

      {/* PRE-GAMEPLAY 3D GRAPHICS & SHADER WARM-UP LOADING OVERLAY */}
      {!loadState.dismissed && (
        <div
          aria-busy={!loadState.ready}
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#140d09] px-6 text-[#fbf6ee] transition-opacity duration-250 ${
            loadState.ready ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-700/75 bg-gradient-to-b from-[#291910] via-[#1b110b] to-[#120b07] p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/70 bg-[#3a2214] shadow-inner">
              <svg width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                <path
                  d="M20 4L33 13H7L20 4Z"
                  fill="#f59e0b"
                  stroke="#fde68a"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M11 13H29V18H11V13Z"
                  fill="#b45309"
                  stroke="#fbbf24"
                  strokeWidth="1.2"
                />
                <path
                  d="M13 18V32M20 18V32M27 18V32"
                  stroke="#fde68a"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <rect x="8" y="32" width="24" height="4" rx="1.5" fill="#d97706" />
              </svg>
            </div>

            <div className="text-center">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-amber-400">
                Kathmandu Valley 3D
              </div>
              <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-tight text-[#fff8ed]">
                नेवारी खाजा घर लोड हुँदैछ...
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-amber-200/90">
                {loadState.label}
              </p>
            </div>

            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold font-mono-tabular">
                <span className="text-amber-300/85">3D Graphics &amp; Shaders</span>
                <span className="text-amber-300">{Math.round(loadState.progress)}%</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full border border-amber-800/80 bg-[#0d0704] p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-emerald-400 transition-all duration-200"
                  style={{ width: `${Math.max(4, Math.min(100, loadState.progress))}%` }}
                />
              </div>
            </div>

            <div className="mt-4 text-center text-[11px] text-amber-200/65">
              हिमाल, सडक, जंगल र गाडीहरू स्मूथ चल्न ग्राफिक्स तयार हुँदैछ
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
