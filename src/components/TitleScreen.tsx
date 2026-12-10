import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { TitleDiorama3D } from '../three/TitleDiorama3D';
import { isFullscreenSupported, isInFullscreen, toggleFullscreen } from '../utils/fullscreen';
import { DEFAULT_GAME_SETTINGS, type GameSettings } from '../game/settings';
import { SettingsModal } from './SettingsModal';

interface TitleScreenProps {
  hasSavedGame: boolean;
  muted: boolean;
  settings: GameSettings;
  onToggleMute: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProgress: () => void;
  onStartNew: () => void;
  onContinue: () => void;
}

export function TitleScreen({
  hasSavedGame,
  muted,
  settings,
  onToggleMute,
  onUpdateSettings,
  onResetProgress,
  onStartNew,
  onContinue,
}: TitleScreenProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const dioramaRef = useRef<TitleDiorama3D | null>(null);
  const initialGraphicsRef = useRef(settings.graphics);
  const titleTiltRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isInFullscreen());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const canFullscreen = isFullscreenSupported();

  const displayShopName = settings.shopName.trim() || DEFAULT_GAME_SETTINGS.shopName;
  const displayOwnerName = settings.ownerName.trim() || DEFAULT_GAME_SETTINGS.ownerName;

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
    const container = mountRef.current;
    if (!container) return;

    const diorama = new TitleDiorama3D(container, initialGraphicsRef.current);
    dioramaRef.current = diorama;
    return () => {
      dioramaRef.current = null;
      diorama.dispose();
    };
  }, []);

  useEffect(() => {
    dioramaRef.current?.applyGraphics(settings.graphics);
  }, [settings.graphics]);

  // Subtle hardware-accelerated 3D tilt on the sculpted hero nameplate matching the 3D camera parallax
  useEffect(() => {
    const el = titleTiltRef.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      const rotY = nx * 5.5;
      const rotX = -ny * 4.0;
      el.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
    };

    const onPointerLeave = () => {
      el.style.transform = 'rotateX(0deg) rotateY(0deg)';
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (settingsOpen) {
        if (e.key === 'Escape') {
          setSettingsOpen(false);
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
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
    <div className="relative w-full h-full overflow-hidden bg-[#1b110c] text-[#fbf6ee] select-none touch-none">
      {/* Live interactive 3D Three.js Newari Khaja Ghar diorama */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      />

      {/* Top and bottom edge vignettes — keeps the center 3D scene open while ensuring crisp title contrast */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-44 sm:h-56 bg-gradient-to-b from-black/85 via-[#120b08]/55 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 sm:h-40 bg-gradient-to-t from-[#120b08]/92 via-[#120b08]/45 to-transparent"
        aria-hidden="true"
      />

      {/* Minimal Title Overlay: Custom Shop Name, Sahuji, Play & Settings */}
      <div className="relative z-10 h-full flex flex-col justify-between pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] py-2.5 sm:px-7 sm:py-4 [@media(max-height:480px)]:py-2 pointer-events-none">
        {/* Icon-only audio & fullscreen controls */}
        <div className="flex items-start justify-end gap-2 pointer-events-auto">
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center justify-center p-2 rounded-xl bg-gradient-to-b from-[#3d2113] to-[#211008] border border-amber-600/55 text-amber-200 hover:from-[#4c2917] hover:to-[#29140a] shadow-[inset_0_1px_0_rgba(254,240,138,0.2),0_3px_0_#110703,0_8px_16px_rgba(0,0,0,0.65)] active:translate-y-0.5 active:shadow-[0_1px_0_#110703] transition-all cursor-pointer shrink-0"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-amber-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-amber-400" />
            )}
          </button>
          {canFullscreen && (
            <button
              onClick={() => {
                void toggleFullscreen().then(setIsFullscreen);
              }}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="flex items-center justify-center p-2 rounded-xl bg-gradient-to-b from-[#3d2113] to-[#211008] border border-amber-600/55 text-amber-200 hover:from-[#4c2917] hover:to-[#29140a] shadow-[inset_0_1px_0_rgba(254,240,138,0.2),0_3px_0_#110703,0_8px_16px_rgba(0,0,0,0.65)] active:translate-y-0.5 active:shadow-[0_1px_0_#110703] transition-all cursor-pointer shrink-0"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-amber-400" />
              ) : (
                <Maximize2 className="w-4 h-4 text-amber-400" />
              )}
            </button>
          )}
        </div>

        {/* Sculpted 3D Newari Heritage Title Crest */}
        <div className="title-3d-stage flex flex-col items-center text-center pointer-events-none">
          <div
            ref={titleTiltRef}
            className="flex flex-col items-center transition-transform duration-150 ease-out will-change-transform"
          >
            {/* Traditional Pagoda & Sukunda Kalash brass crest */}
            <svg
              viewBox="0 0 180 46"
              className="w-20 h-5 sm:w-32 sm:h-8 [@media(max-height:480px)]:w-20 [@media(max-height:480px)]:h-5 mb-0.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.92)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="brassCrestGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FEF9C3" />
                  <stop offset="50%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#92400E" />
                </linearGradient>
              </defs>
              <path
                d="M14 40 Q32 24 62 16 L90 5 L118 16 Q148 24 166 40"
                fill="none"
                stroke="url(#brassCrestGrad)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M36 40 Q52 28 90 17 Q128 28 144 40"
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <polygon points="90,1 94,7 90,12 86,7" fill="url(#brassCrestGrad)" />
              <circle cx="90" cy="29" r="5" fill="#F59E0B" />
              <path d="M90 19 Q94 24 90 28 Q86 24 90 19 Z" fill="#FEF08A" />
              <circle cx="26" cy="36" r="2.2" fill="#FBBF24" />
              <circle cx="154" cy="36" r="2.2" fill="#FBBF24" />
            </svg>

            {/* Multi-layer 3D Extruded Main Title */}
            <h1 className="relative inline-block font-display text-[clamp(1.75rem,5.1vw,4.05rem)] [@media(max-height:480px)]:text-[clamp(1.45rem,4.3vw,2.55rem)] tracking-tight leading-[1.04] max-w-[92vw] px-2">
              <span className="title-3d-extrude select-none" aria-hidden="true">
                {displayShopName}
              </span>
              <span className="title-3d-gold-face absolute inset-0">
                {displayShopName}
              </span>
            </h1>

            {/* High-contrast dark 3D carved backing behind Kathmandu Galli & Sahuji */}
            <div className="mt-1.5 sm:mt-2 inline-flex items-center justify-center gap-2 px-3.5 py-1 rounded-lg bg-black/82 border border-amber-500/40 shadow-[inset_0_1px_0_rgba(254,240,138,0.16),0_3px_0_#070301,0_10px_20px_rgba(0,0,0,0.9)] text-[11px] sm:text-sm [@media(max-height:480px)]:text-[10px] font-semibold tracking-[0.08em] text-amber-200 text-emboss-3d">
              <span className="text-amber-400" aria-hidden="true">◆</span>
              <span>Kathmandu Galli · {displayOwnerName}</span>
              <span className="text-amber-400" aria-hidden="true">◆</span>
            </div>
          </div>
        </div>

        {/* Small breathing space keeping the center 3D platter visible while lifting Play higher */}
        <div className="flex-[0.28] min-h-[0.75rem]" aria-hidden="true" />

        {/* Play & Settings buttons side-by-side */}
        <div className="flex items-center justify-center gap-2.5 sm:gap-3.5 pointer-events-auto">
          <button
            onClick={hasSavedGame ? onContinue : onStartNew}
            className="flex items-center gap-2.5 px-8 sm:px-11 py-2.5 sm:py-3.5 [@media(max-height:480px)]:py-2 rounded-xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 hover:from-amber-200 hover:via-amber-400 hover:to-amber-600 text-[#1a0c05] font-display text-lg sm:text-2xl tracking-wide border border-amber-200/80 shadow-[inset_0_2px_0_rgba(255,255,255,0.55),0_6px_0_#78350f,0_16px_30px_rgba(0,0,0,0.82)] active:translate-y-1 active:shadow-[0_2px_0_#78350f] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-5 h-5 fill-current drop-shadow-[0_1px_0_rgba(255,255,255,0.4)]" />
            <span className="drop-shadow-[0_1px_0_rgba(255,248,220,0.45)]">Play</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="सेटिङ · Settings"
            className="flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3.5 [@media(max-height:480px)]:py-2 rounded-xl bg-gradient-to-b from-[#4c2b18] via-[#341c0f] to-[#1e0f07] hover:from-[#5d351e] hover:via-[#3f2212] hover:to-[#271309] text-amber-100 font-display text-base sm:text-xl tracking-wide border border-amber-500/60 shadow-[inset_0_1.5px_0_rgba(254,240,138,0.28),0_6px_0_#110703,0_16px_30px_rgba(0,0,0,0.82)] active:translate-y-1 active:shadow-[0_2px_0_#110703] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
            <span>सेटिङ · Settings</span>
          </button>
        </div>

        {/* Lower spacer lifting Play upward away from the bottom edge */}
        <div className="flex-[0.72] min-h-[2rem] sm:min-h-[3.5rem] [@media(max-height:480px)]:min-h-[1.5rem]" aria-hidden="true" />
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
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

