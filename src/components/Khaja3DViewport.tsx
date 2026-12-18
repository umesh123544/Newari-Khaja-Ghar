import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Coins,
  Gamepad2,
  Globe,
  MessageSquare,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { WeatherType } from '../game/data';
import {
  getDefaultTouchPositions,
  type GraphicsSettings,
  type TouchControlSettings,
  type TouchControlSlotId,
} from '../game/settings';
import {
  GTA_CHEAT_CODES,
  NewariKhaja3DEngine,
  type ClickAction,
  type HeroWeaponId,
  type StreetHudSnapshot,
  type WeaponShopItemId,
} from '../three/NewariKhaja3DEngine';
import { WEAPON_SHOP_CATALOG } from '../three/weaponShopBuilding';
import { getHomeRoomLabel } from '../three/heroHomeHouse';
import { nepaliAudio, type NepaliSubtitleEvent } from '../audio/nepaliAudio';
import { StreetAreaMap } from './StreetAreaMap';
import {
  QUICK_NEPALI_EMOTES,
  type LocalPlayerBroadcastState,
  type MultiplayerChatEntry,
  type MultiplayerWeaponId,
  type RemotePlayerSnapshot,
} from '../multiplayer/types';
import type { MultiplayerStatus } from '../multiplayer/useMultiplayer';

export interface ActionToast3D {
  id: number;
  text: string;
  tone: 'gold' | 'green' | 'amber';
}

export interface MultiplayerEngineBridge {
  setRemotePlayers: (players: RemotePlayerSnapshot[]) => void;
  applyRemoteDamage: (damage: number, attackerName: string, headshot: boolean) => void;
}

interface Khaja3DViewportProps {
  weather: WeatherType;
  cash?: number;
  actionToast?: ActionToast3D | null;
  resetSignal?: number;
  teleportHomeSignal?: number;
  graphics: GraphicsSettings;
  touchControls: TouchControlSettings;
  onTick: (dt: number) => void;
  onStreetCashEarned?: (amount: number, reason: string) => void;
  onStreetCashSpent?: (amount: number, reason: string) => void;
  onStreetGameOverChange?: (isGameOver: boolean) => void;
  onStreetRestartGame?: () => void;
  onStreetExitToMenu?: () => void;
  onSceneReadyChange?: (ready: boolean) => void;
  onCheatWeatherChange?: (weather: WeatherType) => void;
  cheatRequest?: { id: number; code: string } | null;
  multiplayerOnline?: boolean;
  multiplayerStatus?: MultiplayerStatus;
  multiplayerRoomId?: string;
  multiplayerPlayerCount?: number;
  chatMessages?: MultiplayerChatEntry[];
  unreadChatCount?: number;
  onClearUnreadChat?: () => void;
  onSendChat?: (text: string) => void;
  onPublishLocalState?: (state: LocalPlayerBroadcastState) => void;
  onRemotePlayerAttack?: (
    targetId: string,
    weapon: MultiplayerWeaponId,
    damage: number,
    headshot: boolean
  ) => void;
  onRegisterMultiplayerBridge?: (bridge: MultiplayerEngineBridge | null) => void;
  onOpenOnlineHub?: () => void;
}

const DEFAULT_STREET_HUD: StreetHudSnapshot = {
  hp: 100,
  maxHp: 100,
  armor: 0,
  maxArmor: 100,
  wantedStars: 0,
  isDriving: false,
  drivingVehicle: null,
  drivingVehicleHp: 100,
  drivingVehicleMaxHp: 100,
  drivingVehicleStage: null,
  nearbyVehicle: null,
  insideRoom: 'hall',
  homeInteractKind: null,
  bankInteract: null,
  weaponShopInteract: null,
  comboHits: 0,
  speedKmh: 0,
  altitudeM: 0,
  eventText: null,
  eventId: 0,
  streetName: '🏠 Home Hall · बैठक कोठा',
  isGameOver: false,
  heroHurtAt: 0,
  equippedWeapon: 'fists',
  unlockedWeapons: ['fists'],
  gunAmmo: 0,
  bulletCamActive: false,
  headshotTargetReady: false,
  riotMode: false,
  radar: {
    heroX: -1.9,
    heroZ: 2.3,
    heroRotY: Math.PI * 0.92,
    vehicles: [],
    npcs: [],
    policeChopper: null,
  },
};

const WEAPON_SLOTS: {
  id: HeroWeaponId;
  keyLabel: string;
  icon: string;
  name: string;
  actionLabel: string;
}[] = [
  { id: 'fists', keyLabel: '1', icon: '👊', name: 'Fists', actionLabel: '👊 Fight' },
  { id: 'tools', keyLabel: '2', icon: '🔧', name: 'Tools', actionLabel: '🔧 Smash' },
  { id: 'khukuri', keyLabel: '3', icon: '🗡️', name: 'Khukuri', actionLabel: '🗡️ Slash' },
  { id: 'gun', keyLabel: '4', icon: '🔫', name: 'Pistol', actionLabel: '🔫 Shoot' },
];

export function Khaja3DViewport({
  weather,
  cash = 0,
  actionToast = null,
  resetSignal = 0,
  teleportHomeSignal = 0,
  graphics,
  touchControls,
  onTick,
  onStreetCashEarned,
  onStreetCashSpent,
  onStreetGameOverChange,
  onStreetRestartGame,
  onStreetExitToMenu,
  onSceneReadyChange,
  onCheatWeatherChange,
  cheatRequest = null,
  multiplayerOnline = false,
  multiplayerStatus = 'disconnected',
  multiplayerRoomId = 'KTM-PUBLIC',
  multiplayerPlayerCount = 1,
  chatMessages = [],
  unreadChatCount = 0,
  onClearUnreadChat,
  onSendChat,
  onPublishLocalState,
  onRemotePlayerAttack,
  onRegisterMultiplayerBridge,
  onOpenOnlineHub,
}: Khaja3DViewportProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<NewariKhaja3DEngine | null>(null);
  const initialGraphicsRef = useRef(graphics);
  const initialSensitivityRef = useRef(touchControls.sensitivity);
  const [loadState, setLoadState] = useState<{
    progress: number;
    label: string;
    ready: boolean;
    dismissed: boolean;
  }>({
    progress: 6,
    label: 'काठमाडौँ सिटी सुरु हुँदैछ...',
    ready: false,
    dismissed: false,
  });
  const [webglError, setWebglError] = useState<string | null>(null);
  const [engineMountKey, setEngineMountKey] = useState(0);
  const [streetHud, setStreetHud] = useState<StreetHudSnapshot>(DEFAULT_STREET_HUD);
  const [streetMapOpen, setStreetMapOpen] = useState(false);
  const [weaponShopOpen, setWeaponShopOpen] = useState(false);
  const [cheatsOpen, setCheatsOpen] = useState(false);
  const [cheatInput, setCheatInput] = useState('');
  const [cheatBanner, setCheatBanner] = useState<{ id: number; text: string } | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [blockedSenders, setBlockedSenders] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('kathmandu_blocked_chat_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((v): v is string => typeof v === 'string').slice(0, 50)
        : [];
    } catch {
      return [];
    }
  });
  const [bloodFlash, setBloodFlash] = useState(false);
  const [activeSubtitle, setActiveSubtitle] = useState<NepaliSubtitleEvent | null>(null);
  const [joyEngagedUi, setJoyEngagedUi] = useState(false);
  const [brakeHeldUi, setBrakeHeldUi] = useState(false);
  const [steerLeftUi, setSteerLeftUi] = useState(false);
  const [steerRightUi, setSteerRightUi] = useState(false);
  const [gasHeldUi, setGasHeldUi] = useState(false);
  const [isTouchOrMobile, setIsTouchOrMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia(
      '(max-width: 900px), (max-height: 560px), (hover: none), (pointer: coarse)'
    ).matches;
  });
  const joyActiveRef = useRef<number | null>(null);
  const joyCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyMaxRRef = useRef<number>(28);
  const joyKnobElRef = useRef<HTMLDivElement>(null);
  const isCssRotatedRef = useRef<boolean>(false);
  const isDrivingRef = useRef<boolean>(false);
  const keysDownRef = useRef(new Set<string>());
  const cheatBufferRef = useRef('');
  const cheatBannerSeqRef = useRef(0);
  const joyVecRef = useRef({ x: 0, y: 0 });
  const brakeHeldRef = useRef(false);
  const brakePointerRef = useRef<number | null>(null);
  const steerLeftRef = useRef<number | null>(null);
  const steerRightRef = useRef<number | null>(null);
  const gasRef = useRef<number | null>(null);

  const updateJoyKnobDom = useCallback((x: number, y: number) => {
    if (joyKnobElRef.current) {
      joyKnobElRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }, []);

  const handleToggleStreetMap = useCallback(() => {
    setStreetMapOpen((prev) => !prev);
  }, []);

  const onTickRef = useRef(onTick);
  const onStreetCashRef = useRef(onStreetCashEarned);
  const onStreetGameOverRef = useRef(onStreetGameOverChange);
  const onSceneReadyRef = useRef(onSceneReadyChange);
  const onCheatWeatherRef = useRef(onCheatWeatherChange);
  const onPublishLocalStateRef = useRef(onPublishLocalState);
  const onRemotePlayerAttackRef = useRef(onRemotePlayerAttack);
  const onRegisterBridgeRef = useRef(onRegisterMultiplayerBridge);
  const cashRef = useRef(cash);
  const lastGameOverRef = useRef(false);
  const lastHurtAtRef = useRef(0);
  onTickRef.current = onTick;
  onStreetCashRef.current = onStreetCashEarned;
  onStreetGameOverRef.current = onStreetGameOverChange;
  onSceneReadyRef.current = onSceneReadyChange;
  onCheatWeatherRef.current = onCheatWeatherChange;
  onPublishLocalStateRef.current = onPublishLocalState;
  onRemotePlayerAttackRef.current = onRemotePlayerAttack;
  onRegisterBridgeRef.current = onRegisterMultiplayerBridge;
  cashRef.current = cash;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(
      '(max-width: 900px), (max-height: 560px), (hover: none), (pointer: coarse)'
    );
    const rotMq = window.matchMedia('(max-width: 900px) and (orientation: portrait)');
    const sync = () => setIsTouchOrMobile(mq.matches);
    const syncRot = () => {
      isCssRotatedRef.current = rotMq.matches;
    };
    sync();
    syncRot();
    window.addEventListener('resize', syncRot);
    window.addEventListener('orientationchange', syncRot);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      rotMq.addEventListener('change', syncRot);
      return () => {
        window.removeEventListener('resize', syncRot);
        window.removeEventListener('orientationchange', syncRot);
        mq.removeEventListener('change', sync);
        rotMq.removeEventListener('change', syncRot);
      };
    }
    mq.addListener(sync);
    rotMq.addListener(syncRot);
    return () => {
      window.removeEventListener('resize', syncRot);
      window.removeEventListener('orientationchange', syncRot);
      mq.removeListener(sync);
      rotMq.removeListener(syncRot);
    };
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    setWebglError(null);
    setLoadState({
      progress: 6,
      label: 'काठमाडौँ सिटी सुरु हुँदैछ...',
      ready: false,
      dismissed: false,
    });

    let engine: NewariKhaja3DEngine | null = null;
    const handleSceneAction = (action: ClickAction) => {
      if (!engine) return;
      if (action.type === 'dog') {
        engine.triggerDogBark(true);
      } else if (action.type === 'stray_dog') {
        engine.triggerStrayDog(true, true);
      } else if (action.type === 'stray_cat') {
        engine.triggerStrayCat(true, true);
      }
    };

    try {
      engine = new NewariKhaja3DEngine(
        el,
        handleSceneAction,
        (dt) => {
          onTickRef.current(dt);
          if (engine && onPublishLocalStateRef.current) {
            const st = engine.getLocalBroadcastState(cashRef.current);
            if (st) {
              onPublishLocalStateRef.current(st);
            }
          }
        },
        (snap) => {
          isDrivingRef.current = snap.isDriving;
          setStreetHud(snap);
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
        initialSensitivityRef.current,
        (fatalMsg) => {
          setWebglError(fatalMsg);
          setLoadState({
            progress: 100,
            label: '',
            ready: true,
            dismissed: true,
          });
          onSceneReadyRef.current?.(true);
        }
      );
      engine.setRemotePlayerAttackHandler((targetId, weapon, damage, headshot) => {
        onRemotePlayerAttackRef.current?.(targetId, weapon, damage, headshot);
      });
      engineRef.current = engine;
      onRegisterBridgeRef.current?.({
        setRemotePlayers: (players) => engine?.setRemotePlayers(players),
        applyRemoteDamage: (damage, attackerName, headshot) =>
          engine?.applyRemotePlayerDamage(damage, attackerName, headshot),
      });
    } catch (err) {
      console.warn('3D WebGL initialization failed:', err);
      setWebglError(
        'तपाईँको ब्राउजरमा 3D WebGL ग्राफिक्स सुरु हुन सकेन। कृपया पुन: प्रयास गर्नुहोस् वा पेज रिफ्रेस गर्नुहोस्।'
      );
      setLoadState({
        progress: 100,
        label: '',
        ready: true,
        dismissed: true,
      });
      onSceneReadyRef.current?.(true);
    }

    return () => {
      onRegisterBridgeRef.current?.(null);
      onSceneReadyRef.current?.(false);
      engine?.dispose();
      engineRef.current = null;
    };
  }, [engineMountKey]);

  useEffect(() => {
    engineRef.current?.setWeather(weather);
  }, [weather]);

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
    updateJoyKnobDom(0, 0);
    setJoyEngagedUi(false);
    setBrakeHeldUi(false);
    setStreetMapOpen(false);
    setBloodFlash(false);
    isDrivingRef.current = false;
    lastHurtAtRef.current = 0;
    lastGameOverRef.current = false;
    engineRef.current?.resetStreetSandbox();
    const snap = engineRef.current?.getStreetSnapshot();
    if (snap) {
      isDrivingRef.current = snap.isDriving;
      setStreetHud(snap);
    }
  }, [resetSignal, clearSteerAndGasButtons, updateJoyKnobDom]);

  useEffect(() => {
    if (!teleportHomeSignal) return;
    setStreetMapOpen(false);
    engineRef.current?.teleportHome();
  }, [teleportHomeSignal]);

  useEffect(() => {
    let hideTimer: number | null = null;
    const unsub = nepaliAudio.subscribeSubtitles((ev) => {
      setActiveSubtitle(ev);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        setActiveSubtitle(null);
      }, 4200);
    });
    return () => {
      unsub();
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, []);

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
    const isDriving = isDrivingRef.current;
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

  const openWeaponShop = useCallback(() => {
    keysDownRef.current.clear();
    joyActiveRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    clearSteerAndGasButtons();
    updateJoyKnobDom(0, 0);
    setJoyEngagedUi(false);
    engineRef.current?.setStreetInput(0, 0, false);
    setWeaponShopOpen(true);
  }, [clearSteerAndGasButtons, updateJoyKnobDom]);

  useEffect(() => {
    if (weaponShopOpen && (streetHud.isGameOver || streetHud.isDriving || !streetHud.weaponShopInteract)) {
      setWeaponShopOpen(false);
    }
  }, [weaponShopOpen, streetHud.isGameOver, streetHud.isDriving, streetHud.weaponShopInteract]);

  const handleBuyShopItem = useCallback(
    (itemId: WeaponShopItemId) => {
      const spec = WEAPON_SHOP_CATALOG.find((c) => c.id === itemId);
      if (!spec || cash < spec.price) return;
      const ok = engineRef.current?.purchaseShopItem(itemId);
      if (ok) {
        onStreetCashSpent?.(spec.price, `${spec.icon} ${spec.name} किनियो! (-रु ${spec.price.toLocaleString()})`);
      }
    },
    [cash, onStreetCashSpent]
  );

  const executeCheatCode = useCallback((rawCode: string): boolean => {
    const engine = engineRef.current;
    if (!engine) return false;
    nepaliAudio.unlock();
    const res = engine.applyCheatCode(rawCode);
    if (!res.applied) {
      const id = ++cheatBannerSeqRef.current;
      setCheatBanner({ id, text: `❌ ${res.message}` });
      return false;
    }
    if (res.weatherChange) {
      onCheatWeatherRef.current?.(res.weatherChange);
    }
    const id = ++cheatBannerSeqRef.current;
    setCheatBanner({ id, text: `CHEAT ACTIVATED · ${res.message}` });
    return true;
  }, []);

  useEffect(() => {
    if (!cheatBanner) return;
    const t = window.setTimeout(() => setCheatBanner(null), 3200);
    return () => window.clearTimeout(t);
  }, [cheatBanner]);

  useEffect(() => {
    if (!cheatRequest) return;
    executeCheatCode(cheatRequest.code);
  }, [cheatRequest, executeCheatCode]);

  const openCheatsModal = useCallback(() => {
    keysDownRef.current.clear();
    joyActiveRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    clearSteerAndGasButtons();
    updateJoyKnobDom(0, 0);
    setJoyEngagedUi(false);
    engineRef.current?.setStreetInput(0, 0, false);
    setCheatsOpen(true);
  }, [clearSteerAndGasButtons, updateJoyKnobDom]);

  // Direct Open-World Keyboard Controls (plus classic GTA Vice City direct A-Z cheat typing!)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      nepaliAudio.unlock();
      if (streetHud.isGameOver) return;

      if (cheatsOpen) {
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setCheatsOpen(false);
        }
        return;
      }

      if (weaponShopOpen) {
        if (e.code === 'Escape' || e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          e.stopPropagation();
          setWeaponShopOpen(false);
        }
        return;
      }

      // Classic GTA Vice City rolling A-Z cheat detector during gameplay
      if (
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key.length === 1 &&
        /^[a-zA-Z]$/.test(e.key)
      ) {
        const nextBuf = (cheatBufferRef.current + e.key.toUpperCase()).slice(-28);
        cheatBufferRef.current = nextBuf;
        const matched = GTA_CHEAT_CODES.find((c) => nextBuf.endsWith(c.code));
        if (matched) {
          cheatBufferRef.current = '';
          executeCheatCode(matched.code);
        }
      }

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

      if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        const snap = engineRef.current?.getStreetSnapshot();
        if (snap?.homeInteractKind) {
          e.preventDefault();
          engineRef.current?.triggerHomeInteraction();
        } else if (snap?.bankInteract) {
          e.preventDefault();
          engineRef.current?.triggerBankLoot();
        } else if (snap?.weaponShopInteract) {
          e.preventDefault();
          openWeaponShop();
        }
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

      if (e.code === 'KeyQ') {
        e.preventDefault();
        engineRef.current?.cycleWeapon(1);
        return;
      }

      if (e.code === 'Digit1') {
        e.preventDefault();
        engineRef.current?.selectWeapon('fists');
        return;
      }
      if (e.code === 'Digit2') {
        e.preventDefault();
        engineRef.current?.selectWeapon('tools');
        return;
      }
      if (e.code === 'Digit3') {
        e.preventDefault();
        engineRef.current?.selectWeapon('khukuri');
        return;
      }
      if (e.code === 'Digit4') {
        e.preventDefault();
        engineRef.current?.selectWeapon('gun');
        return;
      }

      if (e.code === 'Escape' && streetMapOpen) {
        e.preventDefault();
        e.stopPropagation();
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
      updateJoyKnobDom(0, 0);
      setJoyEngagedUi(false);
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
  }, [streetHud.isGameOver, streetMapOpen, weaponShopOpen, cheatsOpen, openWeaponShop, executeCheatCode, pushCombinedStreetInput, clearSteerAndGasButtons, updateJoyKnobDom]);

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

  const homeRoomLabel = streetHud.insideRoom ? getHomeRoomLabel(streetHud.insideRoom) : null;

  return (
    <div
      onPointerDownCapture={() => nepaliAudio.unlock()}
      className="relative w-full h-full overflow-hidden bg-[#140e0b] touch-none"
    >
      {/* ISOLATED 3D WEBGL CANVAS CONTAINER */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full touch-none" />

      {/* FLOATING MICRO-FEEDBACK TOAST */}
      {actionToast && (
        <div
          key={actionToast.id}
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 top-12 sm:top-14 z-30 px-3 py-1 rounded-full text-xs font-extrabold border shadow-lg whitespace-nowrap flex items-center gap-1.5 ${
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

      {/* LIVE NEPALI AI VOICE DIALOGUE SUBTITLE BAR */}
      {activeSubtitle && !streetHud.isGameOver && (
        <div
          key={activeSubtitle.id}
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-16 sm:bottom-6 z-30 max-w-[92%] sm:max-w-lg px-3.5 py-2 rounded-xl bg-[#0b101b]/90 border border-amber-400/75 text-center shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
        >
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
            🗣️ {activeSubtitle.speaker}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white leading-snug">
            {activeSubtitle.nepali}
          </div>
          <div className="text-[10px] text-amber-100/75 leading-tight mt-0.5">
            {activeSubtitle.roman}
          </div>
        </div>
      )}

      {/* Cinematic Widescreen Letterbox Bars during Slow-Motion Headshot Bullet Cam */}
      {streetHud.bulletCamActive && !streetHud.isGameOver && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 h-10 sm:h-14 z-30 bg-black border-b border-amber-500/40 flex items-center justify-center">
            <span className="text-[10px] sm:text-xs font-extrabold tracking-[0.28em] uppercase text-amber-300">
              🎯 HEADSHOT CAM · SLOW-MOTION
            </span>
          </div>
          <div className="pointer-events-none fixed inset-x-0 bottom-0 h-10 sm:h-14 z-30 bg-black border-t border-amber-500/40" />
        </>
      )}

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

      {/* GTA VICE CITY STYLE CHEAT ACTIVATED BANNER */}
      {cheatBanner && !streetHud.isGameOver && (
        <div
          key={cheatBanner.id}
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-24 sm:top-24 z-40 px-4 py-1.5 rounded-xl bg-[#0b101d] border-2 border-fuchsia-400 text-fuchsia-200 text-xs sm:text-sm font-black tracking-wide shadow-[0_8px_28px_rgba(217,70,239,0.45)] whitespace-nowrap"
        >
          {cheatBanner.text}
        </div>
      )}

      {!streetHud.isGameOver ? (
        <>
          <StreetAreaMap
            hud={streetHud}
            open={streetMapOpen}
            onToggleOpen={handleToggleStreetMap}
          />

          {/* Top-Right Kathmandu City HP, Armor, Wanted Stars & Camera Cluster */}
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

              {streetHud.armor > 0 && (
                <div className="flex items-center gap-2 text-xs font-extrabold font-mono-tabular">
                  <span className="inline-flex items-center gap-0.5 text-sky-400">
                    <Shield className="w-3 h-3" />
                    ARM
                  </span>
                  <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden border border-sky-400/50">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-150"
                      style={{
                        width: `${Math.round((streetHud.armor / Math.max(1, streetHud.maxArmor)) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="text-sky-200">{streetHud.armor}</span>
                </div>
              )}

              <div className="flex items-center gap-1 text-sm leading-none">
                {streetHud.riotMode && (
                  <span className="mr-1.5 px-1.5 py-0.5 rounded bg-rose-600/35 border border-rose-400/70 text-rose-200 text-[9px] font-black tracking-wider">
                    🥊 RIOT
                  </span>
                )}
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
                    {streetHud.drivingVehicle === 'boat' ? '⛵ ' : ''}
                    {streetHud.speedKmh} km/h
                    {streetHud.drivingVehicle === 'plane' ||
                    streetHud.drivingVehicle === 'helicopter'
                      ? ` · Alt ${streetHud.altitudeM}m`
                      : ''}
                  </span>
                )}
              </div>
            </div>

            {homeRoomLabel && !streetHud.isDriving && (
              <div className="px-2.5 py-1 rounded-lg bg-[#1c120d]/92 border border-amber-500/65 text-amber-200 text-[11px] font-extrabold shadow-md">
                {homeRoomLabel}
              </div>
            )}

            <div className="pointer-events-auto flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#090d16]/88 border border-slate-700/80 shadow-lg">
              {onOpenOnlineHub && (
                <button
                  type="button"
                  onClick={() => {
                    keysDownRef.current.clear();
                    engineRef.current?.setStreetInput(0, 0, false);
                    onOpenOnlineHub();
                  }}
                  title={`Online Hub (${multiplayerRoomId})`}
                  className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-extrabold cursor-pointer ${
                    multiplayerOnline && multiplayerStatus === 'connected'
                      ? 'bg-emerald-950/90 hover:bg-emerald-900 border-emerald-400/75 text-emerald-200'
                      : multiplayerOnline
                        ? 'bg-amber-950/90 hover:bg-amber-900 border-amber-400/75 text-amber-200'
                        : 'bg-slate-800/95 hover:bg-slate-700 border-cyan-500/50 text-cyan-200'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>{multiplayerOnline ? `${multiplayerPlayerCount}` : 'Online'}</span>
                </button>
              )}
              {multiplayerOnline && onSendChat && (
                <button
                  type="button"
                  onClick={() => {
                    setChatOpen((prev) => {
                      const next = !prev;
                      if (next) onClearUnreadChat?.();
                      return next;
                    });
                  }}
                  title="Live Chat & Nepali Emotes"
                  className="relative flex items-center gap-1 px-2 py-1 rounded bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-400/65 text-cyan-200 text-[11px] font-extrabold cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Chat</span>
                  {unreadChatCount > 0 && !chatOpen && (
                    <span className="ml-0.5 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black leading-tight">
                      {unreadChatCount}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={openCheatsModal}
                title="GTA Vice City Cheat Codes"
                className="flex items-center gap-1 px-2 py-1 rounded bg-fuchsia-950/90 hover:bg-fuchsia-900 border border-fuchsia-400/65 text-fuchsia-200 text-[11px] font-extrabold cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span>Cheats</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.zoomCamera(0.85)}
                aria-label="Zoom in"
                className="p-1.5 rounded bg-slate-800/90 hover:bg-slate-700 text-cyan-200 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.zoomCamera(1.18)}
                aria-label="Zoom out"
                className="p-1.5 rounded bg-slate-800/90 hover:bg-slate-700 text-cyan-200 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.resetCamera()}
                aria-label="Reset camera"
                className="p-1.5 rounded bg-slate-800/90 hover:bg-slate-700 text-cyan-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Desktop/General Headshot Aim Indicator when Pistol is aligned */}
            {!streetHud.isDriving &&
              !streetHud.bulletCamActive &&
              streetHud.equippedWeapon === 'gun' &&
              streetHud.headshotTargetReady && (
                <div className="px-2.5 py-0.5 rounded-lg bg-red-600/95 text-white text-[11px] font-extrabold border border-yellow-200 shadow-lg">
                  🎯 HEADSHOT LOCKED · [SPACE]
                </div>
              )}

            {/* GTA Vice City Style Weapon Inventory Bar (Fists -> Police Drops: Tools, Khukuri, Pistol) */}
            {!streetHud.isDriving && (
              <div className="pointer-events-auto flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#090d16]/90 border border-pink-500/60 shadow-[0_0_16px_rgba(236,72,153,0.22)]">
                {WEAPON_SLOTS.map((slot) => {
                  const unlocked = streetHud.unlockedWeapons.includes(slot.id);
                  const active = streetHud.equippedWeapon === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => engineRef.current?.selectWeapon(slot.id)}
                      title={
                        unlocked
                          ? `[${slot.keyLabel}] ${slot.name}`
                          : `${slot.name} — Weapon Shop bata kinnu hos wa Police maarera linu hos`
                      }
                      className={`relative flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold border transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-pink-600 to-amber-500 text-white border-yellow-200 shadow-md scale-105'
                          : unlocked
                            ? 'bg-slate-800/95 hover:bg-slate-700 text-slate-100 border-slate-600'
                            : 'bg-slate-900/75 text-slate-500 border-slate-800/80 opacity-65'
                      }`}
                    >
                      <span className="text-[10px] opacity-75 font-mono-tabular">
                        {slot.keyLabel}
                      </span>
                      <span className="text-sm leading-none">{slot.icon}</span>
                      {slot.id === 'gun' && unlocked && (
                        <span className="text-[10px] font-mono-tabular text-cyan-200">
                          {streetHud.gunAmmo}
                        </span>
                      )}
                      {!unlocked && (
                        <span className="text-[9px] leading-none">🔒</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {streetHud.isDriving &&
              streetHud.drivingVehicleStage &&
              streetHud.drivingVehicleStage !== 'healthy' && (
                <div
                  className={`px-3 py-1 rounded-xl border shadow-lg flex items-center gap-2 text-[11px] font-extrabold font-mono-tabular ${
                    streetHud.drivingVehicleStage === 'burning'
                      ? 'bg-red-950/92 border-orange-400 text-orange-200 ring-2 ring-orange-400/75'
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

          {/* Desktop Quick Prompt for Bedroom Rest / Kitchen Snack / Bank Loot */}
          {!showTouchHud && !streetHud.isDriving && streetHud.homeInteractKind !== null && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerHomeInteraction()}
              className="pointer-events-auto fixed bottom-6 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border-2 border-emerald-200 text-xs sm:text-sm font-extrabold shadow-xl cursor-pointer"
            >
              {streetHud.homeInteractKind === 'rest'
                ? '[R] 🛏️ सुत्नुहोस् · Rest (100 HP & Clear Stars)'
                : '[R] 🍳 खाजा खानुहोस् · Kitchen Snack (+35 HP)'}
            </button>
          )}
          {!showTouchHud &&
            !streetHud.isDriving &&
            streetHud.homeInteractKind === null &&
            streetHud.bankInteract !== null && (
              <button
                type="button"
                onClick={() => engineRef.current?.triggerBankLoot()}
                className={`pointer-events-auto fixed bottom-6 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold shadow-xl cursor-pointer ${
                  streetHud.bankInteract.ready
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-[#261404] border-white ring-2 ring-amber-300/80'
                    : 'bg-[#161f30]/95 text-slate-300 border-slate-500/80'
                }`}
              >
                {streetHud.bankInteract.ready
                  ? `[R] ${
                      streetHud.bankInteract.zone === 'vault'
                        ? '💰 Vault लुट्नुहोस् · Loot Vault'
                        : streetHud.bankInteract.zone === 'teller'
                          ? '💵 Counter लुट्नुहोस् · Loot Cash'
                          : streetHud.bankInteract.zone === 'crate'
                            ? '💼 Box लुट्नुहोस् · Loot Cash Crate'
                            : '🏧 ATM लुट्नुहोस् · Loot ATM'
                    } (+Rs ${streetHud.bankInteract.payout.toLocaleString()})`
                  : `⏳ ${streetHud.bankInteract.bankName} · Restocking (${streetHud.bankInteract.cooldownSec}s)`}
              </button>
            )}
          {!showTouchHud &&
            !streetHud.isDriving &&
            streetHud.homeInteractKind === null &&
            streetHud.bankInteract === null &&
            streetHud.weaponShopInteract !== null && (
              <button
                type="button"
                onClick={openWeaponShop}
                className="pointer-events-auto fixed bottom-6 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl border-2 border-orange-200 bg-gradient-to-r from-orange-600 to-red-600 hover:brightness-110 text-white text-xs sm:text-sm font-extrabold shadow-xl cursor-pointer ring-2 ring-orange-300/75"
              >
                [R] 🔫 {streetHud.weaponShopInteract.nepaliName} · हतियार किन्नुहोस्
              </button>
            )}

          {/* Customizable Mobile / Touch On-Screen Controls */}
          {showTouchHud && (
            <>
              {/* 1. Analog Joystick OR Driving Steer + Gas Pad */}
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
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // ignore pointer capture issues on older mobile browsers
                        }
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
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // ignore pointer capture issues on older mobile browsers
                        }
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
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // ignore pointer capture issues on older mobile browsers
                        }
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
                      e.preventDefault();
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore pointer capture issues on older browsers
                      }
                      joyActiveRef.current = e.pointerId;
                      const rect = e.currentTarget.getBoundingClientRect();
                      joyCenterRef.current = {
                        x: rect.left + rect.width / 2,
                        y: rect.top + rect.height / 2,
                      };
                      joyMaxRRef.current = Math.max(
                        24,
                        Math.min(rect.width, rect.height) * 0.38
                      );
                      setJoyEngagedUi(true);

                      const dsx = e.clientX - joyCenterRef.current.x;
                      const dsy = e.clientY - joyCenterRef.current.y;
                      const isCssRotated = isCssRotatedRef.current;
                      const dx = isCssRotated ? dsy : dsx;
                      const dy = isCssRotated ? -dsx : dsy;
                      const maxR = joyMaxRRef.current;
                      const dist = Math.hypot(dx, dy);
                      if (dist > 3) {
                        const clamped = Math.min(maxR, dist);
                        const nx = (dx / dist) * (clamped / maxR);
                        const ny = -(dy / dist) * (clamped / maxR);
                        joyVecRef.current = { x: nx, y: ny };
                        updateJoyKnobDom(nx * 28, -ny * 28);
                        pushCombinedStreetInput();
                      }
                    }}
                    onPointerMove={(e) => {
                      if (joyActiveRef.current !== e.pointerId) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const dsx = e.clientX - joyCenterRef.current.x;
                      const dsy = e.clientY - joyCenterRef.current.y;
                      const isCssRotated = isCssRotatedRef.current;
                      const dx = isCssRotated ? dsy : dsx;
                      const dy = isCssRotated ? -dsx : dsy;
                      const maxR = joyMaxRRef.current;
                      const dist = Math.hypot(dx, dy);
                      const clamped = Math.min(maxR, dist);
                      const nx = dist > 2 ? (dx / dist) * (clamped / maxR) : 0;
                      const ny = dist > 2 ? -(dy / dist) * (clamped / maxR) : 0;
                      joyVecRef.current = { x: nx, y: ny };
                      updateJoyKnobDom(nx * 28, -ny * 28);
                      pushCombinedStreetInput();
                    }}
                    onPointerUp={(e) => {
                      if (joyActiveRef.current !== e.pointerId) return;
                      e.preventDefault();
                      joyActiveRef.current = null;
                      joyVecRef.current = { x: 0, y: 0 };
                      updateJoyKnobDom(0, 0);
                      setJoyEngagedUi(false);
                      pushCombinedStreetInput();
                    }}
                    onPointerCancel={(e) => {
                      if (joyActiveRef.current !== null && joyActiveRef.current !== e.pointerId) return;
                      joyActiveRef.current = null;
                      joyVecRef.current = { x: 0, y: 0 };
                      updateJoyKnobDom(0, 0);
                      setJoyEngagedUi(false);
                      pushCombinedStreetInput();
                    }}
                    onLostPointerCapture={() => {
                      joyActiveRef.current = null;
                      joyVecRef.current = { x: 0, y: 0 };
                      updateJoyKnobDom(0, 0);
                      setJoyEngagedUi(false);
                      pushCombinedStreetInput();
                    }}
                    className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#090d16]/76 border-2 touch-none select-none flex items-center justify-center transition-colors ${
                      joyEngagedUi
                        ? 'border-cyan-200 shadow-[0_0_22px_rgba(34,211,238,0.52)]'
                        : 'border-cyan-400/75 shadow-[0_0_16px_rgba(34,211,238,0.25)]'
                    }`}
                  >
                    <div
                      ref={joyKnobElRef}
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-cyan-400 to-pink-500 border-2 border-white shadow-lg pointer-events-none will-change-transform ${
                        joyEngagedUi ? 'scale-105' : ''
                      }`}
                    />
                  </div>
                )}
              </div>

              {/* 2. Primary Action: Fight / Weapon Attack (on foot) / Horn (driving) */}
              <div
                style={getTouchSlotStyle('primaryAction', touchControls.buttonSize)}
                className="pointer-events-auto fixed z-20 flex items-center gap-1.5 touch-none select-none"
              >
                {!streetHud.isDriving && streetHud.unlockedWeapons.length > 1 && (
                  <button
                    type="button"
                    aria-label="Cycle weapon"
                    onClick={() => engineRef.current?.cycleWeapon(1)}
                    className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[#0f172a]/92 hover:bg-slate-800 active:scale-95 text-amber-200 border-2 border-amber-400/80 text-xs font-extrabold shadow-xl cursor-pointer whitespace-nowrap"
                  >
                    🔄
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    streetHud.isDriving
                      ? engineRef.current?.triggerStreetHorn()
                      : engineRef.current?.triggerStreetPunch()
                  }
                  className={`active:scale-95 border-2 font-extrabold shadow-xl cursor-pointer whitespace-nowrap ${
                    streetHud.isDriving
                      ? 'min-h-[44px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#140e0b] border-amber-100 text-xs sm:text-sm'
                      : streetHud.equippedWeapon === 'gun' && streetHud.headshotTargetReady
                        ? 'min-h-[44px] px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:brightness-110 text-white border-yellow-200 ring-2 ring-red-400 text-xs sm:text-sm'
                        : 'min-h-[44px] px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-110 text-white border-pink-200 text-xs sm:text-sm'
                  }`}
                >
                  {streetHud.isDriving
                    ? streetHud.drivingVehicle === 'police_car'
                      ? '🚨 Siren'
                      : '📢 Horn'
                    : streetHud.equippedWeapon === 'gun'
                      ? streetHud.headshotTargetReady
                        ? `🎯 Headshot (${streetHud.gunAmmo})`
                        : `🔫 Shoot (${streetHud.gunAmmo})`
                      : streetHud.equippedWeapon === 'khukuri'
                        ? '🗡️ Slash'
                        : streetHud.equippedWeapon === 'tools'
                          ? '🔧 Smash'
                          : '👊 Fight'}
                </button>
              </div>

              {/* 3. Vehicle Action: Hijack / Board / Exit Ride */}
              <button
                type="button"
                onClick={() => engineRef.current?.triggerStreetVehicleAction()}
                onMouseDown={(e) => e.stopPropagation()}
                style={getTouchSlotStyle('vehicleAction', touchControls.buttonSize)}
                className={`pointer-events-auto fixed z-20 min-h-[44px] px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl active:scale-95 text-white border-2 text-xs sm:text-sm font-extrabold shadow-xl cursor-pointer whitespace-nowrap touch-none select-none ${
                  streetHud.isDriving
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 border-cyan-100'
                    : streetHud.nearbyVehicle
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 border-cyan-100 ring-2 ring-cyan-300/80'
                      : 'bg-[#0f172a]/92 hover:bg-slate-800 border-cyan-500/50 text-cyan-200'
                }`}
              >
                {streetHud.isDriving
                  ? streetHud.drivingVehicle === 'boat'
                    ? '🚪 Exit Boat'
                    : '🚪 Exit Ride'
                  : streetHud.nearbyVehicle === 'boat'
                    ? '⛵ Board Boat'
                    : streetHud.nearbyVehicle === 'plane'
                      ? '✈️ Board Plane'
                      : streetHud.nearbyVehicle === 'helicopter'
                        ? '🚁 Board Heli'
                        : streetHud.nearbyVehicle === 'police_car'
                          ? '🚓 Hijack Police Car'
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

              {/* 4. Home Room or Bank Loot Interactive Action */}
              {!streetHud.isDriving && streetHud.homeInteractKind !== null && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerHomeInteraction()}
                  style={getTouchSlotStyle('homeAction', touchControls.buttonSize)}
                  className="pointer-events-auto fixed z-20 min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-extrabold border shadow-lg cursor-pointer whitespace-nowrap touch-none select-none bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-200 ring-2 ring-emerald-300"
                >
                  {streetHud.homeInteractKind === 'rest'
                    ? '🛏️ Rest · 100 HP'
                    : '🍳 Snack · +35 HP'}
                </button>
              )}
              {!streetHud.isDriving &&
                streetHud.homeInteractKind === null &&
                streetHud.bankInteract !== null && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerBankLoot()}
                    style={getTouchSlotStyle('homeAction', touchControls.buttonSize)}
                    className={`pointer-events-auto fixed z-20 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 shadow-xl cursor-pointer whitespace-nowrap touch-none select-none ${
                      streetHud.bankInteract.ready
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-[#261404] border-white ring-2 ring-amber-300'
                        : 'bg-[#161f30]/95 text-slate-300 border-slate-500'
                    }`}
                  >
                    {streetHud.bankInteract.ready
                      ? `${
                          streetHud.bankInteract.zone === 'vault'
                            ? '💰 Loot Vault'
                            : streetHud.bankInteract.zone === 'teller'
                              ? '💵 Loot Cash'
                              : streetHud.bankInteract.zone === 'crate'
                                ? '💼 Loot Crate'
                                : '🏧 Loot ATM'
                        } +Rs ${streetHud.bankInteract.payout.toLocaleString()}`
                      : `⏳ ${streetHud.bankInteract.cooldownSec}s`}
                  </button>
                )}
              {!streetHud.isDriving &&
                streetHud.homeInteractKind === null &&
                streetHud.bankInteract === null &&
                streetHud.weaponShopInteract !== null && (
                  <button
                    type="button"
                    onClick={openWeaponShop}
                    style={getTouchSlotStyle('homeAction', touchControls.buttonSize)}
                    className="pointer-events-auto fixed z-20 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 shadow-xl cursor-pointer whitespace-nowrap touch-none select-none bg-gradient-to-r from-orange-600 to-red-600 text-white border-orange-200 ring-2 ring-orange-400"
                  >
                    🔫 Weapon Shop
                  </button>
                )}

              {/* 5. Brake / Reverse Pedal when driving */}
              {streetHud.isDriving && (
                <button
                  type="button"
                  aria-label="Brake and reverse"
                  style={getTouchSlotStyle('brakeAction', touchControls.buttonSize)}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore pointer capture issues on older mobile browsers
                    }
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

          {/* WEAPON SHOP ARMORY MODAL */}
          {weaponShopOpen && (
            <div
              className="pointer-events-auto fixed inset-0 z-40 bg-[#050811]/85 flex items-center justify-center p-3 sm:p-4"
              onClick={() => setWeaponShopOpen(false)}
            >
              <div
                className="w-full max-w-xl rounded-2xl bg-[#0b111e] border-2 border-orange-500/85 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[92%]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-4 py-3 bg-[#151c2c] border-b border-orange-500/35 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-black text-orange-300 truncate">
                      🔫 {streetHud.weaponShopInteract?.nepaliName ?? 'हतियार पसल'} · WEAPON SHOP
                    </h2>
                    <p className="text-[11px] text-slate-300 font-semibold truncate">
                      {streetHud.weaponShopInteract?.shopName ?? 'Kathmandu Armory'} · Buy Tools, Khukuri, Pistol &amp; Ammo
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-500/50 text-emerald-300 text-xs font-extrabold font-mono-tabular">
                      <Coins className="w-3.5 h-3.5 text-amber-400" />
                      रु {cash.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWeaponShopOpen(false)}
                      aria-label="Close weapon shop"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto overscroll-contain touch-auto">
                  {WEAPON_SHOP_CATALOG.map((item) => {
                    const weaponId: HeroWeaponId | null =
                      item.id === 'ammo' ? null : item.id;
                    const owned =
                      weaponId !== null && streetHud.unlockedWeapons.includes(weaponId);
                    const equipped =
                      weaponId !== null && streetHud.equippedWeapon === weaponId;
                    const canAfford = cash >= item.price;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                          equipped
                            ? 'bg-[#1a1524] border-amber-400/80'
                            : 'bg-[#111827] border-slate-700/80'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-2xl leading-none shrink-0">{item.icon}</span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-black text-white truncate">
                                  {item.name}
                                </div>
                                <div className="text-[11px] font-bold text-amber-300 truncate">
                                  {item.nepaliName}
                                </div>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] font-extrabold font-mono-tabular text-emerald-300 shrink-0">
                              रु {item.price.toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-300 leading-snug">
                            {item.summary}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold text-cyan-300">
                            <span>{item.damageLabel}</span>
                            {item.id === 'gun' && owned && (
                              <span className="text-amber-300 font-mono-tabular">
                                Ammo: {streetHud.gunAmmo}
                              </span>
                            )}
                          </div>
                        </div>

                        {owned && item.id !== 'ammo' ? (
                          <button
                            type="button"
                            disabled={equipped}
                            onClick={() => {
                              if (item.id !== 'ammo') {
                                engineRef.current?.selectWeapon(item.id);
                              }
                            }}
                            className={`w-full py-2 px-3 rounded-lg text-xs font-extrabold border transition-colors ${
                              equipped
                                ? 'bg-amber-500/20 text-amber-200 border-amber-400/60 cursor-default'
                                : 'bg-cyan-700 hover:bg-cyan-600 text-white border-cyan-400/60 cursor-pointer'
                            }`}
                          >
                            {equipped ? '✓ Equipped · हातमा छ' : 'Equip · लिनुहोस्'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleBuyShopItem(item.id)}
                            className={`w-full py-2 px-3 rounded-lg text-xs font-extrabold border transition-colors ${
                              canAfford
                                ? 'bg-gradient-to-r from-orange-600 to-amber-500 hover:brightness-110 text-white border-orange-200 cursor-pointer'
                                : 'bg-slate-800/80 text-slate-400 border-slate-700 cursor-not-allowed'
                            }`}
                          >
                            {canAfford
                              ? `Buy · किन्नुहोस् (रु ${item.price.toLocaleString()})`
                              : `नपुग रु ${(item.price - cash).toLocaleString()}`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="px-4 py-2 bg-[#151c2c] border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-300">
                  <span>💡 पुलिसलाई हराएर पनि हतियार लुट्न सकिन्छ!</span>
                  <button
                    type="button"
                    onClick={() => setWeaponShopOpen(false)}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold border border-slate-600 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* COLLAPSIBLE MULTIPLAYER LIVE CHAT & NEPALI EMOTES PANEL */}
          {multiplayerOnline && chatOpen && onSendChat && (
            <div className="pointer-events-auto fixed left-2 sm:left-3 bottom-16 sm:bottom-4 z-40 w-[min(92vw,340px)] max-h-[58%] rounded-2xl border-2 border-cyan-400/75 bg-[#090f1d]/95 shadow-[0_16px_42px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden text-slate-100">
              <div className="px-3 py-2 bg-[#111b30] border-b border-cyan-500/35 flex items-center justify-between gap-2 shrink-0">
                <div className="text-xs font-black text-cyan-200 truncate">
                  💬 {multiplayerRoomId} · Live Chat ({multiplayerPlayerCount})
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {blockedSenders.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setBlockedSenders([]);
                        try {
                          localStorage.removeItem('kathmandu_blocked_chat_v1');
                        } catch {
                          // ignore
                        }
                      }}
                      title="Clear muted players"
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-amber-200 cursor-pointer"
                    >
                      Unmute ({blockedSenders.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setChatOpen(false)}
                    aria-label="Close chat"
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-2.5 space-y-1.5 overflow-y-auto overscroll-contain touch-auto flex-1 min-h-[110px] max-h-44 text-[11px]">
                {chatMessages.filter(
                  (m) => m.kind !== 'chat' || !blockedSenders.includes(m.senderName)
                ).length === 0 ? (
                  <div className="text-center text-slate-400 py-4">
                    साथीहरूलाई नमस्ते पठाउनुहोस्!
                  </div>
                ) : (
                  chatMessages
                    .filter((m) => m.kind !== 'chat' || !blockedSenders.includes(m.senderName))
                    .slice(-30)
                    .map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg px-2 py-1 leading-snug break-words flex items-start justify-between gap-1.5 ${
                          m.kind === 'kill'
                            ? 'bg-rose-950/60 border border-rose-500/40 text-rose-200 font-bold'
                            : m.kind === 'system'
                              ? 'bg-cyan-950/45 text-cyan-200/90 italic'
                              : 'bg-slate-800/70 text-slate-100'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          {m.kind === 'chat' && (
                            <span className="font-black mr-1.5" style={{ color: m.avatarColor }}>
                              {m.senderName}:
                            </span>
                          )}
                          <span>{m.text}</span>
                        </div>
                        {m.kind === 'chat' && (
                          <button
                            type="button"
                            onClick={() => {
                              setBlockedSenders((prev) => {
                                if (prev.includes(m.senderName)) return prev;
                                const next = [...prev, m.senderName].slice(-50);
                                try {
                                  localStorage.setItem(
                                    'kathmandu_blocked_chat_v1',
                                    JSON.stringify(next)
                                  );
                                } catch {
                                  // ignore
                                }
                                return next;
                              });
                            }}
                            title={`Mute / Block ${m.senderName}`}
                            aria-label={`Block ${m.senderName}`}
                            className="p-0.5 rounded text-slate-400 hover:text-rose-300 hover:bg-rose-950/60 cursor-pointer shrink-0"
                          >
                            <Ban className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))
                )}
              </div>

              {/* Quick Nepali Emotes */}
              <div className="px-2 py-1.5 bg-[#0d1527] border-t border-slate-800 flex items-center gap-1 overflow-x-auto touch-auto shrink-0">
                {QUICK_NEPALI_EMOTES.map((em) => (
                  <button
                    key={em.label}
                    type="button"
                    onClick={() => onSendChat(em.text)}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-[10px] font-bold text-cyan-100 whitespace-nowrap cursor-pointer shrink-0"
                  >
                    {em.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  if (!chatInput.trim()) return;
                  onSendChat(chatInput);
                  setChatInput('');
                }}
                className="p-2 bg-[#0b1120] border-t border-slate-800 flex items-center gap-1.5 shrink-0"
              >
                <input
                  type="text"
                  maxLength={160}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="मेसेज लेख्नुहोस्..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#050912] border border-cyan-500/45 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 select-text touch-auto"
                />
                <button
                  type="submit"
                  aria-label="Send chat message"
                  className="p-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

          {/* GTA VICE CITY STYLE CHEAT CODES CONSOLE MODAL */}
          {cheatsOpen && (
            <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-3 sm:p-4">
              <div className="w-full max-w-2xl max-h-[90%] rounded-2xl border-2 border-fuchsia-400/80 bg-[#0b101d] shadow-[0_24px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden text-slate-100">
                <div className="px-4 py-3 bg-[#14192d] border-b border-fuchsia-500/35 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl leading-none">🎮</span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-fuchsia-300">
                        KATHMANDU VICE · CHEAT TERMINAL
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-white truncate">
                        GTA Vice City Cheat Codes · चिट कोडहरू
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCheatsOpen(false)}
                    aria-label="Close cheat console"
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Manual Code Input Form */}
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    if (!cheatInput.trim()) return;
                    const ok = executeCheatCode(cheatInput);
                    if (ok) {
                      setCheatInput('');
                    }
                  }}
                  className="px-4 py-3 bg-[#0f1526] border-b border-slate-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={cheatInput}
                    onChange={(e) => setCheatInput(e.target.value.toUpperCase())}
                    placeholder="Type code (ASPIRINE, LEAVEMEALONE, HESOYAM, PANZER)..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#070b14] border border-fuchsia-500/50 text-xs sm:text-sm font-mono-tabular font-bold text-cyan-200 placeholder:text-slate-500 focus:outline-none focus:border-fuchsia-400 select-text touch-auto"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-600 hover:brightness-110 text-white text-xs sm:text-sm font-black border border-fuchsia-200/70 cursor-pointer shrink-0"
                  >
                    Activate
                  </button>
                </form>

                {/* Quick-Tap Cheat List */}
                <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto overscroll-contain touch-auto">
                  {GTA_CHEAT_CODES.map((entry) => (
                    <button
                      key={entry.code}
                      type="button"
                      onClick={() => {
                        executeCheatCode(entry.code);
                      }}
                      className="text-left rounded-xl border border-slate-700/85 bg-[#12192b] hover:bg-[#1a2238] hover:border-fuchsia-400/75 p-2.5 flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xl leading-none shrink-0">{entry.icon}</span>
                        <div className="min-w-0">
                          <div className="text-xs font-black font-mono-tabular text-fuchsia-300 tracking-wide truncate">
                            {entry.code}
                          </div>
                          <div className="text-[11px] font-bold text-white truncate">
                            {entry.label}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {entry.nepaliLabel}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-fuchsia-950/80 border border-fuchsia-500/50 text-[10px] font-extrabold text-fuchsia-200 shrink-0">
                        USE
                      </span>
                    </button>
                  ))}
                </div>

                <div className="px-4 py-2 bg-[#14192d] border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-300">
                  <span>💡 Tip: खेलिरहेकै बेला सिधै किबोर्डमा कोड टाइप गर्दा पनि चल्छ!</span>
                  <button
                    type="button"
                    onClick={() => setCheatsOpen(false)}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold border border-slate-600 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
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
              तपाईँ सडकमै ढल्नुभयो! अब फेरि काठमाडौँ सिटीमा खेल्नुहोस्।
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onStreetRestartGame?.()}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 active:scale-95 text-white font-extrabold text-sm border border-red-200 shadow-lg cursor-pointer"
              >
                🔄 फेरि खेल्नुहोस् · Respawn at Home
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

      {/* PRE-GAMEPLAY 3D GRAPHICS & SHADER WARM-UP LOADING OVERLAY */}
      {!loadState.dismissed && (
        <div
          aria-busy={!loadState.ready}
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090d16] px-6 text-[#f8fafc] transition-opacity duration-250 ${
            loadState.ready ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-cyan-500/65 bg-gradient-to-b from-[#131c2e] via-[#0d1424] to-[#080d18] p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/70 bg-cyan-950/60 shadow-inner">
              <svg width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden="true">
                <path
                  d="M6 21L20 9L34 21V34H24V24H16V34H6V21Z"
                  fill="#0ea5e9"
                  stroke="#bae6fd"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <rect x="9" y="23" width="4" height="4" rx="0.8" fill="#fef08a" />
                <rect x="27" y="23" width="4" height="4" rx="0.8" fill="#fef08a" />
              </svg>
            </div>

            <div className="text-center">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-cyan-400">
                KATHMANDU CITY 3D
              </div>
              <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-tight text-white">
                काठमाडौँ सिटी लोड हुँदैछ...
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm font-medium text-cyan-200/90">
                {loadState.label}
              </p>
            </div>

            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold font-mono-tabular">
                <span className="text-cyan-300/85">3D Graphics &amp; Shaders</span>
                <span className="text-cyan-300">{Math.round(loadState.progress)}%</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full border border-cyan-800/80 bg-[#04070e] p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-sky-400 to-emerald-400 transition-all duration-200"
                  style={{ width: `${Math.max(4, Math.min(100, loadState.progress))}%` }}
                />
              </div>
            </div>

            <div className="mt-4 text-center text-[11px] text-cyan-200/65">
              तपाईँको घर, सडक, हिमाल, पुलिस र गाडीहरू स्मूथ चल्न ग्राफिक्स तयार हुँदैछ
            </div>
          </div>
        </div>
      )}

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d16] px-6 text-[#f8fafc]">
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-500/75 bg-gradient-to-b from-[#1e1b2e] via-[#121322] to-[#0a0c15] p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
            <div className="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/70 bg-amber-950/60 text-2xl">
              ⚠️
            </div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-400">
              WEBGL GRAPHICS RECOVERY
            </div>
            <h2 className="mt-1 text-xl font-black text-white">
              3D ग्राफिक्स सुरु गर्न सकिएन
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
              {webglError}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setEngineMountKey((k) => k + 1)}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 active:scale-95 text-white font-extrabold text-sm border border-amber-200 cursor-pointer"
              >
                🔄 पुन: प्रयास गर्नुहोस् · Retry 3D City
              </button>
              <button
                type="button"
                onClick={() => onStreetExitToMenu?.()}
                className="w-full py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm border border-slate-600 cursor-pointer"
              >
                🏠 मुख्य मेनु · Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
