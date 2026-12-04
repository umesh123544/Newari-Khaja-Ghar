import { useState } from 'react';
import { Check, Copy, Download, Share, Share2, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu';
}

const SHARED_APP_URL =
  'https://ais-pre-uphxambgkgpztvw4xosz3f-593734341288.asia-southeast1.run.app/';

function getShareUrl(): string {
  if (typeof window === 'undefined') return SHARED_APP_URL;
  const { origin, hostname } = window.location;
  if (hostname.startsWith('ais-dev-') || hostname === 'localhost' || hostname === '127.0.0.1') {
    return SHARED_APP_URL;
  }
  return origin + '/';
}

export function ShareGameButton({ variant = 'header' }: PWAInstallButtonProps) {
  const [openMenu, setOpenMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareTitle = 'Newari Khaja Ghar · नेवारी खाजा घर';
  const shareText =
    'नेवारी खाजा घर 3D खेल खेल्नुहोस्! बारा, छोइला, योमरी र जुजु धौ बनाएर ग्राहकलाई खुवाउनुहोस्:';
  const shareUrl = getShareUrl();
  const combinedShareMessage = `${shareText}\n${shareUrl}`;
  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    combinedShareMessage
  )}`;

  const handleShareClick = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const isIOS =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

      try {
        if (!isIOS) {
          const res = await fetch('/og-share-card.jpg');
          if (res.ok) {
            const blob = await res.blob();
            const imgFile = new File([blob], 'newari-khaja-ghar.jpg', {
              type: 'image/jpeg',
            });
            // Put the link directly inside `text` (and omit separate `url`) so Android/WhatsApp
            // keeps the photo + message + clickable link together in a single message.
            if (navigator.canShare?.({ files: [imgFile], text: combinedShareMessage })) {
              await navigator.share({
                title: shareTitle,
                text: combinedShareMessage,
                files: [imgFile],
              });
              return;
            }
          }
        }

        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    setOpenMenu((v) => !v);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(combinedShareMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => void handleShareClick()}
        aria-label="Share game on WhatsApp or social apps"
        className={
          variant === 'menu'
            ? 'w-full py-2.5 px-4 rounded-lg bg-[#2c1f19] hover:bg-[#3b2a22] border border-amber-700/50 text-amber-100 font-medium text-sm transition-colors cursor-pointer flex items-center justify-center gap-2'
            : 'flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-[#3d2113] to-[#211008] border border-amber-600/55 text-xs sm:text-sm font-semibold text-amber-100 hover:from-[#4c2917] hover:to-[#29140a] shadow-[inset_0_1px_0_rgba(254,240,138,0.2),0_3px_0_#110703,0_8px_16px_rgba(0,0,0,0.65)] active:translate-y-0.5 active:shadow-[0_1px_0_#110703] transition-all cursor-pointer whitespace-nowrap shrink-0 text-emboss-3d'
        }
      >
        <Share2 className="w-4 h-4 text-amber-400 shrink-0" />
        <span>Share · सेयर</span>
      </button>

      {openMenu && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-dialog-title"
        >
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-xl bg-[#1f1612] border border-amber-800/60 text-[#fbf6ee] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3
                  id="share-dialog-title"
                  className="font-display text-lg font-bold text-amber-200"
                >
                  Share Khaja Ghar · सेयर गर्नुहोस्
                </h3>
                <p className="text-xs text-stone-300 mt-0.5">
                  Send the game link &amp; preview picture on WhatsApp.
                </p>
              </div>
              <button
                onClick={() => setOpenMenu(false)}
                aria-label="Close share dialog"
                className="p-1 rounded-lg text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <img
              src="/og-share-card.jpg"
              alt="Newari Khaja Ghar share preview card"
              className="w-full h-auto rounded-lg border border-amber-900/50 mb-4"
            />

            <div className="flex flex-col gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                <span>WhatsApp मा सेयर गर्नुहोस्</span>
              </a>

              <button
                onClick={() => void handleCopy()}
                className="w-full py-2.5 px-4 rounded-lg bg-[#2c1f19] hover:bg-[#3b2a22] border border-amber-800/50 text-amber-100 font-medium text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Link Copied!' : 'लिङ्क कपी गर्नुहोस्'}</span>
              </button>

              <a
                href="/og-share-card.jpg"
                download="newari-khaja-ghar.jpg"
                className="w-full py-2 px-4 rounded-lg text-amber-300/90 hover:text-amber-200 hover:bg-[#2a1d17] text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save Preview Image (.jpg)</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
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
      : 'flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 border border-amber-200/70 text-[#1a0f08] text-xs sm:text-sm font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_3px_0_#78350f,0_8px_16px_rgba(0,0,0,0.65)] active:translate-y-0.5 active:shadow-[0_1px_0_#78350f] transition-all cursor-pointer whitespace-nowrap shrink-0';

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
              : 'flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-[#3d2113] to-[#211008] border border-amber-600/55 text-xs sm:text-sm font-semibold text-amber-100 hover:from-[#4c2917] hover:to-[#29140a] shadow-[inset_0_1px_0_rgba(254,240,138,0.2),0_3px_0_#110703,0_8px_16px_rgba(0,0,0,0.65)] active:translate-y-0.5 active:shadow-[0_1px_0_#110703] transition-all cursor-pointer whitespace-nowrap shrink-0 text-emboss-3d'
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
            <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-xl bg-[#1f1612] border border-amber-800/60 text-[#fbf6ee] p-6 shadow-2xl">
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
