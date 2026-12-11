import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  Cloud,
  CloudRain,
  Coins,
  Maximize2,
  Minimize2,
  Pause,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getNextWeather,
  getWeatherDefinition,
  type WeatherType,
} from './game/data';
import { nepaliAudio } from './audio/nepaliAudio';
import { TitleScreen } from './components/TitleScreen';
import {
  Khaja3DViewport,
  type ActionToast3D,
} from './components/Khaja3DViewport';
import { PauseModal } from './components/GameModals';
import { SettingsModal } from './components/SettingsModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useLocalDateTime } from './utils/localDateTime';
import {
  DEFAULT_GAME_SETTINGS,
  loadGameSettings,
  saveGameSettings,
  type GameSettings,
} from './game/settings';
import {
  isFullscreenSupported,
  isInFullscreen,
  toggleFullscreen,
} from './utils/fullscreen';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED';

interface PersistentSave {
  money: number;
  day: number;
  weather: WeatherType;
}

const SAVE_KEY = 'kathmandu_city_save_v1';
const WEATHER_PHASE_SEC = 35;

const INITIAL_SAVE: PersistentSave = {
  money: 500,
  day: 1,
  weather: 'sunny',
};

function loadSave(): PersistentSave | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistentSave>;
    if (!parsed || typeof parsed.money !== 'number') {
      return null;
    }
    const weather: WeatherType =
      parsed.weather === 'cloudy' || parsed.weather === 'rainy' ? parsed.weather : 'sunny';
    return {
      money: parsed.money,
      day: typeof parsed.day === 'number' && parsed.day >= 1 ? parsed.day : 1,
      weather,
    };
  } catch {
    return null;
  }
}

export default function App() {
  const initialSave = useMemo(() => loadSave(), []);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => Boolean(initialSave));
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const localClock = useLocalDateTime();

  const displayPlayerName = settings.playerName.trim() || DEFAULT_GAME_SETTINGS.playerName;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [sceneReady, setSceneReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [streetGameOver, setStreetGameOver] = useState(false);
  const [streetResetSignal, setStreetResetSignal] = useState(0);
  const [teleportHomeSignal, setTeleportHomeSignal] = useState(0);

  const [money, setMoney] = useState<number>(initialSave?.money ?? INITIAL_SAVE.money);
  const [day, setDay] = useState<number>(initialSave?.day ?? INITIAL_SAVE.day);
  const [weather, setWeather] = useState<WeatherType>(
    initialSave?.weather ?? INITIAL_SAVE.weather
  );

  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isInFullscreen());
  const canFullscreen = isFullscreenSupported();
  const [actionToast, setActionToast] = useState<ActionToast3D | null>(null);
  const [earnPopup, setEarnPopup] = useState<{ id: number; amount: number } | null>(null);

  const weatherTimerRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const earnTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'gold' | 'green' | 'amber' = 'amber') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setActionToast({ id: Date.now() + Math.random(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setActionToast(null);
      }, 2400);
    },
    []
  );

  const showEarnPopup = useCallback((amount: number) => {
    if (earnTimerRef.current !== null) {
      window.clearTimeout(earnTimerRef.current);
    }
    setEarnPopup({ id: Date.now() + Math.random(), amount });
    earnTimerRef.current = window.setTimeout(() => {
      setEarnPopup(null);
    }, 1500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (earnTimerRef.current !== null) window.clearTimeout(earnTimerRef.current);
    };
  }, []);

  // Sync audio mute & background music preferences
  useEffect(() => {
    const sfxMuted = muted || !settings.sfxEnabled;
    const voiceMuted = muted || !settings.voiceEnabled;
    const musicMuted = muted || !settings.titleMusicEnabled;
    nepaliAudio.setMuted(sfxMuted, voiceMuted, musicMuted);
  }, [muted, settings.sfxEnabled, settings.voiceEnabled, settings.titleMusicEnabled]);

  useEffect(() => {
    const shouldPlayMusic =
      gameState === 'PLAYING' &&
      sceneReady &&
      !streetGameOver &&
      settings.titleMusicEnabled &&
      !muted;
    if (shouldPlayMusic) {
      nepaliAudio.startFolkMusic();
    } else {
      nepaliAudio.stopFolkMusic();
    }
  }, [gameState, sceneReady, streetGameOver, settings.titleMusicEnabled, muted]);

  useEffect(() => {
    const shouldRain = gameState === 'PLAYING' && sceneReady && weather === 'rainy' && !muted;
    nepaliAudio.setRainAmbiance(shouldRain);
    return () => {
      nepaliAudio.setRainAmbiance(false);
    };
  }, [gameState, sceneReady, weather, muted]);

  // Persist cash, day & weather to localStorage
  useEffect(() => {
    if (gameState === 'TITLE_MENU' && !hasSavedGame) return;
    try {
      const payload: PersistentSave = { money, day, weather };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      setHasSavedGame(true);
    } catch {
      // Ignore storage quota issues
    }
  }, [money, day, weather, gameState, hasSavedGame]);

  // Fullscreen & mobile hardware back button handling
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
    if (gameState !== 'PLAYING') return;
    const onPopState = () => {
      setGameState('PAUSED');
    };
    window.history.pushState({ kathmanduCityGame: true }, '');
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [gameState]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveGameSettings(next);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const startNewGame = useCallback(() => {
    nepaliAudio.unlock();
    setMoney(INITIAL_SAVE.money);
    setDay(INITIAL_SAVE.day);
    setWeather(INITIAL_SAVE.weather);
    weatherTimerRef.current = 0;
    setStreetGameOver(false);
    setSettingsOpen(false);
    setStreetResetSignal((s) => s + 1);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(INITIAL_SAVE));
      setHasSavedGame(true);
    } catch {
      // ignore
    }
    setGameState('PLAYING');
    nepaliAudio.speakNepali(
      displayPlayerName,
      'काठमाडौँ सिटीमा स्वागत छ! घरबाट सिधै शहर घुम्न निस्कन सकिन्छ।',
      'Kathmandu City ma swagat chha! Ghar bata sidhai shahar ghumna niskana sakincha.'
    );
  }, [displayPlayerName]);

  const continueGame = useCallback(() => {
    nepaliAudio.unlock();
    setStreetGameOver(false);
    setSettingsOpen(false);
    setGameState('PLAYING');
  }, []);

  const resetSavedData = useCallback(() => {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    setMoney(INITIAL_SAVE.money);
    setDay(INITIAL_SAVE.day);
    setWeather(INITIAL_SAVE.weather);
    weatherTimerRef.current = 0;
    setHasSavedGame(false);
  }, []);

  const handleResetProgress = useCallback(() => {
    resetSavedData();
    setStreetGameOver(false);
    setSettingsOpen(false);
    setStreetResetSignal((s) => s + 1);
    setGameState('PLAYING');
    showToast('🔄 काठमाडौँ सिटी पुनः सुरु भयो!', 'amber');
  }, [resetSavedData, showToast]);

  const exitToTitleMenu = useCallback(() => {
    nepaliAudio.stopFolkMusic();
    nepaliAudio.setRainAmbiance(false);
    setSettingsOpen(false);
    setStreetGameOver(false);
    setGameState('TITLE_MENU');
  }, []);

  const handleTeleportHome = useCallback(() => {
    setSettingsOpen(false);
    setGameState('PLAYING');
    setTeleportHomeSignal((s) => s + 1);
    showToast('🏠 घरमा पुगियो!', 'green');
  }, [showToast]);

  const handleStreetCashEarned = useCallback(
    (amount: number, reason: string) => {
      if (amount > 0) {
        setMoney((m) => m + amount);
        showEarnPopup(amount);
      }
      if (reason) {
        showToast(reason, 'gold');
      }
    },
    [showEarnPopup, showToast]
  );

  const handleTick = useCallback(
    (dt: number) => {
      if (gameState !== 'PLAYING' || !sceneReady || streetGameOver || settingsOpen) {
        return;
      }
      weatherTimerRef.current += dt;
      if (weatherTimerRef.current >= WEATHER_PHASE_SEC) {
        weatherTimerRef.current = 0;
        setWeather((curr) => {
          const next = getNextWeather(curr);
          if (next === 'sunny') {
            setDay((d) => d + 1);
          }
          const def = getWeatherDefinition(next);
          showToast(`मौसम: ${def.nepaliLabel}`, next === 'rainy' ? 'amber' : 'green');
          return next;
        });
      }
    },
    [gameState, sceneReady, streetGameOver, settingsOpen, showToast]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape' && (gameState === 'PLAYING' || gameState === 'PAUSED')) {
        if (settingsOpen) {
          setSettingsOpen(false);
        } else {
          setGameState((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, settingsOpen]);

  return (
    <div className="game-auto-landscape fixed inset-0 w-screen h-dvh overflow-hidden bg-[#090d16] text-[#f8fafc] touch-none">
      {gameState === 'TITLE_MENU' ? (
        <TitleScreen
          hasSavedGame={hasSavedGame}
          muted={muted}
          settings={settings}
          onToggleMute={toggleMute}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={resetSavedData}
          onStartNew={startNewGame}
          onContinue={continueGame}
        />
      ) : (
        <>
          <Khaja3DViewport
            weather={weather}
            actionToast={actionToast}
            resetSignal={streetResetSignal}
            teleportHomeSignal={teleportHomeSignal}
            graphics={settings.graphics}
            touchControls={settings.touchControls}
            onTick={handleTick}
            onStreetCashEarned={handleStreetCashEarned}
            onStreetGameOverChange={setStreetGameOver}
            onStreetRestartGame={handleResetProgress}
            onStreetExitToMenu={exitToTitleMenu}
            onSceneReadyChange={setSceneReady}
          />

          {/* COMPACT TOP STATUS & CONTROLS BAR */}
          <div className="pointer-events-none fixed top-0 inset-x-0 z-20 pl-[max(0.35rem,env(safe-area-inset-left))] pr-[max(0.35rem,env(safe-area-inset-right))] pt-1 sm:px-3 sm:pt-2 flex items-start justify-between gap-1.5 sm:gap-2">
            {/* LEFT PILL: Kathmandu City + Day + Local Time + Weather */}
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-[#090d16]/88 border border-cyan-500/45 shadow-lg text-[10px] sm:text-xs font-bold text-slate-100 whitespace-nowrap">
              <span className="font-black text-cyan-300 tracking-wide">
                🏙️ Kathmandu City
              </span>
              <span className="inline-flex items-center gap-0.5 text-amber-300 font-mono-tabular">
                <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>{day}</span>
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono-tabular text-slate-200">
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-300 shrink-0" />
                <span>{localClock.timeText}</span>
              </span>
              <span
                className={`inline-flex items-center ${
                  weather === 'rainy'
                    ? 'text-sky-300'
                    : weather === 'cloudy'
                      ? 'text-slate-200'
                      : 'text-amber-300'
                }`}
                title={getWeatherDefinition(weather).nepaliLabel}
              >
                {weather === 'rainy' ? (
                  <CloudRain className="w-3.5 h-3.5 shrink-0" />
                ) : weather === 'cloudy' ? (
                  <Cloud className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                )}
              </span>
            </div>

            {/* RIGHT PILL: Cash + Mute + Fullscreen + Pause */}
            <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-[#090d16]/88 border border-cyan-500/45 shadow-lg shrink-0">
              <span className="inline-flex items-center gap-1 font-extrabold font-mono-tabular text-emerald-300 text-xs sm:text-sm whitespace-nowrap">
                <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>रु {money.toLocaleString()}</span>
              </span>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-cyan-200 cursor-pointer shrink-0"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                )}
              </button>

              {canFullscreen && (
                <button
                  type="button"
                  onClick={() => {
                    void toggleFullscreen().then(setIsFullscreen);
                  }}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-cyan-200 cursor-pointer shrink-0"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setGameState((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'))}
                aria-label="Pause game"
                className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-cyan-200 cursor-pointer shrink-0"
              >
                <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>

          {earnPopup && (
            <div
              key={earnPopup.id}
              className="pointer-events-none fixed right-2 sm:right-3 top-12 sm:top-14 z-30 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-extrabold font-mono-tabular border border-emerald-200 shadow-lg whitespace-nowrap flex items-center gap-1"
            >
              <Coins className="w-3 h-3 shrink-0" />
              <span>+रु {earnPopup.amount}</span>
            </div>
          )}

          {gameState === 'PAUSED' && !settingsOpen && (
            <PauseModal
              playerName={displayPlayerName}
              cash={money}
              day={day}
              onResume={() => setGameState('PLAYING')}
              onTeleportHome={handleTeleportHome}
              onOpenSettings={() => setSettingsOpen(true)}
              onExitToTitle={() => {
                if (window.history.state?.kathmanduCityGame) {
                  window.history.replaceState(null, '');
                }
                exitToTitleMenu();
              }}
              onResetProgress={handleResetProgress}
            />
          )}

          {settingsOpen && (
            <SettingsModal
              settings={settings}
              hasSavedGame={hasSavedGame}
              onChange={handleUpdateSettings}
              onResetProgress={() => {
                setSettingsOpen(false);
                handleResetProgress();
              }}
              onClose={() => setSettingsOpen(false)}
            />
          )}

          <OfflineIndicator />
        </>
      )}
    </div>
  );
}
