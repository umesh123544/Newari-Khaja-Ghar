export type GraphicsPreset = 'auto' | 'low' | 'medium' | 'high';
export type DrawDistanceLevel = 'near' | 'medium' | 'far';
export type CrowdDensityLevel = 'low' | 'normal' | 'high';
export type FpsLimit = 30 | 45 | 60;

export interface GraphicsSettings {
  preset: GraphicsPreset;
  resolutionScale: number; // 0.6 .. 1.25
  fpsLimit: FpsLimit;
  shadowsEnabled: boolean;
  drawDistance: DrawDistanceLevel;
  crowdDensity: CrowdDensityLevel;
}

export type TouchVisibilityMode = 'auto' | 'always' | 'hidden';
export type ControlHandedness = 'left' | 'right';
export type DrivingInputMode = 'joystick' | 'buttons';

export type TouchControlSlotId =
  | 'joystick'
  | 'primaryAction'
  | 'vehicleAction'
  | 'homeAction'
  | 'brakeAction';

export interface TouchControlPos {
  xPct: number; // 4..94 (% from left edge of viewport)
  yPct: number; // 4..88 (% from bottom edge of viewport)
}

export interface TouchControlSettings {
  visibility: TouchVisibilityMode;
  handedness: ControlHandedness;
  drivingMode: DrivingInputMode;
  joystickSize: number; // 0.75 .. 1.45
  buttonSize: number; // 0.75 .. 1.45
  opacity: number; // 0.4 .. 1.0
  sensitivity: number; // 0.6 .. 1.6
  positions: Partial<Record<TouchControlSlotId, TouchControlPos>>;
}

export interface GameSettings {
  playerName: string;
  titleMusicEnabled: boolean;
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  graphics: GraphicsSettings;
  touchControls: TouchControlSettings;
}

const SETTINGS_KEY = 'kathmandu_city_settings_v1';
const LEGACY_SETTINGS_KEY = 'newari_khaja_ghar_settings_v1';

export const GRAPHICS_PRESET_VALUES: Record<
  Exclude<GraphicsPreset, 'auto'>,
  Omit<GraphicsSettings, 'preset'>
> = {
  low: {
    resolutionScale: 0.68,
    fpsLimit: 30,
    shadowsEnabled: false,
    drawDistance: 'near',
    crowdDensity: 'low',
  },
  medium: {
    resolutionScale: 0.85,
    fpsLimit: 60,
    shadowsEnabled: false,
    drawDistance: 'medium',
    crowdDensity: 'normal',
  },
  high: {
    resolutionScale: 1.0,
    fpsLimit: 60,
    shadowsEnabled: true,
    drawDistance: 'far',
    crowdDensity: 'high',
  },
};

export function isMobileOrCompactDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(max-width: 900px), (hover: none), (pointer: coarse)').matches;
}

export function detectAutoGraphicsTier(): Exclude<GraphicsPreset, 'auto'> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'medium';
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;
  const isMobile = isMobileOrCompactDevice();
  const dpr = window.devicePixelRatio || 1;

  if (mem <= 2 || cores <= 4 || (isMobile && (mem <= 4 || cores <= 6 || dpr <= 1.5))) {
    return 'low';
  }
  if (isMobile || mem <= 12 || cores <= 10) {
    return 'medium';
  }
  return 'high';
}

export interface ResolvedGraphicsSettings {
  tier: Exclude<GraphicsPreset, 'auto'>;
  resolutionScale: number;
  fpsLimit: FpsLimit;
  shadowsEnabled: boolean;
  drawDistance: DrawDistanceLevel;
  crowdDensity: CrowdDensityLevel;
}

export function resolveEffectiveGraphics(
  graphics: GraphicsSettings
): ResolvedGraphicsSettings {
  if (graphics.preset === 'auto') {
    const tier = detectAutoGraphicsTier();
    if (tier === 'medium' && isMobileOrCompactDevice()) {
      return {
        tier: 'medium',
        resolutionScale: 0.76,
        fpsLimit: 45,
        shadowsEnabled: false,
        drawDistance: 'near',
        crowdDensity: 'low',
      };
    }
    return {
      tier,
      ...GRAPHICS_PRESET_VALUES[tier],
    };
  }
  return {
    tier: graphics.preset,
    resolutionScale: clampNum(graphics.resolutionScale, 0.6, 1.25),
    fpsLimit: graphics.fpsLimit,
    shadowsEnabled: graphics.shadowsEnabled,
    drawDistance: graphics.drawDistance,
    crowdDensity: graphics.crowdDensity,
  };
}

export function getDefaultTouchPositions(
  handedness: ControlHandedness
): Record<TouchControlSlotId, TouchControlPos> {
  if (handedness === 'right') {
    return {
      joystick: { xPct: 86, yPct: 14 },
      primaryAction: { xPct: 12, yPct: 24 },
      vehicleAction: { xPct: 28, yPct: 24 },
      homeAction: { xPct: 14, yPct: 10 },
      brakeAction: { xPct: 14, yPct: 9 },
    };
  }
  return {
    joystick: { xPct: 13, yPct: 14 },
    primaryAction: { xPct: 72, yPct: 24 },
    vehicleAction: { xPct: 88, yPct: 24 },
    homeAction: { xPct: 86, yPct: 10 },
    brakeAction: { xPct: 86, yPct: 9 },
  };
}

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  preset: 'auto',
  ...GRAPHICS_PRESET_VALUES[detectAutoGraphicsTier()],
};

export const DEFAULT_TOUCH_CONTROLS: TouchControlSettings = {
  visibility: 'auto',
  handedness: 'left',
  drivingMode: 'joystick',
  joystickSize: 1.0,
  buttonSize: 1.0,
  opacity: 0.9,
  sensitivity: 1.0,
  positions: {},
};

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  playerName: 'आरव · Hero',
  titleMusicEnabled: true,
  sfxEnabled: true,
  voiceEnabled: true,
  graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
  touchControls: {
    ...DEFAULT_TOUCH_CONTROLS,
    positions: {},
  },
};

function clampNum(val: unknown, min: number, max: number, fallback = min): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function parsePositions(
  raw: unknown
): Partial<Record<TouchControlSlotId, TouchControlPos>> {
  const out: Partial<Record<TouchControlSlotId, TouchControlPos>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const slots: TouchControlSlotId[] = [
    'joystick',
    'primaryAction',
    'vehicleAction',
    'homeAction',
    'brakeAction',
  ];
  const record = raw as Record<string, unknown>;
  for (const slot of slots) {
    const item = record[slot] as Partial<TouchControlPos> | undefined;
    if (
      item &&
      typeof item.xPct === 'number' &&
      Number.isFinite(item.xPct) &&
      typeof item.yPct === 'number' &&
      Number.isFinite(item.yPct)
    ) {
      out[slot] = {
        xPct: clampNum(item.xPct, 5, 95, 50),
        yPct: clampNum(item.yPct, 5, 86, 15),
      };
    }
  }
  return out;
}

export function loadGameSettings(): GameSettings {
  try {
    const raw =
      localStorage.getItem(SETTINGS_KEY) ?? localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings> & {
      ownerName?: string;
    };
    const rawG = (parsed.graphics ?? {}) as Partial<GraphicsSettings>;
    const rawT = (parsed.touchControls ?? {}) as Partial<TouchControlSettings>;

    const preset: GraphicsPreset =
      rawG.preset === 'auto' ||
      rawG.preset === 'low' ||
      rawG.preset === 'medium' ||
      rawG.preset === 'high'
        ? rawG.preset
        : DEFAULT_GRAPHICS_SETTINGS.preset;

    const fpsLimit: FpsLimit =
      rawG.fpsLimit === 30 || rawG.fpsLimit === 45 || rawG.fpsLimit === 60
        ? rawG.fpsLimit
        : DEFAULT_GRAPHICS_SETTINGS.fpsLimit;

    const drawDistance: DrawDistanceLevel =
      rawG.drawDistance === 'near' ||
      rawG.drawDistance === 'medium' ||
      rawG.drawDistance === 'far'
        ? rawG.drawDistance
        : DEFAULT_GRAPHICS_SETTINGS.drawDistance;

    const crowdDensity: CrowdDensityLevel =
      rawG.crowdDensity === 'low' ||
      rawG.crowdDensity === 'normal' ||
      rawG.crowdDensity === 'high'
        ? rawG.crowdDensity
        : DEFAULT_GRAPHICS_SETTINGS.crowdDensity;

    const visibility: TouchVisibilityMode =
      rawT.visibility === 'auto' ||
      rawT.visibility === 'always' ||
      rawT.visibility === 'hidden'
        ? rawT.visibility
        : DEFAULT_TOUCH_CONTROLS.visibility;

    const handedness: ControlHandedness =
      rawT.handedness === 'left' || rawT.handedness === 'right'
        ? rawT.handedness
        : DEFAULT_TOUCH_CONTROLS.handedness;

    const drivingMode: DrivingInputMode =
      rawT.drivingMode === 'joystick' || rawT.drivingMode === 'buttons'
        ? rawT.drivingMode
        : DEFAULT_TOUCH_CONTROLS.drivingMode;

    const fallbackName =
      typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
        ? parsed.playerName.slice(0, 28)
        : DEFAULT_GAME_SETTINGS.playerName;

    return {
      playerName: fallbackName,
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
      graphics: {
        preset,
        resolutionScale: clampNum(
          rawG.resolutionScale,
          0.6,
          1.25,
          DEFAULT_GRAPHICS_SETTINGS.resolutionScale
        ),
        fpsLimit,
        shadowsEnabled:
          typeof rawG.shadowsEnabled === 'boolean'
            ? rawG.shadowsEnabled
            : DEFAULT_GRAPHICS_SETTINGS.shadowsEnabled,
        drawDistance,
        crowdDensity,
      },
      touchControls: {
        visibility,
        handedness,
        drivingMode,
        joystickSize: clampNum(
          rawT.joystickSize,
          0.75,
          1.45,
          DEFAULT_TOUCH_CONTROLS.joystickSize
        ),
        buttonSize: clampNum(
          rawT.buttonSize,
          0.75,
          1.45,
          DEFAULT_TOUCH_CONTROLS.buttonSize
        ),
        opacity: clampNum(rawT.opacity, 0.4, 1.0, DEFAULT_TOUCH_CONTROLS.opacity),
        sensitivity: clampNum(
          rawT.sensitivity,
          0.6,
          1.6,
          DEFAULT_TOUCH_CONTROLS.sensitivity
        ),
        positions: parsePositions(rawT.positions),
      },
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
