import { useEffect, useRef } from 'react';
import { Clock, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { OfflineIndicator, PWAInstallButton, ShareGameButton } from './PWAInstallButton';
import { TitleDiorama3D } from '../three/TitleDiorama3D';
import { useLocalDateTime } from '../utils/localDateTime';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedDay: number;
  savedMoney: number;
  savedShopTitle: string;
  muted: boolean;
  onToggleMute: () => void;
  onStartNew: () => void;
  onContinue: () => void;
}

export function TitleScreen({
  hasSavedGame,
  savedDay,
  savedMoney,
  savedShopTitle,
  muted,
  onToggleMute,
  onStartNew,
  onContinue,
}: TitleScreenProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const titleTiltRef = useRef<HTMLDivElement | null>(null);
  const localClock = useLocalDateTime();

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const diorama = new TitleDiorama3D(container);
    return () => {
      diorama.dispose();
    };
  }, []);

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
  }, [hasSavedGame, onContinue, onStartNew]);

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-[#1b110c] text-[#fbf6ee] select-none">
      {/* Live interactive 3D Three.js Newari Khaja Ghar diorama */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      />

      {/* Top and bottom edge vignettes only — keeps the center 3D scene open and luminous */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-44 sm:h-52 bg-gradient-to-b from-[#120b08]/88 via-[#120b08]/42 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-36 sm:h-48 bg-gradient-to-t from-[#120b08]/92 via-[#120b08]/45 to-transparent"
        aria-hidden="true"
      />

      <OfflineIndicator />

      {/* Game HUD overlay */}
      <div className="relative z-10 h-full flex flex-col justify-between px-3 py-2.5 sm:px-7 sm:py-4 [@media(max-height:480px)]:py-2 pointer-events-none">
        {/* Top bar: Carved 3D wood & brass metadata plaque (left) & tactile 3D utility keys (right) */}
        <div className="flex flex-wrap items-start justify-between gap-2 pointer-events-auto">
          <div className="wood-plaque-3d inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[11px] sm:text-xs text-amber-100 text-emboss-3d">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-mono-tabular whitespace-nowrap">{localClock.dateText}</span>
              <span className="text-amber-500/60" aria-hidden="true">·</span>
              <span className="font-mono-tabular font-semibold text-amber-300 whitespace-nowrap">
                {localClock.timeText}
              </span>
              <span className="hidden lg:inline text-[10px] text-amber-200/75 whitespace-nowrap">
                ({localClock.regionLabel})
              </span>
            </span>

            {hasSavedGame && (
              <>
                <span className="text-amber-500/50" aria-hidden="true">|</span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="font-semibold text-amber-300 truncate max-w-[120px] sm:max-w-[180px]">
                    {savedShopTitle}
                  </span>
                  <span className="text-amber-500/60" aria-hidden="true">·</span>
                  <span className="font-mono-tabular">Day {savedDay}</span>
                  <span className="text-amber-500/60" aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-semibold text-emerald-300">
                    Rs. {savedMoney.toLocaleString()}
                  </span>
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <ShareGameButton variant="header" />
            <PWAInstallButton variant="header" />
            <button
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio and Nepali voice' : 'Mute audio and Nepali voice'}
              className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-[#3d2113] to-[#211008] border border-amber-600/55 text-xs sm:text-sm font-semibold text-amber-100 hover:from-[#4c2917] hover:to-[#29140a] shadow-[inset_0_1px_0_rgba(254,240,138,0.2),0_3px_0_#110703,0_8px_16px_rgba(0,0,0,0.65)] active:translate-y-0.5 active:shadow-[0_1px_0_#110703] transition-all cursor-pointer whitespace-nowrap shrink-0 text-emboss-3d"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-amber-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-400" />
              )}
              <span className="hidden sm:inline">{muted ? 'Sound Off' : 'Voice & Sound'}</span>
            </button>
          </div>
        </div>

        {/* Sculpted 3D Newari Heritage Title Crest */}
        <div className="title-3d-stage flex flex-col items-center text-center mt-0.5 sm:mt-1 pointer-events-none">
          <div
            ref={titleTiltRef}
            className="flex flex-col items-center transition-transform duration-150 ease-out will-change-transform"
          >
            {/* Traditional Pagoda & Sukunda Kalash brass crest */}
            <svg
              viewBox="0 0 180 46"
              className="w-24 h-6 sm:w-36 sm:h-9 [@media(max-height:480px)]:w-20 [@media(max-height:480px)]:h-5 mb-0.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.92)]"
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

            {/* Carved Wooden & Brass Torana Nameplate for नेवारी खाजा घर */}
            <div className="wood-plaque-3d relative inline-flex items-center gap-2.5 px-4 py-1 sm:px-6 sm:py-1.5 rounded-lg mb-1.5 sm:mb-2 [@media(max-height:480px)]:mb-1">
              <span
                className="w-1.5 h-1.5 rotate-45 bg-amber-400 shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                aria-hidden="true"
              />
              <span className="relative inline-block font-display text-sm sm:text-lg [@media(max-height:480px)]:text-xs tracking-wider leading-tight">
                <span className="title-3d-nepali-extrude select-none" aria-hidden="true">
                  नेवारी खाजा घर
                </span>
                <span className="title-3d-nepali-face absolute inset-0">
                  नेवारी खाजा घर
                </span>
              </span>
              <span
                className="w-1.5 h-1.5 rotate-45 bg-amber-400 shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                aria-hidden="true"
              />
            </div>

            {/* Multi-layer 3D Extruded Main Title: Newari Khaja Ghar */}
            <h1 className="relative inline-block font-display text-[clamp(1.85rem,5.4vw,4.15rem)] [@media(max-height:480px)]:text-[clamp(1.55rem,4.5vw,2.65rem)] tracking-tight leading-[1.02]">
              <span className="title-3d-extrude select-none" aria-hidden="true">
                Newari Khaja Ghar
              </span>
              <span className="title-3d-gold-face absolute inset-0">
                Newari Khaja Ghar
              </span>
            </h1>

            {/* Sculpted brass architectural subtitle (unboxed, 3D embossed) */}
            <div className="mt-1 sm:mt-1.5 flex items-center justify-center gap-2 text-[11px] sm:text-sm [@media(max-height:480px)]:text-[10px] font-semibold tracking-[0.14em] text-amber-200/95 text-emboss-3d">
              <span className="text-amber-400" aria-hidden="true">◆</span>
              <span>काठमाडौँ गल्ली · 3D Street Kitchen</span>
              <span className="text-amber-400" aria-hidden="true">◆</span>
            </div>
          </div>
        </div>

        {/* Open center viewport so the 3D animated Samay Baji, stove, lamps, dog & street traffic stay visible */}
        <div className="flex-1 min-h-[2.5rem]" aria-hidden="true" />

        {/* Bottom-center tactile 3D carved arcade action dock */}
        <div className="flex flex-col items-center gap-2 sm:gap-2.5 pb-0.5 pointer-events-auto">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {hasSavedGame ? (
              <>
                <button
                  onClick={onContinue}
                  className="flex items-center gap-2.5 px-7 sm:px-10 py-2.5 sm:py-3.5 [@media(max-height:480px)]:py-2 rounded-xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 hover:from-amber-200 hover:via-amber-400 hover:to-amber-600 text-[#1a0c05] font-display text-base sm:text-2xl tracking-wide border border-amber-200/80 shadow-[inset_0_2px_0_rgba(255,255,255,0.55),0_6px_0_#78350f,0_16px_30px_rgba(0,0,0,0.82)] active:translate-y-1 active:shadow-[0_2px_0_#78350f] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current drop-shadow-[0_1px_0_rgba(255,255,255,0.4)]" />
                  <span className="drop-shadow-[0_1px_0_rgba(255,248,220,0.45)]">Play Game</span>
                </button>
                <button
                  onClick={onStartNew}
                  className="flex items-center gap-2 px-5 sm:px-7 py-2.5 sm:py-3.5 [@media(max-height:480px)]:py-2 rounded-xl bg-gradient-to-b from-[#4a2817] via-[#31190d] to-[#1e0e07] hover:from-[#5c331e] hover:to-[#29140a] text-amber-100 font-display text-sm sm:text-xl tracking-wide border border-amber-600/60 shadow-[inset_0_1px_0_rgba(254,240,138,0.22),0_5px_0_#110703,0_12px_22px_rgba(0,0,0,0.75)] active:translate-y-1 active:shadow-[0_1px_0_#110703] transition-all cursor-pointer whitespace-nowrap shrink-0 text-emboss-3d"
                >
                  <RotateCcw className="w-4 h-4 text-amber-400" />
                  <span>New Game</span>
                </button>
              </>
            ) : (
              <button
                onClick={onStartNew}
                className="flex items-center gap-2.5 px-8 sm:px-12 py-3 sm:py-4 [@media(max-height:480px)]:py-2.5 rounded-xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 hover:from-amber-200 hover:via-amber-400 hover:to-amber-600 text-[#1a0c05] font-display text-lg sm:text-2xl tracking-wide border border-amber-200/80 shadow-[inset_0_2px_0_rgba(255,255,255,0.55),0_6px_0_#78350f,0_16px_30px_rgba(0,0,0,0.82)] active:translate-y-1 active:shadow-[0_2px_0_#78350f] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-5 h-5 fill-current drop-shadow-[0_1px_0_rgba(255,255,255,0.4)]" />
                <span className="drop-shadow-[0_1px_0_rgba(255,248,220,0.45)]">Play Game</span>
              </button>
            )}
          </div>

          <p className="[@media(max-height:420px)]:hidden text-[10px] sm:text-xs text-amber-200/90 font-mono-tabular tracking-wide text-center text-emboss-3d">
            Enter to Play · Cook · Serve · Galla Change · B Shop · M Mute
          </p>
        </div>
      </div>
    </div>
  );
}
