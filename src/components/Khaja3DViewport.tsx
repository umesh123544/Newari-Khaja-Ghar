import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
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
  NewariKhaja3DEngine,
  type ClickAction,
  type StreetHudSnapshot,
} from '../three/NewariKhaja3DEngine';
import { getHomeRoomLabel } from '../three/heroHomeHouse';
import { nepaliAudio, type NepaliSubtitleEvent } from '../audio/nepaliAudio';
import { StreetAreaMap } from './StreetAreaMap';

export interface ActionToast3D {
  id: number;
  text: string;
  tone: 'gold' | 'green' | 'amber';
}

interface Khaja3DViewportProps {
  weather: WeatherType;
  actionToast?: ActionToast3D | null;
  resetSignal?: number;
  teleportHomeSignal?: number;
  graphics: GraphicsSettings;
  touchControls: TouchControlSettings;
  onTick: (dt: number) => void;
  onStreetCashEarned?: (amount: number, reason: string) => void;
  onStreetGameOverChange?: (isGameOver: boolean) => void;
  onStreetRestartGame?: () => void;
  onStreetExitToMenu?: () => void;
  onSceneReadyChange?: (ready: boolean) => void;
}

const DEFAULT_STREET_HUD: StreetHudSnapshot = {
  hp: 100,
  maxHp: 100,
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
  comboHits: 0,
  speedKmh: 0,
  altitudeM: 0,
  eventText: null,
  eventId: 0,
  streetName: '🏠 Home Hall · बैठक कोठा',
  isGameOver: false,
  heroHurtAt: 0,
  radar: {
    heroX: -1.9,
    heroZ: 2.3,
    heroRotY: Math.PI * 0.92,
    vehicles: [],
    npcs: [],
    policeChopper: null,
  },
};

export function Khaja3DViewport({
  weather,
  actionToast = null,
  resetSignal = 0,
  teleportHomeSignal = 0,
  graphics,
  touchControls,
  onTick,
  onStreetCashEarned,
  onStreetGameOverChange,
  onStreetRestartGame,
  onStreetExitToMenu,
  onSceneReadyChange,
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
  const [streetHud, setStreetHud] = useState<StreetHudSnapshot>(DEFAULT_STREET_HUD);
  const [streetMapOpen, setStreetMapOpen] = useState(false);
  const [bloodFlash, setBloodFlash] = useState(false);
  const [activeSubtitle, setActiveSubtitle] = useState<NepaliSubtitleEvent | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyEngagedUi, setJoyEngagedUi] = useState(false);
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
  const joyMaxRRef = useRef<number>(28);
  const keysDownRef = useRef(new Set<string>());
  const joyVecRef = useRef({ x: 0, y: 0 });
  const brakeHeldRef = useRef(false);
  const brakePointerRef = useRef<number | null>(null);
  const steerLeftRef = useRef<number | null>(null);
  const steerRightRef = useRef<number | null>(null);
  const gasRef = useRef<number | null>(null);

  const onTickRef = useRef(onTick);
  const onStreetCashRef = useRef(onStreetCashEarned);
  const onStreetGameOverRef = useRef(onStreetGameOverChange);
  const onSceneReadyRef = useRef(onSceneReadyChange);
  const lastGameOverRef = useRef(false);
  const lastHurtAtRef = useRef(0);
  onTickRef.current = onTick;
  onStreetCashRef.current = onStreetCashEarned;
  onStreetGameOverRef.current = onStreetGameOverChange;
  onSceneReadyRef.current = onSceneReadyChange;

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

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const handleSceneAction = (action: ClickAction) => {
      if (action.type === 'dog') {
        engine.triggerDogBark(true);
      } else if (action.type === 'stray_dog') {
        engine.triggerStrayDog(true, true);
      } else if (action.type === 'stray_cat') {
        engine.triggerStrayCat(true, true);
      }
    };

    const engine = new NewariKhaja3DEngine(
      el,
      handleSceneAction,
      (dt) => {
        onTickRef.current(dt);
      },
      (snap) => {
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
      initialSensitivityRef.current
    );
    engineRef.current = engine;

    return () => {
      onSceneReadyRef.current?.(false);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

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
    setJoyKnob({ x: 0, y: 0 });
    setJoyEngagedUi(false);
    setBrakeHeldUi(false);
    setStreetMapOpen(false);
    setBloodFlash(false);
    lastHurtAtRef.current = 0;
    lastGameOverRef.current = false;
    engineRef.current?.resetStreetSandbox();
    const snap = engineRef.current?.getStreetSnapshot();
    if (snap) setStreetHud(snap);
  }, [resetSignal, clearSteerAndGasButtons]);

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

  // Direct Open-World Keyboard Controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      nepaliAudio.unlock();
      if (streetHud.isGameOver) return;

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
  }, [streetHud.isGameOver, streetMapOpen, pushCombinedStreetInput, clearSteerAndGasButtons]);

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

      {/* LIVE NEPALI AI VOICE DIALOGUE SUBTITLE BAR */}
      {activeSubtitle && !streetHud.isGameOver && (
        <div
          key={activeSubtitle.id}
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-16 sm:bottom-6 z-30 max-w-[90vw] sm:max-w-lg px-3.5 py-2 rounded-xl bg-[#0b101b]/90 border border-amber-400/75 text-center shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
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

          {/* Top-Right Kathmandu City HP, Wanted Stars & Camera Cluster */}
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

          {/* Desktop Quick Prompt for Bedroom Rest / Kitchen Snack / Bank Loot */}
          {!showTouchHud && !streetHud.isDriving && streetHud.homeInteractKind !== null && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerHomeInteraction()}
              className="pointer-events-auto fixed bottom-6 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border-2 border-emerald-200 text-xs sm:text-sm font-extrabold shadow-xl cursor-pointer animate-bounce"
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
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-[#261404] border-white animate-bounce'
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
                      const isCssRotated =
                        typeof window !== 'undefined' &&
                        typeof window.matchMedia === 'function' &&
                        window.matchMedia('(max-width: 900px) and (orientation: portrait)').matches;
                      const dx = isCssRotated ? dsy : dsx;
                      const dy = isCssRotated ? -dsx : dsy;
                      const maxR = joyMaxRRef.current;
                      const dist = Math.hypot(dx, dy);
                      if (dist > 3) {
                        const clamped = Math.min(maxR, dist);
                        const nx = (dx / dist) * (clamped / maxR);
                        const ny = -(dy / dist) * (clamped / maxR);
                        joyVecRef.current = { x: nx, y: ny };
                        setJoyKnob({ x: nx * 28, y: -ny * 28 });
                        pushCombinedStreetInput();
                      }
                    }}
                    onPointerMove={(e) => {
                      if (joyActiveRef.current !== e.pointerId) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const dsx = e.clientX - joyCenterRef.current.x;
                      const dsy = e.clientY - joyCenterRef.current.y;
                      const isCssRotated =
                        typeof window !== 'undefined' &&
                        typeof window.matchMedia === 'function' &&
                        window.matchMedia('(max-width: 900px) and (orientation: portrait)').matches;
                      const dx = isCssRotated ? dsy : dsx;
                      const dy = isCssRotated ? -dsx : dsy;
                      const maxR = joyMaxRRef.current;
                      const dist = Math.hypot(dx, dy);
                      const clamped = Math.min(maxR, dist);
                      const nx = dist > 2 ? (dx / dist) * (clamped / maxR) : 0;
                      const ny = dist > 2 ? -(dy / dist) * (clamped / maxR) : 0;
                      joyVecRef.current = { x: nx, y: ny };
                      setJoyKnob({ x: nx * 28, y: -ny * 28 });
                      pushCombinedStreetInput();
                    }}
                    onPointerUp={(e) => {
                      if (joyActiveRef.current !== e.pointerId) return;
                      e.preventDefault();
                      joyActiveRef.current = null;
                      joyVecRef.current = { x: 0, y: 0 };
                      setJoyKnob({ x: 0, y: 0 });
                      setJoyEngagedUi(false);
                      pushCombinedStreetInput();
                    }}
                    onPointerCancel={(e) => {
                      if (joyActiveRef.current !== null && joyActiveRef.current !== e.pointerId) return;
                      joyActiveRef.current = null;
                      joyVecRef.current = { x: 0, y: 0 };
                      setJoyKnob({ x: 0, y: 0 });
                      setJoyEngagedUi(false);
                      pushCombinedStreetInput();
                    }}
                    onLostPointerCapture={() => {
                      joyActiveRef.current = null;
                      joyVecRef.current = { x: 0, y: 0 };
                      setJoyKnob({ x: 0, y: 0 });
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
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-cyan-400 to-pink-500 border-2 border-white shadow-lg pointer-events-none ${
                        joyEngagedUi ? 'scale-105' : ''
                      }`}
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
                {streetHud.isDriving
                  ? streetHud.drivingVehicle === 'police_car'
                    ? '🚨 Siren'
                    : '📢 Horn'
                  : '👊 Fight'}
              </button>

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
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 border-cyan-100 animate-pulse'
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
                  className="pointer-events-auto fixed z-20 min-h-[42px] px-3 py-1.5 rounded-lg text-xs font-extrabold border shadow-lg cursor-pointer whitespace-nowrap touch-none select-none bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-200 ring-2 ring-emerald-300 animate-bounce"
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
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-[#261404] border-white ring-2 ring-amber-300 animate-bounce'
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

              {/* 5. Brake / Reverse Pedal when driving */}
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
    </div>
  );
}
