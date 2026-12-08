import { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Lightbulb,
  Receipt,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  DISHES,
  GALLA_DENOMINATIONS,
  calculateCustomerTip,
  getDishEffectivePrice,
  type DishId,
} from '../game/data';
import { CustomerSprite } from './CustomerSprite';
import { DishIllustration } from './DishIllustration';
import type { ActiveCustomer3D } from './Khaja3DViewport';
import { NepaliNote, type RupeeDenomination } from './NepaliNote';

interface GallaModalProps {
  customer: ActiveCustomer3D;
  priceMultiplier: number;
  tipMultiplier: number;
  drinkBonusRs: number;
  gallaCounts: Record<RupeeDenomination, number>;
  changeGivenNotes: RupeeDenomination[];
  onAddChangeNote: (val: RupeeDenomination) => void;
  onRemoveChangeNote: (index: number) => void;
  onResetChangeNotes: () => void;
  onAutoFillChange: () => void;
  onCompleteCashTransaction: () => void;
  onQuickCollect?: () => void;
  onClose: () => void;
}

export function GallaModal({
  customer,
  priceMultiplier,
  tipMultiplier,
  drinkBonusRs,
  gallaCounts,
  changeGivenNotes,
  onAddChangeNote,
  onRemoveChangeNote,
  onResetChangeNotes,
  onAutoFillChange,
  onCompleteCashTransaction,
  onQuickCollect,
  onClose,
}: GallaModalProps) {
  const [hisabHelpOpen, setHisabHelpOpen] = useState(true);

  const patienceRatio = customer.patienceLeft / customer.maxPatience;
  const tipPreview = calculateCustomerTip(
    customer.archetypeId,
    customer.billAmount,
    customer.orders,
    patienceRatio,
    tipMultiplier
  );

  const changeDue = Math.max(0, customer.paidTotal - customer.billAmount);
  const selectedTotal = changeGivenNotes.reduce((a, b) => a + b, 0);
  const remaining = changeDue - selectedTotal;
  const exactMatch = selectedTotal === changeDue;

  const receiptRows = useMemo(() => {
    const grouped = new Map<
      DishId,
      { dishId: DishId; count: number; lineTotal: number }
    >();
    for (const o of customer.orders) {
      const def = DISHES.find((d) => d.id === o.dishId);
      if (!def) continue;
      const unitPrice = getDishEffectivePrice(def, priceMultiplier, drinkBonusRs);
      const prev = grouped.get(o.dishId);
      if (prev) {
        prev.count += 1;
        prev.lineTotal += unitPrice;
      } else {
        grouped.set(o.dishId, {
          dishId: o.dishId,
          count: 1,
          lineTotal: unitPrice,
        });
      }
    }
    return Array.from(grouped.values());
  }, [customer.orders, priceMultiplier, drinkBonusRs]);

  const availableCounts = useMemo(() => {
    const counts: Record<RupeeDenomination, number> = { ...gallaCounts };
    for (const note of changeGivenNotes) {
      counts[note] = Math.max(0, (counts[note] ?? 0) - 1);
    }
    return counts;
  }, [gallaCounts, changeGivenNotes]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 px-3 py-8 sm:p-5 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Cash Drawer"
    >
      <div className="w-full max-w-[600px] sm:max-w-2xl rounded-xl sm:rounded-2xl bg-[#f7edd7] border-2 border-[#c8a97e] text-[#4a2a14] shadow-2xl overflow-hidden flex flex-col max-h-full">
        {/* Top Icon Header */}
        <div className="flex items-center justify-between px-2.5 sm:px-4 py-1 sm:py-2 border-b border-[#e2cfa8] shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 font-mono-tabular">
            <span className="inline-flex items-center justify-center w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-[#4d2b15] text-amber-300 shadow-sm">
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md sm:rounded-lg bg-[#efe0c1] border border-[#d5ba91] text-[11px] sm:text-sm font-extrabold font-mono-tabular text-[#4a2a14]">
              {customer.paidTotal} − {customer.billAmount} = {changeDue}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setHisabHelpOpen((v) => !v)}
              aria-label="Toggle change helper"
              className={`p-1 sm:p-1.5 rounded-lg border transition-colors cursor-pointer ${
                hisabHelpOpen
                  ? 'bg-amber-300 border-amber-500 text-[#422006]'
                  : 'bg-[#ead7b7] border-[#d5ba91] text-[#6b4426]'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="p-1 sm:p-1.5 rounded-lg bg-[#ead7b7] hover:bg-[#dec397] text-[#4a2a14] cursor-pointer"
            >
              <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>

        <div className="px-2.5 sm:px-4 pb-2 sm:pb-3 pt-1.5 sm:pt-2 overflow-y-auto overscroll-contain flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2">
          {/* Visual Equation Guide Bar (Numbers + Icons only) */}
          {hisabHelpOpen && (
            <div className="px-2.5 py-0.5 sm:py-1 rounded-lg bg-[#fcd34d] border border-[#eab308] text-[#422006] text-[11px] sm:text-sm font-extrabold font-mono-tabular shadow-sm flex items-center justify-between gap-2 shrink-0">
              <span className="flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>
                  {selectedTotal} / {changeDue}
                </span>
              </span>
              <span
                className={`px-1.5 py-0.5 rounded border text-[11px] leading-none ${
                  exactMatch
                    ? 'bg-emerald-600 text-white border-emerald-800'
                    : remaining > 0
                      ? 'bg-amber-100 text-amber-900 border-amber-500'
                      : 'bg-red-600 text-white border-red-800'
                }`}
              >
                {exactMatch
                  ? '✓'
                  : remaining > 0
                    ? `+${remaining}`
                    : `${remaining}`}
              </span>
            </div>
          )}

          <div className="grid grid-cols-12 gap-2 sm:gap-2.5 items-stretch flex-1 min-h-0">
            {/* LEFT COLUMN: Receipt & Customer Payment Notes */}
            <div className="col-span-4 flex flex-col gap-1.5 sm:gap-2">
              <div className="rounded-lg sm:rounded-xl bg-[#fffdf8] border border-[#e5d5b5] shadow-sm p-1.5 sm:p-2">
                <div className="flex items-center justify-between border-b border-[#efe2c9] pb-1 mb-1">
                  <CustomerSprite
                    archetypeId={customer.archetypeId}
                    mood={
                      patienceRatio > 0.5
                        ? 'happy'
                        : patienceRatio > 0.25
                          ? 'waiting'
                          : 'urgent'
                    }
                    className="w-7 h-7 sm:w-9 sm:h-10 shrink-0 rounded-md bg-[#f6ead0] border border-[#dfc8a0] p-0.5"
                  />
                  <div className="flex items-center gap-1 text-xs sm:text-sm font-extrabold font-mono-tabular text-[#6b3b1a]">
                    <Receipt className="w-3.5 h-3.5 text-[#9a4d1a]" />
                    <span>{customer.billAmount}</span>
                  </div>
                </div>

                <div className="space-y-0.5 max-h-[70px] sm:max-h-[110px] overflow-y-auto text-[11px] sm:text-xs text-[#3b2618]">
                  {receiptRows.map((row) => (
                    <div
                      key={row.dishId}
                      className="flex items-center justify-between font-bold"
                    >
                      <span className="flex items-center gap-1">
                        <DishIllustration dishId={row.dishId} className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                        <span className="font-mono-tabular">×{row.count}</span>
                      </span>
                      <span className="font-mono-tabular">{row.lineTotal}</span>
                    </div>
                  ))}
                </div>

                {tipPreview.tip > 0 && (
                  <div className="mt-1 pt-0.5 border-t border-[#efe2c9] flex items-center justify-between text-[11px] sm:text-xs font-extrabold font-mono-tabular text-emerald-700">
                    <Sparkles className="w-3 h-3" />
                    <span>+{tipPreview.tip}</span>
                  </div>
                )}
              </div>

              {/* Cash Notes Given by Customer */}
              <div className="rounded-lg sm:rounded-xl bg-[#efe2c8]/80 border border-[#d5ba91] p-1.5 flex flex-wrap content-center items-center justify-center gap-1">
                {customer.paidNotes.map((val, idx) => (
                  <NepaliNote
                    key={`${val}-${idx}`}
                    value={val}
                    compact
                    className="w-14 h-6 sm:w-16 sm:h-7"
                  />
                ))}
              </div>
            </div>

            {/* RIGHT COLUMN: Galla Note Grid + Drop Tray + Icon Action Buttons */}
            <div className="col-span-8 flex flex-col justify-between gap-1.5 sm:gap-2">
              {/* Wooden Cash Drawer (4 columns × 2 rows) */}
              <div className="rounded-lg sm:rounded-xl bg-[#4d2b15] border-2 border-[#351c0c] p-1.5 sm:p-2 shadow-inner grid grid-cols-4 gap-1.5 sm:gap-2">
                {GALLA_DENOMINATIONS.map((val) => {
                  const count = availableCounts[val] ?? 0;
                  const disabled = count <= 0 || changeDue === 0;
                  return (
                    <button
                      key={val}
                      onClick={() => onAddChangeNote(val)}
                      disabled={disabled}
                      aria-label={`Add ${val}`}
                      className={`relative text-left transition-transform ${
                        disabled
                          ? 'opacity-40 cursor-not-allowed'
                          : 'hover:-translate-y-0.5 active:scale-95 cursor-pointer'
                      }`}
                    >
                      <span className="absolute -top-1 -left-1 z-20 px-1 py-0 rounded-full bg-[#fef9ec] text-[#4a2a14] border border-[#b48a5a] text-[9px] sm:text-[10px] font-extrabold font-mono-tabular shadow-xs leading-tight">
                        ×{count}
                      </span>
                      <NepaliNote value={val} compact className="w-full h-7 sm:h-10" />
                    </button>
                  );
                })}
              </div>

              {/* Selected Change Notes Tray */}
              <div className="min-h-[34px] max-h-[60px] sm:min-h-[46px] overflow-y-auto rounded-lg sm:rounded-xl border-2 border-dashed border-[#c7ae87] bg-[#efe2c8]/75 p-1 sm:p-1.5 flex flex-wrap items-center gap-1">
                {changeGivenNotes.length === 0 ? (
                  <span className="mx-auto text-xs sm:text-sm font-extrabold font-mono-tabular text-[#8a6a44] flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>{changeDue}</span>
                  </span>
                ) : (
                  changeGivenNotes.map((val, idx) => (
                    <button
                      key={`${val}-${idx}`}
                      onClick={() => onRemoveChangeNote(idx)}
                      aria-label={`Remove ${val}`}
                      className="cursor-pointer transition-transform hover:scale-95"
                    >
                      <NepaliNote value={val} compact className="w-14 h-6 sm:w-16 sm:h-7" />
                    </button>
                  ))
                )}
              </div>

              {/* Bottom Action Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                {changeDue > 0 && (
                  <button
                    onClick={onAutoFillChange}
                    aria-label="Auto fill exact change"
                    title="Auto-fill notes"
                    className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[#4d2b15] hover:bg-[#5e361c] text-amber-300 font-extrabold border border-[#351c0c] shadow cursor-pointer flex items-center gap-1"
                  >
                    <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="font-mono-tabular text-xs">{changeDue}</span>
                  </button>
                )}

                {changeDue > 0 && !exactMatch && onQuickCollect && (
                  <button
                    onClick={onQuickCollect}
                    aria-label="Quick auto-change and collect"
                    className="px-3 py-1 sm:px-4 sm:py-1.5 rounded-lg bg-[#2f9e44] hover:bg-[#27893a] text-white text-xs sm:text-sm font-extrabold border-2 border-[#fde047] shadow-md cursor-pointer flex items-center gap-1"
                  >
                    <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-amber-300 text-amber-300" />
                    <span>Quick ✓</span>
                  </button>
                )}

                <button
                  onClick={onResetChangeNotes}
                  disabled={changeGivenNotes.length === 0}
                  aria-label="Reset change"
                  className={`px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-lg font-bold border shadow flex items-center justify-center ${
                    changeGivenNotes.length > 0
                      ? 'bg-[#4d2b15] hover:bg-[#5e361c] text-[#fef7e6] border-[#351c0c] cursor-pointer'
                      : 'bg-[#6b4d38]/45 text-[#f7edd7]/60 border-[#5b3f2b]/30 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>

                <button
                  onClick={onCompleteCashTransaction}
                  disabled={!exactMatch}
                  aria-label="Complete payment"
                  className={`px-3.5 py-1 sm:px-5 sm:py-1.5 rounded-lg font-extrabold border-2 shadow-md transition-all flex items-center gap-1.5 ${
                    exactMatch
                      ? 'bg-[#2f9e44] hover:bg-[#27893a] text-white border-[#fde047] ring-2 ring-[#facc15]/60 cursor-pointer'
                      : 'bg-stone-400/70 text-stone-100 border-stone-400 cursor-not-allowed'
                  }`}
                >
                  <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
                  {exactMatch && <span className="text-xs sm:text-sm">Collect</span>}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
