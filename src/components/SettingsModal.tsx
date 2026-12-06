import { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { DEFAULT_GAME_SETTINGS, type GameSettings } from '../game/settings';

interface SettingsModalProps {
  settings: GameSettings;
  hasSavedGame: boolean;
  onChange: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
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
        className={`shrink-0 min-w-[64px] px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors border cursor-pointer ${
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

export function SettingsModal({
  settings,
  hasSavedGame,
  onChange,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-3 py-4 sm:p-4 overflow-hidden pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="सेटिङ · Game Settings"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="@container w-full max-w-xl max-h-[92%] flex flex-col rounded-xl sm:rounded-2xl bg-[#fbf6ee] border-2 border-[#d5ba91] text-[#2b1810] shadow-2xl overflow-hidden">
        {/* Light Cream Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-[#dfd0b4] bg-[#f3e7d1] shrink-0">
          <div>
            <h2 className="font-display text-base sm:text-lg text-[#4a2a14] font-extrabold leading-tight">
              सेटिङ · Settings
            </h2>
            <p className="text-[11px] font-medium text-[#6b4426]">
              पसल नाम, साहुजी र खेल व्यवस्थापन
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 sm:p-2 rounded-xl bg-[#ead7b7] hover:bg-[#dfc59a] text-[#4a2a14] border border-[#d5ba91] cursor-pointer"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5 py-3 flex flex-col gap-3 touch-auto">
          {/* Shop Name & Owner Name */}
          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1 p-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs">
              <span className="text-[11px] font-bold text-[#5c3a21]">
                पसलको नाम · Shop Name
              </span>
              <input
                type="text"
                maxLength={32}
                value={settings.shopName}
                onChange={(e) => update('shopName', e.target.value)}
                placeholder={DEFAULT_GAME_SETTINGS.shopName}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#fbf6ee] border border-[#d5ba91] focus:border-amber-600 focus:outline-none text-xs sm:text-sm font-bold text-[#2b1810] select-text touch-auto"
              />
            </label>

            <label className="flex flex-col gap-1 p-2.5 rounded-xl bg-[#fffdf8] border border-[#dfc8a2] shadow-xs">
              <span className="text-[11px] font-bold text-[#5c3a21]">
                साहुजीको नाम · Sahuji Name
              </span>
              <input
                type="text"
                maxLength={24}
                value={settings.ownerName}
                onChange={(e) => update('ownerName', e.target.value)}
                placeholder={DEFAULT_GAME_SETTINGS.ownerName}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#fbf6ee] border border-[#d5ba91] focus:border-amber-600 focus:outline-none text-xs sm:text-sm font-bold text-[#2b1810] select-text touch-auto"
              />
            </label>
          </div>

          {/* Audio & Music Toggles */}
          <div className="flex flex-col gap-2">
            <SettingToggleRow
              label="नेवारी सङ्गीत (शीर्षक) · Title Newari Music"
              sublabel="शीर्षक पेजमा मात्र नेवारी बाजा र मुरली बज्ने"
              checked={settings.titleMusicEnabled}
              onToggle={() => update('titleMusicEnabled', !settings.titleMusicEnabled)}
            />
            <SettingToggleRow
              label="साउन्ड इफेक्ट · Cooking & Cash SFX"
              sublabel="तावा झिरझिर, भाँडा र गल्लाको आवाज"
              checked={settings.sfxEnabled}
              onToggle={() => update('sfxEnabled', !settings.sfxEnabled)}
            />
            <SettingToggleRow
              label="नेपाली आवाज · AI Nepali Voice"
              sublabel="ग्राहकको अर्डर र काजी दाइको आवाज"
              checked={settings.voiceEnabled}
              onToggle={() => update('voiceEnabled', !settings.voiceEnabled)}
            />
          </div>

          {/* Gameplay Preferences */}
          <div className="flex flex-col gap-2">
            <SettingToggleRow
              label="गाइड एरो · Helper Guide Arrow"
              sublabel="परिकार बनाउन अर्को चरण देखाउने एरो"
              checked={settings.showGuideArrow}
              onToggle={() => update('showGuideArrow', !settings.showGuideArrow)}
            />
            <SettingToggleRow
              label="अटो चुलो · Auto-Light Stove"
              sublabel="तातो खाजा छान्दा चुलो आफैँ बल्ने"
              checked={settings.autoLightStove}
              onToggle={() => update('autoLightStove', !settings.autoLightStove)}
            />
          </div>

          {/* Reset & Defaults Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#e5d5b5]">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_GAME_SETTINGS })}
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
        </div>

        {/* Bottom Save / Done */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-[#dfd0b4] bg-[#f3e7d1] flex justify-end shrink-0">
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
