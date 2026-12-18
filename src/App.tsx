import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Calendar,
  Clock,
  Cloud,
  CloudRain,
  Coins,
  MapPin,
  Maximize2,
  Minimize2,
  Pause,
  Sun,
  X,
} from 'lucide-react';
import {
  getNextWeather,
  getWeatherDefinition,
  type WeatherType,
} from './game/data';
import { TitleScreen } from './components/TitleScreen';
import {
  Khaja3DViewport,
  type ActionToast3D,
  type MultiplayerEngineBridge,
} from './components/Khaja3DViewport';
import { PauseModal } from './components/GameModals';
import { SettingsModal } from './components/SettingsModal';
import {
  FeatureStudioModal,
  type StudioTabId,
} from './components/FeatureStudioModal';
import { OnlineHubModal } from './components/OnlineHubModal';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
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
import { nepaliAudio } from './audio/nepaliAudio';
import {
  deletePlayerAccountAndData,
  loadPlayerCloudProfile,
  pickAvatarColor,
  sanitizeRoomCode,
  savePlayerCloudProfile,
  signInPlayerWithGoogle,
  signOutPlayer,
  subscribeFirebaseAuth,
  upsertLeaderboardEntry,
} from './firebase/firebaseClient';
import { useMultiplayer, type IncomingHitEvent } from './multiplayer/useMultiplayer';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED';

interface PersistentSave {
  money: number;
  day: number;
  weather: WeatherType;
  kills?: number;
}

const SAVE_KEY = 'kathmandu_city_save_v1';
const WEATHER_PHASE_SEC = 35;

const INITIAL_SAVE: PersistentSave = {
  money: 500,
  day: 1,
  weather: 'sunny',
  kills: 0,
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
      kills: typeof parsed.kills === 'number' && parsed.kills >= 0 ? parsed.kills : 0,
    };
  } catch {
    return null;
  }
}

export default function App() {
  const initialSave = useMemo(() => loadSave(), []);
  const urlRoomInvite = useMemo(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get('room');
      return raw && raw.trim().length >= 3 ? sanitizeRoomCode(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => Boolean(initialSave));
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const localClock = useLocalDateTime();

  const displayPlayerName = settings.playerName.trim() || DEFAULT_GAME_SETTINGS.playerName;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [sceneReady, setSceneReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTabId>('maps');
  const [onlineHubOpen, setOnlineHubOpen] = useState<boolean>(() => Boolean(urlRoomInvite));
  const [privacyOpen, setPrivacyOpen] = useState<boolean>(() => {
    try {
      const path = window.location.pathname.replace(/\/+$/, '');
      const param = new URLSearchParams(window.location.search).get('privacy');
      return path === '/privacy' || param === '1';
    } catch {
      return false;
    }
  });
  const [onlineEnabled, setOnlineEnabled] = useState<boolean>(() => Boolean(urlRoomInvite));
  const [onlineRoomId, setOnlineRoomId] = useState<string>(urlRoomInvite ?? 'KTM-PUBLIC');
  const [onlineRoomTitle, setOnlineRoomTitle] = useState<string | undefined>(undefined);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [gmpBannerDismissed, setGmpBannerDismissed] = useState(false);
  const [streetGameOver, setStreetGameOver] = useState(false);
  const [streetResetSignal, setStreetResetSignal] = useState(0);
  const [teleportHomeSignal, setTeleportHomeSignal] = useState(0);
  const [cheatRequest, setCheatRequest] = useState<{ id: number; code: string } | null>(null);

  const [money, setMoney] = useState<number>(initialSave?.money ?? INITIAL_SAVE.money);
  const [day, setDay] = useState<number>(initialSave?.day ?? INITIAL_SAVE.day);
  const [kills, setKills] = useState<number>(initialSave?.kills ?? 0);
  const [weather, setWeather] = useState<WeatherType>(
    initialSave?.weather ?? INITIAL_SAVE.weather
  );

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isInFullscreen());
  const canFullscreen = isFullscreenSupported();
  const [actionToast, setActionToast] = useState<ActionToast3D | null>(null);
  const [earnPopup, setEarnPopup] = useState<{ id: number; amount: number } | null>(null);

  const weatherTimerRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const earnTimerRef = useRef<number | null>(null);
  const cheatReqSeqRef = useRef(0);
  const mpBridgeRef = useRef<MultiplayerEngineBridge | null>(null);
  const cloudSyncDoneForUidRef = useRef<string | null>(null);
  const cloudSaveTimerRef = useRef<number | null>(null);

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
    const onQuotaExceeded = () => {
      setGmpQuotaExceeded(true);
      setGmpBannerDismissed(false);
    };
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (earnTimerRef.current !== null) window.clearTimeout(earnTimerRef.current);
    };
  }, []);

  // Persist cash, day, kills & weather to localStorage
  useEffect(() => {
    if (gameState === 'TITLE_MENU' && !hasSavedGame) return;
    try {
      const payload: PersistentSave = { money, day, weather, kills };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      setHasSavedGame(true);
    } catch {
      // Ignore storage quota issues
    }
  }, [money, day, weather, kills, gameState, hasSavedGame]);

  // Firebase Auth subscription & initial Cloud Profile merge
  useEffect(() => {
    return subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
      if (!user) {
        cloudSyncDoneForUidRef.current = null;
        return;
      }
      if (cloudSyncDoneForUidRef.current === user.uid) return;
      cloudSyncDoneForUidRef.current = user.uid;

      void loadPlayerCloudProfile(user.uid)
        .then((cloud) => {
          if (cloud) {
            setMoney((localMoney) => Math.max(localMoney, cloud.money));
            setDay((localDay) => Math.max(localDay, cloud.day));
            setKills((localKills) => Math.max(localKills, cloud.kills));
            showToast(`☁️ Cloud Save लोड भयो (${cloud.displayName})`, 'green');
          } else if (user.emailVerified) {
            const avatarColor = pickAvatarColor(user.uid);
            void savePlayerCloudProfile(user.uid, {
              displayName: displayPlayerName,
              money,
              day,
              weather,
              kills,
            }).catch(() => {});
            void upsertLeaderboardEntry(user.uid, {
              displayName: displayPlayerName,
              avatarColor,
              money,
              day,
              kills,
            }).catch(() => {});
          }
        })
        .catch(() => {});
    });
  }, [day, displayPlayerName, kills, money, showToast, weather]);

  // Debounced Cloud Save + Global Leaderboard update when player progress changes
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    if (cloudSaveTimerRef.current !== null) {
      window.clearTimeout(cloudSaveTimerRef.current);
    }
    cloudSaveTimerRef.current = window.setTimeout(() => {
      const avatarColor = pickAvatarColor(firebaseUser.uid);
      void savePlayerCloudProfile(firebaseUser.uid, {
        displayName: displayPlayerName,
        money,
        day,
        weather,
        kills,
      }).catch(() => {});
      void upsertLeaderboardEntry(firebaseUser.uid, {
        displayName: displayPlayerName,
        avatarColor,
        money,
        day,
        kills,
      }).catch(() => {});
    }, 3500);
    return () => {
      if (cloudSaveTimerRef.current !== null) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [firebaseUser, displayPlayerName, money, day, weather, kills]);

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

  useEffect(() => {
    nepaliAudio.setMuted(!settings.sfxEnabled, !settings.voiceEnabled, true);
  }, [settings.sfxEnabled, settings.voiceEnabled]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveGameSettings(next);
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
  }, []);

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
    setKills(0);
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

  const handleStreetCashSpent = useCallback(
    (amount: number, reason: string) => {
      if (amount > 0) {
        setMoney((m) => Math.max(0, m - amount));
      }
      if (reason) {
        showToast(reason, 'green');
      }
    },
    [showToast]
  );

  const handleIncomingMpHit = useCallback((ev: IncomingHitEvent) => {
    mpBridgeRef.current?.applyRemoteDamage(ev.damage, ev.attackerName, ev.headshot);
  }, []);

  const handleMpKillCredit = useCallback(
    (ev: IncomingHitEvent) => {
      setKills((k) => k + 1);
      const reward = ev.headshot ? 300 : 180;
      handleStreetCashEarned(
        reward,
        ev.headshot
          ? `🎯 HEADSHOT KO ${ev.targetName}! (+रु ${reward})`
          : `🏆 KO ${ev.targetName}! (+रु ${reward})`
      );
    },
    [handleStreetCashEarned]
  );

  const mp = useMultiplayer({
    enabled: onlineEnabled,
    roomId: onlineRoomId,
    roomTitle: onlineRoomTitle,
    uid: firebaseUser?.uid ?? null,
    playerName: displayPlayerName,
    cash: money,
    onIncomingHit: handleIncomingMpHit,
    onKillCredit: handleMpKillCredit,
    onRemotePlayersChange: (players) => {
      mpBridgeRef.current?.setRemotePlayers(players);
    },
  });

  const handleRegisterMultiplayerBridge = useCallback(
    (bridge: MultiplayerEngineBridge | null) => {
      mpBridgeRef.current = bridge;
      if (bridge) {
        bridge.setRemotePlayers(mp.remotePlayersRef.current);
      }
    },
    [mp.remotePlayersRef]
  );

  const handleSignInGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      const user = await signInPlayerWithGoogle();
      if (user) {
        if (!settings.playerName.trim() && user.displayName) {
          handleUpdateSettings({ ...settings, playerName: user.displayName.slice(0, 24) });
        }
        showToast(`✅ Google Sign-In सफल (${user.displayName || 'Player'})`, 'green');
      }
    } catch (err) {
      console.warn('Google Sign-In failed:', err);
      showToast('⚠️ Google Sign-In रद्द भयो वा असफल भयो', 'amber');
    } finally {
      setAuthBusy(false);
    }
  }, [handleUpdateSettings, settings, showToast]);

  const handleSignOutGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutPlayer();
      showToast('👋 Signed out', 'amber');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const handleDeleteCloudAccount = useCallback(async () => {
    setAuthBusy(true);
    if (cloudSaveTimerRef.current !== null) {
      window.clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    try {
      await deletePlayerAccountAndData();
      cloudSyncDoneForUidRef.current = null;
      resetSavedData();
      setOnlineEnabled(false);
      setOnlineHubOpen(false);
      setPrivacyOpen(false);
      showToast('🗑️ खाता र Cloud डेटा मेटाइयो', 'amber');
    } catch (err) {
      console.warn('Account deletion failed:', err);
      showToast('⚠️ खाता मेटाउन पुन: Sign-In आवश्यक छ', 'amber');
    } finally {
      setAuthBusy(false);
    }
  }, [resetSavedData, showToast]);

  const handleJoinRoom = useCallback(
    (targetRoomId: string, targetRoomTitle?: string) => {
      const clean = sanitizeRoomCode(targetRoomId);
      setOnlineRoomId(clean);
      setOnlineRoomTitle(targetRoomTitle);
      setOnlineEnabled(true);
      setOnlineHubOpen(false);
      showToast(`🌐 ${clean} मा जोडियो!`, 'green');
    },
    [showToast]
  );

  const handlePlayOnlineNow = useCallback(
    (targetRoomId?: string, targetRoomTitle?: string) => {
      const clean = sanitizeRoomCode(targetRoomId || onlineRoomId);
      setOnlineRoomId(clean);
      if (targetRoomTitle) setOnlineRoomTitle(targetRoomTitle);
      setOnlineEnabled(true);
      setOnlineHubOpen(false);
      if (hasSavedGame) {
        continueGame();
      } else {
        startNewGame();
      }
      showToast(`🌐 ${clean} अनलाइन मोड सुरु!`, 'green');
    },
    [continueGame, hasSavedGame, onlineRoomId, showToast, startNewGame]
  );

  const handleTick = useCallback(
    (dt: number) => {
      if (
        gameState !== 'PLAYING' ||
        !sceneReady ||
        streetGameOver ||
        settingsOpen ||
        studioOpen ||
        onlineHubOpen
      ) {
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
    [gameState, sceneReady, streetGameOver, settingsOpen, studioOpen, onlineHubOpen, showToast]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        if (privacyOpen) {
          setPrivacyOpen(false);
          return;
        }
        if (onlineHubOpen) {
          setOnlineHubOpen(false);
          return;
        }
        if (studioOpen) {
          setStudioOpen(false);
          return;
        }
        if (gameState === 'PLAYING' || gameState === 'PAUSED') {
          if (settingsOpen) {
            setSettingsOpen(false);
          } else {
            setGameState((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'));
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, settingsOpen, studioOpen, onlineHubOpen, privacyOpen]);

  const openStudio = useCallback((tab: StudioTabId = 'maps') => {
    setStudioTab(tab);
    setStudioOpen(true);
  }, []);

  return (
    <div className="game-auto-landscape fixed inset-0 w-full h-full overflow-hidden bg-[#090d16] text-[#f8fafc] touch-none">
      {gmpQuotaExceeded && !gmpBannerDismissed && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm flex items-center justify-center gap-3">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
          <button
            type="button"
            onClick={() => setGmpBannerDismissed(true)}
            aria-label="Dismiss quota banner"
            className="p-1 rounded hover:bg-amber-200 text-amber-900 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {gameState === 'TITLE_MENU' ? (
        <TitleScreen
          hasSavedGame={hasSavedGame}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={resetSavedData}
          onStartNew={startNewGame}
          onContinue={continueGame}
          onOpenStudio={openStudio}
          onOpenOnline={() => setOnlineHubOpen(true)}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onlineActiveCount={onlineEnabled ? mp.remotePlayers.length + 1 : 0}
          onlineRoomId={onlineEnabled ? onlineRoomId : urlRoomInvite ?? undefined}
        />
      ) : (
        <>
          <Khaja3DViewport
            weather={weather}
            cash={money}
            actionToast={actionToast}
            resetSignal={streetResetSignal}
            teleportHomeSignal={teleportHomeSignal}
            graphics={settings.graphics}
            touchControls={settings.touchControls}
            onTick={handleTick}
            onStreetCashEarned={handleStreetCashEarned}
            onStreetCashSpent={handleStreetCashSpent}
            onStreetGameOverChange={setStreetGameOver}
            onStreetRestartGame={handleResetProgress}
            onStreetExitToMenu={exitToTitleMenu}
            onSceneReadyChange={setSceneReady}
            onCheatWeatherChange={setWeather}
            cheatRequest={cheatRequest}
            multiplayerOnline={onlineEnabled}
            multiplayerStatus={mp.status}
            multiplayerRoomId={mp.roomId}
            multiplayerPlayerCount={mp.remotePlayers.length + 1}
            chatMessages={mp.chatMessages}
            unreadChatCount={mp.unreadChatCount}
            onClearUnreadChat={mp.clearUnreadChat}
            onSendChat={mp.sendChat}
            onPublishLocalState={mp.publishLocalState}
            onRemotePlayerAttack={mp.sendAttack}
            onRegisterMultiplayerBridge={handleRegisterMultiplayerBridge}
            onOpenOnlineHub={() => setOnlineHubOpen(true)}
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

            {/* RIGHT PILL: Cash + Fullscreen + Pause */}
            <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-[#090d16]/88 border border-cyan-500/45 shadow-lg shrink-0">
              <span className="inline-flex items-center gap-1 font-extrabold font-mono-tabular text-emerald-300 text-xs sm:text-sm whitespace-nowrap">
                <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>रु {money.toLocaleString()}</span>
              </span>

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
                onClick={() => openStudio('maps')}
                aria-label="Open Google Maps and Gemini Hub"
                title="Google Maps & Gemini Hub"
                className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer shrink-0"
              >
                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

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

          {gameState === 'PAUSED' && !settingsOpen && !studioOpen && (
            <PauseModal
              playerName={displayPlayerName}
              cash={money}
              day={day}
              onResume={() => setGameState('PLAYING')}
              onTeleportHome={handleTeleportHome}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenStudio={() => openStudio('maps')}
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
              onActivateCheat={(code) => {
                const trimmed = code.trim().toUpperCase();
                if (!trimmed) return;
                setCheatRequest({ id: ++cheatReqSeqRef.current, code: trimmed });
              }}
              onOpenPrivacy={() => setPrivacyOpen(true)}
              onClose={() => setSettingsOpen(false)}
            />
          )}
        </>
      )}

      <OfflineIndicator />

      {studioOpen && (
        <FeatureStudioModal
          initialTab={studioTab}
          onClose={() => setStudioOpen(false)}
        />
      )}

      <OnlineHubModal
        open={onlineHubOpen}
        onClose={() => setOnlineHubOpen(false)}
        onlineEnabled={onlineEnabled}
        onToggleOnline={(next) => {
          setOnlineEnabled(next);
          if (!next) showToast('🔌 Solo / Offline मोड', 'amber');
        }}
        roomId={onlineRoomId}
        onJoinRoom={handleJoinRoom}
        mpStatus={mp.status}
        mpError={mp.errorMessage}
        pingMs={mp.pingMs}
        remotePlayers={mp.remotePlayers}
        user={firebaseUser}
        authBusy={authBusy}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        playerName={displayPlayerName}
        onChangePlayerName={(nextName) => {
          handleUpdateSettings({ ...settings, playerName: nextName });
        }}
        cash={money}
        day={day}
        kills={kills}
        isPlaying={gameState !== 'TITLE_MENU'}
        onPlayOnlineNow={handlePlayOnlineNow}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onDeleteAccount={handleDeleteCloudAccount}
      />

      <PrivacyPolicyModal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        isSignedIn={Boolean(firebaseUser)}
        userEmail={firebaseUser?.email}
        authBusy={authBusy}
        onDeleteCloudAccount={handleDeleteCloudAccount}
        onResetLocalData={() => {
          resetSavedData();
          showToast('🧹 Local Save डेटा मेटाइयो', 'amber');
        }}
      />
    </div>
  );
}
