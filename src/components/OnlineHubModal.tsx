import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  fetchLeaderboardTop,
  listPublicOnlineRooms,
  registerOnlineRoom,
  sanitizeRoomCode,
  type LeaderboardRecord,
  type OnlineRoomRecord,
} from '../firebase/firebaseClient';
import type { RemotePlayerSnapshot } from '../multiplayer/types';
import type { MultiplayerStatus } from '../multiplayer/useMultiplayer';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface LiveRoomSummary {
  id: string;
  title: string;
  weather: string;
  players: number;
  maxPlayers: number;
}

interface OnlineHubModalProps {
  open: boolean;
  onClose: () => void;
  onlineEnabled: boolean;
  onToggleOnline: (next: boolean) => void;
  roomId: string;
  onJoinRoom: (roomId: string, roomTitle?: string) => void;
  mpStatus: MultiplayerStatus;
  mpError: string | null;
  pingMs: number | null;
  remotePlayers: RemotePlayerSnapshot[];
  user: User | null;
  authBusy: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  playerName: string;
  onChangePlayerName: (next: string) => void;
  cash: number;
  day: number;
  kills: number;
  isPlaying: boolean;
  onPlayOnlineNow: (roomId?: string, roomTitle?: string) => void;
  onOpenPrivacy?: () => void;
  onDeleteAccount?: () => Promise<void>;
}

export function OnlineHubModal({
  open,
  onClose,
  onlineEnabled,
  onToggleOnline,
  roomId,
  onJoinRoom,
  mpStatus,
  mpError,
  pingMs,
  remotePlayers,
  user,
  authBusy,
  onSignInGoogle,
  onSignOutGoogle,
  playerName,
  onChangePlayerName,
  cash,
  day,
  kills,
  isPlaying,
  onPlayOnlineNow,
  onOpenPrivacy,
  onDeleteAccount,
}: OnlineHubModalProps) {
  const [tab, setTab] = useState<'rooms' | 'leaderboard'>('rooms');
  const [customRoomInput, setCustomRoomInput] = useState('');
  const [liveRooms, setLiveRooms] = useState<LiveRoomSummary[]>([]);
  const [cloudRooms, setCloudRooms] = useState<OnlineRoomRecord[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRecord[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [confirmAccountDelete, setConfirmAccountDelete] = useState(false);

  const loadRooms = useCallback(async () => {
    setRoomsLoading(true);
    try {
      const res = await fetch('/api/online-rooms');
      const serverData = res.ok
        ? await safeParseJsonResponse<{
            rooms?: Array<{
              id?: string;
              roomId?: string;
              title?: string;
              weather?: string;
              players?: number;
              maxPlayers?: number;
            }>;
          }>(res)
        : null;
      if (serverData?.rooms) {
        setLiveRooms(
          serverData.rooms
            .map((r) => {
              const resolvedId = r.id || r.roomId || '';
              if (!resolvedId) return null;
              return {
                id: resolvedId,
                title: r.title || resolvedId,
                weather: r.weather || 'sunny',
                players: typeof r.players === 'number' ? r.players : 0,
                maxPlayers: typeof r.maxPlayers === 'number' ? r.maxPlayers : 24,
              };
            })
            .filter((item): item is LiveRoomSummary => item !== null)
        );
      }
      if (user) {
        const docs = await listPublicOnlineRooms();
        setCloudRooms(docs);
      } else {
        setCloudRooms([]);
      }
    } catch {
      // ignore non-fatal listing issue
    } finally {
      setRoomsLoading(false);
    }
  }, [user]);

  const loadLeaderboard = useCallback(async () => {
    if (!user) {
      setLeaderboard([]);
      return;
    }
    setLbLoading(true);
    setLbError(null);
    try {
      const rows = await fetchLeaderboardTop(20);
      setLeaderboard(rows);
    } catch (err) {
      setLbError(err instanceof Error ? err.message : 'Leaderboard लोड हुन सकेन।');
    } finally {
      setLbLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!open) return;
    if (tab === 'rooms') {
      void loadRooms();
    } else {
      void loadLeaderboard();
    }
  }, [open, tab, loadRooms, loadLeaderboard]);

  if (!open) return null;

  const handleCopyInvite = async (targetRoom = roomId) => {
    const cleanCode = sanitizeRoomCode(targetRoom);
    const url = new URL(window.location.href);
    url.searchParams.set('room', cleanCode);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      setCopiedInvite(false);
    }
  };

  const handleCreateOrJoinRoom = async (rawCode: string) => {
    const clean = sanitizeRoomCode(rawCode);
    const title = `${playerName.slice(0, 14)}'s Kathmandu Room`;
    if (user?.emailVerified) {
      void registerOnlineRoom(user.uid, clean, title, true).catch(() => {});
    }
    if (isPlaying) {
      onJoinRoom(clean, title);
    } else {
      onPlayOnlineNow(clean, title);
    }
    setCustomRoomInput('');
  };

  const mergedRoomIds = new Set<string>();
  const combinedRooms: LiveRoomSummary[] = [];
  for (const r of liveRooms) {
    mergedRoomIds.add(r.id);
    combinedRooms.push(r);
  }
  for (const cr of cloudRooms) {
    if (!mergedRoomIds.has(cr.roomId)) {
      mergedRoomIds.add(cr.roomId);
      combinedRooms.push({
        id: cr.roomId,
        title: cr.title,
        weather: 'sunny',
        players: 0,
        maxPlayers: 24,
      });
    }
  }
  if (!mergedRoomIds.has('KTM-PUBLIC')) {
    combinedRooms.unshift({
      id: 'KTM-PUBLIC',
      title: 'Kathmandu City Public Plaza',
      weather: 'sunny',
      players: onlineEnabled && roomId === 'KTM-PUBLIC' ? remotePlayers.length + 1 : 0,
      maxPlayers: 24,
    });
  }

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kathmandu City Online Multiplayer Hub"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92%] rounded-2xl border-2 border-cyan-400/80 bg-[#0b1120] text-slate-100 shadow-[0_24px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 bg-[#111a2e] border-b border-cyan-500/35 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                Kathmandu Online · मल्टिप्लेयर हब
              </h2>
              <div className="flex items-center gap-2 text-[10px] sm:text-xs text-cyan-200/90">
                <span className="inline-flex items-center gap-1">
                  {onlineEnabled && mpStatus === 'connected' ? (
                    <>
                      <Wifi className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-300 font-bold">
                        Connected · {roomId} ({remotePlayers.length + 1} online)
                      </span>
                    </>
                  ) : onlineEnabled && mpStatus === 'connecting' ? (
                    <span className="text-amber-300 font-bold">Connecting to {roomId}...</span>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3 text-slate-400" />
                      <span className="text-slate-300">Offline / Solo Mode</span>
                    </>
                  )}
                </span>
                {pingMs !== null && onlineEnabled && mpStatus === 'connected' && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono-tabular font-bold">
                    {pingMs} ms
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close online hub"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Cloud Account + Player Name Strip */}
        <div className="px-3.5 py-2 sm:px-5 bg-[#0e1628] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <label htmlFor="mp-player-name" className="text-[11px] font-bold text-slate-300 shrink-0">
              नाम:
            </label>
            <input
              id="mp-player-name"
              type="text"
              maxLength={24}
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
              placeholder="तपाईँको नाम..."
              className="w-36 sm:w-44 px-2.5 py-1 rounded-lg bg-[#070b14] border border-slate-600 text-xs font-bold text-white focus:outline-none focus:border-cyan-400 select-text touch-auto"
            />
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/50 text-[11px] font-bold text-emerald-200 max-w-[175px] truncate">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{user.displayName || user.email}</span>
              </span>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignOutGoogle()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-slate-200 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void onSignInGoogle()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-[#1a0d05] text-xs font-extrabold cursor-pointer shadow"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{authBusy ? 'Signing in...' : 'Google Sign-In (Cloud Save)'}</span>
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="px-3.5 pt-2 sm:px-5 bg-[#0b1120] border-b border-slate-800 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('rooms')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-t-xl text-xs font-extrabold border-b-2 transition-colors cursor-pointer ${
              tab === 'rooms'
                ? 'border-cyan-400 text-cyan-300 bg-cyan-950/30'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Rooms & Players · साथी र रूम</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-t-xl text-xs font-extrabold border-b-2 transition-colors cursor-pointer ${
              tab === 'leaderboard'
                ? 'border-amber-400 text-amber-300 bg-amber-950/30'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Global Leaderboard · शीर्ष रैंकिङ</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="p-3.5 sm:p-5 overflow-y-auto overscroll-contain touch-auto space-y-4 flex-1 min-h-0">
          {mpError && (
            <div className="px-3 py-2 rounded-xl bg-rose-950/75 border border-rose-500/60 text-rose-200 text-xs font-bold">
              ⚠️ {mpError}
            </div>
          )}

          {tab === 'rooms' ? (
            <>
              {/* Quick Online Action Bar */}
              <div className="rounded-xl border border-cyan-500/40 bg-[#10192e] p-3 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <div className="text-xs font-extrabold text-cyan-200">
                    {onlineEnabled ? `Active Room: ${roomId}` : 'Play Kathmandu City Online'}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Cash: <span className="text-emerald-300 font-bold">रु {cash.toLocaleString()}</span> · Day{' '}
                    <span className="text-amber-300 font-bold">{day}</span> · PvP Kills{' '}
                    <span className="text-rose-300 font-bold">{kills}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite(roomId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/50 text-cyan-200 text-xs font-bold cursor-pointer"
                  >
                    {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedInvite ? 'Copied Link!' : 'Invite Friend Link'}</span>
                  </button>

                  {onlineEnabled ? (
                    <button
                      type="button"
                      onClick={() => onToggleOnline(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-extrabold cursor-pointer"
                    >
                      Go Solo / Offline
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPlayOnlineNow(roomId)}
                      className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 hover:brightness-110 text-[#04141d] text-xs font-black cursor-pointer shadow"
                    >
                      🌐 Connect & Play Online
                    </button>
                  )}
                </div>
              </div>

              {/* Friend Room Code Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!customRoomInput.trim()) return;
                  void handleCreateOrJoinRoom(customRoomInput);
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  maxLength={20}
                  value={customRoomInput}
                  onChange={(e) => setCustomRoomInput(e.target.value.toUpperCase())}
                  placeholder="Room code (e.g. POKHARA1, KTM-FRIENDS)..."
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-[#070b14] border border-cyan-500/45 text-xs font-mono-tabular font-bold text-cyan-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 select-text touch-auto"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black cursor-pointer shrink-0"
                >
                  Join / Create Room
                </button>
              </form>

              {/* Public & Live Rooms */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    Active Online Rooms · लाइभ रूमहरू
                  </h3>
                  <button
                    type="button"
                    onClick={() => void loadRooms()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${roomsLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {combinedRooms.map((r) => {
                    const isCurrent = onlineEnabled && roomId === r.id;
                    return (
                      <div
                        key={r.id}
                        className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                          isCurrent
                            ? 'bg-cyan-950/45 border-cyan-400'
                            : 'bg-[#121a2d] border-slate-700/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">{r.title}</div>
                          <div className="text-[10px] font-mono-tabular text-cyan-300/85">
                            Code: {r.id} · 👥 {r.players}/{r.maxPlayers}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isPlaying) {
                              onJoinRoom(r.id, r.title);
                            } else {
                              onPlayOnlineNow(r.id, r.title);
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black cursor-pointer shrink-0 ${
                            isCurrent
                              ? 'bg-emerald-600 text-white'
                              : 'bg-cyan-500 hover:bg-cyan-400 text-[#05141e]'
                          }`}
                        >
                          {isCurrent ? (isPlaying ? 'Joined' : 'Play') : 'Join'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Players in Current Room */}
              {onlineEnabled && (
                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    Players in {roomId} ({remotePlayers.length + 1})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="rounded-xl border border-pink-400/60 bg-pink-950/25 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-pink-200 truncate">
                          ⭐ {playerName} (तपाईँ)
                        </div>
                        <div className="text-[10px] text-slate-300">
                          रु {cash.toLocaleString()} · {kills} Kills
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-300">YOU</span>
                    </div>

                    {remotePlayers.map((rp) => (
                      <div
                        key={rp.id}
                        className="rounded-xl border border-slate-700 bg-[#121a2d] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: rp.avatarColor }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">
                              {rp.isDead ? '💀 ' : ''}
                              {rp.name}
                            </div>
                            <div className="text-[10px] text-slate-300 truncate">
                              HP {Math.round(rp.hp)} · रु {rp.cash.toLocaleString()} · {rp.kills} Kills
                              {rp.isDriving && rp.vehicleKind ? ` · 🚗 ${rp.vehicleKind}` : ''}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {!user ? (
                <div className="rounded-xl border border-amber-400/50 bg-amber-950/25 p-5 text-center space-y-3">
                  <Trophy className="w-9 h-9 text-amber-300 mx-auto" />
                  <div className="text-sm font-black text-amber-200">
                    Global Leaderboard र Cloud Save को लागि Google Sign-In गर्नुहोस्
                  </div>
                  <p className="text-xs text-slate-300 max-w-md mx-auto">
                    Sign in with Google to save your Kathmandu cash, day progress, and PvP kills to the cloud and compete on the global leaderboard.
                  </p>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void onSignInGoogle()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-[#1a0d05] text-xs font-black cursor-pointer shadow-lg"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      Top 20 Kathmandu City Tycoons
                    </h3>
                    <button
                      type="button"
                      onClick={() => void loadLeaderboard()}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${lbLoading ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {lbError && (
                    <div className="px-3 py-2 rounded-xl bg-rose-950/75 border border-rose-500/60 text-rose-200 text-xs">
                      {lbError}
                    </div>
                  )}

                  {lbLoading && leaderboard.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      Leaderboard लोड हुँदैछ...
                    </div>
                  ) : leaderboard.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      अहिलेसम्म कोही रेकर्डमा छैन — खेल्नुहोस् र पहिलो बन्नुहोस्!
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {leaderboard.map((row, idx) => {
                        const isSelf = row.uid === user.uid;
                        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                        return (
                          <div
                            key={row.uid}
                            className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                              isSelf
                                ? 'bg-amber-950/35 border-amber-400/75'
                                : 'bg-[#121a2d] border-slate-700/80'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 text-center text-xs font-black text-amber-300 shrink-0">
                                {medal}
                              </span>
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: row.avatarColor }}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-white truncate">
                                  {row.displayName} {isSelf ? '(तपाईँ)' : ''}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  Day {row.day} · {row.kills} Kills
                                </div>
                              </div>
                            </div>
                            <div className="text-xs font-black font-mono-tabular text-emerald-300 shrink-0">
                              रु {row.money.toLocaleString()}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer: Privacy Policy & Account Deletion (Play Store Compliance) */}
        <div className="px-3.5 py-2 sm:px-5 bg-[#0e1628] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {onOpenPrivacy ? (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Privacy Policy &amp; Data Safety</span>
            </button>
          ) : (
            <span />
          )}

          {user && onDeleteAccount && (
            !confirmAccountDelete ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => setConfirmAccountDelete(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/45 text-[11px] font-bold text-rose-200 cursor-pointer"
              >
                <Trash2 className="w-3 h-3 shrink-0" />
                <span>Delete Account &amp; Cloud Data</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    void onDeleteAccount().finally(() => setConfirmAccountDelete(false));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-black cursor-pointer disabled:opacity-60"
                >
                  {authBusy ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => setConfirmAccountDelete(false)}
                  className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
