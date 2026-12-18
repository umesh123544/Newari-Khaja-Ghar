import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  deleteUser,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { WeatherType } from '../game/data';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuthSafe();

function getAuthSafe() {
  // Imported dynamically via getAuth to keep module init clean
  return getAuthInstance();
}

function getAuthInstance() {
  return getAuth(app);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface CloudPlayerProfile {
  uid: string;
  displayName: string;
  money: number;
  day: number;
  weather: WeatherType;
  kills: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardRecord {
  uid: string;
  displayName: string;
  avatarColor: string;
  money: number;
  day: number;
  kills: number;
  updatedAt?: unknown;
}

export interface OnlineRoomRecord {
  roomId: string;
  title: string;
  ownerId: string;
  isPublic: boolean;
}

const AVATAR_COLOR_PALETTE = [
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f97316',
];

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLOR_PALETTE[Math.abs(hash) % AVATAR_COLOR_PALETTE.length];
}

export function sanitizeDisplayName(raw: string, fallback = 'आरव · Hero'): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 28);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeRoomCode(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 20);
  if (cleaned.length >= 3) return cleaned;
  return 'KTM-PUBLIC';
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInPlayerWithGoogle(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutPlayer(): Promise<void> {
  await signOut(auth);
}

export async function loadPlayerCloudProfile(uid: string): Promise<CloudPlayerProfile | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<CloudPlayerProfile>;
    const weather: WeatherType =
      d.weather === 'cloudy' || d.weather === 'rainy' ? d.weather : 'sunny';
    return {
      uid,
      displayName: sanitizeDisplayName(String(d.displayName ?? '')),
      money: typeof d.money === 'number' && Number.isFinite(d.money) ? Math.max(0, d.money) : 500,
      day: typeof d.day === 'number' && Number.isFinite(d.day) ? Math.max(1, Math.floor(d.day)) : 1,
      weather,
      kills:
        typeof d.kills === 'number' && Number.isFinite(d.kills)
          ? Math.max(0, Math.floor(d.kills))
          : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlayerCloudProfile(
  uid: string,
  input: {
    displayName: string;
    money: number;
    day: number;
    weather: WeatherType;
    kills: number;
  }
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return;
  }
  const path = `players/${uid}`;
  const docRef = doc(db, 'players', uid);
  const safeDisplayName = sanitizeDisplayName(input.displayName);
  const safeMoney = Math.max(0, Math.min(99999999, Math.round(input.money)));
  const safeDay = Math.max(1, Math.min(9999, Math.floor(input.day)));
  const safeWeather: WeatherType =
    input.weather === 'cloudy' || input.weather === 'rainy' ? input.weather : 'sunny';
  const safeKills = Math.max(0, Math.min(999999, Math.floor(input.kills)));

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        uid,
        displayName: safeDisplayName,
        money: safeMoney,
        day: safeDay,
        weather: safeWeather,
        kills: safeKills,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        docRef,
        {
          uid,
          displayName: safeDisplayName,
          money: safeMoney,
          day: safeDay,
          weather: safeWeather,
          kills: safeKills,
          createdAt: existingSnap.data()?.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertLeaderboardEntry(
  uid: string,
  input: {
    displayName: string;
    avatarColor: string;
    money: number;
    day: number;
    kills: number;
  }
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return;
  }
  const path = `leaderboard/${uid}`;
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(input.avatarColor)
    ? input.avatarColor
    : pickAvatarColor(uid);
  try {
    await setDoc(doc(db, 'leaderboard', uid), {
      uid,
      displayName: sanitizeDisplayName(input.displayName),
      avatarColor: safeColor,
      money: Math.max(0, Math.min(99999999, Math.round(input.money))),
      day: Math.max(1, Math.min(9999, Math.floor(input.day))),
      kills: Math.max(0, Math.min(999999, Math.floor(input.kills))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboardTop(limitCount = 20): Promise<LeaderboardRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('money', '>=', 0),
      orderBy('money', 'desc'),
      limit(Math.max(1, Math.min(50, limitCount)))
    );
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => {
      const data = d.data() as Partial<LeaderboardRecord>;
      return {
        uid: String(data.uid ?? d.id),
        displayName: sanitizeDisplayName(String(data.displayName ?? 'Player')),
        avatarColor: /^#[0-9a-fA-F]{6}$/.test(String(data.avatarColor ?? ''))
          ? String(data.avatarColor)
          : '#38bdf8',
        money: typeof data.money === 'number' ? data.money : 0,
        day: typeof data.day === 'number' ? data.day : 1,
        kills: typeof data.kills === 'number' ? data.kills : 0,
        updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listPublicOnlineRooms(): Promise<OnlineRoomRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'rooms';
  try {
    const q = query(
      collection(db, 'rooms'),
      where('isPublic', '==', true),
      limit(15)
    );
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => {
      const data = d.data() as Partial<OnlineRoomRecord>;
      return {
        roomId: sanitizeRoomCode(String(data.roomId ?? d.id)),
        title: String(data.title ?? d.id).slice(0, 40),
        ownerId: String(data.ownerId ?? ''),
        isPublic: Boolean(data.isPublic),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registerOnlineRoom(
  uid: string,
  roomId: string,
  title: string,
  isPublic: boolean
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified) {
    return;
  }
  const safeCode = sanitizeRoomCode(roomId);
  const path = `rooms/${safeCode}`;
  try {
    const existingSnap = await getDoc(doc(db, 'rooms', safeCode));
    if (existingSnap.exists()) return;
    await setDoc(doc(db, 'rooms', safeCode), {
      roomId: safeCode,
      title: title.trim().slice(0, 40) || `Kathmandu Room ${safeCode}`,
      ownerId: uid,
      isPublic,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePlayerAccountAndData(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const uid = user.uid;

  // Delete owned rooms, leaderboard entry, and private player cloud save
  try {
    const ownedRoomsQuery = query(
      collection(db, 'rooms'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const roomSnaps = await getDocs(ownedRoomsQuery);
    await Promise.all(roomSnaps.docs.map((roomDoc) => deleteDoc(roomDoc.ref)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms(owner=${uid})`);
  }

  try {
    await deleteDoc(doc(db, 'leaderboard', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leaderboard/${uid}`);
  }

  try {
    await deleteDoc(doc(db, 'players', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `players/${uid}`);
  }

  try {
    await deleteUser(user);
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === 'auth/requires-recent-login') {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await reauthenticateWithPopup(user, provider);
      await deleteUser(user);
      return;
    }
    throw err;
  }
}
