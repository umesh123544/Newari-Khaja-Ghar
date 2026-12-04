import { useEffect } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { OfflineIndicator, PWAInstallButton, ShareGameButton } from './PWAInstallButton';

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
    <div className="relative w-full h-dvh overflow-hidden bg-[#140e0b] text-[#fbf6ee]">
      {/* Atmospheric generated key art backdrop */}
      <img
        src="/src/assets/images/title_newari_hero_1796187021126.jpg"
        alt="Traditional Nepali roadside Newari Khaja Ghar at dusk"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Measured contrast scrim preserving the glowing shop art on the right */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#140e0b]/95 via-[#140e0b]/78 to-[#140e0b]/25"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#140e0b]/90 via-transparent to-[#140e0b]/50"
        aria-hidden="true"
      />

      <OfflineIndicator />

      {/* Responsive scrollable layout for portrait & compact mobile landscape */}
      <div className="relative z-10 h-full overflow-y-auto px-5 py-4 sm:px-10 sm:py-6 flex flex-col justify-between">
        {/* Top right sound, share & PWA install controls */}
        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 shrink-0 mb-3">
          <ShareGameButton variant="header" />
          <PWAInstallButton variant="header" />
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio and Nepali voice' : 'Mute audio and Nepali voice'}
            className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-[#241914]/90 border border-amber-900/50 text-xs sm:text-sm font-medium text-amber-100 hover:bg-[#32231c] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
            <span className="whitespace-nowrap">{muted ? 'Sound Off' : 'Nepali Voice & Sound'}</span>
          </button>
        </div>

        {/* Left calm negative space title lockup */}
        <div className="max-w-2xl my-auto py-2 sm:py-6 sm:px-4">
          {/* Bespoke inline SVG Newari Carved Arch & Sukunda Crest */}
          <svg viewBox="0 0 120 44" className="w-20 h-8 sm:w-28 sm:h-11 mb-3 sm:mb-5 text-amber-400" aria-hidden="true">
            <path
              d="M8 38 L20 22 L42 12 L60 4 L78 12 L100 22 L112 38"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M24 38 L34 26 L60 15 L86 26 L96 38"
              fill="none"
              stroke="#EA580C"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="60" cy="27" r="4.5" fill="#F59E0B" />
            <path d="M60 19 Q63 23 60 26 Q57 23 60 19 Z" fill="#FEF08A" />
          </svg>

          <p className="text-xs sm:text-sm font-medium text-amber-300/90 tracking-wide mb-1.5 sm:mb-2">
            नेवारी खाजा घर · Kathmandu Roadside Kitchen
          </p>

          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#fbf6ee] leading-[1.06] text-balance mb-3 sm:mb-4">
            Newari Khaja Ghar
          </h1>

          <p className="text-sm sm:text-lg text-stone-200/90 leading-relaxed max-w-lg mb-5 sm:mb-8">
            Open your roadside Newari eatery. Grill sizzling Bara and Choila, pour chilled Juju Dhau,
            unlock authentic dishes, and decorate your shop to welcome the whole street.
          </p>

          {hasSavedGame && (
            <div className="mb-4 sm:mb-5 text-xs sm:text-sm text-amber-200/90 flex flex-wrap items-center gap-2">
              <span>Saved Shop: {savedShopTitle}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">Day {savedDay}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">Rs. {savedMoney.toLocaleString()}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-5 sm:mb-10">
            {hasSavedGame ? (
              <>
                <button
                  onClick={onContinue}
                  className="px-6 sm:px-7 py-3 sm:py-3.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#140e0b] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  Continue Shop · पसल खोलौँ
                </button>
                <button
                  onClick={onStartNew}
                  className="px-5 py-3 sm:py-3.5 rounded-lg bg-[#2a1d17]/90 hover:bg-[#38271f] border border-amber-800/60 text-amber-100 font-medium text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  New Career
                </button>
              </>
            ) : (
              <button
                onClick={onStartNew}
                className="px-7 sm:px-8 py-3 sm:py-3.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#140e0b] font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                Open Shop · पसल खोलौँ
              </button>
            )}
          </div>

          {/* Single flat control-hint line */}
          <p className="text-[11px] sm:text-sm text-stone-300/80 font-mono-tabular">
            Prepare Real Ingredients · Serve Customers · Collect Cash &amp; Give Change · B Shop · M Mute · Esc Pause
          </p>
        </div>

        <div className="shrink-0 h-2" aria-hidden="true" />
      </div>
    </div>
  );
}
