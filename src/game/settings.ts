export interface GameSettings {
  shopName: string;
  ownerName: string;
  titleMusicEnabled: boolean;
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  showGuideArrow: boolean;
  autoLightStove: boolean;
}

const SETTINGS_KEY = 'newari_khaja_ghar_settings_v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  shopName: 'Newari Khaja Ghar',
  ownerName: 'साहुजी',
  titleMusicEnabled: true,
  sfxEnabled: true,
  voiceEnabled: true,
  showGuideArrow: true,
  autoLightStove: true,
};

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      shopName:
        typeof parsed.shopName === 'string' && parsed.shopName.trim().length > 0
          ? parsed.shopName.slice(0, 32)
          : DEFAULT_GAME_SETTINGS.shopName,
      ownerName:
        typeof parsed.ownerName === 'string' && parsed.ownerName.trim().length > 0
          ? parsed.ownerName.slice(0, 24)
          : DEFAULT_GAME_SETTINGS.ownerName,
      titleMusicEnabled:
        typeof parsed.titleMusicEnabled === 'boolean'
          ? parsed.titleMusicEnabled
          : DEFAULT_GAME_SETTINGS.titleMusicEnabled,
      sfxEnabled:
        typeof parsed.sfxEnabled === 'boolean'
          ? parsed.sfxEnabled
          : DEFAULT_GAME_SETTINGS.sfxEnabled,
      voiceEnabled:
        typeof parsed.voiceEnabled === 'boolean'
          ? parsed.voiceEnabled
          : DEFAULT_GAME_SETTINGS.voiceEnabled,
      showGuideArrow:
        typeof parsed.showGuideArrow === 'boolean'
          ? parsed.showGuideArrow
          : DEFAULT_GAME_SETTINGS.showGuideArrow,
      autoLightStove:
        typeof parsed.autoLightStove === 'boolean'
          ? parsed.autoLightStove
          : DEFAULT_GAME_SETTINGS.autoLightStove,
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
