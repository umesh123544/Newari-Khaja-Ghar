export const STREET_WORLD_BOUNDS = {
  minX: -53.5,
  maxX: 53.5,
  minZ: -10.2,
  maxZ: 44.5,
} as const;

export interface AreaRoadSegment {
  id: string;
  name: string;
  axis: 'x' | 'z';
  /** Fixed Z center when axis === 'x', or fixed X center when axis === 'z' */
  centerCoord: number;
  start: number;
  end: number;
  width: number;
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

export const AREA_ROADS: AreaRoadSegment[] = [
  // East-West Avenues
  {
    id: 'khaja_marg',
    name: 'Newari Khaja Marg',
    axis: 'x',
    centerCoord: -5.1,
    start: -56,
    end: 56,
    width: 7.2,
  },
  {
    id: 'patan_link',
    name: 'Patan Durbar Road',
    axis: 'x',
    centerCoord: 18.0,
    start: -54,
    end: 54,
    width: 6.8,
  },
  {
    id: 'ring_road',
    name: 'Lalitpur Ring Road',
    axis: 'x',
    centerCoord: 38.0,
    start: -54,
    end: 54,
    width: 6.8,
  },
  // North-South Cross Streets
  {
    id: 'swayambhu_marg',
    name: 'Swoyambhu Marg',
    axis: 'z',
    centerCoord: -46.0,
    start: -8.7,
    end: 41.4,
    width: 6.8,
  },
  {
    id: 'basantapur_cross',
    name: 'Basantapur Cross',
    axis: 'z',
    centerCoord: -22.0,
    start: -8.7,
    end: 41.4,
    width: 6.8,
  },
  {
    id: 'boudha_cross',
    name: 'Boudha Cross',
    axis: 'z',
    centerCoord: 22.0,
    start: -8.7,
    end: 41.4,
    width: 6.8,
  },
  {
    id: 'bhaktapur_marg',
    name: 'Bhaktapur Marg',
    axis: 'z',
    centerCoord: 46.0,
    start: -8.7,
    end: 41.4,
    width: 6.8,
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
    id: 'cb_tailor',
    name: 'Dhaka Tailors',
    nepaliName: 'ढाका टेलर्स',
    x: 11.4,
    z: 10.6,
    w: 6.4,
    d: 3.4,
    h: 4.3,
    brickHex: '#881337',
    signBg: '#1e3a8a',
    signFg: '#ffffff',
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
  { id: 'shop', label: 'Khaja Ghar', icon: '🏪', x: 0, z: 0.9, color: '#f59e0b' },
  { id: 'river', label: 'Bagmati Bridge', icon: '🌉', x: 0.1, z: -17.5, color: '#38bdf8' },
  { id: 'temple', label: 'Pagoda Mandir', icon: '🛕', x: -0.7, z: -26.0, color: '#f97316' },
  { id: 'patan_chowk', label: 'Patan Chowk', icon: '☸️', x: 0, z: 30.8, color: '#eab308' },
  { id: 'swayambhu_park', label: 'Chautari Park', icon: '🌳', x: -34.0, z: 30.6, color: '#22c55e' },
  { id: 'depot', label: 'Sajha Depot', icon: '🚌', x: 34.0, z: 30.2, color: '#34d399' },
];

export function isPointOnAsphaltRoad(x: number, z: number): boolean {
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
  for (const r of AREA_ROADS) {
    const hw = r.width / 2 + 2.2;
    if (r.axis === 'x') {
      if (x >= r.start && x <= r.end && Math.abs(z - r.centerCoord) <= hw) return r.name;
    } else {
      if (z >= r.start && z <= r.end && Math.abs(x - r.centerCoord) <= hw) return r.name;
    }
  }
  if (Math.abs(x) < 4.5 && z > -2 && z < 3.5) return 'Newari Khaja Ghar';
  return 'Kathmandu Tole';
}
