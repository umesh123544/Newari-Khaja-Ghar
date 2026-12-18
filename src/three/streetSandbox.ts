import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nepaliAudio, type FootstepSurface } from '../audio/nepaliAudio';
import type { CustomerArchetypeId } from '../game/data';
import type { CrowdDensityLevel, DrawDistanceLevel } from '../game/settings';
import {
  createCustomerMesh,
  createHeroCharacterMesh,
  createKhukuriMesh,
  createPistolMesh,
  createPoliceHelicopterMesh,
  createPoliceOfficerMesh,
  createPoliceStationMesh,
  createRealisticTree,
  createRectangularJhingatiRoof,
  createToolsMesh,
  createVehicleMesh,
  type CustomerRig,
  type HeroRig,
  type HeroWeaponId,
  type PickupWeaponId,
} from './models';
export type { HeroWeaponId, PickupWeaponId } from './models';
import type {
  LocalPlayerBroadcastState,
  MultiplayerVehicleKind,
  MultiplayerWeaponId,
  RemotePlayerSnapshot,
} from '../multiplayer/types';
import { getValleyTerrainHeight } from './distantLandscape';
import {
  HERO_HOME_BOUNDS,
  HERO_HOME_COLLIDERS,
  getHomeInteractiveZone,
  getHomeRoomAt,
  isPointInsideHeroHome,
  type HomeInteractKind,
  type HomeRoomId,
} from './heroHomeHouse';
import {
  AREA_BANKS,
  AREA_BRIDGES,
  AREA_BUILDINGS,
  AREA_ROADS,
  AREA_WEAPON_SHOPS,
  STREET_WORLD_BOUNDS,
  getBridgeSurfaceHeight,
  getDrivableSurfaceHeight,
  getGodawariStreamCenterX,
  getRaptiRiverCenterZ,
  getRiverCenterZ,
  getRiverHalfWidth,
  getStreetNameAt,
  isInsidePhewaIsland,
  isInsidePhewaLake,
  isPointInsideBridge,
  isPointOnAsphaltRoad,
  isPointOnPhewaPier,
  isWaterHazard,
} from './streetAreaConfig';
import {
  BANK_FLOOR_Y,
  BANK_HALF_D,
  BANK_HALF_W,
  bankLocalToWorld,
  createBankBuilding,
  createSharedBankAssets,
  getNearestBankLootZone,
  isPointInsideBank,
  resolveBankPersonCollision,
  worldToBankLocal,
  type BankInteractInfo,
  type ManagedBankInstance,
} from './bankBuilding';
import {
  WEAPON_SHOP_FLOOR_Y,
  WEAPON_SHOP_HALF_D,
  WEAPON_SHOP_HALF_W,
  createSharedWeaponShopAssets,
  createWeaponShopBuilding,
  getNearestWeaponShopInteract,
  isPointInsideWeaponShop,
  resolveWeaponShopPersonCollision,
  weaponShopLocalToWorld,
  worldToWeaponShopLocal,
  type ManagedWeaponShopInstance,
  type WeaponShopInteractInfo,
  type WeaponShopItemId,
} from './weaponShopBuilding';
export type { WeaponShopInteractInfo, WeaponShopItemId } from './weaponShopBuilding';
import {
  createSafeCanvasTexture,
  makeBrickWallTexture,
  makeDhakaTexture,
  makeNewariWindowTexture,
  makeRoadTexture,
  makeSignTexture,
  makeStonePavementTexture,
} from './textures';

export type VehicleKind =
  | 'scooter'
  | 'motorbike'
  | 'safa_tempo'
  | 'sajha_bus'
  | 'car'
  | 'police_car'
  | 'plane'
  | 'helicopter'
  | 'boat';

export interface StreetRadarData {
  heroX: number;
  heroZ: number;
  heroRotY: number;
  vehicles: { x: number; z: number; kind: VehicleKind; isPlayer: boolean }[];
  npcs: { x: number; z: number; angry: boolean; isPolice?: boolean }[];
  remotePlayers?: { id: string; name: string; color: string; x: number; z: number }[];
  policeChopper?: { x: number; z: number } | null;
}

export type VehicleDamageStage = 'healthy' | 'smoking' | 'burning' | 'wrecked';

export interface CheatCodeEntry {
  code: string;
  label: string;
  nepaliLabel: string;
  icon: string;
  category: 'combat' | 'wanted' | 'vehicles' | 'world';
}

export interface CheatCodeResult {
  applied: boolean;
  code: string;
  message: string;
  weatherChange?: 'sunny' | 'rainy' | 'cloudy';
}

export const GTA_CHEAT_CODES: CheatCodeEntry[] = [
  {
    code: 'ASPIRINE',
    label: 'Full Health & Vehicle Repair',
    nepaliLabel: 'पूरा ज्यान (100 HP) र गाडी मर्मत',
    icon: '❤️',
    category: 'combat',
  },
  {
    code: 'PRECIOUSPROTECTION',
    label: 'Full Body Armor (100)',
    nepaliLabel: 'पूरा बडी आर्मर (100 Armor)',
    icon: '🛡️',
    category: 'combat',
  },
  {
    code: 'THUGSTOOLS',
    label: 'Street Arsenal (+40 Ammo)',
    nepaliLabel: 'हतियार प्याक १ (Tools + Khukuri + Pistol)',
    icon: '🔧',
    category: 'combat',
  },
  {
    code: 'PROFESSIONALTOOLS',
    label: 'Pro Arsenal (+90 Ammo)',
    nepaliLabel: 'हतियार प्याक २ (+90 गोली)',
    icon: '🗡️',
    category: 'combat',
  },
  {
    code: 'NUTTERTOOLS',
    label: 'Heavy Arsenal (+180 Ammo)',
    nepaliLabel: 'हतियार प्याक ३ (+180 गोली)',
    icon: '🔫',
    category: 'combat',
  },
  {
    code: 'HESOYAM',
    label: 'HP + Armor + रु 25,000',
    nepaliLabel: 'HP + आर्मर + रु २५,००० नगद',
    icon: '💰',
    category: 'combat',
  },
  {
    code: 'LEAVEMEALONE',
    label: 'Clear Wanted Stars',
    nepaliLabel: 'पुलिस केस शून्य (0★)',
    icon: '⭐',
    category: 'wanted',
  },
  {
    code: 'YOUWONTTAKEMEALIVE',
    label: 'Raise Wanted Level (+2★)',
    nepaliLabel: 'पुलिस अलर्ट बढाउने (+2★)',
    icon: '🚨',
    category: 'wanted',
  },
  {
    code: 'PANZER',
    label: 'Spawn Police Cruiser',
    nepaliLabel: 'पुलिस गाडी तुरुन्तै मगाउने',
    icon: '🚓',
    category: 'vehicles',
  },
  {
    code: 'TRAVELINSTYLE',
    label: 'Spawn Fast Street Car',
    nepaliLabel: 'स्पोर्ट्स कार तुरुन्तै मगाउने',
    icon: '🏎️',
    category: 'vehicles',
  },
  {
    code: 'CHOPPER',
    label: 'Spawn Helicopter Nearby',
    nepaliLabel: 'हेलिकप्टर तुरुन्तै मगाउने',
    icon: '🚁',
    category: 'vehicles',
  },
  {
    code: 'BIGBANG',
    label: 'Explode Nearby Vehicles',
    nepaliLabel: 'नजिकका गाडीहरू विस्फोट गर्ने',
    icon: '💥',
    category: 'vehicles',
  },
  {
    code: 'FIGHTFIGHTFIGHT',
    label: 'Toggle Street Riot Mode',
    nepaliLabel: 'सडक झगडा मोड अन/अफ',
    icon: '🥊',
    category: 'world',
  },
  {
    code: 'ALOVELYDAY',
    label: 'Sunny Himalayan Sky',
    nepaliLabel: 'सफा घाम लाग्ने मौसम',
    icon: '☀️',
    category: 'world',
  },
  {
    code: 'CATSANDDOGS',
    label: 'Heavy Monsoon Rain',
    nepaliLabel: 'मुसलधारे पानी पर्ने मौसम',
    icon: '🌧️',
    category: 'world',
  },
  {
    code: 'APLEASANTDAY',
    label: 'Cloudy Breeze',
    nepaliLabel: 'शीतल बादल लाग्ने मौसम',
    icon: '☁️',
    category: 'world',
  },
];

export interface StreetHudSnapshot {
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  wantedStars: number;
  isDriving: boolean;
  drivingVehicle: VehicleKind | null;
  drivingVehicleHp: number;
  drivingVehicleMaxHp: number;
  drivingVehicleStage: VehicleDamageStage | null;
  nearbyVehicle: VehicleKind | null;
  insideRoom: HomeRoomId | null;
  homeInteractKind: HomeInteractKind | null;
  bankInteract: BankInteractInfo | null;
  weaponShopInteract: WeaponShopInteractInfo | null;
  comboHits: number;
  speedKmh: number;
  altitudeM: number;
  eventText: string | null;
  eventId: number;
  streetName: string;
  isGameOver: boolean;
  heroHurtAt: number;
  equippedWeapon: HeroWeaponId;
  unlockedWeapons: HeroWeaponId[];
  gunAmmo: number;
  bulletCamActive: boolean;
  headshotTargetReady: boolean;
  riotMode: boolean;
  radar: StreetRadarData;
}

export interface StreetTrafficRef {
  group: THREE.Group;
  x: number;
  z: number;
  speed: number;
}

export interface StreetPedestrianRef {
  rig: CustomerRig;
  x: number;
  z: number;
  speed: number;
  stridePhase: number;
}

interface AreaObstacleRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface VehicleBodyMatSnapshot {
  mat: THREE.MeshStandardMaterial;
  colorHex: number;
  emissiveHex: number;
  emissiveIntensity: number;
  roughness: number;
  metalness: number;
}

interface ManagedVehicle {
  id: string;
  kind: VehicleKind;
  group: THREE.Group;
  npcRiderGroup: THREE.Object3D | null;
  driverSeat: {
    x: number;
    y: number;
    z: number;
    pose: 'bike' | 'tempo' | 'bus' | 'car' | 'plane' | 'helicopter' | 'boat';
  };
  wheels: THREE.Object3D[];
  propellers: THREE.Object3D[];
  oars?: THREE.Object3D[];
  wakeGroup?: THREE.Object3D | null;
  oarPhase?: number;
  state: 'traffic' | 'parked' | 'player' | 'wrecked' | 'police_chase';
  trafficAxis: 'x' | 'z';
  trafficMin: number;
  trafficMax: number;
  baseSpeed: number;
  laneCoord: number;
  x: number;
  z: number;
  altitude: number;
  rotY: number;
  speed: number;
  steerAngle: number;
  roll: number;
  pitch: number;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  turnRate: number;
  halfLen: number;
  halfWid: number;
  centerOffset: number;
  terrainRoll: number;
  wasTraffic: boolean;
  homeX: number;
  homeZ: number;
  homeRotY: number;
  stunTimer: number;
  crashCooldown: number;
  hp: number;
  maxHp: number;
  damageStage: VehicleDamageStage;
  burnTimer: number;
  wreckTimer: number;
  lastDamagedAt: number;
  lastPlayerHitAt: number;
  smokeAccum: number;
  fireAccum: number;
  knockVx: number;
  knockVz: number;
  prevAltitude: number;
  prevSpeed: number;
  bodyMats: VehicleBodyMatSnapshot[];
  densityCulled?: boolean;
  isPolicePursuit?: boolean;
  policeRedMat?: THREE.MeshStandardMaterial;
  policeBlueMat?: THREE.MeshStandardMaterial;
  policeWhiteMat?: THREE.MeshStandardMaterial;
  dismountCooldown?: number;
  sirenActive?: boolean;
  poseDirty?: boolean;
}

interface ManagedNpc {
  id: string;
  rig: CustomerRig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  patrolAxis: 'x' | 'z';
  patrolMin: number;
  patrolMax: number;
  baseSpeed: number;
  patrolCoord: number;
  stridePhase: number;
  hp: number;
  maxHp: number;
  vx: number;
  vz: number;
  stunTimer: number;
  koTimer: number;
  angryTimer: number;
  neuCooldown: number;
  calmWalkTimer: number;
  isDead: boolean;
  attackCooldown: number;
  swingTimer: number;
  bumpCooldown: number;
  fallTimer: number;
  bumpCount: number;
  payoutAwarded: boolean;
  isEjectedTemp: boolean;
  isPolice?: boolean;
  heldWeapon?: PickupWeaponId;
  dropSpawned?: boolean;
  archetypeId?: CustomerArchetypeId;
  stationGuard?: boolean;
  bankId?: string;
  homeX?: number;
  homeZ?: number;
  homeRotY?: number;
  visible: boolean;
  densityCulled?: boolean;
  atPost?: boolean;
}

interface StreetSandboxCallbacks {
  onCashEarned: (amount: number, reason: string) => void;
  onHudUpdate: (snapshot: StreetHudSnapshot) => void;
  onRemotePlayerAttack?: (
    targetId: string,
    weapon: MultiplayerWeaponId,
    damage: number,
    headshot: boolean
  ) => void;
}

const PERSON_RADIUS = 0.34;
const MIN_PERSON_SEP = PERSON_RADIUS * 2;

const NEU_KHOJNE_LINES: readonly { np: string; ro: string }[] = [
  { np: 'ओइ! आँखा छैन? ठोक्छस् मलाई?!', ro: 'Oi! Aankha chhaina? Thokchhas malai?!' },
  { np: 'के निहुँ खोजेको भाई?! आइज भिड्न!', ro: 'Ke nihu khojeko bhai?! Aija bhidna!' },
  { np: 'हेरेर हिँड्न जान्दैनस्?! ल ल भिड्!', ro: 'Herera hidna jandainas?! La la bhid!' },
];

const STREET_GREETING_LINES: readonly { np: string; ro: string }[] = [
  { np: 'नमस्ते भाई! आज कता हिँड्नुभएको?', ro: 'Namaste bhai! Aaja kata hidnubhayeko?' },
  { np: 'आज काठमाडौँको मौसम कति रमाइलो छ है!', ro: 'Aaja Kathmanduko mausam kati ramailo chha hai!' },
  { np: 'तातो चिया र सेलरोटी खान आउनुस् न!', ro: 'Tato chiya ra selroti khana aaunus na!' },
  { np: 'सडकमा गाडी अलि बिस्तारै चलाउनुहोला है!', ro: 'Sadakma gadi ali bistarai chalaunuhola hai!' },
  { np: 'बिहानैदेखि बजारमा चहलपहल बढेको छ!', ro: 'Bihanaidekhi bazarama chahalpahal badheko chha!' },
];

const NPC_SPEAKER_LABEL: Record<CustomerArchetypeId, string> = {
  pasal_dai: 'Pasal Dai',
  college_didi: 'College Didi',
  bhaktapur_baje: 'Bhaktapur Baje',
  sarangi_artist: 'Sarangi Dai',
  office_kanchha: 'Office Kanchha',
  mountain_trekker: 'Mountain Trekker',
  doctor_didi: 'Doctor Didi',
  festive_aama: 'Festive Aama',
  local_sahuji: 'Local Sahuji',
  food_critic: 'Food Critic',
};

// Pre-allocated scratch vectors & quaternions (zero per-frame allocations)
const _camGoal = new THREE.Vector3();
const _camTargetGoal = new THREE.Vector3();
const _bulletPos = new THREE.Vector3();
const _bulletEnd = new THREE.Vector3();
const _bulletDir = new THREE.Vector3();
const _bulletSide = new THREE.Vector3();
const _bulletCamGoal = new THREE.Vector3();
const _bulletTargetGoal = new THREE.Vector3();
const _headWorldPos = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _seatLocalVec = new THREE.Vector3();
const _seatRotQ = new THREE.Quaternion();
const _seatYawQ = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(0, 1, 0),
  Math.PI / 2
);

function clampAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function getVehicleStats(kind: VehicleKind) {
  switch (kind) {
    case 'scooter':
      return {
        maxSpeed: 9.8,
        reverseSpeed: 3.4,
        accel: 11.2,
        turnRate: 2.65,
        halfLen: 0.94,
        halfWid: 0.44,
        centerOffset: 0,
      };
    case 'motorbike':
      return {
        maxSpeed: 13.0,
        reverseSpeed: 3.6,
        accel: 14.5,
        turnRate: 2.8,
        halfLen: 1.08,
        halfWid: 0.47,
        centerOffset: 0,
      };
    case 'safa_tempo':
      return {
        maxSpeed: 9.2,
        reverseSpeed: 3.8,
        accel: 8.8,
        turnRate: 2.15,
        halfLen: 1.42,
        halfWid: 0.72,
        centerOffset: 0,
      };
    case 'sajha_bus':
      return {
        maxSpeed: 8.4,
        reverseSpeed: 3.2,
        accel: 6.2,
        turnRate: 1.45,
        halfLen: 2.98,
        halfWid: 1.0,
        centerOffset: 0,
      };
    case 'car':
      return {
        maxSpeed: 14.4,
        reverseSpeed: 4.5,
        accel: 12.2,
        turnRate: 2.35,
        halfLen: 1.76,
        halfWid: 0.82,
        centerOffset: 0,
      };
    case 'police_car':
      return {
        maxSpeed: 16.0,
        reverseSpeed: 4.8,
        accel: 13.8,
        turnRate: 2.55,
        halfLen: 1.82,
        halfWid: 0.85,
        centerOffset: 0,
      };
    case 'plane':
      return {
        maxSpeed: 34.0,
        reverseSpeed: 3.8,
        accel: 14.5,
        turnRate: 1.65,
        halfLen: 2.25,
        halfWid: 1.48,
        centerOffset: 0.08,
      };
    case 'helicopter':
      return {
        maxSpeed: 27.0,
        reverseSpeed: 4.8,
        accel: 14.0,
        turnRate: 2.35,
        halfLen: 2.15,
        halfWid: 0.86,
        centerOffset: -0.45,
      };
    case 'boat':
      return {
        maxSpeed: 9.8,
        reverseSpeed: 3.4,
        accel: 7.5,
        turnRate: 2.15,
        halfLen: 2.40,
        halfWid: 0.69,
        centerOffset: 0,
      };
  }
}

function getVehicleMaxHp(kind: VehicleKind): number {
  switch (kind) {
    case 'scooter':
      return 70;
    case 'motorbike':
      return 85;
    case 'safa_tempo':
      return 115;
    case 'boat':
      return 135;
    case 'car':
      return 140;
    case 'police_car':
      return 175;
    case 'helicopter':
      return 155;
    case 'plane':
      return 180;
    case 'sajha_bus':
      return 215;
  }
}

function collectVehicleBodyMats(
  root: THREE.Object3D,
  npcRiderGroup: THREE.Object3D | null
): VehicleBodyMatSnapshot[] {
  const seen = new Set<THREE.Material>();
  const out: VehicleBodyMatSnapshot[] = [];
  root.traverse((ch) => {
    if (npcRiderGroup && (ch === npcRiderGroup || isDescendantOf(ch, npcRiderGroup))) {
      return;
    }
    if (!(ch instanceof THREE.Mesh)) return;
    const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
    for (const m of mats) {
      if (
        !(m instanceof THREE.MeshStandardMaterial) ||
        m.transparent ||
        seen.has(m)
      ) {
        continue;
      }
      seen.add(m);
      out.push({
        mat: m,
        colorHex: m.color.getHex(),
        emissiveHex: m.emissive.getHex(),
        emissiveIntensity: m.emissiveIntensity,
        roughness: m.roughness,
        metalness: m.metalness,
      });
    }
  });
  return out;
}

function isDescendantOf(node: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node.parent;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Exact unified ground surface height across central city, arched bridges, hill/jungle roads,
 * AND raised off-road Dandakanda / Nagarjun / Gokarna / Phulchoki hills so vehicles & NPCs never sink.
 */
function getSurfaceHeight(x: number, z: number): number {
  if (x >= 111.0 && x <= 156.0 && z >= -9.0 && z <= 45.5) {
    return 0;
  }
  const roadY = getDrivableSurfaceHeight(x, z);
  if (isPointInsideBridge(x, z)) {
    return roadY;
  }
  const terrainY = getValleyTerrainHeight(x, z);
  if (roadY > -0.019 && isPointOnAsphaltRoad(x, z)) {
    const hillMask = THREE.MathUtils.clamp((roadY + 0.02) / 0.08, 0, 1);
    return Math.max(roadY + 0.022 * hillMask, terrainY);
  }
  return Math.max(roadY, terrainY);
}

function sampleVehicleTerrainPose(
  x: number,
  z: number,
  rotY: number,
  halfLen: number,
  halfWid: number
): { groundY: number; pitch: number; roll: number } {
  const fx = Math.cos(rotY);
  const fz = -Math.sin(rotY);
  const rx = Math.sin(rotY);
  const rz = Math.cos(rotY);
  const spanL = Math.min(1.05, Math.max(0.45, halfLen * 0.72));
  const spanW = Math.min(0.68, Math.max(0.24, halfWid * 0.82));

  const yCenter = getSurfaceHeight(x, z);
  const yFL = getSurfaceHeight(x + fx * spanL - rx * spanW, z + fz * spanL - rz * spanW);
  const yFR = getSurfaceHeight(x + fx * spanL + rx * spanW, z + fz * spanL + rz * spanW);
  const yRL = getSurfaceHeight(x - fx * spanL - rx * spanW, z - fz * spanL - rz * spanW);
  const yRR = getSurfaceHeight(x - fx * spanL + rx * spanW, z - fz * spanL + rz * spanW);

  const yAvg = (yFL + yFR + yRL + yRR) * 0.25;
  const groundY = Math.max(yCenter, yAvg + 0.01);
  const pitch = THREE.MathUtils.clamp(
    Math.atan2((yFL + yFR) * 0.5 - (yRL + yRR) * 0.5, spanL * 2),
    -0.46,
    0.46
  );
  const roll = THREE.MathUtils.clamp(
    Math.atan2((yFL + yRL) * 0.5 - (yFR + yRR) * 0.5, spanW * 2),
    -0.38,
    0.38
  );
  return { groundY, pitch, roll };
}

function getVehicleMass(kind: VehicleKind): number {
  switch (kind) {
    case 'scooter':
      return 1.0;
    case 'motorbike':
      return 1.15;
    case 'safa_tempo':
      return 2.4;
    case 'car':
      return 3.1;
    case 'police_car':
      return 3.5;
    case 'sajha_bus':
      return 4.8;
    case 'plane':
      return 5.5;
    case 'helicopter':
      return 5.0;
    case 'boat':
      return 2.2;
  }
}

let cachedBloodPuddleTex: THREE.Texture | null = null;
function getBloodPuddleTexture(): THREE.Texture {
  if (cachedBloodPuddleTex) return cachedBloodPuddleTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Deep arterial center + organic radial splash lobes
  const cx = 64;
  const cy = 64;
  const baseGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
  baseGrad.addColorStop(0, 'rgba(62, 4, 6, 0.96)');
  baseGrad.addColorStop(0.55, 'rgba(122, 10, 14, 0.92)');
  baseGrad.addColorStop(0.84, 'rgba(155, 16, 20, 0.72)');
  baseGrad.addColorStop(1, 'rgba(155, 16, 20, 0)');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 50, 0, Math.PI * 2);
  ctx.fill();

  const lobes: [number, number, number, number][] = [
    [34, 48, 16, 11],
    [92, 52, 18, 12],
    [48, 94, 15, 13],
    [82, 90, 14, 10],
    [60, 28, 12, 15],
    [25, 76, 8, 6],
    [104, 72, 7, 6],
    [76, 24, 6, 5],
  ];
  for (const [lx, ly, rx, ry] of lobes) {
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, Math.max(rx, ry));
    lg.addColorStop(0, 'rgba(92, 6, 10, 0.92)');
    lg.addColorStop(0.75, 'rgba(138, 14, 18, 0.75)');
    lg.addColorStop(1, 'rgba(138, 14, 18, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(lx, ly, rx, ry, lx * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine satellite droplets
  const drops: [number, number, number][] = [
    [18, 36, 3.2],
    [106, 38, 2.8],
    [110, 92, 3.4],
    [22, 102, 2.6],
    [52, 114, 3.0],
    [88, 110, 2.5],
    [38, 16, 2.4],
  ];
  ctx.fillStyle = 'rgba(110, 8, 12, 0.88)';
  for (const [dx, dy, dr] of drops) {
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBloodPuddleTex = tex;
  return tex;
}

export class StreetSandbox {
  private scene: THREE.Scene;
  private maxAniso: number;
  private isSoftwareGl: boolean;
  private callbacks: StreetSandboxCallbacks;

  public heroRig: HeroRig;
  private vehicles: ManagedVehicle[] = [];
  private npcs: ManagedNpc[] = [];
  private bonusObjects: THREE.Object3D[] = [];
  private buildingObstacles: AreaObstacleRect[] = [];
  private airportRadar: THREE.Object3D | null = null;
  private airportBeacon: THREE.Mesh | null = null;
  private airportWindsock: THREE.Object3D | null = null;
  private skyBirds: {
    group: THREE.Group;
    leftWing: THREE.Object3D;
    rightWing: THREE.Object3D;
    leftOuterWing: THREE.Object3D;
    rightOuterWing: THREE.Object3D;
    cx: number;
    cz: number;
    baseY: number;
    rx: number;
    rz: number;
    angularSpeed: number;
    phase: number;
    flapSpeed: number;
    flapPhase: number;
  }[] = [];

  // Impact particles pool
  private impactGroup: THREE.Group;
  private impactPuffs: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
  private impactTimer = 0;

  // Detailed realistic blood droplet spray & expanding glossy blood pools
  private bloodDrops: {
    mesh: THREE.Mesh;
    active: boolean;
    landed: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    groundY: number;
  }[] = [];
  private bloodDropCursor = 0;
  private bloodPools: {
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    active: boolean;
    age: number;
    ttl: number;
    startScale: number;
    targetScale: number;
  }[] = [];
  private bloodPoolCursor = 0;

  // Pre-allocated fire, smoke, spark plumes & explosion shockwave pools (Zero-GC)
  private plumeParticles: {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    active: boolean;
    kind: 'smoke' | 'flame' | 'spark';
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    maxAge: number;
    startScale: number;
    endScale: number;
    baseOpacity: number;
  }[] = [];
  private plumeCursor = 0;

  private explosionBursts: {
    active: boolean;
    age: number;
    duration: number;
    maxRadius: number;
    x: number;
    y: number;
    z: number;
    fireball: THREE.Mesh;
    fireballMat: THREE.MeshBasicMaterial;
    core: THREE.Mesh;
    coreMat: THREE.MeshBasicMaterial;
    ring: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
  }[] = [];
  private explosionLight: THREE.PointLight | null = null;
  private explosionCursor = 0;

  private simTime = 0;
  private camShakeTimer = 0;
  private camShakeIntensity = 0;

  // Player & Sandbox State (Hero spawns inside the 4-room Kathmandu City home)
  private heroX = -1.9;
  private heroY: number = HERO_HOME_BOUNDS.floorY;
  private heroZ = 2.3;
  private heroRotY = Math.PI * 0.92;
  private heroStride = 0;
  private lastFootstepStep = 0;
  private heroVx = 0;
  private heroVz = 0;

  private hp = 100;
  private readonly maxHp = 100;
  private armor = 0;
  private readonly maxArmor = 100;
  private lastPoliceBulletHitAt = -99;
  private riotMode = false;
  private cheatSpawnSeq = 0;
  private isGameOver = false;
  private heroHurtAt = 0;
  private wantedStars = 0;
  private policeKillAlerted = false;
  private wantedDecayTimer = 0;
  private comboHits = 0;
  private comboResetTimer = 0;

  private punchTimer = 0;
  private punchCooldown = 0;
  private punchStep = 0;
  private punchHitApplied = false;
  private heroHurtFlash = 0;
  private respawnLockTimer = 0;
  private unlockedWeapons = new Set<HeroWeaponId>(['fists']);
  private equippedWeapon: HeroWeaponId = 'fists';
  private gunAmmo = 0;
  private muzzleFlashTimer = 0;
  private weaponDrops: {
    active: boolean;
    kind: PickupWeaponId;
    x: number;
    y: number;
    z: number;
    age: number;
    group: THREE.Group;
    weaponRoot: THREE.Group;
    weaponModels: Record<PickupWeaponId, THREE.Group>;
    ringMesh: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    auraMat: THREE.MeshBasicMaterial;
  }[] = [];
  private weaponDropCursor = 0;
  private bulletTracers: {
    active: boolean;
    age: number;
    maxAge: number;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }[] = [];
  private bulletTracerCursor = 0;

  // Real 3D Cinematic Slow-Motion Bullet Cam (Headshots only)
  private cinematicBulletGroup: THREE.Group | null = null;
  private cinematicBulletSpinGroup: THREE.Group | null = null;
  private cinematicBulletLight: THREE.PointLight | null = null;
  private bulletWakePool: {
    active: boolean;
    age: number;
    maxAge: number;
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }[] = [];
  private bulletWakeCursor = 0;
  private aimReticleGroup: THREE.Group | null = null;
  private aimReticleRingMat: THREE.MeshBasicMaterial | null = null;
  private headshotTargetReady = false;
  private bulletCam: {
    phase: 'flight' | 'impact' | 'recover';
    elapsed: number;
    flightDuration: number;
    impactDuration: number;
    recoverDuration: number;
    startX: number;
    startY: number;
    startZ: number;
    endX: number;
    endY: number;
    endZ: number;
    ux: number;
    uz: number;
    sideSign: number;
    targetNpc: ManagedNpc;
    impactApplied: boolean;
    wakeSpawnAccum: number;
    baseFov: number;
  } | null = null;
  private currentCameraFov = 55;

  private drivingVehicle: ManagedVehicle | null = null;
  private nearbyVehicle: ManagedVehicle | null = null;

  // Real-time Online Multiplayer Remote Players
  private remotePlayers = new Map<
    string,
    {
      id: string;
      name: string;
      avatarColor: string;
      group: THREE.Group;
      rig: HeroRig;
      haloMat: THREE.MeshBasicMaterial;
      labelSprite: THREE.Sprite;
      labelCanvas: HTMLCanvasElement;
      labelCtx: CanvasRenderingContext2D | null;
      labelTex: THREE.CanvasTexture;
      lastLabelKey: string;
      vehicleGroup: THREE.Group | null;
      vehicleKind: MultiplayerVehicleKind | null;
      x: number;
      y: number;
      z: number;
      rotY: number;
      targetX: number;
      targetY: number;
      targetZ: number;
      targetRotY: number;
      speed: number;
      isDriving: boolean;
      weapon: MultiplayerWeaponId;
      hp: number;
      armor: number;
      wantedStars: number;
      isDead: boolean;
      punching: boolean;
      stridePhase: number;
      punchAnimTimer: number;
    }
  >();

  // Street Input
  private inputX = 0;
  private inputY = 0;
  private sprinting = false;
  private cameraYaw = Math.PI * 0.92;
  private cameraPitch = 0.44;
  private cameraDist = 4.6;

  // Throttled UI broadcast
  private hudEmitAccum = 0;
  private lastHudKey = '';
  private lastHudDiscreteKey = '';
  private lastRadarHudAt = 0;
  private eventSeq = 0;
  private eventText: string | null = null;
  private eventClearTimer = 0;
  private readonly focusCoordsTmp = { x: -1.9, y: 0.02, z: 2.3 };
  private readonly heroCoordsTmp = { x: -1.9, z: 2.3 };
  private lastConfrontSpeakAt = 0;
  private lastAmbientSpeakAt = 0;
  private lastPoliceSpeakAt = 0;
  private steeringSensitivity = 1.0;
  private activeDensity: CrowdDensityLevel = 'high';
  private drawDistanceLevel: DrawDistanceLevel = 'medium';
  private cullUpdateAccum = 0;
  private lastCullX = -9999;
  private lastCullZ = -9999;
  private lastHudCheckAt = 0;
  private readonly cullScoreVehicles: { idx: number; distSq: number }[] = [];
  private readonly cullScoreNpcs: { idx: number; distSq: number }[] = [];
  private readonly activeVehiclesScratch: ManagedVehicle[] = [];
  private lastPlayerVehicle: ManagedVehicle | null = null;
  private regionChunks: {
    group: THREE.Group;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }[] = [];
  private policeOfficeBeacons: {
    red: THREE.MeshStandardMaterial;
    blue: THREE.MeshStandardMaterial;
  }[] = [];
  private bankInstances: ManagedBankInstance[] = [];
  private weaponShopInstances: ManagedWeaponShopInstance[] = [];
  private policeChopper: {
    group: THREE.Group;
    propellers: THREE.Object3D[];
    redMat: THREE.MeshStandardMaterial | null;
    blueMat: THREE.MeshStandardMaterial | null;
    beamMesh: THREE.Mesh;
    beamMat: THREE.MeshBasicMaterial;
    spotDisc: THREE.Mesh;
    spotMat: THREE.MeshBasicMaterial;
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    rotY: number;
    orbitAngle: number;
    fireCooldown: number;
    lastSpawnAt: number;
  } | null = null;

  constructor(
    scene: THREE.Scene,
    trafficRefs: StreetTrafficRef[],
    pedestrianRefs: StreetPedestrianRef[],
    maxAniso: number,
    isSoftwareGl: boolean,
    callbacks: StreetSandboxCallbacks
  ) {
    this.scene = scene;
    this.maxAniso = maxAniso;
    this.isSoftwareGl = isSoftwareGl;
    this.callbacks = callbacks;

    // 1. Create Realistic Main Protagonist Hero (always active in Kathmandu City!)
    this.heroRig = createHeroCharacterMesh(maxAniso);
    this.heroRig.group.position.set(this.heroX, this.heroY, this.heroZ);
    this.heroRig.group.rotation.y = this.heroRotY;
    this.heroRig.group.visible = true;
    this.enableShadows(this.heroRig.group);
    this.scene.add(this.heroRig.group);

    // 2. Wrap existing live street vehicles along expanded Khaja Marg (-54..+54)
    trafficRefs.forEach((v, idx) => {
      const kind = (v.group.userData.vehicleKind as VehicleKind) || 'motorbike';
      const stats = getVehicleStats(kind);
      const seat = (v.group.userData.driverSeat as ManagedVehicle['driverSeat']) ?? {
        x: -0.18,
        y: 0.65,
        z: 0,
        pose: 'bike',
      };
      const npcRider = (v.group.userData.npcRiderGroup as THREE.Object3D) ?? null;
      const vMaxHp = getVehicleMaxHp(kind);
      v.group.rotation.order = 'YXZ';
      this.vehicles.push({
        id: `traffic_${idx}_${kind}`,
        kind,
        group: v.group,
        npcRiderGroup: npcRider,
        driverSeat: seat,
        wheels: (v.group.userData.wheels as THREE.Object3D[]) ?? [],
        propellers: (v.group.userData.propellers as THREE.Object3D[]) ?? [],
        state: 'traffic',
        trafficAxis: 'x',
        trafficMin: -54,
        trafficMax: 54,
        baseSpeed: v.speed,
        laneCoord: v.z,
        x: v.x,
        z: v.z,
        altitude: 0,
        rotY: v.speed >= 0 ? 0 : Math.PI,
        speed: v.speed,
        steerAngle: 0,
        roll: 0,
        pitch: 0,
        terrainRoll: 0,
        wasTraffic: true,
        homeX: v.x,
        homeZ: v.z,
        homeRotY: v.speed >= 0 ? 0 : Math.PI,
        stunTimer: 0,
        crashCooldown: 0,
        hp: vMaxHp,
        maxHp: vMaxHp,
        damageStage: 'healthy',
        burnTimer: 0,
        wreckTimer: 0,
        lastDamagedAt: -99,
        lastPlayerHitAt: -99,
        smokeAccum: 0,
        fireAccum: 0,
        knockVx: 0,
        knockVz: 0,
        prevAltitude: 0,
        prevSpeed: v.speed,
        bodyMats: collectVehicleBodyMats(v.group, npcRider),
        ...stats,
      });
    });

    // 3. Add parked Vice-City Getaway Motorbike & Red Sedan Car near Khaja Ghar curb!
    this.spawnStaticVehicle('parked_hero_bike', 'motorbike', -4.75, -1.96, 0.22);
    this.spawnStaticVehicle('parked_khaja_car', 'car', 7.45, -2.22, 0.04);

    // 4. Wrap existing far-sidewalk pedestrians (expanded patrol -44..+44)
    pedestrianRefs.forEach((p, idx) => {
      this.npcs.push({
        id: `ped_${idx}`,
        rig: p.rig,
        x: p.x,
        y: 0.11,
        z: p.z,
        rotY: p.speed >= 0 ? Math.PI / 2 : -Math.PI / 2,
        patrolAxis: 'x',
        patrolMin: -42,
        patrolMax: 42,
        baseSpeed: p.speed,
        patrolCoord: p.z,
        stridePhase: p.stridePhase,
        hp: 60,
        maxHp: 60,
        vx: 0,
        vz: 0,
        stunTimer: 0,
        koTimer: 0,
        angryTimer: 0,
        neuCooldown: 0,
        calmWalkTimer: 0,
        isDead: false,
        attackCooldown: 0,
        swingTimer: 0,
        bumpCooldown: 0,
        fallTimer: 0,
        bumpCount: 0,
        payoutAwarded: false,
        isEjectedTemp: false,
        visible: true,
      });
    });

    // 5. Add near-sidewalk roamers + 2 ejected-driver actors
    const nearSpecs: { archetype: CustomerArchetypeId; x: number; z: number; speed: number }[] = [
      { archetype: 'office_kanchha', x: -6.4, z: -0.78, speed: 0.95 },
      { archetype: 'mountain_trekker', x: 6.2, z: -0.82, speed: -0.9 },
      { archetype: 'sarangi_artist', x: -12.5, z: -0.72, speed: 1.02 },
    ];
    nearSpecs.forEach((spec, idx) => {
      this.spawnPatrolNpc(
        `near_ped_${idx}`,
        spec.archetype,
        spec.x,
        spec.z,
        'x',
        -18.2,
        18.2,
        spec.speed,
        idx * 1.7
      );
    });

    const driverArchetypes: CustomerArchetypeId[] = ['office_kanchha', 'local_sahuji'];
    driverArchetypes.forEach((arch, idx) => {
      const rig = createCustomerMesh(arch, maxAniso);
      rig.group.visible = false;
      this.enableShadows(rig.group);
      this.scene.add(rig.group);
      this.bonusObjects.push(rig.group);
      this.npcs.push({
        id: `ejected_driver_${idx}`,
        rig,
        x: -20,
        y: 0,
        z: -5,
        rotY: 0,
        patrolAxis: 'x',
        patrolMin: -48,
        patrolMax: 48,
        baseSpeed: 0.95,
        patrolCoord: -0.8,
        stridePhase: 0,
        hp: 70,
        maxHp: 70,
        vx: 0,
        vz: 0,
        stunTimer: 0,
        koTimer: 0,
        angryTimer: 0,
        neuCooldown: 0,
        calmWalkTimer: 0,
        isDead: false,
        attackCooldown: 0,
        swingTimer: 0,
        bumpCooldown: 0,
        fallTimer: 0,
        bumpCount: 0,
        payoutAwarded: false,
        isEjectedTemp: true,
        visible: false,
      });
    });

    // 6. Build Full Kathmandu Area Road Grid, Blocks, Named Buildings, Landmarks, District Traffic & Pedestrians
    this.buildExpandedAreaEnvironment();

    // 7. Pre-allocated Punch / Collision Impact Starburst FX
    this.impactGroup = new THREE.Group();
    this.impactGroup.visible = false;
    this.scene.add(this.impactGroup);
    this.bonusObjects.push(this.impactGroup);
    const puffGeo = new THREE.SphereGeometry(0.065, 8, 6);
    const puffMatGold = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const puffMatRed = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(puffGeo, i % 2 === 0 ? puffMatGold : puffMatRed);
      this.impactGroup.add(m);
      const ang = (i * Math.PI * 2) / 6;
      this.impactPuffs.push({
        mesh: m,
        vx: Math.cos(ang) * 2.2,
        vy: 0.9 + (i % 2) * 0.7,
        vz: Math.sin(ang) * 2.2,
      });
    }

    // 8. Pre-allocated Realistic Crimson Blood Spray Droplets & Expanding Glossy Ground Blood Pools
    const dropGeo = new THREE.SphereGeometry(0.032, 6, 5);
    const dropMatFresh = new THREE.MeshStandardMaterial({
      color: 0x991118,
      roughness: 0.14,
      metalness: 0.06,
    });
    const dropMatDark = new THREE.MeshStandardMaterial({
      color: 0x5c060a,
      roughness: 0.16,
      metalness: 0.06,
    });
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(dropGeo, i % 2 === 0 ? dropMatFresh : dropMatDark);
      m.visible = false;
      m.userData.noShadow = true;
      this.scene.add(m);
      this.bonusObjects.push(m);
      this.bloodDrops.push({
        mesh: m,
        active: false,
        landed: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1.1,
        groundY: 0,
      });
    }

    const poolGeo = new THREE.PlaneGeometry(1.12, 1.12);
    poolGeo.rotateX(-Math.PI / 2);
    const bloodTex = getBloodPuddleTexture();
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshStandardMaterial({
        map: bloodTex,
        transparent: true,
        opacity: 0.92,
        roughness: 0.1,
        metalness: 0.06,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const m = new THREE.Mesh(poolGeo, mat);
      m.visible = false;
      m.userData.noShadow = true;
      this.scene.add(m);
      this.bonusObjects.push(m);
      this.bloodPools.push({
        mesh: m,
        mat,
        active: false,
        age: 0,
        ttl: 14.5,
        startScale: 0.24,
        targetScale: 1.0,
      });
    }

    this.initVehicleFireAndBlastPools();
    this.initWeaponDropAndTracerPools();
    this.buildSkyBirdFlocks();
    this.initPolicePool();
    this.syncHeroWeaponVisibility();

    this.emitHud(true);
  }

  private initWeaponDropAndTracerPools() {
    const dropCount = 14;
    const ringGeo = new THREE.RingGeometry(0.36, 0.48, 22);
    ringGeo.rotateX(-Math.PI / 2);
    ringGeo.userData.shared = true;
    const auraGeo = new THREE.CircleGeometry(0.35, 18);
    auraGeo.rotateX(-Math.PI / 2);
    auraGeo.userData.shared = true;

    for (let i = 0; i < dropCount; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.04;
      ringMesh.userData.noShadow = true;
      group.add(ringMesh);

      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28,
      });
      const auraMesh = new THREE.Mesh(auraGeo, auraMat);
      auraMesh.position.y = 0.032;
      auraMesh.userData.noShadow = true;
      group.add(auraMesh);

      const weaponRoot = new THREE.Group();
      weaponRoot.position.y = 0.46;
      group.add(weaponRoot);

      const toolsModel = createToolsMesh();
      toolsModel.scale.setScalar(1.38);
      toolsModel.rotation.set(-0.22, Math.PI * 0.2, 0.28);
      toolsModel.visible = false;
      weaponRoot.add(toolsModel);

      const khukuriModel = createKhukuriMesh();
      khukuriModel.scale.setScalar(1.42);
      khukuriModel.rotation.set(-0.22, Math.PI * 0.2, 0.28);
      khukuriModel.visible = false;
      weaponRoot.add(khukuriModel);

      const gunModel = createPistolMesh();
      gunModel.scale.setScalar(1.85);
      gunModel.rotation.set(-0.22, Math.PI * 0.2, 0.28);
      gunModel.visible = false;
      weaponRoot.add(gunModel);

      weaponRoot.traverse((ch) => {
        if (ch instanceof THREE.Mesh) ch.userData.noShadow = true;
      });

      this.scene.add(group);
      this.bonusObjects.push(group);
      this.weaponDrops.push({
        active: false,
        kind: 'tools',
        x: 0,
        y: 0,
        z: 0,
        age: 0,
        group,
        weaponRoot,
        weaponModels: {
          tools: toolsModel,
          khukuri: khukuriModel,
          gun: gunModel,
        },
        ringMesh,
        ringMat,
        auraMat,
      });
    }

    const tracerGeo = new THREE.BoxGeometry(0.034, 0.034, 1);
    tracerGeo.userData.shared = true;
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(tracerGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.userData.noShadow = true;
      this.scene.add(mesh);
      this.bonusObjects.push(mesh);
      this.bulletTracers.push({
        active: false,
        age: 0,
        maxAge: 0.095,
        mesh,
        mat,
      });
    }

    // Real 3D Composite 9mm Copper-Jacketed Bullet for Slow-Motion Headshot Cinema
    const bulletGroup = new THREE.Group();
    bulletGroup.visible = false;
    const bulletSpinGroup = new THREE.Group();
    bulletGroup.add(bulletSpinGroup);

    const ogiveProfile = [
      new THREE.Vector2(0.0, 0.046),
      new THREE.Vector2(0.0085, 0.036),
      new THREE.Vector2(0.0155, 0.02),
      new THREE.Vector2(0.018, 0.0),
      new THREE.Vector2(0.0, 0.0),
    ];
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.92,
      roughness: 0.16,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.25,
    });
    const nose = new THREE.Mesh(new THREE.LatheGeometry(ogiveProfile, 16), copperMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 0.014;
    bulletSpinGroup.add(nose);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.94,
      roughness: 0.14,
      emissive: 0x92400e,
      emissiveIntensity: 0.22,
    });
    const jacketBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.034, 16),
      brassMat
    );
    jacketBody.rotation.x = Math.PI / 2;
    jacketBody.position.z = -0.003;
    bulletSpinGroup.add(jacketBody);

    const cannelureMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      metalness: 0.85,
      roughness: 0.35,
    });
    const cannelure = new THREE.Mesh(
      new THREE.TorusGeometry(0.0176, 0.0022, 6, 16),
      cannelureMat
    );
    cannelure.position.z = -0.012;
    bulletSpinGroup.add(cannelure);

    const tracerCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 3.4,
      roughness: 0.2,
    });
    const tracerCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.011, 0.014, 12),
      tracerCoreMat
    );
    tracerCore.rotation.x = Math.PI / 2;
    tracerCore.position.z = -0.024;
    bulletSpinGroup.add(tracerCore);

    const shockConeMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shockCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.044, 0.115, 16, 1, true),
      shockConeMat
    );
    shockCone.rotation.x = Math.PI / 2;
    shockCone.position.z = 0.004;
    bulletGroup.add(shockCone);

    bulletGroup.scale.setScalar(1.85);
    bulletGroup.traverse((ch) => {
      if (ch instanceof THREE.Mesh) {
        ch.userData.noShadow = true;
        ch.frustumCulled = false;
      }
    });
    if (!this.isSoftwareGl) {
      const bLight = new THREE.PointLight(0xffa94d, 2.2, 4.2);
      bulletGroup.add(bLight);
      this.cinematicBulletLight = bLight;
    }
    this.scene.add(bulletGroup);
    this.bonusObjects.push(bulletGroup);
    this.cinematicBulletGroup = bulletGroup;
    this.cinematicBulletSpinGroup = bulletSpinGroup;

    // Pre-allocated Mach Shockwave Ring Wake Pool behind the slow-motion bullet
    const wakeGeo = new THREE.TorusGeometry(0.052, 0.009, 6, 16);
    wakeGeo.userData.shared = true;
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xfef08a : 0xfdba74,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(wakeGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.userData.noShadow = true;
      this.scene.add(mesh);
      this.bonusObjects.push(mesh);
      this.bulletWakePool.push({
        active: false,
        age: 0,
        maxAge: 0.48,
        mesh,
        mat,
      });
    }

    // Subtle 3D Tactical Target Reticle Ring around aimed target head
    const reticleGroup = new THREE.Group();
    reticleGroup.visible = false;
    const reticleRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const reticleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.2, 24),
      reticleRingMat
    );
    reticleRing.userData.noShadow = true;
    reticleGroup.add(reticleRing);
    for (let t = 0; t < 4; t++) {
      const tick = new THREE.Mesh(
        new THREE.PlaneGeometry(0.032, 0.075),
        reticleRingMat
      );
      const ang = (t * Math.PI) / 2;
      tick.position.set(Math.cos(ang) * 0.22, Math.sin(ang) * 0.22, 0);
      tick.rotation.z = ang + Math.PI / 2;
      tick.userData.noShadow = true;
      reticleGroup.add(tick);
    }
    reticleGroup.frustumCulled = false;
    this.scene.add(reticleGroup);
    this.bonusObjects.push(reticleGroup);
    this.aimReticleGroup = reticleGroup;
    this.aimReticleRingMat = reticleRingMat;
  }

  private initVehicleFireAndBlastPools() {
    const plumeGeo = new THREE.SphereGeometry(0.24, 7, 5);
    const plumeCount = 96;
    for (let i = 0; i < plumeCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff7a18,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(plumeGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.bonusObjects.push(mesh);
      this.plumeParticles.push({
        mesh,
        mat,
        active: false,
        kind: 'smoke',
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 1,
        startScale: 0.4,
        endScale: 1.5,
        baseOpacity: 0.85,
      });
    }

    const fireballGeo = new THREE.SphereGeometry(1, 14, 10);
    const coreGeo = new THREE.SphereGeometry(0.62, 12, 8);
    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 26);
    ringGeo.rotateX(-Math.PI / 2);

    if (!this.isSoftwareGl) {
      this.explosionLight = new THREE.PointLight(0xff7b29, 0, 24, 1.8);
      this.explosionLight.position.set(0, -40, 0);
      this.scene.add(this.explosionLight);
      this.bonusObjects.push(this.explosionLight);
    }

    for (let i = 0; i < 4; i++) {
      const fireballMat = new THREE.MeshBasicMaterial({
        color: 0xff6b1a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const fireball = new THREE.Mesh(fireballGeo, fireballMat);
      fireball.visible = false;
      fireball.frustumCulled = false;

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfff7cc,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.visible = false;
      core.frustumCulled = false;

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.visible = false;
      ring.frustumCulled = false;

      this.scene.add(fireball, core, ring);
      this.bonusObjects.push(fireball, core, ring);
      this.explosionBursts.push({
        active: false,
        age: 0,
        duration: 0.85,
        maxRadius: 6.5,
        x: 0,
        y: 0,
        z: 0,
        fireball,
        fireballMat,
        core,
        coreMat,
        ring,
        ringMat,
      });
    }
  }

  private buildSkyBirdFlocks() {
    // 1. Streamlined LatheGeometry Avian Torso Profile (head-to-tail along +Z)
    const torsoPts: THREE.Vector2[] = [
      new THREE.Vector2(0.004, -0.24),
      new THREE.Vector2(0.032, -0.2),
      new THREE.Vector2(0.068, -0.11),
      new THREE.Vector2(0.098, 0.0),
      new THREE.Vector2(0.104, 0.09),
      new THREE.Vector2(0.082, 0.16),
      new THREE.Vector2(0.044, 0.21),
      new THREE.Vector2(0.005, 0.24),
    ];
    const bodyGeo = new THREE.LatheGeometry(torsoPts, 14);
    bodyGeo.rotateX(Math.PI / 2);
    bodyGeo.scale(0.88, 0.84, 1.0);

    const chestGeo = new THREE.SphereGeometry(0.094, 12, 10);
    chestGeo.scale(0.86, 0.72, 1.48);

    const neckGeo = new THREE.CylinderGeometry(0.042, 0.064, 0.13, 10);
    neckGeo.rotateX(Math.PI * 0.34);

    const headGeo = new THREE.SphereGeometry(0.058, 12, 10);
    headGeo.scale(0.9, 0.88, 1.18);

    // Sculpted Two-Part Hooked Beak + Cere + Eye Ring
    const upperBeakShape = new THREE.Shape();
    upperBeakShape.moveTo(0, 0.024);
    upperBeakShape.quadraticCurveTo(0.075, 0.022, 0.115, -0.018);
    upperBeakShape.quadraticCurveTo(0.08, -0.004, 0, -0.006);
    upperBeakShape.closePath();
    const beakGeo = new THREE.ExtrudeGeometry(upperBeakShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    beakGeo.translate(0, 0, -0.013);
    beakGeo.rotateY(-Math.PI / 2); // Align beak +X onto bird nose +Z

    const cereGeo = new THREE.SphereGeometry(0.026, 8, 8);
    cereGeo.scale(0.95, 0.85, 0.85);
    const eyeRingGeo = new THREE.TorusGeometry(0.017, 0.004, 6, 10);
    eyeRingGeo.rotateY(Math.PI / 2);
    const eyeGeo = new THREE.SphereGeometry(0.013, 8, 8);
    const talonGeo = new THREE.CylinderGeometry(0.008, 0.005, 0.11, 6);
    talonGeo.rotateX(Math.PI * 0.42);

    // Tapered Tail Feather Shape (rounded vane)
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(-0.028, -0.18);
    tailShape.quadraticCurveTo(0, -0.27, 0.028, -0.18);
    tailShape.closePath();
    const tailFeatherGeo = new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.008,
      bevelEnabled: false,
    });
    tailFeatherGeo.rotateX(Math.PI / 2);

    // Sculpted Inner Wing Planform (cambered curved leading edge +Z + swept trailing edge -Z)
    const createInnerWingGeo = (side: -1 | 1): THREE.BufferGeometry => {
      const s = new THREE.Shape();
      s.moveTo(0, 0.11);
      s.quadraticCurveTo(side * 0.18, 0.135, side * 0.36, 0.095);
      s.lineTo(side * 0.36, -0.095);
      s.quadraticCurveTo(side * 0.18, -0.125, 0, -0.105);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      geo.rotateX(Math.PI / 2);
      return geo;
    };
    const leftInnerWingGeo = createInnerWingGeo(-1);
    const rightInnerWingGeo = createInnerWingGeo(1);

    // Sculpted Tapered Outer Wing Planform
    const createOuterWingGeo = (side: -1 | 1): THREE.BufferGeometry => {
      const s = new THREE.Shape();
      s.moveTo(0, 0.095);
      s.quadraticCurveTo(side * 0.15, 0.065, side * 0.3, -0.02);
      s.lineTo(side * 0.25, -0.12);
      s.quadraticCurveTo(side * 0.1, -0.1, 0, -0.095);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.013,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 1,
      });
      geo.rotateX(Math.PI / 2);
      return geo;
    };
    const leftOuterWingGeo = createOuterWingGeo(-1);
    const rightOuterWingGeo = createOuterWingGeo(1);

    // Individual Splayed Primary Finger Feather Geometry
    const primaryShape = new THREE.Shape();
    primaryShape.moveTo(0, 0.018);
    primaryShape.lineTo(0.18, 0.012);
    primaryShape.quadraticCurveTo(0.22, 0, 0.18, -0.012);
    primaryShape.lineTo(0, -0.018);
    primaryShape.closePath();
    const primaryFeatherGeo = new THREE.ExtrudeGeometry(primaryShape, {
      depth: 0.007,
      bevelEnabled: false,
    });
    primaryFeatherGeo.rotateX(Math.PI / 2);

    const covertStripGeo = new THREE.BoxGeometry(0.32, 0.012, 0.075);

    // Rich Natural Avian Plumage Materials
    const kiteMat = new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.68 });
    const kiteBellyMat = new THREE.MeshStandardMaterial({ color: 0xd9ba8f, roughness: 0.74 });
    const whiteWingMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const whiteBellyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68 });
    const swallowMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.56 });
    const swallowBellyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.68 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42 });
    const cereMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const eyeRingMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.14 });
    const tipAccentMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 });

    const flockSpecs: {
      cx: number;
      cz: number;
      baseY: number;
      rx: number;
      rz: number;
      speed: number;
      phase: number;
      scale: number;
      mat: THREE.MeshStandardMaterial;
      bellyMat: THREE.MeshStandardMaterial;
    }[] = [
      // Central Khaja Ghar / Bagmati soaring Himalayan kites & pigeons
      { cx: -2, cz: 8, baseY: 18.5, rx: 16, rz: 12, speed: 0.28, phase: 0.2, scale: 1.05, mat: kiteMat, bellyMat: kiteBellyMat },
      { cx: 4, cz: 14, baseY: 20.8, rx: 19, rz: 14, speed: -0.24, phase: 1.4, scale: 1.15, mat: kiteMat, bellyMat: kiteBellyMat },
      { cx: -6, cz: 10, baseY: 17.2, rx: 13, rz: 11, speed: 0.34, phase: 2.8, scale: 0.85, mat: whiteWingMat, bellyMat: whiteBellyMat },
      { cx: 8, cz: 4, baseY: 19.0, rx: 14, rz: 10, speed: 0.36, phase: 4.1, scale: 0.88, mat: swallowMat, bellyMat: swallowBellyMat },
      { cx: 0, cz: 12, baseY: 22.4, rx: 22, rz: 16, speed: -0.21, phase: 5.0, scale: 1.2, mat: kiteMat, bellyMat: kiteBellyMat },
      // Dandakanda Hills & Jungle ridge eagles
      { cx: -24, cz: -38, baseY: 25.5, rx: 24, rz: 16, speed: 0.23, phase: 0.6, scale: 1.32, mat: kiteMat, bellyMat: kiteBellyMat },
      { cx: -10, cz: -42, baseY: 27.5, rx: 20, rz: 15, speed: -0.2, phase: 2.1, scale: 1.28, mat: kiteMat, bellyMat: kiteBellyMat },
      { cx: 14, cz: -34, baseY: 23.0, rx: 17, rz: 13, speed: 0.31, phase: 3.7, scale: 0.96, mat: whiteWingMat, bellyMat: whiteBellyMat },
      { cx: -36, cz: -28, baseY: 24.0, rx: 15, rz: 12, speed: -0.29, phase: 4.9, scale: 1.0, mat: swallowMat, bellyMat: swallowBellyMat },
      // Tribhuvan Airport & Eastern Valley high birds (seen while flying plane/helicopter)
      { cx: 118, cz: 14, baseY: 24.5, rx: 26, rz: 18, speed: 0.22, phase: 0.9, scale: 1.26, mat: kiteMat, bellyMat: kiteBellyMat },
      { cx: 134, cz: 22, baseY: 28.0, rx: 22, rz: 20, speed: -0.19, phase: 2.5, scale: 1.35, mat: kiteMat, bellyMat: kiteBellyMat },
      { cx: 126, cz: -4, baseY: 21.5, rx: 18, rz: 14, speed: 0.32, phase: 4.4, scale: 0.94, mat: whiteWingMat, bellyMat: whiteBellyMat },
      { cx: 74, cz: 18, baseY: 22.8, rx: 19, rz: 15, speed: -0.26, phase: 1.7, scale: 1.08, mat: swallowMat, bellyMat: swallowBellyMat },
      { cx: -42, cz: 48, baseY: 23.5, rx: 21, rz: 16, speed: 0.25, phase: 3.3, scale: 1.12, mat: kiteMat, bellyMat: kiteBellyMat },
    ];

    flockSpecs.forEach((spec, idx) => {
      const bird = new THREE.Group();

      const body = new THREE.Mesh(bodyGeo, spec.mat);
      bird.add(body);
      const chest = new THREE.Mesh(chestGeo, spec.bellyMat);
      chest.position.set(0, -0.028, 0.032);
      bird.add(chest);

      const neck = new THREE.Mesh(neckGeo, spec.mat);
      neck.position.set(0, 0.036, 0.195);
      bird.add(neck);

      const head = new THREE.Mesh(headGeo, spec.mat);
      head.position.set(0, 0.076, 0.27);
      bird.add(head);

      const cere = new THREE.Mesh(cereGeo, cereMat);
      cere.position.set(0, 0.074, 0.328);
      bird.add(cere);

      const beak = new THREE.Mesh(beakGeo, beakMat);
      beak.position.set(0, 0.068, 0.325);
      bird.add(beak);

      [-0.044, 0.044].forEach((ex) => {
        const ring = new THREE.Mesh(eyeRingGeo, eyeRingMat);
        ring.position.set(ex, 0.092, 0.296);
        bird.add(ring);
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(ex * 1.02, 0.092, 0.298);
        bird.add(eye);
      });

      // Tucked avian talons beneath rump
      [-0.024, 0.024].forEach((tx) => {
        const leg = new THREE.Mesh(talonGeo, cereMat);
        leg.position.set(tx, -0.056, -0.14);
        bird.add(leg);
      });

      // Overlapping 5-Feather Fanned Tail
      [-0.42, -0.21, 0, 0.21, 0.42].forEach((ang, fIdx) => {
        const feather = new THREE.Mesh(
          tailFeatherGeo,
          fIdx === 2 ? spec.mat : fIdx === 1 || fIdx === 3 ? spec.bellyMat : tipAccentMat
        );
        feather.position.set(Math.sin(ang) * 0.03, 0.008 + Math.abs(ang) * 0.006, -0.21);
        feather.rotation.y = ang;
        bird.add(feather);
      });

      const buildWingSide = (side: -1 | 1) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.075, 0.028, 0.05);

        const innerMesh = new THREE.Mesh(
          side < 0 ? leftInnerWingGeo : rightInnerWingGeo,
          spec.mat
        );
        pivot.add(innerMesh);

        const covert = new THREE.Mesh(covertStripGeo, spec.bellyMat);
        covert.position.set(side * 0.18, 0.012, 0.035);
        pivot.add(covert);

        const outerPivot = new THREE.Group();
        outerPivot.position.set(side * 0.35, 0.008, 0.005);

        const outerMesh = new THREE.Mesh(
          side < 0 ? leftOuterWingGeo : rightOuterWingGeo,
          spec.mat
        );
        outerPivot.add(outerMesh);

        // 5 Individual Splayed Primary Finger Feathers at Wingtip
        for (let f = 0; f < 5; f++) {
          const finger = new THREE.Mesh(primaryFeatherGeo, tipAccentMat);
          const splay = 0.08 + f * 0.14;
          finger.position.set(side * 0.24, 0.004 * (2 - f), -0.025 - f * 0.016);
          if (side < 0) {
            finger.rotation.y = Math.PI - splay;
          } else {
            finger.rotation.y = splay;
          }
          finger.rotation.z = side * (0.04 + f * 0.018);
          outerPivot.add(finger);
        }

        pivot.add(outerPivot);
        bird.add(pivot);
        return { pivot, outerPivot };
      };

      const leftW = buildWingSide(-1);
      const rightW = buildWingSide(1);

      bird.scale.setScalar(spec.scale);
      bird.position.set(
        spec.cx + Math.cos(spec.phase) * spec.rx,
        spec.baseY,
        spec.cz + Math.sin(spec.phase) * spec.rz
      );
      this.scene.add(bird);
      this.bonusObjects.push(bird);

      this.skyBirds.push({
        group: bird,
        leftWing: leftW.pivot,
        rightWing: rightW.pivot,
        leftOuterWing: leftW.outerPivot,
        rightOuterWing: rightW.outerPivot,
        cx: spec.cx,
        cz: spec.cz,
        baseY: spec.baseY,
        rx: spec.rx,
        rz: spec.rz,
        angularSpeed: spec.speed,
        phase: spec.phase,
        flapSpeed: 5.8 + (idx % 4) * 1.05,
        flapPhase: idx * 0.9,
      });
    });
  }

  private spawnStaticVehicle(
    id: string,
    kind: VehicleKind,
    x: number,
    z: number,
    rotY: number,
    boatHullHex?: number
  ) {
    const mesh = createVehicleMesh(kind, this.maxAniso);
    if (kind === 'boat' && boatHullHex !== undefined && mesh.children[0] instanceof THREE.Mesh) {
      const hullMesh = mesh.children[0] as THREE.Mesh;
      if (hullMesh.material instanceof THREE.MeshStandardMaterial) {
        const cloned = hullMesh.material.clone();
        cloned.color.setHex(boatHullHex);
        hullMesh.material = cloned;
      }
    }
    const y = kind === 'boat' ? -0.24 : getSurfaceHeight(x, z);
    mesh.rotation.order = 'YXZ';
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    if (mesh.userData.npcRiderGroup) {
      (mesh.userData.npcRiderGroup as THREE.Object3D).visible = false;
    }
    this.enableShadows(mesh);
    this.scene.add(mesh);
    this.bonusObjects.push(mesh);
    const stats = getVehicleStats(kind);
    const vMaxHp = getVehicleMaxHp(kind);
    const npcRider = (mesh.userData.npcRiderGroup as THREE.Object3D) ?? null;
    this.vehicles.push({
      id,
      kind,
      group: mesh,
      npcRiderGroup: npcRider,
      driverSeat: (mesh.userData.driverSeat as ManagedVehicle['driverSeat']) ?? {
        x: -0.2,
        y: 0.65,
        z: 0,
        pose: 'bike',
      },
      wheels: (mesh.userData.wheels as THREE.Object3D[]) ?? [],
      propellers: (mesh.userData.propellers as THREE.Object3D[]) ?? [],
      oars: (mesh.userData.oars as THREE.Object3D[]) ?? [],
      wakeGroup: (mesh.userData.wakeGroup as THREE.Object3D) ?? null,
      oarPhase: 0,
      state: 'parked',
      trafficAxis: 'x',
      trafficMin: -54,
      trafficMax: 54,
      baseSpeed: 0,
      laneCoord: z,
      x,
      z,
      altitude: 0,
      rotY,
      speed: 0,
      steerAngle: 0,
      roll: 0,
      pitch: 0,
      terrainRoll: 0,
      wasTraffic: false,
      homeX: x,
      homeZ: z,
      homeRotY: rotY,
      stunTimer: 0,
      crashCooldown: 0,
      hp: vMaxHp,
      maxHp: vMaxHp,
      damageStage: 'healthy',
      burnTimer: 0,
      wreckTimer: 0,
      lastDamagedAt: -99,
      lastPlayerHitAt: -99,
      smokeAccum: 0,
      fireAccum: 0,
      knockVx: 0,
      knockVz: 0,
      prevAltitude: 0,
      prevSpeed: 0,
      bodyMats: collectVehicleBodyMats(mesh, npcRider),
      policeRedMat: mesh.userData.policeRedMat as THREE.MeshStandardMaterial | undefined,
      policeBlueMat: mesh.userData.policeBlueMat as THREE.MeshStandardMaterial | undefined,
      policeWhiteMat: mesh.userData.policeWhiteMat as THREE.MeshStandardMaterial | undefined,
      poseDirty: true,
      ...stats,
    });
  }

  private spawnAreaTrafficVehicle(
    id: string,
    kind: VehicleKind,
    axis: 'x' | 'z',
    startX: number,
    startZ: number,
    speed: number,
    minRange: number,
    maxRange: number
  ) {
    const mesh = createVehicleMesh(kind, this.maxAniso);
    const rotY =
      axis === 'x'
        ? speed >= 0
          ? 0
          : Math.PI
        : speed >= 0
          ? -Math.PI / 2
          : Math.PI / 2;
    mesh.rotation.order = 'YXZ';
    mesh.position.set(startX, getSurfaceHeight(startX, startZ), startZ);
    mesh.rotation.y = rotY;
    this.enableShadows(mesh);
    this.scene.add(mesh);
    this.bonusObjects.push(mesh);
    const stats = getVehicleStats(kind);
    const vMaxHp = getVehicleMaxHp(kind);
    const npcRider = (mesh.userData.npcRiderGroup as THREE.Object3D) ?? null;
    this.vehicles.push({
      id,
      kind,
      group: mesh,
      npcRiderGroup: npcRider,
      driverSeat: (mesh.userData.driverSeat as ManagedVehicle['driverSeat']) ?? {
        x: -0.2,
        y: 0.65,
        z: 0,
        pose: 'bike',
      },
      wheels: (mesh.userData.wheels as THREE.Object3D[]) ?? [],
      propellers: (mesh.userData.propellers as THREE.Object3D[]) ?? [],
      state: 'traffic',
      trafficAxis: axis,
      trafficMin: minRange,
      trafficMax: maxRange,
      baseSpeed: speed,
      laneCoord: axis === 'x' ? startZ : startX,
      x: startX,
      z: startZ,
      altitude: 0,
      rotY,
      speed,
      steerAngle: 0,
      roll: 0,
      pitch: 0,
      terrainRoll: 0,
      wasTraffic: true,
      homeX: startX,
      homeZ: startZ,
      homeRotY: rotY,
      stunTimer: 0,
      crashCooldown: 0,
      hp: vMaxHp,
      maxHp: vMaxHp,
      damageStage: 'healthy',
      burnTimer: 0,
      wreckTimer: 0,
      lastDamagedAt: -99,
      lastPlayerHitAt: -99,
      smokeAccum: 0,
      fireAccum: 0,
      knockVx: 0,
      knockVz: 0,
      prevAltitude: 0,
      prevSpeed: speed,
      bodyMats: collectVehicleBodyMats(mesh, npcRider),
      ...stats,
    });
  }

  private spawnPatrolNpc(
    id: string,
    archetype: CustomerArchetypeId,
    x: number,
    z: number,
    patrolAxis: 'x' | 'z',
    patrolMin: number,
    patrolMax: number,
    speed: number,
    phase: number
  ) {
    const rig = createCustomerMesh(archetype, this.maxAniso);
    const rotY =
      patrolAxis === 'x'
        ? speed >= 0
          ? Math.PI / 2
          : -Math.PI / 2
        : speed >= 0
          ? 0
          : Math.PI;
    rig.group.position.set(x, getSurfaceHeight(x, z), z);
    rig.group.rotation.y = rotY;
    this.enableShadows(rig.group);
    this.scene.add(rig.group);
    this.bonusObjects.push(rig.group);
    this.npcs.push({
      id,
      rig,
      x,
      y: getSurfaceHeight(x, z),
      z,
      rotY,
      patrolAxis,
      patrolMin,
      patrolMax,
      baseSpeed: speed,
      patrolCoord: patrolAxis === 'x' ? z : x,
      stridePhase: phase,
      hp: 60,
      maxHp: 60,
      vx: 0,
      vz: 0,
      stunTimer: 0,
      koTimer: 0,
      angryTimer: 0,
      neuCooldown: 0,
      calmWalkTimer: 0,
      isDead: false,
      attackCooldown: 0,
      swingTimer: 0,
      bumpCooldown: 0,
      fallTimer: 0,
      bumpCount: 0,
      payoutAwarded: false,
      isEjectedTemp: false,
      archetypeId: archetype,
      visible: true,
    });
  }

  private buildExpandedAreaEnvironment() {
    const areaGroup = new THREE.Group();
    this.scene.add(areaGroup);
    this.bonusObjects.push(areaGroup);

    const pokharaChunk = new THREE.Group();
    const bhaktapurChunk = new THREE.Group();
    const chitwanChunk = new THREE.Group();
    const nagarkotChunk = new THREE.Group();
    const airportChunk = new THREE.Group();
    areaGroup.add(pokharaChunk, bhaktapurChunk, chitwanChunk, nagarkotChunk, airportChunk);
    this.regionChunks.push(
      { group: pokharaChunk, minX: -340, maxX: -185, minZ: -50, maxZ: 90 },
      { group: bhaktapurChunk, minX: 230, maxX: 365, minZ: -20, maxZ: 125 },
      { group: chitwanChunk, minX: -80, maxX: 105, minZ: 145, maxZ: 245 },
      { group: nagarkotChunk, minX: 70, maxX: 205, minZ: -215, maxZ: -135 },
      { group: airportChunk, minX: 95, maxX: 162, minZ: -15, maxZ: 52 }
    );
    const getChunkForCoord = (wx: number, wz: number): THREE.Group => {
      if (wx <= -175) return pokharaChunk;
      if (wx >= 220) return bhaktapurChunk;
      if (wz >= 135) return chitwanChunk;
      if (wz <= -135) return nagarkotChunk;
      if (wx >= 92 && wz >= -20 && wz <= 56) return airportChunk;
      return areaGroup;
    };

    const cityRoadTex = makeRoadTexture(this.maxAniso);
    cityRoadTex.repeat.set(1, 1);
    const cityRoadMat = new THREE.MeshStandardMaterial({
      map: cityRoadTex,
      roughness: 0.9,
      metalness: 0.08,
    });

    const cityNsRoadMat = new THREE.MeshStandardMaterial({
      map: cityRoadTex,
      roughness: 0.9,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const intersectionMat = new THREE.MeshStandardMaterial({
      color: 0x33373d,
      roughness: 0.92,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const crosswalkMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const stoneTex = makeStonePavementTexture(this.maxAniso);
    stoneTex.repeat.set(6, 4);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.88,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });

    // 1. Subdivided Draped Road Ribbons with World-Locked UVs & Anchored Side Shoulders
    const ewRoads = AREA_ROADS.filter((r) => r.axis === 'x');
    const nsRoads = AREA_ROADS.filter((r) => r.axis === 'z');

    const buildDrapedRoadSpan = (
      axis: 'x' | 'z',
      centerCoord: number,
      spanStart: number,
      spanEnd: number,
      width: number,
      mat: THREE.Material
    ) => {
      const len = spanEnd - spanStart;
      if (len <= 0.4) return;
      const segs = Math.max(2, Math.min(64, Math.ceil(len / 2.2)));
      const geo = new THREE.PlaneGeometry(len, width, segs, 3);
      geo.rotateX(-Math.PI / 2);
      if (axis === 'z') geo.rotateY(-Math.PI / 2);
      const mid = (spanStart + spanEnd) * 0.5;
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      const hw = width * 0.5;
      const shoulder = 0.28;
      const cols = segs + 1;

      for (let i = 0; i < pos.count; i++) {
        const row = Math.floor(i / cols);
        const origX = (axis === 'x' ? mid : centerCoord) + pos.getX(i);
        const origZ = (axis === 'z' ? mid : centerCoord) + pos.getZ(i);

        let cross = axis === 'x' ? origZ - centerCoord : origX - centerCoord;
        if (row === 0) cross = cross >= 0 ? hw + shoulder : -(hw + shoulder);
        else if (row === 1) cross = cross >= 0 ? hw : -hw;
        else if (row === 2) cross = cross >= 0 ? hw : -hw;
        else cross = cross >= 0 ? hw + shoulder : -(hw + shoulder);

        const wx = axis === 'x' ? origX : centerCoord + cross;
        const wz = axis === 'z' ? origZ : centerCoord + cross;

        const sampleX = axis === 'x' ? wx : centerCoord;
        const sampleZ = axis === 'z' ? wz : centerCoord;
        const surfY = getDrivableSurfaceHeight(sampleX, sampleZ);
        const hillMask = THREE.MathUtils.clamp((surfY + 0.02) / 0.08, 0, 1);
        const flatLift = axis === 'z' ? 0.002 : 0.0;
        const roadY = surfY + flatLift * (1 - hillMask) + 0.022 * hillMask;
        const isSkirt = row === 0 || row === 3;
        pos.setXYZ(i, wx, isSkirt ? roadY - 0.18 : roadY, wz);

        const uAlong = axis === 'x' ? (wx + 53.5) / 8.0 : wz / 8.0;
        const vAcross = row === 0 ? 0.02 : row === 1 ? 0.0 : row === 2 ? 1.0 : 0.98;
        uv.setXY(i, uAlong, vAcross);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = !this.isSoftwareGl;
      areaGroup.add(mesh);
    };

    const makeMountainRoadMat = (tintHex: number) => {
      const t = makeRoadTexture(this.maxAniso);
      t.repeat.set(1, 1);
      return new THREE.MeshStandardMaterial({
        map: t,
        color: tintHex,
        roughness: 0.92,
        metalness: 0.05,
      });
    };
    const hillRoadMat = makeMountainRoadMat(0xd6d3d1);
    const jungleRoadMat = makeMountainRoadMat(0xc7bfb2);

    for (const r of AREA_ROADS) {
      const mat =
        r.surface === 'hill'
          ? hillRoadMat
          : r.surface === 'jungle'
            ? jungleRoadMat
            : r.axis === 'x'
              ? cityRoadMat
              : cityNsRoadMat;

      if (r.id === 'khaja_marg') {
        // Primary -53.5..53.5 center section is rendered by NewariKhaja3DEngine; add West jungle & East jungle->airport spans!
        buildDrapedRoadSpan('x', r.centerCoord, r.start, -53.5, r.width, jungleRoadMat);
        buildDrapedRoadSpan('x', r.centerCoord, 53.5, 86.0, r.width, jungleRoadMat);
        buildDrapedRoadSpan('x', r.centerCoord, 86.0, r.end, r.width, cityRoadMat);
        continue;
      }

      // Split segments cleanly at ALL drivable vehicle bridge spans along this road
      const matchingBridges = AREA_BRIDGES.filter(
        (b) =>
          b.style !== 'footbridge' &&
          b.axis === r.axis &&
          Math.abs((b.axis === 'x' ? b.centerZ : b.centerX) - r.centerCoord) < 1.5
      ).sort((a, b) => {
        const ca = a.axis === 'x' ? a.centerX : a.centerZ;
        const cb = b.axis === 'x' ? b.centerX : b.centerZ;
        return ca - cb;
      });

      if (matchingBridges.length > 0) {
        let cursor = r.start;
        for (const br of matchingBridges) {
          const bCenter = br.axis === 'x' ? br.centerX : br.centerZ;
          const bStart = bCenter - br.length * 0.5;
          const bEnd = bCenter + br.length * 0.5;
          if (bStart > cursor) {
            buildDrapedRoadSpan(r.axis, r.centerCoord, cursor, bStart + 0.04, r.width, mat);
          }
          cursor = Math.max(cursor, bEnd - 0.04);
        }
        if (r.end > cursor) {
          buildDrapedRoadSpan(r.axis, r.centerCoord, cursor, r.end, r.width, mat);
        }
      } else {
        buildDrapedRoadSpan(r.axis, r.centerCoord, r.start, r.end, r.width, mat);
      }
    }

    // 1b. Batched Hyper-Detailed 3D Drivable Bridges (Swayambhu, Boudha, Nagarjun, Gokarna & Godawari)
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.86 });
    const bridgeTimberMat = new THREE.MeshStandardMaterial({ color: 0x6b3e21, roughness: 0.8 });
    const bridgeStoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
    const bridgeRailMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.48,
      metalness: 0.45,
    });
    const bLampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
    });

    const mergeGeoList = (geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null => {
      if (geos.length === 0) return null;
      if (geos.length === 1) return geos[0];
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      return merged;
    };

    const brDeckGeos: THREE.BufferGeometry[] = [];
    const brTimberGeos: THREE.BufferGeometry[] = [];
    const brStoneGeos: THREE.BufferGeometry[] = [];
    const brRailGeos: THREE.BufferGeometry[] = [];
    const brBollardGeos: THREE.BufferGeometry[] = [];

    for (const br of AREA_BRIDGES) {
      if (br.style === 'footbridge') continue; // Central heritage footbridge is built in distantLandscape
      const slabCount = 22;
      const deckW = br.width;
      const slabLen = br.length / slabCount + 0.08;
      const isTimber = br.style === 'timber';

      // Twin heavy stone abutment piers & center support piers rooted deep in water
      [-0.45, 0, 0.45].forEach((f) => {
        const off = f * br.length;
        const pierGeo =
          br.axis === 'z'
            ? new THREE.BoxGeometry(deckW + 0.4, 2.4, 1.3)
            : new THREE.BoxGeometry(1.3, 2.4, deckW + 0.4);
        pierGeo.translate(
          br.axis === 'x' ? br.centerX + off : br.centerX,
          br.baseY - 1.15,
          br.axis === 'z' ? br.centerZ + off : br.centerZ
        );
        brStoneGeos.push(pierGeo);
      });

      // Arched segmented bridge deck matching exact getBridgeSurfaceHeight curve!
      for (let i = 0; i < slabCount; i++) {
        const t = (i + 0.5) / slabCount;
        const offset = (t - 0.5) * br.length;
        const wx = br.axis === 'x' ? br.centerX + offset : br.centerX;
        const wz = br.axis === 'z' ? br.centerZ + offset : br.centerZ;
        const y = getBridgeSurfaceHeight(br, wx, wz);
        const slope = ((Math.cos(t * Math.PI) * Math.PI) / br.length) * br.archHeight;

        const slabGeo =
          br.axis === 'z'
            ? new THREE.BoxGeometry(deckW, 0.22, slabLen)
            : new THREE.BoxGeometry(slabLen, 0.22, deckW);
        if (br.axis === 'z') slabGeo.rotateX(-slope);
        else slabGeo.rotateZ(slope);
        slabGeo.translate(wx, y - 0.092, wz);
        (isTimber ? brTimberGeos : brDeckGeos).push(slabGeo);

        // Bridge edge curb / rail posts along both sides
        if (i % 3 === 0 || i === slabCount - 1) {
          for (const side of [-1, 1]) {
            const sideOff = side * (deckW * 0.5 - 0.14);
            const postX = br.axis === 'z' ? wx + sideOff : wx;
            const postZ = br.axis === 'x' ? wz + sideOff : wz;
            const postGeo = new THREE.BoxGeometry(0.14, 0.92, 0.14);
            postGeo.translate(postX, y + 0.42, postZ);
            (isTimber ? brTimberGeos : brStoneGeos).push(postGeo);

            if (i === 0 || i === Math.floor(slabCount / 2) || i === slabCount - 1) {
              const bollardGeo = new THREE.SphereGeometry(0.13, 8, 8);
              bollardGeo.translate(postX, y + 0.95, postZ);
              brBollardGeos.push(bollardGeo);
            }
          }
        }
      }

      // Continuous bridge guardrail beams along left & right edges
      for (const side of [-1, 1]) {
        const railPts: THREE.Vector3[] = [];
        for (let k = 0; k <= 10; k++) {
          const t = k / 10;
          const off = (t - 0.5) * br.length;
          const wx = br.axis === 'x' ? br.centerX + off : br.centerX + side * (deckW * 0.5 - 0.14);
          const wz = br.axis === 'z' ? br.centerZ + off : br.centerZ + side * (deckW * 0.5 - 0.14);
          const y = getBridgeSurfaceHeight(br, wx, wz) + 0.78;
          railPts.push(new THREE.Vector3(wx, y, wz));
        }
        brRailGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 16, 0.06, 6, false));
      }
    }

    [
      [brDeckGeos, bridgeDeckMat, true],
      [brTimberGeos, bridgeTimberMat, true],
      [brStoneGeos, bridgeStoneMat, false],
      [brRailGeos, bridgeRailMat, false],
      [brBollardGeos, bLampMat, false],
    ].forEach(([geos, mat, recvShadow]) => {
      const merged = mergeGeoList(geos as THREE.BufferGeometry[]);
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat as THREE.Material);
        if (recvShadow) mesh.receiveShadow = !this.isSoftwareGl;
        areaGroup.add(mesh);
      }
    });

    // 2. Draped Intersection Pads (City + Hill/Jungle) & Visible Zebra Crosswalks
    const junctionGeos: THREE.BufferGeometry[] = [];
    const stripeSpecs: { x: number; y: number; z: number; yaw: number }[] = [];
    for (const ew of ewRoads) {
      for (const ns of nsRoads) {
        // Check if these two roads actually intersect
        if (
          ns.centerCoord < ew.start - 0.5 ||
          ns.centerCoord > ew.end + 0.5 ||
          ew.centerCoord < ns.start - 0.5 ||
          ew.centerCoord > ns.end + 0.5
        ) {
          continue;
        }

        const jw = ns.width + 0.3;
        const jd = ew.width + 0.3;
        const jGeo = new THREE.PlaneGeometry(jw, jd, 4, 4);
        jGeo.rotateX(-Math.PI / 2);
        const jPos = jGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < jPos.count; i++) {
          const wx = ns.centerCoord + jPos.getX(i);
          const wz = ew.centerCoord + jPos.getZ(i);
          const surfY = getDrivableSurfaceHeight(wx, wz);
          const hillMask = THREE.MathUtils.clamp((surfY + 0.02) / 0.08, 0, 1);
          const jY = surfY + 0.008 * (1 - hillMask) + 0.028 * hillMask;
          jPos.setXYZ(i, wx, jY, wz);
        }
        jGeo.computeVertexNormals();
        junctionGeos.push(jGeo);

        // Zebra crosswalk bars on flat urban street approaches where road continues
        const centerSurfY = getDrivableSurfaceHeight(ns.centerCoord, ew.centerCoord);
        if (ew.surface === 'city' && ns.surface === 'city' && centerSurfY <= 0.05) {
          const cwY = centerSurfY + 0.014;
          for (const zSign of [-1, 1]) {
            const cz = ew.centerCoord + zSign * (ew.width * 0.5 + 0.65);
            if (cz > ns.start + 0.4 && cz < ns.end - 0.4) {
              for (let s = -2; s <= 2; s++) {
                stripeSpecs.push({ x: ns.centerCoord + s * 1.1, y: cwY, z: cz, yaw: 0 });
              }
            }
          }
          for (const xSign of [-1, 1]) {
            const cx = ns.centerCoord + xSign * (ns.width * 0.5 + 0.65);
            if (cx > ew.start + 0.4 && cx < ew.end - 0.4) {
              for (let s = -2; s <= 2; s++) {
                stripeSpecs.push({ x: cx, y: cwY, z: ew.centerCoord + s * 1.05, yaw: Math.PI / 2 });
              }
            }
          }
        }
      }
    }
    const mergedJunctions = mergeGeoList(junctionGeos);
    if (mergedJunctions) {
      const jMesh = new THREE.Mesh(mergedJunctions, intersectionMat);
      jMesh.receiveShadow = !this.isSoftwareGl;
      areaGroup.add(jMesh);
    }
    if (stripeSpecs.length > 0) {
      const stripeGeo = new THREE.PlaneGeometry(0.54, 1.12);
      stripeGeo.rotateX(-Math.PI / 2);
      const stripeInst = new THREE.InstancedMesh(stripeGeo, crosswalkMat, stripeSpecs.length);
      const stDummy = new THREE.Object3D();
      stripeSpecs.forEach(({ x, y, z, yaw }, idx) => {
        stDummy.position.set(x, y, z);
        stDummy.rotation.set(0, yaw, 0);
        stDummy.updateMatrix();
        stripeInst.setMatrixAt(idx, stDummy.matrix);
      });
      stripeInst.instanceMatrix.needsUpdate = true;
      stripeInst.computeBoundingSphere();
      areaGroup.add(stripeInst);
    }

    // 3. Batched Stone-Paved City Block Plazas & Curbs across Kathmandu & Regional Cities
    const blockPads: { x: number; z: number; w: number; d: number }[] = [
      // Kathmandu Mid Tier Blocks (between Khaja Marg sidewalk z=0.6 and Patan Durbar Rd z=14.6)
      { x: -51.6, z: 7.6, w: 4.4, d: 14.0 },
      { x: -34.0, z: 7.6, w: 17.2, d: 14.0 },
      { x: 0.0, z: 9.0, w: 37.2, d: 11.2 }, // Behind Hero Home down to Patan Durbar Rd
      { x: 34.0, z: 7.6, w: 17.2, d: 14.0 },
      { x: 51.6, z: 7.6, w: 4.4, d: 14.0 },
      // Kathmandu South Tier Blocks (between Patan Durbar Rd z=21.4 and Ring Rd z=34.6)
      { x: -51.6, z: 28.0, w: 4.4, d: 13.2 },
      { x: -34.0, z: 28.0, w: 17.2, d: 13.2 },
      { x: 0.0, z: 28.0, w: 37.2, d: 13.2 },
      { x: 34.0, z: 28.0, w: 17.2, d: 13.2 },
      { x: 51.6, z: 28.0, w: 4.4, d: 13.2 },
      // Kathmandu Outer South Sidewalk Borders (South of Ring Rd z=41.4)
      { x: -51.6, z: 43.0, w: 4.4, d: 3.2 },
      { x: 0.0, z: 43.0, w: 85.2, d: 3.2 },
      { x: 51.6, z: 43.0, w: 4.4, d: 3.2 },
      // Pokhara Lakeside Plazas
      { x: -266.0, z: -24.8, w: 36.0, d: 6.4 },
      { x: -266.0, z: -0.15, w: 36.8, d: 28.9 },
      { x: -266.0, z: 36.15, w: 36.8, d: 28.9 },
      { x: -266.0, z: 62.6, w: 36.8, d: 10.4 },
      { x: -227.0, z: 62.6, w: 26.0, d: 10.4 },
      // Bhaktapur Heritage Durbar Brick Plazas
      { x: 271.5, z: 9.2, w: 39.8, d: 10.4 },
      { x: 271.5, z: 37.9, w: 39.8, d: 32.6 },
      { x: 271.5, z: 77.15, w: 39.8, d: 30.7 },
      { x: 319.5, z: 9.2, w: 41.8, d: 10.4 },
      { x: 315.5, z: 44.5, w: 28.0, d: 18.0 },
      { x: 319.5, z: 77.15, w: 41.8, d: 30.7 },
      // Chitwan Sauraha Plazas
      { x: -23.0, z: 154.7, w: 38.0, d: 7.4 },
      { x: 23.0, z: 154.7, w: 38.0, d: 7.4 },
      { x: -22.8, z: 177.0, w: 38.8, d: 22.8 },
      { x: 22.8, z: 177.0, w: 38.8, d: 22.8 },
      { x: -22.8, z: 206.05, w: 38.8, d: 20.9 },
      { x: 22.8, z: 206.05, w: 38.8, d: 20.9 },
      // Nagarkot Hill Town Ridge Plazas (elevated at y=7.5m)
      { x: 105.0, z: -176.0, w: 46.0, d: 28.0 },
      { x: 151.5, z: -176.0, w: 32.0, d: 28.0 },
    ];
    const plazaGeos: THREE.BufferGeometry[] = [];
    const curbGeos: THREE.BufferGeometry[] = [];
    for (const pad of blockPads) {
      const padY = getSurfaceHeight(pad.x, pad.z);
      const baseGeo = new THREE.BoxGeometry(pad.w, 0.08, pad.d);
      baseGeo.translate(pad.x, padY - 0.04, pad.z);
      plazaGeos.push(baseGeo);

      // North & South road-facing curbs (skip Hero Home rear edge z=3.4)
      if (pad.z !== 9.0) {
        const curbN = new THREE.BoxGeometry(pad.w, 0.04, 0.16);
        curbN.translate(pad.x, padY + 0.005, pad.z - pad.d * 0.5 + 0.08);
        curbGeos.push(curbN);
      }
      const curbS = new THREE.BoxGeometry(pad.w, 0.04, 0.16);
      curbS.translate(pad.x, padY + 0.005, pad.z + pad.d * 0.5 - 0.08);
      curbGeos.push(curbS);
    }
    const mergedPlazas = mergeGeoList(plazaGeos);
    if (mergedPlazas) {
      const pMesh = new THREE.Mesh(mergedPlazas, plazaMat);
      pMesh.receiveShadow = !this.isSoftwareGl;
      areaGroup.add(pMesh);
    }
    const mergedCurbs = mergeGeoList(curbGeos);
    if (mergedCurbs) {
      areaGroup.add(new THREE.Mesh(mergedCurbs, curbMat));
    }

    // 4. All Named Nepali Area Buildings across Kathmandu, Pokhara, Bhaktapur, Chitwan & Nagarkot
    const winTex = makeNewariWindowTexture(this.maxAniso);
    const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.52 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x3b1808, roughness: 0.76 });
    const shutterMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.5,
      metalness: 0.45,
    });
    const plinthStoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 });
    const balconyWoodMat = new THREE.MeshStandardMaterial({ color: 0x4a2511, roughness: 0.78 });
    const awningMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.74 });
    const dhakaMat = new THREE.MeshStandardMaterial({
      map: makeDhakaTexture(this.maxAniso, 1, 1),
      roughness: 0.82,
    });
    const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.62 });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
    const tankStandMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.5,
      metalness: 0.6,
    });
    const balconyBalGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.54, 6);
    const tankGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.92, 12);
    const tankCapGeo = new THREE.CylinderGeometry(0.18, 0.42, 0.14, 12);

    const brickMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const getBrickMat = (hex: string, repeatX: number): THREE.MeshStandardMaterial => {
      const key = `${hex}_${repeatX}`;
      const existing = brickMatCache.get(key);
      if (existing) return existing;
      const tex = makeBrickWallTexture(hex, '#c7b8a1', this.maxAniso);
      tex.repeat.set(repeatX, 2);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86 });
      brickMatCache.set(key, mat);
      return mat;
    };

    AREA_BUILDINGS.forEach((b, bIdx) => {
      const groundY = getSurfaceHeight(b.x, b.z);
      if (b.id === 'police_office' || b.id.endsWith('_police')) {
        const stationMesh = createPoliceStationMesh(this.maxAniso);
        stationMesh.position.set(b.x, groundY, b.z);
        stationMesh.rotation.y = b.rotY;
        this.enableShadows(stationMesh);
        getChunkForCoord(b.x, b.z).add(stationMesh);
        const redMat = stationMesh.userData.policeRedMat as THREE.MeshStandardMaterial | undefined;
        const blueMat = stationMesh.userData.policeBlueMat as THREE.MeshStandardMaterial | undefined;
        if (redMat && blueMat) {
          this.policeOfficeBeacons.push({ red: redMat, blue: blueMat });
        }
        const absSin = Math.abs(Math.sin(b.rotY));
        const halfX = (absSin > 0.7 ? 2.4 : 4.0);
        const halfZ = (absSin > 0.7 ? 4.0 : 2.4);
        this.buildingObstacles.push({
          minX: b.x - halfX,
          maxX: b.x + halfX,
          minZ: b.z - halfZ,
          maxZ: b.z + halfZ,
        });
        return;
      }

      const bGroup = new THREE.Group();
      bGroup.position.set(b.x, groundY, b.z);
      bGroup.rotation.y = b.rotY;

      // 1. Granite Foundation Plinth
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 0.3, 0.16, b.d + 0.3),
        plinthStoneMat
      );
      plinth.position.set(0, 0.08, 0);
      bGroup.add(plinth);

      // 2. Main Textured Brick/Stucco Facade & Jhingati Roof
      const brickRepeatX = Math.max(1, Math.round(b.w / 2.2));
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        getBrickMat(b.brickHex, brickRepeatX)
      );
      body.position.set(0, b.h * 0.5, 0);
      if (!this.isSoftwareGl) {
        body.castShadow = true;
        body.receiveShadow = true;
      }
      bGroup.add(body);

      const roof = createRectangularJhingatiRoof(
        b.w,
        b.d,
        1.12,
        roofMat,
        roofTrimMat,
        this.maxAniso
      );
      roof.position.set(0, b.h, 0);
      bGroup.add(roof);

      const frontZ = b.d * 0.5 + 0.04;
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.54, 1.85, 0.08),
        shutterMat
      );
      shutter.position.set(0, 0.94, frontZ);
      bGroup.add(shutter);

      // Ground-floor Timber Entrance Awning
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.62, 0.11, 0.64),
        awningMat
      );
      awning.position.set(0, 1.98, frontZ + 0.28);
      awning.rotation.x = 0.14;
      bGroup.add(awning);

      // Upper Ankhijhya Carved Windows (Front + Side walls on wide buildings)
      const winSpread = Math.min(b.w * 0.28, 1.8);
      [-winSpread, winSpread].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.82, 0.08), winMat);
        win.position.set(wx, b.h * 0.66, frontZ);
        bGroup.add(win);
      });
      if (b.w >= 7.0) {
        [-1, 1].forEach((sideSign) => {
          const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.82), winMat);
          sWin.position.set(sideSign * (b.w * 0.5 + 0.04), b.h * 0.66, 0);
          bGroup.add(sWin);
        });
      }

      // Carved Newari Timber Balcony + Dhaka Tapestry + Marigold Accent
      if (b.h >= 4.35) {
        const balY = b.h * 0.54;
        const bDeck = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.56, 0.09, 0.56), balconyWoodMat);
        bDeck.position.set(0, balY, frontZ + 0.24);
        bGroup.add(bDeck);

        const bRail = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.56, 0.07, 0.08), balconyWoodMat);
        bRail.position.set(0, balY + 0.55, frontZ + 0.48);
        bGroup.add(bRail);

        const balHalf = b.w * 0.24;
        const balStep = Math.max(0.32, balHalf * 0.48);
        for (let rx = -balHalf; rx <= balHalf + 0.01; rx += balStep) {
          const bal = new THREE.Mesh(balconyBalGeo, balconyWoodMat);
          bal.position.set(rx, balY + 0.28, frontZ + 0.48);
          bGroup.add(bal);
        }

        const rugDrape = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.04), dhakaMat);
        rugDrape.position.set(bIdx % 2 === 0 ? -0.35 : 0.35, balY + 0.31, frontZ + 0.53);
        bGroup.add(rugDrape);

        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), marigoldMat);
        bloom.position.set(bIdx % 2 === 0 ? 0.65 : -0.65, balY + 0.14, frontZ + 0.36);
        bGroup.add(bloom);
      }

      // Nepali Rooftop Water Tank on alternating buildings
      if (bIdx % 2 === 0) {
        const tx = (bIdx % 4 === 0 ? -1 : 1) * Math.max(0.8, b.w * 0.26);
        const ty = b.h + 0.62;
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.76), tankStandMat);
        stand.position.set(tx, ty, -b.d * 0.18);
        bGroup.add(stand);
        const tank = new THREE.Mesh(tankGeo, tankMat);
        tank.position.set(tx, ty + 0.58, -b.d * 0.18);
        bGroup.add(tank);
        const cap = new THREE.Mesh(tankCapGeo, tankMat);
        cap.position.set(tx, ty + 1.11, -b.d * 0.18);
        bGroup.add(cap);
      }

      const signTex = makeSignTexture(
        `${b.nepaliName} · ${b.name}`,
        b.signBg,
        b.signFg,
        this.maxAniso
      );
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(b.w * 0.78, 0.54),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(0, 2.26, frontZ + 0.05);
      bGroup.add(sign);

      getChunkForCoord(b.x, b.z).add(bGroup);

      // Register building solid AABB obstacle
      const absSin = Math.abs(Math.sin(b.rotY));
      const halfX = (absSin > 0.7 ? b.d : b.w) * 0.5 + 0.14;
      const halfZ = (absSin > 0.7 ? b.w : b.d) * 0.5 + 0.14;
      this.buildingObstacles.push({
        minX: b.x - halfX,
        maxX: b.x + halfX,
        minZ: b.z - halfZ,
        maxZ: b.z + halfZ,
      });
    });

    // Also register the 4 existing North opposite buildings from NewariKhaja3DEngine
    for (const bx of [-8.9, -3.9, 4.1, 9.1]) {
      this.buildingObstacles.push({
        minX: bx - 2.25,
        maxX: bx + 2.25,
        minZ: -13.35,
        maxZ: -10.65,
      });
    }

    // 5. Iconic District Landmarks: Patan Chowk Mini Stupa & Swayambhu Peepal Chautari & Sajha Depot Shelter
    // 5a. Patan Chowk Stupa Plaza (x: 0, z: 30.8)
    const stupaGroup = new THREE.Group();
    stupaGroup.position.set(0, 0, 30.8);
    const brickPlinthMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 });
    const plinth1 = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.2, 0.35, 8), brickPlinthMat);
    plinth1.position.y = 0.175;
    stupaGroup.add(plinth1);
    const plinth2 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.62, 0.32, 8), brickPlinthMat);
    plinth2.position.y = 0.51;
    stupaGroup.add(plinth2);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 })
    );
    dome.position.y = 0.66;
    stupaGroup.add(dome);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.82,
      roughness: 0.25,
    });
    const harmika = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.55), goldMat);
    harmika.position.y = 1.9;
    stupaGroup.add(harmika);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 10), goldMat);
    spire.position.y = 2.55;
    stupaGroup.add(spire);
    this.enableShadows(stupaGroup);
    areaGroup.add(stupaGroup);
    this.buildingObstacles.push({ minX: -2.1, maxX: 2.1, minZ: 28.7, maxZ: 32.9 });
    // Tal Barahi Temple on Phewa Island (walkable around temple perimeter)
    this.buildingObstacles.push({ minX: -323.5, maxX: -320.5, minZ: 16.5, maxZ: 19.5 });

    // 5b. Chautari Peepal Park (x: -34.0, z: 30.6)
    const chautariGroup = new THREE.Group();
    chautariGroup.position.set(-34.0, 0, 30.6);
    const chautariBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 2.0, 0.44, 8),
      new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.88 })
    );
    chautariBase.position.y = 0.22;
    chautariGroup.add(chautariBase);
    const { group: peepalTree } = createRealisticTree('peepal', false, this.maxAniso);
    peepalTree.position.y = 0.42;
    peepalTree.scale.setScalar(1.25);
    chautariGroup.add(peepalTree);
    areaGroup.add(chautariGroup);
    this.buildingObstacles.push({ minX: -35.85, maxX: -32.15, minZ: 28.75, maxZ: 32.45 });

    // 5c. Sajha Depot Bus Bay Canopy (x: 34.0, z: 30.2)
    const depotGroup = new THREE.Group();
    depotGroup.position.set(34.0, 0, 29.0);
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      metalness: 0.45,
      roughness: 0.5,
    });
    for (const px of [-3.4, 3.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 3.1, 8), steelMat);
      post.position.set(px, 1.55, 0);
      depotGroup.add(post);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.16, 2.6), steelMat);
    canopy.position.set(0, 3.15, 0.8);
    depotGroup.add(canopy);
    areaGroup.add(depotGroup);

    // 5d. Dandakanda Ridge Viewpoint Terrace (x: 0, z: -49.2 overlooking Kathmandu Valley)
    const hillY = getSurfaceHeight(0, -49.2);
    const viewGroup = new THREE.Group();
    viewGroup.position.set(0, hillY, -49.2);
    const viewDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.42, 10), plazaMat);
    viewDeck.position.y = 0.21;
    viewGroup.add(viewDeck);
    const viewPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 3.6, 8), goldMat);
    viewPillar.position.set(0, 1.95, 0);
    viewGroup.add(viewPillar);
    const viewGajur = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 10), goldMat);
    viewGajur.position.set(0, 3.9, 0);
    viewGroup.add(viewGajur);
    const viewSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.62),
      new THREE.MeshBasicMaterial({
        map: makeSignTexture('डाँडाकाँडा भ्यू पोइन्ट', '#581c87', '#fef08a', this.maxAniso),
      })
    );
    viewSign.position.set(0, 2.35, 0.22);
    viewGroup.add(viewSign);
    areaGroup.add(viewGroup);
    this.buildingObstacles.push({ minX: -2.4, maxX: 2.4, minZ: -51.6, maxZ: -47.2 });

    // 6. Neighborhood Block Trees, Regional City Trees, Jungle Shoulder Trees & Instanced Streetlamps
    const districtTrees: [number, number, 'peepal' | 'blossom', boolean][] = [
      // Kathmandu Valley Trees
      [-17.2, 2.0, 'peepal', true],
      [17.2, 2.0, 'blossom', true],
      [-26.6, 13.0, 'blossom', true],
      [26.6, 13.0, 'peepal', true],
      [-17.4, 22.8, 'peepal', true],
      [17.4, 22.8, 'blossom', true],
      [-43.0, 24.5, 'blossom', true],
      [43.0, 24.5, 'peepal', true],
      // Solid Jungle Trees lining Nagarjun, Gokarna, Phulchoki & Dandakanda roads
      [-72.8, -14.0, 'peepal', false],
      [-83.2, 4.0, 'blossom', false],
      [-72.8, 28.0, 'peepal', false],
      [-83.2, 46.0, 'blossom', false],
      [-62.0, 52.6, 'peepal', false],
      [-28.0, 63.4, 'blossom', false],
      [28.0, 63.4, 'peepal', false],
      [62.0, 52.6, 'blossom', false],
      [72.8, -14.0, 'peepal', false],
      [83.2, 4.0, 'blossom', false],
      [72.8, 28.0, 'peepal', false],
      [83.2, 46.0, 'blossom', false],
      [-62.0, -39.0, 'blossom', false],
      [-26.0, -49.0, 'peepal', false],
      [26.0, -49.0, 'blossom', false],
      [62.0, -39.0, 'peepal', false],
      // Pokhara Lakeside Trees & Phewa Promenade
      [-282.5, 4.0, 'peepal', true],
      [-249.5, 4.0, 'blossom', true],
      [-282.5, 36.0, 'blossom', true],
      [-249.5, 36.0, 'peepal', true],
      [-282.5, 62.0, 'peepal', true],
      [-249.5, 62.0, 'blossom', true],
      [-294.5, -6.0, 'blossom', false],
      [-294.5, 40.0, 'peepal', false],
      // Bhaktapur Heritage Squares & Ring Greenery
      [256.0, 12.0, 'peepal', true],
      [288.0, 12.0, 'blossom', true],
      [256.0, 38.0, 'blossom', true],
      [288.0, 38.0, 'peepal', true],
      [304.0, 12.0, 'peepal', true],
      [304.0, 38.0, 'blossom', true],
      [256.0, 74.0, 'peepal', true],
      [304.0, 74.0, 'blossom', true],
      [351.0, 36.0, 'peepal', false],
      [241.0, 42.0, 'blossom', false],
      // Chitwan Sauraha & Rapti Riverbank Trees
      [-38.0, 174.0, 'peepal', true],
      [-8.0, 174.0, 'blossom', true],
      [8.0, 174.0, 'peepal', true],
      [38.0, 174.0, 'blossom', true],
      [-38.0, 206.0, 'blossom', true],
      [38.0, 206.0, 'peepal', true],
      [-55.0, 198.0, 'peepal', false],
      [-32.0, 227.5, 'blossom', false],
      [16.0, 227.5, 'peepal', false],
      // Nagarkot Hill Town Ridge Trees (y=7.5m)
      [85.0, -174.0, 'blossom', true],
      [125.0, -174.0, 'peepal', true],
      [141.0, -174.0, 'blossom', true],
      [164.0, -164.0, 'peepal', true],
      [96.0, -201.5, 'blossom', false],
      [162.0, -201.5, 'peepal', false],
      [110.0, -151.0, 'blossom', false],
      [158.0, -151.0, 'peepal', false],
    ];
    for (const [tx, tz, variant, withPlanter] of districtTrees) {
      const { group: t } = createRealisticTree(variant, withPlanter, this.maxAniso);
      const ty = getSurfaceHeight(tx, tz);
      t.position.set(tx, ty, tz);
      t.scale.setScalar(withPlanter ? 1.0 : 1.18);
      getChunkForCoord(tx, tz).add(t);
      if (!withPlanter) {
        this.buildingObstacles.push({ minX: tx - 0.55, maxX: tx + 0.55, minZ: tz - 0.55, maxZ: tz + 0.55 });
      }
    }

    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
    });
    const lampCoords: [number, number][] = [
      // Kathmandu Streetlamps
      [-18.0, 14.1],
      [18.0, 14.1],
      [-26.0, 14.1],
      [26.0, 14.1],
      [-18.0, 21.8],
      [18.0, 21.8],
      [-18.0, 34.1],
      [18.0, 34.1],
      [-24.0, -40.2],
      [24.0, -40.2],
      // Pokhara Lakeside Lamps
      [-283.8, -6.0],
      [-283.8, 12.5],
      [-283.8, 24.0],
      [-283.8, 42.0],
      [-283.8, 60.0],
      [-248.2, -6.0],
      [-248.2, 12.5],
      [-248.2, 24.0],
      [-248.2, 42.0],
      [-248.2, 60.0],
      // Bhaktapur Heritage Lamps
      [256.0, 14.0],
      [286.0, 14.0],
      [256.0, 22.0],
      [286.0, 22.0],
      [256.0, 53.8],
      [286.0, 53.8],
      [304.0, 14.0],
      [332.0, 14.0],
      [304.0, 53.8],
      [332.0, 53.8],
      // Chitwan Sauraha Lamps
      [-36.0, 188.0],
      [-10.0, 188.0],
      [10.0, 188.0],
      [36.0, 188.0],
      [-36.0, 196.0],
      [-10.0, 196.0],
      [10.0, 196.0],
      [36.0, 196.0],
      [-12.0, 216.2],
      [12.0, 216.2],
      // Nagarkot Hill Town Lamps
      [88.0, -190.0],
      [118.0, -190.0],
      [142.0, -190.0],
      [166.0, -190.0],
      [88.0, -162.0],
      [118.0, -162.0],
      [142.0, -162.0],
      [166.0, -162.0],
    ];
    const poleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.06, 0.08, 4.2, 8),
      lampPoleMat,
      lampCoords.length
    );
    const bulbInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      lampBulbMat,
      lampCoords.length
    );
    const lampDummy = new THREE.Object3D();
    lampCoords.forEach(([lx, lz], idx) => {
      const ly = getSurfaceHeight(lx, lz);
      lampDummy.position.set(lx, ly + 2.1, lz);
      lampDummy.updateMatrix();
      poleInst.setMatrixAt(idx, lampDummy.matrix);
      lampDummy.position.set(lx, ly + 4.25, lz);
      lampDummy.updateMatrix();
      bulbInst.setMatrixAt(idx, lampDummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    areaGroup.add(poleInst, bulbInst);

    // 6a. Regional Colorful Street-Spanning Nepali Prayer Flags (Lungta)
    const regionalFlagMats = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xeab308].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, side: THREE.DoubleSide })
    );
    const regionalFlagGeo = new THREE.PlaneGeometry(0.32, 0.38);
    const regionalRopeMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
    const regionalSwags: [number, number, number, number, number][] = [
      // [x1, z1, x2, z2, flagCount]
      [-283.8, 12.5, -248.2, 12.5, 16], // Pokhara Lakeside Chowk
      [-283.8, 24.0, -248.2, 24.0, 16],
      [256.0, 14.0, 286.0, 14.0, 16], // Bhaktapur Durbar Square
      [286.0, 22.0, 304.0, 22.0, 14], // Nyatapola Crossing
      [-10.0, 188.0, 10.0, 188.0, 14], // Chitwan Tharu Chowk
      [-10.0, 196.0, 10.0, 196.0, 14],
      [88.0, -190.0, 118.0, -190.0, 16], // Nagarkot Sunrise Plaza
      [88.0, -162.0, 118.0, -162.0, 16],
    ];
    regionalSwags.forEach(([x1, z1, x2, z2, count], sIdx) => {
      const y1 = getSurfaceHeight(x1, z1) + 4.15;
      const y2 = getSurfaceHeight(x2, z2) + 4.15;
      const sPt = new THREE.Vector3(x1, y1, z1);
      const ePt = new THREE.Vector3(x2, y2, z2);
      const mid = new THREE.Vector3().addVectors(sPt, ePt).multiplyScalar(0.5);
      mid.y -= 0.72;
      const curve = new THREE.QuadraticBezierCurve3(sPt, mid, ePt);
      const swagChunk = getChunkForCoord((x1 + x2) * 0.5, (z1 + z2) * 0.5);
      swagChunk.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.012, 4, false), regionalRopeMat));
      for (let f = 1; f <= count; f++) {
        const pt = curve.getPoint(f / (count + 1));
        const flag = new THREE.Mesh(
          regionalFlagGeo,
          regionalFlagMats[(f + sIdx) % regionalFlagMats.length]
        );
        flag.position.set(pt.x, pt.y - 0.19, pt.z);
        swagChunk.add(flag);
      }
    });

    // 6b. Tribhuvan International Airport District (East Plateau x: 100..160, z: -10..46)
    const airportGroup = new THREE.Group();
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.06 });
    const runwayMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.08 });
    const markingWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const markingYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.52 });
    const glassBlueMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.14,
      metalness: 0.65,
    });
    const terminalWallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
    const hangarSteelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.48, metalness: 0.52 });

    // Concrete Apron & Twin Taxiways bridging Apron to Runway 02/20
    const apronMesh = new THREE.Mesh(new THREE.BoxGeometry(26.0, 0.06, 55.0), apronMat);
    apronMesh.position.set(125.0, -0.025, 18.0);
    apronMesh.receiveShadow = !this.isSoftwareGl;
    airportGroup.add(apronMesh);

    for (const tz of [-4.0, 40.0]) {
      const taxiConnector = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.065, 6.2), apronMat);
      taxiConnector.position.set(139.0, -0.02, tz);
      taxiConnector.receiveShadow = !this.isSoftwareGl;
      airportGroup.add(taxiConnector);

      const taxiLine = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 0.22), markingYellowMat);
      taxiLine.rotation.x = -Math.PI / 2;
      taxiLine.position.set(139.0, 0.015, tz);
      airportGroup.add(taxiLine);
    }

    // Apron Yellow Lead-in Line & Helipad (H)
    const apronTaxiGuide = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 44.0), markingYellowMat);
    apronTaxiGuide.rotation.x = -Math.PI / 2;
    apronTaxiGuide.position.set(133.5, 0.012, 18.0);
    airportGroup.add(apronTaxiGuide);

    const heliRing = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.15, 24), markingYellowMat);
    heliRing.rotation.x = -Math.PI / 2;
    heliRing.position.set(123.5, 0.014, 31.0);
    airportGroup.add(heliRing);
    for (const bar of [
      [-0.85, 0, 0.34, 2.2],
      [0.85, 0, 0.34, 2.2],
      [0, 0, 1.7, 0.34],
    ]) {
      const hBar = new THREE.Mesh(new THREE.PlaneGeometry(bar[2], bar[3]), markingWhiteMat);
      hBar.rotation.x = -Math.PI / 2;
      hBar.position.set(123.5 + bar[0], 0.016, 31.0 + bar[1]);
      airportGroup.add(hBar);
    }

    // Runway 02/20 (56m x 12m paved strip at x = 145.0, z = -10..46)
    const runwayMesh = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.08, 56.0), runwayMat);
    runwayMesh.position.set(145.0, -0.025, 18.0);
    runwayMesh.receiveShadow = !this.isSoftwareGl;
    airportGroup.add(runwayMesh);

    // Threshold Piano Keys & Runway Numbers (20 North / 02 South)
    for (const endZ of [-8.4, 44.4]) {
      for (let k = -4; k <= 4; k++) {
        if (k === 0) continue;
        const piano = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.4), markingWhiteMat);
        piano.rotation.x = -Math.PI / 2;
        piano.position.set(145.0 + k * 1.15, 0.018, endZ);
        airportGroup.add(piano);
      }
    }
    const rwyNorthSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.1),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('RWY 20', '#1e293b', '#f8fafc', this.maxAniso) })
    );
    rwyNorthSign.rotation.x = -Math.PI / 2;
    rwyNorthSign.position.set(145.0, 0.019, -4.6);
    airportGroup.add(rwyNorthSign);

    const rwySouthSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.1),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('RWY 02', '#1e293b', '#f8fafc', this.maxAniso) })
    );
    rwySouthSign.rotation.x = -Math.PI / 2;
    rwySouthSign.position.set(145.0, 0.019, 40.6);
    airportGroup.add(rwySouthSign);

    // Instanced Runway Centerline Dashes & Glowing Edge Lights
    const clDashGeo = new THREE.PlaneGeometry(0.38, 2.4);
    clDashGeo.rotateX(-Math.PI / 2);
    const clDashes = new THREE.InstancedMesh(clDashGeo, markingWhiteMat, 11);
    const rwyDummy = new THREE.Object3D();
    for (let d = 0; d < 11; d++) {
      rwyDummy.position.set(145.0, 0.018, -1.5 + d * 3.9);
      rwyDummy.updateMatrix();
      clDashes.setMatrixAt(d, rwyDummy.matrix);
    }
    clDashes.instanceMatrix.needsUpdate = true;
    clDashes.computeBoundingSphere();
    airportGroup.add(clDashes);

    const rwyLightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfde047,
      emissiveIntensity: 2.2,
    });
    const rwyLightGeo = new THREE.SphereGeometry(0.14, 8, 6);
    const rwyLightInst = new THREE.InstancedMesh(rwyLightGeo, rwyLightMat, 26);
    let lIdx = 0;
    for (let row = 0; row < 13; row++) {
      const lz = -9.0 + row * 4.5;
      for (const lx of [139.2, 150.8]) {
        rwyDummy.position.set(lx, 0.14, lz);
        rwyDummy.updateMatrix();
        rwyLightInst.setMatrixAt(lIdx++, rwyDummy.matrix);
      }
    }
    rwyLightInst.instanceMatrix.needsUpdate = true;
    rwyLightInst.computeBoundingSphere();
    airportGroup.add(rwyLightInst);

    // Tribhuvan Airport Main Terminal Building (x: 107.0, z: 14.0)
    const terminalGroup = new THREE.Group();
    terminalGroup.position.set(107.0, 0, 14.0);
    const termCore = new THREE.Mesh(new THREE.BoxGeometry(8.2, 5.4, 21.6), terminalWallMat);
    termCore.position.y = 2.7;
    terminalGroup.add(termCore);
    const termBrickBand = new THREE.Mesh(
      new THREE.BoxGeometry(8.35, 1.35, 21.75),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.78 })
    );
    termBrickBand.position.y = 0.68;
    terminalGroup.add(termBrickBand);
    const termGlass = new THREE.Mesh(new THREE.BoxGeometry(8.32, 2.8, 19.8), glassBlueMat);
    termGlass.position.y = 3.1;
    terminalGroup.add(termGlass);
    const termRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.34, 23.0), hangarSteelMat);
    termRoof.position.set(0.3, 5.55, 0);
    terminalGroup.add(termRoof);
    const termCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 15.0), hangarSteelMat);
    termCanopy.position.set(-4.8, 3.1, 0);
    terminalGroup.add(termCanopy);

    const termSignTex = makeSignTexture(
      'त्रिभुवन अन्तर्राष्ट्रिय विमानस्थल · TRIBHUVAN AIRPORT',
      '#0f172a',
      '#fde047',
      this.maxAniso
    );
    for (const side of [-1, 1]) {
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(14.0, 1.05),
        new THREE.MeshBasicMaterial({ map: termSignTex })
      );
      signMesh.position.set(side * 4.22, 4.95, 0);
      signMesh.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      terminalGroup.add(signMesh);
    }
    this.enableShadows(terminalGroup);
    airportGroup.add(terminalGroup);
    this.buildingObstacles.push({ minX: 102.6, maxX: 111.4, minZ: 2.8, maxZ: 25.2 });

    // ATC Control Tower (x: 109.0, z: -3.8)
    const atcGroup = new THREE.Group();
    atcGroup.position.set(109.0, 0, -3.8);
    const atcBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 4.2), terminalWallMat);
    atcBase.position.y = 1.3;
    atcGroup.add(atcBase);
    const atcShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 9.0, 8), terminalWallMat);
    atcShaft.position.y = 6.9;
    atcGroup.add(atcShaft);
    const atcBalcony = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.2, 0.45, 8), hangarSteelMat);
    atcBalcony.position.y = 11.45;
    atcGroup.add(atcBalcony);
    const atcCab = new THREE.Mesh(
      new THREE.CylinderGeometry(2.45, 2.05, 1.85, 8),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.16, metalness: 0.55 })
    );
    atcCab.position.y = 12.6;
    atcGroup.add(atcCab);
    const atcRoof = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.55, 0.3, 8), hangarSteelMat);
    atcRoof.position.y = 13.65;
    atcGroup.add(atcRoof);

    const radarPivot = new THREE.Group();
    radarPivot.position.set(0, 14.25, 0);
    const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.85, 6), hangarSteelMat);
    radarPivot.add(radarMast);
    const radarBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.28, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.5 })
    );
    radarBar.position.y = 0.35;
    radarPivot.add(radarBar);
    atcGroup.add(radarPivot);
    this.airportRadar = radarPivot;

    const atcBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 })
    );
    atcBeacon.position.set(0, 15.0, 0);
    atcGroup.add(atcBeacon);
    this.airportBeacon = atcBeacon;

    this.enableShadows(atcGroup);
    airportGroup.add(atcGroup);
    this.buildingObstacles.push({ minX: 106.7, maxX: 111.3, minZ: -6.1, maxZ: -1.5 });

    // Aviation Hangar Bay (x: 113.5, z: 36.5)
    const hangarGroup = new THREE.Group();
    hangarGroup.position.set(113.5, 0, 36.5);
    const hangarWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.4, 10.6), hangarSteelMat);
    hangarWallBack.position.set(-5.4, 2.2, 0);
    hangarGroup.add(hangarWallBack);
    for (const sideZ of [-5.2, 5.2]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(11.0, 4.4, 0.36), hangarSteelMat);
      sideWall.position.set(0, 2.2, sideZ);
      hangarGroup.add(sideWall);
    }
    const hangarVault = new THREE.Mesh(
      new THREE.CylinderGeometry(5.4, 5.4, 11.2, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.55 })
    );
    hangarVault.rotation.z = Math.PI / 2;
    hangarVault.rotation.y = Math.PI / 2;
    hangarVault.position.set(0, 4.35, 0);
    hangarGroup.add(hangarVault);
    const hangarSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 0.72),
      new THREE.MeshBasicMaterial({
        map: makeSignTexture('नेपाल वायुसेवा ह्याङ्गर · HANGAR 01', '#1e3a8a', '#f8fafc', this.maxAniso),
      })
    );
    hangarSign.rotation.y = Math.PI / 2;
    hangarSign.position.set(5.6, 5.2, 0);
    hangarGroup.add(hangarSign);
    this.enableShadows(hangarGroup);
    airportGroup.add(hangarGroup);
    this.buildingObstacles.push({ minX: 107.5, maxX: 119.5, minZ: 30.8, maxZ: 42.2 });

    // Airport Windsock Pole (x: 135.5, z: 4.0)
    const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8), terminalWallMat);
    sockPole.position.set(135.5, 2.2, 4.0);
    airportGroup.add(sockPole);
    const windsockPivot = new THREE.Group();
    windsockPivot.position.set(135.5, 4.35, 4.0);
    const sockMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    const sockCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 10, 1, true), sockMat);
    sockCone.rotation.z = -Math.PI / 2;
    sockCone.position.x = 0.72;
    windsockPivot.add(sockCone);
    airportGroup.add(windsockPivot);
    this.airportWindsock = windsockPivot;

    airportChunk.add(airportGroup);

    // 6c. Regional City Airstrips & Helipads (Pokhara, Bhaktapur, Chitwan Bharatpur, Nagarkot)
    const addRegionalHelipad = (hx: number, hz: number) => {
      const hy = getSurfaceHeight(hx, hz);
      const padChunk = getChunkForCoord(hx, hz);
      const padBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.08, 24), apronMat);
      padBase.position.set(hx, hy - 0.02, hz);
      padBase.receiveShadow = !this.isSoftwareGl;
      padChunk.add(padBase);

      const hRing = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.05, 24), markingYellowMat);
      hRing.rotation.x = -Math.PI / 2;
      hRing.position.set(hx, hy + 0.025, hz);
      padChunk.add(hRing);

      for (const [bx, bz, bw, bd] of [
        [-0.85, 0, 0.34, 2.2],
        [0.85, 0, 0.34, 2.2],
        [0, 0, 1.7, 0.34],
      ]) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), markingWhiteMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(hx + bx, hy + 0.03, hz + bz);
        padChunk.add(bar);
      }
    };

    // Pokhara Lakeside Airstrip (N-S 26m x 8m strip at x=-220, z=36) & Helipad (-232, 36)
    const pkrApron = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.06, 28.0), apronMat);
    pkrApron.position.set(-226.0, -0.025, 36.0);
    pkrApron.receiveShadow = !this.isSoftwareGl;
    pokharaChunk.add(pkrApron);

    const pkrRunway = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 26.0), runwayMat);
    pkrRunway.position.set(-220.0, -0.015, 36.0);
    pkrRunway.receiveShadow = !this.isSoftwareGl;
    pokharaChunk.add(pkrRunway);
    for (let d = 0; d < 5; d++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 2.2), markingWhiteMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(-220.0, 0.03, 27.0 + d * 4.5);
      pokharaChunk.add(dash);
    }
    addRegionalHelipad(-232.0, 36.0);

    // Bhaktapur Helipad (x=334, z=26)
    addRegionalHelipad(334.0, 26.0);

    // Bharatpur / Chitwan Airstrip (E-W 28m x 10m strip at x=68, z=205) & Helipad (56, 180)
    const ctwApron = new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.06, 14.0), apronMat);
    ctwApron.position.set(68.0, -0.025, 205.0);
    ctwApron.receiveShadow = !this.isSoftwareGl;
    chitwanChunk.add(ctwApron);

    const ctwRunway = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.08, 10.0), runwayMat);
    ctwRunway.position.set(68.0, -0.015, 205.0);
    ctwRunway.receiveShadow = !this.isSoftwareGl;
    chitwanChunk.add(ctwRunway);
    for (let d = 0; d < 5; d++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.34), markingWhiteMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(57.0 + d * 5.5, 0.03, 205.0);
      chitwanChunk.add(dash);
    }
    addRegionalHelipad(56.0, 180.0);

    // Nagarkot Mountain Helipad (x=173, z=-178 on 7.5m ridge plateau)
    addRegionalHelipad(173.0, -178.0);

    // 7. Parked Vehicles Across Kathmandu, Police Office, Airport & Regional Cities
    this.spawnStaticVehicle('parked_police_office_1', 'police_car', 15.1, 13.45, Math.PI);
    this.spawnStaticVehicle('parked_police_office_2', 'police_car', 8.5, 13.45, 0);
    this.spawnStaticVehicle('parked_bakery_scooter', 'scooter', -31.5, -1.0, 0.15);
    this.spawnStaticVehicle('parked_motors_car', 'car', -39.0, -9.6, Math.PI);
    this.spawnStaticVehicle('parked_dandakanda_car', 'car', -5.4, -40.5, 0.12);
    this.spawnStaticVehicle('parked_boudha_bike', 'motorbike', 25.8, 7.2, -Math.PI / 2);
    this.spawnStaticVehicle('parked_chowk_tempo', 'safa_tempo', -7.5, 22.0, 0.08);
    this.spawnStaticVehicle('parked_depot_bus', 'sajha_bus', 34.0, 32.2, 0.0);
    this.spawnStaticVehicle('parked_airport_plane_1', 'plane', 123.0, 11.0, 0.0);
    this.spawnStaticVehicle('parked_runway_plane_2', 'plane', 145.0, 39.0, Math.PI / 2);
    this.spawnStaticVehicle('parked_airport_helicopter', 'helicopter', 123.5, 31.0, Math.PI * 0.75);

    // Regional Parked Planes, Helicopters, Police Cars, Ground Vehicles & Phewa Lake Boats
    this.spawnStaticVehicle('parked_pokhara_plane', 'plane', -220.0, 29.0, Math.PI / 2);
    this.spawnStaticVehicle('parked_pokhara_heli', 'helicopter', -232.0, 36.0, 0.0);
    this.spawnStaticVehicle('parked_pkr_police_1', 'police_car', -282.0, 10.8, 0.0);
    this.spawnStaticVehicle('parked_pokhara_car', 'car', -274.0, 10.0, 0.0);
    this.spawnStaticVehicle('parked_pokhara_scooter', 'scooter', -260.0, 6.0, Math.PI);
    this.spawnStaticVehicle('parked_pkr_bus', 'sajha_bus', -226.0, 59.0, 0.0);
    this.spawnStaticVehicle('parked_pkr_tempo', 'safa_tempo', -266.0, 49.4, Math.PI);
    this.spawnStaticVehicle('parked_pkr_bike', 'motorbike', -256.5, 13.2, -Math.PI / 2);
    this.spawnStaticVehicle('parked_phewa_boat_1', 'boat', -301.2, 14.9, Math.PI * 0.92, 0x0284c7);
    this.spawnStaticVehicle('parked_phewa_boat_2', 'boat', -301.8, 21.1, -Math.PI * 0.88, 0xf59e0b);
    this.spawnStaticVehicle('parked_phewa_boat_3', 'boat', -306.0, 18.0, Math.PI, 0xdc2626);
    this.spawnStaticVehicle('parked_phewa_boat_4', 'boat', -302.5, 6.5, Math.PI * 0.78, 0x059669);
    this.spawnStaticVehicle('parked_phewa_boat_5', 'boat', -313.8, 14.8, 0.28, 0x7c3aed);

    this.spawnStaticVehicle('parked_bhaktapur_heli', 'helicopter', 334.0, 26.0, Math.PI);
    this.spawnStaticVehicle('parked_bkt_police_1', 'police_car', 265.4, 12.2, 0.0);
    this.spawnStaticVehicle('parked_bhaktapur_car', 'car', 272.0, 22.5, 0.0);
    this.spawnStaticVehicle('parked_bhaktapur_bus', 'sajha_bus', 284.0, 62.5, 0.0);
    this.spawnStaticVehicle('parked_bkt_scooter', 'scooter', 283.0, 22.6, Math.PI);
    this.spawnStaticVehicle('parked_bkt_bike', 'motorbike', 318.0, 13.4, -Math.PI / 2);
    this.spawnStaticVehicle('parked_bkt_bus_2', 'sajha_bus', 324.0, 62.6, 0.0);

    this.spawnStaticVehicle('parked_chitwan_plane', 'plane', 60.0, 205.0, 0.0);
    this.spawnStaticVehicle('parked_chitwan_heli', 'helicopter', 56.0, 180.0, -Math.PI / 2);
    this.spawnStaticVehicle('parked_ctw_police_1', 'police_car', -30.5, 185.6, 0.0);
    this.spawnStaticVehicle('parked_chitwan_car', 'car', -18.0, 187.5, 0.0);
    this.spawnStaticVehicle('parked_chitwan_tempo', 'safa_tempo', 18.0, 196.5, Math.PI);
    this.spawnStaticVehicle('parked_ctw_car_2', 'car', 24.0, 180.5, 0.0);
    this.spawnStaticVehicle('parked_ctw_bike', 'motorbike', -12.5, 197.2, Math.PI);
    this.spawnStaticVehicle('parked_ctw_bus', 'sajha_bus', -34.0, 156.2, 0.0);

    this.spawnStaticVehicle('parked_nagarkot_heli', 'helicopter', 173.0, -178.0, Math.PI);
    this.spawnStaticVehicle('parked_ngk_police_1', 'police_car', 97.6, -164.5, 0.0);
    this.spawnStaticVehicle('parked_nagarkot_car', 'car', 104.0, -189.0, 0.0);
    this.spawnStaticVehicle('parked_ngk_bike', 'motorbike', 116.0, -162.4, Math.PI / 2);
    this.spawnStaticVehicle('parked_ngk_scooter', 'scooter', 158.0, -171.2, 0.0);

    // 8. Live Cruising Traffic Across City Grid, Highways & Regional Cities
    this.spawnAreaTrafficVehicle('traffic_patan_tempo', 'safa_tempo', 'x', -24, 19.6, 3.2, -74, 74);
    this.spawnAreaTrafficVehicle('traffic_patan_car', 'car', 'x', 18, 16.4, -4.1, -74, 74);
    this.spawnAreaTrafficVehicle('traffic_ring_scooter', 'scooter', 'x', -14, 39.6, 2.9, -74, 74);
    this.spawnAreaTrafficVehicle('traffic_ring_bus', 'sajha_bus', 'x', 26, 36.4, -2.5, -74, 74);
    this.spawnAreaTrafficVehicle('traffic_dandakanda_car', 'car', 'x', -22, -42.5, 3.8, -74, 74);
    this.spawnAreaTrafficVehicle('traffic_phulchoki_tempo', 'safa_tempo', 'x', 18, 59.5, -3.1, -74, 74);
    this.spawnAreaTrafficVehicle('traffic_basantapur_bike', 'motorbike', 'z', -23.4, 8.0, 3.3, -7.5, 40.5);
    this.spawnAreaTrafficVehicle('traffic_boudha_scooter', 'scooter', 'z', 23.4, 24.0, -2.8, -7.5, 40.5);
    this.spawnAreaTrafficVehicle('traffic_swayambhu_bridge_bus', 'sajha_bus', 'z', -44.4, -28.0, 2.6, -42, 56);
    this.spawnAreaTrafficVehicle('traffic_bhaktapur_bridge_car', 'car', 'z', 47.6, -24.0, -3.5, -42, 56);
    this.spawnAreaTrafficVehicle('traffic_airport_car', 'car', 'z', 97.2, 6.0, 3.6, -6.0, 38.0);
    // Inter-City Highways & Regional City Traffic
    this.spawnAreaTrafficVehicle('traffic_prithvi_bus', 'sajha_bus', 'x', -160, 19.6, -5.2, -286, -84);
    this.spawnAreaTrafficVehicle('traffic_pokhara_scooter', 'scooter', 'z', -286.4, 10.0, 3.3, -20, 58);
    this.spawnAreaTrafficVehicle('traffic_pokhara_lakeside_car', 'car', 'z', -289.6, 20.0, -3.8, -22, 62);
    this.spawnAreaTrafficVehicle('traffic_pokhara_seti_bus', 'sajha_bus', 'z', -242.4, 10.0, 3.0, -22, 62);
    this.spawnAreaTrafficVehicle('traffic_pokhara_hallan_tempo', 'safa_tempo', 'x', -266.0, 55.6, -3.1, -288, -210);
    this.spawnAreaTrafficVehicle('traffic_araniko_car', 'car', 'x', 180, 59.5, 5.5, 86, 344);
    this.spawnAreaTrafficVehicle('traffic_bhaktapur_tempo', 'safa_tempo', 'x', 290, 19.6, -3.2, 248, 344);
    this.spawnAreaTrafficVehicle('traffic_bhaktapur_durbar_car', 'car', 'x', 310.0, 16.4, 4.0, 248, 344);
    this.spawnAreaTrafficVehicle('traffic_bhaktapur_nyatapola_scooter', 'scooter', 'z', 293.4, 42.0, 3.1, 8, 102);
    this.spawnAreaTrafficVehicle('traffic_bhaktapur_surya_bus', 'sajha_bus', 'x', 280.0, 97.6, -2.9, 248, 344);
    this.spawnAreaTrafficVehicle('traffic_chitwan_highway_car', 'car', 'z', -44.4, 130.0, 5.4, 66, 218);
    this.spawnAreaTrafficVehicle('traffic_chitwan_bus', 'sajha_bus', 'x', 10, 193.6, -3.6, -58, 78);
    this.spawnAreaTrafficVehicle('traffic_chitwan_east_car', 'car', 'z', 44.4, 140.0, -4.8, 66, 218);
    this.spawnAreaTrafficVehicle('traffic_chitwan_safari_tempo', 'safa_tempo', 'x', -18.0, 190.4, 3.1, -56, 76);
    this.spawnAreaTrafficVehicle('traffic_chitwan_rapti_scooter', 'scooter', 'x', 12.0, 221.4, -3.2, -56, 76);
    this.spawnAreaTrafficVehicle('traffic_nagarkot_highway_car', 'car', 'z', 79.5, -120.0, -4.6, -190, -52);
    this.spawnAreaTrafficVehicle('traffic_nagarkot_sunrise_car', 'car', 'x', 115.0, -192.4, 3.4, 82, 184);
    this.spawnAreaTrafficVehicle('traffic_nagarkot_ridge_tempo', 'safa_tempo', 'x', 145.0, -159.4, -2.9, 82, 184);

    // 9. Extra District & Regional City Sidewalk Pedestrians
    this.spawnPatrolNpc('dist_ped_0', 'college_didi', -12.0, 13.8, 'x', -18, 6.2, 1.0, 0.5);
    this.spawnPatrolNpc('dist_ped_1', 'local_sahuji', 10.5, 21.55, 'x', -18, 18, -0.95, 1.4);
    this.spawnPatrolNpc('dist_ped_2', 'doctor_didi', -34.0, 13.8, 'x', -41.5, -26.5, 1.05, 2.1);
    this.spawnPatrolNpc('dist_ped_3', 'mountain_trekker', 34.0, 13.8, 'x', 26.5, 41.5, -0.95, 3.0);
    this.spawnPatrolNpc('dist_ped_4', 'festive_aama', -18.2, 6.0, 'z', 2.0, 13.5, 0.9, 1.1);
    this.spawnPatrolNpc('dist_ped_5', 'sarangi_artist', 18.2, 29.0, 'z', 22.5, 33.8, -0.95, 2.4);
    this.spawnPatrolNpc('hill_ped_trekker', 'mountain_trekker', -6.0, -47.0, 'x', -22, 22, 0.9, 1.6);
    // Pokhara Lakeside Pedestrians
    this.spawnPatrolNpc('pokhara_ped_0', 'mountain_trekker', -268.0, 14.2, 'x', -284, -248, 1.0, 0.8);
    this.spawnPatrolNpc('pokhara_ped_1', 'college_didi', -265.0, 22.8, 'x', -282, -249, -0.95, 1.4);
    this.spawnPatrolNpc('pokhara_ped_2', 'local_sahuji', -266.0, 49.8, 'x', -282, -249, 0.92, 2.2);
    this.spawnPatrolNpc('pokhara_ped_3', 'sarangi_artist', -283.4, 24.0, 'z', -12, 48, 0.88, 0.4);
    this.spawnPatrolNpc('pokhara_ped_4', 'doctor_didi', -226.0, -13.6, 'x', -238, -214, -1.0, 2.8);
    // Bhaktapur Heritage Pedestrians
    this.spawnPatrolNpc('bhaktapur_ped_0', 'festive_aama', 280.0, 22.0, 'x', 252, 316, 0.95, 1.2);
    this.spawnPatrolNpc('bhaktapur_ped_1', 'sarangi_artist', 265.0, 13.8, 'x', 252, 290, -0.9, 0.6);
    this.spawnPatrolNpc('bhaktapur_ped_2', 'local_sahuji', 314.0, 22.2, 'x', 300, 338, 1.0, 1.9);
    this.spawnPatrolNpc('bhaktapur_ped_3', 'college_didi', 290.6, 40.0, 'z', 24, 52, -0.95, 2.5);
    this.spawnPatrolNpc('bhaktapur_ped_4', 'office_kanchha', 272.0, 62.5, 'x', 252, 290, 0.92, 0.3);
    // Chitwan Sauraha Pedestrians
    this.spawnPatrolNpc('chitwan_ped_0', 'local_sahuji', 0.0, 188.0, 'x', -36, 36, -1.0, 2.0);
    this.spawnPatrolNpc('chitwan_ped_1', 'mountain_trekker', 20.0, 187.6, 'x', 6, 40, 0.95, 0.7);
    this.spawnPatrolNpc('chitwan_ped_2', 'festive_aama', -20.0, 196.6, 'x', -40, -6, -0.9, 1.5);
    this.spawnPatrolNpc('chitwan_ped_3', 'doctor_didi', 24.0, 157.8, 'x', 8, 40, 1.0, 2.3);
    this.spawnPatrolNpc('chitwan_ped_4', 'college_didi', -4.2, 178.0, 'z', 166, 188, 0.92, 1.1);
    // Nagarkot Hill Town Pedestrians
    this.spawnPatrolNpc('nagarkot_ped_0', 'college_didi', 118.0, -190.0, 'x', 86, 152, 0.9, 1.5);
    this.spawnPatrolNpc('nagarkot_ped_1', 'mountain_trekker', 148.0, -189.8, 'x', 136, 178, -0.9, 0.9);
    this.spawnPatrolNpc('nagarkot_ped_2', 'festive_aama', 106.0, -161.8, 'x', 84, 126, 0.92, 1.8);
    this.spawnPatrolNpc('nagarkot_ped_3', 'sarangi_artist', 136.0, -176.0, 'z', -188, -164, 0.85, 2.4);

    // 10. Enterable Detailed Nepali Bank Buildings (Lobby, Vault, Gold Bars, Money Stacks & Guards)
    const sharedBankAssets = createSharedBankAssets(this.maxAniso);
    for (const bankSpec of AREA_BANKS) {
      const groundY = getSurfaceHeight(bankSpec.centerX, bankSpec.centerZ);
      const bankInst = createBankBuilding(
        bankSpec,
        groundY,
        this.maxAniso,
        this.isSoftwareGl,
        sharedBankAssets
      );
      this.scene.add(bankInst.group);
      this.bankInstances.push(bankInst);

      // Station uniformed armed Bank Security Guards outside entrance / lobby
      const guardOffsets: [number, number][] =
        bankSpec.guardCount >= 2 ? [[-1.95, 4.1], [1.95, 4.1]] : [[1.95, 4.1]];
      guardOffsets.forEach(([lx, lz], gIdx) => {
        const gw = bankLocalToWorld(bankSpec, lx, lz);
        const gy = getSurfaceHeight(gw.x, gw.z);
        const heldWeapon: PickupWeaponId =
          bankSpec.guardCount >= 2 ? (gIdx === 0 ? 'khukuri' : 'gun') : 'gun';
        const rig = createPoliceOfficerMesh(this.maxAniso, heldWeapon);
        rig.group.position.set(gw.x, gy, gw.z);
        rig.group.rotation.y = bankSpec.rotY;
        rig.group.visible = true;
        this.enableShadows(rig.group);
        this.scene.add(rig.group);
        this.bonusObjects.push(rig.group);
        this.npcs.push({
          id: `bank_guard_${bankSpec.id}_${gIdx}`,
          rig,
          x: gw.x,
          y: gy,
          z: gw.z,
          rotY: bankSpec.rotY,
          patrolAxis: 'x',
          patrolMin: -400,
          patrolMax: 420,
          baseSpeed: 0,
          patrolCoord: gw.z,
          stridePhase: 0,
          hp: 95,
          maxHp: 95,
          vx: 0,
          vz: 0,
          stunTimer: 0,
          koTimer: 0,
          angryTimer: 0,
          neuCooldown: 0,
          calmWalkTimer: 0,
          isDead: false,
          attackCooldown: 0,
          swingTimer: 0,
          bumpCooldown: 0,
          fallTimer: 0,
          bumpCount: 0,
          payoutAwarded: false,
          isEjectedTemp: false,
          isPolice: true,
          heldWeapon,
          dropSpawned: false,
          stationGuard: true,
          bankId: bankSpec.id,
          homeX: gw.x,
          homeZ: gw.z,
          homeRotY: bankSpec.rotY,
          visible: true,
        });
      });
    }

    // 11. Enterable Detailed Weapon Shops (Armory Wall Racks, Glass Counter, Armorer & Buying)
    const sharedWeaponShopAssets = createSharedWeaponShopAssets(this.maxAniso);
    for (const shopSpec of AREA_WEAPON_SHOPS) {
      const groundY = getSurfaceHeight(shopSpec.centerX, shopSpec.centerZ);
      const shopInst = createWeaponShopBuilding(
        shopSpec,
        groundY,
        this.maxAniso,
        this.isSoftwareGl,
        sharedWeaponShopAssets
      );
      this.scene.add(shopInst.group);
      this.weaponShopInstances.push(shopInst);
    }
  }

  private enableShadows(obj: THREE.Object3D) {
    if (this.isSoftwareGl) return;
    obj.traverse((ch) => {
      if (ch instanceof THREE.Mesh && !ch.userData?.noShadow) {
        const mat = ch.material;
        if (mat instanceof THREE.MeshBasicMaterial) return;
        const isTransparent = !Array.isArray(mat) && Boolean(mat?.transparent);
        ch.castShadow = !isTransparent;
        ch.receiveShadow = true;
      }
    });
  }

  public applyPerformanceSettings(
    density: CrowdDensityLevel,
    steeringSensitivity: number,
    drawDistance?: DrawDistanceLevel
  ) {
    this.steeringSensitivity = THREE.MathUtils.clamp(steeringSensitivity, 0.5, 1.8);
    const nextDraw = drawDistance ?? this.drawDistanceLevel;
    const densityChanged = this.activeDensity !== density;
    const drawChanged = this.drawDistanceLevel !== nextDraw;
    if (!densityChanged && !drawChanged) return;
    this.activeDensity = density;
    this.drawDistanceLevel = nextDraw;
    this.updateProximityCulling(true);

    if (densityChanged) {
      const maxBirds = density === 'low' ? 4 : density === 'normal' ? 8 : this.skyBirds.length;
      for (let i = 0; i < this.skyBirds.length; i++) {
        this.skyBirds[i].group.visible = i < maxBirds;
      }
    }
  }

  private updateProximityCulling(force = false) {
    const focusX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
    const focusZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
    if (!force && Math.hypot(focusX - this.lastCullX, focusZ - this.lastCullZ) < 6.0) {
      return;
    }
    this.lastCullX = focusX;
    this.lastCullZ = focusZ;

    const airborne =
      this.drivingVehicle !== null &&
      (this.drivingVehicle.kind === 'plane' || this.drivingVehicle.kind === 'helicopter') &&
      this.drivingVehicle.altitude > 1.5;
    const airBoost = airborne ? 95 : 0;

    const chunkRadius =
      (this.drawDistanceLevel === 'near'
        ? 135
        : this.drawDistanceLevel === 'medium'
          ? 175
          : 225) + airBoost;
    const chunkRadiusSq = chunkRadius * chunkRadius;

    for (let i = 0; i < this.regionChunks.length; i++) {
      const ch = this.regionChunks[i];
      const dx = Math.max(0, ch.minX - focusX, focusX - ch.maxX);
      const dz = Math.max(0, ch.minZ - focusZ, focusZ - ch.maxZ);
      ch.group.visible = dx * dx + dz * dz <= chunkRadiusSq;
    }

    const shopCullRadius =
      (this.drawDistanceLevel === 'near'
        ? 110
        : this.drawDistanceLevel === 'medium'
          ? 145
          : 195) + airBoost;
    const shopCullSq = shopCullRadius * shopCullRadius;
    for (let i = 0; i < this.bankInstances.length; i++) {
      const b = this.bankInstances[i];
      const dx = b.spec.centerX - focusX;
      const dz = b.spec.centerZ - focusZ;
      b.group.visible = dx * dx + dz * dz <= shopCullSq || b.alarmTimer > 0;
    }
    for (let i = 0; i < this.weaponShopInstances.length; i++) {
      const s = this.weaponShopInstances[i];
      const dx = s.spec.centerX - focusX;
      const dz = s.spec.centerZ - focusZ;
      s.group.visible = dx * dx + dz * dz <= shopCullSq;
    }

    const parkedRadius =
      (this.drawDistanceLevel === 'near'
        ? 85
        : this.drawDistanceLevel === 'medium'
          ? 120
          : 170) + airBoost;
    const parkedRadiusSq = parkedRadius * parkedRadius;

    // 1. Proximity-stream traffic & parked vehicles around the active hero location
    const maxTraffic =
      this.activeDensity === 'low' ? 12 : this.activeDensity === 'normal' ? 20 : 30;
    let vCount = 0;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.isPolicePursuit) continue;
      if (v.state === 'traffic') {
        const dx = v.x - focusX;
        const dz = v.z - focusZ;
        const distSq = dx * dx + dz * dz;
        if (vCount >= this.cullScoreVehicles.length) {
          this.cullScoreVehicles.push({ idx: i, distSq });
        } else {
          this.cullScoreVehicles[vCount].idx = i;
          this.cullScoreVehicles[vCount].distSq = distSq;
        }
        vCount += 1;
      } else if (
        (v.state === 'parked' || v.state === 'wrecked') &&
        v !== this.drivingVehicle &&
        v !== this.lastPlayerVehicle &&
        v.damageStage !== 'burning' &&
        v.damageStage !== 'smoking' &&
        Math.abs(v.speed) < 0.05 &&
        Math.abs(v.knockVx) < 0.05 &&
        Math.abs(v.knockVz) < 0.05
      ) {
        const dx = v.x - focusX;
        const dz = v.z - focusZ;
        const show = dx * dx + dz * dz <= parkedRadiusSq;
        if (show && v.densityCulled) {
          v.poseDirty = true;
        }
        v.densityCulled = !show;
        v.group.visible = show;
      } else {
        if (v.densityCulled) {
          v.poseDirty = true;
        }
        v.densityCulled = false;
        v.group.visible = true;
      }
    }
    if (vCount > 0) {
      if (this.cullScoreVehicles.length !== vCount) {
        this.cullScoreVehicles.length = vCount;
      }
      this.cullScoreVehicles.sort((a, b) => a.distSq - b.distSq);
      for (let k = 0; k < vCount; k++) {
        const v = this.vehicles[this.cullScoreVehicles[k].idx];
        const show = k < maxTraffic;
        v.densityCulled = !show;
        v.group.visible = show;
      }
    }

    // 2. Proximity-stream civilian pedestrians & distant station guards around the active hero location
    const maxPeds =
      this.activeDensity === 'low' ? 12 : this.activeDensity === 'normal' ? 22 : 32;
    let pCount = 0;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (npc.stationGuard) {
        const dx = npc.x - focusX;
        const dz = npc.z - focusZ;
        const show = dx * dx + dz * dz <= shopCullSq || npc.angryTimer > 0;
        npc.densityCulled = !show;
        npc.visible = show && !npc.isDead;
        npc.rig.group.visible = show && (!npc.isDead || npc.koTimer > 0);
        continue;
      }
      if (npc.isPolice || npc.isEjectedTemp) continue;
      if (npc.angryTimer > 0 || npc.koTimer > 0 || npc.isDead) {
        npc.densityCulled = false;
        continue;
      }
      const dx = npc.x - focusX;
      const dz = npc.z - focusZ;
      const distSq = dx * dx + dz * dz;
      if (pCount >= this.cullScoreNpcs.length) {
        this.cullScoreNpcs.push({ idx: i, distSq });
      } else {
        this.cullScoreNpcs[pCount].idx = i;
        this.cullScoreNpcs[pCount].distSq = distSq;
      }
      pCount += 1;
    }
    if (pCount > 0) {
      if (this.cullScoreNpcs.length !== pCount) {
        this.cullScoreNpcs.length = pCount;
      }
      this.cullScoreNpcs.sort((a, b) => a.distSq - b.distSq);
      for (let k = 0; k < pCount; k++) {
        const npc = this.npcs[this.cullScoreNpcs[k].idx];
        const show = k < maxPeds;
        npc.densityCulled = !show;
        npc.visible = show;
        npc.rig.group.visible = show;
      }
    }
  }

  private pushEvent(text: string) {
    this.eventSeq += 1;
    this.eventText = text;
    this.eventClearTimer = 2.4;
    this.emitHud(true);
  }

  private npcSpeakerLabel(npc?: ManagedNpc): string {
    if (!npc) return 'Street Local';
    if (npc.isPolice) return 'Nepal Police';
    if (npc.archetypeId) return NPC_SPEAKER_LABEL[npc.archetypeId] ?? 'Street Local';
    return 'Street Local';
  }

  private speakConfrontationLine(npc?: ManagedNpc) {
    const now = performance.now();
    if (now - this.lastConfrontSpeakAt < 2300) return;
    this.lastConfrontSpeakAt = now;
    const line = NEU_KHOJNE_LINES[Math.floor(now) % NEU_KHOJNE_LINES.length];
    nepaliAudio.speakNepali(this.npcSpeakerLabel(npc), line.np, line.ro, { priority: true });
  }

  private speakAmbientGreeting(npc: ManagedNpc) {
    const now = performance.now();
    if (now - this.lastAmbientSpeakAt < 13500 || now - this.lastConfrontSpeakAt < 6500) return;
    this.lastAmbientSpeakAt = now;
    const line =
      STREET_GREETING_LINES[
        Math.floor((now + Math.abs(npc.x) * 17) % STREET_GREETING_LINES.length)
      ];
    nepaliAudio.speakNepali(this.npcSpeakerLabel(npc), line.np, line.ro, { priority: false });
  }

  private getHeroSurfaceHeight(x: number, z: number): number {
    if (isPointInsideHeroHome(x, z, 0.02)) {
      return HERO_HOME_BOUNDS.floorY;
    }
    for (let i = 0; i < this.bankInstances.length; i++) {
      const bank = this.bankInstances[i];
      if (isPointInsideBank(bank.spec, x, z, 0.02)) {
        return bank.groundY + BANK_FLOOR_Y;
      }
    }
    for (let i = 0; i < this.weaponShopInstances.length; i++) {
      const shop = this.weaponShopInstances[i];
      if (isPointInsideWeaponShop(shop.spec, x, z, 0.02)) {
        return shop.groundY + WEAPON_SHOP_FLOOR_Y;
      }
    }
    return getSurfaceHeight(x, z);
  }

  public isHeroInsideHome(): boolean {
    return !this.drivingVehicle && isPointInsideHeroHome(this.heroX, this.heroZ, 0.05);
  }

  public isHeroInsideAnyBank(): boolean {
    if (this.drivingVehicle) return false;
    for (let i = 0; i < this.bankInstances.length; i++) {
      if (isPointInsideBank(this.bankInstances[i].spec, this.heroX, this.heroZ, 0.05)) {
        return true;
      }
    }
    return false;
  }

  public isHeroInsideAnyWeaponShop(): boolean {
    if (this.drivingVehicle) return false;
    for (let i = 0; i < this.weaponShopInstances.length; i++) {
      if (isPointInsideWeaponShop(this.weaponShopInstances[i].spec, this.heroX, this.heroZ, 0.05)) {
        return true;
      }
    }
    return false;
  }

  public resetForNewGame() {
    this.isGameOver = false;
    this.hp = this.maxHp;
    this.armor = 0;
    this.lastPoliceBulletHitAt = -99;
    this.riotMode = false;
    this.heroHurtAt = 0;
    this.wantedStars = 0;
    this.policeKillAlerted = false;
    this.wantedDecayTimer = 0;
    this.comboHits = 0;
    this.comboResetTimer = 0;
    this.punchTimer = 0;
    this.punchCooldown = 0;
    this.heroHurtFlash = 0;
    this.respawnLockTimer = 0;
    this.unlockedWeapons = new Set<HeroWeaponId>(['fists']);
    this.equippedWeapon = 'fists';
    this.gunAmmo = 0;
    this.muzzleFlashTimer = 0;
    this.heroRig.muzzleFlash.visible = false;
    this.syncHeroWeaponVisibility();
    this.cancelBulletCam();

    for (const drop of this.weaponDrops) {
      drop.active = false;
      drop.group.visible = false;
    }
    for (const tr of this.bulletTracers) {
      tr.active = false;
      tr.mesh.visible = false;
    }

    if (this.drivingVehicle) {
      this.drivingVehicle.state = this.drivingVehicle.wasTraffic ? 'traffic' : 'parked';
      this.drivingVehicle.speed = this.drivingVehicle.baseSpeed;
      this.drivingVehicle.altitude = 0;
      this.drivingVehicle.pitch = 0;
      this.drivingVehicle.roll = 0;
      this.drivingVehicle.group.rotation.x = 0;
      this.drivingVehicle = null;
    }

    for (const d of this.bloodDrops) {
      d.active = false;
      d.mesh.visible = false;
    }
    for (const p of this.bloodPools) {
      p.active = false;
      p.mesh.visible = false;
    }

    for (const npc of this.npcs) {
      npc.hp = npc.maxHp;
      npc.isDead = false;
      npc.dropSpawned = false;
      npc.koTimer = 0;
      npc.angryTimer = 0;
      npc.neuCooldown = 0;
      npc.calmWalkTimer = 0;
      npc.stunTimer = 0;
      npc.fallTimer = 0;
      npc.bumpCount = 0;
      npc.payoutAwarded = false;
      npc.rig.group.rotation.set(0, npc.rotY, 0);
      if (npc.stationGuard && npc.homeX !== undefined && npc.homeZ !== undefined) {
        npc.x = npc.homeX;
        npc.z = npc.homeZ;
        npc.y = getSurfaceHeight(npc.x, npc.z);
        npc.rotY = npc.homeRotY ?? 0;
        npc.visible = true;
        npc.rig.group.visible = true;
        npc.rig.group.position.set(npc.x, npc.y, npc.z);
        npc.rig.group.rotation.set(0, npc.rotY, 0);
        npc.rig.leftLeg.rotation.x = 0;
        npc.rig.rightLeg.rotation.x = 0;
        npc.rig.leftArm.rotation.x = 0;
        npc.rig.rightArm.rotation.x = 0;
      } else if (npc.isEjectedTemp || npc.isPolice) {
        npc.visible = false;
        npc.rig.group.visible = false;
      } else {
        npc.visible = true;
        npc.rig.group.visible = true;
      }
    }

    for (const bank of this.bankInstances) {
      bank.resetLoot();
    }

    for (const v of this.vehicles) {
      this.restoreVehicleFromWreck(v, true);
    }

    if (this.policeChopper) {
      this.policeChopper.active = false;
      this.policeChopper.group.visible = false;
      this.policeChopper.beamMesh.visible = false;
      this.policeChopper.spotDisc.visible = false;
      this.policeChopper.fireCooldown = 2.0;
      this.policeChopper.lastSpawnAt = 0;
    }

    for (const p of this.plumeParticles) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const b of this.explosionBursts) {
      b.active = false;
      b.fireball.visible = false;
      b.core.visible = false;
      b.ring.visible = false;
    }
    if (this.explosionLight) {
      this.explosionLight.intensity = 0;
    }
    this.camShakeTimer = 0;
    this.camShakeIntensity = 0;

    nepaliAudio.updateVehicleEngine(null, 0, false, false);
    nepaliAudio.setPoliceChopperAudio(false);
    nepaliAudio.updatePoliceCarSiren(false, 999);
    this.heroRig.group.visible = true;
    this.heroRig.group.scale.setScalar(1);
    this.heroRig.group.rotation.set(0, Math.PI * 0.92, 0);
    this.heroX = -1.9;
    this.heroY = HERO_HOME_BOUNDS.floorY;
    this.heroZ = 2.3;
    this.heroRotY = Math.PI * 0.92;
    this.heroVx = 0;
    this.heroVz = 0;
    this.cameraYaw = Math.PI * 0.92;
    this.cameraPitch = 0.44;
    this.cameraDist = 4.6;
    this.updateProximityCulling(true);
    this.pushEvent('🏠 Kathmandu City — Hero Home!');
  }

  public teleportHome() {
    if (this.isGameOver) return;
    this.cancelBulletCam();
    if (this.drivingVehicle) {
      nepaliAudio.updateVehicleEngine(null, 0, false, false);
      nepaliAudio.updatePoliceCarSiren(false, 999);
      const dv = this.drivingVehicle;
      dv.sirenActive = false;
      dv.state = dv.damageStage === 'wrecked' ? 'wrecked' : 'parked';
      dv.speed = 0;
      dv.altitude = 0;
      dv.pitch = 0;
      dv.roll = 0;
      dv.group.rotation.x = 0;
      this.drivingVehicle = null;
    }
    this.heroX = -1.9;
    this.heroY = HERO_HOME_BOUNDS.floorY;
    this.heroZ = 2.3;
    this.heroRotY = Math.PI * 0.92;
    this.heroVx = 0;
    this.heroVz = 0;
    this.heroRig.group.visible = true;
    this.heroRig.group.scale.setScalar(1);
    this.heroRig.group.position.set(this.heroX, this.heroY, this.heroZ);
    this.heroRig.group.rotation.set(0, this.heroRotY, 0);
    this.cameraYaw = Math.PI * 0.92;
    this.cameraPitch = 0.58;
    this.cameraDist = 3.5;
    this.updateProximityCulling(true);
    this.pushEvent('🏠 Ghar Pugiyo — Hero Home!');
  }

  public triggerHomeInteraction() {
    if (this.isGameOver || this.drivingVehicle) return;
    const kind = getHomeInteractiveZone(this.heroX, this.heroZ);
    if (!kind) {
      this.triggerBankLoot();
      return;
    }

    if (kind === 'rest') {
      this.hp = this.maxHp;
      this.wantedStars = 0;
      this.policeKillAlerted = false;
      this.wantedDecayTimer = 0;
      if (this.policeChopper) {
        this.policeChopper.active = false;
        this.policeChopper.group.visible = false;
        this.policeChopper.beamMesh.visible = false;
        this.policeChopper.spotDisc.visible = false;
      }
      for (const npc of this.npcs) {
        if (npc.isPolice) {
          npc.angryTimer = 0;
        }
      }
      nepaliAudio.setPoliceChopperAudio(false);
      nepaliAudio.playLevelUp();
      this.pushEvent('🛏️ Aaram! 100 HP & Police Clear!');
    } else if (kind === 'snack') {
      this.hp = Math.min(this.maxHp, this.hp + 35);
      nepaliAudio.playDishReady();
      this.pushEvent('🍳 Mitho Khaja! +35 HP');
    }
    this.emitHud(true);
  }

  public triggerBankLoot(): boolean {
    if (this.isGameOver || this.drivingVehicle || this.respawnLockTimer > 0) return false;
    const info = getNearestBankLootZone(this.bankInstances, this.heroX, this.heroZ);
    if (!info) return false;
    if (!info.ready) {
      this.pushEvent(`⏳ Paisa restock huna ${info.cooldownSec}s baki chha!`);
      return false;
    }

    const bank = this.bankInstances.find((b) => b.spec.id === info.bankId);
    if (!bank) return false;
    const zone = bank.zones.find((z) => z.kind === info.zone);
    if (!zone || zone.cooldownTimer > 0) return false;

    zone.cooldownTimer = 45;
    bank.alarmTimer = 20;

    // Alert stationed Bank Security Guards to defend the bank on foot
    for (const npc of this.npcs) {
      if (npc.bankId === bank.spec.id && !npc.isDead && npc.koTimer <= 0 && npc.visible) {
        npc.angryTimer = 28.0;
        npc.attackCooldown = 0.6;
      }
    }

    // Golden cash & coin spark burst around looted cash pile
    const wz = bankLocalToWorld(bank.spec, zone.localX, zone.localZ);
    const sparkY = bank.groundY + (info.zone === 'vault' || info.zone === 'teller' ? 1.05 : 0.75);
    for (let s = 0; s < 16; s++) {
      const ang = (s / 16) * Math.PI * 2;
      const spd = 1.8 + Math.random() * 2.4;
      this.spawnPlume(
        'spark',
        wz.x,
        sparkY,
        wz.z,
        Math.cos(ang) * spd,
        2.6 + Math.random() * 2.2,
        Math.sin(ang) * spd,
        0.26,
        0.08,
        0.55,
        s % 2 === 0 ? 0xfde047 : 0x4ade80,
        0.98
      );
    }
    this.camShakeTimer = 0.2;
    this.camShakeIntensity = 0.08;

    const label =
      info.zone === 'vault'
        ? '💰 Bank Vault Heist!'
        : info.zone === 'teller'
          ? '💵 Bank Teller Loot!'
          : info.zone === 'atm'
            ? '🏧 Bank ATM Loot!'
            : '💼 Cash Crate Loot!';
    this.callbacks.onCashEarned(zone.payout, `${info.bankName} · ${label}`);
    this.pushEvent(`🚨 ${label} +Rs ${zone.payout.toLocaleString()}`);
    nepaliAudio.playCoinEarned(zone.payout);
    this.emitHud(true);
    return true;
  }

  public setInput(moveX: number, moveY: number, sprint: boolean) {
    if (this.isGameOver) {
      this.inputX = 0;
      this.inputY = 0;
      this.sprinting = false;
      return;
    }
    this.inputX = THREE.MathUtils.clamp(moveX, -1, 1);
    this.inputY = THREE.MathUtils.clamp(moveY, -1, 1);
    this.sprinting = sprint;
  }

  public orbitCamera(deltaYaw: number, deltaPitch: number) {
    this.cameraYaw = clampAngle(this.cameraYaw + deltaYaw);
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + deltaPitch, 0.08, 0.92);
  }

  public zoomStreetCamera(factor: number) {
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist * factor, 2.8, 10.5);
  }

  private syncHeroWeaponVisibility() {
    const showWeapon = !this.drivingVehicle && !this.isGameOver;
    this.heroRig.weaponMeshes.tools.visible = showWeapon && this.equippedWeapon === 'tools';
    this.heroRig.weaponMeshes.khukuri.visible = showWeapon && this.equippedWeapon === 'khukuri';
    this.heroRig.weaponMeshes.gun.visible = showWeapon && this.equippedWeapon === 'gun';
    if (!showWeapon || this.equippedWeapon !== 'gun') {
      this.heroRig.muzzleFlash.visible = false;
    }
  }

  public selectWeapon(weapon: HeroWeaponId): boolean {
    if (this.isGameOver) return false;
    if (!this.unlockedWeapons.has(weapon)) {
      const label =
        weapon === 'gun' ? 'Gun' : weapon === 'khukuri' ? 'Khukuri' : 'Tools';
      this.pushEvent(`🔒 ${label} chhaina! Weapon Shop wa Police bata linu hos!`);
      return false;
    }
    if (this.equippedWeapon !== weapon) {
      this.equippedWeapon = weapon;
      this.syncHeroWeaponVisibility();
      const label =
        weapon === 'gun'
          ? `🔫 9mm Pistol (${this.gunAmmo})`
          : weapon === 'khukuri'
            ? '🗡️ Nepali Khukuri'
            : weapon === 'tools'
              ? '🔧 Heavy Crowbar/Wrench'
              : '👊 Bare Fists';
      this.pushEvent(`Equipped: ${label}`);
      this.emitHud(true);
    }
    return true;
  }

  public purchaseShopItem(item: WeaponShopItemId): boolean {
    if (this.isGameOver) return false;
    if (item === 'ammo') {
      if (!this.unlockedWeapons.has('gun')) {
        this.unlockedWeapons.add('gun');
      }
      this.gunAmmo += 18;
      this.equippedWeapon = 'gun';
      this.syncHeroWeaponVisibility();
      nepaliAudio.playWeaponPickup();
      this.pushEvent(`📦 +18 Pistol Ammo! (Total: ${this.gunAmmo})`);
    } else if (item === 'gun') {
      const isNew = !this.unlockedWeapons.has('gun');
      this.unlockedWeapons.add('gun');
      this.gunAmmo += 18;
      this.equippedWeapon = 'gun';
      this.syncHeroWeaponVisibility();
      nepaliAudio.playWeaponPickup();
      this.pushEvent(
        isNew
          ? '🔫 9mm Pistol Kiniyo! (+18 Ammo)'
          : `🔫 +18 Pistol Ammo! (Total: ${this.gunAmmo})`
      );
    } else if (item === 'khukuri') {
      this.unlockedWeapons.add('khukuri');
      this.equippedWeapon = 'khukuri';
      this.syncHeroWeaponVisibility();
      nepaliAudio.playWeaponPickup();
      this.pushEvent('🗡️ Gorkhali Khukuri Kiniyo!');
    } else {
      this.unlockedWeapons.add('tools');
      this.equippedWeapon = 'tools';
      this.syncHeroWeaponVisibility();
      nepaliAudio.playWeaponPickup();
      this.pushEvent('🔧 Heavy Wrench/Crowbar Kiniyo!');
    }
    nepaliAudio.speakNepali(
      'Weapon Shop Armorer',
      'धन्यवाद हजुर! राम्रो हतियार रोज्नुभयो, होसियार भएर चलाउनुहोस्।',
      'Dhanyabad hajur! Ramro hatiyar rojnubhayo, hosiyar bhaera chalaunuhos.',
      { priority: true }
    );
    this.emitHud(true);
    return true;
  }

  public cycleWeapon(dir: 1 | -1 = 1) {
    if (this.isGameOver) return;
    const order: HeroWeaponId[] = ['fists', 'tools', 'khukuri', 'gun'];
    const unlocked = order.filter((w) => this.unlockedWeapons.has(w));
    if (unlocked.length <= 1) {
      this.pushEvent('👊 Weapon Shop bata kinnu hos wa Police maarera loot garnuhos!');
      return;
    }
    const curIdx = unlocked.indexOf(this.equippedWeapon);
    const nextIdx = (Math.max(0, curIdx) + dir + unlocked.length) % unlocked.length;
    this.selectWeapon(unlocked[nextIdx]);
  }

  public triggerPunch() {
    if (this.isGameOver || this.drivingVehicle || this.respawnLockTimer > 0) return;
    if (this.bulletCam && this.bulletCam.phase !== 'recover') return;
    if (this.punchCooldown > 0) return;

    if (this.equippedWeapon === 'gun') {
      if (this.gunAmmo <= 0) {
        nepaliAudio.playEmptyClick();
        this.punchCooldown = 0.28;
        this.pushEvent('🔫 Goli sakiyo! Weapon Shop wa Police bata ammo linu hos!');
        return;
      }
      this.punchTimer = 0.22;
      this.punchCooldown = 0.28;
      this.punchHitApplied = true;
      this.fireHeroPistol();
      return;
    }

    this.punchStep = (this.punchStep + 1) % 3;
    this.punchTimer = this.equippedWeapon === 'tools' ? 0.3 : 0.26;
    this.punchCooldown = this.equippedWeapon === 'tools' ? 0.34 : 0.28;
    this.punchHitApplied = false;
  }

  public triggerHorn() {
    if (this.isGameOver || !this.drivingVehicle) return;
    nepaliAudio.playVehicleHorn(this.drivingVehicle.kind);

    if (this.drivingVehicle.kind === 'police_car') {
      this.drivingVehicle.sirenActive = !this.drivingVehicle.sirenActive;
    }

    for (const npc of this.npcs) {
      if (!npc.visible || npc.koTimer > 0 || npc.isDead) continue;
      const dx = npc.x - this.drivingVehicle.x;
      const dz = npc.z - this.drivingVehicle.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 25) {
        const len = Math.max(0.2, Math.hypot(dx, dz));
        npc.vx = (dx / len) * 3.8;
        npc.vz = (dz / len) * 3.8;
        npc.stunTimer = Math.max(npc.stunTimer, 0.45);
      }
    }
    if (this.drivingVehicle.kind === 'police_car') {
      this.pushEvent(
        this.drivingVehicle.sirenActive
          ? '🚨 Police Siren ON · Wee-Ooo!'
          : '🚓 Police Siren OFF'
      );
    } else {
      this.pushEvent('📢 Beep Beep!');
    }
  }

  public getVehicleClickEntries(): { vehicleId: string; group: THREE.Group }[] {
    return this.vehicles.map((v) => ({ vehicleId: v.id, group: v.group }));
  }

  public hijackVehicleById(vehicleId: string) {
    if (this.isGameOver || this.respawnLockTimer > 0 || this.bulletCam) return;

    if (this.drivingVehicle) {
      if (this.drivingVehicle.id === vehicleId) {
        this.triggerVehicleAction();
      }
      return;
    }

    const target = this.vehicles.find((v) => v.id === vehicleId && v.state !== 'player');
    if (!target) return;

    if (target.state === 'wrecked' || target.damageStage === 'wrecked') {
      this.pushEvent('🔥 Gaadi blast bhayeko chha — kehi ber ma thik hunchha!');
      return;
    }

    const edgeDist = this.getVehicleEdgeDistance(target, this.heroX, this.heroZ);
    if (edgeDist > 5.5) {
      this.pushEvent(`🏃‍♂️ ${this.labelForVehicle(target.kind)} ko najik jaanu hos!`);
      return;
    }

    this.triggerVehicleAction(target);
  }

  public triggerVehicleAction(explicitTarget?: ManagedVehicle) {
    if (this.isGameOver || this.respawnLockTimer > 0 || this.bulletCam) return;

    if (this.drivingVehicle) {
      const v = this.drivingVehicle;
      const emergencyBail = v.damageStage === 'burning' || v.damageStage === 'wrecked';
      if ((v.kind === 'plane' || v.kind === 'helicopter') && v.altitude > 1.2 && !emergencyBail) {
        this.pushEvent('🛬 Bhumi ma land garera utranuhos!');
        return;
      }

      let exitX = v.x - Math.sin(v.rotY) * (v.halfWid + 0.75);
      let exitZ = v.z - Math.cos(v.rotY) * (v.halfWid + 0.75);

      if (v.kind === 'boat') {
        // Find nearest walkable dry pier, Barahi Island, or lakeside shore around the boat
        let foundDryLand = false;
        outerSearch: for (let rad = 1.4; rad <= 5.2; rad += 0.9) {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const cx = v.x + Math.cos(ang) * rad;
            const cz = v.z + Math.sin(ang) * rad;
            if (!isWaterHazard(cx, cz)) {
              exitX = cx;
              exitZ = cz;
              foundDryLand = true;
              break outerSearch;
            }
          }
        }
        if (!foundDryLand && !emergencyBail) {
          this.pushEvent('⛵ Ghat wa Barahi Island ko cheu ma aayera utranuhos!');
          return;
        }
        if (!foundDryLand) {
          // Emergency bail teleports safely to Lakeside Ghat Pier
          exitX = -300.5;
          exitZ = 18.0;
        }
      }

      nepaliAudio.updateVehicleEngine(null, 0, false, false);
      nepaliAudio.updatePoliceCarSiren(false, 999);
      v.sirenActive = false;
      const bailedMidAir = v.altitude > 2.5 && emergencyBail;
      v.state = v.damageStage === 'wrecked' ? 'wrecked' : 'parked';
      if (!bailedMidAir) {
        v.speed = 0;
        v.altitude = 0;
        v.pitch = 0;
        v.roll = 0;
        v.group.rotation.x = 0;
      }
      if (v.wakeGroup) v.wakeGroup.visible = false;
      const resolved = this.resolveHeroCollision(exitX, exitZ);
      this.heroX = resolved.x;
      this.heroZ = resolved.z;
      this.heroY = this.getHeroSurfaceHeight(this.heroX, this.heroZ);
      this.heroRotY = clampAngle(v.rotY + Math.PI / 2);
      this.heroRig.group.scale.setScalar(1);
      if (this.heroRig.group.children[0]) {
        this.heroRig.group.children[0].visible = true;
      }
      this.drivingVehicle = null;
      this.syncHeroWeaponVisibility();
      if (bailedMidAir) {
        this.pushEvent('🪂 Aago lagyo! Emergency Jump!');
      }
      this.emitHud(true);
      return;
    }

    const target = explicitTarget ?? this.findNearestVehicle(3.6);
    if (!target) {
      this.pushEvent('🚗 Gaadi ko najik jaanu hos! (Walk closer)');
      return;
    }
    if (target.state === 'wrecked' || target.damageStage === 'wrecked') {
      this.pushEvent('🔥 Gaadi blast bhayeko chha — kehi ber ma thik hunchha!');
      return;
    }

    const wasPursuitPolice = target.kind === 'police_car' && target.state === 'police_chase';
    this.drivingVehicle = target;
    this.lastPlayerVehicle = target;
    target.poseDirty = true;
    this.syncHeroWeaponVisibility();
    target.state = 'player';
    target.speed = 0;
    if (target.kind === 'police_car') {
      target.sirenActive = wasPursuitPolice || this.wantedStars > 0;
    }

    if (target.npcRiderGroup && target.npcRiderGroup.visible) {
      target.npcRiderGroup.visible = false;
      this.spawnEjectedDriver(target);
      nepaliAudio.speakNepali(
        'Driver',
        'ओइ मेरो गाडी कहाँ लगेको?!',
        'Oi mero gadi kahan lageko?!',
        { priority: false }
      );
      this.pushEvent(`🏍️ Hijacked ${this.labelForVehicle(target.kind)}!`);
    } else {
      this.pushEvent(
        target.kind === 'plane'
          ? '✈️ Boarding Nepal Airlines Plane!'
          : target.kind === 'helicopter'
            ? '🚁 Boarding Nepal Rescue Helicopter!'
            : target.kind === 'boat'
              ? '⛵ Boarding Phewa Tal Boat · डुङ्गा!'
              : `🏍️ Mounted ${this.labelForVehicle(target.kind)}`
      );
    }

    nepaliAudio.playHijackStart();
    this.cameraYaw = clampAngle(target.rotY + Math.PI / 2);
    this.emitHud(true);
  }

  private labelForVehicle(kind: VehicleKind): string {
    switch (kind) {
      case 'scooter':
        return 'Scooter';
      case 'motorbike':
        return 'Motorbike';
      case 'safa_tempo':
        return 'Safa Tempo';
      case 'sajha_bus':
        return 'Sajha Bus';
      case 'car':
        return 'Car';
      case 'police_car':
        return 'Police Patrol Car';
      case 'plane':
        return 'Plane';
      case 'helicopter':
        return 'Rescue Helicopter';
      case 'boat':
        return 'Phewa Boat · डुङ्गा';
    }
  }

  private spawnEjectedDriver(vehicle: ManagedVehicle) {
    const slot =
      this.npcs.find((n) => n.isEjectedTemp && !n.visible) ??
      this.npcs.find((n) => n.isEjectedTemp);
    if (!slot) return;

    const side = vehicle.halfWid + 0.72;
    slot.x = THREE.MathUtils.clamp(
      vehicle.x - Math.sin(vehicle.rotY) * side,
      STREET_WORLD_BOUNDS.minX + 1,
      STREET_WORLD_BOUNDS.maxX - 1
    );
    slot.z = THREE.MathUtils.clamp(
      vehicle.z - Math.cos(vehicle.rotY) * side,
      STREET_WORLD_BOUNDS.minZ + 0.5,
      STREET_WORLD_BOUNDS.maxZ - 1
    );
    slot.y = getSurfaceHeight(slot.x, slot.z);
    slot.vx = -Math.sin(vehicle.rotY) * 2.8;
    slot.vz = -Math.cos(vehicle.rotY) * 2.8;
    slot.hp = 70;
    slot.maxHp = 70;
    slot.isDead = false;
    slot.stunTimer = 0.9;
    slot.koTimer = 0;
    slot.angryTimer = 6.5;
    slot.neuCooldown = 0;
    slot.calmWalkTimer = 0;
    slot.attackCooldown = 0.6;
    slot.swingTimer = 0;
    slot.bumpCooldown = 0.8;
    slot.fallTimer = 0.95;
    slot.bumpCount = 1;
    slot.payoutAwarded = false;
    slot.visible = true;
    slot.rig.group.visible = true;
    slot.rig.group.rotation.set(0, 0, 0);
  }

  private bumpWanted(delta: number) {
    if (!this.policeKillAlerted || delta <= 0) return;
    const prev = this.wantedStars;
    this.wantedStars = Math.min(5, this.wantedStars + delta);
    this.wantedDecayTimer = Math.max(this.wantedDecayTimer, 22.0);
    if (this.wantedStars > prev && !this.isGameOver) {
      this.ensurePoliceEscalation();
    }
  }

  private registerPersonKilled(x: number, z: number, wasPolice: boolean) {
    this.policeKillAlerted = true;
    if (this.wantedStars < 2) {
      this.wantedStars = 2;
    } else {
      this.wantedStars = Math.min(5, this.wantedStars + (wasPolice ? 2 : 1));
    }
    this.wantedDecayTimer = Math.max(this.wantedDecayTimer, 28.0);
    this.dispatchPoliceChase(x, z);
  }

  private initPolicePool() {
    // 1. Stationed Nepal Police Duty Guards across Kathmandu & All Regional City Police Posts
    const guardSpots: { x: number; z: number }[] = [
      // Kathmandu Police Office
      { x: 10.2, z: 13.15 },
      { x: 13.4, z: 13.15 },
      // Pokhara Police Office
      { x: -277.1, z: 13.0 },
      { x: -273.9, z: 13.0 },
      // Bhaktapur Police Post
      { x: 270.4, z: 13.3 },
      { x: 273.6, z: 13.3 },
      // Chitwan Sauraha Police Office
      { x: -25.6, z: 187.3 },
      { x: -22.4, z: 187.3 },
      // Nagarkot Hill Police Post
      { x: 89.4, z: -162.6 },
      { x: 92.6, z: -162.6 },
    ];
    const guardWeapons: PickupWeaponId[] = [
      'tools',
      'khukuri',
      'gun',
      'tools',
      'khukuri',
      'gun',
      'tools',
      'gun',
      'khukuri',
      'gun',
    ];
    guardSpots.forEach((gs, gIdx) => {
      const heldWeapon = guardWeapons[gIdx % guardWeapons.length];
      const rig = createPoliceOfficerMesh(this.maxAniso, heldWeapon);
      const gy = getSurfaceHeight(gs.x, gs.z);
      rig.group.position.set(gs.x, gy, gs.z);
      rig.group.rotation.y = 0;
      rig.group.visible = true;
      this.enableShadows(rig.group);
      this.scene.add(rig.group);
      this.bonusObjects.push(rig.group);
      this.npcs.push({
        id: `police_guard_${gIdx}`,
        rig,
        x: gs.x,
        y: gy,
        z: gs.z,
        rotY: 0,
        patrolAxis: 'x',
        patrolMin: -78,
        patrolMax: 78,
        baseSpeed: 0,
        patrolCoord: gs.z,
        stridePhase: 0,
        hp: 105,
        maxHp: 105,
        vx: 0,
        vz: 0,
        stunTimer: 0,
        koTimer: 0,
        angryTimer: 0,
        neuCooldown: 0,
        calmWalkTimer: 0,
        isDead: false,
        attackCooldown: 0,
        swingTimer: 0,
        bumpCooldown: 0,
        fallTimer: 0,
        bumpCount: 0,
        payoutAwarded: false,
        isEjectedTemp: false,
        isPolice: true,
        heldWeapon,
        dropSpawned: false,
        stationGuard: true,
        homeX: gs.x,
        homeZ: gs.z,
        visible: true,
      });
    });

    // 2. 4 Reserve Pursuit Foot Officers (Gun, Khukuri, Tools mix!)
    const reserveWeapons: PickupWeaponId[] = ['gun', 'khukuri', 'tools', 'gun'];
    for (let idx = 0; idx < 4; idx++) {
      const heldWeapon = reserveWeapons[idx % reserveWeapons.length];
      const rig = createPoliceOfficerMesh(this.maxAniso, heldWeapon);
      rig.group.visible = false;
      this.enableShadows(rig.group);
      this.scene.add(rig.group);
      this.bonusObjects.push(rig.group);
      this.npcs.push({
        id: `police_officer_${idx}`,
        rig,
        x: -18 - idx * 2,
        y: 0,
        z: 16,
        rotY: 0,
        patrolAxis: 'x',
        patrolMin: -78,
        patrolMax: 78,
        baseSpeed: 1.4,
        patrolCoord: 14,
        stridePhase: 0,
        hp: 95,
        maxHp: 95,
        vx: 0,
        vz: 0,
        stunTimer: 0,
        koTimer: 0,
        angryTimer: 0,
        neuCooldown: 0,
        calmWalkTimer: 0,
        isDead: false,
        attackCooldown: 0,
        swingTimer: 0,
        bumpCooldown: 0,
        fallTimer: 0,
        bumpCount: 0,
        payoutAwarded: false,
        isEjectedTemp: false,
        isPolice: true,
        heldWeapon,
        dropSpawned: false,
        visible: false,
      });
    }

    // 3. 2 Pooled Pursuit Police Patrol Cars (dispatched at 2+ Wanted Stars)
    const carStats = getVehicleStats('police_car');
    const carMaxHp = getVehicleMaxHp('police_car');
    for (let idx = 0; idx < 2; idx++) {
      const mesh = createVehicleMesh('police_car', this.maxAniso);
      mesh.rotation.order = 'YXZ';
      mesh.visible = false;
      const npcRider = (mesh.userData.npcRiderGroup as THREE.Object3D) ?? null;
      if (npcRider) npcRider.visible = true;
      this.enableShadows(mesh);
      this.scene.add(mesh);
      this.bonusObjects.push(mesh);
      this.vehicles.push({
        id: `pursuit_police_car_${idx}`,
        kind: 'police_car',
        group: mesh,
        npcRiderGroup: npcRider,
        driverSeat: (mesh.userData.driverSeat as ManagedVehicle['driverSeat']) ?? {
          x: -0.08,
          y: 0.72,
          z: -0.28,
          pose: 'car',
        },
        wheels: (mesh.userData.wheels as THREE.Object3D[]) ?? [],
        propellers: [],
        state: 'police_chase',
        trafficAxis: 'x',
        trafficMin: -74,
        trafficMax: 74,
        baseSpeed: 0,
        laneCoord: 16,
        x: 11.8,
        z: 16,
        altitude: 0,
        rotY: 0,
        speed: 0,
        steerAngle: 0,
        roll: 0,
        pitch: 0,
        terrainRoll: 0,
        wasTraffic: false,
        homeX: 11.8,
        homeZ: 16,
        homeRotY: 0,
        stunTimer: 0,
        crashCooldown: 0,
        hp: carMaxHp,
        maxHp: carMaxHp,
        damageStage: 'healthy',
        burnTimer: 0,
        wreckTimer: 0,
        lastDamagedAt: -99,
        lastPlayerHitAt: -99,
        smokeAccum: 0,
        fireAccum: 0,
        knockVx: 0,
        knockVz: 0,
        prevAltitude: 0,
        prevSpeed: 0,
        bodyMats: collectVehicleBodyMats(mesh, npcRider),
        densityCulled: true,
        isPolicePursuit: true,
        policeRedMat: mesh.userData.policeRedMat as THREE.MeshStandardMaterial | undefined,
        policeBlueMat: mesh.userData.policeBlueMat as THREE.MeshStandardMaterial | undefined,
        policeWhiteMat: mesh.userData.policeWhiteMat as THREE.MeshStandardMaterial | undefined,
        dismountCooldown: 0,
        ...carStats,
      });
    }

    // 4. Pooled Police Air Support Helicopter + Live Volumetric Searchlight (dispatched at 4-5 Stars)
    const chopperGroup = createPoliceHelicopterMesh(this.maxAniso);
    chopperGroup.rotation.order = 'YXZ';
    chopperGroup.visible = false;
    this.enableShadows(chopperGroup);
    this.scene.add(chopperGroup);
    this.bonusObjects.push(chopperGroup);

    const beamGeo = new THREE.CylinderGeometry(0.18, 3.8, 1, 16, 1, true);
    beamGeo.translate(0, -0.5, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.19,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.visible = false;
    beamMesh.frustumCulled = false;
    this.scene.add(beamMesh);
    this.bonusObjects.push(beamMesh);

    const spotGeo = new THREE.CircleGeometry(3.6, 20);
    spotGeo.rotateX(-Math.PI / 2);
    const spotMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const spotDisc = new THREE.Mesh(spotGeo, spotMat);
    spotDisc.visible = false;
    spotDisc.frustumCulled = false;
    this.scene.add(spotDisc);
    this.bonusObjects.push(spotDisc);

    this.policeChopper = {
      group: chopperGroup,
      propellers: (chopperGroup.userData.propellers as THREE.Object3D[]) ?? [],
      redMat: (chopperGroup.userData.policeRedMat as THREE.MeshStandardMaterial) ?? null,
      blueMat: (chopperGroup.userData.policeBlueMat as THREE.MeshStandardMaterial) ?? null,
      beamMesh,
      beamMat,
      spotDisc,
      spotMat,
      active: false,
      x: 11.8,
      y: 22,
      z: 10.2,
      vx: 0,
      vz: 0,
      rotY: 0,
      orbitAngle: 0,
      fireCooldown: 2.0,
      lastSpawnAt: 0,
    };
  }

  private deployReserveOfficerNear(cx: number, cz: number): boolean {
    const slot = this.npcs.find((n) => n.isPolice && !n.stationGuard && !n.visible && !n.isDead && n.koTimer <= 0);
    if (!slot) return false;
    let sx = cx + (Math.random() > 0.5 ? 1.5 : -1.5);
    let sz = cz + (Math.random() > 0.5 ? 1.5 : -1.5);
    if (isWaterHazard(sx, sz) || this.pushOutOfBuildingObstacles(sx, sz, 0.55, 0.55).hit) {
      sx = cx;
      sz = cz;
    }
    const clamped = this.clampPersonToDistrict(sx, sz);
    slot.x = clamped.x;
    slot.z = clamped.z;
    slot.y = getSurfaceHeight(slot.x, slot.z);
    slot.rotY = Math.atan2(this.heroX - slot.x, this.heroZ - slot.z);
    slot.hp = slot.maxHp;
    slot.isDead = false;
    slot.dropSpawned = false;
    slot.koTimer = 0;
    slot.fallTimer = 0;
    slot.stunTimer = 0;
    slot.vx = 0;
    slot.vz = 0;
    slot.angryTimer = 30.0;
    slot.attackCooldown = 0.55;
    slot.swingTimer = 0;
    slot.payoutAwarded = false;
    slot.visible = true;
    slot.rig.group.visible = true;
    slot.rig.group.position.set(slot.x, slot.y, slot.z);
    slot.rig.group.rotation.set(0, slot.rotY, 0);
    return true;
  }

  private deployPursuitCarSlot(car: ManagedVehicle, targetX: number, targetZ: number, slotIdx: number): boolean {
    const radii = [24, 30, 36];
    let spawnX = NaN;
    let spawnZ = NaN;
    for (let rIdx = 0; rIdx < radii.length && !Number.isFinite(spawnX); rIdx++) {
      const rad = radii[rIdx];
      for (let aIdx = 0; aIdx < 12; aIdx++) {
        const ang = ((aIdx + slotIdx * 4) * Math.PI * 2) / 12;
        const cx = THREE.MathUtils.clamp(
          targetX + Math.cos(ang) * rad,
          STREET_WORLD_BOUNDS.minX + 4,
          STREET_WORLD_BOUNDS.maxX - 4
        );
        const cz = THREE.MathUtils.clamp(
          targetZ + Math.sin(ang) * rad,
          STREET_WORLD_BOUNDS.minZ + 4,
          STREET_WORLD_BOUNDS.maxZ - 4
        );
        if (isWaterHazard(cx, cz)) continue;
        if (getSurfaceHeight(cx, cz) > 4.2) continue;
        if (this.pushOutOfBuildingObstacles(cx, cz, 1.8, 1.8).hit) continue;
        let blockedByVeh = false;
        for (const ov of this.vehicles) {
          if (ov === car || ov.densityCulled) continue;
          if (Math.hypot(ov.x - cx, ov.z - cz) < 4.5) {
            blockedByVeh = true;
            break;
          }
        }
        if (blockedByVeh) continue;
        spawnX = cx;
        spawnZ = cz;
        break;
      }
    }
    if (!Number.isFinite(spawnX)) return false;

    this.restoreVehicleFromWreck(car, true);
    car.x = spawnX;
    car.z = spawnZ;
    car.rotY = Math.atan2(-(targetZ - spawnZ), targetX - spawnX);
    car.state = 'police_chase';
    car.speed = 6.5;
    car.densityCulled = false;
    car.group.visible = true;
    car.dismountCooldown = 1.5;
    if (car.npcRiderGroup) car.npcRiderGroup.visible = true;
    const pose = sampleVehicleTerrainPose(car.x, car.z, car.rotY, car.halfLen, car.halfWid);
    car.group.position.set(car.x, pose.groundY, car.z);
    car.group.rotation.set(pose.roll, car.rotY, pose.pitch);
    return true;
  }

  private ensurePoliceEscalation() {
    if (!this.policeKillAlerted || this.isGameOver || this.wantedStars <= 0) return;

    const targetX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
    const targetZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;

    // 2★ => 1 active Police Patrol Car; 3★+ => 2 Police Patrol Cars
    const desiredCars = this.wantedStars >= 3 ? 2 : this.wantedStars >= 2 ? 1 : 0;
    if (desiredCars > 0) {
      let activeCars = 0;
      const freeCars: ManagedVehicle[] = [];
      for (const v of this.vehicles) {
        if (!v.isPolicePursuit) continue;
        if (!v.densityCulled && v.state === 'police_chase' && v.damageStage !== 'wrecked') {
          activeCars += 1;
        } else if (v.densityCulled && v.state === 'police_chase' && v.damageStage !== 'wrecked') {
          freeCars.push(v);
        }
      }
      let dispatchedNow = false;
      for (let i = 0; i < freeCars.length && activeCars < desiredCars; i++) {
        if (this.deployPursuitCarSlot(freeCars[i], targetX, targetZ, i)) {
          activeCars += 1;
          dispatchedNow = true;
        }
      }
      if (dispatchedNow) {
        nepaliAudio.playPoliceSiren();
        this.pushEvent(
          this.wantedStars >= 3
            ? '🚓🚓 Dherai Star! Police Gadi Haru Lakhatdai Chhan!'
            : '🚓 Police Gadi Dispatch Bhayo! (2★ Wanted)'
        );
      }
    }

    // 4★-5★ => Launch Nepal Police Air Support Helicopter
    if (this.wantedStars >= 4 && this.policeChopper && !this.policeChopper.active) {
      const ch = this.policeChopper;
      const angle = Math.atan2(targetZ - 10.2, targetX - 11.8);
      ch.x = THREE.MathUtils.clamp(
        targetX - Math.cos(angle) * 44,
        STREET_WORLD_BOUNDS.minX + 6,
        STREET_WORLD_BOUNDS.maxX - 6
      );
      ch.z = THREE.MathUtils.clamp(
        targetZ - Math.sin(angle) * 44,
        STREET_WORLD_BOUNDS.minZ + 6,
        STREET_WORLD_BOUNDS.maxZ - 6
      );
      ch.y = 20.5;
      ch.vx = 0;
      ch.vz = 0;
      ch.rotY = Math.atan2(-(targetZ - ch.z), targetX - ch.x);
      ch.orbitAngle = angle;
      ch.fireCooldown = 2.8;
      ch.active = true;
      ch.lastSpawnAt = this.simTime;
      ch.group.visible = true;
      ch.beamMesh.visible = true;
      ch.spotDisc.visible = true;
      nepaliAudio.speakNepali(
        'Nepal Police Air Support',
        'आकाशबाट पुलिस हेलिकप्टर आइपुग्यो! तुरुन्तै आत्मसमर्पण गर!',
        'Aakaashbata police helicopter aaipugyo! Turuntai aatmasamarpan gara!',
        { priority: true }
      );
      this.pushEvent('🚁🚨 Police Helicopter Air Support Dispatched! (4★+)');
    }
  }

  private updatePoliceHelicopter(dt: number) {
    const ch = this.policeChopper;
    if (!ch || !ch.active) {
      nepaliAudio.setPoliceChopperAudio(false);
      return;
    }

    if (this.isGameOver) {
      ch.active = false;
      ch.group.visible = false;
      ch.beamMesh.visible = false;
      ch.spotDisc.visible = false;
      nepaliAudio.setPoliceChopperAudio(false);
      return;
    }

    const targetX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
    const targetZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
    const targetGroundY = this.drivingVehicle
      ? this.drivingVehicle.group.position.y
      : this.heroY;

    // Spin main and tail rotors
    for (const prop of ch.propellers) {
      const axis = prop.userData.rotorAxis as 'x' | 'y' | 'z' | undefined;
      if (axis === 'z') prop.rotation.z += 34 * dt;
      else prop.rotation.y += 30 * dt;
    }

    // Flash red & blue tactical strobes
    const flashTick = Math.floor(this.simTime * 8) % 2 === 0;
    if (ch.redMat) ch.redMat.emissiveIntensity = flashTick ? 3.2 : 0.25;
    if (ch.blueMat) ch.blueMat.emissiveIntensity = flashTick ? 0.25 : 3.2;

    if (this.wantedStars >= 4) {
      // Orbit overhead & pursue across the entire Valley (including while Hero flies a plane/heli!)
      ch.orbitAngle += 0.44 * dt;
      const orbitR = this.drivingVehicle ? 11.5 : 8.5;
      const goalX = THREE.MathUtils.clamp(
        targetX + Math.cos(ch.orbitAngle) * orbitR,
        STREET_WORLD_BOUNDS.minX + 4,
        STREET_WORLD_BOUNDS.maxX - 4
      );
      const goalZ = THREE.MathUtils.clamp(
        targetZ + Math.sin(ch.orbitAngle) * orbitR,
        STREET_WORLD_BOUNDS.minZ + 4,
        STREET_WORLD_BOUNDS.maxZ - 4
      );
      const goalY = Math.max(15.5, targetGroundY + 13.8);

      const dx = goalX - ch.x;
      const dz = goalZ - ch.z;
      const distGoal = Math.hypot(dx, dz);
      const maxAirSpeed = distGoal > 26 ? 25.0 : distGoal > 12 ? 17.5 : 10.5;
      const desiredVx = distGoal > 0.4 ? (dx / distGoal) * maxAirSpeed : 0;
      const desiredVz = distGoal > 0.4 ? (dz / distGoal) * maxAirSpeed : 0;

      ch.vx = THREE.MathUtils.damp(ch.vx, desiredVx, 2.8, dt);
      ch.vz = THREE.MathUtils.damp(ch.vz, desiredVz, 2.8, dt);
      ch.x += ch.vx * dt;
      ch.z += ch.vz * dt;
      ch.y = THREE.MathUtils.damp(ch.y, goalY + Math.sin(this.simTime * 1.9) * 0.45, 2.6, dt);

      const aimX = targetX - ch.x;
      const aimZ = targetZ - ch.z;
      const desiredYaw = Math.atan2(-aimZ, aimX);
      const yawDiff = clampAngle(desiredYaw - ch.rotY);
      ch.rotY = clampAngle(ch.rotY + yawDiff * Math.min(1, dt * 3.4));

      const spd = Math.hypot(ch.vx, ch.vz);
      const pitchNose = -Math.min(0.2, spd * 0.01);
      const bankRoll = THREE.MathUtils.clamp(yawDiff * 0.32, -0.32, 0.32);

      ch.group.position.set(ch.x, ch.y, ch.z);
      ch.group.rotation.set(bankRoll, ch.rotY, pitchNose);

      // Volumetric belly searchlight cone tracking Hero
      const spotX = targetX + Math.sin(this.simTime * 2.1) * 0.9;
      const spotZ = targetZ + Math.cos(this.simTime * 1.7) * 0.9;
      const spotY = getSurfaceHeight(spotX, spotZ) + 0.08;
      const gimbalX = ch.x + Math.cos(ch.rotY) * 1.2;
      const gimbalY = ch.y - 0.56;
      const gimbalZ = ch.z - Math.sin(ch.rotY) * 1.2;

      _camGoal.set(spotX - gimbalX, spotY - gimbalY, spotZ - gimbalZ);
      const beamLen = Math.max(2.0, _camGoal.length());
      ch.beamMesh.visible = true;
      ch.beamMesh.position.set(gimbalX, gimbalY, gimbalZ);
      _camTargetGoal.set(spotX, spotY, spotZ);
      ch.beamMesh.lookAt(_camTargetGoal);
      ch.beamMesh.scale.set(1, 1, beamLen);
      ch.beamMat.opacity = 0.16 + 0.04 * Math.sin(this.simTime * 6.0);

      ch.spotDisc.visible = true;
      ch.spotDisc.position.set(spotX, spotY, spotZ);
      ch.spotMat.opacity = 0.25 + 0.06 * Math.sin(this.simTime * 6.0);

      // Periodic warning suppression bursts when locked closely on Hero
      const horizDist = Math.hypot(targetX - ch.x, targetZ - ch.z);
      const distRatio = THREE.MathUtils.clamp(1 - horizDist / 68, 0.12, 1.0);
      nepaliAudio.setPoliceChopperAudio(true, distRatio);

      ch.fireCooldown -= dt;
      if (ch.fireCooldown <= 0 && horizDist < 17.5) {
        ch.fireCooldown = this.wantedStars >= 5 ? 3.1 : 4.1;
        const shelteredIndoors =
          !this.drivingVehicle &&
          (this.isHeroInsideHome() ||
            this.isHeroInsideAnyBank() ||
            this.isHeroInsideAnyWeaponShop());
        const hitX = targetX + (Math.random() - 0.5) * (shelteredIndoors ? 3.2 : 1.6);
        const hitZ = targetZ + (Math.random() - 0.5) * (shelteredIndoors ? 3.2 : 1.6);
        this.spawnImpactBurst(hitX, spotY + (shelteredIndoors ? 2.4 : 0.65), hitZ);
        if (!shelteredIndoors) {
          const heroSpd = this.drivingVehicle
            ? Math.abs(this.drivingVehicle.speed)
            : Math.hypot(this.heroVx, this.heroVz);
          const chopperHitChance = heroSpd > 3.2 ? 0.36 : 0.55;
          if (
            this.simTime - this.lastPoliceBulletHitAt >= 0.42 &&
            Math.random() < chopperHitChance
          ) {
            this.lastPoliceBulletHitAt = this.simTime;
            if (this.drivingVehicle) {
              this.applyVehicleDamage(this.drivingVehicle, 6, false, 'collision', hitX, hitZ);
              this.damageHero(4, ch.x, ch.z);
            } else {
              this.damageHero(5, ch.x, ch.z);
            }
          }
        }
      }
    } else {
      // Wanted dropped below 4 stars -> disengage & fly away cleanly
      ch.beamMesh.visible = false;
      ch.spotDisc.visible = false;
      const awayX = ch.x >= 0 ? 1 : -1;
      const awayZ = ch.z >= 0 ? 1 : -1;
      ch.vx = THREE.MathUtils.damp(ch.vx, awayX * 22, 2.0, dt);
      ch.vz = THREE.MathUtils.damp(ch.vz, awayZ * 22, 2.0, dt);
      ch.x += ch.vx * dt;
      ch.z += ch.vz * dt;
      ch.y += 4.5 * dt;
      ch.rotY = Math.atan2(-ch.vz, ch.vx);
      ch.group.position.set(ch.x, ch.y, ch.z);
      ch.group.rotation.set(0, ch.rotY, -0.14);

      const dist = Math.hypot(targetX - ch.x, targetZ - ch.z);
      const distRatio = THREE.MathUtils.clamp(1 - dist / 68, 0, 1);
      nepaliAudio.setPoliceChopperAudio(true, distRatio * 0.6);

      if (dist > 62 || ch.y > 95) {
        ch.active = false;
        ch.group.visible = false;
        nepaliAudio.setPoliceChopperAudio(false);
      }
    }
  }

  private dispatchPoliceChase(incidentX: number, incidentZ: number) {
    if (!this.policeKillAlerted || this.isGameOver) return;
    this.wantedDecayTimer = Math.max(this.wantedDecayTimer, 28.0);
    nepaliAudio.playPoliceSiren();

    const now = performance.now();
    if (now - this.lastPoliceSpeakAt > 5600) {
      this.lastPoliceSpeakAt = now;
      nepaliAudio.speakNepali(
        'Nepal Police',
        'रोक्! नेपाल पुलिस! त्यहीँ उभिइराख!',
        'Rok! Nepal Police! Tyahin ubhiirakha!',
        { priority: false }
      );
    }

    const desiredCount = Math.min(4, Math.max(2, this.wantedStars + 1));
    let activeCount = 0;
    for (const n of this.npcs) {
      if (n.isPolice && !n.stationGuard && n.visible && !n.isDead && n.koTimer <= 0) {
        n.angryTimer = 32.0;
        activeCount += 1;
      }
    }

    const anchorX =
      Number.isFinite(incidentX) && Math.abs(incidentX - this.heroX) < 26
        ? incidentX
        : this.heroX;
    const anchorZ =
      Number.isFinite(incidentZ) && Math.abs(incidentZ - this.heroZ) < 26
        ? incidentZ
        : this.heroZ;
    let spawnedAny = false;

    for (let idx = 0; idx < this.npcs.length && activeCount < desiredCount; idx++) {
      const p = this.npcs[idx];
      if (!p.isPolice || p.stationGuard || p.visible || p.isDead || p.koTimer > 0) continue;

      let spawnX = THREE.MathUtils.clamp(
        anchorX + (idx % 2 === 0 ? 15 : -15),
        STREET_WORLD_BOUNDS.minX + 2,
        STREET_WORLD_BOUNDS.maxX - 2
      );
      let spawnZ = THREE.MathUtils.clamp(
        anchorZ + (idx < 2 ? 12 : -12),
        STREET_WORLD_BOUNDS.minZ + 2,
        STREET_WORLD_BOUNDS.maxZ - 2
      );

      let foundSpot = false;
      const radii = [14, 18, 22];
      for (let rIdx = 0; rIdx < radii.length && !foundSpot; rIdx++) {
        const rad = radii[rIdx];
        for (let aIdx = 0; aIdx < 8; aIdx++) {
          const ang = ((aIdx + idx * 2) * Math.PI * 2) / 8;
          const cx = THREE.MathUtils.clamp(
            anchorX + Math.cos(ang) * rad,
            STREET_WORLD_BOUNDS.minX + 2,
            STREET_WORLD_BOUNDS.maxX - 2
          );
          const cz = THREE.MathUtils.clamp(
            anchorZ + Math.sin(ang) * rad,
            STREET_WORLD_BOUNDS.minZ + 2,
            STREET_WORLD_BOUNDS.maxZ - 2
          );
          if (isWaterHazard(cx, cz)) continue;
          if (this.pushOutOfBuildingObstacles(cx, cz, 0.7, 0.7).hit) continue;
          spawnX = cx;
          spawnZ = cz;
          foundSpot = true;
          break;
        }
      }

      p.x = spawnX;
      p.z = spawnZ;
      p.y = getSurfaceHeight(spawnX, spawnZ);
      p.rotY = Math.atan2(this.heroX - spawnX, this.heroZ - spawnZ);
      p.hp = p.maxHp;
      p.isDead = false;
      p.dropSpawned = false;
      p.koTimer = 0;
      p.fallTimer = 0;
      p.stunTimer = 0;
      p.vx = 0;
      p.vz = 0;
      p.angryTimer = 32.0;
      p.attackCooldown = 0.5;
      p.swingTimer = 0;
      p.payoutAwarded = false;
      p.visible = true;
      p.rig.group.visible = true;
      p.rig.group.position.set(p.x, p.y, p.z);
      p.rig.group.rotation.set(0, p.rotY, 0);
      activeCount += 1;
      spawnedAny = true;
    }

    if (spawnedAny && this.wantedStars === 1) {
      this.pushEvent('🚓 Nepal Police Chasing! (★ Wanted!)');
    }
    this.ensurePoliceEscalation();
  }

  private spawnImpactBurst(x: number, y: number, z: number) {
    this.impactGroup.position.set(x, y, z);
    this.impactGroup.visible = true;
    this.impactTimer = 0.28;
    for (let i = 0; i < this.impactPuffs.length; i++) {
      this.impactPuffs[i].mesh.position.set(0, 0, 0);
      this.impactPuffs[i].mesh.scale.setScalar(1);
    }
  }

  private spawnBloodSpray(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    count = 10,
    intensity = 1.0
  ) {
    const baseLen = Math.hypot(dirX, dirZ) || 1;
    const bx = dirX / baseLen;
    const bz = dirZ / baseLen;
    for (let i = 0; i < count; i++) {
      const slot = this.bloodDrops[this.bloodDropCursor];
      this.bloodDropCursor = (this.bloodDropCursor + 1) % this.bloodDrops.length;
      const spread = (Math.random() - 0.5) * 2.4;
      const perpX = -bz;
      const perpZ = bx;
      const speed = (1.3 + Math.random() * 2.6) * intensity;

      slot.active = true;
      slot.landed = false;
      slot.x = x + (Math.random() - 0.5) * 0.18;
      slot.y = y + (Math.random() - 0.5) * 0.16;
      slot.z = z + (Math.random() - 0.5) * 0.18;
      slot.vx = (bx * 0.8 + perpX * spread) * speed;
      slot.vy = (1.4 + Math.random() * 2.1) * intensity;
      slot.vz = (bz * 0.8 + perpZ * spread) * speed;
      slot.life = 0;
      slot.maxLife = 0.85 + Math.random() * 0.65;
      slot.groundY = getSurfaceHeight(slot.x, slot.z) + 0.015;

      slot.mesh.visible = true;
      slot.mesh.position.set(slot.x, slot.y, slot.z);
      const s = 0.75 + Math.random() * 0.75;
      slot.mesh.scale.set(s, s, s);
    }
  }

  private spawnBloodPool(x: number, z: number, targetScale = 1.0, ttl = 14.2) {
    const pool = this.bloodPools[this.bloodPoolCursor];
    this.bloodPoolCursor = (this.bloodPoolCursor + 1) % this.bloodPools.length;
    pool.active = true;
    pool.age = 0;
    pool.ttl = ttl;
    pool.startScale = 0.22;
    pool.targetScale = targetScale;
    pool.mat.opacity = 0.92;
    pool.mesh.visible = true;
    pool.mesh.position.set(x, getSurfaceHeight(x, z) + 0.014, z);
    pool.mesh.rotation.y = Math.random() * Math.PI * 2;
    pool.mesh.scale.setScalar(pool.startScale);
  }

  private getVehicleEdgeDistance(v: ManagedVehicle, px: number, pz: number): number {
    const dx = px - v.x;
    const dz = pz - v.z;
    const cosR = Math.cos(v.rotY);
    const sinR = Math.sin(v.rotY);
    const lx = dx * cosR - dz * sinR - v.centerOffset;
    const lz = dx * sinR + dz * cosR;
    const ex = Math.max(0, Math.abs(lx) - v.halfLen);
    const ez = Math.max(0, Math.abs(lz) - v.halfWid);
    return Math.hypot(ex, ez);
  }

  private findNearestVehicle(maxEdgeDist: number): ManagedVehicle | null {
    let best: ManagedVehicle | null = null;
    let bestDist = maxEdgeDist;
    for (const v of this.vehicles) {
      if (
        v.state === 'player' ||
        v.state === 'wrecked' ||
        v.damageStage === 'wrecked' ||
        v.densityCulled
      ) {
        continue;
      }
      const allowedReach = v.kind === 'boat' ? Math.max(maxEdgeDist, 4.6) : maxEdgeDist;
      const d = this.getVehicleEdgeDistance(v, this.heroX, this.heroZ);
      if (d <= allowedReach && (best === null || d < bestDist)) {
        best = v;
        bestDist = d;
      }
    }
    return best;
  }

  private pushOutOfBuildingObstacles(
    x: number,
    z: number,
    padX: number,
    padZ: number
  ): { x: number; z: number; hit: boolean } {
    let outX = x;
    let outZ = z;
    let hit = false;

    for (const ob of this.buildingObstacles) {
      const minX = ob.minX - padX;
      const maxX = ob.maxX + padX;
      const minZ = ob.minZ - padZ;
      const maxZ = ob.maxZ + padZ;
      if (outX > minX && outX < maxX && outZ > minZ && outZ < maxZ) {
        hit = true;
        const dLeft = outX - minX;
        const dRight = maxX - outX;
        const dTop = outZ - minZ;
        const dBottom = maxZ - outZ;
        const minPen = Math.min(dLeft, dRight, dTop, dBottom);
        if (minPen === dLeft) outX = minX;
        else if (minPen === dRight) outX = maxX;
        else if (minPen === dTop) outZ = minZ;
        else outZ = maxZ;
      }
    }

    return { x: outX, z: outZ, hit };
  }

  private clampPersonToDistrict(nx: number, nz: number): { x: number; z: number } {
    const cx = THREE.MathUtils.clamp(
      nx,
      STREET_WORLD_BOUNDS.minX + PERSON_RADIUS,
      STREET_WORLD_BOUNDS.maxX - PERSON_RADIUS
    );
    const cz = THREE.MathUtils.clamp(
      nz,
      STREET_WORLD_BOUNDS.minZ,
      STREET_WORLD_BOUNDS.maxZ - PERSON_RADIUS
    );
    const pushed = this.pushOutOfBuildingObstacles(cx, cz, PERSON_RADIUS, PERSON_RADIUS);
    let px = pushed.x;
    let pz = pushed.z;

    // Keep street pedestrians and pursuit police out of Hero's 4-room house
    const homePad = PERSON_RADIUS + 0.22;
    if (
      px > HERO_HOME_BOUNDS.minX - homePad &&
      px < HERO_HOME_BOUNDS.maxX + homePad &&
      pz > HERO_HOME_BOUNDS.minZ - homePad &&
      pz < HERO_HOME_BOUNDS.maxZ + homePad
    ) {
      const dL = px - (HERO_HOME_BOUNDS.minX - homePad);
      const dR = HERO_HOME_BOUNDS.maxX + homePad - px;
      const dN = pz - (HERO_HOME_BOUNDS.minZ - homePad);
      const dS = HERO_HOME_BOUNDS.maxZ + homePad - pz;
      const m = Math.min(dL, dR, dN, dS);
      if (m === dN) pz = HERO_HOME_BOUNDS.minZ - homePad;
      else if (m === dS) pz = HERO_HOME_BOUNDS.maxZ + homePad;
      else if (m === dL) px = HERO_HOME_BOUNDS.minX - homePad;
      else px = HERO_HOME_BOUNDS.maxX + homePad;
    }

    // Bank building interior wall colliders (so bank guards & chasing officers stay inside walls/doorways cleanly)
    for (let bIdx = 0; bIdx < this.bankInstances.length; bIdx++) {
      const bank = this.bankInstances[bIdx];
      const bRes = resolveBankPersonCollision(bank.spec, px, pz, PERSON_RADIUS * 0.72);
      px = bRes.x;
      pz = bRes.z;
    }

    // Weapon Shop interior/exterior wall & counter colliders
    for (let sIdx = 0; sIdx < this.weaponShopInstances.length; sIdx++) {
      const sRes = resolveWeaponShopPersonCollision(
        this.weaponShopInstances[sIdx].spec,
        px,
        pz,
        PERSON_RADIUS * 0.72
      );
      px = sRes.x;
      pz = sRes.z;
    }

    return {
      x: THREE.MathUtils.clamp(
        px,
        STREET_WORLD_BOUNDS.minX + PERSON_RADIUS,
        STREET_WORLD_BOUNDS.maxX - PERSON_RADIUS
      ),
      z: THREE.MathUtils.clamp(
        pz,
        STREET_WORLD_BOUNDS.minZ,
        STREET_WORLD_BOUNDS.maxZ - PERSON_RADIUS
      ),
    };
  }

  private resolveHeroCollision(
    nx: number,
    nz: number,
    triggerBump = false,
    heroSpeed = 0
  ): { x: number; z: number } {
    let x = THREE.MathUtils.clamp(nx, STREET_WORLD_BOUNDS.minX, STREET_WORLD_BOUNDS.maxX);
    let z = THREE.MathUtils.clamp(nz, STREET_WORLD_BOUNDS.minZ, STREET_WORLD_BOUNDS.maxZ);

    // Hero's 4-room house walls, partition doorways (Hall, Kitchen, Bedroom, Bathroom) & furniture colliders
    if (
      x > HERO_HOME_BOUNDS.minX - 0.85 &&
      x < HERO_HOME_BOUNDS.maxX + 0.85 &&
      z > HERO_HOME_BOUNDS.minZ - 0.85 &&
      z < HERO_HOME_BOUNDS.maxZ + 0.85
    ) {
      const homePad = PERSON_RADIUS * 0.72;
      for (let pass = 0; pass < 2; pass++) {
        for (let c = 0; c < HERO_HOME_COLLIDERS.length; c++) {
          const r = HERO_HOME_COLLIDERS[c];
          const minX = r.minX - homePad;
          const maxX = r.maxX + homePad;
          const minZ = r.minZ - homePad;
          const maxZ = r.maxZ + homePad;
          if (x > minX && x < maxX && z > minZ && z < maxZ) {
            const dL = x - minX;
            const dR = maxX - x;
            const dN = z - minZ;
            const dS = maxZ - z;
            const m = Math.min(dL, dR, dN, dS);
            if (m === dL) x = minX;
            else if (m === dR) x = maxX;
            else if (m === dN) z = minZ;
            else z = maxZ;
          }
        }
      }
    }

    // Block flanking heritage shops left (x in -15.0..-5.55, z in 0.38..3.35) & right (x in 5.55..15.0, z in 0.38..3.35)
    if (z > 0.38 && z < 3.35) {
      if (x < -5.55 && x > -15.0) {
        const dFront = z - 0.38;
        const dBack = 3.35 - z;
        const dLeft = x - -15.0;
        const dRight = -5.55 - x;
        const m = Math.min(dFront, dBack, dLeft, dRight);
        if (m === dFront) z = 0.38;
        else if (m === dBack) z = 3.35;
        else if (m === dLeft) x = -15.0;
        else x = -5.55;
      } else if (x > 5.55 && x < 15.0) {
        const dFront = z - 0.38;
        const dBack = 3.35 - z;
        const dLeft = x - 5.55;
        const dRight = 15.0 - x;
        const m = Math.min(dFront, dBack, dLeft, dRight);
        if (m === dFront) z = 0.38;
        else if (m === dBack) z = 3.35;
        else if (m === dLeft) x = 5.55;
        else x = 15.0;
      }
    }

    // Solid separation from all district buildings & plaza monuments
    const pushedObs = this.pushOutOfBuildingObstacles(x, z, PERSON_RADIUS, PERSON_RADIUS);
    x = pushedObs.x;
    z = pushedObs.z;

    // Enterable Bank exterior/interior walls, vault door walls, teller counters, ATM & cash crates
    for (let bIdx = 0; bIdx < this.bankInstances.length; bIdx++) {
      const bRes = resolveBankPersonCollision(
        this.bankInstances[bIdx].spec,
        x,
        z,
        PERSON_RADIUS * 0.72
      );
      x = bRes.x;
      z = bRes.z;
    }

    // Enterable Weapon Shop exterior/interior walls, racks & glass sales counter
    for (let sIdx = 0; sIdx < this.weaponShopInstances.length; sIdx++) {
      const sRes = resolveWeaponShopPersonCollision(
        this.weaponShopInstances[sIdx].spec,
        x,
        z,
        PERSON_RADIUS * 0.72
      );
      x = sRes.x;
      z = sRes.z;
    }

    // Prevent stepping off riverbanks/streams into deep water (bridges remain fully walkable!)
    if (isWaterHazard(x, z)) {
      if (!isWaterHazard(this.heroX, z)) x = this.heroX;
      else if (!isWaterHazard(x, this.heroZ)) z = this.heroZ;
      else {
        x = this.heroX;
        z = this.heroZ;
      }
    }

    // Solid separation from street vehicles
    for (const v of this.vehicles) {
      if (v === this.drivingVehicle || v.altitude > 1.8) continue;
      const dx = x - v.x;
      const dz = z - v.z;
      const cosR = Math.cos(v.rotY);
      const sinR = Math.sin(v.rotY);
      const localX = dx * cosR - dz * sinR - v.centerOffset;
      const localZ = dx * sinR + dz * cosR;
      const padL = v.halfLen + PERSON_RADIUS * 0.85;
      const padW = v.halfWid + PERSON_RADIUS * 0.85;
      if (Math.abs(localX) < padL && Math.abs(localZ) < padW) {
        const pushX = padL - Math.abs(localX);
        const pushZ = padW - Math.abs(localZ);
        let adjLX = localX;
        let adjLZ = localZ;
        if (pushX < pushZ) {
          adjLX = localX >= 0 ? padL : -padL;
        } else {
          adjLZ = localZ >= 0 ? padW : -padW;
        }
        const shiftedX = adjLX + v.centerOffset;
        x = v.x + shiftedX * cosR + adjLZ * sinR;
        z = v.z - shiftedX * sinR + adjLZ * cosR;
      }
    }

    // Solid separation & real-life stumble/fall + 'neu khojne' reaction against street NPCs!
    for (const npc of this.npcs) {
      if (!npc.visible || npc.koTimer > 0) continue;
      const sepTarget = npc.fallTimer > 0 ? PERSON_RADIUS * 1.15 : MIN_PERSON_SEP;
      const dx = x - npc.x;
      const dz = z - npc.z;
      const dist = Math.hypot(dx, dz);
      if (dist < sepTarget) {
        const nxDir = dist > 0.001 ? dx / dist : -Math.sin(this.heroRotY);
        const nzDir = dist > 0.001 ? dz / dist : -Math.cos(this.heroRotY);
        const overlap = sepTarget - dist;

        x += nxDir * (overlap * 0.58);
        z += nzDir * (overlap * 0.58);
        if (npc.fallTimer <= 0) {
          const npcPos = this.clampPersonToDistrict(
            npc.x - nxDir * (overlap * 0.42),
            npc.z - nzDir * (overlap * 0.42)
          );
          npc.x = npcPos.x;
          npc.z = npcPos.z;
        }

        if (
          triggerBump &&
          !this.isGameOver &&
          npc.fallTimer <= 0 &&
          npc.bumpCooldown <= 0 &&
          npc.neuCooldown <= 0 &&
          !npc.isDead &&
          (heroSpeed > 0.35 || Math.abs(npc.baseSpeed) > 0.2)
        ) {
          npc.bumpCooldown = 0.85;
          npc.bumpCount += 1;
          const isHardBump = heroSpeed > 3.1 || npc.bumpCount >= 2;
          const impulse = isHardBump ? 4.4 : 2.6;

          npc.vx = -nxDir * impulse;
          npc.vz = -nzDir * impulse;
          npc.rotY = Math.atan2(nxDir, nzDir);
          npc.angryTimer = 6.2;
          npc.calmWalkTimer = 0;
          npc.attackCooldown = 0.45;

          this.spawnImpactBurst(npc.x, npc.y + 1.0, npc.z);
          nepaliAudio.playPunchHit(false);
          this.speakConfrontationLine();

          if (isHardBump) {
            npc.fallTimer = 1.45;
            this.pushEvent('🤕 Ladiyo! Uthdai Neu Khojyo!');
          } else {
            npc.stunTimer = 0.62;
            this.pushEvent('😤 "Oi! Herera hid!" — Neu Khojyo!');
          }
        }
      }
    }

    return {
      x: THREE.MathUtils.clamp(x, STREET_WORLD_BOUNDS.minX, STREET_WORLD_BOUNDS.maxX),
      z: THREE.MathUtils.clamp(z, STREET_WORLD_BOUNDS.minZ, STREET_WORLD_BOUNDS.maxZ),
    };
  }

  private resolveVehicleCollision(
    v: ManagedVehicle,
    nx: number,
    nz: number
  ): { x: number; z: number; hitWall: boolean } {
    const pad = Math.max(v.halfWid, 0.52);
    let x = THREE.MathUtils.clamp(
      nx,
      STREET_WORLD_BOUNDS.minX + pad,
      STREET_WORLD_BOUNDS.maxX - pad
    );
    let z = THREE.MathUtils.clamp(
      nz,
      STREET_WORLD_BOUNDS.minZ + pad,
      STREET_WORLD_BOUNDS.maxZ - pad
    );
    let hitWall = x !== nx || z !== nz;

    // Prevent driving into Hero Home (full 8m x 8m footprint) & flanking side heritage shops
    const homeMinX = HERO_HOME_BOUNDS.minX - 0.12 - v.halfWid;
    const homeMaxX = HERO_HOME_BOUNDS.maxX + 0.12 + v.halfWid;
    const homeMinZ = -0.15 - v.halfWid;
    const homeMaxZ = HERO_HOME_BOUNDS.maxZ + 0.15 + v.halfWid;
    if (x > homeMinX && x < homeMaxX && z > homeMinZ && z < homeMaxZ) {
      const dL = x - homeMinX;
      const dR = homeMaxX - x;
      const dN = z - homeMinZ;
      const dS = homeMaxZ - z;
      const m = Math.min(dL, dR, dN, dS);
      if (m === dN) z = homeMinZ;
      else if (m === dS) z = homeMaxZ;
      else if (m === dL) x = homeMinX;
      else x = homeMaxX;
      hitWall = true;
    }

    const minFrontZ = -0.35 - v.halfWid;
    const maxShopZ = 3.35 + v.halfWid;
    if (z > minFrontZ && z < maxShopZ) {
      const hitLeftShops = x > -15.2 - v.halfWid && x < -5.3 + v.halfWid;
      const hitRightShops = x > 5.3 - v.halfWid && x < 15.2 + v.halfWid;
      if (hitLeftShops || hitRightShops) {
        if (Math.abs(z - minFrontZ) <= Math.abs(maxShopZ - z)) {
          z = minFrontZ;
        } else {
          z = maxShopZ;
        }
        hitWall = true;
      }
    }

    // Prevent driving vehicles inside Bank buildings & porch ATM/crates
    for (let bIdx = 0; bIdx < this.bankInstances.length; bIdx++) {
      const bankSpec = this.bankInstances[bIdx].spec;
      const local = worldToBankLocal(bankSpec, x, z);
      const bMinX = -BANK_HALF_W - 0.12 - v.halfWid;
      const bMaxX = BANK_HALF_W + 0.12 + v.halfWid;
      const bMinZ = -BANK_HALF_D - 0.12 - v.halfWid;
      const bMaxZ = BANK_HALF_D + 0.68 + v.halfWid;
      if (local.lx > bMinX && local.lx < bMaxX && local.lz > bMinZ && local.lz < bMaxZ) {
        let lx = local.lx;
        let lz = local.lz;
        const dL = lx - bMinX;
        const dR = bMaxX - lx;
        const dN = lz - bMinZ;
        const dS = bMaxZ - lz;
        const m = Math.min(dL, dR, dN, dS);
        if (m === dN) lz = bMinZ;
        else if (m === dS) lz = bMaxZ;
        else if (m === dL) lx = bMinX;
        else lx = bMaxX;
        const pushedWorld = bankLocalToWorld(bankSpec, lx, lz);
        x = pushedWorld.x;
        z = pushedWorld.z;
        hitWall = true;
      }
    }

    // Prevent driving vehicles inside Weapon Shop buildings & porch crates
    for (let sIdx = 0; sIdx < this.weaponShopInstances.length; sIdx++) {
      const shopSpec = this.weaponShopInstances[sIdx].spec;
      const local = worldToWeaponShopLocal(shopSpec, x, z);
      const sMinX = -WEAPON_SHOP_HALF_W - 0.12 - v.halfWid;
      const sMaxX = WEAPON_SHOP_HALF_W + 0.12 + v.halfWid;
      const sMinZ = -WEAPON_SHOP_HALF_D - 0.12 - v.halfWid;
      const sMaxZ = WEAPON_SHOP_HALF_D + 0.56 + v.halfWid;
      if (local.lx > sMinX && local.lx < sMaxX && local.lz > sMinZ && local.lz < sMaxZ) {
        let lx = local.lx;
        let lz = local.lz;
        const dL = lx - sMinX;
        const dR = sMaxX - lx;
        const dN = lz - sMinZ;
        const dS = sMaxZ - lz;
        const m = Math.min(dL, dR, dN, dS);
        if (m === dN) lz = sMinZ;
        else if (m === dS) lz = sMaxZ;
        else if (m === dL) lx = sMinX;
        else lx = sMaxX;
        const pushedWorld = weaponShopLocalToWorld(shopSpec, lx, lz);
        x = pushedWorld.x;
        z = pushedWorld.z;
        hitWall = true;
      }
    }

    // Prevent driving through district buildings, Chowk monuments & solid Jungle trees along full vehicle length
    const fx = Math.cos(v.rotY);
    const fz = -Math.sin(v.rotY);
    const endReach = Math.max(0, v.halfLen - pad * 0.72);
    const cxCenter = x + fx * v.centerOffset;
    const czCenter = z + fz * v.centerOffset;
    const checkOffsets = endReach > 0.25 ? [-endReach, 0, endReach] : [0];
    for (let k = 0; k < checkOffsets.length; k++) {
      const off = checkOffsets[k];
      const probeX = cxCenter + fx * off;
      const probeZ = czCenter + fz * off;
      const pushed = this.pushOutOfBuildingObstacles(probeX, probeZ, pad, pad);
      if (pushed.hit) {
        x += pushed.x - probeX;
        z += pushed.z - probeZ;
        hitWall = true;
      }
    }

    // Boats stay afloat inside Phewa Lake (avoiding shores, Tal Barahi Island & pier decks)
    if (v.kind === 'boat') {
      const fxB = Math.cos(v.rotY);
      const fzB = -Math.sin(v.rotY);
      const isBoatSpotValid = (bx: number, bz: number): boolean => {
        const samples = [-v.halfLen * 0.65, 0, v.halfLen * 0.65];
        for (let s = 0; s < samples.length; s++) {
          const sx = bx + fxB * samples[s];
          const sz = bz + fzB * samples[s];
          if (!isInsidePhewaLake(sx, sz) || isPointOnPhewaPier(sx, sz)) {
            return false;
          }
          // Keep slight clearance from Tal Barahi Island shoreline
          if (isInsidePhewaIsland(sx, sz)) {
            return false;
          }
        }
        return true;
      };
      if (!isBoatSpotValid(x, z)) {
        if (isBoatSpotValid(v.x, z)) {
          x = v.x;
        } else if (isBoatSpotValid(x, v.z)) {
          z = v.z;
        } else {
          x = v.x;
          z = v.z;
        }
        hitWall = true;
      }
      return { x, z, hitWall };
    }

    // Keep ground/taxiing vehicles cleanly on riverbanks & bridge decks (airborne planes/helicopters fly over rivers)
    if (!((v.kind === 'plane' || v.kind === 'helicopter') && v.altitude > 1.2)) {
      const activeBridge = isPointInsideBridge(v.x, v.z);
      if (activeBridge && activeBridge.style === 'footbridge') {
        if (!isPointInsideBridge(v.x, v.z) || isWaterHazard(x, z)) {
          x = v.x;
          z = v.z;
          hitWall = true;
        }
      } else if (isWaterHazard(x, z)) {
        if (!isWaterHazard(v.x, z)) {
          x = v.x;
        } else if (!isWaterHazard(x, v.z)) {
          z = v.z;
        } else {
          x = v.x;
          z = v.z;
        }
        hitWall = true;
      }

      // Guard steep un-drivable rocky mountain cliffs (> ~42 deg slope high up)
      const stepD = Math.hypot(x - v.x, z - v.z);
      if (stepD > 0.01) {
        const curH = getSurfaceHeight(v.x, v.z);
        const nxtH = getSurfaceHeight(x, z);
        if (nxtH > 4.2 && nxtH - curH > stepD * 0.92) {
          x = v.x;
          z = v.z;
          hitWall = true;
        }
      }
    }

    return {
      x: THREE.MathUtils.clamp(x, STREET_WORLD_BOUNDS.minX + pad, STREET_WORLD_BOUNDS.maxX - pad),
      z: THREE.MathUtils.clamp(z, STREET_WORLD_BOUNDS.minZ + pad, STREET_WORLD_BOUNDS.maxZ - pad),
      hitWall,
    };
  }

  /**
   * Exact 2D Separating Axis Theorem (SAT) Oriented Bounding Box intersection between two vehicles.
   * Returns penetration depth and unit push normal pointing from A toward B, or null if separated.
   */
  private computeVehicleOBBCollision(
    a: ManagedVehicle,
    b: ManagedVehicle
  ): { overlap: number; nx: number; nz: number } | null {
    const afx = Math.cos(a.rotY);
    const afz = -Math.sin(a.rotY);
    const arx = Math.sin(a.rotY);
    const arz = Math.cos(a.rotY);

    const bfx = Math.cos(b.rotY);
    const bfz = -Math.sin(b.rotY);
    const brx = Math.sin(b.rotY);
    const brz = Math.cos(b.rotY);

    const acx = a.x + afx * a.centerOffset;
    const acz = a.z + afz * a.centerOffset;
    const bcx = b.x + bfx * b.centerOffset;
    const bcz = b.z + bfz * b.centerOffset;

    const dx = bcx - acx;
    const dz = bcz - acz;

    const maxReach = a.halfLen + b.halfLen + a.halfWid + b.halfWid + 0.4;
    if (Math.abs(dx) > maxReach || Math.abs(dz) > maxReach) return null;

    let minOverlap = Infinity;
    let bestNx = 1;
    let bestNz = 0;

    const testAxis = (ux: number, uz: number): boolean => {
      const projA =
        Math.abs(ux * afx + uz * afz) * a.halfLen + Math.abs(ux * arx + uz * arz) * a.halfWid;
      const projB =
        Math.abs(ux * bfx + uz * bfz) * b.halfLen + Math.abs(ux * brx + uz * brz) * b.halfWid;
      const centerProj = dx * ux + dz * uz;
      const overlap = projA + projB - Math.abs(centerProj);
      if (overlap <= 0) return false;
      if (overlap < minOverlap) {
        minOverlap = overlap;
        const sign = centerProj >= 0 ? 1 : -1;
        bestNx = ux * sign;
        bestNz = uz * sign;
      }
      return true;
    };

    if (!testAxis(afx, afz)) return null;
    if (!testAxis(arx, arz)) return null;
    if (!testAxis(bfx, bfz)) return null;
    if (!testAxis(brx, brz)) return null;

    if (minOverlap <= 0.0005 || !Number.isFinite(minOverlap)) return null;
    return { overlap: minOverlap, nx: bestNx, nz: bestNz };
  }

  private updateBloodFx(dt: number) {
    for (let i = 0; i < this.bloodDrops.length; i++) {
      const d = this.bloodDrops[i];
      if (!d.active) continue;
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      if (!d.landed) {
        d.x += d.vx * dt;
        d.z += d.vz * dt;
        d.y += d.vy * dt;
        d.vy -= 13.5 * dt;
        if (d.y <= d.groundY) {
          d.y = d.groundY;
          d.landed = true;
          d.vx = 0;
          d.vy = 0;
          d.vz = 0;
          d.mesh.scale.set(1.8, 0.25, 1.8);
        }
        d.mesh.position.set(d.x, d.y, d.z);
      }
    }

    for (let i = 0; i < this.bloodPools.length; i++) {
      const p = this.bloodPools[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.ttl) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const spreadT = Math.min(1, p.age / 1.65);
      const easeOut = 1 - Math.pow(1 - spreadT, 3);
      const curScale = THREE.MathUtils.lerp(p.startScale, p.targetScale, easeOut);
      p.mesh.scale.setScalar(curScale);
      const fadeStart = p.ttl - 2.0;
      p.mat.opacity =
        p.age > fadeStart ? 0.92 * Math.max(0, 1 - (p.age - fadeStart) / 2.0) : 0.92;
    }
  }

  private cancelBulletCam() {
    this.bulletCam = null;
    if (this.cinematicBulletGroup) {
      this.cinematicBulletGroup.visible = false;
    }
    for (let i = 0; i < this.bulletWakePool.length; i++) {
      this.bulletWakePool[i].active = false;
      this.bulletWakePool[i].mesh.visible = false;
    }
  }

  private spawnBulletWakeRing(x: number, y: number, z: number, tx: number, ty: number, tz: number) {
    const slot = this.bulletWakePool[this.bulletWakeCursor];
    if (!slot) return;
    this.bulletWakeCursor = (this.bulletWakeCursor + 1) % this.bulletWakePool.length;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.48;
    slot.mesh.position.set(x, y, z);
    slot.mesh.lookAt(tx, ty, tz);
    slot.mesh.scale.setScalar(0.75);
    slot.mat.opacity = 0.78;
    slot.mesh.visible = true;
  }

  private updateBulletWakePool(rawDt: number) {
    for (let i = 0; i < this.bulletWakePool.length; i++) {
      const w = this.bulletWakePool[i];
      if (!w.active) continue;
      w.age += rawDt;
      if (w.age >= w.maxAge) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }
      const p = w.age / w.maxAge;
      w.mesh.scale.setScalar(0.75 + p * 2.5);
      w.mat.opacity = 0.78 * (1 - p);
    }
  }

  private updateAimReticle(camera: THREE.PerspectiveCamera) {
    if (!this.aimReticleGroup || !this.aimReticleRingMat) return;
    if (
      this.isGameOver ||
      this.drivingVehicle ||
      this.equippedWeapon !== 'gun' ||
      this.gunAmmo <= 0 ||
      this.bulletCam !== null
    ) {
      this.aimReticleGroup.visible = false;
      this.headshotTargetReady = false;
      return;
    }

    const aim = this.findPistolNpcTarget();
    if (!aim) {
      this.aimReticleGroup.visible = false;
      this.headshotTargetReady = false;
      return;
    }

    this.headshotTargetReady = aim.isHeadshot;
    aim.npc.rig.head.getWorldPosition(_headWorldPos);
    const targetY = aim.isHeadshot ? _headWorldPos.y : aim.npc.y + 1.08;
    this.aimReticleGroup.position.set(_headWorldPos.x, targetY, _headWorldPos.z);
    this.aimReticleGroup.quaternion.copy(camera.quaternion);
    const pulse = aim.isHeadshot ? 1.0 + Math.sin(this.simTime * 11) * 0.12 : 0.82;
    this.aimReticleGroup.scale.setScalar(pulse);
    this.aimReticleRingMat.color.setHex(aim.isHeadshot ? 0xef4444 : 0xfbbf24);
    this.aimReticleRingMat.opacity = aim.isHeadshot ? 0.92 : 0.45;
    this.aimReticleGroup.visible = true;
  }

  public update(
    rawDt: number,
    camera: THREE.PerspectiveCamera,
    orbitTarget: THREE.Vector3
  ) {
    if (!this.bulletCam) {
      this.currentCameraFov = camera.fov;
    }

    let timeScale = 1.0;
    if (this.bulletCam) {
      if (this.bulletCam.phase === 'flight') {
        timeScale = 0.09;
      } else if (this.bulletCam.phase === 'impact') {
        timeScale = 0.16;
      } else {
        const recT = Math.min(1, this.bulletCam.elapsed / Math.max(0.05, this.bulletCam.recoverDuration));
        timeScale = THREE.MathUtils.lerp(0.24, 1.0, recT);
      }
    }
    const dt = rawDt * timeScale;
    this.simTime += dt;

    if (this.eventClearTimer > 0) {
      this.eventClearTimer -= rawDt;
      if (this.eventClearTimer <= 0) {
        this.eventText = null;
      }
    }

    if (this.impactTimer > 0) {
      this.impactTimer = Math.max(0, this.impactTimer - dt);
      const t = 1 - this.impactTimer / 0.28;
      for (let i = 0; i < this.impactPuffs.length; i++) {
        const p = this.impactPuffs[i];
        p.mesh.position.set(p.vx * t * 0.45, p.vy * t * 0.45, p.vz * t * 0.45);
        p.mesh.scale.setScalar(Math.max(0.1, 1 - t * 0.85));
      }
      if (this.impactTimer <= 0) {
        this.impactGroup.visible = false;
      }
    }

    this.updateBloodFx(dt);
    this.updateFireAndExplosionFx(dt);
    this.updateWeaponDropsAndTracers(dt);
    this.updateBulletWakePool(rawDt);

    if (this.respawnLockTimer > 0) {
      this.respawnLockTimer = Math.max(0, this.respawnLockTimer - dt);
    }
    if (this.heroHurtFlash > 0) {
      this.heroHurtFlash = Math.max(0, this.heroHurtFlash - dt);
    }

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.comboHits = 0;
      }
    }

    if (this.wantedStars > 0) {
      this.wantedDecayTimer -= dt;
      if (this.wantedDecayTimer <= 0) {
        this.wantedStars = Math.max(0, this.wantedStars - 1);
        this.wantedDecayTimer = 9.0;
        if (this.wantedStars === 0) {
          this.policeKillAlerted = false;
        }
      }
    }

    // Animate detailed articulated soaring sky birds above Kathmandu Valley, hills & airport
    const birdFocusX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
    const birdFocusZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
    for (let i = 0; i < this.skyBirds.length; i++) {
      const b = this.skyBirds[i];
      if (!b.group.visible) continue;
      b.phase += b.angularSpeed * dt;
      b.flapPhase += b.flapSpeed * dt;
      if (Math.hypot(b.cx - birdFocusX, b.cz - birdFocusZ) > 185) continue;
      const x = b.cx + Math.cos(b.phase) * b.rx;
      const z = b.cz + Math.sin(b.phase) * b.rz;
      const vx = -Math.sin(b.phase) * b.rx * b.angularSpeed;
      const vz = Math.cos(b.phase) * b.rz * b.angularSpeed;
      const thermalBob = Math.sin(b.phase * 2.0 + i) * 0.65;
      b.group.position.set(x, b.baseY + thermalBob, z);
      b.group.rotation.set(
        thermalBob * 0.08,
        Math.atan2(vx, vz),
        b.angularSpeed > 0 ? -0.18 : 0.18
      );
      // Natural alternating wingbeat + soaring glide with articulated outer wingtip flex
      const glideGate = Math.sin(b.phase * 1.5 + i * 0.7);
      const flapAmp = glideGate > -0.25 ? 0.56 : 0.09;
      const flapAngle = Math.sin(b.flapPhase) * flapAmp + 0.08;
      const outerFlex = Math.sin(b.flapPhase - 0.68) * flapAmp * 0.78;
      b.leftWing.rotation.z = -flapAngle;
      b.rightWing.rotation.z = flapAngle;
      b.leftOuterWing.rotation.z = -outerFlex;
      b.rightOuterWing.rotation.z = outerFlex;
    }

    // 0b. Proximity-based crowd & traffic streaming across regional cities
    this.cullUpdateAccum += dt;
    if (this.cullUpdateAccum >= 0.35) {
      this.cullUpdateAccum = 0;
      this.updateProximityCulling(false);
    }

    // 1. Update All Vehicles (Traffic AI + Police Pursuit + Player Driving + Solid OBB Collisions)
    this.updateVehicles(dt);
    this.updatePoliceHelicopter(dt);

    // Pulse Nepal Police Office rooftop emergency beacons across all cities
    if (this.policeOfficeBeacons.length > 0) {
      const rate = this.wantedStars > 0 ? 7.5 : 1.4;
      const alt = Math.floor(this.simTime * rate) % 2 === 0;
      const hi = this.wantedStars > 0 ? 3.2 : 1.45;
      const lo = this.wantedStars > 0 ? 0.25 : 0.45;
      for (let i = 0; i < this.policeOfficeBeacons.length; i++) {
        const b = this.policeOfficeBeacons[i];
        b.red.emissiveIntensity = alt ? hi : lo;
        b.blue.emissiveIntensity = alt ? lo : hi;
      }
    }

    // 1b. Update Visible Bank & Weapon Shop Doors, Cutaway Roofs, Vault Alarm Lights & Restock Cooldowns
    const bankFocusX = this.drivingVehicle ? -9999 : this.heroX;
    const bankFocusZ = this.drivingVehicle ? -9999 : this.heroZ;
    for (let i = 0; i < this.bankInstances.length; i++) {
      const bank = this.bankInstances[i];
      if (bank.group.visible) {
        bank.update(this.simTime, dt, bankFocusX, bankFocusZ);
      } else {
        if (bank.alarmTimer > 0) {
          bank.alarmTimer = Math.max(0, bank.alarmTimer - dt);
        }
        for (let zi = 0; zi < bank.zones.length; zi++) {
          const z = bank.zones[zi];
          if (z.cooldownTimer > 0) {
            z.cooldownTimer = Math.max(0, z.cooldownTimer - dt);
            if (z.cooldownTimer <= 0) {
              z.visualScale = 1;
              z.lootGroup.visible = true;
              z.lootGroup.scale.setScalar(1);
            }
          }
        }
      }
    }
    for (let i = 0; i < this.weaponShopInstances.length; i++) {
      const shop = this.weaponShopInstances[i];
      if (shop.group.visible) {
        shop.update(this.simTime, dt, bankFocusX, bankFocusZ);
      }
    }

    // 2. Update Hero Locomotion / Driving Pose / Brawl Attacks / Death Collapse
    this.updateHeroOnStreet(dt);
    const aircraftAlt =
      this.drivingVehicle &&
      (this.drivingVehicle.kind === 'plane' || this.drivingVehicle.kind === 'helicopter')
        ? this.drivingVehicle.altitude
        : 0;
    const isHeroIndoorsNow =
      !this.drivingVehicle &&
      (this.isHeroInsideHome() ||
        this.isHeroInsideAnyBank() ||
        this.isHeroInsideAnyWeaponShop());
    nepaliAudio.setOutdoorSkyBirds(!this.isGameOver, aircraftAlt, isHeroIndoorsNow);

    // Compute distance from current player focus to nearest river/lake for realistic water ambience
    const waterFocusX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
    const waterFocusZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
    let minWaterDist = 999;
    if (waterFocusX >= -202 && waterFocusX <= 224) {
      const distBagmati = Math.max(
        0,
        Math.abs(waterFocusZ - getRiverCenterZ(waterFocusX)) - getRiverHalfWidth(waterFocusX)
      );
      if (distBagmati < minWaterDist) minWaterDist = distBagmati;
    }
    if (waterFocusZ >= 42 && waterFocusZ <= 96 && Math.abs(waterFocusX) < 42) {
      const distStream = Math.max(
        0,
        Math.abs(waterFocusX - getGodawariStreamCenterX(waterFocusZ)) - 3.0
      );
      if (distStream < minWaterDist) minWaterDist = distStream;
    }
    if (waterFocusX >= -114 && waterFocusX <= 134 && waterFocusZ >= 204) {
      const distRapti = Math.max(0, Math.abs(waterFocusZ - getRaptiRiverCenterZ(waterFocusX)) - 4.4);
      if (distRapti < minWaterDist) minWaterDist = distRapti;
    }
    if (waterFocusX <= -260) {
      if (isInsidePhewaLake(waterFocusX, waterFocusZ)) {
        minWaterDist = 0;
      } else {
        const dxEast = Math.max(0, waterFocusX - -298.0);
        const dxWest = Math.max(0, -351.0 - waterFocusX);
        const dzNorth = Math.max(0, -46.0 - waterFocusZ);
        const dzSouth = Math.max(0, waterFocusZ - 74.0);
        const distPhewa = Math.hypot(Math.max(dxEast, dxWest), Math.max(dzNorth, dzSouth));
        if (distPhewa < minWaterDist) minWaterDist = distPhewa;
      }
    }
    nepaliAudio.updateRiverAmbience(minWaterDist, !this.isGameOver && aircraftAlt < 22);

    if (this.drivingVehicle && !this.isGameOver) {
      const dv = this.drivingVehicle;
      const speedRatio = Math.min(1, Math.abs(dv.speed) / Math.max(1, dv.maxSpeed));
      const isBraking = dv.speed > 0.6 && this.inputY < -0.15;
      nepaliAudio.updateVehicleEngine(dv.kind, speedRatio, isBraking, true, dv.altitude);
    } else {
      nepaliAudio.updateVehicleEngine(null, 0, false, false);
    }

    // Continuous real police cruiser PA siren with distance falloff & natural Wail/Yelp/Hi-Lo cycling
    if (!this.isGameOver) {
      let minSirenDist = 999;
      let playerPoliceActive = false;
      for (let vIdx = 0; vIdx < this.vehicles.length; vIdx++) {
        const pv = this.vehicles[vIdx];
        if (pv.kind !== 'police_car' || pv.damageStage === 'wrecked' || pv.densityCulled) continue;
        const sirenOn =
          pv.state === 'police_chase' ||
          (pv.state === 'player' && (Boolean(pv.sirenActive) || this.wantedStars > 0));
        if (!sirenOn) continue;
        if (pv.state === 'player') {
          playerPoliceActive = true;
          minSirenDist = 0;
          break;
        }
        const d = Math.hypot(pv.x - waterFocusX, pv.z - waterFocusZ);
        if (d < minSirenDist) minSirenDist = d;
      }
      if (minSirenDist < 90) {
        const cycleIdx = Math.floor(this.simTime / 4.2) % 3;
        const sirenMode: 'wail' | 'yelp' | 'hilo' = playerPoliceActive
          ? cycleIdx === 0
            ? 'wail'
            : cycleIdx === 1
              ? 'yelp'
              : 'hilo'
          : minSirenDist < 22 || this.wantedStars >= 3
            ? Math.floor(this.simTime * 0.22) % 2 === 0
              ? 'yelp'
              : 'wail'
            : 'wail';
        nepaliAudio.updatePoliceCarSiren(true, minSirenDist, sirenMode);
      } else {
        nepaliAudio.updatePoliceCarSiren(false, 999);
      }
    } else {
      nepaliAudio.updatePoliceCarSiren(false, 999);
    }
    if (this.airportRadar) {
      this.airportRadar.rotation.y += dt * 1.9;
    }
    if (this.airportBeacon) {
      const pulse = 0.65 + 1.85 * (0.5 + 0.5 * Math.sin(performance.now() * 0.0045));
      (this.airportBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
    }
    if (this.airportWindsock) {
      this.airportWindsock.rotation.y = 0.35 + Math.sin(performance.now() * 0.0022) * 0.24;
    }

    this.nearbyVehicle =
      this.isGameOver || this.drivingVehicle ? null : this.findNearestVehicle(3.6);

    // Update 3rd-person Follow Camera (auto-raises & tightens cleanly when Hero is indoors)
    const isFlyer =
      this.drivingVehicle?.kind === 'plane' || this.drivingVehicle?.kind === 'helicopter';
    const focusX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
    const focusZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
    const focusY = this.drivingVehicle
      ? this.drivingVehicle.group.position.y + (isFlyer ? 1.58 : 1.18)
      : (this.isGameOver ? 0.55 : 1.38) + this.heroY;
    const speedDistBoost = this.drivingVehicle
      ? isFlyer
        ? Math.min(5.8, Math.abs(this.drivingVehicle.speed) * 0.24 + (this.drivingVehicle.kind === 'helicopter' ? 1.8 : 0))
        : Math.min(2.4, Math.abs(this.drivingVehicle.speed) * 0.18)
      : this.isGameOver
        ? 2.2
        : 0;
    const heroInBankOrShop =
      (this.isHeroInsideAnyBank() || this.isHeroInsideAnyWeaponShop()) && !this.isGameOver;
    const heroIndoors = (this.isHeroInsideHome() && !this.isGameOver) || heroInBankOrShop;
    const dist = heroIndoors
      ? Math.min(this.cameraDist, heroInBankOrShop ? 4.1 : 3.6)
      : this.cameraDist + speedDistBoost;
    const camPitch = heroIndoors
      ? Math.max(this.cameraPitch, 0.58)
      : this.cameraPitch;

    if (this.isGameOver) {
      this.cameraYaw = clampAngle(this.cameraYaw + dt * 0.25);
      this.cameraPitch = THREE.MathUtils.damp(this.cameraPitch, 0.58, 2.2, dt);
    } else if (this.drivingVehicle && Math.abs(this.drivingVehicle.speed) > 1.2) {
      const desiredCamYaw = clampAngle(this.drivingVehicle.rotY + Math.PI / 2);
      const diff = clampAngle(desiredCamYaw - this.cameraYaw);
      this.cameraYaw = clampAngle(this.cameraYaw + diff * Math.min(1, dt * 3.2));
    }

    const horizDist = Math.cos(camPitch) * dist;
    const camX = focusX - Math.sin(this.cameraYaw) * horizDist;
    const camZ = focusZ - Math.cos(this.cameraYaw) * horizDist;
    const camY = focusY + Math.sin(camPitch) * dist + (this.isGameOver ? 1.1 : 0.35);

    const camSmoothTarget = 1 - Math.exp(-12.5 * rawDt);
    const camSmoothPos = 1 - Math.exp(-10.5 * rawDt);
    _camTargetGoal.set(focusX, focusY, focusZ);
    _camGoal.set(camX, Math.max(0.85, camY), camZ);

    if (this.bulletCam) {
      const bc = this.bulletCam;
      bc.elapsed += rawDt;

      // Track target's live head world position so slow-motion impact lands dead-on skull
      bc.targetNpc.rig.head.getWorldPosition(_headWorldPos);
      if (bc.phase === 'flight' && bc.targetNpc.visible && !bc.targetNpc.isDead) {
        bc.endX = _headWorldPos.x;
        bc.endY = _headWorldPos.y;
        bc.endZ = _headWorldPos.z;
      }

      if (bc.phase === 'flight') {
        const t = Math.min(1, bc.elapsed / bc.flightDuration);
        // Smooth ballistic glide (slight initial muzzle burst then steady slow-mo glide)
        const ease = t * 0.9 + Math.pow(t, 0.78) * 0.1;
        _bulletPos.set(
          THREE.MathUtils.lerp(bc.startX, bc.endX, ease),
          THREE.MathUtils.lerp(bc.startY, bc.endY, ease),
          THREE.MathUtils.lerp(bc.startZ, bc.endZ, ease)
        );
        _bulletEnd.set(bc.endX, bc.endY, bc.endZ);

        if (this.cinematicBulletGroup) {
          this.cinematicBulletGroup.visible = true;
          this.cinematicBulletGroup.position.copy(_bulletPos);
          this.cinematicBulletGroup.lookAt(_bulletEnd);
          if (this.cinematicBulletSpinGroup) {
            this.cinematicBulletSpinGroup.rotation.z += rawDt * 28;
          }
        }

        bc.wakeSpawnAccum += rawDt;
        if (bc.wakeSpawnAccum >= 0.055) {
          bc.wakeSpawnAccum = 0;
          this.spawnBulletWakeRing(
            _bulletPos.x,
            _bulletPos.y,
            _bulletPos.z,
            bc.endX,
            bc.endY,
            bc.endZ
          );
        }

        // Compute flight axis & clean perpendicular camera flank
        _bulletDir.set(bc.endX - bc.startX, bc.endY - bc.startY, bc.endZ - bc.startZ);
        if (_bulletDir.lengthSq() < 0.0001) _bulletDir.set(bc.ux, 0, bc.uz);
        _bulletDir.normalize();
        _bulletSide.set(-_bulletDir.z * bc.sideSign, 0, _bulletDir.x * bc.sideSign);
        if (_bulletSide.lengthSq() < 0.0001) _bulletSide.set(bc.sideSign, 0, 0);
        _bulletSide.normalize();

        // Choreographed camera arc: starts alongside tail looking forward, sweeps to 3/4 front-side close-up
        const sweepT = THREE.MathUtils.smoothstep(t, 0.12, 0.95);
        const backDist = THREE.MathUtils.lerp(0.68, -0.24, sweepT);
        const sideDist = THREE.MathUtils.lerp(0.42, 0.64, sweepT);
        const upDist = THREE.MathUtils.lerp(0.08, 0.14, sweepT);

        const rawCamX = _bulletPos.x - _bulletDir.x * backDist + _bulletSide.x * sideDist;
        const rawCamZ = _bulletPos.z - _bulletDir.z * backDist + _bulletSide.z * sideDist;
        const groundY = this.getHeroSurfaceHeight(rawCamX, rawCamZ);
        _bulletCamGoal.set(
          rawCamX,
          Math.max(groundY + 0.35, _bulletPos.y + upDist),
          rawCamZ
        );

        // Aim camera slightly ahead of bullet toward victim's skull as it closes in
        _bulletTargetGoal.lerpVectors(_bulletPos, _bulletEnd, 0.32 + sweepT * 0.56);

        const chaseLerp = 1 - Math.exp(-16.0 * rawDt);
        camera.position.lerp(_bulletCamGoal, chaseLerp);
        orbitTarget.lerp(_bulletTargetGoal, chaseLerp);

        const targetFov = THREE.MathUtils.lerp(bc.baseFov, Math.max(36, bc.baseFov - 17), sweepT);
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 10, rawDt);
          camera.updateProjectionMatrix();
        }

        if (t >= 1) {
          bc.phase = 'impact';
          bc.elapsed = 0;
          if (this.cinematicBulletGroup) {
            this.cinematicBulletGroup.visible = false;
          }
          if (!bc.impactApplied) {
            bc.impactApplied = true;
            this.applyHeadshotImpact(bc.targetNpc, bc.endX, bc.endY, bc.endZ, bc.ux, bc.uz);
          }
        }
      } else if (bc.phase === 'impact') {
        const it = Math.min(1, bc.elapsed / bc.impactDuration);
        bc.targetNpc.rig.head.getWorldPosition(_headWorldPos);
        _bulletTargetGoal.set(_headWorldPos.x, _headWorldPos.y, _headWorldPos.z);

        _bulletSide.set(-bc.uz * bc.sideSign, 0, bc.ux * bc.sideSign).normalize();
        const pullBack = 0.85 + it * 0.55;
        const rawCamX =
          _bulletTargetGoal.x + bc.ux * (0.25 + it * 0.2) + _bulletSide.x * pullBack;
        const rawCamZ =
          _bulletTargetGoal.z + bc.uz * (0.25 + it * 0.2) + _bulletSide.z * pullBack;
        const groundY = this.getHeroSurfaceHeight(rawCamX, rawCamZ);
        _bulletCamGoal.set(
          rawCamX,
          Math.max(groundY + 0.4, _bulletTargetGoal.y + 0.16 + it * 0.18),
          rawCamZ
        );

        const impactLerp = 1 - Math.exp(-10.0 * rawDt);
        camera.position.lerp(_bulletCamGoal, impactLerp);
        orbitTarget.lerp(_bulletTargetGoal, impactLerp);

        const impactFov = THREE.MathUtils.lerp(Math.max(36, bc.baseFov - 17), bc.baseFov - 8, it);
        if (Math.abs(camera.fov - impactFov) > 0.05) {
          camera.fov = THREE.MathUtils.damp(camera.fov, impactFov, 8, rawDt);
          camera.updateProjectionMatrix();
        }

        if (it >= 1) {
          bc.phase = 'recover';
          bc.elapsed = 0;
        }
      } else {
        const rt = Math.min(1, bc.elapsed / bc.recoverDuration);
        const recLerp = 1 - Math.exp(-(8 + rt * 14) * rawDt);
        orbitTarget.lerp(_camTargetGoal, recLerp);
        camera.position.lerp(_camGoal, recLerp);
        if (Math.abs(camera.fov - bc.baseFov) > 0.05) {
          camera.fov = THREE.MathUtils.damp(camera.fov, bc.baseFov, 11, rawDt);
          camera.updateProjectionMatrix();
        }
        if (rt >= 1) {
          camera.fov = bc.baseFov;
          camera.updateProjectionMatrix();
          this.bulletCam = null;
          this.emitHud(true);
        }
      }

      if (this.camShakeTimer > 0) {
        this.camShakeTimer = Math.max(0, this.camShakeTimer - rawDt);
        const fade = Math.min(1, this.camShakeTimer / 0.48);
        const amp = this.camShakeIntensity * fade;
        camera.position.x += Math.sin(this.simTime * 54) * amp;
        camera.position.y += Math.cos(this.simTime * 67) * amp * 0.72;
        camera.position.z += Math.sin(this.simTime * 43 + 1.3) * amp;
      }
      camera.lookAt(orbitTarget);
    } else {
      orbitTarget.lerp(_camTargetGoal, camSmoothTarget);
      camera.position.lerp(_camGoal, camSmoothPos);
      if (this.camShakeTimer > 0) {
        this.camShakeTimer = Math.max(0, this.camShakeTimer - rawDt);
        const fade = Math.min(1, this.camShakeTimer / 0.48);
        const amp = this.camShakeIntensity * fade;
        camera.position.x += Math.sin(this.simTime * 54) * amp;
        camera.position.y += Math.cos(this.simTime * 67) * amp * 0.72;
        camera.position.z += Math.sin(this.simTime * 43 + 1.3) * amp;
      }
      camera.lookAt(orbitTarget);
    }

    // 3. Update Street NPCs, Remote Players & Aim Reticle
    this.updateNpcs(dt);
    this.updateRemotePlayers(dt);
    this.updateAimReticle(camera);

    // 4. Throttled HUD sync (10 Hz; instant on event/state change)
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  public getFocusCoords(): { x: number; y: number; z: number } {
    if (this.drivingVehicle) {
      this.focusCoordsTmp.x = this.drivingVehicle.x;
      this.focusCoordsTmp.y = this.drivingVehicle.group.position.y;
      this.focusCoordsTmp.z = this.drivingVehicle.z;
    } else {
      this.focusCoordsTmp.x = this.heroX;
      this.focusCoordsTmp.y = this.heroY;
      this.focusCoordsTmp.z = this.heroZ;
    }
    return this.focusCoordsTmp;
  }

  public getHeroCoords(): { x: number; z: number } {
    this.heroCoordsTmp.x = this.heroX;
    this.heroCoordsTmp.z = this.heroZ;
    return this.heroCoordsTmp;
  }

  public setWarmupVisibility(active: boolean) {
    if (active) {
      this.heroRig.group.visible = true;
      if (this.bloodDrops[0]) this.bloodDrops[0].mesh.visible = true;
      if (this.bloodPools[0]) this.bloodPools[0].mesh.visible = true;
      if (this.plumeParticles[0]) this.plumeParticles[0].mesh.visible = true;
      if (this.explosionBursts[0]) {
        this.explosionBursts[0].fireball.visible = true;
        this.explosionBursts[0].core.visible = true;
        this.explosionBursts[0].ring.visible = true;
      }
      if (this.policeChopper) {
        this.policeChopper.group.visible = true;
        this.policeChopper.beamMesh.visible = true;
        this.policeChopper.spotDisc.visible = true;
      }
      if (this.cinematicBulletGroup) this.cinematicBulletGroup.visible = true;
      if (this.bulletWakePool[0]) this.bulletWakePool[0].mesh.visible = true;
      if (this.aimReticleGroup) this.aimReticleGroup.visible = true;
      this.impactGroup.visible = true;
    } else {
      this.heroRig.group.visible = true;
      if (this.bloodDrops[0] && !this.bloodDrops[0].active) this.bloodDrops[0].mesh.visible = false;
      if (this.bloodPools[0] && !this.bloodPools[0].active) this.bloodPools[0].mesh.visible = false;
      if (this.plumeParticles[0] && !this.plumeParticles[0].active) {
        this.plumeParticles[0].mesh.visible = false;
      }
      if (this.explosionBursts[0] && !this.explosionBursts[0].active) {
        this.explosionBursts[0].fireball.visible = false;
        this.explosionBursts[0].core.visible = false;
        this.explosionBursts[0].ring.visible = false;
      }
      if (this.policeChopper && !this.policeChopper.active) {
        this.policeChopper.group.visible = false;
        this.policeChopper.beamMesh.visible = false;
        this.policeChopper.spotDisc.visible = false;
      }
      if (this.cinematicBulletGroup && !this.bulletCam) {
        this.cinematicBulletGroup.visible = false;
      }
      if (this.bulletWakePool[0] && !this.bulletWakePool[0].active) {
        this.bulletWakePool[0].mesh.visible = false;
      }
      if (this.aimReticleGroup) {
        this.aimReticleGroup.visible = false;
      }
      if (this.impactTimer <= 0) {
        this.impactGroup.visible = false;
      }
    }
  }

  private updateHeroOnStreet(dt: number) {
    this.heroRig.group.visible = true;
    if (this.isGameOver) {
      this.heroRig.group.scale.setScalar(1);
      this.heroRig.helmet.visible = false;
      this.heroRig.topi.visible = true;
      this.heroRig.group.position.set(this.heroX, this.heroY + 0.14, this.heroZ);
      this.heroRig.group.rotation.set(-Math.PI / 2, this.heroRotY, 0);
      this.heroRig.torsoPivot.rotation.set(0, 0, 0);
      this.heroRig.leftArm.rotation.set(0.3, 0, 0.35);
      this.heroRig.rightArm.rotation.set(-0.25, 0, -0.35);
      this.heroRig.leftLeg.rotation.set(0.14, 0, 0.12);
      this.heroRig.rightLeg.rotation.set(-0.14, 0, -0.12);
      return;
    }

    if (this.punchCooldown > 0) this.punchCooldown = Math.max(0, this.punchCooldown - dt);
    if (this.punchTimer > 0) this.punchTimer = Math.max(0, this.punchTimer - dt);

    if (this.drivingVehicle) {
      const v = this.drivingVehicle;
      const pose = v.driverSeat.pose;
      if (this.heroRig.group.children[0]) {
        this.heroRig.group.children[0].visible = false;
      }
      const cockpitScale =
        pose === 'plane'
          ? 0.68
          : pose === 'helicopter'
            ? 0.76
            : pose === 'car'
              ? 0.86
              : pose === 'bus'
                ? 0.92
                : 1.0;
      this.heroRig.group.scale.setScalar(cockpitScale);

      const seatDrop =
        pose === 'tempo'
          ? 0.72
          : pose === 'bus'
            ? 0.68
            : pose === 'car'
              ? 0.86
              : pose === 'plane'
                ? 0.67
                : pose === 'helicopter'
                  ? 0.74
                  : pose === 'boat'
                    ? 0.61
                    : 0.68;

      _seatLocalVec
        .set(v.driverSeat.x, v.driverSeat.y - seatDrop, v.driverSeat.z)
        .applyQuaternion(v.group.quaternion)
        .add(v.group.position);
      this.heroX = _seatLocalVec.x;
      this.heroY = _seatLocalVec.y;
      this.heroZ = _seatLocalVec.z;
      this.heroRig.group.position.copy(_seatLocalVec);

      _seatRotQ.copy(v.group.quaternion).multiply(_seatYawQ);
      this.heroRig.group.quaternion.copy(_seatRotQ);
      this.heroRig.bodyPivot.position.y = 0;

      if (pose === 'bike') {
        this.heroRig.helmet.visible = true;
        this.heroRig.topi.visible = false;
        this.heroRig.torsoPivot.rotation.set(0.24, 0, v.roll * 0.45);
        this.heroRig.leftLeg.rotation.set(-0.85, 0, 0.16);
        this.heroRig.rightLeg.rotation.set(-0.85, 0, -0.16);
        this.heroRig.leftArm.rotation.set(-1.12, 0, 0.15);
        this.heroRig.rightArm.rotation.set(-1.12, 0, -0.15);
        this.heroRig.leftForearm.rotation.set(-0.32, 0, 0);
        this.heroRig.rightForearm.rotation.set(-0.32, 0, 0);
      } else if (pose === 'boat') {
        const rowDir = Math.sign(v.speed || 1);
        const rowSwing =
          Math.abs(v.speed) > 0.18 ? Math.sin(v.oarPhase ?? 0) * 0.28 * rowDir : 0;
        this.heroRig.helmet.visible = false;
        this.heroRig.topi.visible = true;
        this.heroRig.torsoPivot.rotation.set(0.04 + rowSwing * 0.35, 0, 0);
        this.heroRig.leftLeg.rotation.set(-1.22, 0, 0.12);
        this.heroRig.rightLeg.rotation.set(-1.22, 0, -0.12);
        this.heroRig.leftArm.rotation.set(-0.84 + rowSwing, 0, 0.16);
        this.heroRig.rightArm.rotation.set(-0.84 + rowSwing, 0, -0.16);
        this.heroRig.leftForearm.rotation.set(-0.36, 0, 0);
        this.heroRig.rightForearm.rotation.set(-0.36, 0, 0);
      } else if (pose === 'car') {
        this.heroRig.helmet.visible = false;
        this.heroRig.topi.visible = true;
        this.heroRig.torsoPivot.rotation.set(-0.08, 0, 0);
        this.heroRig.leftLeg.rotation.set(-1.44, 0, 0.1);
        this.heroRig.rightLeg.rotation.set(-1.44, 0, -0.1);
        this.heroRig.leftArm.rotation.set(-1.12, 0, 0.12);
        this.heroRig.rightArm.rotation.set(-1.12, 0, -0.12);
        this.heroRig.leftForearm.rotation.set(-0.32, 0, 0);
        this.heroRig.rightForearm.rotation.set(-0.32, 0, 0);
      } else if (pose === 'plane' || pose === 'helicopter') {
        this.heroRig.helmet.visible = false;
        this.heroRig.topi.visible = true;
        this.heroRig.torsoPivot.rotation.set(-0.06, 0, 0);
        this.heroRig.leftLeg.rotation.set(-1.02, 0, 0.08);
        this.heroRig.rightLeg.rotation.set(-1.02, 0, -0.08);
        this.heroRig.leftArm.rotation.set(-0.96, 0, 0.05);
        this.heroRig.rightArm.rotation.set(-0.96, 0, -0.05);
        this.heroRig.leftForearm.rotation.set(-0.48, 0, 0);
        this.heroRig.rightForearm.rotation.set(-0.48, 0, 0);
      } else {
        this.heroRig.helmet.visible = false;
        this.heroRig.topi.visible = true;
        this.heroRig.torsoPivot.rotation.set(0.06, 0, 0);
        this.heroRig.leftLeg.rotation.set(-1.34, 0, 0.12);
        this.heroRig.rightLeg.rotation.set(-1.34, 0, -0.12);
        this.heroRig.leftArm.rotation.set(-1.08, 0, 0.12);
        this.heroRig.rightArm.rotation.set(-1.08, 0, -0.12);
        this.heroRig.leftForearm.rotation.set(-0.36, 0, 0);
        this.heroRig.rightForearm.rotation.set(-0.36, 0, 0);
      }
      return;
    }

    this.heroRig.group.scale.setScalar(1);
    if (this.heroRig.group.children[0]) {
      this.heroRig.group.children[0].visible = true;
    }
    this.heroRig.helmet.visible = false;
    this.heroRig.topi.visible = true;

    const mag = Math.min(1, Math.hypot(this.inputX, this.inputY));
    if (mag > 0.08 && this.respawnLockTimer <= 0) {
      const forwardX = Math.sin(this.cameraYaw);
      const forwardZ = Math.cos(this.cameraYaw);
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);

      const dirX = forwardX * this.inputY - rightX * this.inputX;
      const dirZ = forwardZ * this.inputY - rightZ * this.inputX;
      const len = Math.max(0.001, Math.hypot(dirX, dirZ));
      const nx = dirX / len;
      const nz = dirZ / len;

      const moveSpeed = (this.sprinting || mag > 0.9 ? 4.85 : 3.2) * mag;
      this.heroVx = nx * moveSpeed;
      this.heroVz = nz * moveSpeed;

      const targetYaw = Math.atan2(nx, nz);
      const yawDiff = clampAngle(targetYaw - this.heroRotY);
      this.heroRotY = clampAngle(this.heroRotY + yawDiff * Math.min(1, dt * 13));
      this.heroStride += moveSpeed * dt * 4.2;
    } else {
      this.heroVx *= Math.max(0, 1 - dt * 12);
      this.heroVz *= Math.max(0, 1 - dt * 12);
    }

    const heroMoveSpeed = Math.hypot(this.heroVx, this.heroVz);
    const nextPos = this.resolveHeroCollision(
      this.heroX + this.heroVx * dt,
      this.heroZ + this.heroVz * dt,
      true,
      heroMoveSpeed
    );
    this.heroX = nextPos.x;
    this.heroZ = nextPos.z;
    this.heroY = this.getHeroSurfaceHeight(this.heroX, this.heroZ);

    if (heroMoveSpeed > 0.35 && this.respawnLockTimer <= 0) {
      const stepIdx = Math.floor(this.heroStride / Math.PI);
      if (stepIdx !== this.lastFootstepStep) {
        this.lastFootstepStep = stepIdx;
        const stepSurface: FootstepSurface =
          this.isHeroInsideHome() ||
          this.isHeroInsideAnyBank() ||
          this.isHeroInsideAnyWeaponShop()
            ? 'indoor'
            : isPointOnPhewaPier(this.heroX, this.heroZ)
              ? 'pier'
              : isWaterHazard(this.heroX, this.heroZ) &&
                  !isPointInsideBridge(this.heroX, this.heroZ)
                ? 'water'
                : isPointOnAsphaltRoad(this.heroX, this.heroZ)
                  ? 'asphalt'
                  : 'grass';
        nepaliAudio.playFootstep(stepSurface, heroMoveSpeed > 3.85);
      }
    }

    this.heroRig.group.position.set(this.heroX, this.heroY, this.heroZ);
    this.heroRig.group.rotation.set(0, this.heroRotY, 0);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      if (this.muzzleFlashTimer <= 0) {
        this.heroRig.muzzleFlash.visible = false;
      }
    }
    this.syncHeroWeaponVisibility();

    const hurtTilt = this.heroHurtFlash > 0 ? -0.34 * (this.heroHurtFlash / 0.3) : 0;
    if (this.punchTimer > 0) {
      const dur =
        this.equippedWeapon === 'gun' ? 0.22 : this.equippedWeapon === 'tools' ? 0.3 : 0.26;
      const p = 1 - this.punchTimer / dur;
      const swing = Math.sin(p * Math.PI);

      if (!this.punchHitApplied && p >= 0.34) {
        this.punchHitApplied = true;
        this.applyHeroPunchHit();
      }

      if (this.equippedWeapon === 'gun') {
        const kickBack = Math.sin(Math.min(1, p * 2.2) * Math.PI) * 0.24;
        this.heroRig.torsoPivot.rotation.set(-0.08 * swing + hurtTilt, -0.18, 0);
        this.heroRig.rightArm.rotation.set(-1.46 + kickBack, 0.08, -0.06);
        this.heroRig.rightForearm.rotation.set(-0.08, 0, 0);
        this.heroRig.leftArm.rotation.set(0.12, 0, 0.16);
        this.heroRig.leftForearm.rotation.set(-0.4, 0, 0);
      } else if (this.equippedWeapon === 'khukuri' || this.equippedWeapon === 'tools') {
        const slashPitch = -1.95 + p * 2.25;
        this.heroRig.torsoPivot.rotation.set(0.2 * swing + hurtTilt, -0.58 * swing, 0);
        this.heroRig.rightArm.rotation.set(slashPitch, 0.12, -0.22);
        this.heroRig.rightForearm.rotation.set(-0.22, 0, 0);
        this.heroRig.leftArm.rotation.set(-0.45 * swing, 0, 0.28);
        this.heroRig.leftForearm.rotation.set(-0.85, 0, 0);
      } else if (this.punchStep === 0) {
        this.heroRig.torsoPivot.rotation.set(0.14 * swing + hurtTilt, 0.45 * swing, 0);
        this.heroRig.leftArm.rotation.set(-1.55 * swing, 0, 0.12);
        this.heroRig.leftForearm.rotation.set(-0.15 * swing, 0, 0);
        this.heroRig.rightArm.rotation.set(-0.45 * swing, 0, -0.2);
        this.heroRig.rightForearm.rotation.set(-0.85, 0, 0);
      } else if (this.punchStep === 1) {
        this.heroRig.torsoPivot.rotation.set(0.18 * swing + hurtTilt, -0.55 * swing, 0);
        this.heroRig.rightArm.rotation.set(-1.62 * swing, 0, -0.1);
        this.heroRig.rightForearm.rotation.set(-0.12 * swing, 0, 0);
        this.heroRig.leftArm.rotation.set(-0.4 * swing, 0, 0.22);
        this.heroRig.leftForearm.rotation.set(-0.85, 0, 0);
      } else {
        this.heroRig.torsoPivot.rotation.set(-0.22 * swing + hurtTilt, -0.35 * swing, 0);
        this.heroRig.rightLeg.rotation.set(-1.35 * swing, 0, 0);
        this.heroRig.leftArm.rotation.set(-0.9 * swing, 0, 0.3);
        this.heroRig.rightArm.rotation.set(-1.2 * swing, 0, -0.3);
      }
      this.heroRig.bodyPivot.position.y = swing * 0.04;
    } else if (heroMoveSpeed > 0.25) {
      const s = Math.sin(this.heroStride);
      const sprintFactor = Math.min(1, heroMoveSpeed / 4.4);
      const legAmp = 0.46 + sprintFactor * 0.26;
      this.heroRig.bodyPivot.position.y = Math.abs(Math.sin(this.heroStride)) * 0.032;
      this.heroRig.torsoPivot.rotation.set(0.12 * sprintFactor + hurtTilt, 0, 0);
      this.heroRig.leftLeg.rotation.set(s * legAmp, 0, 0);
      this.heroRig.rightLeg.rotation.set(-s * legAmp, 0, 0);
      this.heroRig.leftArm.rotation.set(-s * legAmp * 0.85, 0, 0.1);
      this.heroRig.leftForearm.rotation.set(-0.42, 0, 0);
      if (this.equippedWeapon === 'gun') {
        this.heroRig.rightArm.rotation.set(-0.34 + s * 0.18, 0, -0.08);
        this.heroRig.rightForearm.rotation.set(-0.62, 0, 0);
      } else {
        this.heroRig.rightArm.rotation.set(s * legAmp * 0.85, 0, -0.1);
        this.heroRig.rightForearm.rotation.set(-0.42, 0, 0);
      }
    } else {
      const idleBreathe = Math.sin(performance.now() * 0.004) * 0.014;
      this.heroRig.bodyPivot.position.y = idleBreathe;
      this.heroRig.torsoPivot.rotation.set(0.02 + hurtTilt, 0, 0);
      this.heroRig.leftLeg.rotation.set(0, 0, 0);
      this.heroRig.rightLeg.rotation.set(0, 0, 0);
      this.heroRig.leftArm.rotation.set(0.08, 0, 0.1);
      this.heroRig.leftForearm.rotation.set(-0.22, 0, 0);
      if (this.equippedWeapon === 'gun') {
        this.heroRig.rightArm.rotation.set(-0.24, 0, -0.08);
        this.heroRig.rightForearm.rotation.set(-0.56, 0, 0);
      } else {
        this.heroRig.rightArm.rotation.set(0.08, 0, -0.1);
        this.heroRig.rightForearm.rotation.set(-0.22, 0, 0);
      }
    }
  }

  private spawnWeaponDrop(kind: PickupWeaponId, x: number, z: number) {
    const slot = this.weaponDrops[this.weaponDropCursor];
    this.weaponDropCursor = (this.weaponDropCursor + 1) % this.weaponDrops.length;
    const cl = this.clampPersonToDistrict(x, z);
    const y = this.getHeroSurfaceHeight(cl.x, cl.z);
    const colorHex = kind === 'gun' ? 0x22d3ee : kind === 'khukuri' ? 0xfacc15 : 0xf97316;

    slot.active = true;
    slot.kind = kind;
    slot.x = cl.x;
    slot.y = y;
    slot.z = cl.z;
    slot.age = 0;
    slot.weaponModels.tools.visible = kind === 'tools';
    slot.weaponModels.khukuri.visible = kind === 'khukuri';
    slot.weaponModels.gun.visible = kind === 'gun';
    slot.ringMat.color.setHex(colorHex);
    slot.auraMat.color.setHex(colorHex);
    slot.group.position.set(cl.x, y, cl.z);
    slot.group.visible = true;
  }

  private trySpawnPoliceWeaponDrop(npc: ManagedNpc) {
    if (!npc.isPolice || npc.dropSpawned) return;
    npc.dropSpawned = true;
    this.spawnWeaponDrop(npc.heldWeapon ?? 'tools', npc.x, npc.z);
  }

  private spawnBulletTracer(
    sx: number,
    sy: number,
    sz: number,
    ex: number,
    ey: number,
    ez: number,
    colorHex = 0xfef08a
  ) {
    const slot = this.bulletTracers[this.bulletTracerCursor];
    this.bulletTracerCursor = (this.bulletTracerCursor + 1) % this.bulletTracers.length;
    const dx = ex - sx;
    const dy = ey - sy;
    const dz = ez - sz;
    const len = Math.max(0.2, Math.hypot(dx, dy, dz));
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.095;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.94;
    slot.mesh.position.set((sx + ex) * 0.5, (sy + ey) * 0.5, (sz + ez) * 0.5);
    slot.mesh.lookAt(ex, ey, ez);
    slot.mesh.scale.set(1, 1, len);
    slot.mesh.visible = true;
  }

  private updateWeaponDropsAndTracers(dt: number) {
    for (let i = 0; i < this.bulletTracers.length; i++) {
      const tr = this.bulletTracers[i];
      if (!tr.active) continue;
      tr.age += dt;
      if (tr.age >= tr.maxAge) {
        tr.active = false;
        tr.mesh.visible = false;
        continue;
      }
      tr.mat.opacity = 0.94 * (1 - tr.age / tr.maxAge);
    }

    for (let i = 0; i < this.weaponDrops.length; i++) {
      const d = this.weaponDrops[i];
      if (!d.active) continue;
      d.age += dt;
      if (d.age > 55) {
        d.active = false;
        d.group.visible = false;
        continue;
      }

      d.weaponRoot.rotation.y += dt * 2.5;
      d.weaponRoot.position.y = 0.46 + Math.sin(d.age * 3.6) * 0.085;
      const ringPulse = 0.95 + Math.sin(d.age * 5.2) * 0.1;
      d.ringMesh.scale.setScalar(ringPulse);

      if (!this.drivingVehicle && !this.isGameOver) {
        const dist = Math.hypot(d.x - this.heroX, d.z - this.heroZ);
        if (dist < 1.35) {
          d.active = false;
          d.group.visible = false;

          const isNew = !this.unlockedWeapons.has(d.kind);
          this.unlockedWeapons.add(d.kind);
          if (d.kind === 'gun') {
            this.gunAmmo += 18;
          }
          if (isNew) {
            this.equippedWeapon = d.kind;
            this.syncHeroWeaponVisibility();
          }

          nepaliAudio.playWeaponPickup();
          if (d.kind === 'gun') {
            this.pushEvent(
              isNew
                ? '🔫 9mm Pistol Looted! (+18 Ammo)'
                : `🔫 +18 Pistol Ammo! (Total: ${this.gunAmmo})`
            );
          } else if (d.kind === 'khukuri') {
            this.pushEvent('🗡️ Nepali Khukuri Picked Up!');
          } else {
            this.pushEvent('🔧 Heavy Crowbar/Wrench Tool Picked Up!');
          }
          this.emitHud(true);
        }
      }
    }
  }

  private findPistolNpcTarget(): {
    npc: ManagedNpc;
    dist: number;
    dot: number;
    isHeadshot: boolean;
    usedCameraAim: boolean;
  } | null {
    const maxRange = 28;
    const baseFwdX = Math.sin(this.heroRotY);
    const baseFwdZ = Math.cos(this.heroRotY);

    let bestNpc: ManagedNpc | null = null;
    let bestNpcDist = maxRange;
    let bestDot = 0;
    let usedCameraAim = false;

    for (const npc of this.npcs) {
      if (!npc.visible || npc.koTimer > 0 || npc.isDead) continue;
      const dx = npc.x - this.heroX;
      const dz = npc.z - this.heroZ;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange || dist < 0.25) continue;
      const dot = (dx * baseFwdX + dz * baseFwdZ) / dist;
      if (dot > 0.68 && dist < bestNpcDist) {
        bestNpcDist = dist;
        bestNpc = npc;
        bestDot = dot;
      }
    }

    // If standing still and no NPC in front of hero body, also check camera facing
    if (!bestNpc && Math.hypot(this.heroVx, this.heroVz) < 0.25) {
      const camFwdX = Math.sin(this.cameraYaw);
      const camFwdZ = Math.cos(this.cameraYaw);
      for (const npc of this.npcs) {
        if (!npc.visible || npc.koTimer > 0 || npc.isDead) continue;
        const dx = npc.x - this.heroX;
        const dz = npc.z - this.heroZ;
        const dist = Math.hypot(dx, dz);
        if (dist > maxRange || dist < 0.25) continue;
        const dot = (dx * camFwdX + dz * camFwdZ) / dist;
        if (dot > 0.88 && dist < bestNpcDist) {
          bestNpcDist = dist;
          bestNpc = npc;
          bestDot = dot;
          usedCameraAim = true;
        }
      }
    }

    if (!bestNpc) return null;
    const lateralErr = bestNpcDist * Math.sqrt(Math.max(0, 1 - bestDot * bestDot));
    const isHeadshot = bestDot >= 0.935 || lateralErr <= 0.45;
    return { npc: bestNpc, dist: bestNpcDist, dot: bestDot, isHeadshot, usedCameraAim };
  }

  private applyHeadshotImpact(
    npc: ManagedNpc,
    hitX: number,
    hitY: number,
    hitZ: number,
    ux: number,
    uz: number
  ) {
    nepaliAudio.playHeadshotImpact();
    this.camShakeTimer = Math.max(this.camShakeTimer, 0.24);
    this.camShakeIntensity = Math.max(this.camShakeIntensity, 0.1);

    // Skull snap backward & intense slow-motion blood mist + impact spark flash
    npc.rig.head.rotation.x = -0.62;
    this.spawnImpactBurst(hitX, hitY, hitZ);
    this.spawnPlume('spark', hitX, hitY, hitZ, -ux * 1.4, 1.5, -uz * 1.4, 0.16, 0.04, 0.25, 0xfef08a, 0.95);
    this.spawnBloodSpray(hitX, hitY, hitZ, ux, uz, 26, 1.65);
    this.spawnBloodPool(npc.x, npc.z, 1.38);

    npc.hp = 0;
    npc.isDead = true;
    npc.koTimer = 14.0;
    npc.angryTimer = 0;
    npc.fallTimer = 0.56;
    npc.stunTimer = 0;
    npc.vx = ux * 5.0;
    npc.vz = uz * 5.0;
    this.comboHits += 1;
    this.comboResetTimer = 3.2;

    this.trySpawnPoliceWeaponDrop(npc);
    if (!npc.payoutAwarded) {
      npc.payoutAwarded = true;
      const bonus = 110;
      this.callbacks.onCashEarned(bonus, npc.isPolice ? 'Headshot · Officer Down' : 'Cinematic Headshot');
      this.pushEvent(`🎯 HEADSHOT! +Rs ${bonus}`);
      nepaliAudio.playCoinEarned(bonus);
      this.registerPersonKilled(npc.x, npc.z, Boolean(npc.isPolice));
    }
    this.emitHud(true);
  }

  private fireHeroPistol() {
    this.gunAmmo = Math.max(0, this.gunAmmo - 1);
    this.muzzleFlashTimer = 0.068;
    this.heroRig.muzzleFlash.visible = true;
    nepaliAudio.playGunshot(0);
    this.camShakeTimer = Math.max(this.camShakeTimer, 0.09);
    this.camShakeIntensity = Math.max(this.camShakeIntensity, 0.045);

    const maxRange = 28;
    const baseFwdX = Math.sin(this.heroRotY);
    const baseFwdZ = Math.cos(this.heroRotY);

    const npcTarget = this.findPistolNpcTarget();

    let bestVeh: ManagedVehicle | null = null;
    let bestVehDist = maxRange;
    for (const v of this.vehicles) {
      if (v === this.drivingVehicle || v.densityCulled || v.damageStage === 'wrecked' || v.state === 'wrecked') {
        continue;
      }
      const dx = v.x - this.heroX;
      const dz = v.z - this.heroZ;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange || dist < 0.5) continue;
      const dot = (dx * baseFwdX + dz * baseFwdZ) / dist;
      if (dot > 0.68 && dist < bestVehDist) {
        bestVehDist = dist;
        bestVeh = v;
      }
    }

    // Trigger bank alarm & staff hands-up if Hero shoots inside/at any bank!
    for (const bank of this.bankInstances) {
      const bDist = Math.hypot(this.heroX - bank.spec.centerX, this.heroZ - bank.spec.centerZ);
      if (bDist < 9.5) {
        bank.alarmTimer = Math.max(bank.alarmTimer, 20);
        for (const npc of this.npcs) {
          if (npc.bankId === bank.spec.id && !npc.isDead && npc.koTimer <= 0 && npc.visible) {
            npc.angryTimer = 28.0;
          }
        }
      }
    }

    let bestRemoteDist = maxRange;
    let bestRemoteId: string | null = null;
    let bestRemoteHeadshot = false;
    let bestRemoteDot = 0;
    for (const rp of this.remotePlayers.values()) {
      if (rp.isDead) continue;
      const dx = rp.x - this.heroX;
      const dz = rp.z - this.heroZ;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange || dist < 0.35) continue;
      const dot = (dx * baseFwdX + dz * baseFwdZ) / dist;
      if (dot > 0.68 && dist < bestRemoteDist) {
        bestRemoteDist = dist;
        bestRemoteId = rp.id;
        bestRemoteDot = dot;
        const lateralErr = dist * Math.sqrt(Math.max(0, 1 - dot * dot));
        bestRemoteHeadshot = dot >= 0.935 || lateralErr <= 0.45;
      }
    }
    if (!bestRemoteId && !npcTarget && Math.hypot(this.heroVx, this.heroVz) < 0.25) {
      const camFwdX = Math.sin(this.cameraYaw);
      const camFwdZ = Math.cos(this.cameraYaw);
      for (const rp of this.remotePlayers.values()) {
        if (rp.isDead) continue;
        const dx = rp.x - this.heroX;
        const dz = rp.z - this.heroZ;
        const dist = Math.hypot(dx, dz);
        if (dist > maxRange || dist < 0.35) continue;
        const dot = (dx * camFwdX + dz * camFwdZ) / dist;
        if (dot > 0.88 && dist < bestRemoteDist) {
          bestRemoteDist = dist;
          bestRemoteId = rp.id;
          bestRemoteDot = dot;
          const lateralErr = dist * Math.sqrt(Math.max(0, 1 - dot * dot));
          bestRemoteHeadshot = dot >= 0.935 || lateralErr <= 0.45;
        }
      }
    }

    if (
      bestRemoteId &&
      (!npcTarget || bestRemoteDist <= npcTarget.dist) &&
      (!bestVeh || bestRemoteDist <= bestVehDist)
    ) {
      const rp = this.remotePlayers.get(bestRemoteId);
      if (rp) {
        const dx = rp.x - this.heroX;
        const dz = rp.z - this.heroZ;
        const dist = Math.max(0.2, Math.hypot(dx, dz));
        const ux = dx / dist;
        const uz = dz / dist;
        this.heroRotY = Math.atan2(ux, uz);
        const startX = this.heroX + ux * 0.56;
        const startY = this.heroY + 1.28;
        const startZ = this.heroZ + uz * 0.56;
        const hitY = rp.y + (bestRemoteHeadshot && !rp.isDriving ? 1.56 : 1.04);
        this.spawnBulletTracer(startX, startY, startZ, rp.x, hitY, rp.z);
        this.spawnImpactBurst(rp.x, hitY, rp.z);
        this.spawnBloodSpray(
          rp.x,
          hitY,
          rp.z,
          ux,
          uz,
          bestRemoteHeadshot ? 20 : 12,
          bestRemoteHeadshot ? 1.45 : 1.05
        );
        if (bestRemoteHeadshot) {
          nepaliAudio.playHeadshotImpact();
        }
        const dmg = bestRemoteHeadshot && !rp.isDriving && bestRemoteDot > 0 ? 100 : 28;
        this.callbacks.onRemotePlayerAttack?.(
          rp.id,
          'gun',
          dmg,
          bestRemoteHeadshot && !rp.isDriving
        );
        this.pushEvent(
          bestRemoteHeadshot && !rp.isDriving
            ? `🎯 HEADSHOT -> ${rp.name}!`
            : `🔫 Hit ${rp.name}!`
        );
      }
    } else if (npcTarget && (!bestVeh || npcTarget.dist <= bestVehDist)) {
      const bestNpc = npcTarget.npc;
      const dx = bestNpc.x - this.heroX;
      const dz = bestNpc.z - this.heroZ;
      const dist = Math.max(0.2, Math.hypot(dx, dz));
      const ux = dx / dist;
      const uz = dz / dist;
      this.heroRotY = Math.atan2(ux, uz);

      const startX = this.heroX + ux * 0.56;
      const startY = this.heroY + 1.28;
      const startZ = this.heroZ + uz * 0.56;

      if (npcTarget.isHeadshot && dist >= 1.15) {
        // Trigger REAL slow-motion 3D cinematic bullet camera ONLY on headshots!
        bestNpc.rig.head.getWorldPosition(_headWorldPos);
        const endX = _headWorldPos.x;
        const endY = _headWorldPos.y;
        const endZ = _headWorldPos.z;

        // Pick open flank side so camera never clips into a wall
        const midX = (startX + endX) * 0.5;
        const midZ = (startZ + endZ) * 0.5;
        const rightClear =
          Math.hypot(
            this.resolveHeroCollision(midX - uz * 0.9, midZ + ux * 0.9).x - (midX - uz * 0.9),
            this.resolveHeroCollision(midX - uz * 0.9, midZ + ux * 0.9).z - (midZ + ux * 0.9)
          ) < 0.15;
        const sideSign = rightClear ? 1 : -1;

        this.bulletCam = {
          phase: 'flight',
          elapsed: 0,
          flightDuration: THREE.MathUtils.clamp(0.76 + dist * 0.032, 0.78, 1.25),
          impactDuration: 0.58,
          recoverDuration: 0.36,
          startX,
          startY,
          startZ,
          endX,
          endY,
          endZ,
          ux,
          uz,
          sideSign,
          targetNpc: bestNpc,
          impactApplied: false,
          wakeSpawnAccum: 0.04,
          baseFov: this.currentCameraFov || 55,
        };
        if (this.aimReticleGroup) {
          this.aimReticleGroup.visible = false;
        }
        nepaliAudio.playCinematicBulletWhoosh();
        this.pushEvent('🎯 HEADSHOT · SLOW-MOTION!');
      } else if (npcTarget.isHeadshot) {
        // Point-blank headshot (< 1.15m): immediate lethal skull impact
        bestNpc.rig.head.getWorldPosition(_headWorldPos);
        this.spawnBulletTracer(startX, startY, startZ, _headWorldPos.x, _headWorldPos.y, _headWorldPos.z);
        this.applyHeadshotImpact(bestNpc, _headWorldPos.x, _headWorldPos.y, _headWorldPos.z, ux, uz);
      } else {
        // Non-headshot body hit: normal fast bullet speed, no slow-motion camera
        this.spawnBulletTracer(startX, startY, startZ, bestNpc.x, bestNpc.y + 1.04, bestNpc.z);
        this.spawnImpactBurst(bestNpc.x, bestNpc.y + 1.06, bestNpc.z);
        this.spawnBloodSpray(bestNpc.x, bestNpc.y + 1.04, bestNpc.z, ux, uz, 14, 1.15);

        bestNpc.hp = Math.max(0, bestNpc.hp - 52);
        bestNpc.vx = ux * 3.8;
        bestNpc.vz = uz * 3.8;
        bestNpc.stunTimer = 0.65;
        bestNpc.neuCooldown = 0;
        bestNpc.angryTimer = bestNpc.hp > 0 ? 12.0 : 0;
        this.comboHits += 1;
        this.comboResetTimer = 3.2;

        if (bestNpc.hp <= 28) {
          this.spawnBloodPool(bestNpc.x, bestNpc.z, bestNpc.hp <= 0 ? 1.2 : 0.72);
        }

        if (bestNpc.hp <= 0) {
          bestNpc.isDead = true;
          bestNpc.koTimer = 14.0;
          bestNpc.angryTimer = 0;
          bestNpc.fallTimer = 0;
          bestNpc.stunTimer = 0;
          this.trySpawnPoliceWeaponDrop(bestNpc);
          if (!bestNpc.payoutAwarded) {
            bestNpc.payoutAwarded = true;
            const bonus = 65;
            this.callbacks.onCashEarned(bonus, bestNpc.isPolice ? 'Officer Down' : 'Street Shootout');
            this.pushEvent(`🔫 Body Shot KO! +Rs ${bonus}`);
            nepaliAudio.playCoinEarned(bonus);
            this.registerPersonKilled(bestNpc.x, bestNpc.z, Boolean(bestNpc.isPolice));
          }
        } else {
          if (!bestNpc.isPolice) {
            this.speakConfrontationLine(bestNpc);
          } else {
            this.policeKillAlerted = true;
            if (this.wantedStars < 1) {
              this.wantedStars = 1;
              this.wantedDecayTimer = Math.max(this.wantedDecayTimer, 22.0);
              this.dispatchPoliceChase(bestNpc.x, bestNpc.z);
            }
          }
        }
      }
    } else if (bestVeh) {
      const startX = this.heroX + baseFwdX * 0.55;
      const startY = this.heroY + 1.24;
      const startZ = this.heroZ + baseFwdZ * 0.55;
      const dx = bestVeh.x - this.heroX;
      const dz = bestVeh.z - this.heroZ;
      const dist = Math.max(0.4, Math.hypot(dx, dz));
      const ux = dx / dist;
      const uz = dz / dist;
      this.heroRotY = Math.atan2(ux, uz);
      const hitX = bestVeh.x - ux * bestVeh.halfWid * 0.7;
      const hitZ = bestVeh.z - uz * bestVeh.halfWid * 0.7;
      const hitY = getSurfaceHeight(hitX, hitZ) + bestVeh.altitude + 0.85;
      this.spawnBulletTracer(startX, startY, startZ, hitX, hitY, hitZ);
      this.spawnPlume('spark', hitX, hitY, hitZ, -ux * 2.5, 2.2, -uz * 2.5, 0.24, 0.06, 0.35);
      this.applyVehicleDamage(bestVeh, 38, true, 'collision', hitX, hitZ);
      if (bestVeh.kind === 'police_car') {
        this.policeKillAlerted = true;
        this.bumpWanted(1);
      }
    } else {
      const startX = this.heroX + baseFwdX * 0.55;
      const startY = this.heroY + 1.24;
      const startZ = this.heroZ + baseFwdZ * 0.55;
      const endX = startX + baseFwdX * 22;
      const endZ = startZ + baseFwdZ * 22;
      this.spawnBulletTracer(startX, startY, startZ, endX, startY - 0.1, endZ);
      if (this.wantedStars === 0) {
        for (const npc of this.npcs) {
          if (npc.isPolice && npc.visible && !npc.isDead && Math.hypot(npc.x - this.heroX, npc.z - this.heroZ) < 22) {
            this.policeKillAlerted = true;
            this.wantedStars = 1;
            this.wantedDecayTimer = 20.0;
            this.dispatchPoliceChase(this.heroX, this.heroZ);
            break;
          }
        }
      }
    }

    this.emitHud(true);
  }

  private applyHeroPunchHit() {
    const weapon = this.equippedWeapon;
    const isHeavy = weapon !== 'fists' || this.punchStep === 2;
    const damage =
      weapon === 'khukuri'
        ? 65
        : weapon === 'tools'
          ? 48
          : isHeavy
            ? 32
            : 20;
    const reach = weapon === 'khukuri' ? 1.98 : weapon === 'tools' ? 1.9 : 1.65;
    _fwd.set(Math.sin(this.heroRotY), 0, Math.cos(this.heroRotY));

    let hitAny = false;
    for (const npc of this.npcs) {
      if (!npc.visible || npc.koTimer > 0 || npc.isDead) continue;
      const dx = npc.x - this.heroX;
      const dz = npc.z - this.heroZ;
      const dist = Math.hypot(dx, dz);
      if (dist > reach) continue;

      const dot = dist > 0.05 ? (dx * _fwd.x + dz * _fwd.z) / dist : 1;
      if (dot < 0.04 && dist > 0.72) continue;

      hitAny = true;
      const pushDirX = dist > 0.05 ? dx / dist : _fwd.x;
      const pushDirZ = dist > 0.05 ? dz / dist : _fwd.z;
      const impulse = weapon === 'tools' ? 6.4 : weapon === 'khukuri' ? 4.8 : isHeavy ? 5.6 : 3.6;

      npc.hp = Math.max(0, npc.hp - damage);
      npc.vx = pushDirX * impulse;
      npc.vz = pushDirZ * impulse;
      npc.stunTimer = weapon === 'tools' ? 1.15 : isHeavy ? 0.85 : 0.48;
      npc.neuCooldown = 0;
      npc.angryTimer = npc.hp > 0 ? 7.5 : 0;
      this.comboHits += 1;
      this.comboResetTimer = 3.2;

      this.spawnImpactBurst(npc.x, npc.y + 1.15, npc.z);
      this.spawnBloodSpray(
        npc.x,
        npc.y + 1.12,
        npc.z,
        pushDirX,
        pushDirZ,
        weapon === 'khukuri' ? 20 : isHeavy ? 15 : 10,
        weapon === 'khukuri' ? 1.38 : isHeavy ? 1.25 : 0.92
      );
      if (npc.hp <= 28) {
        this.spawnBloodPool(npc.x, npc.z, npc.hp <= 0 ? 1.28 : 0.72);
      }
      if (weapon === 'khukuri') {
        nepaliAudio.playKhukuriSlash(true);
      } else if (weapon === 'tools') {
        nepaliAudio.playToolSwingHit(true);
      } else {
        nepaliAudio.playPunchHit(isHeavy);
      }

      if (npc.hp <= 0) {
        npc.isDead = true;
        npc.koTimer = 14.0;
        npc.angryTimer = 0;
        npc.fallTimer = 0;
        npc.stunTimer = 0;
        this.trySpawnPoliceWeaponDrop(npc);
        if (!npc.payoutAwarded) {
          npc.payoutAwarded = true;
          const bonus = weapon === 'khukuri' ? 95 : weapon === 'tools' ? 85 : isHeavy ? 75 : 50;
          this.callbacks.onCashEarned(bonus, npc.isPolice ? 'Officer Down' : 'Street Brawl KO');
          this.pushEvent(`💀 Dead! +Rs ${bonus}`);
          nepaliAudio.playCoinEarned(bonus);
          this.registerPersonKilled(npc.x, npc.z, Boolean(npc.isPolice));
        }
      } else {
        if (!npc.isPolice) {
          this.speakConfrontationLine(npc);
        }
        this.pushEvent(
          weapon === 'khukuri'
            ? '🗡️ Khukuri Slash!'
            : weapon === 'tools'
              ? '🔧 Heavy Wrench Smash!'
              : isHeavy
                ? '🦶 Heavy Kick!'
                : '👊 Nice Hit!'
        );
      }
      break;
    }

    if (!hitAny) {
      for (const rp of this.remotePlayers.values()) {
        if (rp.isDead || rp.isDriving) continue;
        const dx = rp.x - this.heroX;
        const dz = rp.z - this.heroZ;
        const dist = Math.hypot(dx, dz);
        if (dist > reach) continue;
        const dot = dist > 0.05 ? (dx * _fwd.x + dz * _fwd.z) / dist : 1;
        if (dot < 0.04 && dist > 0.72) continue;

        hitAny = true;
        const pushDirX = dist > 0.05 ? dx / dist : _fwd.x;
        const pushDirZ = dist > 0.05 ? dz / dist : _fwd.z;
        this.spawnImpactBurst(rp.x, rp.y + 1.15, rp.z);
        this.spawnBloodSpray(
          rp.x,
          rp.y + 1.12,
          rp.z,
          pushDirX,
          pushDirZ,
          weapon === 'khukuri' ? 18 : 12,
          weapon === 'khukuri' ? 1.3 : 1.0
        );
        if (weapon === 'khukuri') {
          nepaliAudio.playKhukuriSlash(true);
        } else if (weapon === 'tools') {
          nepaliAudio.playToolSwingHit(true);
        } else {
          nepaliAudio.playPunchHit(isHeavy);
        }
        const pvpDmg = weapon === 'khukuri' ? 42 : weapon === 'tools' ? 34 : 20;
        const mpWeapon: MultiplayerWeaponId =
          weapon === 'khukuri' || weapon === 'tools' ? weapon : 'fists';
        this.callbacks.onRemotePlayerAttack?.(rp.id, mpWeapon, pvpDmg, false);
        this.pushEvent(`🥊 Hit ${rp.name}!`);
        break;
      }
    }

    if (!hitAny && (weapon === 'tools' || weapon === 'khukuri')) {
      for (const v of this.vehicles) {
        if (v === this.drivingVehicle || v.densityCulled || v.damageStage === 'wrecked') continue;
        if (this.getVehicleEdgeDistance(v, this.heroX, this.heroZ) < 1.35) {
          hitAny = true;
          const hitX = (this.heroX + v.x) * 0.5;
          const hitZ = (this.heroZ + v.z) * 0.5;
          const vDmg = weapon === 'tools' ? 34 : 18;
          this.spawnPlume('spark', hitX, this.heroY + 0.9, hitZ, 0, 2.2, 0, 0.22, 0.05, 0.3);
          this.applyVehicleDamage(v, vDmg, true, 'collision', hitX, hitZ);
          if (weapon === 'tools') {
            nepaliAudio.playToolSwingHit(true);
            this.pushEvent('🔧 Vehicle Smashed!');
          } else {
            nepaliAudio.playKhukuriSlash(true);
          }
          break;
        }
      }
    }

    if (!hitAny) {
      if (!this.triggerBankLoot()) {
        if (weapon === 'khukuri') {
          nepaliAudio.playKhukuriSlash(false);
        } else if (weapon === 'tools') {
          nepaliAudio.playToolSwingHit(false);
        } else {
          nepaliAudio.playPunchHit(false);
        }
      }
    }
  }

  private spawnPlume(
    kind: 'smoke' | 'flame' | 'spark',
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale: number,
    endScale: number,
    maxAge: number,
    colorHex?: number,
    baseOpacity?: number
  ) {
    const slot = this.plumeParticles[this.plumeCursor];
    this.plumeCursor = (this.plumeCursor + 1) % this.plumeParticles.length;

    slot.active = true;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.baseOpacity =
      baseOpacity ?? (kind === 'smoke' ? 0.56 : kind === 'flame' ? 0.92 : 0.96);

    if (colorHex !== undefined) {
      slot.mat.color.setHex(colorHex);
    } else if (kind === 'smoke') {
      slot.mat.color.setHex(0x334155);
    } else if (kind === 'flame') {
      slot.mat.color.setHex(Math.random() < 0.45 ? 0xfacc15 : 0xf97316);
    } else {
      slot.mat.color.setHex(0xfef08a);
    }
    slot.mat.opacity = slot.baseOpacity;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  }

  private updateFireAndExplosionFx(dt: number) {
    for (let i = 0; i < this.plumeParticles.length; i++) {
      const p = this.plumeParticles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      if (p.kind === 'spark') {
        p.vy -= 14.0 * dt;
      } else if (p.kind === 'smoke') {
        p.vx *= Math.max(0, 1 - dt * 1.4);
        p.vz *= Math.max(0, 1 - dt * 1.4);
        p.vy += 0.55 * dt;
      } else {
        p.vy += 1.4 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(scale);
      p.mat.opacity = p.baseOpacity * (1 - t * t);
    }

    let bestLightIntensity = 0;
    let bestLightX = 0;
    let bestLightY = -40;
    let bestLightZ = 0;

    for (let i = 0; i < this.explosionBursts.length; i++) {
      const b = this.explosionBursts[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.duration) {
        b.active = false;
        b.fireball.visible = false;
        b.core.visible = false;
        b.ring.visible = false;
        continue;
      }
      const t = b.age / b.duration;
      const easeOut = 1 - Math.pow(1 - t, 3);

      const fbScale = Math.max(0.4, b.maxRadius * 0.58 * easeOut);
      b.fireball.position.set(b.x, b.y + fbScale * 0.42, b.z);
      b.fireball.scale.set(fbScale, fbScale * 1.12, fbScale);
      b.fireballMat.opacity = Math.max(0, 0.92 * (1 - t));

      const coreFade = Math.max(0, 1 - t * 2.1);
      if (coreFade > 0.01) {
        b.core.visible = true;
        const cScale = Math.max(0.3, b.maxRadius * 0.36 * (0.45 + t * 0.95));
        b.core.position.set(b.x, b.y + cScale * 0.35, b.z);
        b.core.scale.setScalar(cScale);
        b.coreMat.opacity = 0.96 * coreFade;
      } else {
        b.core.visible = false;
      }

      const ringScale = Math.max(0.5, b.maxRadius * (0.32 + easeOut * 1.15));
      b.ring.position.set(b.x, getSurfaceHeight(b.x, b.z) + 0.08, b.z);
      b.ring.scale.setScalar(ringScale);
      b.ringMat.opacity = Math.max(0, 0.85 * (1 - t));

      const flashIntensity = Math.max(0, 14.0 * Math.pow(1 - t, 2.2));
      if (flashIntensity > bestLightIntensity) {
        bestLightIntensity = flashIntensity;
        bestLightX = b.x;
        bestLightY = b.y + 1.8;
        bestLightZ = b.z;
      }
    }
    if (this.explosionLight) {
      this.explosionLight.intensity = bestLightIntensity;
      if (bestLightIntensity > 0) {
        this.explosionLight.position.set(bestLightX, bestLightY, bestLightZ);
      }
    }
  }

  private getEngineSmokeWorldPos(v: ManagedVehicle): { x: number; y: number; z: number } {
    const fx = Math.cos(v.rotY);
    const fz = -Math.sin(v.rotY);
    const hoodOffset =
      v.kind === 'sajha_bus'
        ? v.halfLen * 0.52
        : v.kind === 'car'
          ? v.halfLen * 0.58
          : v.kind === 'plane' || v.kind === 'helicopter'
            ? 0.3
            : v.halfLen * 0.25;
    const baseY =
      getSurfaceHeight(v.x, v.z) +
      v.altitude +
      (v.kind === 'sajha_bus'
        ? 2.05
        : v.kind === 'car' || v.kind === 'police_car' || v.kind === 'safa_tempo'
          ? 1.25
          : 0.92);
    return {
      x: v.x + fx * (v.centerOffset + hoodOffset),
      y: baseY,
      z: v.z + fz * (v.centerOffset + hoodOffset),
    };
  }

  private charVehicleMaterials(v: ManagedVehicle) {
    for (const snap of v.bodyMats) {
      snap.mat.color.setHex(snap.colorHex).multiplyScalar(0.16);
      snap.mat.emissive.setHex(0x1f0a03);
      snap.mat.emissiveIntensity = 0.14;
      snap.mat.roughness = 0.94;
      snap.mat.metalness = 0.1;
    }
  }

  private canRestoreVehicleAt(v: ManagedVehicle): boolean {
    if (Math.hypot(this.heroX - v.homeX, this.heroZ - v.homeZ) < v.halfLen + 2.6) {
      return false;
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const ov = this.vehicles[i];
      if (ov === v || ov.densityCulled || ov.altitude > 1.8) continue;
      if (Math.hypot(ov.x - v.homeX, ov.z - v.homeZ) < v.halfLen + ov.halfLen + 1.4) {
        return false;
      }
    }
    return true;
  }

  private restoreVehicleFromWreck(v: ManagedVehicle, immediate = false) {
    for (const snap of v.bodyMats) {
      snap.mat.color.setHex(snap.colorHex);
      snap.mat.emissive.setHex(snap.emissiveHex);
      snap.mat.emissiveIntensity = snap.emissiveIntensity;
      snap.mat.roughness = snap.roughness;
      snap.mat.metalness = snap.metalness;
    }
    v.hp = v.maxHp;
    v.damageStage = 'healthy';
    v.burnTimer = 0;
    v.wreckTimer = 0;
    v.lastDamagedAt = 0;
    v.lastPlayerHitAt = 0;
    v.smokeAccum = 0;
    v.fireAccum = 0;
    v.knockVx = 0;
    v.knockVz = 0;
    v.stunTimer = 0;
    v.crashCooldown = 0;
    v.x = v.homeX;
    v.z = v.homeZ;
    v.rotY = v.homeRotY;
    v.altitude = 0;
    v.prevAltitude = 0;
    v.pitch = 0;
    v.roll = 0;
    if (v.isPolicePursuit) {
      v.state = 'police_chase';
      v.speed = 0;
      v.prevSpeed = 0;
      v.densityCulled = true;
      v.group.visible = false;
      if (v.npcRiderGroup) v.npcRiderGroup.visible = true;
      v.dismountCooldown = 0;
    } else {
      v.state = v.wasTraffic ? 'traffic' : 'parked';
      v.speed = v.wasTraffic ? v.baseSpeed : 0;
      v.prevSpeed = v.speed;
      if (v.npcRiderGroup) {
        v.npcRiderGroup.visible = v.wasTraffic;
      }
    }
    const pose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
    v.terrainRoll = pose.roll;
    v.poseDirty = false;
    v.group.rotation.order = 'YXZ';
    v.group.position.set(v.x, pose.groundY, v.z);
    v.group.rotation.set(pose.roll, v.rotY, pose.pitch);

    if (!immediate) {
      const dist = Math.hypot(this.heroX - v.homeX, this.heroZ - v.homeZ);
      if (dist < 22) {
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI * 2) / 6;
          this.spawnPlume(
            'smoke',
            v.x + Math.cos(ang) * 0.9,
            pose.groundY + 0.65,
            v.z + Math.sin(ang) * 0.9,
            Math.cos(ang) * 0.9,
            1.1,
            Math.sin(ang) * 0.9,
            0.45,
            1.25,
            0.65,
            0xe2e8f0,
            0.45
          );
        }
      }
    }
  }

  private igniteVehicle(v: ManagedVehicle, burnSeconds = 3.4) {
    if (v.damageStage === 'wrecked') return;
    const wasBurning = v.damageStage === 'burning';
    v.damageStage = 'burning';
    v.burnTimer = wasBurning ? Math.min(v.burnTimer, burnSeconds) : burnSeconds;
    v.fireAccum = 0.08;

    if (!wasBurning) {
      nepaliAudio.playFireIgnite();
      if (v.state === 'player') {
        this.pushEvent('🔥 Aago lagyo! Chhito baahira niskanu hos!');
      } else if (Math.hypot(this.heroX - v.x, this.heroZ - v.z) < 28) {
        this.pushEvent(`🔥 ${this.labelForVehicle(v.kind)} ma aago lagyo!`);
      }
    }

    // Panic & bail out NPC driver when traffic catches fire
    if (v.state === 'traffic' && v.npcRiderGroup && v.npcRiderGroup.visible) {
      v.npcRiderGroup.visible = false;
      this.spawnEjectedDriver(v);
      v.state = 'parked';
      v.stunTimer = Math.max(v.stunTimer, 2.0);
    }
  }

  private applyVehicleDamage(
    v: ManagedVehicle,
    amount: number,
    causedByPlayer: boolean,
    source: 'collision' | 'blast',
    impX?: number,
    impZ?: number
  ) {
    if (v.damageStage === 'wrecked' || v.state === 'wrecked' || amount <= 0) return;

    v.hp = Math.max(0, v.hp - amount);
    v.lastDamagedAt = this.simTime;
    if (causedByPlayer) {
      v.lastPlayerHitAt = this.simTime;
    }

    const smokeThreshold = v.maxHp * 0.68;
    const burnThreshold = v.maxHp * 0.36;

    if (source === 'blast' && v.hp <= burnThreshold) {
      if (v.damageStage === 'burning') {
        v.burnTimer = Math.min(v.burnTimer, 0.38);
      } else {
        // Stagger chain-reaction blasts slightly so multiple cars erupt sequentially
        v.hp = Math.max(v.hp, Math.min(burnThreshold * 0.8, 18));
        this.igniteVehicle(v, 0.75 + Math.random() * 0.55);
      }
      return;
    }

    if (v.hp <= 0) {
      if (v.damageStage === 'burning') {
        this.triggerVehicleExplosion(v);
      } else {
        this.igniteVehicle(v, 0.32);
      }
      return;
    }

    if (v.hp <= burnThreshold) {
      this.igniteVehicle(v, 3.4);
    } else if (v.hp <= smokeThreshold && v.damageStage === 'healthy') {
      v.damageStage = 'smoking';
      if (v.state === 'player') {
        this.pushEvent('💨 Engine batta dhuwa aayo!');
      }
      if (impX !== undefined && impZ !== undefined) {
        const iy = getSurfaceHeight(impX, impZ) + v.altitude + 0.75;
        for (let s = 0; s < 4; s++) {
          this.spawnPlume(
            'spark',
            impX,
            iy,
            impZ,
            (Math.random() - 0.5) * 5.2,
            2.4 + Math.random() * 2.5,
            (Math.random() - 0.5) * 5.2,
            0.22,
            0.08,
            0.42
          );
        }
      }
    }
  }

  private triggerVehicleExplosion(v: ManagedVehicle) {
    if (v.damageStage === 'wrecked' || v.state === 'wrecked') return;

    const bx = v.x;
    const bz = v.z;
    const by = getSurfaceHeight(bx, bz) + v.altitude;
    const blastRadius =
      v.kind === 'scooter' || v.kind === 'motorbike'
        ? 7.8
        : v.kind === 'safa_tempo' || v.kind === 'car'
          ? 9.6
          : 11.8;

    const playerCaused =
      v.state === 'player' ||
      (v.lastPlayerHitAt > 0 && this.simTime - v.lastPlayerHitAt <= 14.0);

    // 1. Eject Hero immediately if driving/riding inside the exploding vehicle
    if (this.drivingVehicle === v) {
      nepaliAudio.updateVehicleEngine(null, 0, false, false);
      nepaliAudio.updatePoliceCarSiren(false, 999);
      v.sirenActive = false;
      const sideOffset = v.halfWid + 1.5;
      const exitX = bx - Math.sin(v.rotY) * sideOffset;
      const exitZ = bz - Math.cos(v.rotY) * sideOffset;
      const resolved = this.resolveHeroCollision(exitX, exitZ);
      this.heroX = resolved.x;
      this.heroZ = resolved.z;
      this.heroY = this.getHeroSurfaceHeight(this.heroX, this.heroZ);
      this.heroRotY = clampAngle(v.rotY + Math.PI / 2);
      this.heroRig.group.scale.setScalar(1);
      this.drivingVehicle = null;
    }

    if (v.npcRiderGroup && v.npcRiderGroup.visible) {
      v.npcRiderGroup.visible = false;
    }

    // 2. Enter charred wrecked state with 11.5s auto-recovery timer
    v.hp = 0;
    v.damageStage = 'wrecked';
    v.state = 'wrecked';
    v.burnTimer = 0;
    v.wreckTimer = 11.5;
    v.speed = 0;
    v.knockVx = 0;
    v.knockVz = 0;
    v.altitude = 0;
    v.pitch = 0;
    v.roll = 0;
    this.charVehicleMaterials(v);

    // 3. Fireball, hot core, ground shockwave & flash light (zero-GC pooled)
    const burst = this.explosionBursts[this.explosionCursor];
    this.explosionCursor = (this.explosionCursor + 1) % this.explosionBursts.length;
    burst.active = true;
    burst.age = 0;
    burst.duration = 0.92;
    burst.maxRadius = blastRadius * 0.72;
    burst.x = bx;
    burst.y = by + 0.55;
    burst.z = bz;
    burst.fireball.visible = true;
    burst.core.visible = true;
    burst.ring.visible = true;
    burst.fireball.scale.setScalar(0.5);
    burst.core.scale.setScalar(0.35);
    burst.ring.scale.setScalar(0.5);

    const sparkCount = this.activeDensity === 'low' ? 14 : 24;
    for (let i = 0; i < sparkCount; i++) {
      const ang = (i * Math.PI * 2) / sparkCount + (Math.random() - 0.5) * 0.35;
      const spd = 2.5 + Math.random() * 7.5;
      const kind: 'flame' | 'smoke' | 'spark' =
        i % 3 === 0 ? 'smoke' : i % 3 === 1 ? 'flame' : 'spark';
      this.spawnPlume(
        kind,
        bx + Math.cos(ang) * 0.45,
        by + 0.6 + Math.random() * 0.7,
        bz + Math.sin(ang) * 0.45,
        Math.cos(ang) * spd,
        kind === 'spark' ? 4.2 + Math.random() * 5.2 : 2.2 + Math.random() * 3.8,
        Math.sin(ang) * spd,
        kind === 'smoke' ? 0.9 : kind === 'flame' ? 1.15 : 0.35,
        kind === 'smoke' ? 3.2 : kind === 'flame' ? 2.4 : 0.1,
        kind === 'smoke' ? 1.7 + Math.random() * 0.7 : 0.65 + Math.random() * 0.35,
        kind === 'smoke' ? 0x1e293b : undefined,
        kind === 'smoke' ? 0.72 : 0.95
      );
    }

    // 4. Spatial Explosion Sound + Camera Shake + Event Banner
    const distHero = Math.hypot(this.heroX - bx, this.heroZ - bz);
    nepaliAudio.playVehicleExplosion(THREE.MathUtils.clamp(distHero / 78, 0, 1));
    if (distHero < 42) {
      const shakePower = 0.42 * Math.max(0.15, 1 - distHero / 42);
      this.camShakeTimer = 0.62;
      this.camShakeIntensity = Math.max(this.camShakeIntensity, shakePower);
    }
    this.pushEvent(`💥 ${this.labelForVehicle(v.kind)} BLAST BHAYO!`);

    // 5. Area-of-Effect Impact: Hero
    if (!this.isGameOver && distHero < blastRadius) {
      const falloff = Math.pow(Math.max(0, 1 - distHero / blastRadius), 1.35);
      const ux = distHero > 0.08 ? (this.heroX - bx) / distHero : -Math.sin(v.rotY);
      const uz = distHero > 0.08 ? (this.heroZ - bz) / distHero : -Math.cos(v.rotY);
      const heroDmg = Math.round(16 + 76 * falloff);
      this.damageHero(heroDmg, bx, bz);
      this.heroVx = ux * (4.0 + 7.5 * falloff);
      this.heroVz = uz * (4.0 + 7.5 * falloff);
    }

    // 6. Area-of-Effect Impact: Nearby NPCs & Police
    let killedAnyPerson = false;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.visible || npc.isDead) continue;
      const dx = npc.x - bx;
      const dz = npc.z - bz;
      const d = Math.hypot(dx, dz);
      if (d >= blastRadius) continue;

      const falloff = Math.pow(Math.max(0, 1 - d / blastRadius), 1.35);
      const ux = d > 0.08 ? dx / d : 0.7;
      const uz = d > 0.08 ? dz / d : 0.7;
      npc.vx = ux * (3.2 + 8.2 * falloff);
      npc.vz = uz * (3.2 + 8.2 * falloff);
      npc.hp = Math.max(0, npc.hp - Math.round(28 + 95 * falloff));
      this.spawnBloodSpray(npc.x, npc.y + 1.0, npc.z, ux, uz, 14, 1.35);
      this.spawnBloodPool(npc.x, npc.z, npc.hp <= 0 ? 1.35 : 0.85);

      if (npc.hp <= 0) {
        npc.isDead = true;
        npc.koTimer = 14.0;
        npc.angryTimer = 0;
        killedAnyPerson = true;
        this.trySpawnPoliceWeaponDrop(npc);
        if (playerCaused && !npc.payoutAwarded) {
          npc.payoutAwarded = true;
          this.callbacks.onCashEarned(40, npc.isPolice ? 'Blast Officer Down' : 'Explosion Chaos');
        }
      } else {
        npc.fallTimer = 1.65;
        npc.stunTimer = 0.85;
        if (!npc.isPolice) {
          npc.angryTimer = 6.5;
        }
      }
    }

    if (playerCaused && killedAnyPerson) {
      this.registerPersonKilled(bx, bz, false);
    }

    // 7. Area-of-Effect Impact: Nearby Vehicles (Knockback + Chain-Reaction Fire/Blast!)
    for (let i = 0; i < this.vehicles.length; i++) {
      const ov = this.vehicles[i];
      if (ov === v || ov.densityCulled || ov.damageStage === 'wrecked' || ov.state === 'wrecked') {
        continue;
      }
      const dx = ov.x - bx;
      const dz = ov.z - bz;
      const rawDist = Math.hypot(dx, dz);
      const effDist = Math.max(0, rawDist - ov.halfLen * 0.42);
      if (effDist >= blastRadius) continue;

      const falloff = Math.pow(Math.max(0, 1 - effDist / blastRadius), 1.25);
      const ux = rawDist > 0.08 ? dx / rawDist : 1;
      const uz = rawDist > 0.08 ? dz / rawDist : 0;
      const pushMag = (5.5 + 10.5 * falloff) * Math.min(1.25, 1.0 / Math.max(0.45, Math.sqrt(getVehicleMass(ov.kind))));
      ov.knockVx += ux * pushMag;
      ov.knockVz += uz * pushMag;
      ov.stunTimer = Math.max(ov.stunTimer, 1.8);
      if (ov.state === 'traffic') {
        ov.speed *= 0.15;
      }
      const ovDmg = Math.round(32 + 92 * falloff);
      this.applyVehicleDamage(ov, ovDmg, playerCaused, 'blast', ov.x, ov.z);
    }

    this.emitHud(true);
  }

  private updateVehicles(dt: number) {
    // 1. Advance vehicles independently (with traffic ahead/intersection braking!)
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.densityCulled) continue;
      if (v.stunTimer > 0) v.stunTimer = Math.max(0, v.stunTimer - dt);
      if (v.crashCooldown > 0) v.crashCooldown = Math.max(0, v.crashCooldown - dt);

      let movedThisFrame = false;
      // Apply residual radial blast/collision knockback velocity across all grounded vehicles
      if ((Math.abs(v.knockVx) > 0.06 || Math.abs(v.knockVz) > 0.06) && v.altitude <= 1.2) {
        const resKnock = this.resolveVehicleCollision(
          v,
          v.x + v.knockVx * dt,
          v.z + v.knockVz * dt
        );
        v.x = resKnock.x;
        v.z = resKnock.z;
        movedThisFrame = true;
        v.poseDirty = true;
        if (resKnock.hitWall) {
          v.knockVx *= -0.3;
          v.knockVz *= -0.3;
        }
        const damp = Math.exp(-dt * 4.5);
        v.knockVx *= damp;
        v.knockVz *= damp;
      } else {
        v.knockVx = 0;
        v.knockVz = 0;
      }

      if (v.state === 'wrecked') {
        if (v.poseDirty || movedThisFrame) {
          const wPose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
          v.pitch = wPose.pitch;
          v.roll = wPose.roll;
          v.group.rotation.order = 'YXZ';
          v.group.position.set(v.x, wPose.groundY, v.z);
          v.group.rotation.set(v.roll, v.rotY, v.pitch);
          v.poseDirty = false;
        }

        v.smokeAccum += dt;
        const wreckSmokeInterval = this.activeDensity === 'low' ? 0.42 : 0.24;
        if (v.smokeAccum >= wreckSmokeInterval) {
          v.smokeAccum = 0;
          const pos = this.getEngineSmokeWorldPos(v);
          this.spawnPlume(
            'smoke',
            pos.x + (Math.random() - 0.5) * 0.45,
            pos.y + 0.15,
            pos.z + (Math.random() - 0.5) * 0.45,
            (Math.random() - 0.5) * 0.5,
            1.2 + Math.random() * 0.7,
            (Math.random() - 0.5) * 0.5,
            0.52,
            1.85,
            1.45,
            0x1e293b,
            0.48
          );
        }

        v.wreckTimer -= dt;
        if (v.wreckTimer <= 0) {
          if (this.canRestoreVehicleAt(v)) {
            this.restoreVehicleFromWreck(v, false);
          } else {
            v.wreckTimer = 1.25;
          }
        }
        continue;
      }

      if (v.state === 'traffic') {
        let blocked = false;
        if (v.stunTimer > 0) {
          blocked = true;
        }
        if (!blocked && !this.drivingVehicle && !this.isGameOver) {
          const edgeDist = this.getVehicleEdgeDistance(v, this.heroX, this.heroZ);
          if (edgeDist < 2.8) {
            blocked = true;
          } else if (v.trafficAxis === 'x') {
            const dz = Math.abs(this.heroZ - v.z);
            const ahead = (this.heroX - v.x) * Math.sign(v.baseSpeed);
            if (dz < v.halfWid + 1.2 && ahead > 0 && ahead < v.halfLen + 4.5) {
              blocked = true;
            }
          } else {
            const dx = Math.abs(this.heroX - v.x);
            const ahead = (this.heroZ - v.z) * Math.sign(v.baseSpeed);
            if (dx < v.halfWid + 1.2 && ahead > 0 && ahead < v.halfLen + 4.5) {
              blocked = true;
            }
          }
        }

        // Check if ANY other vehicle (incl. rotated Player car/bus!) is blocking ahead along traffic lane or intersection
        if (!blocked) {
          const fx = Math.cos(v.rotY);
          const fz = -Math.sin(v.rotY);
          const lx = -fz;
          const lz = fx;
          for (let j = 0; j < this.vehicles.length; j++) {
            if (i === j) continue;
            const other = this.vehicles[j];
            if (other.densityCulled || other.altitude > 1.8) continue;
            if (Math.abs(other.x - v.x) > 17 || Math.abs(other.z - v.z) > 17) continue;
            const ofx = Math.cos(other.rotY);
            const ofz = -Math.sin(other.rotY);
            const orx = Math.sin(other.rotY);
            const orz = Math.cos(other.rotY);

            const dx = other.x + ofx * other.centerOffset - (v.x + fx * v.centerOffset);
            const dz = other.z + ofz * other.centerOffset - (v.z + fz * v.centerOffset);
            const along = dx * fx + dz * fz;
            const lateral = Math.abs(dx * lx + dz * lz);

            const otherProjAlong =
              Math.abs(fx * ofx + fz * ofz) * other.halfLen +
              Math.abs(fx * orx + fz * orz) * other.halfWid;
            const otherProjLat =
              Math.abs(lx * ofx + lz * ofz) * other.halfLen +
              Math.abs(lx * orx + lz * orz) * other.halfWid;

            const safeAhead = v.halfLen + otherProjAlong + 2.0;
            const safeLat = v.halfWid + otherProjLat + 0.45;
            if (along > -v.halfLen * 0.25 && along < safeAhead && lateral < safeLat) {
              // Deterministic intersection tie-breaker so perpendicular traffic doesn't deadlock
              if (other.state === 'traffic') {
                const perpDot = Math.abs(fx * ofx + fz * ofz);
                if (perpDot < 0.35) {
                  const otherAheadToV = -dx * ofx - dz * ofz;
                  if (
                    otherAheadToV > 0 &&
                    otherAheadToV < safeAhead &&
                    j > i &&
                    Math.abs(other.speed) < 0.8
                  ) {
                    continue;
                  }
                }
              }
              blocked = true;
              break;
            }
          }
        }

        const targetSpd = blocked ? 0 : v.baseSpeed;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, blocked ? 13.0 : 4.5, dt);

        const canWrapTo = (wx: number, wz: number): boolean => {
          for (let k = 0; k < this.vehicles.length; k++) {
            if (k === i) continue;
            const ov = this.vehicles[k];
            if (ov.altitude > 2.0) continue;
            if (Math.hypot(ov.x - wx, ov.z - wz) < v.halfLen + ov.halfLen + 2.5) {
              return false;
            }
          }
          return true;
        };

        if (v.trafficAxis === 'x') {
          const candX = v.x + v.speed * dt;
          if (v.baseSpeed > 0 && candX > v.trafficMax) {
            if (canWrapTo(v.trafficMin, v.laneCoord)) v.x = v.trafficMin;
            else v.speed = 0;
          } else if (v.baseSpeed < 0 && candX < v.trafficMin) {
            if (canWrapTo(v.trafficMax, v.laneCoord)) v.x = v.trafficMax;
            else v.speed = 0;
          } else {
            v.x = candX;
          }
          v.z = v.stunTimer > 0 ? v.z : THREE.MathUtils.damp(v.z, v.laneCoord, 2.2, dt);
          v.rotY = v.baseSpeed >= 0 ? 0 : Math.PI;
        } else {
          const candZ = v.z + v.speed * dt;
          if (v.baseSpeed > 0 && candZ > v.trafficMax) {
            if (canWrapTo(v.laneCoord, v.trafficMin)) v.z = v.trafficMin;
            else v.speed = 0;
          } else if (v.baseSpeed < 0 && candZ < v.trafficMin) {
            if (canWrapTo(v.laneCoord, v.trafficMax)) v.z = v.trafficMax;
            else v.speed = 0;
          } else {
            v.z = candZ;
          }
          v.x = v.stunTimer > 0 ? v.x : THREE.MathUtils.damp(v.x, v.laneCoord, 2.2, dt);
          v.rotY = v.baseSpeed >= 0 ? -Math.PI / 2 : Math.PI / 2;
        }

        const tPose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
        v.pitch = THREE.MathUtils.damp(v.pitch, tPose.pitch, 10, dt);
        v.terrainRoll = THREE.MathUtils.damp(v.terrainRoll, tPose.roll, 10, dt);
        v.roll = v.terrainRoll;
        v.group.rotation.order = 'YXZ';
        v.group.position.set(
          v.x,
          tPose.groundY + Math.abs(Math.sin((v.x + v.z) * 1.15)) * 0.006,
          v.z
        );
        v.group.rotation.set(v.roll, v.rotY, v.pitch);
      } else if (v.state === 'player') {
        v.prevAltitude = v.altitude;
        v.prevSpeed = v.speed;
        const throttle = this.inputY;
        const steer = THREE.MathUtils.clamp(this.inputX * this.steeringSensitivity, -1.25, 1.25);
        const isPlane = v.kind === 'plane';
        const isHeli = v.kind === 'helicopter';
        const isAircraft = isPlane || isHeli;
        const isAirborne = isAircraft && v.altitude > 0.08;

        if (isHeli) {
          if (throttle > 0.08) {
            v.altitude = Math.min(72.0, v.altitude + 9.2 * throttle * dt);
            v.speed = Math.min(v.maxSpeed, v.speed + v.accel * 0.88 * throttle * dt);
          } else if (throttle < -0.08) {
            if (v.altitude > 0.08) {
              v.altitude = Math.max(0, v.altitude - 9.2 * Math.abs(throttle) * dt);
              v.speed = Math.max(0, v.speed - v.accel * 1.15 * Math.abs(throttle) * dt);
            } else if (v.speed > 0.4) {
              v.speed = Math.max(0, v.speed - v.accel * 2.2 * Math.abs(throttle) * dt);
            } else {
              v.speed = Math.max(-v.reverseSpeed, v.speed + v.accel * 0.7 * throttle * dt);
            }
          } else {
            v.speed *= Math.max(0, 1 - dt * 1.6);
            if (Math.abs(v.speed) < 0.05) v.speed = 0;
          }
        } else if (isPlane && isAirborne) {
          if (throttle > 0.05) {
            v.speed = Math.min(v.maxSpeed, v.speed + v.accel * throttle * dt);
            v.altitude = Math.min(72.0, v.altitude + 8.5 * throttle * dt);
          } else if (throttle < -0.05) {
            v.speed = Math.max(10.5, v.speed - v.accel * 0.95 * Math.abs(throttle) * dt);
            v.altitude = Math.max(0, v.altitude - 8.5 * Math.abs(throttle) * dt);
          } else {
            v.speed = Math.max(15.5, v.speed * Math.max(0, 1 - dt * 0.22));
          }
        } else {
          // Allow single-joystick horizontal steering without stalling the vehicle to zero speed
          const cornerGas =
            Math.abs(steer) > 0.25 && throttle >= -0.05 && throttle <= 0.14 && v.speed >= -0.2
              ? Math.max(throttle, 0.46)
              : throttle;
          if (cornerGas > 0.05) {
            const cap = cornerGas === throttle ? v.maxSpeed : Math.max(4.6, v.maxSpeed * 0.45);
            v.speed = Math.min(cap, v.speed + v.accel * cornerGas * dt);
          } else if (throttle < -0.05) {
            if (v.speed > 0.4) {
              v.speed = Math.max(0, v.speed - v.accel * 2.5 * Math.abs(throttle) * dt);
            } else {
              v.speed = Math.max(-v.reverseSpeed, v.speed + v.accel * 0.72 * throttle * dt);
            }
          } else {
            v.speed *= Math.max(0, 1 - dt * 2.4);
            if (Math.abs(v.speed) < 0.05) v.speed = 0;
          }

          if (isPlane && v.speed >= 11.5 && throttle > 0.15) {
            v.altitude = Math.min(72.0, v.altitude + 7.5 * throttle * dt);
          }
        }

        // Detect hard aircraft crash landing on water / steep descent
        if (isAircraft && v.prevAltitude > 2.2 && v.altitude <= 0.18 && Math.abs(v.speed) > 9.5) {
          if (v.crashCooldown <= 0) {
            v.crashCooldown = 0.55;
            const crashDmg = Math.min(68, Math.round(Math.abs(v.speed) * 3.1));
            nepaliAudio.playVehicleCrash(THREE.MathUtils.clamp(Math.abs(v.speed) / 16, 0.35, 1.0));
            this.spawnImpactBurst(v.x, getSurfaceHeight(v.x, v.z) + 0.8, v.z);
            this.applyVehicleDamage(v, crashDmg, true, 'collision', v.x, v.z);
          }
        }

        const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 2.2, 0.42, 1.0);
        const revSign = v.speed >= -0.05 ? 1 : -1;
        const canTurn = isHeli
          ? v.altitude > 0.2 || Math.abs(v.speed) > 0.15
          : Math.abs(v.speed) > 0.12 || Math.abs(steer) > 0.35;
        if (canTurn && Math.abs(steer) > 0.05) {
          v.rotY = clampAngle(v.rotY - steer * v.turnRate * speedFactor * revSign * dt);
        }

        const fwdX = Math.cos(v.rotY);
        const fwdZ = -Math.sin(v.rotY);
        const nextX = v.x + fwdX * v.speed * dt;
        const nextZ = v.z + fwdZ * v.speed * dt;
        if (isAircraft && v.altitude > 5.5) {
          v.x = THREE.MathUtils.clamp(nextX, STREET_WORLD_BOUNDS.minX + 1.5, STREET_WORLD_BOUNDS.maxX - 1.5);
          v.z = THREE.MathUtils.clamp(nextZ, STREET_WORLD_BOUNDS.minZ + 1.5, STREET_WORLD_BOUNDS.maxZ - 1.5);
        } else {
          const resolved = this.resolveVehicleCollision(v, nextX, nextZ);
          v.x = resolved.x;
          v.z = resolved.z;
          if (resolved.hitWall) {
            const wallSpd = Math.abs(v.speed);
            if (wallSpd > 2.2 && v.crashCooldown <= 0) {
              v.crashCooldown = 0.42;
              const mult = v.kind === 'sajha_bus' ? 4.8 : 6.2;
              const wallDmg = Math.min(82, (wallSpd - 1.8) * mult);
              nepaliAudio.playVehicleCrash(THREE.MathUtils.clamp((wallSpd - 1.8) / 14, 0.22, 1.0));
              this.spawnImpactBurst(v.x, getSurfaceHeight(v.x, v.z) + v.altitude + 0.75, v.z);
              this.applyVehicleDamage(v, wallDmg, true, 'collision', v.x, v.z);
            }
            v.speed *= -0.25;
          }
        }

        if (v.kind === 'boat') {
          const waterBob = Math.sin(this.simTime * 2.15 + v.homeX * 0.4) * 0.032;
          const waveRoll = Math.sin(this.simTime * 1.65 + v.homeZ * 0.5) * 0.038;
          const turnLean = -steer * THREE.MathUtils.clamp(Math.abs(v.speed) / v.maxSpeed, 0, 1) * 0.14;
          const bowPitch = THREE.MathUtils.clamp(v.speed / v.maxSpeed, -0.5, 1.0) * 0.055;
          v.roll = THREE.MathUtils.damp(v.roll, waveRoll + turnLean, 6.0, dt);
          v.pitch = THREE.MathUtils.damp(v.pitch, bowPitch, 6.0, dt);
          v.group.rotation.order = 'YXZ';
          v.group.position.set(v.x, -0.24 + waterBob, v.z);
          v.group.rotation.set(v.roll, v.rotY, v.pitch);

          if (v.oars && v.oars.length > 0) {
            if (Math.abs(v.speed) > 0.18) {
              v.oarPhase = (v.oarPhase ?? 0) + dt * (3.8 + Math.abs(v.speed) * 0.72);
              const rowDir = Math.sign(v.speed || 1);
              const sweep = Math.sin(v.oarPhase) * 0.36 * rowDir;
              const dip = -Math.cos(v.oarPhase) * 0.18 * rowDir;
              v.oars.forEach((oar) => {
                const side = (oar.userData.side as number) || 1;
                oar.rotation.y = sweep * side;
                oar.rotation.x = dip * side;
              });
            } else {
              v.oars.forEach((oar) => {
                oar.rotation.y = THREE.MathUtils.damp(oar.rotation.y, 0, 5, dt);
                oar.rotation.x = THREE.MathUtils.damp(oar.rotation.x, 0, 5, dt);
              });
            }
          }
          if (v.wakeGroup) {
            const moving = Math.abs(v.speed) > 0.35;
            v.wakeGroup.visible = moving;
            if (moving) {
              const pulse = 0.85 + Math.sin(this.simTime * 7.5) * 0.22;
              v.wakeGroup.scale.set(pulse, 1, pulse);
            }
          }
        } else {
          const gPose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
          const leanRoll = isAirborne
            ? -steer * (isHeli ? 0.32 : 0.42)
            : v.kind === 'scooter' || v.kind === 'motorbike'
              ? -steer * THREE.MathUtils.clamp(v.speed / v.maxSpeed, 0, 1) * 0.26
              : -steer * THREE.MathUtils.clamp(v.speed / v.maxSpeed, 0, 1) * 0.05;
          const targetRoll = isAirborne ? leanRoll : THREE.MathUtils.clamp(gPose.roll + leanRoll, -0.44, 0.44);
          v.roll = THREE.MathUtils.damp(v.roll, targetRoll, isAirborne ? 6.5 : 10, dt);

          let targetPitch: number;
          if (isHeli && v.altitude > 0.08) {
            targetPitch = -Math.min(0.16, Math.max(0, v.speed) * 0.011);
          } else if (isPlane && (v.altitude > 0.08 || v.speed >= 11.5)) {
            targetPitch =
              throttle > 0.12 && v.altitude < 71.6
                ? 0.24
                : throttle < -0.12 && v.altitude > 0.2
                  ? -0.22
                  : 0.02;
          } else {
            targetPitch = gPose.pitch;
          }
          v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, isAirborne ? 7.5 : 11, dt);

          const bounce =
            v.altitude > 0.15
              ? Math.sin(performance.now() * 0.004) * 0.05
              : Math.abs(Math.sin(performance.now() * 0.012)) *
                Math.min(0.014, Math.abs(v.speed) * 0.002);
          v.group.rotation.order = 'YXZ';
          v.group.position.set(v.x, gPose.groundY + v.altitude + bounce, v.z);
          v.group.rotation.set(v.roll, v.rotY, v.pitch);

          if (isAircraft && v.propellers.length > 0) {
            const propSpin = isHeli ? 26.0 + Math.abs(v.speed) * 1.0 : 18.0 + Math.abs(v.speed) * 1.45;
            for (const prop of v.propellers) {
              const axis = prop.userData.rotorAxis as 'x' | 'y' | 'z' | undefined;
              if (axis === 'y') {
                prop.rotation.y += propSpin * dt;
              } else if (axis === 'z') {
                prop.rotation.z += propSpin * dt;
              } else {
                prop.rotation.x += propSpin * dt;
              }
            }
          }
        }

        if (Math.abs(v.speed) > 0.35 && v.altitude <= 2.0) {
          const cosR = Math.cos(v.rotY);
          const sinR = Math.sin(v.rotY);
          for (const npc of this.npcs) {
            if (!npc.visible || npc.koTimer > 0 || npc.isDead) continue;
            const dx = npc.x - v.x;
            const dz = npc.z - v.z;
            const localX = dx * cosR - dz * sinR - v.centerOffset;
            const localZ = dx * sinR + dz * cosR;
            if (Math.abs(localX) < v.halfLen + 0.34 && Math.abs(localZ) < v.halfWid + 0.36) {
              const len = Math.max(0.1, Math.hypot(dx, dz));
              const pushX = dx / len;
              const pushZ = dz / len;
              if (Math.abs(v.speed) > 3.2) {
                npc.vx = pushX * 6.5;
                npc.vz = pushZ * 6.5;
                npc.hp = Math.max(0, npc.hp - 65);
                npc.stunTimer = 1.0;
                this.spawnImpactBurst(npc.x, npc.y + 1.0, npc.z);
                this.spawnBloodSpray(npc.x, npc.y + 1.05, npc.z, pushX, pushZ, 16, 1.35);
                this.spawnBloodPool(npc.x, npc.z, npc.hp <= 0 ? 1.32 : 0.8);
                nepaliAudio.playPunchHit(true);
                if (npc.hp <= 0) {
                  npc.isDead = true;
                  npc.koTimer = 14.0;
                  npc.angryTimer = 0;
                  this.trySpawnPoliceWeaponDrop(npc);
                  if (!npc.payoutAwarded) {
                    npc.payoutAwarded = true;
                    this.callbacks.onCashEarned(40, npc.isPolice ? 'Officer Down' : 'Vice City Street Smash');
                    this.pushEvent('💀 Smash! +Rs 40');
                    this.registerPersonKilled(npc.x, npc.z, Boolean(npc.isPolice));
                  }
                } else {
                  npc.koTimer = 6.5;
                }
              } else if (npc.fallTimer <= 0 && npc.bumpCooldown <= 0) {
                npc.bumpCooldown = 1.0;
                npc.x += pushX * 0.45;
                npc.z += pushZ * 0.45;
                npc.vx = pushX * 4.0;
                npc.vz = pushZ * 4.0;
                npc.fallTimer = 1.35;
                if (npc.neuCooldown <= 0) {
                  npc.angryTimer = 6.2;
                  npc.calmWalkTimer = 0;
                  this.speakConfrontationLine(npc);
                  this.pushEvent('😤 Gaadi le thokyo! Neu khojyo!');
                }
                this.spawnImpactBurst(npc.x, npc.y + 0.9, npc.z);
                nepaliAudio.playPunchHit(false);
              }
            }
          }
        }
      } else if (v.state === 'police_chase') {
        if (v.dismountCooldown && v.dismountCooldown > 0) {
          v.dismountCooldown = Math.max(0, v.dismountCooldown - dt);
        }

        const targetX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
        const targetZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
        const dist = Math.hypot(targetX - v.x, targetZ - v.z);

        // Stand down cleanly when wanted level clears or drops below patrol car threshold (2★)
        if (
          this.isGameOver ||
          this.wantedStars < 2 ||
          (this.wantedStars === 2 && v.id.endsWith('_1'))
        ) {
          if (this.wantedStars === 0 || dist > 26) {
            v.densityCulled = true;
            v.group.visible = false;
            v.speed = 0;
            continue;
          }
          v.speed = THREE.MathUtils.damp(v.speed, 0, 5.0, dt);
        } else {
          const toTargetYaw = Math.atan2(-(targetZ - v.z), targetX - v.x);
          const isProbeBlocked = (yaw: number, probeDist: number): boolean => {
            const px = v.x + Math.cos(yaw) * probeDist;
            const pz = v.z - Math.sin(yaw) * probeDist;
            if (isWaterHazard(px, pz)) return true;
            if (getSurfaceHeight(px, pz) > 4.2) return true;
            if (this.pushOutOfBuildingObstacles(px, pz, v.halfWid + 0.35, v.halfWid + 0.35).hit) {
              return true;
            }
            if (isPointInsideHeroHome(px, pz, v.halfWid + 0.45)) return true;
            for (let bIdx = 0; bIdx < this.bankInstances.length; bIdx++) {
              if (isPointInsideBank(this.bankInstances[bIdx].spec, px, pz, -v.halfWid - 0.45)) {
                return true;
              }
            }
            for (let sIdx = 0; sIdx < this.weaponShopInstances.length; sIdx++) {
              if (
                isPointInsideWeaponShop(
                  this.weaponShopInstances[sIdx].spec,
                  px,
                  pz,
                  -v.halfWid - 0.45
                )
              ) {
                return true;
              }
            }
            if (pz > -0.6 && pz < 3.6 && Math.abs(px) > 5.1 && Math.abs(px) < 15.2) return true;
            return false;
          };

          let desiredYaw = toTargetYaw;
          if (isProbeBlocked(toTargetYaw, 4.8) || isProbeBlocked(toTargetYaw, 8.0)) {
            const candidateOffsets = [0.65, -0.65, 1.25, -1.25, 1.9, -1.9];
            for (let c = 0; c < candidateOffsets.length; c++) {
              const testYaw = clampAngle(toTargetYaw + candidateOffsets[c]);
              if (!isProbeBlocked(testYaw, 5.2)) {
                desiredYaw = testYaw;
                break;
              }
            }
          }

          const yawDiff = clampAngle(desiredYaw - v.rotY);
          const heroSlow = !this.drivingVehicle || Math.abs(this.drivingVehicle.speed) < 3.5;

          if (v.stunTimer > 0) {
            v.speed = THREE.MathUtils.damp(v.speed, -2.6, 4.0, dt);
            v.rotY = clampAngle(v.rotY + Math.sign(yawDiff || 1) * 2.1 * dt);
          } else if (dist < 7.8 && heroSlow) {
            v.speed = THREE.MathUtils.damp(v.speed, 0, 7.5, dt);
            v.rotY = clampAngle(v.rotY + yawDiff * Math.min(1, dt * 2.5));
            if ((!v.dismountCooldown || v.dismountCooldown <= 0) && dist < 11.5) {
              if (this.deployReserveOfficerNear(v.x, v.z)) {
                v.dismountCooldown = 7.5;
              } else {
                v.dismountCooldown = 3.0;
              }
            }
          } else {
            const targetSpd =
              dist > 28 ? 14.5 : dist > 14 ? 11.8 : this.drivingVehicle ? 11.2 : 8.8;
            v.speed = THREE.MathUtils.damp(v.speed, targetSpd, 3.2, dt);
            const steerRate = Math.min(2.6, v.turnRate) * Math.min(1, Math.abs(v.speed) / 3.0);
            v.rotY = clampAngle(
              v.rotY + THREE.MathUtils.clamp(yawDiff, -steerRate * dt, steerRate * dt)
            );
          }

          const nextX = v.x + Math.cos(v.rotY) * v.speed * dt;
          const nextZ = v.z - Math.sin(v.rotY) * v.speed * dt;
          const resolved = this.resolveVehicleCollision(v, nextX, nextZ);
          v.x = resolved.x;
          v.z = resolved.z;
          if (resolved.hitWall) {
            v.stunTimer = 0.38;
            v.speed = -2.4;
          }

          // Ram/bump Hero cleanly if cruiser hits on-foot Hero at speed
          if (!this.drivingVehicle && !this.isGameOver && Math.abs(v.speed) > 2.4 && v.crashCooldown <= 0) {
            const edgeDist = this.getVehicleEdgeDistance(v, this.heroX, this.heroZ);
            if (edgeDist < 0.42) {
              v.crashCooldown = 1.1;
              this.damageHero(12, v.x, v.z);
              v.speed *= 0.35;
            }
          }
        }

        const cPose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
        v.pitch = THREE.MathUtils.damp(v.pitch, cPose.pitch, 10, dt);
        v.terrainRoll = THREE.MathUtils.damp(v.terrainRoll, cPose.roll, 10, dt);
        v.roll = v.terrainRoll;
        v.group.rotation.order = 'YXZ';
        v.group.position.set(v.x, cPose.groundY, v.z);
        v.group.rotation.set(v.roll, v.rotY, v.pitch);
      } else {
        // Parked vehicles smoothly bleed residual knockback speed & hug slope height + roll
        let parkedMoved = movedThisFrame;
        if (Math.abs(v.speed) > 0.05) {
          v.speed *= Math.max(0, 1 - dt * 5.0);
          const resolved = this.resolveVehicleCollision(
            v,
            v.x + Math.cos(v.rotY) * v.speed * dt,
            v.z - Math.sin(v.rotY) * v.speed * dt
          );
          v.x = resolved.x;
          v.z = resolved.z;
          parkedMoved = true;
          v.poseDirty = true;
        } else {
          v.speed = 0;
        }
        if (v.kind === 'boat') {
          const focusX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
          const focusZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
          const bdx = v.x - focusX;
          const bdz = v.z - focusZ;
          if (bdx * bdx + bdz * bdz < 4900 || v.poseDirty) {
            const waterBob = Math.sin(this.simTime * 1.85 + v.homeX * 0.35 + v.homeZ * 0.25) * 0.032;
            const waveRoll = Math.sin(this.simTime * 1.4 + v.homeZ * 0.4) * 0.034;
            const wavePitch = Math.cos(this.simTime * 1.25 + v.homeX * 0.3) * 0.024;
            v.pitch = wavePitch;
            v.roll = waveRoll;
            v.group.rotation.order = 'YXZ';
            v.group.position.set(v.x, -0.24 + waterBob, v.z);
            v.group.rotation.set(v.roll, v.rotY, v.pitch);
            if (v.wakeGroup) v.wakeGroup.visible = false;
            v.poseDirty = false;
          }
        } else if (v.poseDirty || parkedMoved) {
          const pPose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
          v.pitch = pPose.pitch;
          v.roll = pPose.roll;
          v.group.rotation.order = 'YXZ';
          v.group.position.set(v.x, pPose.groundY, v.z);
          v.group.rotation.set(v.roll, v.rotY, v.pitch);
          v.poseDirty = false;
        }
      }

      // Flash police patrol car rooftop red/blue/white lightbars
      if (v.kind === 'police_car' && v.damageStage !== 'wrecked') {
        const activeSiren =
          v.state === 'police_chase' ||
          (v.state === 'player' && (Boolean(v.sirenActive) || this.wantedStars > 0));
        const flashPhase = Math.floor(this.simTime * (activeSiren ? 9.5 : 2.2)) % 2 === 0;
        if (v.policeRedMat) {
          v.policeRedMat.emissiveIntensity = activeSiren ? (flashPhase ? 3.5 : 0.25) : (flashPhase ? 1.15 : 0.35);
        }
        if (v.policeBlueMat) {
          v.policeBlueMat.emissiveIntensity = activeSiren ? (flashPhase ? 0.25 : 3.5) : (flashPhase ? 0.35 : 1.15);
        }
        if (v.policeWhiteMat) {
          v.policeWhiteMat.emissiveIntensity = activeSiren ? 2.1 : 0.4;
        }
      }

      if (Math.abs(v.speed) > 0.02) {
        const distMoved = v.speed * dt;
        for (const wheel of v.wheels) {
          const r = (wheel.userData.wheelRadius as number) || 0.22;
          wheel.rotation.z -= distMoved / r;
        }
      }

      // Emit progressive engine smoke, fire flames & burn countdown toward explosion
      if (v.damageStage === 'smoking') {
        // Light radiator overheat slowly self-cools if untouched for 8s and above 52% HP
        if (v.hp > v.maxHp * 0.52 && this.simTime - v.lastDamagedAt > 8.0) {
          v.hp = Math.min(v.maxHp, v.hp + dt * 2.2);
          if (v.hp > v.maxHp * 0.68) {
            v.damageStage = 'healthy';
          }
        }
        v.smokeAccum += dt;
        const smokeInterval = this.activeDensity === 'low' ? 0.22 : 0.13;
        if (v.smokeAccum >= smokeInterval) {
          v.smokeAccum = 0;
          const pos = this.getEngineSmokeWorldPos(v);
          this.spawnPlume(
            'smoke',
            pos.x + (Math.random() - 0.5) * 0.24,
            pos.y,
            pos.z + (Math.random() - 0.5) * 0.24,
            (Math.random() - 0.5) * 0.45,
            1.6 + Math.random() * 0.7,
            (Math.random() - 0.5) * 0.45,
            0.38,
            1.35,
            1.05,
            0x94a3b8,
            0.52
          );
        }
      } else if (v.damageStage === 'burning') {
        v.burnTimer -= dt;
        v.fireAccum += dt;
        const fireInterval = this.activeDensity === 'low' ? 0.11 : 0.065;
        if (v.fireAccum >= fireInterval) {
          v.fireAccum = 0;
          const pos = this.getEngineSmokeWorldPos(v);
          this.spawnPlume(
            'flame',
            pos.x + (Math.random() - 0.5) * 0.45,
            pos.y + Math.random() * 0.18,
            pos.z + (Math.random() - 0.5) * 0.45,
            (Math.random() - 0.5) * 0.8,
            2.4 + Math.random() * 1.4,
            (Math.random() - 0.5) * 0.8,
            0.56,
            1.45,
            0.46
          );
          if (Math.random() < 0.7) {
            this.spawnPlume(
              'smoke',
              pos.x + (Math.random() - 0.5) * 0.4,
              pos.y + 0.45,
              pos.z + (Math.random() - 0.5) * 0.4,
              (Math.random() - 0.5) * 0.7,
              2.6 + Math.random() * 1.1,
              (Math.random() - 0.5) * 0.7,
              0.55,
              2.15,
              1.35,
              0x1e293b,
              0.68
            );
          }
          if (Math.random() < 0.35) {
            this.spawnPlume(
              'spark',
              pos.x,
              pos.y + 0.2,
              pos.z,
              (Math.random() - 0.5) * 4.5,
              3.2 + Math.random() * 2.8,
              (Math.random() - 0.5) * 4.5,
              0.24,
              0.08,
              0.42
            );
          }
        }
        if (v.burnTimer <= 0) {
          this.triggerVehicleExplosion(v);
        }
      }
    }

    // 2. Solid 3-Pass Exact 2D SAT Oriented Bounding Box (OBB) Vehicle-to-Vehicle Resolution
    this.activeVehiclesScratch.length = 0;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.densityCulled && v.group.visible) {
        this.activeVehiclesScratch.push(v);
      }
    }
    const activeVehicles = this.activeVehiclesScratch;
    const activeCount = activeVehicles.length;

    for (let pass = 0; pass < 3; pass++) {
      let hadCollisionThisPass = false;
      for (let i = 0; i < activeCount; i++) {
        const a = activeVehicles[i];
        const aMoving =
          a.state === 'player' ||
          a.state === 'traffic' ||
          a.state === 'police_chase' ||
          Math.abs(a.speed) > 0.02 ||
          Math.abs(a.knockVx) > 0.02 ||
          Math.abs(a.knockVz) > 0.02;
        for (let j = i + 1; j < activeCount; j++) {
          const b = activeVehicles[j];
          if (!aMoving &&
              b.state !== 'player' &&
              b.state !== 'traffic' &&
              b.state !== 'police_chase' &&
              Math.abs(b.speed) <= 0.02 &&
              Math.abs(b.knockVx) <= 0.02 &&
              Math.abs(b.knockVz) <= 0.02 &&
              !a.poseDirty &&
              !b.poseDirty) {
            continue;
          }
          // Airborne vehicles only collide if overlapping vertically
          if (Math.abs(a.altitude - b.altitude) > 2.1) continue;

          // Broadphase squared-distance reject before trig OBB projection
          const reach = a.halfLen + b.halfLen + a.halfWid + b.halfWid + 0.85;
          const bdx = a.x - b.x;
          const bdz = a.z - b.z;
          if (bdx * bdx + bdz * bdz > reach * reach) continue;

          const hit = this.computeVehicleOBBCollision(a, b);
          if (!hit) continue;
          hadCollisionThisPass = true;

          const pushDist = hit.overlap + 0.015;
          const mA = getVehicleMass(a.kind);
          const mB = getVehicleMass(b.kind);
          const totalM = mA + mB;
          let shareA = mB / totalM;
          let shareB = mA / totalM;

          if ((a.state === 'parked' || a.state === 'wrecked') && b.state === 'traffic') {
            shareA = 0.25;
            shareB = 0.75;
          } else if ((b.state === 'parked' || b.state === 'wrecked') && a.state === 'traffic') {
            shareA = 0.75;
            shareB = 0.25;
          }

          const resA = this.resolveVehicleCollision(
            a,
            a.x - hit.nx * pushDist * shareA,
            a.z - hit.nz * pushDist * shareA
          );
          const resB = this.resolveVehicleCollision(
            b,
            b.x + hit.nx * pushDist * shareB,
            b.z + hit.nz * pushDist * shareB
          );

          // If one vehicle hit a solid building/boundary wall, shift remainder cleanly to the other
          const movedA = Math.hypot(resA.x - a.x, resA.z - a.z);
          const movedB = Math.hypot(resB.x - b.x, resB.z - b.z);
          a.x = resA.x;
          a.z = resA.z;
          b.x = resB.x;
          b.z = resB.z;
          a.poseDirty = true;
          b.poseDirty = true;

          if (movedA + movedB < pushDist * 0.85) {
            if (resB.hitWall && !resA.hitWall) {
              const rem = Math.max(0, pushDist - (movedA + movedB));
              const fixA = this.resolveVehicleCollision(a, a.x - hit.nx * rem, a.z - hit.nz * rem);
              a.x = fixA.x;
              a.z = fixA.z;
            } else if (resA.hitWall && !resB.hitWall) {
              const rem = Math.max(0, pushDist - (movedA + movedB));
              const fixB = this.resolveVehicleCollision(b, b.x + hit.nx * rem, b.z + hit.nz * rem);
              b.x = fixB.x;
              b.z = fixB.z;
            }
          }

          const poseA = sampleVehicleTerrainPose(a.x, a.z, a.rotY, a.halfLen, a.halfWid);
          a.group.position.set(a.x, poseA.groundY + a.altitude, a.z);
          const poseB = sampleVehicleTerrainPose(b.x, b.z, b.rotY, b.halfLen, b.halfWid);
          b.group.position.set(b.x, poseB.groundY + b.altitude, b.z);

          if (pass === 0) {
            const impactSpd =
              Math.abs(a.speed) +
              Math.abs(b.speed) +
              Math.hypot(a.knockVx - b.knockVx, a.knockVz - b.knockVz) * 0.45;
            const involvesPlayer = a.state === 'player' || b.state === 'player';

            if (impactSpd > 2.4 && (a.crashCooldown <= 0 || b.crashCooldown <= 0)) {
              a.crashCooldown = 0.45;
              b.crashCooldown = 0.45;
              const baseDmg = (impactSpd - 1.8) * 5.2;
              const dmgA = Math.min(80, baseDmg * (0.42 + 1.15 * (mB / totalM)));
              const dmgB = Math.min(80, baseDmg * (0.42 + 1.15 * (mA / totalM)));
              const impX = (a.x + b.x) * 0.5;
              const impZ = (a.z + b.z) * 0.5;

              const kick = Math.min(6.5, impactSpd * 0.42);
              a.knockVx -= hit.nx * kick * shareA;
              a.knockVz -= hit.nz * kick * shareA;
              b.knockVx += hit.nx * kick * shareB;
              b.knockVz += hit.nz * kick * shareB;

              this.spawnImpactBurst(impX, getSurfaceHeight(impX, impZ) + 0.75, impZ);
              nepaliAudio.playVehicleCrash(THREE.MathUtils.clamp(impactSpd / 14, 0.22, 1.0));
              this.applyVehicleDamage(a, dmgA, involvesPlayer, 'collision', impX, impZ);
              this.applyVehicleDamage(b, dmgB, involvesPlayer, 'collision', impX, impZ);

              if (involvesPlayer && impactSpd > 5.2) {
                const otherV = a.state === 'player' ? b : a;
                nepaliAudio.playVehicleHorn(otherV.kind);
                this.pushEvent('💥 Gaadi Thokiyo!');
              }
            }

            if (involvesPlayer) {
              const playerV = a.state === 'player' ? a : b;
              const otherV = a.state === 'player' ? b : a;
              const pDir = a.state === 'player' ? 1 : -1;
              const pFwdDot =
                Math.cos(playerV.rotY) * (hit.nx * pDir) - Math.sin(playerV.rotY) * (hit.nz * pDir);

              if (Math.abs(playerV.speed) > 0.9 && pFwdDot * playerV.speed > 0) {
                playerV.speed = -Math.sign(playerV.speed) * Math.min(2.2, Math.abs(playerV.speed) * 0.28);
              } else {
                playerV.speed *= 0.35;
              }

              otherV.stunTimer = 1.65;
              otherV.speed *= 0.1;
            } else {
              a.stunTimer = Math.max(a.stunTimer, 0.95);
              b.stunTimer = Math.max(b.stunTimer, 0.95);
              a.speed *= 0.15;
              b.speed *= 0.15;
            }
          }
        }
      }
      if (!hadCollisionThisPass) break;
    }
  }

  private updateNpcs(dt: number) {
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.visible) continue;

      if (npc.bumpCooldown > 0) {
        npc.bumpCooldown = Math.max(0, npc.bumpCooldown - dt);
      }
      if (npc.neuCooldown > 0) {
        npc.neuCooldown = Math.max(0, npc.neuCooldown - dt);
      }
      if (npc.calmWalkTimer > 0) {
        npc.calmWalkTimer = Math.max(0, npc.calmWalkTimer - dt);
      }

      if (npc.koTimer > 0) {
        npc.koTimer -= dt;
        const p = this.clampPersonToDistrict(npc.x + npc.vx * dt, npc.z + npc.vz * dt);
        npc.x = p.x;
        npc.z = p.z;
        npc.vx *= Math.max(0, 1 - dt * 5);
        npc.vz *= Math.max(0, 1 - dt * 5);
        npc.y = getSurfaceHeight(npc.x, npc.z);
        npc.rig.group.position.set(npc.x, npc.y + 0.14, npc.z);
        npc.rig.group.rotation.set(-Math.PI / 2, npc.rotY, 0);
        if (npc.isDead) {
          npc.rig.leftArm.rotation.x = 0.26;
          npc.rig.rightArm.rotation.x = -0.32;
          npc.rig.leftLeg.rotation.x = 0.14;
          npc.rig.rightLeg.rotation.x = -0.14;
        }

        if (npc.koTimer <= 0) {
          if (npc.isEjectedTemp || (npc.isPolice && !npc.stationGuard && npc.isDead)) {
            npc.visible = false;
            npc.rig.group.visible = false;
            npc.isDead = false;
            npc.dropSpawned = false;
            npc.hp = npc.maxHp;
            npc.payoutAwarded = false;
            npc.rig.group.rotation.set(0, npc.rotY, 0);
            npc.rig.head.rotation.x = 0;
            npc.rig.leftArm.rotation.x = 0;
            npc.rig.rightArm.rotation.x = 0;
            npc.rig.leftLeg.rotation.x = 0;
            npc.rig.rightLeg.rotation.x = 0;
          } else if (npc.stationGuard && npc.isDead && npc.homeX !== undefined && npc.homeZ !== undefined) {
            npc.x = npc.homeX;
            npc.z = npc.homeZ;
            npc.y = getSurfaceHeight(npc.x, npc.z);
            npc.rotY = npc.homeRotY ?? 0;
            npc.isDead = false;
            npc.dropSpawned = false;
            npc.hp = npc.maxHp;
            npc.angryTimer = 0;
            npc.payoutAwarded = false;
            npc.rig.group.position.set(npc.x, npc.y, npc.z);
            npc.rig.group.rotation.set(0, npc.rotY, 0);
            npc.rig.head.rotation.x = 0;
            npc.rig.leftArm.rotation.x = 0;
            npc.rig.rightArm.rotation.x = 0;
            npc.rig.leftLeg.rotation.x = 0;
            npc.rig.rightLeg.rotation.x = 0;
          } else if (npc.isDead) {
            // Respawn cleanly far away on patrol route so dead body never wakes up beside Hero!
            const farSide = this.heroX >= 0 ? -1 : 1;
            if (npc.patrolAxis === 'x') {
              npc.x = THREE.MathUtils.clamp(
                farSide * (24 + (i % 5) * 3.5),
                npc.patrolMin,
                npc.patrolMax
              );
              npc.z = npc.patrolCoord;
            } else {
              npc.z = THREE.MathUtils.clamp(
                farSide * (22 + (i % 5) * 3.2),
                npc.patrolMin,
                npc.patrolMax
              );
              npc.x = npc.patrolCoord;
            }
            npc.isDead = false;
            npc.hp = npc.maxHp;
            npc.bumpCount = 0;
            npc.neuCooldown = 5.0;
            npc.payoutAwarded = false;
            npc.rig.group.rotation.set(0, npc.rotY, 0);
            npc.rig.head.rotation.x = 0;
            npc.rig.leftArm.rotation.x = 0;
            npc.rig.rightArm.rotation.x = 0;
            npc.rig.leftLeg.rotation.x = 0;
            npc.rig.rightLeg.rotation.x = 0;
          } else {
            npc.hp = npc.maxHp;
            npc.bumpCount = 0;
            npc.neuCooldown = 6.0;
            npc.payoutAwarded = false;
            npc.rig.group.rotation.set(0, npc.rotY, 0);
            npc.rig.head.rotation.x = 0;
          }
        }
        continue;
      }

      if (npc.fallTimer > 0) {
        npc.fallTimer -= dt;
        const p = this.clampPersonToDistrict(npc.x + npc.vx * dt, npc.z + npc.vz * dt);
        npc.x = p.x;
        npc.z = p.z;
        npc.vx *= Math.max(0, 1 - dt * 5.2);
        npc.vz *= Math.max(0, 1 - dt * 5.2);
        npc.y = getSurfaceHeight(npc.x, npc.z);
        npc.rig.group.position.set(npc.x, npc.y + 0.14, npc.z);
        npc.rig.group.rotation.set(-Math.PI / 2, npc.rotY, 0);
        if (npc.fallTimer <= 0) {
          npc.rig.group.rotation.set(0, npc.rotY, 0);
        }
        continue;
      }

      if (npc.stunTimer > 0) {
        npc.stunTimer -= dt;
        const p = this.clampPersonToDistrict(npc.x + npc.vx * dt, npc.z + npc.vz * dt);
        npc.x = p.x;
        npc.z = p.z;
        npc.vx *= Math.max(0, 1 - dt * 6);
        npc.vz *= Math.max(0, 1 - dt * 6);
        npc.y = getSurfaceHeight(npc.x, npc.z);
        npc.rig.group.position.set(npc.x, npc.y, npc.z);
        const tilt = -0.34 * Math.min(1, npc.stunTimer * 2.2);
        npc.rig.group.rotation.set(tilt, npc.rotY, 0);
        npc.rig.leftArm.rotation.x = -0.8 * Math.min(1, npc.stunTimer * 2);
        npc.rig.rightArm.rotation.x = -0.6 * Math.min(1, npc.stunTimer * 2);
        continue;
      }

      npc.rig.group.rotation.x = 0;

      if (npc.isPolice) {
        const heroHighAirborne = Boolean(this.drivingVehicle && this.drivingVehicle.altitude > 4.0);
        if (npc.bankId && npc.angryTimer > 0 && this.wantedStars <= 0) {
          npc.angryTimer = Math.max(0, npc.angryTimer - dt);
        }
        const isChasing =
          !this.isGameOver &&
          !heroHighAirborne &&
          (this.wantedStars > 0 || Boolean(npc.bankId && npc.angryTimer > 0));
        if (isChasing) {
          if (this.wantedStars > 0) {
            npc.angryTimer = 28.0;
          }
          if (npc.attackCooldown > 0) npc.attackCooldown -= dt;
          if (npc.swingTimer > 0) npc.swingTimer -= dt;

          const targetX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
          const targetZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
          const dx = targetX - npc.x;
          const dz = targetZ - npc.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 26 && Math.random() < dt * 0.24) {
            nepaliAudio.playPoliceSiren();
          }

          if (dist < 64) {
            npc.rotY = Math.atan2(dx, dz);
            const isGunPolice = npc.heldWeapon === 'gun';
            const stopDist = this.drivingVehicle
              ? this.drivingVehicle.halfLen + 0.72
              : isGunPolice
                ? 7.8
                : 1.05;
            if (dist > stopDist) {
              const chaseSpd = 3.75;
              const ux = dx / dist;
              const uz = dz / dist;
              let step = this.clampPersonToDistrict(npc.x + ux * chaseSpd * dt, npc.z + uz * chaseSpd * dt);
              if (Math.hypot(step.x - npc.x, step.z - npc.z) < chaseSpd * dt * 0.28) {
                const side = i % 2 === 0 ? 1 : -1;
                step = this.clampPersonToDistrict(
                  npc.x - uz * side * chaseSpd * dt,
                  npc.z + ux * side * chaseSpd * dt
                );
              }
              npc.x = step.x;
              npc.z = step.z;
              npc.stridePhase += chaseSpd * dt * 5.6;
            }
            if (
              npc.attackCooldown <= 0 &&
              ((isGunPolice && dist <= 16.5 && !this.drivingVehicle) ||
                (dist <= stopDist + 0.25 &&
                  (!this.drivingVehicle ||
                    (this.drivingVehicle.altitude < 1.0 && Math.abs(this.drivingVehicle.speed) < 3.5))))
            ) {
              if (isGunPolice) {
                npc.attackCooldown = 2.1 + Math.random() * 0.65;
                npc.swingTimer = 0.24;
                const ux = dx / Math.max(0.2, dist);
                const uz = dz / Math.max(0.2, dist);
                const muzzleX = npc.x + ux * 0.5;
                const muzzleY = npc.y + 1.24;
                const muzzleZ = npc.z + uz * 0.5;
                const targetY =
                  (this.drivingVehicle ? this.drivingVehicle.group.position.y : this.heroY) + 1.15;

                // Respect solid walls, houses, banks, weapon shops & parked cars as cover!
                const cover = this.traceBulletObstacle(muzzleX, muzzleZ, targetX, targetZ);
                nepaliAudio.playGunshot(Math.min(1, dist / 45));

                if (cover.blocked) {
                  const wallY = this.getHeroSurfaceHeight(cover.hitX, cover.hitZ) + 1.18;
                  this.spawnBulletTracer(
                    muzzleX,
                    muzzleY,
                    muzzleZ,
                    cover.hitX,
                    wallY,
                    cover.hitZ,
                    0xfca5a5
                  );
                  this.spawnPlume(
                    'spark',
                    cover.hitX,
                    wallY,
                    cover.hitZ,
                    -ux * 2.2,
                    1.6,
                    -uz * 2.2,
                    0.22,
                    0.06,
                    0.34,
                    0xfef08a,
                    0.9
                  );
                } else {
                  const heroSpeed = this.drivingVehicle
                    ? Math.abs(this.drivingVehicle.speed)
                    : Math.hypot(this.heroVx, this.heroVz);
                  let hitChance = 0.58 - Math.max(0, dist - 3.5) * 0.026;
                  if (this.drivingVehicle) {
                    hitChance *= 0.42;
                  } else if (heroSpeed > 1.8) {
                    hitChance *= heroSpeed > 3.6 ? 0.44 : 0.65;
                  }
                  hitChance = THREE.MathUtils.clamp(hitChance, 0.12, 0.60);

                  const graceReady = this.simTime - this.lastPoliceBulletHitAt >= 0.42;
                  if (graceReady && Math.random() < hitChance) {
                    this.lastPoliceBulletHitAt = this.simTime;
                    this.spawnBulletTracer(
                      muzzleX,
                      muzzleY,
                      muzzleZ,
                      targetX,
                      targetY,
                      targetZ,
                      0xfca5a5
                    );
                    this.damageHero(this.drivingVehicle ? 4 : 7, npc.x, npc.z);
                  } else {
                    const side = Math.random() < 0.5 ? -1 : 1;
                    const missOff = 0.85 + Math.random() * 1.15;
                    const missX = targetX - uz * side * missOff + ux * 2.4;
                    const missZ = targetZ + ux * side * missOff + uz * 2.4;
                    this.spawnBulletTracer(
                      muzzleX,
                      muzzleY,
                      muzzleZ,
                      missX,
                      targetY + (Math.random() - 0.35) * 0.45,
                      missZ,
                      0xfef08a
                    );
                  }
                }
              } else {
                npc.attackCooldown = 1.25;
                npc.swingTimer = 0.26;
                this.damageHero(this.drivingVehicle ? 7 : 10, npc.x, npc.z);
              }
            }

            npc.y = this.getHeroSurfaceHeight(npc.x, npc.z);
            npc.rig.group.position.set(npc.x, npc.y, npc.z);
            npc.rig.group.rotation.y = npc.rotY;

            const swing = dist > stopDist ? Math.sin(npc.stridePhase) * 0.58 : 0;
            npc.rig.leftLeg.rotation.x = swing;
            npc.rig.rightLeg.rotation.x = -swing;
            if (isGunPolice && dist <= 16.5) {
              npc.rig.rightArm.rotation.x = -1.46;
              npc.rig.leftArm.rotation.x = -swing * 0.6;
            } else if (npc.swingTimer > 0) {
              const pSwing = Math.sin((npc.swingTimer / 0.26) * Math.PI);
              npc.rig.rightArm.rotation.x = -1.55 * pSwing;
              npc.rig.leftArm.rotation.x = -0.35 * pSwing;
            } else {
              npc.rig.leftArm.rotation.x = -swing * 0.72;
              npc.rig.rightArm.rotation.x = -0.42 + swing * 0.45;
            }
            continue;
          }
        }

        // Stationed police & bank guards return calmly to post; reserve officers stand down
        npc.angryTimer = 0;
        if (npc.stationGuard && npc.homeX !== undefined && npc.homeZ !== undefined) {
          const gdx = npc.homeX - npc.x;
          const gdz = npc.homeZ - npc.z;
          const gDistSq = gdx * gdx + gdz * gdz;
          if (gDistSq > 0.0625) {
            npc.atPost = false;
            const gDist = Math.sqrt(gDistSq);
            const walkSpd = 1.65;
            const step = this.clampPersonToDistrict(
              npc.x + (gdx / gDist) * walkSpd * dt,
              npc.z + (gdz / gDist) * walkSpd * dt
            );
            npc.x = step.x;
            npc.z = step.z;
            npc.rotY = Math.atan2(gdx, gdz);
            npc.stridePhase += walkSpd * dt * 5.2;
            const gSwing = Math.sin(npc.stridePhase) * 0.42;
            npc.rig.leftLeg.rotation.x = gSwing;
            npc.rig.rightLeg.rotation.x = -gSwing;
            npc.rig.leftArm.rotation.x = -gSwing * 0.65;
            npc.rig.rightArm.rotation.x = gSwing * 0.65;
            npc.y = this.getHeroSurfaceHeight(npc.x, npc.z);
            npc.rig.group.position.set(npc.x, npc.y, npc.z);
            npc.rig.group.rotation.y = npc.rotY;
          } else {
            if (!npc.atPost) {
              npc.x = npc.homeX;
              npc.z = npc.homeZ;
              npc.rotY = npc.homeRotY ?? 0;
              npc.rig.leftLeg.rotation.x = 0;
              npc.rig.rightLeg.rotation.x = 0;
              npc.rig.leftArm.rotation.x = 0;
              npc.rig.rightArm.rotation.x = 0;
              npc.y = this.getHeroSurfaceHeight(npc.x, npc.z);
              npc.rig.group.position.set(npc.x, npc.y, npc.z);
              npc.rig.group.rotation.y = npc.rotY;
              npc.atPost = true;
            }
            npc.rig.head.rotation.y = Math.sin(this.simTime * 0.7 + i * 2.1) * 0.16;
          }
          continue;
        }
        const distToHero = Math.hypot(npc.x - this.heroX, npc.z - this.heroZ);
        if (distToHero > 24 || this.wantedStars <= 0) {
          npc.visible = false;
          npc.rig.group.visible = false;
          continue;
        }
      }

      if (
        this.riotMode &&
        !npc.isPolice &&
        !npc.bankId &&
        !this.drivingVehicle &&
        !this.isGameOver &&
        npc.angryTimer <= 0 &&
        Math.hypot(npc.x - this.heroX, npc.z - this.heroZ) < 16
      ) {
        npc.angryTimer = 9.0;
        npc.neuCooldown = 0;
      }

      if (npc.angryTimer > 0 && !this.drivingVehicle && !this.isGameOver) {
        npc.angryTimer = Math.max(0, npc.angryTimer - dt);
        if (npc.attackCooldown > 0) npc.attackCooldown -= dt;
        if (npc.swingTimer > 0) npc.swingTimer -= dt;

        const dx = this.heroX - npc.x;
        const dz = this.heroZ - npc.z;
        const dist = Math.hypot(dx, dz);

        if (npc.angryTimer > 0 && dist < 10.5) {
          npc.rotY = Math.atan2(dx, dz);
          if (dist > 0.98) {
            const chaseSpd = 2.6;
            const p = this.clampPersonToDistrict(
              npc.x + (dx / dist) * chaseSpd * dt,
              npc.z + (dz / dist) * chaseSpd * dt
            );
            npc.x = p.x;
            npc.z = p.z;
            npc.stridePhase += chaseSpd * dt * 5.2;
          } else if (npc.attackCooldown <= 0) {
            npc.attackCooldown = 1.25;
            npc.swingTimer = 0.25;
            this.damageHero(12, npc.x, npc.z);
          }

          npc.y = getSurfaceHeight(npc.x, npc.z);
          npc.rig.group.position.set(npc.x, npc.y, npc.z);
          npc.rig.group.rotation.y = npc.rotY;

          const swing = dist > 0.98 ? Math.sin(npc.stridePhase) * 0.52 : 0;
          npc.rig.leftLeg.rotation.x = swing;
          npc.rig.rightLeg.rotation.x = -swing;
          if (npc.swingTimer > 0) {
            const p = Math.sin((npc.swingTimer / 0.25) * Math.PI);
            npc.rig.rightArm.rotation.x = -1.45 * p;
            npc.rig.leftArm.rotation.x = -0.35 * p;
          } else {
            npc.rig.leftArm.rotation.x = -swing * 0.72;
            npc.rig.rightArm.rotation.x = swing * 0.72;
          }
          continue;
        } else {
          // Fight window finished or Hero moved away -> drop aggro cleanly, cool down, and walk away!
          npc.angryTimer = 0;
          npc.neuCooldown = 14.0;
          npc.calmWalkTimer = 4.5;
          npc.bumpCount = 0;
          if (npc.patrolAxis === 'x') {
            const awayX = Math.sign(npc.x - this.heroX) || 1;
            npc.baseSpeed = Math.abs(npc.baseSpeed || 0.95) * awayX;
          } else {
            const awayZ = Math.sign(npc.z - this.heroZ) || 1;
            npc.baseSpeed = Math.abs(npc.baseSpeed || 0.95) * awayZ;
          }
          if (dist < 11.5) {
            this.pushEvent('🚶 "Thik chha, ma gaye!" — Walked away');
          }
        }
      } else if (npc.angryTimer > 0) {
        // Hero entered vehicle or died -> immediately stop aggro & walk away calmly
        npc.angryTimer = 0;
        npc.neuCooldown = 12.0;
        npc.bumpCount = 0;
      }

      if (npc.isEjectedTemp) {
        npc.x += npc.baseSpeed * dt;
        if (Math.hypot(npc.x - this.heroX, npc.z - this.heroZ) > 65) {
          npc.visible = false;
          npc.rig.group.visible = false;
          continue;
        }
        npc.rotY = npc.baseSpeed >= 0 ? Math.PI / 2 : -Math.PI / 2;
      } else if (npc.patrolAxis === 'x') {
        npc.x += npc.baseSpeed * dt;
        if (npc.baseSpeed > 0 && npc.x > npc.patrolMax) npc.x = npc.patrolMin;
        if (npc.baseSpeed < 0 && npc.x < npc.patrolMin) npc.x = npc.patrolMax;
        npc.z = THREE.MathUtils.damp(npc.z, npc.patrolCoord, 1.5, dt);
        npc.rotY = npc.baseSpeed >= 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        npc.z += npc.baseSpeed * dt;
        if (npc.baseSpeed > 0 && npc.z > npc.patrolMax) npc.z = npc.patrolMin;
        if (npc.baseSpeed < 0 && npc.z < npc.patrolMin) npc.z = npc.patrolMax;
        npc.x = THREE.MathUtils.damp(npc.x, npc.patrolCoord, 1.5, dt);
        npc.rotY = npc.baseSpeed >= 0 ? 0 : Math.PI;
      }

      npc.stridePhase += Math.abs(npc.baseSpeed) * dt * 6.2;
      const swing = Math.sin(npc.stridePhase) * 0.52;
      npc.y = getSurfaceHeight(npc.x, npc.z);
      npc.rig.group.position.set(
        npc.x,
        npc.y + Math.abs(Math.sin(npc.stridePhase)) * 0.014,
        npc.z
      );
      npc.rig.group.rotation.y = npc.rotY;
      npc.rig.leftLeg.rotation.x = swing;
      npc.rig.rightLeg.rotation.x = -swing;
      npc.rig.leftArm.rotation.x = -swing * 0.72;
      npc.rig.rightArm.rotation.x = swing * 0.72;
      npc.rig.head.rotation.y = Math.sin(performance.now() * 0.0011 + i * 1.4) * 0.12;
    }

    for (let i = 0; i < this.npcs.length; i++) {
      const a = this.npcs[i];
      if (!a.visible || a.koTimer > 0 || a.fallTimer > 0 || a.isDead) continue;

      if (!this.drivingVehicle && !this.isGameOver) {
        const dx = a.x - this.heroX;
        const dz = a.z - this.heroZ;
        const dist = Math.hypot(dx, dz);
        if (!a.isPolice && dist >= 1.1 && dist < 3.2 && a.angryTimer <= 0 && a.neuCooldown <= 0) {
          this.speakAmbientGreeting(a);
        }
        if (dist < MIN_PERSON_SEP) {
          const nx = dist > 0.001 ? dx / dist : 0;
          const nz = dist > 0.001 ? dz / dist : -1;
          const push = MIN_PERSON_SEP - dist;
          const p = this.clampPersonToDistrict(a.x + nx * push, a.z + nz * push);
          a.x = p.x;
          a.z = p.z;

          if (!a.isPolice && a.bumpCooldown <= 0 && a.angryTimer <= 0 && a.neuCooldown <= 0) {
            a.bumpCooldown = 1.1;
            a.bumpCount += 1;
            a.vx = nx * 2.3;
            a.vz = nz * 2.3;
            a.stunTimer = 0.45;
            a.angryTimer = 6.2;
            a.rotY = Math.atan2(-nx, -nz);
            nepaliAudio.playPunchHit(false);
            this.speakConfrontationLine(a);
            this.pushEvent('😤 "Bato chhod na!" — Neu Khojyo!');
          }
        }
      }

      for (const v of this.vehicles) {
        if (v.densityCulled || v.altitude > 1.8 || Math.abs(v.speed) > 0.35) continue;
        const dx = a.x - v.x;
        const dz = a.z - v.z;
        if (Math.abs(dx) > 7.5 || Math.abs(dz) > 7.5) continue;
        const cosR = Math.cos(v.rotY);
        const sinR = Math.sin(v.rotY);
        const localX = dx * cosR - dz * sinR;
        const localZ = dx * sinR + dz * cosR;
        const padL = v.halfLen + PERSON_RADIUS;
        const padW = v.halfWid + PERSON_RADIUS;
        if (Math.abs(localX) < padL && Math.abs(localZ) < padW) {
          const pushX = padL - Math.abs(localX);
          const pushZ = padW - Math.abs(localZ);
          let adjLX = localX;
          let adjLZ = localZ;
          if (pushX < pushZ) {
            adjLX = localX >= 0 ? padL : -padL;
          } else {
            adjLZ = localZ >= 0 ? padW : -padW;
          }
          const p = this.clampPersonToDistrict(
            v.x + adjLX * cosR + adjLZ * sinR,
            v.z - adjLX * sinR + adjLZ * cosR
          );
          a.x = p.x;
          a.z = p.z;
        }
      }

      if (Math.abs(a.x - this.heroX) <= 45 && Math.abs(a.z - this.heroZ) <= 45) {
        for (let j = i + 1; j < this.npcs.length; j++) {
          const b = this.npcs[j];
          if (!b.visible || b.koTimer > 0 || b.fallTimer > 0 || b.isDead) continue;
          const dx = b.x - a.x;
          if (dx >= MIN_PERSON_SEP || dx <= -MIN_PERSON_SEP) continue;
          const dz = b.z - a.z;
          if (dz >= MIN_PERSON_SEP || dz <= -MIN_PERSON_SEP) continue;
          const dist = Math.hypot(dx, dz);
          if (dist < MIN_PERSON_SEP) {
            const nx = dist > 0.001 ? dx / dist : 0.2;
            const nz = dist > 0.001 ? dz / dist : 0.98;
            const overlap = (MIN_PERSON_SEP - dist) * 0.5;
            const sidestepZ = Math.abs(nz) < 0.25 ? (i % 2 === 0 ? 0.16 : -0.16) : 0;
            const pa = this.clampPersonToDistrict(a.x - nx * overlap, a.z - nz * overlap - sidestepZ);
            const pb = this.clampPersonToDistrict(b.x + nx * overlap, b.z + nz * overlap + sidestepZ);
            a.x = pa.x;
            a.z = pa.z;
            b.x = pb.x;
            b.z = pb.z;
          }
        }
      }

      a.y = getSurfaceHeight(a.x, a.z);
      a.rig.group.position.x = a.x;
      a.rig.group.position.z = a.z;
      a.rig.group.position.y = a.y;
    }
  }

  private traceBulletObstacle(
    sx: number,
    sz: number,
    tx: number,
    tz: number
  ): { blocked: boolean; hitX: number; hitZ: number } {
    const dx = tx - sx;
    const dz = tz - sz;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.35) return { blocked: false, hitX: tx, hitZ: tz };

    const steps = Math.min(20, Math.max(5, Math.ceil(dist / 1.05)));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = sx + dx * t;
      const pz = sz + dz * t;

      if (this.pushOutOfBuildingObstacles(px, pz, 0.04, 0.04).hit) {
        return { blocked: true, hitX: px, hitZ: pz };
      }

      if (
        px > HERO_HOME_BOUNDS.minX - 0.12 &&
        px < HERO_HOME_BOUNDS.maxX + 0.12 &&
        pz > HERO_HOME_BOUNDS.minZ - 0.12 &&
        pz < HERO_HOME_BOUNDS.maxZ + 0.12
      ) {
        for (let c = 0; c < HERO_HOME_COLLIDERS.length; c++) {
          const r = HERO_HOME_COLLIDERS[c];
          if (px > r.minX && px < r.maxX && pz > r.minZ && pz < r.maxZ) {
            return { blocked: true, hitX: px, hitZ: pz };
          }
        }
      }

      for (let b = 0; b < this.bankInstances.length; b++) {
        if (resolveBankPersonCollision(this.bankInstances[b].spec, px, pz, 0.02).hit) {
          return { blocked: true, hitX: px, hitZ: pz };
        }
      }

      for (let w = 0; w < this.weaponShopInstances.length; w++) {
        if (resolveWeaponShopPersonCollision(this.weaponShopInstances[w].spec, px, pz, 0.02).hit) {
          return { blocked: true, hitX: px, hitZ: pz };
        }
      }

      for (let vIdx = 0; vIdx < this.vehicles.length; vIdx++) {
        const v = this.vehicles[vIdx];
        if (
          v === this.drivingVehicle ||
          v.densityCulled ||
          v.altitude > 1.2 ||
          v.kind === 'scooter' ||
          v.kind === 'motorbike'
        ) {
          continue;
        }
        const vdx = px - v.x;
        const vdz = pz - v.z;
        if (Math.hypot(vdx, vdz) > v.halfLen + 0.4) continue;
        const cos = Math.cos(v.rotY);
        const sin = Math.sin(v.rotY);
        const localFwd = vdx * cos - vdz * sin - v.centerOffset;
        const localSide = vdx * sin + vdz * cos;
        if (Math.abs(localFwd) < v.halfLen * 0.92 && Math.abs(localSide) < v.halfWid * 0.95) {
          return { blocked: true, hitX: px, hitZ: pz };
        }
      }
    }

    return { blocked: false, hitX: tx, hitZ: tz };
  }

  private damageHero(amount: number, attackerX?: number, attackerZ?: number) {
    if (this.isGameOver || this.respawnLockTimer > 0) return;

    let remainingDmg = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, remainingDmg);
      this.armor = Math.max(0, Math.round(this.armor - absorbed));
      remainingDmg = Math.max(0, remainingDmg - absorbed);
    }

    this.hp = Math.max(0, this.hp - remainingDmg);
    this.heroHurtFlash = remainingDmg > 0 ? 0.3 : 0.12;
    this.heroHurtAt = performance.now();

    let dirX = -Math.sin(this.heroRotY);
    let dirZ = -Math.cos(this.heroRotY);
    if (attackerX !== undefined && attackerZ !== undefined) {
      const dx = this.heroX - attackerX;
      const dz = this.heroZ - attackerZ;
      const dist = Math.max(0.1, Math.hypot(dx, dz));
      dirX = dx / dist;
      dirZ = dz / dist;
      if (remainingDmg > 0) {
        this.heroVx = dirX * 2.8;
        this.heroVz = dirZ * 2.8;
      }
    }

    nepaliAudio.playPunchHit(this.hp <= 0);
    this.spawnImpactBurst(this.heroX, this.heroY + 1.2, this.heroZ);
    if (remainingDmg > 0) {
      this.spawnBloodSpray(
        this.heroX,
        this.heroY + 1.15,
        this.heroZ,
        dirX,
        dirZ,
        this.hp <= 0 ? 18 : 9,
        this.hp <= 0 ? 1.35 : 0.9
      );
      if (this.hp <= 36) {
        this.spawnBloodPool(this.heroX, this.heroZ, this.hp <= 0 ? 1.45 : 0.72);
      }
    } else {
      this.spawnPlume(
        'spark',
        this.heroX,
        this.heroY + 1.15,
        this.heroZ,
        dirX * 2.2,
        1.4,
        dirZ * 2.2,
        0.22,
        0.05,
        0.32,
        0x38bdf8,
        0.95
      );
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.isGameOver = true;
      this.inputX = 0;
      this.inputY = 0;
      this.heroVx = 0;
      this.heroVz = 0;
      if (this.drivingVehicle) {
        this.drivingVehicle.state =
          this.drivingVehicle.damageStage === 'wrecked' ? 'wrecked' : 'parked';
        this.drivingVehicle.speed = 0;
        this.drivingVehicle = null;
      }
      this.heroRig.group.scale.setScalar(1);
      this.pushEvent('💀 WASTED — GAME OVER!');
      this.emitHud(true);
    } else {
      this.emitHud(true);
    }
  }

  private spawnCheatVehicleNearby(kind: 'car' | 'police_car' | 'helicopter'): boolean {
    const baseX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
    const baseZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
    const baseYaw = this.drivingVehicle ? this.drivingVehicle.rotY : this.heroRotY;

    let spawnX = NaN;
    let spawnZ = NaN;
    const radii = kind === 'helicopter' ? [6.2, 8.2, 10.5] : [4.6, 6.2, 8.0];
    for (let rIdx = 0; rIdx < radii.length && !Number.isFinite(spawnX); rIdx++) {
      const rad = radii[rIdx];
      for (let aIdx = 0; aIdx < 12; aIdx++) {
        const ang = baseYaw + (aIdx * Math.PI * 2) / 12;
        const cx = THREE.MathUtils.clamp(
          baseX + Math.sin(ang) * rad,
          STREET_WORLD_BOUNDS.minX + 4,
          STREET_WORLD_BOUNDS.maxX - 4
        );
        const cz = THREE.MathUtils.clamp(
          baseZ + Math.cos(ang) * rad,
          STREET_WORLD_BOUNDS.minZ + 4,
          STREET_WORLD_BOUNDS.maxZ - 4
        );
        if (isWaterHazard(cx, cz)) continue;
        if (getSurfaceHeight(cx, cz) > 8.0) continue;
        if (this.pushOutOfBuildingObstacles(cx, cz, 2.2, 2.2).hit) continue;
        if (isPointInsideHeroHome(cx, cz, 1.4)) continue;
        let blocked = false;
        for (const bank of this.bankInstances) {
          if (isPointInsideBank(bank.spec, cx, cz, -1.2)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        for (const shop of this.weaponShopInstances) {
          if (isPointInsideWeaponShop(shop.spec, cx, cz, -1.2)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        spawnX = cx;
        spawnZ = cz;
        break;
      }
    }

    if (!Number.isFinite(spawnX)) {
      spawnX = THREE.MathUtils.clamp(
        baseX + Math.sin(baseYaw) * 5.2,
        STREET_WORLD_BOUNDS.minX + 4,
        STREET_WORLD_BOUNDS.maxX - 4
      );
      spawnZ = THREE.MathUtils.clamp(
        baseZ + Math.cos(baseYaw) * 5.2,
        STREET_WORLD_BOUNDS.minZ + 4,
        STREET_WORLD_BOUNDS.maxZ - 4
      );
    }

    const rotY = clampAngle(baseYaw + Math.PI * 0.5);
    this.spawnStaticVehicle(
      `cheat_${kind}_${++this.cheatSpawnSeq}`,
      kind,
      spawnX,
      spawnZ,
      rotY
    );
    const v = this.vehicles[this.vehicles.length - 1];
    if (v) {
      v.densityCulled = false;
      v.group.visible = true;
      const sy = getSurfaceHeight(spawnX, spawnZ) + 0.8;
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI * 2) / 8;
        this.spawnPlume(
          'spark',
          spawnX + Math.cos(ang) * 0.8,
          sy,
          spawnZ + Math.sin(ang) * 0.8,
          Math.cos(ang) * 2.2,
          1.8,
          Math.sin(ang) * 2.2,
          0.3,
          0.08,
          0.42,
          0x22d3ee,
          0.95
        );
      }
    }
    return true;
  }

  public applyCheatCode(rawCode: string): CheatCodeResult {
    const code = rawCode.trim().toUpperCase();
    if (!code || this.isGameOver) {
      return { applied: false, code, message: 'Cheat unavailable while Wasted.' };
    }

    switch (code) {
      case 'ASPIRINE': {
        this.hp = this.maxHp;
        if (this.drivingVehicle) {
          for (const snap of this.drivingVehicle.bodyMats) {
            snap.mat.color.setHex(snap.colorHex);
            snap.mat.emissive.setHex(snap.emissiveHex);
            snap.mat.emissiveIntensity = snap.emissiveIntensity;
            snap.mat.roughness = snap.roughness;
            snap.mat.metalness = snap.metalness;
          }
          this.drivingVehicle.hp = this.drivingVehicle.maxHp;
          this.drivingVehicle.damageStage = 'healthy';
          this.drivingVehicle.burnTimer = 0;
        }
        nepaliAudio.playCoinEarned(150);
        this.pushEvent('❤️ CHEAT: ASPIRINE — Full Health & Vehicle Repaired!');
        this.emitHud(true);
        return { applied: true, code, message: '❤️ ASPIRINE: 100 HP & Vehicle Repaired!' };
      }

      case 'PRECIOUSPROTECTION': {
        this.armor = this.maxArmor;
        nepaliAudio.playWeaponPickup();
        this.pushEvent('🛡️ CHEAT: PRECIOUSPROTECTION — Full Body Armor!');
        this.emitHud(true);
        return { applied: true, code, message: '🛡️ PRECIOUSPROTECTION: 100 Body Armor!' };
      }

      case 'THUGSTOOLS': {
        this.unlockedWeapons.add('tools');
        this.unlockedWeapons.add('khukuri');
        this.unlockedWeapons.add('gun');
        this.gunAmmo += 40;
        this.equippedWeapon = 'khukuri';
        this.syncHeroWeaponVisibility();
        nepaliAudio.playWeaponPickup();
        this.pushEvent('🔧 CHEAT: THUGSTOOLS — Street Weapons + 40 Ammo!');
        this.emitHud(true);
        return { applied: true, code, message: '🔧 THUGSTOOLS: Weapons + 40 Pistol Ammo!' };
      }

      case 'PROFESSIONALTOOLS': {
        this.unlockedWeapons.add('tools');
        this.unlockedWeapons.add('khukuri');
        this.unlockedWeapons.add('gun');
        this.gunAmmo += 90;
        this.equippedWeapon = 'gun';
        this.syncHeroWeaponVisibility();
        nepaliAudio.playWeaponPickup();
        this.pushEvent('🗡️ CHEAT: PROFESSIONALTOOLS — Pro Arsenal + 90 Ammo!');
        this.emitHud(true);
        return { applied: true, code, message: '🗡️ PROFESSIONALTOOLS: Pro Arsenal + 90 Ammo!' };
      }

      case 'NUTTERTOOLS': {
        this.unlockedWeapons.add('tools');
        this.unlockedWeapons.add('khukuri');
        this.unlockedWeapons.add('gun');
        this.gunAmmo += 180;
        this.equippedWeapon = 'gun';
        this.syncHeroWeaponVisibility();
        nepaliAudio.playWeaponPickup();
        this.pushEvent('🔫 CHEAT: NUTTERTOOLS — Heavy Arsenal + 180 Ammo!');
        this.emitHud(true);
        return { applied: true, code, message: '🔫 NUTTERTOOLS: Heavy Arsenal + 180 Ammo!' };
      }

      case 'HESOYAM': {
        this.hp = this.maxHp;
        this.armor = this.maxArmor;
        if (this.drivingVehicle) {
          this.drivingVehicle.hp = this.drivingVehicle.maxHp;
          this.drivingVehicle.damageStage = 'healthy';
          this.drivingVehicle.burnTimer = 0;
        }
        this.callbacks.onCashEarned(25000, 'Cheat: HESOYAM');
        nepaliAudio.playCoinEarned(25000);
        this.pushEvent('💰 CHEAT: HESOYAM — +रु 25,000, Full HP & Armor!');
        this.emitHud(true);
        return { applied: true, code, message: '💰 HESOYAM: +रु 25,000, 100 HP & 100 Armor!' };
      }

      case 'LEAVEMEALONE': {
        this.wantedStars = 0;
        this.policeKillAlerted = false;
        this.wantedDecayTimer = 0;
        for (const npc of this.npcs) {
          if (npc.isPolice && !npc.bankId) {
            npc.angryTimer = 0;
          }
        }
        nepaliAudio.playCoinEarned(80);
        this.pushEvent('⭐ CHEAT: LEAVEMEALONE — Wanted Level Cleared (0★)!');
        this.emitHud(true);
        return { applied: true, code, message: '⭐ LEAVEMEALONE: Police Called Off (0★)!' };
      }

      case 'YOUWONTTAKEMEALIVE': {
        this.policeKillAlerted = true;
        this.wantedStars = Math.min(5, this.wantedStars + 2);
        this.wantedDecayTimer = 30.0;
        this.dispatchPoliceChase(this.heroX, this.heroZ);
        this.ensurePoliceEscalation();
        this.pushEvent(`🚨 CHEAT: Wanted Level ${this.wantedStars}★!`);
        this.emitHud(true);
        return {
          applied: true,
          code,
          message: `🚨 YOUWONTTAKEMEALIVE: Wanted Level ${this.wantedStars}★!`,
        };
      }

      case 'PANZER': {
        this.spawnCheatVehicleNearby('police_car');
        nepaliAudio.playPoliceSiren();
        this.pushEvent('🚓 CHEAT: PANZER — Police Cruiser Spawned!');
        this.emitHud(true);
        return { applied: true, code, message: '🚓 PANZER: Armored Police Cruiser Delivered!' };
      }

      case 'TRAVELINSTYLE': {
        this.spawnCheatVehicleNearby('car');
        nepaliAudio.playCoinEarned(150);
        this.pushEvent('🏎️ CHEAT: TRAVELINSTYLE — Street Car Spawned!');
        this.emitHud(true);
        return { applied: true, code, message: '🏎️ TRAVELINSTYLE: Fast Street Car Delivered!' };
      }

      case 'CHOPPER': {
        this.spawnCheatVehicleNearby('helicopter');
        nepaliAudio.playCoinEarned(200);
        this.pushEvent('🚁 CHEAT: CHOPPER — Helicopter Ready Nearby!');
        this.emitHud(true);
        return { applied: true, code, message: '🚁 CHOPPER: Helicopter Spawned Nearby!' };
      }

      case 'BIGBANG': {
        let count = 0;
        for (let i = 0; i < this.vehicles.length; i++) {
          const v = this.vehicles[i];
          if (
            v === this.drivingVehicle ||
            v.densityCulled ||
            v.damageStage === 'wrecked' ||
            v.state === 'wrecked'
          ) {
            continue;
          }
          if (Math.hypot(v.x - this.heroX, v.z - this.heroZ) <= 42) {
            this.triggerVehicleExplosion(v);
            count += 1;
          }
        }
        this.pushEvent(
          count > 0
            ? `💥 CHEAT: BIGBANG — ${count} Vehicles Exploded!`
            : '💥 CHEAT: BIGBANG — No nearby vehicles in range!'
        );
        this.emitHud(true);
        return {
          applied: true,
          code,
          message:
            count > 0
              ? `💥 BIGBANG: ${count} Nearby Vehicles Detonated!`
              : '💥 BIGBANG Activated (no nearby vehicles)!',
        };
      }

      case 'FIGHTFIGHTFIGHT': {
        this.riotMode = !this.riotMode;
        if (!this.riotMode) {
          for (const npc of this.npcs) {
            if (!npc.isPolice) {
              npc.angryTimer = 0;
            }
          }
        }
        nepaliAudio.playPunchHit(this.riotMode);
        this.pushEvent(
          this.riotMode
            ? '🥊 CHEAT: FIGHTFIGHTFIGHT — Street Riot Mode ON!'
            : '🕊️ CHEAT: Street Riot Mode OFF'
        );
        this.emitHud(true);
        return {
          applied: true,
          code,
          message: this.riotMode
            ? '🥊 FIGHTFIGHTFIGHT: Street Riot Mode ON!'
            : '🕊️ Street Riot Mode OFF',
        };
      }

      case 'ALOVELYDAY': {
        nepaliAudio.playCoinEarned(60);
        this.pushEvent('☀️ CHEAT: ALOVELYDAY — Clear Sunny Sky!');
        return {
          applied: true,
          code,
          message: '☀️ ALOVELYDAY: Sunny Himalayan Sky!',
          weatherChange: 'sunny',
        };
      }

      case 'CATSANDDOGS': {
        nepaliAudio.playCoinEarned(60);
        this.pushEvent('🌧️ CHEAT: CATSANDDOGS — Heavy Monsoon Rain!');
        return {
          applied: true,
          code,
          message: '🌧️ CATSANDDOGS: Heavy Monsoon Rain!',
          weatherChange: 'rainy',
        };
      }

      case 'APLEASANTDAY': {
        nepaliAudio.playCoinEarned(60);
        this.pushEvent('☁️ CHEAT: APLEASANTDAY — Cloudy Breeze!');
        return {
          applied: true,
          code,
          message: '☁️ APLEASANTDAY: Cloudy Kathmandu Breeze!',
          weatherChange: 'cloudy',
        };
      }

      default:
        return { applied: false, code, message: `Unknown cheat: ${code}` };
    }
  }

  public getSnapshot(): StreetHudSnapshot {
    const vehiclesRadar = this.vehicles
      .filter((v) => !v.densityCulled)
      .map((v) => ({
        x: Math.round(v.x * 10) / 10,
        z: Math.round(v.z * 10) / 10,
        kind: v.kind,
        isPlayer: v.state === 'player',
      }));
    const npcsRadar = this.npcs
      .filter((n) => n.visible && !n.densityCulled && n.koTimer <= 0 && !n.isDead)
      .map((n) => ({
        x: Math.round(n.x * 10) / 10,
        z: Math.round(n.z * 10) / 10,
        angry: n.angryTimer > 0,
        isPolice: Boolean(n.isPolice),
      }));

    const insideRoom = this.drivingVehicle ? null : getHomeRoomAt(this.heroX, this.heroZ);
    const homeInteractKind =
      this.drivingVehicle || this.isGameOver
        ? null
        : getHomeInteractiveZone(this.heroX, this.heroZ);
    const bankInteract =
      this.drivingVehicle || this.isGameOver || homeInteractKind
        ? null
        : getNearestBankLootZone(this.bankInstances, this.heroX, this.heroZ);
    const weaponShopInteract =
      this.drivingVehicle || this.isGameOver || homeInteractKind || bankInteract
        ? null
        : getNearestWeaponShopInteract(this.weaponShopInstances, this.heroX, this.heroZ);

    const remotePlayersRadar = Array.from(this.remotePlayers.values()).map((rp) => ({
      id: rp.id,
      name: rp.name,
      color: rp.avatarColor,
      x: Math.round(rp.x * 10) / 10,
      z: Math.round(rp.z * 10) / 10,
    }));

    return {
      hp: this.hp,
      maxHp: this.maxHp,
      armor: this.armor,
      maxArmor: this.maxArmor,
      wantedStars: this.wantedStars,
      isDriving: Boolean(this.drivingVehicle),
      drivingVehicle: this.drivingVehicle?.kind ?? null,
      drivingVehicleHp: this.drivingVehicle ? Math.round(this.drivingVehicle.hp) : 100,
      drivingVehicleMaxHp: this.drivingVehicle ? this.drivingVehicle.maxHp : 100,
      drivingVehicleStage: this.drivingVehicle?.damageStage ?? null,
      nearbyVehicle: this.nearbyVehicle?.kind ?? null,
      insideRoom,
      homeInteractKind,
      bankInteract,
      weaponShopInteract,
      comboHits: this.comboHits,
      speedKmh: this.drivingVehicle ? Math.round(Math.abs(this.drivingVehicle.speed) * 6.4) : 0,
      altitudeM:
        this.drivingVehicle &&
        (this.drivingVehicle.kind === 'plane' || this.drivingVehicle.kind === 'helicopter')
          ? Math.round(this.drivingVehicle.altitude)
          : 0,
      eventText: this.eventText,
      eventId: this.eventSeq,
      streetName: getStreetNameAt(this.heroX, this.heroZ),
      isGameOver: this.isGameOver,
      heroHurtAt: this.heroHurtAt,
      equippedWeapon: this.equippedWeapon,
      unlockedWeapons: Array.from(this.unlockedWeapons),
      gunAmmo: this.gunAmmo,
      bulletCamActive: Boolean(this.bulletCam),
      headshotTargetReady: this.headshotTargetReady,
      riotMode: this.riotMode,
      radar: {
        heroX: Math.round(this.heroX * 10) / 10,
        heroZ: Math.round(this.heroZ * 10) / 10,
        heroRotY: Math.round(this.heroRotY * 20) / 20,
        vehicles: vehiclesRadar,
        npcs: npcsRadar,
        remotePlayers: remotePlayersRadar,
        policeChopper:
          this.policeChopper && this.policeChopper.active
            ? {
                x: Math.round(this.policeChopper.x * 10) / 10,
                z: Math.round(this.policeChopper.z * 10) / 10,
              }
            : null,
      },
    };
  }

  public getLocalBroadcastState(cash: number): LocalPlayerBroadcastState {
    const dv = this.drivingVehicle;
    const weapon: MultiplayerWeaponId =
      this.equippedWeapon === 'tools' ||
      this.equippedWeapon === 'khukuri' ||
      this.equippedWeapon === 'gun'
        ? this.equippedWeapon
        : 'fists';
    return {
      x: dv ? dv.x : this.heroX,
      y: dv ? dv.group.position.y : this.heroY,
      z: dv ? dv.z : this.heroZ,
      rotY: dv ? dv.rotY : this.heroRotY,
      speed: dv ? dv.speed : Math.hypot(this.heroVx, this.heroVz),
      isDriving: Boolean(dv),
      vehicleKind: (dv?.kind as MultiplayerVehicleKind) ?? null,
      weapon,
      hp: this.hp,
      armor: this.armor,
      wantedStars: this.wantedStars,
      cash,
      isDead: this.isGameOver,
      punching: this.punchTimer > 0,
    };
  }

  public applyRemoteDamage(damage: number, attackerName: string, headshot: boolean) {
    if (this.isGameOver) return;
    this.damageHero(damage);
    this.pushEvent(
      headshot
        ? `🎯 ${attackerName} ले HEADSHOT हान्नुभयो! (-${damage})`
        : `💥 ${attackerName} को प्रहार! (-${damage})`
    );
  }

  private drawRemotePlayerLabel(
    rp: {
      name: string;
      avatarColor: string;
      hp: number;
      wantedStars: number;
      isDead: boolean;
      labelCanvas: HTMLCanvasElement;
      labelCtx: CanvasRenderingContext2D | null;
      labelTex: THREE.CanvasTexture;
      lastLabelKey: string;
    }
  ) {
    const key = `${rp.name}|${rp.avatarColor}|${Math.round(rp.hp)}|${rp.wantedStars}|${rp.isDead}`;
    if (key === rp.lastLabelKey || !rp.labelCtx) return;
    rp.lastLabelKey = key;

    const ctx = rp.labelCtx;
    const w = rp.labelCanvas.width;
    const h = rp.labelCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(9, 13, 22, 0.82)';
    ctx.strokeStyle = rp.avatarColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(6, 4, w - 12, h - 8, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = rp.avatarColor;
    ctx.beginPath();
    ctx.arc(24, 24, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textBaseline = 'middle';
    const stars = rp.wantedStars > 0 ? ` ${'★'.repeat(Math.min(5, rp.wantedStars))}` : '';
    const labelText = (rp.isDead ? `💀 ${rp.name}` : `${rp.name}${stars}`).slice(0, 20);
    ctx.fillText(labelText, 38, 25);

    const barX = 18;
    const barY = 44;
    const barW = w - 36;
    const barH = 10;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    ctx.fillRect(barX, barY, barW, barH);
    const ratio = Math.max(0, Math.min(1, rp.hp / 100));
    ctx.fillStyle = rp.isDead ? '#ef4444' : ratio > 0.4 ? '#10b981' : '#f59e0b';
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    rp.labelTex.needsUpdate = true;
  }

  private disposeThreeObject(obj: THREE.Object3D) {
    obj.traverse((ch) => {
      if (ch instanceof THREE.Mesh || ch instanceof THREE.Sprite) {
        if (ch.geometry && !ch.geometry.userData?.shared) {
          ch.geometry.dispose();
        }
        if (Array.isArray(ch.material)) {
          ch.material.forEach((m) => {
            if (!m?.userData?.shared) m.dispose();
          });
        } else if (ch.material && !ch.material.userData?.shared) {
          ch.material.dispose();
        }
      }
    });
  }

  public setRemotePlayers(snapshots: RemotePlayerSnapshot[]) {
    const keepIds = new Set<string>();
    for (const s of snapshots) {
      keepIds.add(s.id);
      let rp = this.remotePlayers.get(s.id);
      if (!rp) {
        const group = new THREE.Group();
        const rig = createHeroCharacterMesh(this.maxAniso);
        group.add(rig.group);

        const haloGeo = new THREE.RingGeometry(0.42, 0.56, 20);
        haloGeo.rotateX(-Math.PI / 2);
        const haloMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(s.avatarColor || '#38bdf8'),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.y = 0.04;
        halo.userData.noShadow = true;
        group.add(halo);

        const labelCanvas = document.createElement('canvas');
        labelCanvas.width = 256;
        labelCanvas.height = 68;
        const labelCtx = labelCanvas.getContext('2d');
        const labelTex = new THREE.CanvasTexture(labelCanvas);
        labelTex.colorSpace = THREE.SRGBColorSpace;
        const labelMat = new THREE.SpriteMaterial({
          map: labelTex,
          transparent: true,
          depthTest: false,
        });
        const labelSprite = new THREE.Sprite(labelMat);
        labelSprite.position.set(0, 2.28, 0);
        labelSprite.scale.set(2.3, 0.62, 1);
        labelSprite.renderOrder = 20;
        group.add(labelSprite);

        group.position.set(s.x, s.y, s.z);
        this.scene.add(group);

        rp = {
          id: s.id,
          name: s.name,
          avatarColor: s.avatarColor || '#38bdf8',
          group,
          rig,
          haloMat,
          labelSprite,
          labelCanvas,
          labelCtx,
          labelTex,
          lastLabelKey: '',
          vehicleGroup: null,
          vehicleKind: null,
          x: s.x,
          y: s.y,
          z: s.z,
          rotY: s.rotY,
          targetX: s.x,
          targetY: s.y,
          targetZ: s.z,
          targetRotY: s.rotY,
          speed: s.speed,
          isDriving: s.isDriving,
          weapon: s.weapon,
          hp: s.hp,
          armor: s.armor,
          wantedStars: s.wantedStars,
          isDead: s.isDead,
          punching: s.punching,
          stridePhase: 0,
          punchAnimTimer: 0,
        };
        this.remotePlayers.set(s.id, rp);
      }

      const teleport = Math.hypot(s.x - rp.x, s.z - rp.z) > 18;
      if (teleport) {
        rp.x = s.x;
        rp.y = s.y;
        rp.z = s.z;
        rp.rotY = s.rotY;
      }
      rp.name = s.name;
      rp.avatarColor = s.avatarColor || '#38bdf8';
      rp.targetX = s.x;
      rp.targetY = s.y;
      rp.targetZ = s.z;
      rp.targetRotY = s.rotY;
      rp.speed = s.speed;
      rp.isDriving = s.isDriving;
      rp.weapon = s.weapon;
      rp.hp = s.hp;
      rp.armor = s.armor;
      rp.wantedStars = s.wantedStars;
      rp.isDead = s.isDead;
      if (s.punching && !rp.punching) {
        rp.punchAnimTimer = 0.28;
      }
      rp.punching = s.punching;

      if (s.isDriving && s.vehicleKind) {
        if (rp.vehicleKind !== s.vehicleKind) {
          if (rp.vehicleGroup) {
            rp.group.remove(rp.vehicleGroup);
            this.disposeThreeObject(rp.vehicleGroup);
            rp.vehicleGroup = null;
          }
          const vg = createVehicleMesh(s.vehicleKind, this.maxAniso);
          rp.vehicleGroup = vg;
          rp.vehicleKind = s.vehicleKind;
          rp.group.add(vg);
        }
      } else if (rp.vehicleGroup) {
        rp.vehicleGroup.visible = false;
      }

      this.drawRemotePlayerLabel(rp);
    }

    for (const [id, rp] of this.remotePlayers.entries()) {
      if (!keepIds.has(id)) {
        this.scene.remove(rp.group);
        rp.labelTex.dispose();
        this.disposeThreeObject(rp.group);
        this.remotePlayers.delete(id);
      }
    }
  }

  private updateRemotePlayers(dt: number) {
    if (this.remotePlayers.size === 0) return;
    const smooth = 1 - Math.exp(-12 * dt);
    for (const rp of this.remotePlayers.values()) {
      rp.x += (rp.targetX - rp.x) * smooth;
      rp.y += (rp.targetY - rp.y) * smooth;
      rp.z += (rp.targetZ - rp.z) * smooth;
      const rotDiff = clampAngle(rp.targetRotY - rp.rotY);
      rp.rotY = clampAngle(rp.rotY + rotDiff * smooth);
      rp.group.position.set(rp.x, rp.y, rp.z);

      rp.labelSprite.position.set(0, rp.isDriving ? 2.75 : 2.28, 0);
      rp.haloMat.opacity = rp.isDriving ? 0 : 0.78;

      if (rp.isDriving && rp.vehicleGroup) {
        rp.vehicleGroup.visible = true;
        rp.vehicleGroup.rotation.set(0, rp.rotY, 0);
        rp.rig.group.visible = false;
      } else {
        if (rp.vehicleGroup) rp.vehicleGroup.visible = false;
        rp.rig.group.visible = true;

        rp.rig.weaponMeshes.tools.visible = rp.weapon === 'tools';
        rp.rig.weaponMeshes.khukuri.visible = rp.weapon === 'khukuri';
        rp.rig.weaponMeshes.gun.visible = rp.weapon === 'gun';

        if (rp.isDead) {
          rp.rig.group.position.set(0, 0.14, 0);
          rp.rig.group.rotation.set(-Math.PI / 2, rp.rotY, 0);
        } else {
          rp.rig.group.position.set(0, 0, 0);
          rp.rig.group.rotation.set(0, rp.rotY, 0);
          if (rp.punchAnimTimer > 0) {
            rp.punchAnimTimer = Math.max(0, rp.punchAnimTimer - dt);
            const swing = Math.sin((1 - rp.punchAnimTimer / 0.28) * Math.PI);
            rp.rig.rightArm.rotation.set(-1.55 * swing, 0, -0.08);
            rp.rig.leftArm.rotation.set(-0.35 * swing, 0, 0.1);
          } else if (Math.abs(rp.speed) > 0.25) {
            rp.stridePhase += Math.abs(rp.speed) * dt * 4.2;
            const s = Math.sin(rp.stridePhase);
            rp.rig.leftLeg.rotation.set(s * 0.58, 0, 0);
            rp.rig.rightLeg.rotation.set(-s * 0.58, 0, 0);
            rp.rig.leftArm.rotation.set(-s * 0.45, 0, 0.1);
            rp.rig.rightArm.rotation.set(rp.weapon === 'gun' ? -0.35 : s * 0.45, 0, -0.1);
          } else {
            rp.rig.leftLeg.rotation.set(0, 0, 0);
            rp.rig.rightLeg.rotation.set(0, 0, 0);
            rp.rig.leftArm.rotation.set(0.08, 0, 0.1);
            rp.rig.rightArm.rotation.set(rp.weapon === 'gun' ? -0.24 : 0.08, 0, -0.1);
          }
        }
      }
    }
  }

  private emitHud(force: boolean) {
    if (!force) {
      const now = performance.now();
      if (now - this.lastHudCheckAt < 90) {
        return;
      }
      this.lastHudCheckAt = now;
      const unlockedStr = Array.from(this.unlockedWeapons).join(',');
      const bulletActive = Boolean(this.bulletCam);
      const heroR = Math.round(this.heroRotY * 14) / 14;
      const hx = Math.round(this.heroX * 2);
      const hz = Math.round(this.heroZ * 2);
      const insideRoom = this.drivingVehicle ? '' : (getHomeRoomAt(this.heroX, this.heroZ) ?? '');
      const homeInteractKind =
        this.drivingVehicle || this.isGameOver
          ? ''
          : (getHomeInteractiveZone(this.heroX, this.heroZ) ?? '');
      const bankZone =
        this.drivingVehicle || this.isGameOver || homeInteractKind
          ? null
          : getNearestBankLootZone(this.bankInstances, this.heroX, this.heroZ);
      const bankKey = bankZone
        ? `${bankZone.bankId}_${bankZone.zone}_${bankZone.ready ? 'R' : bankZone.cooldownSec}`
        : '';
      const shopZone =
        this.drivingVehicle || this.isGameOver || homeInteractKind || bankZone
          ? null
          : getNearestWeaponShopInteract(this.weaponShopInstances, this.heroX, this.heroZ);
      const shopKey = shopZone ? shopZone.shopId : '';
      const dv = this.drivingVehicle;
      const speedKmh = dv ? Math.round(Math.abs(dv.speed) * 6.4) : 0;
      const altM =
        dv && (dv.kind === 'plane' || dv.kind === 'helicopter') ? Math.round(dv.altitude) : 0;
      const chopperKey =
        this.policeChopper && this.policeChopper.active
          ? `${Math.round(this.policeChopper.x)}_${Math.round(this.policeChopper.z)}`
          : '';
      const discreteKey = `${this.hp}|${this.armor}|${this.riotMode}|${this.isGameOver}|${this.heroHurtAt}|${this.wantedStars}|${dv?.kind ?? null}|${dv ? Math.round(dv.hp) : 100}|${dv?.damageStage ?? null}|${this.nearbyVehicle?.kind ?? null}|${insideRoom}|${homeInteractKind}|${bankKey}|${shopKey}|${this.comboHits}|${speedKmh}|${altM}|${this.eventSeq}|${this.equippedWeapon}|${unlockedStr}|${this.gunAmmo}|${bulletActive}|${this.headshotTargetReady}|${getStreetNameAt(this.heroX, this.heroZ)}`;
      const fullKey = `${discreteKey}|${hx}|${hz}|${Math.round(heroR * 6)}|${chopperKey}`;
      if (fullKey === this.lastHudKey) return;

      const discreteChanged = discreteKey !== this.lastHudDiscreteKey;
      if (!discreteChanged && now - this.lastRadarHudAt < 250) {
        return;
      }
      this.lastHudDiscreteKey = discreteKey;
      this.lastHudKey = fullKey;
      this.lastRadarHudAt = now;
    }
    const unlockedStr = Array.from(this.unlockedWeapons).join(',');
    const snap = this.getSnapshot();
    if (force) {
      const bankKey = snap.bankInteract
        ? `${snap.bankInteract.bankId}_${snap.bankInteract.zone}_${snap.bankInteract.ready ? 'R' : snap.bankInteract.cooldownSec}`
        : '';
      const shopKey = snap.weaponShopInteract ? snap.weaponShopInteract.shopId : '';
      const discreteKey = `${snap.hp}|${snap.armor}|${snap.riotMode}|${snap.isGameOver}|${snap.heroHurtAt}|${snap.wantedStars}|${snap.drivingVehicle}|${snap.drivingVehicleHp}|${snap.drivingVehicleStage}|${snap.nearbyVehicle}|${snap.insideRoom ?? ''}|${snap.homeInteractKind ?? ''}|${bankKey}|${shopKey}|${snap.comboHits}|${snap.speedKmh}|${snap.altitudeM}|${snap.eventId}|${snap.equippedWeapon}|${unlockedStr}|${snap.gunAmmo}|${snap.bulletCamActive}|${snap.headshotTargetReady}|${snap.streetName}`;
      const posKey = `|${Math.round(snap.radar.heroX * 2)}|${Math.round(snap.radar.heroZ * 2)}|${Math.round(snap.radar.heroRotY * 14 * 6 / 14)}|${snap.radar.policeChopper ? `${Math.round(snap.radar.policeChopper.x)}_${Math.round(snap.radar.policeChopper.z)}` : ''}`;
      this.lastHudDiscreteKey = discreteKey;
      this.lastHudKey = `${discreteKey}${posKey}`;
      this.lastRadarHudAt = performance.now();
    }
    this.callbacks.onHudUpdate(snap);
  }

  public dispose() {
    nepaliAudio.updateVehicleEngine(null, 0, false, false);
    nepaliAudio.setOutdoorSkyBirds(false);
    nepaliAudio.setPoliceChopperAudio(false);
    nepaliAudio.updatePoliceCarSiren(false, 999);
    for (const bank of this.bankInstances) {
      this.scene.remove(bank.group);
      bank.dispose();
    }
    for (const shop of this.weaponShopInstances) {
      this.scene.remove(shop.group);
      shop.dispose();
    }
    for (const obj of this.bonusObjects) {
      this.scene.remove(obj);
      obj.traverse((ch) => {
        if (ch instanceof THREE.Mesh) {
          if (!ch.geometry?.userData?.shared) ch.geometry.dispose();
          if (Array.isArray(ch.material)) {
            ch.material.forEach((m) => {
              if (!m?.userData?.shared) m.dispose();
            });
          } else if (!ch.material?.userData?.shared) {
            ch.material.dispose();
          }
        }
      });
    }
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.group);
      rp.labelTex.dispose();
      this.disposeThreeObject(rp.group);
    }
    this.remotePlayers.clear();

    this.scene.remove(this.heroRig.group);
    this.heroRig.group.traverse((ch) => {
      if (ch instanceof THREE.Mesh) {
        if (!ch.geometry?.userData?.shared) ch.geometry.dispose();
        if (Array.isArray(ch.material)) {
          ch.material.forEach((m) => {
            if (!m?.userData?.shared) m.dispose();
          });
        } else if (!ch.material?.userData?.shared) {
          ch.material.dispose();
        }
      }
    });
  }
}
