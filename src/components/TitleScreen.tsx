import { useEffect, useState } from 'react';
import { Globe, MapPin, Maximize2, Minimize2, Play, Settings, ShieldCheck } from 'lucide-react';
import kathmanduHomeBg from '../assets/images/kathmandu_city_home_1796978126017.jpg';
import { isFullscreenSupported, isInFullscreen, toggleFullscreen } from '../utils/fullscreen';
import { DEFAULT_GAME_SETTINGS, type GameSettings } from '../game/settings';
import { nepaliAudio } from '../audio/nepaliAudio';
import { SettingsModal } from './SettingsModal';
import { PWAInstallButton, ShareGameButton } from './PWAInstallButton';
import type { StudioTabId } from './FeatureStudioModal';

interface TitleScreenProps {
  hasSavedGame: boolean;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProgress: () => void;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenStudio?: (tab?: StudioTabId) => void;
  onOpenOnline?: () => void;
  onOpenPrivacy?: () => void;
  onlineActiveCount?: number;
  onlineRoomId?: string;
}

export function TitleScreen({
  hasSavedGame,
  settings,
  onUpdateSettings,
  onResetProgress,
  onStartNew,
  onContinue,
  onOpenStudio,
  onOpenOnline,
  onOpenPrivacy,
  onlineActiveCount = 0,
  onlineRoomId,
}: TitleScreenProps) {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isInFullscreen());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const canFullscreen = isFullscreenSupported();

  const displayCityName = 'Kathmandu City';
  const displayPlayerName = settings.playerName.trim() || DEFAULT_GAME_SETTINGS.playerName;

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(isInFullscreen());
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }
      if (settingsOpen) {
        if (e.key === 'Escape') {
          setSettingsOpen(false);
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        nepaliAudio.unlock();
        nepaliAudio.playUiClick('play');
        if (hasSavedGame) {
          onContinue();
        } else {
          onStartNew();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [hasSavedGame, onContinue, onStartNew, settingsOpen]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#140d09] text-[#fbf6ee] select-none touch-none">
      {/* Full-bleed Kathmandu City Home Screen Artwork (picture-only backdrop) */}
      <div
        className="absolute inset-0 w-full h-full bg-gradient-to-b from-[#1e293b] via-[#451a03] to-[#140d09]"
        aria-hidden="true"
      >
        {!imageFailed && (
          <img
            src={kathmanduHomeBg}
            alt="Kathmandu City valley panorama with traditional Newari house, street vehicles, stupa, and Himalayas"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        )}
      </div>

      {/* Measured contrast scrims at top and bottom edges while keeping the center artwork vivid */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-44 sm:h-56 bg-gradient-to-b from-black/75 via-black/35 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 sm:h-52 bg-gradient-to-t from-black/82 via-black/40 to-transparent"
        aria-hidden="true"
      />

      {/* Home Page Overlay: Fullscreen, Title, Play & Settings */}
      <div className="relative z-10 h-full flex flex-col justify-between pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] py-2.5 sm:px-7 sm:py-4 [@media(max-height:480px)]:py-2 pointer-events-none">
        {/* Top Bar: PWA Install & Share on Left, Fullscreen on Right */}
        <div className="flex items-start justify-between gap-2 pointer-events-auto">
          <div className="flex items-center gap-2 flex-wrap">
            <PWAInstallButton variant="header" />
            <ShareGameButton variant="header" />
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={() => {
                  nepaliAudio.unlock();
                  nepaliAudio.playUiClick('setting');
                  onOpenPrivacy();
                }}
                aria-label="Privacy Policy and Data Safety"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-black/55 hover:bg-black/75 border border-emerald-400/50 text-xs font-semibold text-emerald-100 shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Privacy</span>
              </button>
            )}
          </div>

          {canFullscreen && (
            <button
              type="button"
              onClick={() => {
                nepaliAudio.unlock();
                nepaliAudio.playUiClick('setting');
                void toggleFullscreen().then(setIsFullscreen);
              }}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="flex items-center justify-center min-w-[40px] min-h-[40px] p-2 rounded-xl bg-black/55 hover:bg-black/75 border border-amber-400/50 text-amber-200 shadow-lg transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-amber-300" />
              ) : (
                <Maximize2 className="w-4 h-4 text-amber-300" />
              )}
            </button>
          )}
        </div>

        {/* Kathmandu City Title Header */}
        <div className="flex flex-col items-center text-center pointer-events-none">
          <h1
            className="font-display text-[clamp(2rem,5.4vw,4.35rem)] [@media(max-height:480px)]:text-[clamp(1.55rem,4.5vw,2.75rem)] tracking-tight leading-[1.04] max-w-[92%] px-2 font-black text-transparent bg-clip-text bg-gradient-to-b from-[#fffbeb] via-[#fde68a] to-[#f59e0b]"
            style={{
              textWrap: 'balance',
              filter: 'drop-shadow(0 4px 14px rgba(0, 0, 0, 0.85))',
            }}
          >
            {displayCityName}
          </h1>

          <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm [@media(max-height:480px)]:text-[11px] font-semibold tracking-wide text-amber-100/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            <span>काठमाडौँ सिटी</span>
            <span className="mx-2 text-amber-300" aria-hidden="true">·</span>
            <span>{displayPlayerName}</span>
          </p>
        </div>

        <div className="flex-[0.35] min-h-[1rem]" aria-hidden="true" />

        {/* Play & Settings Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-5 pointer-events-auto pb-2 sm:pb-4">
          <div className="relative group animate-home-play">
            <span
              className="pointer-events-none absolute -inset-1 rounded-2xl bg-gradient-to-r from-amber-400/60 via-yellow-200/70 to-orange-500/60 blur-md animate-home-glow"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => {
                nepaliAudio.unlock();
                nepaliAudio.playUiClick('play');
                if (hasSavedGame) {
                  onContinue();
                } else {
                  onStartNew();
                }
              }}
              className="relative overflow-hidden flex items-center gap-2.5 min-h-[46px] px-6 sm:px-11 py-2.5 sm:py-3.5 [@media(max-height:480px)]:py-2 rounded-xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 hover:from-amber-200 hover:via-amber-400 hover:to-amber-600 text-[#1a0c05] font-display text-lg sm:text-2xl font-extrabold tracking-wide border border-amber-100/90 shadow-[0_12px_28px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:scale-[1.04] active:scale-95 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
            >
              <span
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent animate-home-sheen"
                aria-hidden="true"
              />
              <Play className="relative z-10 w-5 h-5 fill-current transition-transform duration-200 group-hover:translate-x-0.5 group-hover:scale-110" />
              <span className="relative z-10">Play</span>
            </button>
          </div>

          <div className="relative group animate-home-settings">
            <span
              className="pointer-events-none absolute -inset-0.5 rounded-2xl bg-gradient-to-r from-amber-500/35 via-amber-300/40 to-amber-600/35 blur-sm opacity-65 group-hover:opacity-100 transition-opacity duration-200"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => {
                nepaliAudio.unlock();
                nepaliAudio.playUiClick('setting');
                setSettingsOpen(true);
              }}
              aria-label="सेटिङ · Settings"
              className="relative overflow-hidden flex items-center gap-2 min-h-[46px] px-4 sm:px-6 py-2.5 sm:py-3.5 [@media(max-height:480px)]:py-2 rounded-xl bg-black/75 hover:bg-black/88 text-amber-100 font-display text-base sm:text-xl font-bold tracking-wide border border-amber-400/65 group-hover:border-amber-300 shadow-[0_12px_28px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:scale-[1.04] active:scale-95 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <span
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-amber-200/20 to-transparent animate-home-sheen"
                style={{ animationDelay: '1.4s' }}
                aria-hidden="true"
              />
              <Settings className="relative z-10 w-4 h-4 sm:w-5 sm:h-5 text-amber-300 animate-home-gear transition-transform duration-300 group-hover:rotate-90" />
              <span className="relative z-10">सेटिङ · Settings</span>
            </button>
          </div>

          {onOpenOnline && (
            <button
              type="button"
              onClick={() => {
                nepaliAudio.unlock();
                nepaliAudio.playUiClick('play');
                onOpenOnline();
              }}
              className="flex items-center gap-2 min-h-[46px] px-4 sm:px-6 py-2.5 sm:py-3.5 [@media(max-height:480px)]:py-2 rounded-xl bg-gradient-to-b from-cyan-500/95 to-teal-700/95 hover:from-cyan-400 hover:to-teal-600 text-white font-display text-sm sm:text-lg font-extrabold tracking-wide border border-cyan-200/80 shadow-[0_12px_28px_rgba(0,0,0,0.75)] transition-transform duration-150 hover:scale-[1.04] active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-100" />
              <span>
                Online
                {onlineActiveCount > 0
                  ? ` (${onlineActiveCount})`
                  : onlineRoomId
                    ? ` · ${onlineRoomId}`
                    : ''}
              </span>
            </button>
          )}

          {onOpenStudio && (
            <button
              type="button"
              onClick={() => {
                nepaliAudio.unlock();
                nepaliAudio.playUiClick('setting');
                onOpenStudio('maps');
              }}
              className="flex items-center gap-2 min-h-[46px] px-3.5 sm:px-5 py-2.5 sm:py-3.5 [@media(max-height:480px)]:py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-cyan-200 font-display text-sm sm:text-lg font-bold tracking-wide border border-cyan-400/60 shadow-[0_12px_28px_rgba(0,0,0,0.75)] transition-transform duration-150 hover:scale-[1.04] active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-300" />
              <span>Maps & AI</span>
            </button>
          )}
        </div>

        <div className="flex-[0.45] min-h-[1rem] sm:min-h-[2rem]" aria-hidden="true" />
      </div>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          hasSavedGame={hasSavedGame}
          onChange={onUpdateSettings}
          onResetProgress={() => {
            onResetProgress();
            setSettingsOpen(false);
          }}
          onOpenPrivacy={onOpenPrivacy}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
