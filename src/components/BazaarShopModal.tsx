import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  Check,
  Clock,
  Coins,
  Flame,
  Lamp,
  Lock,
  ShoppingBag,
  ShoppingCart,
  Sofa,
  Sparkles,
  Star,
  Timer,
  Users,
  Utensils,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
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

const DECOR_ICON_MAP: Record<DecorId, ReactNode> = {
  chalkboard_menu: <Utensils className="w-6 h-6 text-amber-300" />,
  marigold_garland: <Sparkles className="w-6 h-6 text-orange-400" />,
  sukul_falcha: <Sofa className="w-6 h-6 text-amber-200" />,
  sukunda_lamps: <Lamp className="w-6 h-6 text-yellow-300" />,
  ankhi_jhyal: <Star className="w-6 h-6 text-rose-300" />,
  dhaka_tihar: <Flame className="w-6 h-6 text-amber-400" />,
};

const EQUIP_ICON_MAP: Record<EquipmentId, ReactNode> = {
  extra_stove_3: <Flame className="w-6 h-6 text-orange-400" />,
  iron_tawa: <Zap className="w-6 h-6 text-amber-300" />,
  brass_karuwa: <Coins className="w-6 h-6 text-yellow-300" />,
  extra_stove_4: <Flame className="w-6 h-6 text-red-400" />,
  nanglo_platter: <UtensilsCrossed className="w-6 h-6 text-amber-300" />,
  copper_warmer: <Utensils className="w-6 h-6 text-orange-300" />,
};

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="बजार पसल · Bazaar Shop"
    >
      <div className="@container w-full max-w-4xl max-h-[94%] flex flex-col rounded-xl sm:rounded-2xl bg-[#1f1612] border border-amber-900/60 text-[#fbf6ee] shadow-2xl overflow-hidden">
        {/* Header with Title & Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 border-b border-amber-900/40 bg-[#18110d] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-2 rounded-xl bg-amber-500 text-[#140e0b] shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg text-amber-200 leading-tight truncate">
                बजार पसल · Bazaar Shop
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                Lv.{shopLevel} {shopLevelTitle ? `· ${shopLevelTitle}` : ''} · {effectiveXp}/{nextTargetXp} XP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono-tabular shrink-0">
            <div className="hidden @md:flex items-center gap-1.5 text-xs text-emerald-300 font-bold">
              <div className="w-20 h-2 rounded-full bg-[#2c1f19] overflow-hidden border border-amber-900/50">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-400"
                  style={{ width: `${xpProgressPct}%` }}
                />
              </div>
            </div>

            <span className="px-2 py-1 rounded-lg bg-[#281c16] border border-amber-900/40 text-xs font-bold text-orange-300 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>सजावट {decorScore}</span>
            </span>

            <span className="px-2.5 py-1 rounded-lg bg-[#281c16] border border-amber-700/50 text-xs sm:text-sm font-extrabold text-amber-300 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              <span>रु {money.toLocaleString()}</span>
            </span>

            <button
              onClick={onClose}
              aria-label="बन्द गर्नुहोस् · Close"
              className="p-2 rounded-xl bg-[#2c1f19] hover:bg-[#3b2a22] text-stone-200 cursor-pointer"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Text + Icon Tabs */}
        <div className="px-3.5 sm:px-5 pt-2.5 pb-2 bg-[#1f1612] flex items-center justify-between gap-2 shrink-0 border-b border-amber-900/25 overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#140e0b] border border-amber-900/40 shrink-0">
            <button
              onClick={() => setActiveTab('dishes')}
              className={`px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'dishes'
                  ? 'bg-amber-500 text-[#140e0b]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
              <span>
                परिकार · Dishes ({unlockedDishes.length}/{DISHES.length})
              </span>
            </button>
            <button
              onClick={() => setActiveTab('decor')}
              className={`px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'decor'
                  ? 'bg-amber-500 text-[#140e0b]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                सजावट · Decor ({ownedDecor.length}/{DECORATIONS.length})
              </span>
            </button>
            <button
              onClick={() => setActiveTab('equipment')}
              className={`px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'equipment'
                  ? 'bg-amber-500 text-[#140e0b]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>
                सामान · Equipment ({ownedEquipment.length}/{EQUIPMENT.length})
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Shop List with Full Text Details */}
        <div
          ref={scrollRef}
          onPointerDown={handleScrollPointerDown}
          onPointerMove={handleScrollPointerMove}
          onPointerUp={handleScrollPointerUp}
          onPointerCancel={handleScrollPointerUp}
          style={{ touchAction: isRotatedPortrait() ? 'none' : 'pan-y' }}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 sm:px-5 py-3 grid grid-cols-1 @md:grid-cols-2 gap-3 content-start"
        >
          {activeTab === 'dishes' &&
            DISHES.map((dish) => {
              const owned = unlockedDishes.includes(dish.id);
              const levelLocked = shopLevel < dish.requiredShopLevel;
              const canAfford = money >= dish.unlockCost;
              return (
                <div
                  key={dish.id}
                  className="flex flex-col justify-between gap-2.5 p-3 rounded-xl bg-[#281c16] border border-amber-900/45"
                >
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 w-14 h-14 rounded-xl bg-[#18110d] flex items-center justify-center border border-amber-900/40">
                      <DishIllustration dishId={dish.id} className="w-11 h-11" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-bold text-amber-200 truncate">
                          {dish.nepaliName} · {dish.name}
                        </h3>
                        <span className="text-xs font-extrabold font-mono-tabular text-amber-300 shrink-0">
                          रु {dish.basePrice}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-300 mt-0.5 leading-snug">
                        {dish.description}
                      </p>
                    </div>
                  </div>

                  {/* Recipe Ingredients Text + Icons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {dish.recipe.map((ingId, idx) => {
                      const ingDef = INGREDIENTS.find((i) => i.id === ingId);
                      return (
                        <span
                          key={`${dish.id}-${ingId}-${idx}`}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#18110d] border border-amber-900/40 text-[10px] text-amber-100"
                        >
                          <IngredientIllustration ingredientId={ingId} className="w-3.5 h-3.5 shrink-0" />
                          <span>{ingDef?.nepaliName ?? ingId}</span>
                        </span>
                      );
                    })}
                    {dish.needsHeat && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-orange-950/80 border border-orange-700/50 text-[10px] text-orange-300">
                        <Flame className="w-3 h-3" />
                        <span>तातो चुल्हो</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#18110d] text-[10px] text-stone-300 font-mono-tabular">
                      <Clock className="w-3 h-3" />
                      <span>{dish.cookTimeSec}s</span>
                    </span>
                  </div>

                  {/* Action Footer */}
                  <div className="flex items-center justify-end">
                    {owned ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-500/60 text-emerald-300 text-xs font-bold">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>खुलेको · Unlocked</span>
                      </span>
                    ) : levelLocked ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800/80 text-stone-300 text-xs font-bold font-mono-tabular">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Level {dish.requiredShopLevel} मा खुल्छ</span>
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          if (!dragStateRef.current.moved) onBuyDish(dish.id);
                        }}
                        disabled={!canAfford}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold font-mono-tabular flex items-center gap-1.5 transition-colors ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#140e0b] cursor-pointer'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>किन्नुहोस् · रु {dish.unlockCost.toLocaleString()}</span>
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
                  className="flex flex-col justify-between gap-2.5 p-3 rounded-xl bg-[#281c16] border border-amber-900/45"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#18110d] border border-amber-900/40 flex items-center justify-center shrink-0">
                      {DECOR_ICON_MAP[decor.id]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-amber-200 truncate">
                        {decor.nepaliName} · {decor.name}
                      </h3>
                      <p className="text-[11px] text-stone-300 mt-0.5 leading-snug">
                        {decor.description}
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-300 mt-1">
                        {decor.effectText}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold font-mono-tabular">
                      <span className="px-1.5 py-0.5 rounded bg-[#18110d] text-orange-300 flex items-center gap-0.5">
                        <Sparkles className="w-3 h-3" />+{decor.decorPoints}
                      </span>
                      {decor.tipBonusPct > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#18110d] text-emerald-300 flex items-center gap-0.5">
                          <Coins className="w-3 h-3" />+{decor.tipBonusPct}% Tip
                        </span>
                      )}
                      {decor.patienceBonusPct > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#18110d] text-sky-300 flex items-center gap-0.5">
                          <Timer className="w-3 h-3" />+{decor.patienceBonusPct}% Patience
                        </span>
                      )}
                      {decor.extraCustomerSlots > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#18110d] text-amber-200 flex items-center gap-0.5">
                          <Users className="w-3 h-3" />+{decor.extraCustomerSlots} Spot
                        </span>
                      )}
                    </div>

                    {owned ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-500/60 text-emerald-300 text-xs font-bold">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>राखेको · Owned</span>
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          if (!dragStateRef.current.moved) onBuyDecor(decor.id);
                        }}
                        disabled={!canAfford}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold font-mono-tabular flex items-center gap-1.5 transition-colors ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#140e0b] cursor-pointer'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>किन्नुहोस् · रु {decor.cost.toLocaleString()}</span>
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
                  className="flex flex-col justify-between gap-2.5 p-3 rounded-xl bg-[#281c16] border border-amber-900/45"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#18110d] border border-amber-900/40 flex items-center justify-center shrink-0">
                      {EQUIP_ICON_MAP[equip.id]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-amber-200 truncate">
                        {equip.nepaliName} · {equip.name}
                      </h3>
                      <p className="text-[11px] text-stone-300 mt-0.5 leading-snug">
                        {equip.description}
                      </p>
                      <p className="text-[11px] font-semibold text-amber-300 mt-1">
                        {equip.effectText}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end">
                    {owned ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-500/60 text-emerald-300 text-xs font-bold">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>राखेको · Owned</span>
                      </span>
                    ) : missingPrevStove ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800/80 text-stone-300 text-xs font-bold">
                        <Lock className="w-3.5 h-3.5" />
                        <span>पहिले तेस्रो चुलो किन्नुहोस्</span>
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          if (!dragStateRef.current.moved) onBuyEquipment(equip.id);
                        }}
                        disabled={!canAfford}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold font-mono-tabular flex items-center gap-1.5 transition-colors ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#140e0b] cursor-pointer'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>किन्नुहोस् · रु {equip.cost.toLocaleString()}</span>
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
