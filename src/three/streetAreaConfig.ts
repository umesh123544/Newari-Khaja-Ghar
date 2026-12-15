export const STREET_WORLD_BOUNDS = {
  minX: -360.0,
  maxX: 420.0,
  minZ: -260.0,
  maxZ: 280.0,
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

export interface AreaBankSpec {
  id: string;
  name: string;
  nepaliName: string;
  centerX: number;
  centerZ: number;
  rotY: number;
  guardCount: number;
}

export const AREA_BANKS: AreaBankSpec[] = [
  {
    id: 'ktm_bank',
    name: 'Nepal Rastra Bank',
    nepaliName: 'नेपाल राष्ट्र बैंक',
    centerX: 0.0,
    centerZ: 25.1,
    rotY: Math.PI,
    guardCount: 2,
  },
  {
    id: 'pkr_bank',
    name: 'Pokhara Lakeside Bank',
    nepaliName: 'पोखरा लेकसाइड बैंक',
    centerX: -257.0,
    centerZ: 27.6,
    rotY: Math.PI,
    guardCount: 1,
  },
  {
    id: 'bkt_bank',
    name: 'Bhaktapur City Bank',
    nepaliName: 'भक्तपुर सिटी बैंक',
    centerX: 272.0,
    centerZ: 48.2,
    rotY: 0,
    guardCount: 1,
  },
  {
    id: 'ctw_bank',
    name: 'Chitwan Sauraha Bank',
    nepaliName: 'चितवन सौराहा बैंक',
    centerX: 24.0,
    centerZ: 205.5,
    rotY: Math.PI,
    guardCount: 1,
  },
];

export interface AreaWeaponShopSpec {
  id: string;
  name: string;
  nepaliName: string;
  centerX: number;
  centerZ: number;
  rotY: number;
}

export const AREA_WEAPON_SHOPS: AreaWeaponShopSpec[] = [
  {
    id: 'ktm_weapon_shop',
    name: 'Kathmandu Weapon Shop',
    nepaliName: 'काठमाडौँ हतियार पसल',
    centerX: -11.0,
    centerZ: 31.2,
    rotY: 0,
  },
  {
    id: 'pkr_weapon_shop',
    name: 'Pokhara Armory',
    nepaliName: 'पोखरा हतियार पसल',
    centerX: -266.0,
    centerZ: 60.8,
    rotY: Math.PI,
  },
  {
    id: 'bkt_weapon_shop',
    name: 'Bhaktapur Shastra Pasal',
    nepaliName: 'भक्तपुर हतियार पसल',
    centerX: 272.0,
    centerZ: 66.2,
    rotY: Math.PI,
  },
  {
    id: 'ctw_weapon_shop',
    name: 'Chitwan Weapon Shop',
    nepaliName: 'चितवन हतियार पसल',
    centerX: -14.0,
    centerZ: 169.4,
    rotY: Math.PI,
  },
];

export interface AreaLandmark {
  id: string;
  label: string;
  icon: string;
  x: number;
  z: number;
  color: string;
}

export interface AreaCitySpec {
  id: string;
  name: string;
  nepaliName: string;
  centerX: number;
  centerZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevation: number;
  accentColor: string;
}

export const AREA_CITIES: AreaCitySpec[] = [
  {
    id: 'kathmandu',
    name: 'Kathmandu City',
    nepaliName: 'काठमाडौँ शहर',
    centerX: 0,
    centerZ: 14,
    minX: -54,
    maxX: 54,
    minZ: -12,
    maxZ: 44,
    elevation: 0,
    accentColor: '#f59e0b',
  },
  {
    id: 'pokhara',
    name: 'Pokhara Lakeside',
    nepaliName: 'पोखरा लेकसाइड',
    centerX: -255,
    centerZ: 18,
    minX: -302,
    maxX: -196,
    minZ: -38,
    maxZ: 74,
    elevation: 0,
    accentColor: '#38bdf8',
  },
  {
    id: 'bhaktapur',
    name: 'Bhaktapur City',
    nepaliName: 'भक्तपुर दरबार शहर',
    centerX: 295,
    centerZ: 56,
    minX: 232,
    maxX: 362,
    minZ: -4,
    maxZ: 118,
    elevation: 0,
    accentColor: '#fb7185',
  },
  {
    id: 'chitwan',
    name: 'Chitwan Safari City',
    nepaliName: 'चितवन सौराहा शहर',
    centerX: 12,
    centerZ: 192,
    minX: -74,
    maxX: 98,
    minZ: 150,
    maxZ: 230,
    elevation: 0,
    accentColor: '#34d399',
  },
  {
    id: 'nagarkot',
    name: 'Nagarkot Hill Town',
    nepaliName: 'नगरकोट पहाडी शहर',
    centerX: 132,
    centerZ: -178,
    minX: 60,
    maxX: 204,
    minZ: -214,
    maxZ: -142,
    elevation: 7.5,
    accentColor: '#c084fc',
  },
];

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
// SHARED RIVERS & LAKES (BAGMATI, GODAWARI KHOLA, PHEWA LAKE & RAPTI STREAM)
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

export function getRaptiRiverCenterZ(x: number): number {
  return 244.0 + Math.sin(x * 0.048) * 3.4 + Math.cos(x * 0.025) * 1.8;
}

export function getRaptiRiverHalfWidth(x: number): number {
  return 4.6 + Math.sin(x * 0.11 + 0.7) * 0.85;
}

export const PHEWA_LAKE_CENTER = { x: -326.0, z: 18.0 } as const;
export const PHEWA_BARAHI_ISLAND = { x: -322.0, z: 18.0, radius: 5.8 } as const;

export function isInsidePhewaIsland(x: number, z: number): boolean {
  return Math.hypot(x - PHEWA_BARAHI_ISLAND.x, z - PHEWA_BARAHI_ISLAND.z) <= PHEWA_BARAHI_ISLAND.radius;
}

export function isPointOnPhewaPier(x: number, z: number): boolean {
  // Pokhara Lakeside Ghat Pier (east shore out into Phewa Lake)
  if (x >= -302.9 && x <= -290.7 && Math.abs(z - 18.0) <= 1.4) {
    return true;
  }
  // Tal Barahi Temple Island Ghat Pier
  if (x >= -318.0 && x <= -312.8 && Math.abs(z - 18.0) <= 1.25) {
    return true;
  }
  return false;
}

export function isInsidePhewaLake(x: number, z: number): boolean {
  if (isInsidePhewaIsland(x, z)) return false;
  const eastShore = -298.0 + Math.sin(z * 0.065) * 2.6;
  const westShore = -351.0 + Math.cos(z * 0.05) * 2.2;
  const northShore = -46.0 + Math.sin(x * 0.09) * 2.2;
  const southShore = 74.0 + Math.cos(x * 0.08) * 2.2;
  return x >= westShore && x <= eastShore && z >= northShore && z <= southShore;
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
  // East-West City Avenues (Central Kathmandu + Tribhuvan Airport)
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
  // North-South City Cross Streets (Kathmandu)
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

  // ============================================================================
  // INTER-CITY HIGHWAYS & REGIONAL CITY STREETS
  // ============================================================================
  // 1. Prithvi West Highway -> Pokhara Lakeside City
  {
    id: 'prithvi_west_highway',
    name: 'Prithvi West Highway',
    axis: 'x',
    centerCoord: 18.0,
    start: -292.0,
    end: -81.2,
    width: 7.4,
    surface: 'city',
  },
  {
    id: 'pokhara_lakeside_drive',
    name: 'Phewa Lakeside Drive',
    axis: 'z',
    centerCoord: -288.0,
    start: -26.0,
    end: 66.0,
    width: 7.2,
    surface: 'city',
  },
  {
    id: 'pokhara_hallan_chowk',
    name: 'Pokhara Hallan Chowk',
    axis: 'x',
    centerCoord: 54.0,
    start: -292.0,
    end: -206.0,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'pokhara_airport_road',
    name: 'Pokhara Airport Road',
    axis: 'x',
    centerCoord: -18.0,
    start: -292.0,
    end: -206.0,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'pokhara_east_ave',
    name: 'Pokhara Seti Avenue',
    axis: 'z',
    centerCoord: -244.0,
    start: -26.0,
    end: 66.0,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'pokhara_airstrip_link',
    name: 'Pokhara Airstrip Ave',
    axis: 'z',
    centerCoord: -210.0,
    start: -26.0,
    end: 66.0,
    width: 6.8,
    surface: 'city',
  },

  // 2. Araniko East Highway -> Bhaktapur Heritage City (safely south of Tribhuvan Airport z<=48)
  {
    id: 'araniko_east_highway',
    name: 'Araniko East Highway',
    axis: 'x',
    centerCoord: 58.0,
    start: 81.2,
    end: 350.0,
    width: 7.4,
    surface: 'city',
  },
  {
    id: 'bhaktapur_durbar_marg',
    name: 'Bhaktapur Durbar Marg',
    axis: 'x',
    centerCoord: 18.0,
    start: 244.0,
    end: 350.0,
    width: 7.0,
    surface: 'city',
  },
  {
    id: 'bhaktapur_surya_road',
    name: 'Suryabinayak Ring Road',
    axis: 'x',
    centerCoord: 96.0,
    start: 244.0,
    end: 350.0,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'bhaktapur_west_street',
    name: 'Siddha Pokhari Link',
    axis: 'z',
    centerCoord: 248.0,
    start: 4.0,
    end: 108.0,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'bhaktapur_heritage_cross',
    name: 'Nyatapola Square Ave',
    axis: 'z',
    centerCoord: 295.0,
    start: 4.0,
    end: 108.0,
    width: 6.8,
    surface: 'city',
  },
  {
    id: 'bhaktapur_east_street',
    name: 'Changunarayan Gate Rd',
    axis: 'z',
    centerCoord: 344.0,
    start: 4.0,
    end: 108.0,
    width: 6.8,
    surface: 'city',
  },

  // 3. South Chitwan / Mugling-Narayanghat Highways -> Chitwan Safari City
  {
    id: 'chitwan_west_highway',
    name: 'Narayanghat West Highway',
    axis: 'z',
    centerCoord: -46.0,
    start: 61.2,
    end: 224.0,
    width: 7.2,
    surface: 'city',
  },
  {
    id: 'chitwan_east_highway',
    name: 'Sauraha East Highway',
    axis: 'z',
    centerCoord: 46.0,
    start: 61.2,
    end: 224.0,
    width: 7.2,
    surface: 'city',
  },
  {
    id: 'chitwan_north_boulevard',
    name: 'Bharatpur Main Road',
    axis: 'x',
    centerCoord: 162.0,
    start: -64.0,
    end: 86.0,
    width: 7.0,
    surface: 'city',
  },
  {
    id: 'chitwan_safari_ave',
    name: 'Sauraha Safari Avenue',
    axis: 'x',
    centerCoord: 192.0,
    start: -64.0,
    end: 86.0,
    width: 7.0,
    surface: 'city',
  },
  {
    id: 'chitwan_rapti_drive',
    name: 'Rapti Riverside Road',
    axis: 'x',
    centerCoord: 220.0,
    start: -64.0,
    end: 86.0,
    width: 6.8,
    surface: 'jungle',
  },
  {
    id: 'chitwan_central_cross',
    name: 'Tharu Chowk Road',
    axis: 'z',
    centerCoord: 0.0,
    start: 162.0,
    end: 220.0,
    width: 6.6,
    surface: 'city',
  },

  // 4. North Climbing Nagarkot Mountain Highway -> Nagarkot Hill Town
  {
    id: 'nagarkot_mountain_highway',
    name: 'Nagarkot Hill Highway',
    axis: 'z',
    centerCoord: 78.0,
    start: -198.0,
    end: -47.3,
    width: 7.0,
    surface: 'hill',
  },
  {
    id: 'nagarkot_ridge_south',
    name: 'Nagarkot Ridge Road',
    axis: 'x',
    centerCoord: -158.0,
    start: 74.0,
    end: 192.0,
    width: 6.8,
    surface: 'hill',
  },
  {
    id: 'nagarkot_sunrise_ave',
    name: 'Sunrise View Avenue',
    axis: 'x',
    centerCoord: -194.0,
    start: 74.0,
    end: 192.0,
    width: 6.8,
    surface: 'hill',
  },
  {
    id: 'nagarkot_central_link',
    name: 'Tower Chowk Road',
    axis: 'z',
    centerCoord: 132.0,
    start: -198.0,
    end: -154.0,
    width: 6.6,
    surface: 'hill',
  },
  {
    id: 'nagarkot_east_helipad_rd',
    name: 'Helipad Ridge Road',
    axis: 'z',
    centerCoord: 186.0,
    start: -198.0,
    end: -154.0,
    width: 6.6,
    surface: 'hill',
  },
];

export const AREA_BUILDINGS: AreaBuildingSpec[] = [
  // Kathmandu City Central Buildings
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

  // Pokhara Lakeside City Buildings
  {
    id: 'pkr_resort',
    name: 'Fewa Lakeside Resort',
    nepaliName: 'फेवा लेकसाइड रिसोर्ट',
    x: -266.0,
    z: 4.0,
    w: 8.6,
    d: 4.0,
    h: 5.4,
    brickHex: '#0f766e',
    signBg: '#0284c7',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'pkr_police',
    name: 'Pokhara Police Office',
    nepaliName: 'पोखरा प्रहरी कार्यालय',
    x: -275.5,
    z: 10.0,
    w: 7.4,
    d: 3.6,
    h: 4.8,
    brickHex: '#1e3a8a',
    signBg: '#172554',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'pkr_hotel_fewa',
    name: 'Lakeside Grand Hotel',
    nepaliName: 'फेवा ग्रान्ड होटल',
    x: -256.5,
    z: 10.6,
    w: 8.2,
    d: 3.4,
    h: 5.2,
    brickHex: '#9a3412',
    signBg: '#0369a1',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'pkr_trek_mart',
    name: 'Annapurna Trek Mart',
    nepaliName: 'अन्नपूर्ण ट्रेकिङ मार्ट',
    x: -272.0,
    z: 25.4,
    w: 7.4,
    d: 3.4,
    h: 4.6,
    brickHex: '#7c2d12',
    signBg: '#15803d',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'pkr_boathouse',
    name: 'Pokhara Boat Club',
    nepaliName: 'पोखरा डुङ्गा क्लब',
    x: -274.0,
    z: 36.0,
    w: 7.8,
    d: 3.6,
    h: 4.4,
    brickHex: '#b45309',
    signBg: '#0369a1',
    signFg: '#fef08a',
    rotY: -Math.PI / 2,
  },
  {
    id: 'pkr_mart',
    name: 'Hallan Chowk Bazaar',
    nepaliName: 'हल्लन चोक बजार',
    x: -266.0,
    z: 46.8,
    w: 8.2,
    d: 3.6,
    h: 4.8,
    brickHex: '#881337',
    signBg: '#be123c',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'pkr_cafe',
    name: 'Annapurna View Cafe',
    nepaliName: 'अन्नपूर्ण भ्यू क्याफे',
    x: -264.0,
    z: 66.0,
    w: 7.8,
    d: 3.6,
    h: 4.8,
    brickHex: '#9a3412',
    signBg: '#15803d',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'pkr_paragliding',
    name: 'Sarangkot Paraglide',
    nepaliName: 'सराङकोट प्याराग्लाइड',
    x: -274.0,
    z: -10.8,
    w: 7.8,
    d: 3.4,
    h: 4.6,
    brickHex: '#1e3a8a',
    signBg: '#0284c7',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'pkr_bakery',
    name: 'Seti Bakery & Momo',
    nepaliName: 'सेती बेकरी मोमो',
    x: -266.0,
    z: -24.8,
    w: 7.6,
    d: 3.4,
    h: 4.5,
    brickHex: '#b45309',
    signBg: '#d97706',
    signFg: '#1c1512',
    rotY: 0,
  },
  {
    id: 'pkr_terminal',
    name: 'Pokhara Airport Hall',
    nepaliName: 'पोखरा विमानस्थल',
    x: -226.0,
    z: 2.0,
    w: 9.2,
    d: 4.2,
    h: 5.2,
    brickHex: '#334155',
    signBg: '#0f172a',
    signFg: '#38bdf8',
    rotY: 0,
  },
  {
    id: 'pkr_hospital',
    name: 'Gandaki Clinic',
    nepaliName: 'गण्डकी क्लिनिक',
    x: -226.0,
    z: -10.8,
    w: 8.2,
    d: 3.6,
    h: 5.0,
    brickHex: '#475569',
    signBg: '#dc2626',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'pkr_bus_station',
    name: 'Pokhara Bus Park',
    nepaliName: 'पोखरा बसपार्क',
    x: -226.0,
    z: 62.6,
    w: 8.8,
    d: 3.8,
    h: 4.5,
    brickHex: '#1e3a8a',
    signBg: '#15803d',
    signFg: '#ffffff',
    rotY: Math.PI,
  },

  // Bhaktapur Heritage City Buildings
  {
    id: 'bkt_police',
    name: 'Bhaktapur Police',
    nepaliName: 'भक्तपुर प्रहरी चौकी',
    x: 272.0,
    z: 10.4,
    w: 7.4,
    d: 3.6,
    h: 4.8,
    brickHex: '#1e3a8a',
    signBg: '#172554',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'bkt_woodcarve',
    name: 'Taumadhi Woodcraft',
    nepaliName: 'तौमढी काष्ठकला',
    x: 260.5,
    z: 25.4,
    w: 7.4,
    d: 3.4,
    h: 4.8,
    brickHex: '#7c2d12',
    signBg: '#991b1b',
    signFg: '#fef3c7',
    rotY: Math.PI,
  },
  {
    id: 'bkt_newa_khaja',
    name: 'Bhaktapur Bhancha',
    nepaliName: 'भक्तपुर नेवारी भान्सा',
    x: 283.0,
    z: 25.4,
    w: 7.4,
    d: 3.4,
    h: 4.6,
    brickHex: '#9a3412',
    signBg: '#b45309',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'bkt_palace',
    name: 'Bhaktapur Durbar Hall',
    nepaliName: 'भक्तपुर दरबार',
    x: 272.0,
    z: 34.0,
    w: 9.0,
    d: 4.0,
    h: 5.6,
    brickHex: '#991b1b',
    signBg: '#7c2d12',
    signFg: '#fde68a',
    rotY: 0,
  },
  {
    id: 'bkt_guest_house',
    name: 'Peacock Heritage Inn',
    nepaliName: 'मयूर गेस्ट हाउस',
    x: 318.0,
    z: 10.6,
    w: 8.6,
    d: 3.6,
    h: 5.2,
    brickHex: '#881337',
    signBg: '#0f766e',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'bkt_thangka',
    name: 'Thangka Art Gallery',
    nepaliName: 'थाङ्का कला ग्यालरी',
    x: 309.0,
    z: 48.5,
    w: 8.0,
    d: 3.6,
    h: 4.8,
    brickHex: '#9a3412',
    signBg: '#78350f',
    signFg: '#fde68a',
    rotY: 0,
  },
  {
    id: 'bkt_bus_depot',
    name: 'Bhaktapur Bus Park',
    nepaliName: 'भक्तपुर बसपार्क',
    x: 324.0,
    z: 65.8,
    w: 8.6,
    d: 3.8,
    h: 4.4,
    brickHex: '#1e3a8a',
    signBg: '#15803d',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'bkt_jujudhau',
    name: 'Juju Dhau House',
    nepaliName: 'भक्तपुर जुजु धौ',
    x: 272.0,
    z: 74.0,
    w: 7.4,
    d: 3.6,
    h: 4.6,
    brickHex: '#b45309',
    signBg: '#d97706',
    signFg: '#ffffff',
    rotY: Math.PI,
  },
  {
    id: 'bkt_pottery',
    name: 'Pottery Heritage Mart',
    nepaliName: 'कुमाले टोल कला',
    x: 320.0,
    z: 76.0,
    w: 8.2,
    d: 3.6,
    h: 4.8,
    brickHex: '#7c2d12',
    signBg: '#9a3412',
    signFg: '#fef3c7',
    rotY: Math.PI,
  },
  {
    id: 'bkt_surya_mart',
    name: 'Suryabinayak Mart',
    nepaliName: 'सूर्यविनायक मार्ट',
    x: 272.0,
    z: 88.6,
    w: 8.4,
    d: 3.6,
    h: 4.7,
    brickHex: '#9a3412',
    signBg: '#1d4ed8',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'bkt_sweet_house',
    name: 'Khwopa Mithai Ghar',
    nepaliName: 'ख्वप मिठाई भण्डार',
    x: 320.0,
    z: 88.6,
    w: 7.8,
    d: 3.6,
    h: 4.5,
    brickHex: '#881337',
    signBg: '#be123c',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'bkt_hospital',
    name: 'Bhaktapur Health Center',
    nepaliName: 'भक्तपुर अस्पताल',
    x: 320.0,
    z: 34.0,
    w: 8.4,
    d: 3.8,
    h: 5.0,
    brickHex: '#475569',
    signBg: '#dc2626',
    signFg: '#ffffff',
    rotY: 0,
  },

  // Chitwan Safari City Buildings
  {
    id: 'ctw_bharatpur_mart',
    name: 'Narayanghat Mart',
    nepaliName: 'नारायणगढ मार्ट',
    x: -24.0,
    z: 154.8,
    w: 8.2,
    d: 3.4,
    h: 4.8,
    brickHex: '#9a3412',
    signBg: '#0f766e',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'ctw_hospital',
    name: 'Chitwan Medical Hall',
    nepaliName: 'चितवन मेडिकल हल',
    x: 24.0,
    z: 154.8,
    w: 8.2,
    d: 3.6,
    h: 4.8,
    brickHex: '#475569',
    signBg: '#dc2626',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'ctw_garage',
    name: 'Terai Jeep Garage',
    nepaliName: 'सफारी जिप ग्यारेज',
    x: 14.0,
    z: 169.4,
    w: 7.4,
    d: 3.4,
    h: 4.2,
    brickHex: '#334155',
    signBg: '#0f172a',
    signFg: '#34d399',
    rotY: Math.PI,
  },
  {
    id: 'ctw_lodge',
    name: 'Sauraha Jungle Lodge',
    nepaliName: 'सौराहा जङ्गल लज',
    x: -24.0,
    z: 176.0,
    w: 8.8,
    d: 4.0,
    h: 5.0,
    brickHex: '#78350f',
    signBg: '#15803d',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'ctw_tharu',
    name: 'Tharu Museum',
    nepaliName: 'थारु सांस्कृतिक घर',
    x: 24.0,
    z: 176.0,
    w: 8.2,
    d: 3.8,
    h: 4.6,
    brickHex: '#9a3412',
    signBg: '#b45309',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'ctw_police',
    name: 'Sauraha Police Office',
    nepaliName: 'सौराहा प्रहरी कार्यालय',
    x: -24.0,
    z: 184.4,
    w: 7.4,
    d: 3.6,
    h: 4.8,
    brickHex: '#1e3a8a',
    signBg: '#172554',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'ctw_elephant_camp',
    name: 'Hatti Safari Center',
    nepaliName: 'हात्ती सफारी केन्द्र',
    x: -12.5,
    z: 200.2,
    w: 8.2,
    d: 3.6,
    h: 4.5,
    brickHex: '#7c2d12',
    signBg: '#15803d',
    signFg: '#fef08a',
    rotY: Math.PI,
  },
  {
    id: 'ctw_safari_gate',
    name: 'Chitwan National Park',
    nepaliName: 'चितवन सफारी गेट',
    x: -24.0,
    z: 206.0,
    w: 8.4,
    d: 3.8,
    h: 4.4,
    brickHex: '#166534',
    signBg: '#14532d',
    signFg: '#fde047',
    rotY: Math.PI,
  },
  {
    id: 'ctw_bakery',
    name: 'Rapti River Cafe',
    nepaliName: 'राप्ती रिभर क्याफे',
    x: -24.0,
    z: 212.8,
    w: 7.8,
    d: 3.4,
    h: 4.3,
    brickHex: '#b45309',
    signBg: '#d97706',
    signFg: '#1c1512',
    rotY: 0,
  },
  {
    id: 'ctw_rhino_resort',
    name: 'Gainda River Resort',
    nepaliName: 'गैँडा रिभर रिसोर्ट',
    x: 12.0,
    z: 212.5,
    w: 8.4,
    d: 3.6,
    h: 4.8,
    brickHex: '#0f766e',
    signBg: '#047857',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'ctw_terminal',
    name: 'Bharatpur Air Terminal',
    nepaliName: 'भरतपुर विमानस्थल',
    x: 68.0,
    z: 174.0,
    w: 8.6,
    d: 4.0,
    h: 4.8,
    brickHex: '#334155',
    signBg: '#0f172a',
    signFg: '#34d399',
    rotY: 0,
  },

  // Nagarkot Hill Town Buildings
  {
    id: 'ngk_hotel_view',
    name: 'Everest Sunrise Hotel',
    nepaliName: 'एभरेस्ट सनराइज होटल',
    x: 104.0,
    z: -187.2,
    w: 8.6,
    d: 3.6,
    h: 5.2,
    brickHex: '#9a3412',
    signBg: '#7c2d12',
    signFg: '#fef08a',
    rotY: Math.PI,
  },
  {
    id: 'ngk_resort',
    name: 'Nagarkot Sunrise Resort',
    nepaliName: 'नगरकोट सनराइज रिसोर्ट',
    x: 104.0,
    z: -174.0,
    w: 8.6,
    d: 4.0,
    h: 5.2,
    brickHex: '#581c87',
    signBg: '#6b21a8',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'ngk_police',
    name: 'Nagarkot Police Post',
    nepaliName: 'नगरकोट प्रहरी पोस्ट',
    x: 91.0,
    z: -165.6,
    w: 7.4,
    d: 3.6,
    h: 4.8,
    brickHex: '#1e3a8a',
    signBg: '#172554',
    signFg: '#fef08a',
    rotY: 0,
  },
  {
    id: 'ngk_bakery',
    name: 'Cloud View Cafe',
    nepaliName: 'क्लाउड भ्यू क्याफे',
    x: 116.0,
    z: -165.4,
    w: 7.6,
    d: 3.4,
    h: 4.4,
    brickHex: '#b45309',
    signBg: '#d97706',
    signFg: '#1c1512',
    rotY: 0,
  },
  {
    id: 'ngk_art_shop',
    name: 'Tamang Craft House',
    nepaliName: 'तामाङ कला घर',
    x: 158.0,
    z: -187.2,
    w: 7.8,
    d: 3.4,
    h: 4.6,
    brickHex: '#881337',
    signBg: '#991b1b',
    signFg: '#fef3c7',
    rotY: Math.PI,
  },
  {
    id: 'ngk_teahouse',
    name: 'Himalaya Tea Lodge',
    nepaliName: 'हिमालय चिया घर',
    x: 158.0,
    z: -174.0,
    w: 7.8,
    d: 3.6,
    h: 4.5,
    brickHex: '#7c2d12',
    signBg: '#0f766e',
    signFg: '#ffffff',
    rotY: 0,
  },
  {
    id: 'ngk_homestay',
    name: 'Himalayan Homestay',
    nepaliName: 'हिमालयन होमस्टे',
    x: 152.0,
    z: -165.4,
    w: 7.6,
    d: 3.4,
    h: 4.5,
    brickHex: '#9a3412',
    signBg: '#15803d',
    signFg: '#ffffff',
    rotY: 0,
  },
];

export const AREA_LANDMARKS: AreaLandmark[] = [
  // Kathmandu City Landmarks
  { id: 'home', label: 'My Home', icon: '🏠', x: 0, z: 4.5, color: '#f59e0b' },
  { id: 'west_pul', label: 'Swayambhu Pul', icon: '🌉', x: -46.0, z: -17.6, color: '#38bdf8' },
  { id: 'east_pul', label: 'Boudha Pul', icon: '🌉', x: 46.0, z: -18.4, color: '#38bdf8' },
  { id: 'dandakanda', label: 'Dandakanda View', icon: '⛰️', x: 0, z: -44.0, color: '#a855f7' },
  { id: 'temple', label: 'Pagoda Mandir', icon: '🛕', x: -0.7, z: -26.0, color: '#f97316' },
  { id: 'nagarjun', label: 'Nagarjun Jungle', icon: '🌲', x: -78.0, z: 12.0, color: '#16a34a' },
  { id: 'gokarna', label: 'Gokarna Forest', icon: '🌲', x: 78.0, z: 12.0, color: '#16a34a' },
  { id: 'godawari_pul', label: 'Godawari Pul', icon: '🪵', x: 0, z: 58.0, color: '#eab308' },
  { id: 'patan_chowk', label: 'Patan Chowk', icon: '☸️', x: 0, z: 30.8, color: '#eab308' },
  { id: 'ktm_bank_lm', label: 'Nepal Rastra Bank', icon: '🏦', x: 0.0, z: 25.1, color: '#10b981' },
  { id: 'ktm_weapon_shop_lm', label: 'Weapon Shop', icon: '🔫', x: -11.0, z: 31.2, color: '#f97316' },
  { id: 'police_office', label: 'Police Office', icon: '🚓', x: 11.8, z: 10.2, color: '#2563eb' },
  { id: 'depot', label: 'Sajha Depot', icon: '🚌', x: 34.0, z: 30.2, color: '#34d399' },
  { id: 'airport', label: 'Tribhuvan Airport', icon: '🛫', x: 108.0, z: 14.0, color: '#38bdf8' },
  { id: 'runway', label: 'Runway 02/20', icon: '🛬', x: 145.0, z: 18.0, color: '#e2e8f0' },

  // Pokhara Lakeside Landmarks
  { id: 'pokhara_city', label: 'Pokhara Lakeside', icon: '⛵', x: -272.0, z: 18.0, color: '#38bdf8' },
  { id: 'pkr_bank_lm', label: 'Pokhara Bank', icon: '🏦', x: -257.0, z: 27.6, color: '#10b981' },
  { id: 'pkr_weapon_shop_lm', label: 'Pokhara Armory', icon: '🔫', x: -266.0, z: 60.8, color: '#f97316' },
  { id: 'pkr_police_lm', label: 'Pokhara Police', icon: '🚓', x: -275.5, z: 10.0, color: '#2563eb' },
  { id: 'phewa_lake', label: 'Phewa Lake & Barahi', icon: '🛕', x: -322.0, z: 18.0, color: '#0ea5e9' },
  { id: 'pokhara_airport', label: 'Pokhara Airport', icon: '🛫', x: -222.0, z: 24.0, color: '#38bdf8' },

  // Bhaktapur Heritage City Landmarks
  { id: 'bhaktapur_city', label: 'Bhaktapur Nyatapola', icon: '🏯', x: 295.0, z: 32.0, color: '#fb7185' },
  { id: 'bkt_bank_lm', label: 'Bhaktapur Bank', icon: '🏦', x: 272.0, z: 48.2, color: '#10b981' },
  { id: 'bkt_weapon_shop_lm', label: 'Bhaktapur Armory', icon: '🔫', x: 272.0, z: 66.2, color: '#f97316' },
  { id: 'bkt_police_lm', label: 'Bhaktapur Police', icon: '🚓', x: 272.0, z: 10.4, color: '#2563eb' },
  { id: 'bhaktapur_helipad', label: 'Bhaktapur Helipad', icon: '🚁', x: 336.0, z: 26.0, color: '#fb923c' },

  // Chitwan Safari City Landmarks
  { id: 'chitwan_city', label: 'Chitwan Sauraha', icon: '🦏', x: 12.0, z: 192.0, color: '#34d399' },
  { id: 'ctw_bank_lm', label: 'Chitwan Bank', icon: '🏦', x: 24.0, z: 205.5, color: '#10b981' },
  { id: 'ctw_weapon_shop_lm', label: 'Chitwan Armory', icon: '🔫', x: -14.0, z: 169.4, color: '#f97316' },
  { id: 'ctw_police_lm', label: 'Sauraha Police', icon: '🚓', x: -24.0, z: 184.4, color: '#2563eb' },
  { id: 'ctw_rapti_lm', label: 'Rapti Safari Jungle', icon: '🌴', x: 0.0, z: 242.0, color: '#22c55e' },
  { id: 'bharatpur_airport', label: 'Bharatpur Airport', icon: '🛫', x: 68.0, z: 204.0, color: '#38bdf8' },

  // Nagarkot Mountain Town Landmarks
  { id: 'nagarkot_town', label: 'Nagarkot View Tower', icon: '🏔️', x: 132.0, z: -196.0, color: '#c084fc' },
  { id: 'ngk_police_lm', label: 'Nagarkot Police', icon: '🚓', x: 91.0, z: -165.6, color: '#2563eb' },
  { id: 'nagarkot_helipad', label: 'Nagarkot Helipad', icon: '🚁', x: 172.0, z: -176.0, color: '#fb923c' },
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

function getPlateauMask(
  x: number,
  z: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  feather = 14.0
): number {
  const mx = smoothstep(minX - feather, minX, x) * (1 - smoothstep(maxX, maxX + feather, x));
  const mz = smoothstep(minZ - feather, minZ, z) * (1 - smoothstep(maxZ, maxZ + feather, z));
  return mx * mz;
}

/**
 * Continuous base elevation for outer hills, jungle terrain & regional Nepali city basins
 * (preserves central Kathmandu & 4-room Hero Home flat at y=0).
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
  if (westRamp > 0 && northRamp > 0) {
    h = lerp(h, 3.15, Math.min(westRamp, northRamp) * 0.45);
  }
  if (eastRamp > 0 && northRamp > 0) {
    h = lerp(h, 2.95, Math.min(eastRamp, northRamp) * 0.45);
  }

  // Gentle rolling mountain foothills in outer inter-city corridors
  const outerCorridor = Math.max(
    smoothstep(94.0, 140.0, -x),
    smoothstep(168.0, 210.0, x),
    smoothstep(74.0, 120.0, z),
    smoothstep(-62.0, -110.0, z)
  );
  if (outerCorridor > 0) {
    const hillWave = 2.4 + Math.sin(x * 0.032 + 0.6) * Math.cos(z * 0.036 - 0.3) * 1.5;
    h = lerp(h, Math.max(h, hillWave), outerCorridor * 0.72);
  }

  // Smooth ramp down toward Bagmati river banks & bridge approaches
  if (x >= -196.0 && x <= 218.0) {
    const rCenter = getRiverCenterZ(x);
    const distRiver = Math.abs(z - rCenter);
    const bankFade = smoothstep(getRiverHalfWidth(x) + 1.2, getRiverHalfWidth(x) + 8.5, distRiver);
    h *= bankFade;
  }

  // Smoothly flatten East Tribhuvan Airport Plateau (x: 91..164, z: -12..48)
  const airportFlatMask = getPlateauMask(x, z, 92.5, 160.0, -7.5, 46.0, 10.0);
  h = lerp(h, 0, airportFlatMask);

  // Flatten Pokhara Lakeside City Basin (y = 0)
  const pokharaMask = getPlateauMask(x, z, -354.0, -196.0, -50.0, 78.0, 16.0);
  h = lerp(h, 0, pokharaMask);

  // Flatten Bhaktapur Heritage City Basin (y = 0)
  const bhaktapurMask = getPlateauMask(x, z, 232.0, 366.0, -12.0, 124.0, 16.0);
  h = lerp(h, 0, bhaktapurMask);

  // Flatten Chitwan Safari City Basin (y = 0)
  const chitwanMask = getPlateauMask(x, z, -80.0, 106.0, 144.0, 240.0, 18.0);
  h = lerp(h, 0, chitwanMask);

  // Smoothly climb up to Nagarkot Mountain Town Plateau (y = 7.5m)
  const nagarkotRampZ = smoothstep(-58.0, -142.0, z) * (1 - smoothstep(-216.0, -242.0, z));
  const nagarkotBandX = smoothstep(42.0, 62.0, x) * (1 - smoothstep(202.0, 228.0, x));
  const nagarkotMask = nagarkotRampZ * nagarkotBandX;
  h = lerp(h, 7.5, nagarkotMask);

  // Keep central flat Kathmandu district at y = 0
  const outX = smoothstep(53.0, 61.5, Math.abs(x));
  const outFront = smoothstep(43.5, 50.5, z);
  const outBack = smoothstep(-13.4, -19.5, z);
  const cityEscape = Math.max(outX, outFront, outBack);
  return h * cityEscape;
}

function isInsideRegionalFlatCity(x: number, z: number): boolean {
  // Pokhara Lakeside urban/airstrip basin
  if (x >= -296.0 && x <= -196.0 && z >= -36.0 && z <= 74.0) return true;
  // Bhaktapur Heritage basin
  if (x >= 234.0 && x <= 362.0 && z >= -4.0 && z <= 116.0) return true;
  // Chitwan Safari basin
  if (x >= -72.0 && x <= 96.0 && z >= 150.0 && z <= 228.0) return true;
  return false;
}

/**
 * Exact drivable road surface height at any (x, z) coordinate across cities, highways, bridges, hills, and trails.
 */
export function getDrivableSurfaceHeight(x: number, z: number): number {
  if (isPointOnPhewaPier(x, z)) {
    return 0.24;
  }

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
  } else if (isInsideRegionalFlatCity(x, z)) {
    baseY = isPointOnAsphaltRoad(x, z) ? -0.02 : 0.0;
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
      const eastAirportBlend =
        smoothstep(89.0, 93.0, x) * (1 - smoothstep(106.0, 114.0, x)) * (1 - smoothstep(46.0, 54.0, z));
      const rawRoad = lerp(-0.02, outerH, outCity);
      baseY = lerp(rawRoad, -0.02, eastAirportBlend);
    } else {
      baseY = outerH;
    }
  }

  // Smooth approach ramps leading onto every drivable vehicle bridge
  for (const b of AREA_BRIDGES) {
    if (b.style === 'footbridge') continue;
    const crossDist = Math.abs(b.axis === 'z' ? x - b.centerX : z - b.centerZ);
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
 * Returns true if (x, z) lies inside Bagmati River, Godawari Khola, Phewa Lake, or Rapti Stream
 * and is NOT supported by a bridge deck or Phewa ghat pier.
 */
export function isWaterHazard(x: number, z: number): boolean {
  if (isPointInsideBridge(x, z)) return false;
  if (isPointOnPhewaPier(x, z)) return false;

  // West Pokhara Phewa Lake (Barahi temple island in the middle is dry land!)
  if (isInsidePhewaLake(x, z)) return true;

  // North Bagmati River channel (between West Valley and East Valley, clear of Pokhara/Bhaktapur basins)
  if (x >= -196.0 && x <= 218.0) {
    const rCenter = getRiverCenterZ(x);
    const rHalf = getRiverHalfWidth(x);
    if (Math.abs(z - rCenter) < rHalf + 0.15) return true;
  }

  // South Godawari Forest Khola ravine channel
  if (z >= 46.5 && z <= 92.0) {
    const gCenter = getGodawariStreamCenterX(z);
    const gHalf = getGodawariStreamHalfWidth(z);
    if (Math.abs(x - gCenter) < gHalf + 0.25) return true;
  }

  // Far South Chitwan Rapti River channel (south of Sauraha Rapti Drive)
  if (x >= -108.0 && x <= 128.0 && z >= 230.0 && z <= 258.0) {
    const rpCenter = getRaptiRiverCenterZ(x);
    const rpHalf = getRaptiRiverHalfWidth(x);
    if (Math.abs(z - rpCenter) < rpHalf + 0.2) return true;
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
  for (const bank of AREA_BANKS) {
    const dx = x - bank.centerX;
    const dz = z - bank.centerZ;
    const cos = Math.cos(bank.rotY);
    const sin = Math.sin(bank.rotY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= 4.4 && Math.abs(lz) <= 3.1) {
      return lz < -0.2 ? `💰 ${bank.name} Vault` : `🏦 ${bank.nepaliName}`;
    }
  }
  for (const shop of AREA_WEAPON_SHOPS) {
    const dx = x - shop.centerX;
    const dz = z - shop.centerZ;
    const cos = Math.cos(shop.rotY);
    const sin = Math.sin(shop.rotY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= 4.0 && Math.abs(lz) <= 2.6) {
      return `🔫 ${shop.nepaliName} · Weapon Shop`;
    }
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

  // Regional Airstrips & Lakes
  if (isInsidePhewaIsland(x, z)) return 'Tal Barahi Temple Island';
  if (isInsidePhewaLake(x, z)) return 'Phewa Lake · फेवा ताल';
  if (x >= -240.0 && x <= -198.0 && z >= -2.0 && z <= 50.0) {
    return 'Pokhara Airstrip & Apron';
  }
  if (x >= 46.0 && x <= 96.0 && z >= 186.0 && z <= 216.0) {
    return 'Bharatpur Airstrip';
  }

  // Central Tribhuvan Airport
  if (x >= 134.5 && x <= 154.0 && z >= -12.0 && z <= 48.0) {
    return 'Airport Runway 02/20';
  }
  if (x >= 95.0 && x <= 134.5 && z >= -12.0 && z <= 48.0) {
    return 'Tribhuvan Airport Apron';
  }

  // City Regions
  if (x <= -190.0 && z >= -55.0 && z <= 85.0) return 'Pokhara Lakeside City';
  if (x >= 228.0 && z >= -18.0 && z <= 126.0) return 'Bhaktapur Heritage City';
  if (x >= -82.0 && x <= 108.0 && z >= 144.0) return 'Chitwan Safari City';
  if (x >= 48.0 && x <= 218.0 && z <= -132.0) return 'Nagarkot Hill Town';

  if (z < -62) return 'Himalayan Foothills';
  if (z < -23) return 'Dandakanda Hills';
  if (x < -90) return 'Prithvi Valley Corridor';
  if (x > 165) return 'Araniko Valley Corridor';
  if (x < -55) return 'Nagarjun Jungle';
  if (x > 55) return 'Gokarna Forest';
  if (z > 65) return 'Terai Highway Jungle';
  if (z > 45) return 'Phulchoki Forest';
  if (Math.abs(x) < 4.8 && z >= -1.6 && z < 0.85) return '🏠 Hero Home Porch';
  return 'Kathmandu City';
}
