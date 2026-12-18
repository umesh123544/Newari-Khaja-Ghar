import { useCallback, useEffect, useRef, useState } from 'react';
import type { WeatherType } from '../game/data';
import { pickAvatarColor, sanitizeDisplayName, sanitizeRoomCode } from '../firebase/firebaseClient';
import type {
  LocalPlayerBroadcastState,
  MultiplayerChatEntry,
  MultiplayerWeaponId,
  RemotePlayerSnapshot,
  ServerToClientMsg,
} from './types';

export type MultiplayerStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface IncomingHitEvent {
  attackerId: string;
  attackerName: string;
  targetId: string;
  targetName: string;
  weapon: MultiplayerWeaponId;
  damage: number;
  remainingHp: number;
  remainingArmor: number;
  headshot: boolean;
  fatal: boolean;
}

export interface UseMultiplayerOptions {
  enabled: boolean;
  roomId: string;
  roomTitle?: string;
  uid?: string | null;
  playerName: string;
  cash: number;
  onIncomingHit?: (event: IncomingHitEvent) => void;
  onKillCredit?: (event: IncomingHitEvent) => void;
  onWeatherSync?: (weather: WeatherType) => void;
  onRemotePlayersChange?: (players: RemotePlayerSnapshot[]) => void;
}

export function useMultiplayer({
  enabled,
  roomId,
  roomTitle,
  uid,
  playerName,
  cash,
  onIncomingHit,
  onKillCredit,
  onWeatherSync,
  onRemotePlayersChange,
}: UseMultiplayerOptions) {
  const safeRoomId = sanitizeRoomCode(roomId);
  const safeName = sanitizeDisplayName(playerName);
  const avatarColor = pickAvatarColor(uid || safeName);

  const [status, setStatus] = useState<MultiplayerStatus>('disconnected');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string>(safeRoomId);
  const [activeRoomTitle, setActiveRoomTitle] = useState<string>(
    roomTitle || 'Kathmandu City Public Plaza'
  );
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerSnapshot[]>([]);
  const [chatMessages, setChatMessages] = useState<MultiplayerChatEntry[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [reconnectToken, setReconnectToken] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const selfIdRef = useRef<string | null>(null);
  const remoteMapRef = useRef<Map<string, RemotePlayerSnapshot>>(new Map());
  const remotePlayersRef = useRef<RemotePlayerSnapshot[]>([]);
  const lastStateSentAtRef = useRef(0);
  const lastDeadSentRef = useRef<boolean | null>(null);
  const lastPunchSentRef = useRef<boolean>(false);
  const lastUiListSyncAtRef = useRef(0);
  const latestLocalStateRef = useRef<LocalPlayerBroadcastState | null>(null);
  const cashRef = useRef(cash);
  cashRef.current = cash;

  const onIncomingHitRef = useRef(onIncomingHit);
  const onKillCreditRef = useRef(onKillCredit);
  const onWeatherSyncRef = useRef(onWeatherSync);
  const onRemotePlayersChangeRef = useRef(onRemotePlayersChange);
  onIncomingHitRef.current = onIncomingHit;
  onKillCreditRef.current = onKillCredit;
  onWeatherSyncRef.current = onWeatherSync;
  onRemotePlayersChangeRef.current = onRemotePlayersChange;

  const syncRemoteArrays = useCallback((forceUi = false) => {
    const arr = Array.from(remoteMapRef.current.values());
    remotePlayersRef.current = arr;
    onRemotePlayersChangeRef.current?.(arr);
    const now = performance.now();
    if (forceUi || now - lastUiListSyncAtRef.current >= 260) {
      lastUiListSyncAtRef.current = now;
      setRemotePlayers(arr);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      selfIdRef.current = null;
      remoteMapRef.current.clear();
      remotePlayersRef.current = [];
      onRemotePlayersChangeRef.current?.([]);
      setRemotePlayers([]);
      setSelfId(null);
      setPingMs(null);
      setErrorMessage(null);
      setStatus('disconnected');
      return;
    }

    let cancelled = false;
    let backoffMs = 1200;
    let reconnectTimer: number | null = null;
    let pingInterval: number | null = null;

    const connect = () => {
      if (cancelled) return;
      setStatus('connecting');
      setErrorMessage(null);

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/api/multiplayer`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        setStatus('error');
        setErrorMessage('अनलाइन सर्भरसँग जडान गर्न सकिएन।');
        return;
      }

      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        backoffMs = 1200;
        const initCoords = latestLocalStateRef.current;
        ws.send(
          JSON.stringify({
            type: 'join',
            roomId: safeRoomId,
            roomTitle,
            uid: uid || undefined,
            name: safeName,
            avatarColor,
            x: initCoords?.x ?? -1.9,
            y: initCoords?.y ?? 0,
            z: initCoords?.z ?? 2.3,
            rotY: initCoords?.rotY ?? Math.PI * 0.92,
            cash: cashRef.current,
          })
        );

        if (pingInterval !== null) window.clearInterval(pingInterval);
        pingInterval = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
          }
        }, 5000);
        ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
      };

      ws.onmessage = (ev) => {
        if (cancelled) return;
        let msg: ServerToClientMsg;
        try {
          msg = JSON.parse(String(ev.data)) as ServerToClientMsg;
        } catch {
          return;
        }

        if (msg.type === 'init') {
          selfIdRef.current = msg.selfId;
          setSelfId(msg.selfId);
          setActiveRoomId(msg.roomId);
          setActiveRoomTitle(msg.roomTitle);
          setStatus('connected');
          setErrorMessage(null);
          remoteMapRef.current.clear();
          for (const p of msg.players) {
            if (p.id !== msg.selfId) {
              remoteMapRef.current.set(p.id, p);
            }
          }
          syncRemoteArrays(true);
          setChatMessages(msg.chatHistory || []);
          onWeatherSyncRef.current?.(msg.weather);
          return;
        }

        if (msg.type === 'player:joined') {
          if (msg.player.id !== selfIdRef.current) {
            remoteMapRef.current.set(msg.player.id, msg.player);
            syncRemoteArrays(true);
          }
          return;
        }

        if (msg.type === 'player:left') {
          if (remoteMapRef.current.delete(msg.playerId)) {
            syncRemoteArrays(true);
          }
          return;
        }

        if (msg.type === 'world:tick') {
          const nextMap = new Map<string, RemotePlayerSnapshot>();
          for (const p of msg.players) {
            if (p.id !== selfIdRef.current) {
              nextMap.set(p.id, p);
            }
          }
          const countChanged = nextMap.size !== remoteMapRef.current.size;
          remoteMapRef.current = nextMap;
          syncRemoteArrays(countChanged);
          return;
        }

        if (msg.type === 'chat:msg') {
          setChatMessages((prev) => {
            if (prev.some((e) => e.id === msg.entry.id)) return prev;
            return [...prev.slice(-49), msg.entry];
          });
          if (msg.entry.senderId !== selfIdRef.current) {
            setUnreadChatCount((c) => Math.min(99, c + 1));
          }
          return;
        }

        if (msg.type === 'player:hit') {
          if (msg.targetId === selfIdRef.current) {
            onIncomingHitRef.current?.(msg);
          } else {
            const targetSnap = remoteMapRef.current.get(msg.targetId);
            if (targetSnap) {
              targetSnap.hp = msg.remainingHp;
              targetSnap.armor = msg.remainingArmor;
              if (msg.fatal) targetSnap.isDead = true;
              syncRemoteArrays(false);
            }
            if (msg.attackerId === selfIdRef.current && msg.fatal) {
              onKillCreditRef.current?.(msg);
            }
          }
          return;
        }

        if (msg.type === 'pong') {
          if (typeof msg.ts === 'number') {
            setPingMs(Math.max(1, Math.min(999, Date.now() - msg.ts)));
          }
          return;
        }

        if (msg.type === 'error') {
          setErrorMessage(msg.message);
          setStatus('error');
        }
      };

      ws.onerror = () => {
        if (cancelled) return;
        setStatus('error');
        setErrorMessage('अनलाइन मल्टिप्लेयर जडान टुट्यो (Live server आवश्यक छ)।');
      };

      ws.onclose = () => {
        if (pingInterval !== null) {
          window.clearInterval(pingInterval);
          pingInterval = null;
        }
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (cancelled) return;
        setStatus('connecting');
        reconnectTimer = window.setTimeout(() => {
          backoffMs = Math.min(12000, Math.round(backoffMs * 1.7));
          connect();
        }, backoffMs);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (pingInterval !== null) window.clearInterval(pingInterval);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [
    enabled,
    safeRoomId,
    roomTitle,
    uid,
    safeName,
    avatarColor,
    reconnectToken,
    syncRemoteArrays,
  ]);

  const publishLocalState = useCallback((state: LocalPlayerBroadcastState) => {
    latestLocalStateRef.current = state;
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    const now = performance.now();
    const criticalChanged =
      lastDeadSentRef.current !== state.isDead ||
      (!lastPunchSentRef.current && state.punching);
    if (!criticalChanged && now - lastStateSentAtRef.current < 65) {
      return;
    }

    lastStateSentAtRef.current = now;
    lastDeadSentRef.current = state.isDead;
    lastPunchSentRef.current = state.punching;

    ws.send(
      JSON.stringify({
        type: 'state',
        x: Math.round(state.x * 100) / 100,
        y: Math.round(state.y * 100) / 100,
        z: Math.round(state.z * 100) / 100,
        rotY: Math.round(state.rotY * 1000) / 1000,
        speed: Math.round(state.speed * 100) / 100,
        isDriving: state.isDriving,
        vehicleKind: state.vehicleKind,
        weapon: state.weapon,
        hp: Math.round(state.hp),
        armor: Math.round(state.armor),
        wantedStars: state.wantedStars,
        cash: Math.round(state.cash),
        isDead: state.isDead,
        punching: state.punching,
      })
    );
  }, []);

  const sendChat = useCallback((text: string) => {
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 160);
    if (!clean) return;
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'chat', text: clean }));
  }, []);

  const sendAttack = useCallback(
    (
      targetId: string,
      weapon: MultiplayerWeaponId,
      damage: number,
      headshot: boolean
    ) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(
        JSON.stringify({
          type: 'attack',
          targetId,
          weapon,
          damage,
          headshot,
        })
      );
    },
    []
  );

  const clearUnreadChat = useCallback(() => {
    setUnreadChatCount(0);
  }, []);

  const reconnect = useCallback(() => {
    setReconnectToken((t) => t + 1);
  }, []);

  return {
    status,
    errorMessage,
    selfId,
    roomId: activeRoomId,
    roomTitle: activeRoomTitle,
    pingMs,
    remotePlayers,
    remotePlayersRef,
    chatMessages,
    unreadChatCount,
    clearUnreadChat,
    publishLocalState,
    sendChat,
    sendAttack,
    reconnect,
  };
}
