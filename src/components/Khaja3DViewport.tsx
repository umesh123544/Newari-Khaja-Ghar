import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DISHES,
  GALLA_DENOMINATIONS,
  INGREDIENTS,
  type CustomerArchetypeId,
  type DecorId,
  type DishId,
  type EquipmentId,
  type IngredientId,
} from '../game/data';
import {
  NewariKhaja3DEngine,
  type ClickAction,
  type EngineSceneSync,
  type ProjectedPoint,
} from '../three/NewariKhaja3DEngine';
import { DishIllustration } from './DishIllustration';
import { NepaliNote, type RupeeDenomination } from './NepaliNote';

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

interface Khaja3DViewportProps {
  flameOn: boolean;
  panOnStove: boolean;
  unlockedDishes: DishId[];
  ownedDecor: DecorId[];
  ownedEquipment: EquipmentId[];
  priceMultiplier: number;
  drinkBonusRs: number;
  maxCustomers: number;
  stations: PrepStation3D[];
  selectedStationIndex: number;
  readyTray: ReadyPlate3D[];
  customers: ActiveCustomer3D[];
  activePayingCustomerId: string | null;
  changeGivenNotes: RupeeDenomination[];
  guideText: string;
  onTick: (dt: number) => void;
  on3DAction: (action: ClickAction) => void;
  onStartDishOnStation: (dishId: DishId) => void;
  onAddChangeNote: (val: RupeeDenomination) => void;
  onResetChangeNotes: () => void;
  onCompleteCashTransaction: () => void;
  onCloseGallaDrawer: () => void;
}

export function Khaja3DViewport({
  flameOn,
  panOnStove,
  unlockedDishes,
  ownedDecor,
  ownedEquipment,
  priceMultiplier,
  drinkBonusRs,
  maxCustomers,
  stations,
  selectedStationIndex,
  readyTray,
  customers,
  activePayingCustomerId,
  changeGivenNotes,
  guideText,
  onTick,
  on3DAction,
  onStartDishOnStation,
  onAddChangeNote,
  onResetChangeNotes,
  onCompleteCashTransaction,
  onCloseGallaDrawer,
}: Khaja3DViewportProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<NewariKhaja3DEngine | null>(null);
  const [projected, setProjected] = useState<Record<string, ProjectedPoint>>({});

  // Keep latest callbacks in refs so WebGL canvas is mounted ONCE
  const onTickRef = useRef(onTick);
  const onActionRef = useRef(on3DAction);
  onTickRef.current = onTick;
  onActionRef.current = on3DAction;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new NewariKhaja3DEngine(
      el,
      (action) => onActionRef.current(action),
      (dt, proj) => {
        onTickRef.current(dt);
        setProjected(proj);
      }
    );
    engineRef.current = engine;

    return () => {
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
  } else if (panOnStove) {
    const firstWaiting = customers.find((c) => c.phase === 'ordering');
    const firstOrder = firstWaiting?.orders.find((o) => !o.served);
    const dishDef = firstOrder ? DISHES.find((d) => d.id === firstOrder.dishId) : null;
    if (dishDef) {
      dishDef.recipe.forEach((id) => highlightedIngredients.add(id));
    }
  }

  const readyDishIds = new Set(readyTray.map((p) => p.dishId));

  const activePayingCustomer =
    customers.find(
      (c) => c.phase === 'paying' && c.instanceId === activePayingCustomerId
    ) ?? null;
  const changeDue = activePayingCustomer
    ? Math.max(0, activePayingCustomer.paidTotal - activePayingCustomer.billAmount)
    : 0;
  const changeSelectedTotal = changeGivenNotes.reduce((a, b) => a + b, 0);
  const changeExactMatch = activePayingCustomer ? changeSelectedTotal === changeDue : false;

  const visibleIngredients = INGREDIENTS.filter(
    (ing) => !ing.unlockWithDish || unlockedDishes.includes(ing.unlockWithDish)
  );

  const stovePos = projected['station_0'];
  const boardPos = projected['station_1'];
  const bhadhaPos = projected['bhadha_stand'];
  const flamePos = projected['flame'];
  const trayPos = projected['tray'];
  const trayPlatePos = projected['tray_plate'];
  const gallaPos = projected['galla'];
  const khataPos = projected['khata'];
  const radioPos = projected['radio'];
  const dustbinPos = projected['dustbin'];
  const bucketPos = projected['bucket'];

  // Compute exact bouncing arrow target so player never gets confused about what to click next
  let arrowTarget: { pt: ProjectedPoint; label: string; yOffset: number } | null = null;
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

  if (activePayingCustomer) {
    // Keep 3D arrow hidden while Galla Change Drawer is open
    arrowTarget = null;
  } else if (payingWaiting) {
    const cashPt = projected[`cust_cash_${payingWaiting.instanceId}`];
    if (cashPt?.visible) {
      arrowTarget = { pt: cashPt, label: '💵 पैसा लिनुस्!', yOffset: -18 };
    } else if (gallaPos?.visible) {
      arrowTarget = { pt: gallaPos, label: '💵 पैसा लिनुस्!', yOffset: -36 };
    }
  } else if (readyMatchPlate && servingCustomer) {
    const plateTargetPt = trayPlatePos?.visible ? trayPlatePos : trayPos;
    if (plateTargetPt?.visible) {
      arrowTarget = {
        pt: plateTargetPt,
        label: `🍽️ प्लेटमा Click गरी ${servingCustomer.nepaliName} लाई दिनुस्!`,
        yOffset: -26,
      };
    }
  } else if (!panOnStove && bhadhaPos?.visible) {
    arrowTarget = { pt: bhadhaPos, label: 'भाँडा राख्नुस्', yOffset: -44 };
  } else if (cookingStation && !flameOn && flamePos?.visible) {
    arrowTarget = { pt: flamePos, label: 'आगो ON!', yOffset: -24 };
  } else if (inProgressStation?.targetDishId) {
    const def = DISHES.find((d) => d.id === inProgressStation.targetDishId);
    const nextIngId = def?.recipe.find(
      (id) => !inProgressStation.addedIngredients.includes(id)
    );
    const ingPt = nextIngId ? projected[`ing_${nextIngId}`] : undefined;
    if (ingPt?.visible) {
      arrowTarget = { pt: ingPt, label: 'यही थिच्नुस्', yOffset: -44 };
    }
  } else {
    const firstWaiting = customers.find((c) => c.phase === 'ordering');
    const firstOrder = firstWaiting?.orders.find((o) => !o.served);
    const firstDish = firstOrder ? DISHES.find((d) => d.id === firstOrder.dishId) : null;
    if (firstDish) {
      if (firstDish.needsHeat && !panOnStove && bhadhaPos?.visible) {
        arrowTarget = { pt: bhadhaPos, label: 'भाँडा राख्नुस्', yOffset: -44 };
      } else {
        const firstIngId = firstDish.recipe[0];
        const ingPt = firstIngId ? projected[`ing_${firstIngId}`] : undefined;
        if (ingPt?.visible) {
          arrowTarget = { pt: ingPt, label: 'पहिले यो थिच्नुस्', yOffset: -44 };
        }
      }
    }
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1a120d]">
      {/* ISOLATED 3D WEBGL CANVAS CONTAINER */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* TOP-CENTER GUIDED PROMPT BANNER (Matches reference layout) */}
      <div className="pointer-events-none fixed top-3 left-1/2 -translate-x-1/2 z-20 max-w-xl px-4">
        <div className="px-4 py-1.5 rounded-lg bg-[#f6d365] text-[#2a1a0e] border border-[#b45309] shadow-md text-xs sm:text-sm font-semibold text-center whitespace-nowrap">
          {guideText}
        </div>
      </div>

      {/* PROJECTED 3D SCENE OVERLAYS (Zero backdrop-filter!) */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {/* 1. Customer Speech Bubbles above 3D customers */}
        {customers.map((c) => {
          if (c.phase !== 'ordering' && c.phase !== 'paying') return null;
          const pt = projected[`cust_${c.instanceId}`];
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
              style={{ left: `${pt.x}px`, top: `${Math.max(66, pt.y)}px` }}
            >
              <div className="w-52 rounded-lg bg-[#fdf6e7] text-[#1c1512] border-2 border-[#a16207] shadow-lg overflow-hidden">
                <div className="px-2.5 py-0.5 bg-[#b45309] text-amber-50 text-[11px] font-semibold flex items-center justify-between">
                  <span>{c.nepaliName}</span>
                  <span>{c.phase === 'paying' ? `Rs. ${c.paidTotal}` : 'Order'}</span>
                </div>

                {c.phase === 'ordering' ? (
                  <div className="p-2">
                    <p className="text-[11px] font-medium text-stone-800 mb-1.5">
                      &ldquo;Dai, {c.orders.map((o) => DISHES.find((d) => d.id === o.dishId)?.romanName).join(' & ')} dinus na!&rdquo;
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {c.orders.map((order, idx) => {
                        const dish = DISHES.find((d) => d.id === order.dishId)!;
                        const readyMatch = !order.served && readyDishIds.has(order.dishId);
                        const matchingStation = stations.find(
                          (s) => s.targetDishId === order.dishId && !s.ready
                        );
                        return (
                          <div key={`${order.dishId}-${idx}`} className="flex flex-col gap-1">
                            <button
                              onClick={() =>
                                readyMatch
                                  ? onActionRef.current({ type: 'customer', customerId: c.instanceId })
                                  : onStartDishOnStation(order.dishId)
                              }
                              className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                                order.served
                                  ? 'opacity-35 line-through bg-stone-200'
                                  : readyMatch
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-2 ring-emerald-300 animate-pulse'
                                  : 'bg-amber-100 hover:bg-amber-200 text-stone-900'
                              }`}
                            >
                              <span className="flex items-center gap-1">
                                <DishIllustration dishId={order.dishId} className="w-5 h-5" />
                                <span>{dish.romanName}</span>
                              </span>
                              {readyMatch && (
                                <span className="px-1.5 py-0.5 rounded bg-white text-emerald-800 text-[10px] font-bold">
                                  दिनुस्!
                                </span>
                              )}
                            </button>

                            {!order.served && !readyMatch && (
                              <div className="flex flex-wrap items-center gap-1 pl-1">
                                {dish.recipe.map((ingId, stepIdx) => {
                                  const ing = INGREDIENTS.find((x) => x.id === ingId);
                                  const alreadyAdded =
                                    matchingStation?.addedIngredients.includes(ingId) ?? false;
                                  return (
                                    <span
                                      key={`${ingId}-${stepIdx}`}
                                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
                                        alreadyAdded
                                          ? 'bg-emerald-100 text-emerald-800 border-emerald-400 line-through'
                                          : 'bg-amber-50 text-stone-800 border-amber-300'
                                      }`}
                                    >
                                      {alreadyAdded ? '✓' : `${stepIdx + 1}.`} {ing?.nepaliName}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() =>
                      onActionRef.current({ type: 'customer', customerId: c.instanceId })
                    }
                    className="w-full p-2 text-left bg-emerald-50 hover:bg-emerald-100 cursor-pointer"
                  >
                    <p className="text-[11px] font-bold text-emerald-900">
                      💰 Cash: Rs. {c.paidTotal}
                    </p>
                    <p className="text-[10px] font-semibold text-emerald-700">
                      {c.paidTotal > c.billAmount
                        ? `Click here / गल्ला: Return Rs. ${c.paidTotal - c.billAmount}`
                        : 'Click here / गल्ला to collect cash'}
                    </p>
                  </button>
                )}

                <div className="h-1.5 w-full bg-stone-300">
                  <div
                    className={`h-full ${patienceBarColor}`}
                    style={{ width: `${Math.round(patienceRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}

        {/* 2. Stove तातो (Heat/Cook) Vertical Thermometer Gauge */}
        {stovePos && stovePos.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center"
            style={{ left: `${Math.max(26, stovePos.x - 60)}px`, top: `${stovePos.y + 40}px` }}
          >
            <span className="text-[10px] font-bold text-[#fbf6ee] bg-[#2a1a10]/85 px-1.5 rounded mb-0.5">
              तातो
            </span>
            <div className="w-3 h-20 rounded-full bg-[#241812] border border-amber-700/70 p-0.5 flex flex-col justify-end overflow-hidden">
              <div
                className="w-full rounded-full transition-all duration-100"
                style={{
                  height: `${Math.round(
                    (activeStation?.cooking ? activeStation.cookProgress : flameOn ? 0.35 : 0.08) *
                      100
                  )}%`,
                  background: 'linear-gradient(to top, #16a34a, #f59e0b, #dc2626)',
                }}
              />
            </div>
            {activeStation?.targetDishId && (
              <div className="mt-1 px-2 py-0.5 rounded bg-[#1d130e]/90 border border-amber-700/60 text-[10px] text-amber-200 whitespace-nowrap">
                {DISHES.find((d) => d.id === activeStation.targetDishId)?.romanName} (
                {activeStation.addedIngredients.length}/
                {DISHES.find((d) => d.id === activeStation.targetDishId)?.recipe.length})
              </div>
            )}
          </div>
        )}

        {/* 3. Flame Toggle Pill (आगो ON/OFF · F) */}
        {flamePos && flamePos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'toggle_flame' })}
            className={`pointer-events-auto absolute -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shadow cursor-pointer whitespace-nowrap ${
              flameOn
                ? 'bg-orange-600 text-white border-amber-300'
                : 'bg-[#2a1a10]/95 text-amber-100 border-amber-800/70'
            }`}
            style={{ left: `${flamePos.x}px`, top: `${flamePos.y + 4}px` }}
          >
            {flameOn ? 'आगो ON · F' : 'आगो OFF · F'}
          </button>
        )}

        {/* 3b. Clickable Bhadha (Pan) Pill when resting beside Gas Stove */}
        {!panOnStove && bhadhaPos && bhadhaPos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'place_pan' })}
            className="pointer-events-auto absolute -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#140e0b] text-[11px] font-bold border-2 border-white shadow-lg cursor-pointer whitespace-nowrap animate-bounce"
            style={{ left: `${bhadhaPos.x}px`, top: `${bhadhaPos.y}px` }}
          >
            भाँडा · Gas मा राख्नुस्
          </button>
        )}

        {/* 3c. Tapari Prep Board Progress Pill */}
        {boardPos && boardPos.visible && stations[1]?.targetDishId && (
          <div
            className="absolute -translate-x-1/2 px-2 py-0.5 rounded bg-[#1d130e]/90 border border-amber-700/60 text-[10px] text-amber-200 whitespace-nowrap"
            style={{ left: `${boardPos.x}px`, top: `${boardPos.y + 16}px` }}
          >
            {DISHES.find((d) => d.id === stations[1].targetDishId)?.romanName} (
            {stations[1].addedIngredients.length}/
            {DISHES.find((d) => d.id === stations[1].targetDishId)?.recipe.length})
          </div>
        )}

        {/* 4. Ingredient Labels directly under each 3D jar/bowl */}
        {visibleIngredients.map((ing) => {
          const pt = projected[`ing_${ing.id}`];
          if (!pt || !pt.visible) return null;
          const isNeeded = highlightedIngredients.has(ing.id);
          return (
            <button
              key={ing.id}
              onClick={() => onActionRef.current({ type: 'ingredient', id: ing.id })}
              className={`pointer-events-auto absolute -translate-x-1/2 px-2 py-0.5 rounded-full text-[11px] font-semibold border shadow cursor-pointer whitespace-nowrap transition-transform ${
                isNeeded
                  ? 'bg-amber-400 text-[#140e0b] border-white scale-110'
                  : 'bg-[#2a1a10]/90 text-amber-100 border-amber-800/60 hover:bg-[#3c2618]'
              }`}
              style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
            >
              {ing.nepaliName}
            </button>
          );
        })}

        {/* 5. Ready Plate / Tray Label */}
        {trayPos && trayPos.visible && (
          <div
            className="pointer-events-auto absolute -translate-x-1/2 flex flex-wrap justify-center items-center gap-1"
            style={{ left: `${trayPos.x}px`, top: `${trayPos.y + 2}px` }}
          >
            {readyTray.length === 0 ? (
              <span className="px-2 py-0.5 rounded-full bg-[#2a1a10]/85 text-amber-200/85 text-[10px] font-semibold border border-amber-800/50 whitespace-nowrap">
                प्लेट
              </span>
            ) : (
              readyTray.map((plate) => {
                const dish = DISHES.find((d) => d.id === plate.dishId)!;
                const waitingCust = customers.find(
                  (c) =>
                    c.phase === 'ordering' &&
                    c.orders.some((o) => !o.served && o.dishId === plate.dishId)
                );
                return (
                  <button
                    key={plate.id}
                    onClick={() =>
                      onActionRef.current({ type: 'ready_plate', plateId: plate.id })
                    }
                    className={`px-2.5 py-0.5 rounded-full text-white text-[10px] font-bold border shadow cursor-pointer whitespace-nowrap ${
                      waitingCust
                        ? 'bg-emerald-600 hover:bg-emerald-500 border-white ring-2 ring-emerald-300'
                        : 'bg-emerald-800 hover:bg-emerald-700 border-emerald-300'
                    }`}
                  >
                    {waitingCust
                      ? `🍽️ ${dish.romanName} · ${waitingCust.nepaliName} लाई दिनुस्`
                      : `प्लेट: ${dish.romanName}`}
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* 6. Right-side 3D Workbench Object Labels (गल्ला, खाता, रेडियो, फोहोर, धुनु) */}
        {gallaPos && gallaPos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'galla' })}
            className="pointer-events-auto absolute -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#2a1a10]/95 hover:bg-[#3c2618] text-amber-200 text-[11px] font-semibold border border-amber-800/70 shadow cursor-pointer whitespace-nowrap"
            style={{ left: `${gallaPos.x}px`, top: `${gallaPos.y}px` }}
          >
            गल्ला
          </button>
        )}

        {khataPos && khataPos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'khata' })}
            className="pointer-events-auto absolute -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#2a1a10]/95 hover:bg-[#3c2618] text-amber-200 text-[11px] font-semibold border border-amber-800/70 shadow cursor-pointer whitespace-nowrap"
            style={{ left: `${khataPos.x}px`, top: `${khataPos.y}px` }}
          >
            खाता · Shop
          </button>
        )}

        {radioPos && radioPos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'radio' })}
            className="pointer-events-auto absolute -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#2a1a10]/95 hover:bg-[#3c2618] text-amber-200 text-[11px] font-semibold border border-amber-800/70 shadow cursor-pointer whitespace-nowrap"
            style={{ left: `${radioPos.x}px`, top: `${radioPos.y}px` }}
          >
            रेडियो
          </button>
        )}

        {dustbinPos && dustbinPos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'dustbin' })}
            className="pointer-events-auto absolute -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#2a1a10]/95 hover:bg-[#3c2618] text-stone-200 text-[11px] font-semibold border border-amber-800/70 shadow cursor-pointer whitespace-nowrap"
            style={{ left: `${dustbinPos.x}px`, top: `${dustbinPos.y}px` }}
          >
            फोहोर
          </button>
        )}

        {bucketPos && bucketPos.visible && (
          <button
            onClick={() => onActionRef.current({ type: 'bucket' })}
            className="pointer-events-auto absolute -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#2a1a10]/95 hover:bg-[#3c2618] text-sky-200 text-[11px] font-semibold border border-amber-800/70 shadow cursor-pointer whitespace-nowrap"
            style={{ left: `${bucketPos.x}px`, top: `${bucketPos.y}px` }}
          >
            धुनु
          </button>
        )}

        {/* 7. Dynamic Bouncing Golden Guide Arrow over the next exact object to click */}
        {arrowTarget && arrowTarget.pt.visible && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full flex flex-col items-center z-20 animate-bounce"
            style={{
              left: `${arrowTarget.pt.x}px`,
              top: `${Math.max(82, arrowTarget.pt.y + arrowTarget.yOffset)}px`,
            }}
          >
            <span className="px-2 py-0.5 rounded-full bg-[#facc15] text-[#140e0b] text-[10px] font-extrabold border border-[#78350f] shadow-md whitespace-nowrap mb-0.5">
              {arrowTarget.label}
            </span>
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

      {/* QUICK DISH STARTER BAR (Compact Strip at Bottom-Left) */}
      <div className="pointer-events-auto fixed bottom-2 left-2 z-20 flex flex-wrap items-center gap-1 px-2 py-1 rounded-lg bg-[#1c120d]/92 border border-amber-800/60 shadow-lg max-w-[70vw]">
        <span className="text-[10px] font-semibold text-amber-300 mr-0.5">Cook:</span>
        {DISHES.filter((d) => unlockedDishes.includes(d.id)).map((dish) => {
          const isCurrent = activeStation?.targetDishId === dish.id;
          return (
            <button
              key={dish.id}
              onClick={() => onStartDishOnStation(dish.id)}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                isCurrent
                  ? 'bg-amber-600 text-[#140e0b]'
                  : 'bg-[#2c1d15] hover:bg-[#3d291d] text-amber-100 border border-amber-900/50'
              }`}
            >
              <DishIllustration dishId={dish.id} className="w-4 h-4 shrink-0" />
              <span>{dish.romanName}</span>
            </button>
          );
        })}
      </div>

      {/* GALLA CASH & CHANGE DRAWER (Appears when collecting cash from a paying customer) */}
      {activePayingCustomer && (
        <div className="pointer-events-auto fixed bottom-4 right-4 z-30 w-80 rounded-xl bg-[#241811] border-2 border-amber-600/80 p-3.5 text-[#fbf6ee] shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-amber-200">
              गल्ला · Cash &amp; Change
            </h3>
            <button
              onClick={onCloseGallaDrawer}
              className="text-xs text-stone-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="p-2 rounded bg-[#160f0b] border border-amber-900/40 mb-2.5">
            <p className="text-xs text-stone-300 mb-1.5">
              {activePayingCustomer.nepaliName} paid{' '}
              <strong className="font-mono-tabular text-amber-300">
                Rs. {activePayingCustomer.paidTotal}
              </strong>{' '}
              (Bill: Rs. {activePayingCustomer.billAmount})
            </p>
            <div className="flex flex-wrap gap-1">
              {activePayingCustomer.paidNotes.map((val, idx) => (
                <NepaliNote key={`${val}-${idx}`} value={val} compact className="w-16 h-8" />
              ))}
            </div>
          </div>

          {changeDue > 0 ? (
            <>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span>
                  Return Change: <strong className="font-mono-tabular text-amber-300">Rs. {changeDue}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-mono-tabular font-bold ${
                      changeExactMatch ? 'text-emerald-400' : 'text-amber-200'
                    }`}
                  >
                    Rs. {changeSelectedTotal}
                  </span>
                  {changeSelectedTotal > 0 && (
                    <button
                      onClick={onResetChangeNotes}
                      aria-label="Reset change notes"
                      className="p-1 rounded bg-stone-800 hover:bg-stone-700 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                {GALLA_DENOMINATIONS.map((val) => (
                  <button
                    key={val}
                    onClick={() => onAddChangeNote(val)}
                    className="cursor-pointer transition-transform active:scale-95"
                  >
                    <NepaliNote value={val} compact className="w-full h-8" />
                  </button>
                ))}
              </div>

              <button
                onClick={onCompleteCashTransaction}
                disabled={!changeExactMatch}
                className={`w-full py-2 rounded-lg text-xs font-semibold ${
                  changeExactMatch
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer ring-2 ring-emerald-300'
                    : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                }`}
              >
                {changeExactMatch
                  ? `💵 ${activePayingCustomer.nepaliName} लाई रु. ${changeDue} फिर्ता दिनुस् & गल्लामा राख्नुस्`
                  : `रु. ${changeDue - changeSelectedTotal} को नोट थप्नुस्`}
              </button>
            </>
          ) : (
            <button
              onClick={onCompleteCashTransaction}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer ring-2 ring-emerald-300"
            >
              💵 रु. {activePayingCustomer.paidTotal} गल्लामा राख्नुस्
            </button>
          )}
        </div>
      )}
    </div>
  );
}
