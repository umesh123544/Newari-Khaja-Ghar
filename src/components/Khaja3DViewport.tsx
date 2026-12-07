import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Flame,
  RotateCcw,
  Trash2,
  Utensils,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DISHES,
  INGREDIENTS,
  type CustomerArchetypeId,
  type DecorId,
  type DishId,
  type EquipmentId,
  type IngredientId,
  type WeatherType,
} from '../game/data';
import {
  NewariKhaja3DEngine,
  type ClickAction,
  type EngineSceneSync,
  type ProjectedPoint,
} from '../three/NewariKhaja3DEngine';
import { DishIllustration } from './DishIllustration';
import { GallaModal } from './GallaModal';
import { IngredientIllustration } from './IngredientIllustration';
import type { RupeeDenomination } from './NepaliNote';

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
}

export interface ReadyPlate3D {
  id: string;
  dishId: DishId;
}

interface VisualRecipePreview {
  id: number;
  dishId: DishId;
  fromHover?: boolean;
}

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
  onTick: (dt: number) => void;
  on3DAction: (action: ClickAction) => void;
  onStartDishOnStation: (dishId: DishId) => void;
  onAddChangeNote: (val: RupeeDenomination) => void;
  onRemoveChangeNote: (index: number) => void;
  onResetChangeNotes: () => void;
  onAutoFillChange: () => void;
  onCompleteCashTransaction: () => void;
  onCloseGallaDrawer: () => void;
}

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
  onTick,
  on3DAction,
  onStartDishOnStation,
  onAddChangeNote,
  onRemoveChangeNote,
  onResetChangeNotes,
  onAutoFillChange,
  onCompleteCashTransaction,
  onCloseGallaDrawer,
}: Khaja3DViewportProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<NewariKhaja3DEngine | null>(null);
  const [projected, setProjected] = useState<Record<string, ProjectedPoint>>({});
  const [mobileCookOpen, setMobileCookOpen] = useState(false);
  const [previewDish, setPreviewDish] = useState<VisualRecipePreview | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  const onTickRef = useRef(onTick);
  const onActionRef = useRef(on3DAction);
  const stationsRef = useRef(stations);
  onTickRef.current = onTick;
  onActionRef.current = on3DAction;
  stationsRef.current = stations;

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
        setProjected(proj);
      }
    );
    engineRef.current = engine;

    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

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

  const visibleIngredients = INGREDIENTS.filter(
    (ing) => !ing.unlockWithDish || unlockedDishes.includes(ing.unlockWithDish)
  );

  // Determine which dish recipe strip should be shown at bottom-center so player sees needed ingredients
  const firstWaitingOrder = customers
    .find((c) => c.phase === 'ordering')
    ?.orders.find((o) => !o.served);
  const recipeGuideStation = inProgressStation ?? null;
  const recipeGuideDishId: DishId | null =
    previewDish?.dishId ??
    recipeGuideStation?.targetDishId ??
    activeStation?.targetDishId ??
    firstWaitingOrder?.dishId ??
    null;
  const recipeGuideDish = recipeGuideDishId
    ? DISHES.find((d) => d.id === recipeGuideDishId) ?? null
    : null;
  const recipeAddedList: IngredientId[] =
    recipeGuideDish &&
    recipeGuideStation?.targetDishId === recipeGuideDish.id
      ? recipeGuideStation.addedIngredients
      : [];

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

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1a120d] touch-none">
      {/* ISOLATED 3D WEBGL CANVAS CONTAINER */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full touch-none" />

      {/* PROJECTED 3D SCENE OVERLAYS (Zero backdrop-filter, zero text!) */}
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

        {/* 1. Small, Clear Customer Order Bubble (replaces floating emoji; face shows expression) */}
        {customers.map((c) => {
          if (c.phase !== 'ordering') return null;
          const pt = projected[`cust_${c.instanceId}`];
          if (!pt || !pt.visible) return null;

          const unservedCounts = new Map<DishId, number>();
          for (const o of c.orders) {
            if (!o.served) {
              unservedCounts.set(o.dishId, (unservedCounts.get(o.dishId) ?? 0) + 1);
            }
          }
          const orderEntries = Array.from(unservedCounts.entries());
          if (orderEntries.length === 0) return null;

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
              style={{ left: `${pt.x}px`, top: `${Math.max(58, pt.y)}px` }}
            >
              <div className="min-w-[66px] max-w-[118px] rounded-md bg-[#fffdf6]/95 text-[#2a1608] border border-[#b45309]/75 shadow-md overflow-hidden">
                <div className="flex flex-col gap-0.5 p-0.5">
                  {orderEntries.map(([dishId, count]) => {
                    const dish = DISHES.find((d) => d.id === dishId);
                    if (!dish) return null;
                    const isReady = readyTray.some((p) => p.dishId === dishId);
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
                        className={`w-full flex items-center gap-1 px-1 py-0.5 rounded text-left cursor-pointer transition-colors ${
                          isReady
                            ? 'bg-emerald-100/95 hover:bg-emerald-200/90 text-emerald-950'
                            : 'hover:bg-amber-100/70 text-[#2a1608]'
                        }`}
                      >
                        <DishIllustration dishId={dishId} className="w-3.5 h-3.5 shrink-0" />
                        <span className="text-[9px] sm:text-[10px] font-bold leading-tight truncate">
                          {count > 1 ? `${count}× ` : ''}
                          {dish.romanName}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="h-[2.5px] w-full bg-stone-300/90">
                  <div
                    className={`h-full transition-all duration-150 ${patienceBarColor}`}
                    style={{ width: `${Math.round(patienceRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}

        {/* 1b. Cash Collect Pill on Counter when Customer is Paying */}
        {customers.map((c) => {
          if (c.phase !== 'paying') return null;
          const pt = projected[`cust_cash_${c.instanceId}`];
          if (!pt || !pt.visible) return null;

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
              style={{ left: `${pt.x}px`, top: `${Math.max(84, pt.y)}px` }}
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
                        ? `${Math.round(stations[0].cookProgress * 100)}%`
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
                    ? `${Math.round(stations[1].cookProgress * 100)}%`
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
                    ? `${Math.round(stations[2].cookProgress * 100)}%`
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

        {/* 4. Clear Named Ingredient Labels on Counter Bowls (needed items highlighted in warm amber) */}
        {visibleIngredients.map((ing) => {
          const pt = projected[`ing_${ing.id}`];
          if (!pt || !pt.visible) return null;
          const isNeeded = highlightedIngredients.has(ing.id);
          return (
            <button
              key={ing.id}
              type="button"
              title={`${ing.name} · ${ing.nepaliName} (${ing.hotkey})`}
              aria-label={`Add ${ing.name}`}
              onClick={() => onActionRef.current({ type: 'ingredient', id: ing.id })}
              className={`pointer-events-auto absolute -translate-x-1/2 px-1.5 py-0.5 rounded-md border text-[9px] sm:text-[10px] font-bold leading-none whitespace-nowrap shadow cursor-pointer transition-transform active:scale-95 ${
                isNeeded
                  ? 'bg-amber-400 hover:bg-amber-300 text-[#2b1406] border-white ring-2 ring-amber-300/80 z-10'
                  : 'bg-[#1c120d]/90 hover:bg-[#2c1d15] text-amber-100/90 border-amber-800/65'
              }`}
              style={{ left: `${pt.x}px`, top: `${pt.y + 2}px` }}
            >
              {ing.name}
            </button>
          );
        })}

        {/* 5. Ready Plate / Tray Quick-Serve Buttons cleanly positioned ABOVE the tray */}
        {trayPos && trayPos.visible && readyTray.length > 0 && (
          <div
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full flex flex-wrap justify-center items-center gap-2 max-w-[260px]"
            style={{ left: `${trayPos.x}px`, top: `${Math.max(88, trayPos.y - 6)}px` }}
          >
            {readyTray.map((plate) => {
              const waitingCust = customers.find(
                (c) =>
                  c.phase === 'ordering' &&
                  c.orders.some((o) => !o.served && o.dishId === plate.dishId)
              );
              return (
                <button
                  key={plate.id}
                  aria-label="Serve dish"
                  onClick={() => onActionRef.current({ type: 'ready_plate', plateId: plate.id })}
                  className={`min-h-[32px] px-2.5 py-1 rounded-full text-white text-[11px] font-bold border shadow cursor-pointer flex items-center gap-1.5 ${
                    waitingCust
                      ? 'bg-emerald-600 hover:bg-emerald-500 border-white ring-2 ring-emerald-300'
                      : 'bg-emerald-800 hover:bg-emerald-700 border-emerald-300'
                  }`}
                >
                  <DishIllustration dishId={plate.dishId} className="w-5 h-5 shrink-0" />
                  {waitingCust && <Utensils className="w-3.5 h-3.5 shrink-0" />}
                </button>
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

      {/* COORDINATED BOTTOM DOCK: Menu (Left) + Clear Named Recipe Board (Center) + Camera Controls (Right) */}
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

        {/* CENTER: CLEAR NAMED RECIPE GUIDE BOARD */}
        <div className="flex-1 flex justify-center min-w-0">
          {recipeGuideDish && !activePayingCustomer && (
            <div className="pointer-events-auto flex flex-col gap-1 px-2.5 py-1.5 rounded-xl bg-[#1c120d]/95 border border-amber-600/75 shadow-xl max-w-full overflow-x-auto">
              <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-bold text-amber-200 whitespace-nowrap border-b border-amber-800/60 pb-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <DishIllustration dishId={recipeGuideDish.id} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span className="text-[#fff8ed] truncate">{recipeGuideDish.romanName}</span>
                  <span className="hidden sm:inline text-amber-300/80 font-normal">·</span>
                  <span className="hidden sm:inline text-amber-300/90 font-semibold truncate">
                    {recipeGuideDish.nepaliName}
                  </span>
                </div>
                <span className="text-[9px] sm:text-[10px] font-semibold text-amber-300/90 shrink-0">
                  {recipeGuideDish.needsHeat ? '🔥 Stove Cook' : '🍽️ No Heat'}
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5">
                {recipeGuideDish.recipe.map((ingId, idx) => {
                  const ing = INGREDIENTS.find((item) => item.id === ingId);
                  if (!ing) return null;
                  const added = recipeAddedList.includes(ingId);
                  return (
                    <div key={`${recipeGuideDish.id}-${ingId}-${idx}`} className="flex items-center gap-1 shrink-0">
                      {idx > 0 && (
                        <span className="text-amber-400/80 text-[10px] font-extrabold">+</span>
                      )}
                      <button
                        type="button"
                        title={`${ing.name} (${ing.nepaliName})`}
                        aria-label={`Add ${ing.name}`}
                        onClick={() => onActionRef.current({ type: 'ingredient', id: ingId })}
                        className={`relative flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md border transition-transform active:scale-95 cursor-pointer shrink-0 ${
                          added
                            ? 'bg-emerald-900/80 border-emerald-400 text-emerald-100'
                            : 'bg-[#2c1d15] hover:bg-[#3f2a1e] border-amber-400/80 text-[#fff8ed] ring-1 ring-amber-300/40'
                        }`}
                      >
                        <IngredientIllustration
                          ingredientId={ingId}
                          className="w-4 h-4 sm:w-5 sm:h-5 shrink-0"
                        />
                        <span className="text-[9px] sm:text-[10px] font-bold leading-none whitespace-nowrap">
                          {ing.name}
                        </span>
                        {added && (
                          <span className="w-3 h-3 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2 h-2 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}

                {recipeGuideDish.needsHeat && (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-amber-400/80 text-[10px] font-extrabold">+</span>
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
                      <span>{flameOn ? 'Flame ✓' : 'Turn On'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: 360° CAMERA ZOOM & RESET VIEW CONTROLS */}
        <div className="pointer-events-auto flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#1c120d]/92 border border-amber-800/60 shadow-lg shrink-0">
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

      {/* TEXT-FREE VISUAL GALLA MODAL */}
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
          onClose={onCloseGallaDrawer}
        />
      )}
    </div>
  );
}
