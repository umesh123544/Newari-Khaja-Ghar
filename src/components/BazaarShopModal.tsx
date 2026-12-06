import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { X } from 'lucide-react';
import {
  DISHES,
  DECORATIONS,
  EQUIPMENT,
  INGREDIENTS,
  type DishId,
  type DecorId,
  type EquipmentId,
} from '../game/data';
import { DishIllustration } from './DishIllustration';
import { IngredientIllustration } from './IngredientIllustration';
import {
  DecorIllustration,
  EquipmentIllustration,
} from './ShopItemIllustration';

type BazaarTab = 'dishes' | 'decor' | 'equipment';

interface BazaarShopModalProps {
  money: number;
  shopLevel: number;
  shopLevelTitle?: string;
  xpProgressPct: number;
  effectiveXp: number;
  nextTargetXp: number;
  decorScore: number;
  unlockedDishes: DishId[];
  ownedDecor: DecorId[];
  ownedEquipment: EquipmentId[];
  onBuyDish: (id: DishId) => void;
  onBuyDecor: (id: DecorId) => void;
  onBuyEquipment: (id: EquipmentId) => void;
  onClose: () => void;
}

export function BazaarShopModal({
  money,
  shopLevel,
  shopLevelTitle,
  xpProgressPct,
  effectiveXp,
  nextTargetXp,
  decorScore,
  unlockedDishes,
  ownedDecor,
  ownedEquipment,
  onBuyDish,
  onBuyDecor,
  onBuyEquipment,
  onClose,
}: BazaarShopModalProps) {
  const [activeTab, setActiveTab] = useState<BazaarTab>('dishes');
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollTop: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollTop: 0, moved: false });

  useEffect(() => {
    dragStateRef.current.active = false;
    dragStateRef.current.moved = false;
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // Smooth touch-drag scrolling even when container is auto-rotated 90° on portrait mobile
  const isRotatedPortrait = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 900px) and (orientation: portrait)').matches;

  const handleScrollPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!isRotatedPortrait() || !scrollRef.current) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollTop: scrollRef.current.scrollTop,
      moved: false,
    };
  };

  const handleScrollPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !scrollRef.current || !isRotatedPortrait()) return;
    const dx = e.clientX - dragStateRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragStateRef.current.moved = true;
    }
    scrollRef.current.scrollTop = dragStateRef.current.startScrollTop + dx;
  };

  const handleScrollPointerUp = () => {
    dragStateRef.current.active = false;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-3 py-6 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="बजार पसल · Bazaar Shop"
    >
      <div className="@container w-full max-w-4xl max-h-full flex flex-col rounded-xl sm:rounded-2xl bg-[#fbf6ee] border-2 border-[#d5ba91] text-[#2b1810] shadow-2xl overflow-hidden">
        {/* Clean Light Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 border-b border-[#dfd0b4] bg-[#f3e7d1] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg text-[#4a2a14] font-extrabold leading-tight truncate">
              बजार पसल · Bazaar Shop
            </h2>
            <p className="text-[11px] font-medium text-[#6b4426] truncate">
              Lv.{shopLevel} {shopLevelTitle ? `· ${shopLevelTitle}` : ''} · {effectiveXp}/{nextTargetXp} XP
            </p>
          </div>

          <div className="flex items-center gap-2.5 font-mono-tabular shrink-0">
            <div className="hidden @md:flex items-center gap-1.5 text-xs text-emerald-700 font-bold">
              <div className="w-20 h-2 rounded-full bg-[#e5d5b5] overflow-hidden border border-[#c8a97e]">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-500"
                  style={{ width: `${xpProgressPct}%` }}
                />
              </div>
            </div>

            <span className="text-xs font-bold text-orange-800">सजावट {decorScore}</span>
            <span className="text-xs sm:text-sm font-extrabold text-[#92400e]">
              रु {money.toLocaleString()}
            </span>

            <button
              onClick={onClose}
              aria-label="बन्द गर्नुहोस् · Close"
              className="p-1.5 sm:p-2 rounded-xl bg-[#ead7b7] hover:bg-[#dfc59a] text-[#4a2a14] border border-[#d5ba91] cursor-pointer"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Clean Text Tabs */}
        <div className="px-3.5 sm:px-5 pt-2 pb-2 bg-[#f6ebd7] flex items-center justify-between gap-2 shrink-0 border-b border-[#dfd0b4] overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#eadac0] border border-[#d5ba91] shrink-0">
            <button
              onClick={() => setActiveTab('dishes')}
              className={`px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'dishes'
                  ? 'bg-amber-500 text-[#1c1008] shadow-sm'
                  : 'text-[#5c3a21] hover:text-[#2b1810]'
              }`}
            >
              परिकार · Dishes ({unlockedDishes.length}/{DISHES.length})
            </button>
            <button
              onClick={() => setActiveTab('decor')}
              className={`px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'decor'
                  ? 'bg-amber-500 text-[#1c1008] shadow-sm'
                  : 'text-[#5c3a21] hover:text-[#2b1810]'
              }`}
            >
              सजावट · Decor ({ownedDecor.length}/{DECORATIONS.length})
            </button>
            <button
              onClick={() => setActiveTab('equipment')}
              className={`px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'equipment'
                  ? 'bg-amber-500 text-[#1c1008] shadow-sm'
                  : 'text-[#5c3a21] hover:text-[#2b1810]'
              }`}
            >
              सामान · Equipment ({ownedEquipment.length}/{EQUIPMENT.length})
            </button>
          </div>
        </div>

        {/* Scrollable Shop List with Full Text & Dish Pictures */}
        <div
          ref={scrollRef}
          onPointerDown={handleScrollPointerDown}
          onPointerMove={handleScrollPointerMove}
          onPointerUp={handleScrollPointerUp}
          onPointerCancel={handleScrollPointerUp}
          style={{ touchAction: isRotatedPortrait() ? 'none' : 'pan-y' }}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#fbf6ee] px-3.5 sm:px-5 py-3 grid grid-cols-1 @md:grid-cols-2 gap-3 content-start"
        >
          {activeTab === 'dishes' &&
            DISHES.map((dish) => {
              const owned = unlockedDishes.includes(dish.id);
              const levelLocked = shopLevel < dish.requiredShopLevel;
              const canAfford = money >= dish.unlockCost;
              return (
                <div
                  key={dish.id}
                  className="flex flex-col justify-between gap-2.5 p-3 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 w-14 h-14 rounded-xl bg-[#f3e5cc] flex items-center justify-center border border-[#d9c198] shadow-inner">
                      <DishIllustration dishId={dish.id} className="w-11 h-11" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-[#3b200f] truncate">
                          {dish.nepaliName} · {dish.name}
                        </h3>
                        <span className="text-xs font-extrabold font-mono-tabular text-[#b45309] shrink-0">
                          रु {dish.basePrice}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-[#5c402c] mt-0.5 leading-snug">
                        {dish.description}
                      </p>
                    </div>
                  </div>

                  {/* Recipe Ingredients Pictures + Text */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {dish.recipe.map((ingId, idx) => {
                      const ingDef = INGREDIENTS.find((i) => i.id === ingId);
                      return (
                        <span
                          key={`${dish.id}-${ingId}-${idx}`}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#f6ead4] border border-[#dfc8a2] text-[10px] font-semibold text-[#3b200f]"
                        >
                          <IngredientIllustration ingredientId={ingId} className="w-3.5 h-3.5 shrink-0" />
                          <span>{ingDef?.nepaliName ?? ingId}</span>
                        </span>
                      );
                    })}
                    {dish.needsHeat && (
                      <span className="px-1.5 py-0.5 rounded-md bg-orange-100 border border-orange-300 text-[10px] font-semibold text-orange-800">
                        तातो चुल्हो
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded-md bg-[#efe2c8] border border-[#d5ba91] text-[10px] font-semibold text-[#5c3a21] font-mono-tabular">
                      {dish.cookTimeSec}s
                    </span>
                  </div>

                  {/* Action Footer */}
                  <div className="flex items-center justify-end">
                    {owned ? (
                      <span className="px-3 py-1.5 rounded-lg bg-emerald-100 border border-emerald-400 text-emerald-800 text-xs font-bold">
                        खुलेको · Unlocked
                      </span>
                    ) : levelLocked ? (
                      <span className="px-3 py-1.5 rounded-lg bg-stone-200 border border-stone-300 text-stone-700 text-xs font-bold font-mono-tabular">
                        Level {dish.requiredShopLevel} मा खुल्छ
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          if (!dragStateRef.current.moved) onBuyDish(dish.id);
                        }}
                        disabled={!canAfford}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold font-mono-tabular transition-colors border ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#1c1008] border-amber-600/40 shadow-sm cursor-pointer'
                            : 'bg-stone-200 border-stone-300 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        किन्नुहोस् · रु {dish.unlockCost.toLocaleString()}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {activeTab === 'decor' &&
            DECORATIONS.map((decor) => {
              const owned = ownedDecor.includes(decor.id);
              const canAfford = money >= decor.cost;
              return (
                <div
                  key={decor.id}
                  className="flex flex-col justify-between gap-2.5 p-3 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 w-14 h-14 rounded-xl bg-[#f3e5cc] flex items-center justify-center border border-[#d9c198] shadow-inner">
                      <DecorIllustration decorId={decor.id} className="w-11 h-11" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-extrabold text-[#3b200f] truncate">
                        {decor.nepaliName} · {decor.name}
                      </h3>
                      <p className="text-[11px] font-medium text-[#5c402c] mt-0.5 leading-snug">
                        {decor.description}
                      </p>
                      <p className="text-[11px] font-bold text-emerald-700 mt-1">
                        {decor.effectText}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold font-mono-tabular text-[#5c3a21]">
                      <span>+{decor.decorPoints} सजावट</span>
                      {decor.tipBonusPct > 0 && (
                        <span className="text-emerald-700">· +{decor.tipBonusPct}% Tip</span>
                      )}
                      {decor.patienceBonusPct > 0 && (
                        <span className="text-sky-700">· +{decor.patienceBonusPct}% Patience</span>
                      )}
                      {decor.extraCustomerSlots > 0 && (
                        <span className="text-amber-800">· +{decor.extraCustomerSlots} Spot</span>
                      )}
                    </div>

                    {owned ? (
                      <span className="px-3 py-1.5 rounded-lg bg-emerald-100 border border-emerald-400 text-emerald-800 text-xs font-bold">
                        राखेको · Owned
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          if (!dragStateRef.current.moved) onBuyDecor(decor.id);
                        }}
                        disabled={!canAfford}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold font-mono-tabular transition-colors border ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#1c1008] border-amber-600/40 shadow-sm cursor-pointer'
                            : 'bg-stone-200 border-stone-300 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        किन्नुहोस् · रु {decor.cost.toLocaleString()}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {activeTab === 'equipment' &&
            EQUIPMENT.map((equip) => {
              const owned = ownedEquipment.includes(equip.id);
              const canAfford = money >= equip.cost;
              const missingPrevStove =
                equip.id === 'extra_stove_4' && !ownedEquipment.includes('extra_stove_3');
              return (
                <div
                  key={equip.id}
                  className="flex flex-col justify-between gap-2.5 p-3 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 w-14 h-14 rounded-xl bg-[#f3e5cc] flex items-center justify-center border border-[#d9c198] shadow-inner">
                      <EquipmentIllustration equipmentId={equip.id} className="w-11 h-11" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-extrabold text-[#3b200f] truncate">
                        {equip.nepaliName} · {equip.name}
                      </h3>
                      <p className="text-[11px] font-medium text-[#5c402c] mt-0.5 leading-snug">
                        {equip.description}
                      </p>
                      <p className="text-[11px] font-bold text-amber-800 mt-1">
                        {equip.effectText}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end">
                    {owned ? (
                      <span className="px-3 py-1.5 rounded-lg bg-emerald-100 border border-emerald-400 text-emerald-800 text-xs font-bold">
                        राखेको · Owned
                      </span>
                    ) : missingPrevStove ? (
                      <span className="px-3 py-1.5 rounded-lg bg-stone-200 border border-stone-300 text-stone-700 text-xs font-bold">
                        पहिले तेस्रो चुलो किन्नुहोस्
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          if (!dragStateRef.current.moved) onBuyEquipment(equip.id);
                        }}
                        disabled={!canAfford}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold font-mono-tabular transition-colors border ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#1c1008] border-amber-600/40 shadow-sm cursor-pointer'
                            : 'bg-stone-200 border-stone-300 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        किन्नुहोस् · रु {equip.cost.toLocaleString()}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
