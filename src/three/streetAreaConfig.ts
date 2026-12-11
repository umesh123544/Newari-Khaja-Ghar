export const STREET_WORLD_BOUNDS = {
  minX: -90.0,
  maxX: 162.0,
  minZ: -52.0,
  maxZ: 68.0,
} as const;

export type RoadSurfaceType = 'city' | 'hill' | 'jungle' | 'bridge';

export interface AreaRoadSegment {
  id: string;
  name: string;
  axis: 'x' | 'z';
  /** Fixed Z center when axis === 'x', or fixed X center when axis === 'z' */
  centerCoord: number;
  start: number;
  end: number;
  width: number;
  surface?: RoadSurfaceType;
}

export interface AreaBridgeSpec {
  id: string;
  name: string;
  axis: 'x' | 'z';
  centerX: number;
  centerZ: number;
  length: number;
  width: number;
  archHeight: number;
  baseY: number;
  style: 'concrete' | 'timber' | 'footbridge';
}

export interface AreaBuildingSpec {
  id: string;
  name: string;
  nepaliName: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  brickHex: string;
  signBg: string;
  signFg: string;
  /** Front facing direction in radians around Y: 0 = +Z (south), Math.PI = -Z (north), Math.PI/2 = +X, -Math.PI/2 = -X */
  rotY: number;
}

export interface AreaLandmark {
  id: string;
  label: string;
  icon: string;
  x: number;
  z: number;
  color: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// ============================================================================
// SHARED RIVERS (BAGMATI NORTH RIVER & GODAWARI FOREST STREAM)
// ============================================================================
export function getRiverCenterZ(x: number): number {
  return -18.4 + Math.sin(x * 0.082) * 2.25 + Math.cos(x * 0.038) * 1.05;
}

export function getRiverHalfWidth(x: number): number {
  return 3.35 + Math.sin(x * 0.13 + 0.5) * 0.62;
}

export function getGodawariStreamCenterX(z: number): number {
  return Math.sin((z - 52) * 0.14) * 2.8;
}

export function getGodawariStreamHalfWidth(z: number): number {
  return 3.1 + Math.cos(z * 0.18) * 0.45;
}

// ============================================================================
// DRIVABLE BRIDGES (PUL HARU)
// ============================================================================
export const AREA_BRIDGES: AreaBridgeSpec[] = [
  {
    id: 'swayambhu_pul',
    name: 'Swayambhu Bagmati Pul',
    axis: 'z',
    centerX: -46.0,
    centerZ: -17.6,
    length: 12.6,
    width: 6.8,
    archHeight: 0.72,
    baseY: 0.04,
    style: 'concrete',
  },
  {
    id: 'boudha_pul',
    name: 'Boudha Bagmati Pul',
    axis: 'z',
    centerX: 46.0,
    centerZ: -18.4,
    length: 12.6,
    width: 6.8,
    archHeight: 0.72,
    baseY: 0.04,
    style: 'concrete',
  },
  {
    id: 'nagarjun_pul',
    name: 'Nagarjun Jungle Pul',
    axis: 'z',
    centerX: -78.0,
    centerZ: -19.7,
    length: 13.6,
    width: 6.4,
    archHeight: 0.72,
    baseY: 0.25,
    style: 'timber',
  },
  {
    id: 'gokarna_pul',
    name: 'Gokarna Jungle Pul',
    axis: 'z',
    centerX: 78.0,
    centerZ: -19.2,
    length: 13.6,
    width: 6.4,
    archHeight: 0.72,
    baseY: 0.25,
    style: 'timber',
  },
  {
    id: 'bagmati_footbridge',
    name: 'Heritage Stone Footbridge',
    axis: 'z',
    centerX: 0.1,
    centerZ: getRiverCenterZ(0.1),
    length: 8.7,
    width: 2.3,
    archHeight: 0.68,
    baseY: 0.28,
    style: 'footbridge',
  },
  {
    id: 'godawari_jungle_pul',
    name: 'Godawari Jungle Pul',
    axis: 'x',
    centerX: 0.0,
    centerZ: 58.0,
    length: 14.4,
    width: 6.4,
    archHeight: 0.68,
    baseY: 1.44,
    style: 'timber',
  },
];

export const AREA_ROADS: AreaRoadSegment[] = [
  // East-West City Avenues (extended into outer Jungle / Hill approaches & Tribhuvan Airport)
  {
    id: 'khaja_marg',
    name: 'Kathmandu Durbar Marg',
    axis: 'x',
    centerCoord: -5.1,
    start: -81.2,
    end: 102.7,
    width: 7.2,
    surface: 'city',
  },
  {
    id: 'patan_link',
    name: 'Patan Durbar Road',
    axis: 'x',
    centerCoord: 18.0,
    start: -81.2,
    end: 102.7,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'ring_road',
    name: 'Lalitpur Ring Road',
    axis: 'x',
    centerCoord: 38.0,
    start: -81.2,
    end: 102.7,
    width: 6.8,
    surface: 'city',
  },
  // North Dandakanda Mountain Ridge Road & South Phulchoki Jungle Road
  {
    id: 'dandakanda_ridge',
    name: 'Dandakanda Hill Road',
    axis: 'x',
    centerCoord: -44.0,
    start: -81.2,
    end: 81.2,
    width: 6.6,
    surface: 'hill',
  },
  {
    id: 'phulchoki_jungle',
    name: 'Phulchoki Jungle Trail',
    axis: 'x',
    centerCoord: 58.0,
    start: -81.2,
    end: 81.2,
    width: 6.4,
    surface: 'jungle',
  },
  // North-South City Cross Streets (aligned flush with Dandakanda Ridge & Phulchoki edges)
  {
    id: 'swayambhu_marg',
    name: 'Swoyambhu Hill Link',
    axis: 'z',
    centerCoord: -46.0,
    start: -47.3,
    end: 61.2,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'basantapur_cross',
    name: 'Basantapur Cross',
    axis: 'z',
    centerCoord: -22.0,
    start: -8.7,
    end: 41.4,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'boudha_cross',
    name: 'Boudha Cross',
    axis: 'z',
    centerCoord: 22.0,
    start: -8.7,
    end: 41.4,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'bhaktapur_marg',
    name: 'Bhaktapur Hill Link',
    axis: 'z',
    centerCoord: 46.0,
    start: -47.3,
    end: 61.2,
    width: 6.8,
    surface: 'city',
  },
  // Outer West (Nagarjun) & East (Gokarna) Forest Loop Roads
  {
    id: 'nagarjun_jungle',
    name: 'Nagarjun Jungle Bato',
    axis: 'z',
    centerCoord: -78.0,
    start: -47.3,
    end: 61.2,
    width: 6.4,
    surface: 'jungle',
  },
  {
    id: 'gokarna_jungle',
    name: 'Gokarna Jungle Bato',
    axis: 'z',
    centerCoord: 78.0,
    start: -47.3,
    end: 61.2,
    width: 6.4,
    surface: 'jungle',
  },
  // Tribhuvan International Airport Departure Boulevard & Tarmac Gate Link
  {
    id: 'airport_boulevard',
    name: 'Tribhuvan Airport Road',
    axis: 'z',
    centerCoord: 99.0,
    start: -8.7,
    end: 41.4,
    width: 7.4,
    surface: 'city',
  },
  {
    id: 'airport_gate_link',
    name: 'Airport Apron Gate',
    axis: 'x',
    centerCoord: 28.0,
    start: 99.0,
    end: 112.4,
    width: 5.2,
    surface: 'city',
  },
];

export const AREA_BUILDINGS: AreaBuildingSpec[] = [
  // North side opposite boulevard extension (facing +Z south onto Khaja Marg)
  {
    id: 'nb_mart',
    name: 'Kathmandu Mart',
    nepaliName: 'काठमाडौँ मार्ट',
    x: -15.2,
    z: -12.0,
    w: 5.0,
    d: 2.6,
    h: 4.3,
    brickHex: '#9a3412',
    signBg: '#0f766e',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'nb_coffee',
    name: 'Himalayan Coffee',
    nepaliName: 'हिमालयन कफी',
    x: -31.0,
    z: -12.0,
    w: 6.2,
    d: 2.8,
    h: 4.6,
    brickHex: '#7c2d12',
    signBg: '#78350f',
    signFg: '#fef3c7',
    rotY: 0,
  },
  {
    id: 'nb_motors',
    name: 'Everest Motors',
    nepaliName: 'सगरमाथा मोटर्स',
    x: -39.2,
    z: -12.0,
    w: 6.0,
    d: 2.8,
    h: 4.2,
    brickHex: '#334155',
    signBg: '#1d4ed8',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'nb_pharmacy',
    name: 'Sajha Pharmacy',
    nepaliName: 'साझा औषधि पसल',
    x: 15.2,
    z: -12.0,
    w: 5.0,
    d: 2.6,
    h: 4.3,
    brickHex: '#b45309',
    signBg: '#15803d',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'nb_cinema',
    name: 'Kumari Cinema',
    nepaliName: 'कुमारी हल',
    x: 31.0,
    z: -12.0,
    w: 6.4,
    d: 2.8,
    h: 5.0,
    brickHex: '#881337',
    signBg: '#be123c',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'nb_crafts',
    name: 'Patan Handicraft',
    nepaliName: 'पाटन हस्तकला',
    x: 39.2,
    z: -12.0,
    w: 5.8,
    d: 2.8,
    h: 4.4,
    brickHex: '#9a3412',
    signBg: '#b45309',
    signFg: '#ffffff',
    rotY: 0,
  },

  // Center block South side facing Patan Durbar Road (z = 11.2, safely behind Khaja Ghar shop camera!)
  {
    id: 'cb_handicraft',
    name: 'Newari Art House',
    nepaliName: 'नेवारी कला घर',
    x: -11.4,
    z: 10.6,
    w: 6.4,
    d: 3.4,
    h: 4.4,
    brickHex: '#7c2d12',
    signBg: '#991b1b',
    signFg: '#fef3c7',
    rotY: 0,
  },
  {
    id: 'cb_durbar_cafe',
    name: 'Durbar Heritage Hall',
    nepaliName: 'दरबार हल',
    x: 0.0,
    z: 11.4,
    w: 7.4,
    d: 3.2,
    h: 4.6,
    brickHex: '#9a3412',
    signBg: '#78350f',
    signFg: '#fde68a',
    rotY: 0,
  },
  {
    id: 'police_office',
    name: 'Police Office',
    nepaliName: 'नेपाल प्रहरी कार्यालय',
    x: 11.8,
    z: 10.2,
    w: 7.4,
    d: 3.6,
    h: 4.8,
    brickHex: '#1e3a8a',
    signBg: '#172554',
    signFg: '#fef08a',
    rotY: 0,
  },

  // West Mid Block (x in [-40..-28], z in [1.5..12.5])
  {
    id: 'wm_bakery',
    name: 'Swoyambhu Bakery',
    nepaliName: 'स्वयम्भू बेकरी',
    x: -34.0,
    z: 2.4,
    w: 7.4,
    d: 3.2,
    h: 4.5,
    brickHex: '#b45309',
    signBg: '#d97706',
    signFg: '#1c1512',
    rotY: Math.PI,
  },
  {
    id: 'wm_garage',
    name: 'Gorkha Garage',
    nepaliName: 'गोर्खा ग्यारेज',
    x: -34.0,
    z: 10.2,
    w: 7.4,
    d: 3.4,
    h: 4.2,
    brickHex: '#475569',
    signBg: '#0f172a',
    signFg: '#38bdf8',
    rotY: 0,
  },

  // East Mid Block (x in [28..40], z in [1.5..12.5])
  {
    id: 'em_sekuwa',
    name: 'Boudha Sekuwa',
    nepaliName: 'बौद्ध सेकुवा कर्नर',
    x: 34.0,
    z: 2.4,
    w: 7.4,
    d: 3.2,
    h: 4.5,
    brickHex: '#9a3412',
    signBg: '#b91c1c',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'em_music',
    name: 'Sarangi Music',
    nepaliName: 'सारङ्गी म्युजिक',
    x: 34.0,
    z: 10.2,
    w: 7.4,
    d: 3.4,
    h: 4.3,
    brickHex: '#7c2d12',
    signBg: '#15803d',
    signFg: '#fef08a',
    rotY: 0,
  },

  // South Tier Blocks (between Patan Durbar Rd z=18 & Lalitpur Ring Rd z=38)
  {
    id: 'sw_hostel',
    name: 'Patan Hostel',
    nepaliName: 'पाटन दरबार होस्टेल',
    x: -34.0,
    z: 25.0,
    w: 7.6,
    d: 3.6,
    h: 4.8,
    brickHex: '#881337',
    signBg: '#1d4ed8',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'sc_culture',
    name: 'Newa Culture Center',
    nepaliName: 'नेवा सांस्कृतिक केन्द्र',
    x: -10.0,
    z: 25.4,
    w: 7.4,
    d: 3.6,
    h: 5.0,
    brickHex: '#9a3412',
    signBg: '#991b1b',
    signFg: '#fde68a',
    rotY: Math.PI,
  },
  {
    id: 'sc_gallery',
    name: 'Lalitpur Gallery',
    nepaliName: 'ललितपुर ग्यालरी',
    x: 10.0,
    z: 25.4,
    w: 7.4,
    d: 3.6,
    h: 4.8,
    brickHex: '#7c2d12',
    signBg: '#0f766e',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'se_depot',
    name: 'Sajha Bus Depot',
    nepaliName: 'साझा बस डिपो',
    x: 34.0,
    z: 25.0,
    w: 7.8,
    d: 3.8,
    h: 4.4,
    brickHex: '#1e3a8a',
    signBg: '#15803d',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
];

export const AREA_LANDMARKS: AreaLandmark[] = [
  { id: 'home', label: 'My Home', icon: '🏠', x: 0, z: 4.5, color: '#f59e0b' },
  { id: 'west_pul', label: 'Swayambhu Pul', icon: '🌉', x: -46.0, z: -17.6, color: '#38bdf8' },
  { id: 'east_pul', label: 'Boudha Pul', icon: '🌉', x: 46.0, z: -18.4, color: '#38bdf8' },
  { id: 'dandakanda', label: 'Dandakanda View', icon: '⛰️', x: 0, z: -44.0, color: '#a855f7' },
  { id: 'temple', label: 'Pagoda Mandir', icon: '🛕', x: -0.7, z: -26.0, color: '#f97316' },
  { id: 'nagarjun', label: 'Nagarjun Jungle', icon: '🌲', x: -78.0, z: 12.0, color: '#16a34a' },
  { id: 'gokarna', label: 'Gokarna Forest', icon: '🌲', x: 78.0, z: 12.0, color: '#16a34a' },
  { id: 'godawari_pul', label: 'Godawari Pul', icon: '🪵', x: 0, z: 58.0, color: '#eab308' },
  { id: 'patan_chowk', label: 'Patan Chowk', icon: '☸️', x: 0, z: 30.8, color: '#eab308' },
  { id: 'police_office', label: 'Police Office', icon: '🚓', x: 11.8, z: 10.2, color: '#2563eb' },
  { id: 'depot', label: 'Sajha Depot', icon: '🚌', x: 34.0, z: 30.2, color: '#34d399' },
  { id: 'airport', label: 'Tribhuvan Airport', icon: '🛫', x: 108.0, z: 14.0, color: '#38bdf8' },
  { id: 'runway', label: 'Runway 02/20', icon: '🛬', x: 143.0, z: 18.0, color: '#e2e8f0' },
];

export function isPointInsideBridge(x: number, z: number): AreaBridgeSpec | null {
  for (const b of AREA_BRIDGES) {
    if (b.axis === 'z') {
      if (Math.abs(x - b.centerX) <= b.width * 0.5 && Math.abs(z - b.centerZ) <= b.length * 0.5) {
        return b;
      }
    } else {
      if (Math.abs(z - b.centerZ) <= b.width * 0.5 && Math.abs(x - b.centerX) <= b.length * 0.5) {
        return b;
      }
    }
  }
  return null;
}

export function getBridgeSurfaceHeight(b: AreaBridgeSpec, x: number, z: number): number {
  const t =
    b.axis === 'z'
      ? clamp01((z - (b.centerZ - b.length * 0.5)) / b.length)
      : clamp01((x - (b.centerX - b.length * 0.5)) / b.length);
  return b.baseY + Math.sin(t * Math.PI) * b.archHeight;
}

/**
 * Continuous base elevation for outer Dandakanda Hills & Jungle Terrain
 * (returns 0 inside central urban flat Kathmandu block so Khaja Ghar stays untouched).
 */
export function getOuterHillTerrainHeight(x: number, z: number): number {
  // North Dandakanda Ridge climb beyond Bagmati river (z < -22)
  const northRamp = smoothstep(-22.0, -47.0, z);
  const centerDome = 1 - smoothstep(10.0, 74.0, Math.abs(x));
  const northRidge = northRamp * (2.6 + centerDome * 1.9 + Math.cos(x * 0.08) * 0.35);

  // West Nagarjun forested hill swell (x < -55)
  const westRamp = smoothstep(-54.5, -80.0, x);
  const westRidge = westRamp * (1.75 + Math.sin(z * 0.075 + 0.4) * 0.55);

  // East Gokarna forested hill swell (x > 55)
  const eastRamp = smoothstep(54.5, 80.0, x);
  const eastRidge = eastRamp * (1.6 + Math.cos(z * 0.08 - 0.3) * 0.5);

  // South Phulchoki rolling jungle ridge (z > 44)
  const southRamp = smoothstep(44.5, 62.0, z);
  const southRidge = southRamp * (1.65 + Math.sin(x * 0.07) * 0.45);

  let h = Math.max(northRidge, westRidge, eastRidge, southRidge);
  // Subtle blend along outer corners so connecting intersections meet naturally
  if (westRamp > 0 && northRamp > 0) {
    h = lerp(h, 3.15, Math.min(westRamp, northRamp) * 0.45);
  }
  if (eastRamp > 0 && northRamp > 0) {
    h = lerp(h, 2.95, Math.min(eastRamp, northRamp) * 0.45);
  }

  // Smooth ramp down toward Bagmati river banks & bridge approaches
  const rCenter = getRiverCenterZ(x);
  const distRiver = Math.abs(z - rCenter);
  const bankFade = smoothstep(getRiverHalfWidth(x) + 1.2, getRiverHalfWidth(x) + 8.5, distRiver);
  h *= bankFade;

  // Smoothly flatten East Gokarna ridge back to y = 0 across Tribhuvan Airport Plateau (x >= 91)
  const airportFlatMask =
    smoothstep(82.5, 92.5, x) *
    (1 - smoothstep(160.0, 174.0, x)) *
    smoothstep(-16.0, -7.5, z) *
    (1 - smoothstep(46.0, 56.0, z));
  h = lerp(h, 0, airportFlatMask);

  // Keep central flat Kathmandu district at y = 0
  const outX = smoothstep(53.0, 61.5, Math.abs(x));
  const outFront = smoothstep(43.5, 50.5, z);
  const outBack = smoothstep(-13.4, -19.5, z);
  const cityEscape = Math.max(outX, outFront, outBack);
  return h * cityEscape;
}

/**
 * Exact drivable road surface height at any (x, z) coordinate across city, bridges, hills, and jungle trails.
 */
export function getDrivableSurfaceHeight(x: number, z: number): number {
  const bridge = isPointInsideBridge(x, z);
  if (bridge) {
    return getBridgeSurfaceHeight(bridge, x, z);
  }

  let baseY: number;

  // East Tribhuvan Airport Apron, Boulevard & Runway Plateau (flat sea-level basin)
  if (x >= 92.5 && x <= 162.0 && z >= -11.5 && z <= 48.0) {
    if (x >= 111.0 && x <= 156.0 && z >= -10.5 && z <= 46.5) {
      baseY = 0.0;
    } else if (isPointOnAsphaltRoad(x, z)) {
      const gateT = x > 106.0 ? smoothstep(106.0, 112.4, x) : 0;
      baseY = lerp(-0.02, 0.0, gateT);
    } else {
      baseY = 0.0;
    }
  } else if (Math.abs(x) <= 53.5 && z >= -10.5 && z <= 44.5) {
    if (isPointOnAsphaltRoad(x, z)) {
      baseY = -0.02;
    } else if (z <= -8.72 && Math.abs(x + 46.0) > 3.5 && Math.abs(x - 46.0) > 3.5) {
      baseY = 0.11;
    } else {
      baseY = 0.0;
    }
  } else {
    const outerH = getOuterHillTerrainHeight(x, z);
    if (isPointOnAsphaltRoad(x, z)) {
      const outCity = Math.max(
        smoothstep(53.5, 58.0, Math.abs(x)),
        smoothstep(44.5, 48.5, z),
        smoothstep(-10.5, -14.5, z)
      );
      const eastAirportBlend = smoothstep(89.0, 93.0, x);
      const rawRoad = lerp(-0.02, outerH, outCity);
      baseY = lerp(rawRoad, -0.02, eastAirportBlend);
    } else {
      baseY = outerH;
    }
  }

  // Smooth approach ramps leading onto every drivable vehicle bridge (zero bump/cliff steps)
  for (const b of AREA_BRIDGES) {
    if (b.style === 'footbridge') continue;
    const crossDist = Math.abs((b.axis === 'z' ? x - b.centerX : z - b.centerZ));
    if (crossDist > b.width * 0.5 + 0.35) continue;

    const along = b.axis === 'z' ? z - b.centerZ : x - b.centerX;
    const halfLen = b.length * 0.5;
    const absAlong = Math.abs(along);
    if (absAlong > halfLen) {
      const rampLen =
        (b.id === 'swayambhu_pul' || b.id === 'boudha_pul') && along > 0 ? 2.5 : 4.5;
      const distOut = absAlong - halfLen;
      if (distOut < rampLen) {
        const rampT = smoothstep(rampLen, 0.0, distOut);
        baseY = lerp(baseY, b.baseY, rampT);
      }
    }
  }

  return baseY;
}

/**
 * Returns true if (x, z) lies inside flowing Bagmati River or Godawari Forest Khola
 * and is NOT supported by a bridge deck.
 */
export function isWaterHazard(x: number, z: number): boolean {
  if (isPointInsideBridge(x, z)) return false;

  // North Bagmati River channel
  const rCenter = getRiverCenterZ(x);
  const rHalf = getRiverHalfWidth(x);
  if (Math.abs(z - rCenter) < rHalf + 0.15) return true;

  // South Godawari Forest Khola ravine channel (south of Ring Road: z > 46)
  if (z >= 46.5 && z <= 74.0) {
    const gCenter = getGodawariStreamCenterX(z);
    const gHalf = getGodawariStreamHalfWidth(z);
    if (Math.abs(x - gCenter) < gHalf + 0.25) return true;
  }

  return false;
}

export function isPointOnAsphaltRoad(x: number, z: number): boolean {
  if (isPointInsideBridge(x, z)) return true;
  for (const r of AREA_ROADS) {
    const hw = r.width / 2;
    if (r.axis === 'x') {
      if (x >= r.start && x <= r.end && Math.abs(z - r.centerCoord) <= hw) return true;
    } else {
      if (z >= r.start && z <= r.end && Math.abs(x - r.centerCoord) <= hw) return true;
    }
  }
  return false;
}

export function getStreetNameAt(x: number, z: number): string {
  if (x >= -4.0 && x <= 4.0 && z >= 0.65 && z <= 8.65) {
    if (z < 4.65) {
      return x < 0 ? '🏠 Hall · बैठक कोठा' : '🍳 Kitchen · भान्सा';
    }
    return x < 0 ? '🛏️ Bedroom · सुत्ने कोठा' : '🚿 Bathroom · बाथरुम';
  }
  const bridge = isPointInsideBridge(x, z);
  if (bridge) return bridge.name;
  for (const r of AREA_ROADS) {
    const hw = r.width / 2 + 2.2;
    if (r.axis === 'x') {
      if (x >= r.start && x <= r.end && Math.abs(z - r.centerCoord) <= hw) return r.name;
    } else {
      if (z >= r.start && z <= r.end && Math.abs(x - r.centerCoord) <= hw) return r.name;
    }
  }
  if (x >= 134.5 && x <= 154.0 && z >= -12.0 && z <= 48.0) {
    return 'Airport Runway 02/20';
  }
  if (x >= 95.0 && x <= 134.5 && z >= -12.0 && z <= 48.0) {
    return 'Tribhuvan Airport Apron';
  }
  if (z < -23) return 'Dandakanda Hills';
  if (x < -55) return 'Nagarjun Jungle';
  if (x > 55) return 'Gokarna Forest';
  if (z > 45) return 'Phulchoki Forest';
  if (Math.abs(x) < 4.8 && z >= -1.6 && z < 0.85) return '🏠 Hero Home Porch';
  return 'Kathmandu City';
}
