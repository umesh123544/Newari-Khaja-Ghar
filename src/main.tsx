import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

// Recover automatically once if a stale cached HTML tries to load an outdated Vite chunk after deploy
window.addEventListener('vite:preloadError', () => {
  try {
    const key = 'ktm_city_preload_reload_at';
    const last = Number(sessionStorage.getItem(key) || '0');
    const now = Date.now();
    if (now - last > 10000) {
      sessionStorage.setItem(key, String(now));
      window.location.reload();
    }
  } catch {
    // ignore storage access issues
  }
});

if (import.meta.env.DEV) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          const urls = [
            reg.active?.scriptURL,
            reg.waiting?.scriptURL,
            reg.installing?.scriptURL,
          ];
          if (urls.some((u) => u?.includes('dev-sw.js'))) {
            void reg.unregister();
          }
        }
      })
      .catch(() => {});
  }
} else {
  const hadController =
    'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        void registration.update();
      }
    },
  });
}

import { ErrorBoundary } from './firebase/ErrorBoundary';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

