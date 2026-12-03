import { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClass =
    variant === 'menu'
      ? 'w-full py-2.5 px-4 rounded-lg bg-[#2c1f19] hover:bg-[#3b2a22] border border-amber-700/50 text-amber-200 font-medium text-sm transition-colors cursor-pointer flex items-center justify-center gap-2'
      : 'flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#140e0b] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-md';

  if (isInstallable) {
    return (
      <button onClick={() => void install()} className={buttonClass}>
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App · एप राख्नुहोस्</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'menu'
              ? buttonClass
              : 'flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#241914]/90 border border-amber-800/60 text-sm font-medium text-amber-100 hover:bg-[#32231c] transition-colors cursor-pointer whitespace-nowrap'
          }
        >
          <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Install App · iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-xl bg-[#1f1612] border border-amber-800/60 text-[#fbf6ee] p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-amber-200"
                >
                  Install on iPhone / iPad
                </h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1 rounded-lg text-stone-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2.5 text-sm text-stone-200">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-400">1.</span>
                  <span>
                    Tap the <Share className="inline w-4 h-4 text-amber-300 mx-0.5" />{' '}
                    <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-400">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-[#140e0b] font-semibold text-sm transition-colors cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-lg bg-amber-700/95 border border-amber-300/60 px-3 py-1.5 text-xs font-semibold text-amber-50 shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode · अफलाइन मोड</span>
    </div>
  );
}
