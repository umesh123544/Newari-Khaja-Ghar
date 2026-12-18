import type { WeatherType } from '../game/data';

export type MultiplayerVehicleKind =
  | 'scooter'
  | 'motorbike'
  | 'safa_tempo'
  | 'sajha_bus'
  | 'car'
  | 'police_car'
  | 'plane'
  | 'helicopter'
  | 'boat';

export type MultiplayerWeaponId = 'fists' | 'tools' | 'khukuri' | 'gun';

export interface RemotePlayerSnapshot {
  id: string;
  uid?: string;
  name: string;
  avatarColor: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  isDriving: boolean;
  vehicleKind: MultiplayerVehicleKind | null;
  weapon: MultiplayerWeaponId;
  hp: number;
  armor: number;
  wantedStars: number;
  cash: number;
  kills: number;
  isDead: boolean;
  punching: boolean;
}

export interface LocalPlayerBroadcastState {
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  isDriving: boolean;
  vehicleKind: MultiplayerVehicleKind | null;
  weapon: MultiplayerWeaponId;
  hp: number;
  armor: number;
  wantedStars: number;
  cash: number;
  isDead: boolean;
  punching: boolean;
}

export interface MultiplayerChatEntry {
  id: string;
  senderId: string;
  senderName: string;
  avatarColor: string;
  text: string;
  timestamp: number;
  kind: 'chat' | 'system' | 'kill';
}

export type ServerToClientMsg =
  | {
      type: 'init';
      selfId: string;
      roomId: string;
      roomTitle: string;
      weather: WeatherType;
      players: RemotePlayerSnapshot[];
      chatHistory: MultiplayerChatEntry[];
    }
  | {
      type: 'player:joined';
      player: RemotePlayerSnapshot;
    }
  | {
      type: 'player:left';
      playerId: string;
      name: string;
    }
  | {
      type: 'world:tick';
      players: RemotePlayerSnapshot[];
    }
  | {
      type: 'chat:msg';
      entry: MultiplayerChatEntry;
    }
  | {
      type: 'player:hit';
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
  | {
      type: 'pong';
      ts: number;
      serverTime: number;
    }
  | {
      type: 'error';
      message: string;
    };

export const QUICK_NEPALI_EMOTES: { label: string; text: string }[] = [
  { label: '🙏 नमस्ते', text: 'नमस्ते साथी! काठमाडौँ सिटीमा स्वागत छ!' },
  { label: '🚗 गाडीमा आऊ', text: 'मेरो गाडीमा आऊ, सँगै घुमौँ!' },
  { label: '💰 बैंक लुटौँ', text: 'नेपाल बैंक तिर जाऔँ!' },
  { label: '✈️ एयरपोर्ट', text: 'एयरपोर्टमा प्लेन/हेलिकप्टर उडाउन आऊ!' },
  { label: '🔥 रमाइलो', text: 'एकदम बबाल गेम!' },
];
