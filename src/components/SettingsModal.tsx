import { useRef, useState } from 'react';
import {
  Gamepad2,
  Gauge,
  KeyRound,
  Move,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFAULT_GAME_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  DEFAULT_TOUCH_CONTROLS,
  GRAPHICS_PRESET_VALUES,
  getDefaultTouchPositions,
  resolveEffectiveGraphics,
  type ControlHandedness,
  type CrowdDensityLevel,
  type DrawDistanceLevel,
  type DrivingInputMode,
  type FpsLimit,
  type GameSettings,
  type GraphicsPreset,
  type GraphicsSettings,
  type TouchControlPos,
  type TouchControlSettings,
  type TouchControlSlotId,
  type TouchVisibilityMode,
} from '../game/settings';
import { GTA_CHEAT_CODES } from '../three/NewariKhaja3DEngine';
import { nepaliAudio } from '../audio/nepaliAudio';
import { PWAInstallButton } from './PWAInstallButton';

type SettingsTab = 'general' | 'graphics' | 'controls' | 'cheats';

interface SettingsModalProps {
  settings: GameSettings;
  hasSavedGame: boolean;
  onChange: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
  onActivateCheat?: (code: string) => void;
  onOpenPrivacy?: () => void;
}

interface ToggleRowProps {
  label: string;
  sublabel: string;
  checked: boolean;
  onToggle: () => void;
}

function SettingToggleRow({ label, sublabel, checked, onToggle }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs">
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-bold text-[#3b200f] leading-tight">{label}</p>
        <p className="text-[11px] font-medium text-[#6b4426] leading-snug mt-0.5">{sublabel}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`shrink-0 min-w-[64px] min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors border cursor-pointer ${
          checked
            ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700/40 shadow-xs'
            : 'bg-[#e7d8be] hover:bg-[#dbc6a3] text-[#5c3a21] border-[#cbb086]'
        }`}
      >
        {checked ? 'ON' : 'OFF'}
      </button>
    </div>
  );
}

interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

function OptionChipGroup<T extends string | number>({
  label,
  sublabel,
  value,
  options,
  onSelect,
}: {
  label: string;
  sublabel?: string;
  value: T;
  options: ChipOption<T>[];
  onSelect: (v: T) => void;
}) {
  return (
    <div className="px-3 py-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex flex-col gap-2">
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-bold text-[#3b200f] leading-tight">{label}</p>
        {sublabel && (
          <p className="text-[11px] font-medium text-[#6b4426] leading-snug mt-0.5">{sublabel}</p>
        )}
      </div>
      <div className="grid grid-cols-2 @sm:flex @sm:flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onSelect(opt.value)}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-all cursor-pointer @sm:flex-1 whitespace-nowrap ${
                active
                  ? 'bg-amber-500 text-[#1c1008] border-amber-700/50 shadow-xs'
                  : 'bg-[#f4e8d2] hover:bg-[#ebdab9] text-[#5c3a21] border-[#d5ba91]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RangeSliderRow({
  label,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="px-3 py-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex flex-col gap-1.5 touch-auto">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#3b200f]">{label}</span>
        <span className="text-xs font-extrabold font-mono-tabular text-[#b45309]">
          {valueText}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-amber-600 cursor-pointer h-6 touch-auto"
      />
    </label>
  );
}

const SLOT_META: {
  id: TouchControlSlotId;
  label: string;
  drivingLabel?: string;
  colorClass: string;
  isStick?: boolean;
}[] = [
  {
    id: 'joystick',
    label: 'Stick',
    drivingLabel: 'Stick / ◀ ▶',
    colorClass: 'bg-cyan-500/35 border-cyan-300 text-cyan-50',
    isStick: true,
  },
  {
    id: 'primaryAction',
    label: '👊 Fight / 📢',
    colorClass: 'bg-rose-600/85 border-pink-200 text-white',
  },
  {
    id: 'vehicleAction',
    label: '🚗 Ride / Exit',
    colorClass: 'bg-blue-600/85 border-cyan-200 text-white',
  },
  {
    id: 'homeAction',
    label: '🛏️ Rest / 🍳',
    colorClass: 'bg-amber-600/90 border-amber-200 text-white',
  },
  {
    id: 'brakeAction',
    label: '🛑 Brake',
    colorClass: 'bg-red-700/85 border-rose-300 text-rose-50',
  },
];

function HudLayoutEditor({
  touchControls,
  onUpdatePosition,
  onResetPositions,
}: {
  touchControls: TouchControlSettings;
  onUpdatePosition: (slot: TouchControlSlotId, pos: TouchControlPos) => void;
  onResetPositions: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingSlotRef = useRef<TouchControlSlotId | null>(null);
  const [activeDrag, setActiveDrag] = useState<TouchControlSlotId | null>(null);

  const defaults = getDefaultTouchPositions(touchControls.handedness);
  const getPos = (slot: TouchControlSlotId): TouchControlPos =>
    touchControls.positions[slot] ?? defaults[slot];

  const moveSlotToClient = (slot: TouchControlSlotId, clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const isCssRotated =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 900px) and (orientation: portrait)').matches;
    const rawX = isCssRotated
      ? ((clientY - rect.top) / rect.height) * 100
      : ((clientX - rect.left) / rect.width) * 100;
    const rawY = isCssRotated
      ? ((clientX - rect.left) / rect.width) * 100
      : ((rect.bottom - clientY) / rect.height) * 100;
    const xPct = Math.round(Math.max(6, Math.min(94, rawX)));
    const yPct = Math.round(Math.max(7, Math.min(82, rawY)));
    onUpdatePosition(slot, { xPct, yPct });
  };

  return (
    <div className="px-3 py-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-bold text-[#3b200f] flex items-center gap-1.5">
            <Move className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>जॉयस्टिक र बटन सार्नुहोस् · Drag Buttons</span>
          </p>
          <p className="text-[11px] font-medium text-[#6b4426] mt-0.5">
            तलको स्क्रिनमा बटन तानेर आफूलाई मनपर्ने ठाउँमा राख्नुहोस्
          </p>
        </div>
        <button
          type="button"
          onClick={onResetPositions}
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#efe2c8] hover:bg-[#e5d1ab] border border-[#d5ba91] text-[#4a2a14] text-[11px] font-bold cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>
      </div>

      <div
        ref={stageRef}
        className="relative w-full aspect-[16/9] max-h-52 rounded-xl bg-gradient-to-b from-[#1e293b] via-[#131a26] to-[#0b0f17] border-2 border-[#3b2c1e] overflow-hidden select-none touch-none shadow-inner"
      >
        {/* Subtle horizon & road lines for spatial reference */}
        <div className="pointer-events-none absolute inset-x-0 top-1.5 flex justify-between px-2.5 text-[9px] font-semibold text-slate-400/70">
          <span>HP / Map Area</span>
          <span>HUD Preview</span>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-white/[0.03] border-t border-white/10" />

        {SLOT_META.map((slot) => {
          const pos = getPos(slot.id);
          const scale = slot.isStick
            ? touchControls.joystickSize
            : touchControls.buttonSize;
          const label =
            slot.id === 'joystick' && touchControls.drivingMode === 'buttons'
              ? slot.drivingLabel ?? slot.label
              : slot.label;
          const isBeingDragged = activeDrag === slot.id;

          return (
            <button
              key={slot.id}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore pointer capture issues on mobile browsers
                }
                draggingSlotRef.current = slot.id;
                setActiveDrag(slot.id);
              }}
              onPointerMove={(e) => {
                if (draggingSlotRef.current !== slot.id) return;
                moveSlotToClient(slot.id, e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (draggingSlotRef.current !== slot.id) return;
                draggingSlotRef.current = null;
                setActiveDrag(null);
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // ignore pointer capture release issues
                }
              }}
              onPointerCancel={() => {
                draggingSlotRef.current = null;
                setActiveDrag(null);
              }}
              style={{
                left: `${pos.xPct}%`,
                bottom: `${pos.yPct}%`,
                opacity: touchControls.opacity,
                transform: `translate(-50%, 50%) scale(${Math.max(0.7, Math.min(1.25, scale * 0.85))})`,
              }}
              className={`absolute touch-none cursor-grab active:cursor-grabbing select-none border-2 font-extrabold shadow-lg transition-shadow ${
                slot.isStick
                  ? 'w-14 h-14 rounded-full flex items-center justify-center text-[10px]'
                  : 'px-2.5 py-1.5 rounded-lg text-[10px] whitespace-nowrap'
              } ${slot.colorClass} ${isBeingDragged ? 'ring-2 ring-amber-300 z-20' : 'z-10'}`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SettingsModal({
  settings,
  hasSavedGame,
  onChange,
  onResetProgress,
  onClose,
  onActivateCheat,
  onOpenPrivacy,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('graphics');
  const [confirmReset, setConfirmReset] = useState(false);
  const [cheatCodeInput, setCheatCodeInput] = useState('');
  const [lastTriggeredCheat, setLastTriggeredCheat] = useState<string | null>(null);

  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const updateGraphics = (patch: Partial<GraphicsSettings>) => {
    onChange({
      ...settings,
      graphics: {
        ...settings.graphics,
        ...patch,
      },
    });
  };

  const applyGraphicsPreset = (preset: GraphicsPreset) => {
    if (preset === 'auto') {
      const resolved = resolveEffectiveGraphics({
        ...settings.graphics,
        preset: 'auto',
      });
      updateGraphics({
        preset: 'auto',
        resolutionScale: resolved.resolutionScale,
        fpsLimit: resolved.fpsLimit,
        shadowsEnabled: resolved.shadowsEnabled,
        drawDistance: resolved.drawDistance,
        crowdDensity: resolved.crowdDensity,
      });
      return;
    }
    updateGraphics({
      preset,
      ...GRAPHICS_PRESET_VALUES[preset],
    });
  };

  const updateTouchControls = (patch: Partial<TouchControlSettings>) => {
    onChange({
      ...settings,
      touchControls: {
        ...settings.touchControls,
        ...patch,
      },
    });
  };

  const effectiveGraphics = resolveEffectiveGraphics(settings.graphics);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-2.5 py-3 sm:p-4 overflow-hidden pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="सेटिङ · Game Settings"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="@container w-full max-w-2xl max-h-[94%] flex flex-col rounded-xl sm:rounded-2xl bg-[#fbf6ee] border-2 border-[#d5ba91] text-[#2b1810] shadow-2xl overflow-hidden">
        {/* Light Cream Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-[#dfd0b4] bg-[#f3e7d1] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg text-[#4a2a14] font-extrabold leading-tight">
              सेटिङ · Settings
            </h2>
            <p className="text-[11px] font-medium text-[#6b4426] truncate">
              मोबाइल स्मूथ ग्राफिक्स, जॉयस्टिक र खेल व्यवस्थापन
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-xl bg-[#ead7b7] hover:bg-[#dfc59a] text-[#4a2a14] border border-[#d5ba91] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* 4 Clean Category Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 px-3 sm:px-5 py-2 bg-[#efe2c8] border-b border-[#dfd0b4] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('graphics')}
            className={`min-h-[38px] flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
              activeTab === 'graphics'
                ? 'bg-amber-500 text-[#1c1008] border-amber-700/40 shadow-xs'
                : 'bg-[#fbf6ee] hover:bg-[#fffdf8] text-[#5c3a21] border-[#d5ba91]'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">स्मूथ · Graphics</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('controls')}
            className={`min-h-[38px] flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
              activeTab === 'controls'
                ? 'bg-amber-500 text-[#1c1008] border-amber-700/40 shadow-xs'
                : 'bg-[#fbf6ee] hover:bg-[#fffdf8] text-[#5c3a21] border-[#d5ba91]'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">कन्ट्रोल · Joystick</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`min-h-[38px] flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
              activeTab === 'general'
                ? 'bg-amber-500 text-[#1c1008] border-amber-700/40 shadow-xs'
                : 'bg-[#fbf6ee] hover:bg-[#fffdf8] text-[#5c3a21] border-[#d5ba91]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">सामान्य · General</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cheats')}
            className={`min-h-[38px] flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
              activeTab === 'cheats'
                ? 'bg-amber-500 text-[#1c1008] border-amber-700/40 shadow-xs'
                : 'bg-[#fbf6ee] hover:bg-[#fffdf8] text-[#5c3a21] border-[#d5ba91]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">चिट · Cheats</span>
          </button>
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 sm:px-5 py-3 flex flex-col gap-2.5 touch-auto">
          {activeTab === 'graphics' && (
            <>
              <OptionChipGroup<GraphicsPreset>
                label="मोबाइल स्मूथ मोड · Graphics Preset"
                sublabel={
                  settings.graphics.preset === 'auto'
                    ? `Auto ले तपाईंको डिभाइस अनुसार "${
                        effectiveGraphics.tier === 'low'
                          ? 'Smooth Low'
                          : effectiveGraphics.tier === 'medium'
                            ? 'Balanced'
                            : 'High'
                      }" छानेको छ`
                    : 'जुनसुकै पुरानो वा नयाँ फोनमा स्मूथ चल्न छान्नुहोस्'
                }
                value={settings.graphics.preset}
                options={[
                  { value: 'auto', label: '⚡ Auto' },
                  { value: 'low', label: '📱 Smooth (Low)' },
                  { value: 'medium', label: '⚖️ Balanced' },
                  { value: 'high', label: '✨ High' },
                ]}
                onSelect={applyGraphicsPreset}
              />

              <div className="grid grid-cols-1 @sm:grid-cols-2 gap-2.5">
                <OptionChipGroup<number>
                  label="स्क्रिन क्लियारिटी · Resolution"
                  sublabel="कम राख्दा पुरानो फोन तात्दैन र फास्ट चल्छ"
                  value={settings.graphics.resolutionScale}
                  options={[
                    { value: 0.6, label: '0.6× Ultra Fast' },
                    { value: 0.75, label: '0.75× Smooth' },
                    { value: 1.0, label: '1.0× Sharp' },
                    { value: 1.25, label: '1.25× HD' },
                  ]}
                  onSelect={(val) =>
                    updateGraphics({
                      preset:
                        val === effectiveGraphics.resolutionScale &&
                        settings.graphics.preset === 'auto'
                          ? 'auto'
                          : settings.graphics.preset === 'auto'
                            ? effectiveGraphics.tier
                            : settings.graphics.preset,
                      resolutionScale: val,
                    })
                  }
                />

                <OptionChipGroup<FpsLimit>
                  label="फ्रेम रेट · FPS Cap"
                  sublabel="30 FPS राख्दा ब्याट्री बच्छ र ल्याग हुँदैन"
                  value={settings.graphics.fpsLimit}
                  options={[
                    { value: 30, label: '30 FPS (Battery)' },
                    { value: 45, label: '45 FPS (Smooth)' },
                    { value: 60, label: '60 FPS (Ultra)' },
                  ]}
                  onSelect={(val) =>
                    updateGraphics({
                      preset:
                        settings.graphics.preset === 'auto'
                          ? effectiveGraphics.tier
                          : settings.graphics.preset,
                      fpsLimit: val,
                    })
                  }
                />
              </div>

              <SettingToggleRow
                label="रियल छाया · Dynamic Shadows"
                sublabel="बन्द गर्दा पुरानो मोबाइल GPU मा धेरै छिटो चल्छ"
                checked={effectiveGraphics.shadowsEnabled}
                onToggle={() =>
                  updateGraphics({
                    preset:
                      settings.graphics.preset === 'auto'
                        ? effectiveGraphics.tier
                        : settings.graphics.preset,
                    shadowsEnabled: !effectiveGraphics.shadowsEnabled,
                  })
                }
              />

              <div className="grid grid-cols-1 @sm:grid-cols-2 gap-2.5">
                <OptionChipGroup<DrawDistanceLevel>
                  label="दृश्य दूरी · View Distance"
                  value={effectiveGraphics.drawDistance}
                  options={[
                    { value: 'near', label: 'Near' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'far', label: 'Far' },
                  ]}
                  onSelect={(val) =>
                    updateGraphics({
                      preset:
                        settings.graphics.preset === 'auto'
                          ? effectiveGraphics.tier
                          : settings.graphics.preset,
                      drawDistance: val,
                    })
                  }
                />

                <OptionChipGroup<CrowdDensityLevel>
                  label="सडक भीड र चरा · Traffic & Birds"
                  value={effectiveGraphics.crowdDensity}
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'normal', label: 'Normal' },
                    { value: 'high', label: 'High' },
                  ]}
                  onSelect={(val) =>
                    updateGraphics({
                      preset:
                        settings.graphics.preset === 'auto'
                          ? effectiveGraphics.tier
                          : settings.graphics.preset,
                      crowdDensity: val,
                    })
                  }
                />
              </div>
            </>
          )}

          {activeTab === 'controls' && (
            <>
              <div className="grid grid-cols-1 @sm:grid-cols-2 gap-2.5">
                <OptionChipGroup<TouchVisibilityMode>
                  label="स्क्रिन बटन देखाउने · Touch Controls"
                  value={settings.touchControls.visibility}
                  options={[
                    { value: 'auto', label: 'Auto (Mobile)' },
                    { value: 'always', label: 'Always Show' },
                    { value: 'hidden', label: 'Hide' },
                  ]}
                  onSelect={(visibility) => updateTouchControls({ visibility })}
                />

                <OptionChipGroup<ControlHandedness>
                  label="जॉयस्टिक साइड · Joystick Side"
                  value={settings.touchControls.handedness}
                  options={[
                    { value: 'left', label: '⬅️ Left Stick' },
                    { value: 'right', label: '➡️ Right Stick' },
                  ]}
                  onSelect={(handedness) =>
                    updateTouchControls({
                      handedness,
                      positions: {},
                    })
                  }
                />
              </div>

              <OptionChipGroup<DrivingInputMode>
                label="गाडी / प्लेन चलाउने तरिका · Driving Control"
                sublabel="Analog Stick वा बायाँ/दायाँ ◀ ▶ बटन छान्नुहोस्"
                value={settings.touchControls.drivingMode}
                options={[
                  { value: 'joystick', label: '🕹️ Analog Joystick' },
                  { value: 'buttons', label: '◀ ▶ Steer Buttons + Gas' },
                ]}
                onSelect={(drivingMode) => updateTouchControls({ drivingMode })}
              />

              <div className="grid grid-cols-1 @sm:grid-cols-2 gap-2.5">
                <RangeSliderRow
                  label="जॉयस्टिक साइज · Stick Size"
                  valueText={`${Math.round(settings.touchControls.joystickSize * 100)}%`}
                  min={0.75}
                  max={1.45}
                  step={0.05}
                  value={settings.touchControls.joystickSize}
                  onChange={(joystickSize) => updateTouchControls({ joystickSize })}
                />

                <RangeSliderRow
                  label="बटन साइज · Button Size"
                  valueText={`${Math.round(settings.touchControls.buttonSize * 100)}%`}
                  min={0.75}
                  max={1.45}
                  step={0.05}
                  value={settings.touchControls.buttonSize}
                  onChange={(buttonSize) => updateTouchControls({ buttonSize })}
                />

                <RangeSliderRow
                  label="बटन पारदर्शिता · Opacity"
                  valueText={`${Math.round(settings.touchControls.opacity * 100)}%`}
                  min={0.4}
                  max={1.0}
                  step={0.05}
                  value={settings.touchControls.opacity}
                  onChange={(opacity) => updateTouchControls({ opacity })}
                />

                <RangeSliderRow
                  label="मोड्ने स्पिड · Steering Sensitivity"
                  valueText={`${Math.round(settings.touchControls.sensitivity * 100)}%`}
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={settings.touchControls.sensitivity}
                  onChange={(sensitivity) => updateTouchControls({ sensitivity })}
                />
              </div>

              <HudLayoutEditor
                touchControls={settings.touchControls}
                onUpdatePosition={(slot, pos) =>
                  updateTouchControls({
                    positions: {
                      ...settings.touchControls.positions,
                      [slot]: pos,
                    },
                  })
                }
                onResetPositions={() =>
                  updateTouchControls({
                    positions: {},
                  })
                }
              />
            </>
          )}

          {activeTab === 'general' && (
            <>
              {/* Hero / Player Name */}
              <label className="flex flex-col gap-1 p-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs">
                <span className="text-[11px] font-bold text-[#5c3a21]">
                  मुख्य पात्रको नाम · Hero Name
                </span>
                <input
                  type="text"
                  maxLength={28}
                  value={settings.playerName}
                  onChange={(e) => update('playerName', e.target.value)}
                  placeholder={DEFAULT_GAME_SETTINGS.playerName}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#fbf6ee] border border-[#d5ba91] focus:border-amber-600 focus:outline-none text-xs sm:text-sm font-bold text-[#2b1810] select-text touch-auto"
                />
              </label>

              <SettingToggleRow
                label="ध्वनि प्रभाव · Sound Effects"
                sublabel="गाडी, हर्न, चरा, खोला र हिँडाइको आवाज · Vehicles, horn, birds, water & footsteps"
                checked={settings.sfxEnabled}
                onToggle={() => {
                  const nextVal = !settings.sfxEnabled;
                  update('sfxEnabled', nextVal);
                  nepaliAudio.setMuted(!nextVal, !settings.voiceEnabled, true);
                  if (nextVal) {
                    nepaliAudio.unlock();
                    nepaliAudio.playUiClick('setting');
                  }
                }}
              />

              <SettingToggleRow
                label="मानिसहरूको AI आवाज · AI Nepali Voices"
                sublabel="सडकका मानिस, पसले, ड्राइभर र पुलिसको नेपाली बोली · People, shopkeepers & police voices"
                checked={settings.voiceEnabled}
                onToggle={() => {
                  const nextVal = !settings.voiceEnabled;
                  update('voiceEnabled', nextVal);
                  nepaliAudio.setMuted(!settings.sfxEnabled, !nextVal, true);
                  if (nextVal) {
                    nepaliAudio.unlock();
                    nepaliAudio.playUiClick('setting');
                  }
                }}
              />

              {/* Install PWA Option (auto-hides once installed) */}
              <PWAInstallButton variant="menu" />

              {onOpenPrivacy && (
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#eef8f2] hover:bg-[#dff2e7] border border-emerald-600/35 text-emerald-900 font-extrabold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Privacy Policy &amp; Data Safety · गोपनीयता नीति</span>
                </button>
              )}

              {/* Reset & Defaults Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#e5d5b5]">
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...DEFAULT_GAME_SETTINGS,
                      graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
                      touchControls: {
                        ...DEFAULT_TOUCH_CONTROLS,
                        positions: {},
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#efe2c8] hover:bg-[#e5d1ab] border border-[#d5ba91] text-[#4a2a14] text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>डिफल्ट · Defaults</span>
                </button>

                {hasSavedGame &&
                  (!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold cursor-pointer"
                    >
                      प्रगति रिसेट · Reset Save
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onResetProgress();
                          setConfirmReset(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        पक्का रिसेट · Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#e7d8be] hover:bg-[#dbc6a3] text-[#4a2a14] text-xs font-bold cursor-pointer"
                      >
                        रद्द
                      </button>
                    </div>
                  ))}
              </div>
            </>
          )}

          {activeTab === 'cheats' && (
            <>
              <div className="px-3 py-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#3b200f] leading-tight">
                      GTA Vice City चिट कोड सूची · Cheat Codes
                    </p>
                    <p className="text-[11px] font-medium text-[#6b4426] leading-snug mt-0.5">
                      खेलिरहेकै बेला किबोर्डमा सिधै टाइप गर्दा वा गेम भित्रै यहाँ थिच्दा चल्छ।
                    </p>
                  </div>
                  {lastTriggeredCheat && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-extrabold">
                      <Sparkles className="w-3 h-3" />
                      {lastTriggeredCheat}
                    </span>
                  )}
                </div>

                {onActivateCheat && (
                  <form
                    onSubmit={(ev) => {
                      ev.preventDefault();
                      const trimmed = cheatCodeInput.trim().toUpperCase();
                      if (!trimmed) return;
                      onActivateCheat(trimmed);
                      setLastTriggeredCheat(trimmed);
                      setCheatCodeInput('');
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={cheatCodeInput}
                      onChange={(e) => setCheatCodeInput(e.target.value.toUpperCase())}
                      placeholder="कोड लेख्नुहोस् (जस्तै ASPIRINE, HESOYAM)..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#fbf6ee] border border-[#d5ba91] focus:border-amber-600 focus:outline-none text-xs font-mono-tabular font-bold text-[#2b1810] select-text touch-auto"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#1c1008] border border-amber-700/40 text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      Activate
                    </button>
                  </form>
                )}
              </div>

              <div className="grid grid-cols-1 @sm:grid-cols-2 gap-2">
                {GTA_CHEAT_CODES.map((entry) => (
                  <div
                    key={entry.code}
                    className="px-3 py-2 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xl leading-none shrink-0">{entry.icon}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-black font-mono-tabular text-[#b45309] tracking-wide truncate">
                          {entry.code}
                        </div>
                        <div className="text-[11px] font-bold text-[#3b200f] truncate">
                          {entry.label}
                        </div>
                        <div className="text-[10px] font-medium text-[#6b4426] truncate">
                          {entry.nepaliLabel}
                        </div>
                      </div>
                    </div>

                    {onActivateCheat ? (
                      <button
                        type="button"
                        onClick={() => {
                          onActivateCheat(entry.code);
                          setLastTriggeredCheat(entry.code);
                        }}
                        className="shrink-0 px-2.5 py-1 rounded-lg bg-[#f4e8d2] hover:bg-amber-500 text-[#4a2a14] hover:text-[#1c1008] border border-[#d5ba91] text-[10px] font-extrabold cursor-pointer transition-colors"
                      >
                        USE
                      </button>
                    ) : (
                      <span className="shrink-0 px-2 py-0.5 rounded bg-[#f4e8d2] border border-[#dfc8a2] text-[10px] font-bold text-[#6b4426]">
                        In-Game
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Bottom Save / Done */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-[#dfd0b4] bg-[#f3e7d1] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              onChange({
                ...DEFAULT_GAME_SETTINGS,
                graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
                touchControls: {
                  ...DEFAULT_TOUCH_CONTROLS,
                  positions: {},
                },
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ead7b7] hover:bg-[#dfc59a] border border-[#d5ba91] text-[#4a2a14] text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">सबै डिफल्ट · Reset All</span>
            <span className="sm:hidden">Reset</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1c1008] border border-amber-600/40 shadow-sm text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            ठीक छ · Done
          </button>
        </div>
      </div>
    </div>
  );
}
