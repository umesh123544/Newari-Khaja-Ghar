import { useState } from 'react';
import { X, Check, Lock } from 'lucide-react';
import {
  DISHES,
  DECORATIONS,
  EQUIPMENT,
  type DishId,
  type DecorId,
  type EquipmentId,
} from '../game/data';
import { DishIllustration } from './DishIllustration';

type BazaarTab = 'dishes' | 'decor' | 'equipment';

interface BazaarShopModalProps {
  money: number;
  shopLevel: number;
  shopLevelTitle: string;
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bazaar-title"
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-[#1f1612] border border-amber-900/50 text-[#fbf6ee] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-amber-900/40 bg-[#18110d]">
          <div>
            <h2 id="bazaar-title" className="font-display text-2xl font-bold text-amber-100">
              Ason Bazaar Shop · असन बजार
            </h2>
            <p className="text-sm text-stone-300 mt-0.5 flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-amber-500 text-[#140e0b] text-xs font-extrabold">
                Lv.{shopLevel} · {shopLevelTitle}
              </span>
              <span className="font-mono-tabular text-xs text-emerald-300">
                {effectiveXp}/{nextTargetXp} XP ({xpProgressPct}%)
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">Decor {decorScore} pts</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-amber-300 font-semibold">
                Balance: Rs. {money.toLocaleString()}
              </span>
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Bazaar Shop"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2c1f19] hover:bg-[#3b2a22] text-stone-200 text-sm font-medium transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Back to Shop</span>
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-6 pt-4 pb-2 bg-[#1f1612] flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#140e0b] border border-amber-900/30">
            <button
              onClick={() => setActiveTab('dishes')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'dishes'
                  ? 'bg-amber-600 text-[#140e0b]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              Newari Dishes · परिकार
            </button>
            <button
              onClick={() => setActiveTab('decor')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'decor'
                  ? 'bg-amber-600 text-[#140e0b]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              Shop Decor · सजावट
            </button>
            <button
              onClick={() => setActiveTab('equipment')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'equipment'
                  ? 'bg-amber-600 text-[#140e0b]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              Kitchen Equipment · सामग्री
            </button>
          </div>
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeTab === 'dishes' &&
            DISHES.map((dish) => {
              const owned = unlockedDishes.includes(dish.id);
              const levelLocked = shopLevel < dish.requiredShopLevel;
              const canAfford = money >= dish.unlockCost;
              return (
                <div
                  key={dish.id}
                  className="flex items-start gap-4 p-4 rounded-lg bg-[#281c16] border border-amber-900/35"
                >
                  <div className="shrink-0 w-16 h-16 rounded-lg bg-[#18110d] flex items-center justify-center border border-amber-900/30">
                    <DishIllustration dishId={dish.id} className="w-13 h-13" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-semibold text-base text-amber-50 truncate">
                        {dish.name}
                      </h3>
                      <span className="text-xs text-amber-300/90 shrink-0">{dish.nepaliName}</span>
                    </div>
                    <p className="text-xs text-stone-300 mt-1 leading-relaxed">{dish.description}</p>
                    <p className="text-xs text-stone-400 mt-2 font-mono-tabular">
                      Sells Rs. {dish.basePrice} · Cooks {dish.cookTimeSec}s
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      {owned ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                          <Check className="w-4 h-4" /> On Your Menu
                        </span>
                      ) : levelLocked ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-400">
                          <Lock className="w-3.5 h-3.5" /> Requires Shop Level {dish.requiredShopLevel}
                        </span>
                      ) : (
                        <button
                          onClick={() => onBuyDish(dish.id)}
                          disabled={!canAfford}
                          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            canAfford
                              ? 'bg-amber-600 hover:bg-amber-500 text-[#140e0b] cursor-pointer'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                          }`}
                        >
                          Unlock · Rs. {dish.unlockCost.toLocaleString()}
                        </button>
                      )}
                    </div>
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
                  className="flex flex-col justify-between p-4 rounded-lg bg-[#281c16] border border-amber-900/35"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-semibold text-base text-amber-50">{decor.name}</h3>
                      <span className="text-xs text-amber-300/90 shrink-0">{decor.nepaliName}</span>
                    </div>
                    <p className="text-xs text-stone-300 mt-1 leading-relaxed">{decor.description}</p>
                    <p className="text-xs text-emerald-300/90 font-medium mt-2">{decor.effectText}</p>
                  </div>
                  <div className="mt-4">
                    {owned ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                        <Check className="w-4 h-4" /> Installed in Shop
                      </span>
                    ) : (
                      <button
                        onClick={() => onBuyDecor(decor.id)}
                        disabled={!canAfford}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          canAfford
                            ? 'bg-amber-600 hover:bg-amber-500 text-[#140e0b] cursor-pointer'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        Decorate Shop · Rs. {decor.cost.toLocaleString()}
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
                  className="flex flex-col justify-between p-4 rounded-lg bg-[#281c16] border border-amber-900/35"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-semibold text-base text-amber-50">{equip.name}</h3>
                      <span className="text-xs text-amber-300/90 shrink-0">{equip.nepaliName}</span>
                    </div>
                    <p className="text-xs text-stone-300 mt-1 leading-relaxed">{equip.description}</p>
                    <p className="text-xs text-amber-300 font-medium mt-2">{equip.effectText}</p>
                  </div>
                  <div className="mt-4">
                    {owned ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                        <Check className="w-4 h-4" /> Equipped in Kitchen
                      </span>
                    ) : missingPrevStove ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-400">
                        <Lock className="w-3.5 h-3.5" /> Buy 3rd Clay Makal Stove first
                      </span>
                    ) : (
                      <button
                        onClick={() => onBuyEquipment(equip.id)}
                        disabled={!canAfford}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          canAfford
                            ? 'bg-amber-600 hover:bg-amber-500 text-[#140e0b] cursor-pointer'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        Buy Equipment · Rs. {equip.cost.toLocaleString()}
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
