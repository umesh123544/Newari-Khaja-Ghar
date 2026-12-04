import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  DISHES,
  GALLA_DENOMINATIONS,
  calculateCustomerTip,
  getCustomerArchetype,
  getDishEffectivePrice,
} from '../game/data';
import { CustomerSprite } from './CustomerSprite';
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
  onClose,
}: GallaModalProps) {
  const [hisabHelpOpen, setHisabHelpOpen] = useState(true);

  const archetype = getCustomerArchetype(customer.archetypeId);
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

  // Group customer's ordered items cleanly (e.g. "1 × Egg Bara" or "2 × Chiura Choila")
  const receiptRows = useMemo(() => {
    const grouped = new Map<
      string,
      { name: string; count: number; lineTotal: number }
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
          name: def.romanName,
          count: 1,
          lineTotal: unitPrice,
        });
      }
    }
    return Array.from(grouped.values());
  }, [customer.orders, priceMultiplier, drinkBonusRs]);

  // Available counts in Galla minus notes currently picked into the change tray
  const availableCounts = useMemo(() => {
    const counts: Record<RupeeDenomination, number> = { ...gallaCounts };
    for (const note of changeGivenNotes) {
      counts[note] = Math.max(0, (counts[note] ?? 0) - 1);
    }
    return counts;
  }, [gallaCounts, changeGivenNotes]);

  const bannerMessage = useMemo(() => {
    if (changeDue === 0) {
      return 'Firta dinu pardaina — "फिर्ता दिनुस् ✓" thichnus.';
    }
    if (exactMatch) {
      return `Thik hisab bhayo (Rs ${changeDue}) — "फिर्ता दिनुस् ✓" thichnus.`;
    }
    if (remaining > 0) {
      return `Rs ${changeDue} firta dinu parchha — Rs ${selectedTotal} bhayo, Rs ${remaining} baki chha.`;
    }
    return `Rs ${Math.abs(remaining)} badhi bhayo! Note hatayera thik Rs ${changeDue} banau-nus.`;
  }, [changeDue, exactMatch, remaining, selectedTotal]);

  const customerQuote =
    changeDue === 0
      ? '"Thik paisa diye hai."'
      : `"Yo Rs ${customer.paidTotal} linu hos, Rs ${changeDue} firta dinus hai."`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="galla-modal-title"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-[#f7edd7] border-2 border-[#c8a97e] text-[#4a2a14] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div className="border-b-2 border-[#d5ba91] pb-1 pr-6">
            <h2
              id="galla-modal-title"
              className="text-xl sm:text-2xl font-extrabold text-[#4a2a14]"
            >
              गल्ला — फिर्ता दिनुस्
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setHisabHelpOpen((v) => !v)}
              className="text-xs font-semibold text-[#6b4426] hover:text-[#4a2a14] cursor-pointer"
            >
              हिसाब सहायता: {hisabHelpOpen ? 'खुला' : 'बन्द'}
            </button>
            <button
              onClick={onClose}
              aria-label="Close Galla"
              className="p-1.5 rounded-lg bg-[#ead7b7] hover:bg-[#dec397] text-[#4a2a14] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 pb-5 pt-1 overflow-y-auto flex-1">
          {/* Yellow Guide Banner */}
          {hisabHelpOpen && (
            <div className="mb-4 px-3.5 py-2 rounded-lg bg-[#fcd34d] border border-[#eab308] text-[#422006] text-xs sm:text-sm font-bold shadow-sm flex items-center gap-2">
              <span aria-hidden="true">👉</span>
              <span>{bannerMessage}</span>
            </div>
          )}

          {/* Main 2-Column Workspace */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Bill Receipt + Cash Given + Customer Speech */}
            <div className="md:col-span-4 flex flex-col gap-3">
              {/* Receipt Card */}
              <div className="rounded-xl bg-[#fffdf8] border border-[#e5d5b5] shadow-sm p-3.5">
                <div className="flex items-center gap-2.5 border-b border-[#efe2c9] pb-2 mb-2">
                  <CustomerSprite
                    archetypeId={customer.archetypeId}
                    mood={patienceRatio > 0.5 ? 'happy' : patienceRatio > 0.25 ? 'waiting' : 'urgent'}
                    className="w-11 h-13 shrink-0 rounded-lg bg-[#f6ead0] border border-[#dfc8a0] p-0.5"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#6b3b1a] truncate">
                      बिल — {customer.nepaliName}
                    </h3>
                    <span className="inline-block px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-[10px] font-bold text-[#78350f]">
                      {archetype.behaviorBadgeNepali}
                    </span>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-[#3b2618]">
                  {receiptRows.map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between font-medium"
                    >
                      <span>
                        {row.count} × {row.name}
                      </span>
                      <span className="font-mono-tabular font-semibold">
                        {row.lineTotal}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="my-2 border-t border-dashed border-[#c9b089]" />
                <div className="flex items-center justify-between text-sm font-extrabold text-[#2a170b]">
                  <span>जम्मा</span>
                  <span className="font-mono-tabular">Rs {customer.billAmount}</span>
                </div>
                <div className="mt-1.5 pt-1.5 border-t border-[#efe2c9] flex items-center justify-between text-xs font-bold text-emerald-800">
                  <span>{tipPreview.reasonNepali ?? 'टिप (Tip)'}</span>
                  <span className="font-mono-tabular">
                    {tipPreview.tip > 0 ? `+Rs ${tipPreview.tip}` : 'Rs 0'}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-[#7c5a3a] leading-snug">
                  {archetype.behaviorHintNepali}
                </p>
              </div>

              {/* Cash Given by Customer */}
              <div>
                <p className="text-xs font-bold text-[#5a371f] mb-1.5">
                  ग्राहकले दिएको:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {customer.paidNotes.map((val, idx) => (
                    <NepaliNote
                      key={`${val}-${idx}`}
                      value={val}
                      className="w-24 h-12"
                    />
                  ))}
                </div>
              </div>

              {/* Customer Quote */}
              <div className="rounded-lg bg-[#fbf5e8] border-l-4 border-[#9a4d1a] px-3 py-2 text-xs italic text-[#4a3220] shadow-xs">
                {customerQuote}
              </div>
            </div>

            {/* RIGHT COLUMN: Galla Tray + Change Counter + Selected Notes Drop Box */}
            <div className="md:col-span-8 flex flex-col gap-3">
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-[#4a2a14] mb-1.5">
                  गल्ला{' '}
                  <span className="font-semibold text-xs text-[#6b4426]">
                    (click to pick change)
                  </span>
                </p>

                {/* Dark Wooden Cash Drawer */}
                <div className="rounded-xl bg-[#4d2b15] border-2 border-[#351c0c] p-3 shadow-inner grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {GALLA_DENOMINATIONS.map((val) => {
                    const count = availableCounts[val] ?? 0;
                    const disabled = count <= 0 || changeDue === 0;
                    return (
                      <button
                        key={val}
                        onClick={() => onAddChangeNote(val)}
                        disabled={disabled}
                        className={`relative text-left transition-transform ${
                          disabled
                            ? 'opacity-45 cursor-not-allowed'
                            : 'hover:-translate-y-0.5 active:scale-95 cursor-pointer'
                        }`}
                      >
                        <span className="absolute -top-1.5 -left-1.5 z-20 px-1.5 py-0.5 rounded-full bg-[#fef9ec] text-[#4a2a14] border border-[#b48a5a] text-[10px] font-extrabold font-mono-tabular shadow-xs">
                          ×{count}
                        </span>
                        <NepaliNote value={val} className="w-full h-12" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Change Progress Summary (Kati bhayo / Kati baki chha) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-extrabold text-[#4a2a14]">
                    फिर्ता (Change)
                  </span>
                  <span
                    className={`text-sm font-extrabold font-mono-tabular ${
                      exactMatch
                        ? 'text-emerald-700'
                        : remaining < 0
                        ? 'text-red-700'
                        : 'text-[#b45309]'
                    }`}
                  >
                    Rs {selectedTotal} / chahine Rs {changeDue}
                  </span>
                </div>

                {hisabHelpOpen && changeDue > 0 && (
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="px-2 py-0.5 rounded-md bg-[#efe0c1] text-[#4a2a14] font-mono-tabular">
                      भयो: Rs {selectedTotal}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono-tabular ${
                        exactMatch
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-400'
                          : remaining < 0
                          ? 'bg-red-100 text-red-800 border border-red-400'
                          : 'bg-amber-100 text-amber-900 border border-amber-400'
                      }`}
                    >
                      {exactMatch
                        ? 'मिल्यो ✓'
                        : remaining > 0
                        ? `बाँकी: Rs ${remaining}`
                        : `बढी: Rs ${Math.abs(remaining)}`}
                    </span>
                  </div>
                )}
              </div>

              {/* Selected Change Notes Box */}
              <div className="min-h-[76px] rounded-xl border-2 border-dashed border-[#c7ae87] bg-[#efe2c8]/65 p-2.5 flex flex-wrap items-center gap-2">
                {changeGivenNotes.length === 0 ? (
                  <span className="text-xs text-[#8a6a44] pl-1">
                    गल्लाबाट नोट थिच्नुस् (click notes to give change)
                  </span>
                ) : (
                  changeGivenNotes.map((val, idx) => (
                    <button
                      key={`${val}-${idx}`}
                      onClick={() => onRemoveChangeNote(idx)}
                      title="Click to put back into Galla"
                      className="cursor-pointer transition-transform hover:scale-95"
                    >
                      <NepaliNote value={val} compact className="w-20 h-10" />
                    </button>
                  ))
                )}
              </div>

              {/* Bottom Action Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                {changeDue > 0 && (
                  <button
                    onClick={onAutoFillChange}
                    className="px-4 py-2 rounded-lg bg-[#4d2b15] hover:bg-[#5e361c] text-[#fef7e6] text-xs sm:text-sm font-bold border border-[#351c0c] shadow cursor-pointer"
                  >
                    खुद्रा छैन
                  </button>
                )}

                <button
                  onClick={onResetChangeNotes}
                  disabled={changeGivenNotes.length === 0}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border shadow ${
                    changeGivenNotes.length > 0
                      ? 'bg-[#4d2b15] hover:bg-[#5e361c] text-[#fef7e6] border-[#351c0c] cursor-pointer'
                      : 'bg-[#6b4d38]/55 text-[#f7edd7]/70 border-[#5b3f2b]/40 cursor-not-allowed'
                  }`}
                >
                  सबै फिर्ता
                </button>

                <button
                  onClick={onCompleteCashTransaction}
                  disabled={!exactMatch}
                  className={`px-5 py-2 rounded-lg text-xs sm:text-sm font-extrabold border-2 shadow-md transition-all ${
                    exactMatch
                      ? 'bg-[#2f9e44] hover:bg-[#27893a] text-white border-[#fde047] ring-2 ring-[#facc15]/60 cursor-pointer'
                      : 'bg-stone-400/70 text-stone-100 border-stone-400 cursor-not-allowed'
                  }`}
                >
                  फिर्ता दिनुस् ✓
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
