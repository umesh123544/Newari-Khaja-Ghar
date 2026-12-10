import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nepaliAudio } from '../audio/nepaliAudio';
import type { CustomerArchetypeId } from '../game/data';
import type { CrowdDensityLevel } from '../game/settings';
import {
  createCustomerMesh,
  createHeroCharacterMesh,
  createPoliceHelicopterMesh,
  createPoliceOfficerMesh,
  createPoliceStationMesh,
  createRealisticTree,
  createRectangularJhingatiRoof,
  createVehicleMesh,
  type CustomerRig,
  type HeroRig,
} from './models';
import { getValleyTerrainHeight } from './distantLandscape';
import {
  AREA_BRIDGES,
  AREA_BUILDINGS,
  AREA_ROADS,
  STREET_WORLD_BOUNDS,
  getBridgeSurfaceHeight,
  getDrivableSurfaceHeight,
  getStreetNameAt,
  isPointInsideBridge,
  isPointOnAsphaltRoad,
  isWaterHazard,
} from './streetAreaConfig';
import {
  makeBrickWallTexture,
  makeNewariWindowTexture,
  makeRoadTexture,
  makeSignTexture,
  makeStonePavementTexture,
} from './textures';

export type PlayMode = 'shop' | 'street';
export type VehicleKind =
  | 'scooter'
  | 'motorbike'
  | 'safa_tempo'
  | 'sajha_bus'
  | 'car'
  | 'police_car'
  | 'plane'
  | 'helicopter';

export interface StreetRadarData {
  heroX: number;
  heroZ: number;
  heroRotY: number;
  vehicles: { x: number; z: number; kind: VehicleKind; isPlayer: boolean }[];
  npcs: { x: number; z: number; angry: boolean; isPolice?: boolean }[];
  policeChopper?: { x: number; z: number } | null;
}

export type VehicleDamageStage = 'healthy' | 'smoking' | 'burning' | 'wrecked';

export interface StreetHudSnapshot {
  mode: PlayMode;
  hp: number;
  maxHp: number;
  wantedStars: number;
  isDriving: boolean;
  drivingVehicle: VehicleKind | null;
  drivingVehicleHp: number;
  drivingVehicleMaxHp: number;
  drivingVehicleStage: VehicleDamageStage | null;
  nearbyVehicle: VehicleKind | null;
  canEnterShop: boolean;
  comboHits: number;
  speedKmh: number;
  altitudeM: number;
  eventText: string | null;
  eventId: number;
  streetName: string;
  isGameOver: boolean;
  heroHurtAt: number;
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
    pose: 'bike' | 'tempo' | 'bus' | 'car' | 'plane' | 'helicopter';
  };
  wheels: THREE.Object3D[];
  propellers: THREE.Object3D[];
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
  stationGuard?: boolean;
  homeX?: number;
  homeZ?: number;
  visible: boolean;
  densityCulled?: boolean;
}

interface StreetSandboxCallbacks {
  onCashEarned: (amount: number, reason: string) => void;
  onHudUpdate: (snapshot: StreetHudSnapshot) => void;
}

const PERSON_RADIUS = 0.34;
const MIN_PERSON_SEP = PERSON_RADIUS * 2;

const NEU_KHOJNE_LINES: readonly { np: string; ro: string }[] = [
  { np: 'ओइ! आँखा छैन? ठोक्छस् मलाई?!', ro: 'Oi! Aankha chhaina? Thokchhas malai?!' },
  { np: 'के निहुँ खोजेको भाई?! आइज भिड्न!', ro: 'Ke nihu khojeko bhai?! Aija bhidna!' },
  { np: 'हेरेर हिँड्न जान्दैनस्?! ल ल भिड्!', ro: 'Herera hidna jandainas?! La la bhid!' },
];

// Pre-allocated scratch vectors & quaternions (zero per-frame allocations)
const _camGoal = new THREE.Vector3();
const _camTargetGoal = new THREE.Vector3();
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
        halfLen: 0.74,
        halfWid: 0.35,
        centerOffset: 0,
      };
    case 'motorbike':
      return {
        maxSpeed: 13.0,
        reverseSpeed: 3.6,
        accel: 14.5,
        turnRate: 2.8,
        halfLen: 0.84,
        halfWid: 0.37,
        centerOffset: 0,
      };
    case 'safa_tempo':
      return {
        maxSpeed: 9.2,
        reverseSpeed: 3.8,
        accel: 8.8,
        turnRate: 2.15,
        halfLen: 1.08,
        halfWid: 0.56,
        centerOffset: 0,
      };
    case 'sajha_bus':
      return {
        maxSpeed: 8.4,
        reverseSpeed: 3.2,
        accel: 6.2,
        turnRate: 1.45,
        halfLen: 2.08,
        halfWid: 0.72,
        centerOffset: 0,
      };
    case 'car':
      return {
        maxSpeed: 14.4,
        reverseSpeed: 4.5,
        accel: 12.2,
        turnRate: 2.35,
        halfLen: 1.28,
        halfWid: 0.6,
        centerOffset: 0,
      };
    case 'police_car':
      return {
        maxSpeed: 16.0,
        reverseSpeed: 4.8,
        accel: 13.8,
        turnRate: 2.55,
        halfLen: 1.32,
        halfWid: 0.62,
        centerOffset: 0,
      };
    case 'plane':
      return {
        maxSpeed: 26.0,
        reverseSpeed: 3.4,
        accel: 10.5,
        turnRate: 1.55,
        halfLen: 2.25,
        halfWid: 1.48,
        centerOffset: 0.08,
      };
    case 'helicopter':
      return {
        maxSpeed: 18.5,
        reverseSpeed: 4.5,
        accel: 11.5,
        turnRate: 2.2,
        halfLen: 2.15,
        halfWid: 0.86,
        centerOffset: -0.45,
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
  const roadY = getDrivableSurfaceHeight(x, z);
  if (isPointInsideBridge(x, z)) {
    return roadY;
  }
  const terrainY = getValleyTerrainHeight(x, z);
  if (isPointOnAsphaltRoad(x, z)) {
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
  }
}

let cachedBloodPuddleTex: THREE.CanvasTexture | null = null;
function getBloodPuddleTexture(): THREE.CanvasTexture {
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

  const tex = new THREE.CanvasTexture(canvas);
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
    mat: THREE.MeshPhysicalMaterial;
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
    light: THREE.PointLight;
  }[] = [];
  private explosionCursor = 0;

  private simTime = 0;
  private camShakeTimer = 0;
  private camShakeIntensity = 0;

  // Player & Sandbox State
  private mode: PlayMode = 'shop';
  private heroX = -1.65;
  private heroY = 0;
  private heroZ = 1.98;
  private heroRotY = Math.PI * 0.92;
  private heroStride = 0;
  private heroVx = 0;
  private heroVz = 0;

  private hp = 100;
  private readonly maxHp = 100;
  private isGameOver = false;
  private heroHurtAt = 0;
  private wantedStars = 0;
  private wantedDecayTimer = 0;
  private comboHits = 0;
  private comboResetTimer = 0;

  private punchTimer = 0;
  private punchCooldown = 0;
  private punchStep = 0;
  private punchHitApplied = false;
  private heroHurtFlash = 0;
  private respawnLockTimer = 0;

  private drivingVehicle: ManagedVehicle | null = null;
  private nearbyVehicle: ManagedVehicle | null = null;

  // Street Input
  private inputX = 0;
  private inputY = 0;
  private sprinting = false;
  private cameraYaw = Math.PI; // Facing -Z (street) when stepping out
  private cameraPitch = 0.28;
  private cameraDist = 4.6;

  // Throttled UI broadcast & solid shop customer collision refs
  private hudEmitAccum = 0;
  private lastHudKey = '';
  private eventSeq = 0;
  private eventText: string | null = null;
  private eventClearTimer = 0;
  private lastConfrontSpeakAt = 0;
  private lastPoliceSpeakAt = 0;
  private shopCustomerPositions: { x: number; z: number }[] = [];
  private shopCustomerCount = 0;
  private steeringSensitivity = 1.0;
  private activeDensity: CrowdDensityLevel = 'high';
  private policeOfficeBeacons: {
    red: THREE.MeshStandardMaterial;
    blue: THREE.MeshStandardMaterial;
  } | null = null;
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

    // 1. Create Realistic Main Protagonist Hero (hidden inside shop, shown only in street roam!)
    this.heroRig = createHeroCharacterMesh(maxAniso);
    this.heroRig.group.position.set(this.heroX, this.heroY, this.heroZ);
    this.heroRig.group.rotation.y = this.heroRotY;
    this.heroRig.group.visible = false;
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
    this.spawnStaticVehicle('parked_hero_bike', 'motorbike', -4.75, -1.92, 0.22);
    this.spawnStaticVehicle('parked_khaja_car', 'car', 7.45, -1.98, 0.04);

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
    const dropMatFresh = new THREE.MeshPhysicalMaterial({
      color: 0x991118,
      roughness: 0.14,
      metalness: 0.04,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    });
    const dropMatDark = new THREE.MeshPhysicalMaterial({
      color: 0x5c060a,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    });
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(dropGeo, i % 2 === 0 ? dropMatFresh : dropMatDark);
      m.visible = false;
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
      const mat = new THREE.MeshPhysicalMaterial({
        map: bloodTex,
        transparent: true,
        opacity: 0.92,
        roughness: 0.1,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const m = new THREE.Mesh(poolGeo, mat);
      m.visible = false;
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
    this.buildSkyBirdFlocks();
    this.initPolicePool();

    this.emitHud(true);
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

      const light = new THREE.PointLight(0xff7b29, 0, 24, 1.8);
      light.position.set(0, -40, 0);

      this.scene.add(fireball, core, ring, light);
      this.bonusObjects.push(fireball, core, ring, light);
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
        light,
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
    rotY: number
  ) {
    const mesh = createVehicleMesh(kind, this.maxAniso);
    const y = getSurfaceHeight(x, z);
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
      visible: true,
    });
  }

  private buildExpandedAreaEnvironment() {
    const areaGroup = new THREE.Group();
    this.scene.add(areaGroup);
    this.bonusObjects.push(areaGroup);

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

    // 3. Batched Stone-Paved City Block Plazas & Curbs strictly inside Non-Road Blocks
    const blockPads: { x: number; z: number; w: number; d: number }[] = [
      // Mid Tier Blocks (between Khaja Marg sidewalk z=0.6 and Patan Durbar Rd z=14.6)
      { x: -51.6, z: 7.6, w: 4.4, d: 14.0 },
      { x: -34.0, z: 7.6, w: 17.2, d: 14.0 },
      { x: 0.0, z: 9.0, w: 37.2, d: 11.2 }, // Behind Khaja Ghar down to Patan Durbar Rd
      { x: 34.0, z: 7.6, w: 17.2, d: 14.0 },
      { x: 51.6, z: 7.6, w: 4.4, d: 14.0 },
      // South Tier Blocks (between Patan Durbar Rd z=21.4 and Ring Rd z=34.6)
      { x: -51.6, z: 28.0, w: 4.4, d: 13.2 },
      { x: -34.0, z: 28.0, w: 17.2, d: 13.2 },
      { x: 0.0, z: 28.0, w: 37.2, d: 13.2 },
      { x: 34.0, z: 28.0, w: 17.2, d: 13.2 },
      { x: 51.6, z: 28.0, w: 4.4, d: 13.2 },
      // Outer South Sidewalk Borders (South of Ring Rd z=41.4, split cleanly around Swayambhu & Bhaktapur roads!)
      { x: -51.6, z: 43.0, w: 4.4, d: 3.2 },
      { x: 0.0, z: 43.0, w: 85.2, d: 3.2 },
      { x: 51.6, z: 43.0, w: 4.4, d: 3.2 },
    ];
    const plazaGeos: THREE.BufferGeometry[] = [];
    const curbGeos: THREE.BufferGeometry[] = [];
    for (const pad of blockPads) {
      const baseGeo = new THREE.BoxGeometry(pad.w, 0.08, pad.d);
      baseGeo.translate(pad.x, -0.04, pad.z);
      plazaGeos.push(baseGeo);

      // North & South road-facing curbs (skip Khaja Ghar rear edge z=3.4)
      if (pad.z !== 9.0) {
        const curbN = new THREE.BoxGeometry(pad.w, 0.04, 0.16);
        curbN.translate(pad.x, 0.005, pad.z - pad.d * 0.5 + 0.08);
        curbGeos.push(curbN);
      }
      const curbS = new THREE.BoxGeometry(pad.w, 0.04, 0.16);
      curbS.translate(pad.x, 0.005, pad.z + pad.d * 0.5 - 0.08);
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

    // 4. All 17 Named Kathmandu Area Buildings (Bricks, Jhingati Roofs, Ankhijhya Windows, Signboards)
    const winTex = makeNewariWindowTexture(this.maxAniso);
    const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.52 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x3b1808, roughness: 0.76 });
    const shutterMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.5,
      metalness: 0.45,
    });

    for (const b of AREA_BUILDINGS) {
      const bGroup = new THREE.Group();
      bGroup.position.set(b.x, 0, b.z);
      bGroup.rotation.y = b.rotY;

      const brickTex = makeBrickWallTexture(b.brickHex, '#c7b8a1', this.maxAniso);
      brickTex.repeat.set(Math.max(1, Math.round(b.w / 2.2)), 2);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.86 })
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

      const winSpread = Math.min(b.w * 0.28, 1.6);
      [-winSpread, winSpread].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.8, 0.08), winMat);
        win.position.set(wx, b.h * 0.65, frontZ);
        bGroup.add(win);
      });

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
      sign.position.set(0, 2.24, frontZ + 0.04);
      bGroup.add(sign);

      areaGroup.add(bGroup);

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
    }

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

    // 6. Neighborhood Block Trees, Jungle Shoulder Trees (Solid Trunks!) & Instanced Brass Streetlamps
    const districtTrees: [number, number, 'peepal' | 'blossom', boolean][] = [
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
    ];
    for (const [tx, tz, variant, withPlanter] of districtTrees) {
      const { group: t } = createRealisticTree(variant, withPlanter, this.maxAniso);
      const ty = getSurfaceHeight(tx, tz);
      t.position.set(tx, ty, tz);
      t.scale.setScalar(withPlanter ? 1.0 : 1.18);
      areaGroup.add(t);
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

    areaGroup.add(airportGroup);

    // 7. Parked Vehicles Across City, Everest Motors, Dandakanda & Tribhuvan Airport
    this.spawnStaticVehicle('parked_bakery_scooter', 'scooter', -31.5, -1.0, 0.15);
    this.spawnStaticVehicle('parked_motors_car', 'car', -39.0, -9.6, Math.PI);
    this.spawnStaticVehicle('parked_dandakanda_car', 'car', -5.4, -40.5, 0.12);
    this.spawnStaticVehicle('parked_boudha_bike', 'motorbike', 25.8, 7.2, -Math.PI / 2);
    this.spawnStaticVehicle('parked_chowk_tempo', 'safa_tempo', -7.5, 22.0, 0.08);
    this.spawnStaticVehicle('parked_depot_bus', 'sajha_bus', 34.0, 32.2, 0.0);
    this.spawnStaticVehicle('parked_airport_plane_1', 'plane', 123.0, 11.0, 0.0);
    this.spawnStaticVehicle('parked_runway_plane_2', 'plane', 145.0, 39.0, Math.PI / 2);
    this.spawnStaticVehicle('parked_airport_helicopter', 'helicopter', 123.5, 31.0, Math.PI * 0.75);

    // 8. Live Cruising Traffic Across City Grid, Bridges, Dandakanda Ridge, Airport Blvd & Jungle Loops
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

    // 9. Extra District Sidewalk Pedestrians
    this.spawnPatrolNpc('dist_ped_0', 'college_didi', -12.0, 13.8, 'x', -18, 18, 1.0, 0.5);
    this.spawnPatrolNpc('dist_ped_1', 'local_sahuji', 10.5, 22.0, 'x', -18, 18, -0.95, 1.4);
    this.spawnPatrolNpc('dist_ped_2', 'doctor_didi', -34.0, 13.8, 'x', -41.5, -26.5, 1.05, 2.1);
    this.spawnPatrolNpc('dist_ped_3', 'mountain_trekker', 34.0, 13.8, 'x', 26.5, 41.5, -0.95, 3.0);
    this.spawnPatrolNpc('dist_ped_4', 'festive_aama', -18.2, 6.0, 'z', 2.0, 13.5, 0.9, 1.1);
    this.spawnPatrolNpc('dist_ped_5', 'sarangi_artist', 18.2, 29.0, 'z', 22.5, 33.8, -0.95, 2.4);
    this.spawnPatrolNpc('hill_ped_trekker', 'mountain_trekker', -6.0, -47.0, 'x', -22, 22, 0.9, 1.6);
  }

  private enableShadows(obj: THREE.Object3D) {
    if (this.isSoftwareGl) return;
    obj.traverse((ch) => {
      if (ch instanceof THREE.Mesh && !(ch.material instanceof THREE.MeshBasicMaterial)) {
        ch.castShadow = true;
        ch.receiveShadow = true;
      }
    });
  }

  public setShopCustomerPositions(coords: { x: number; z: number }[], count: number) {
    this.shopCustomerPositions = coords;
    this.shopCustomerCount = count;
  }

  public applyPerformanceSettings(density: CrowdDensityLevel, steeringSensitivity: number) {
    this.steeringSensitivity = THREE.MathUtils.clamp(steeringSensitivity, 0.5, 1.8);
    if (this.activeDensity === density) return;
    this.activeDensity = density;

    const maxTraffic = density === 'low' ? 4 : density === 'normal' ? 8 : Infinity;
    let trafficShown = 0;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.state === 'traffic') {
        const show = trafficShown < maxTraffic;
        if (show) trafficShown += 1;
        v.densityCulled = !show;
        v.group.visible = show;
      } else {
        v.densityCulled = false;
        v.group.visible = true;
      }
    }

    const maxPeds = density === 'low' ? 4 : density === 'normal' ? 8 : Infinity;
    let pedsShown = 0;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (npc.isPolice || npc.isEjectedTemp) continue;
      if (npc.angryTimer > 0 || npc.koTimer > 0 || npc.isDead) {
        npc.densityCulled = false;
        continue;
      }
      const show = pedsShown < maxPeds;
      if (show) pedsShown += 1;
      npc.densityCulled = !show;
      npc.visible = show;
      npc.rig.group.visible = show;
    }

    const maxBirds = density === 'low' ? 4 : density === 'normal' ? 8 : this.skyBirds.length;
    for (let i = 0; i < this.skyBirds.length; i++) {
      this.skyBirds[i].group.visible = i < maxBirds;
    }
  }

  private pushEvent(text: string) {
    this.eventSeq += 1;
    this.eventText = text;
    this.eventClearTimer = 2.4;
    this.emitHud(true);
  }

  private speakConfrontationLine() {
    const now = performance.now();
    if (now - this.lastConfrontSpeakAt < 2300) return;
    this.lastConfrontSpeakAt = now;
    const line = NEU_KHOJNE_LINES[Math.floor(now) % NEU_KHOJNE_LINES.length];
    nepaliAudio.speakNepali('Street Local', line.np, line.ro, { priority: false });
  }

  public getMode(): PlayMode {
    return this.mode;
  }

  public resetForNewGame() {
    this.isGameOver = false;
    this.hp = this.maxHp;
    this.heroHurtAt = 0;
    this.wantedStars = 0;
    this.wantedDecayTimer = 0;
    this.comboHits = 0;
    this.comboResetTimer = 0;
    this.punchTimer = 0;
    this.punchCooldown = 0;
    this.heroHurtFlash = 0;
    this.respawnLockTimer = 0;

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
      npc.koTimer = 0;
      npc.angryTimer = 0;
      npc.neuCooldown = 0;
      npc.calmWalkTimer = 0;
      npc.stunTimer = 0;
      npc.fallTimer = 0;
      npc.bumpCount = 0;
      npc.payoutAwarded = false;
      npc.rig.group.rotation.set(0, npc.rotY, 0);
      if (npc.isEjectedTemp || npc.isPolice) {
        npc.visible = false;
        npc.rig.group.visible = false;
      } else {
        npc.visible = true;
        npc.rig.group.visible = true;
      }
    }

    for (const v of this.vehicles) {
      this.restoreVehicleFromWreck(v, true);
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
      b.light.intensity = 0;
    }
    this.camShakeTimer = 0;
    this.camShakeIntensity = 0;

    this.mode = 'shop';
    nepaliAudio.updateVehicleEngine(null, 0, false, false);
    nepaliAudio.setOutdoorSkyBirds(false);
    this.heroRig.group.visible = false;
    this.heroRig.group.scale.setScalar(1);
    this.heroRig.group.rotation.set(0, Math.PI * 0.92, 0);
    this.heroX = -1.65;
    this.heroY = 0;
    this.heroZ = 1.98;
    this.heroRotY = Math.PI * 0.92;
    this.heroVx = 0;
    this.heroVz = 0;
    this.eventText = null;
    this.emitHud(true);
  }

  public setMode(nextMode: PlayMode): PlayMode {
    if (this.isGameOver) return this.mode;
    if (nextMode === this.mode) return this.mode;
    this.mode = nextMode;

    if (nextMode === 'street') {
      // Show hero outside through the carved left Khaja Ghar doorway onto courtyard sidewalk
      this.heroRig.group.visible = true;
      this.heroRig.group.scale.setScalar(1);
      this.heroRig.group.rotation.set(0, this.heroRotY, 0);
      if (this.heroX > -2.75 && this.heroZ > 0.65 && this.heroZ < 3.0) {
        this.heroX = -3.65;
        this.heroZ = 0.25;
        this.heroY = 0;
        this.heroRotY = Math.PI;
      }
      this.cameraYaw = this.heroRotY;
      this.cameraPitch = 0.28;
      this.cameraDist = 4.6;
      this.pushEvent('🕶️ Kathmandu City — Street Roam!');
    } else {
      // Dismount any driven vehicle cleanly & hide hero inside shop
      nepaliAudio.updateVehicleEngine(null, 0, false, false);
      nepaliAudio.setOutdoorSkyBirds(false);
      this.heroRig.group.visible = false;
      this.heroRig.group.scale.setScalar(1);
      if (this.drivingVehicle) {
        this.drivingVehicle.state =
          this.drivingVehicle.damageStage === 'wrecked' ? 'wrecked' : 'parked';
        this.drivingVehicle.speed = 0;
        this.drivingVehicle.altitude = 0;
        this.drivingVehicle.pitch = 0;
        this.drivingVehicle.roll = 0;
        this.drivingVehicle.group.rotation.x = 0;
        this.drivingVehicle = null;
      }
      for (const b of this.explosionBursts) {
        b.light.intensity = 0;
      }
      this.camShakeTimer = 0;
      for (const npc of this.npcs) {
        if (npc.isPolice) {
          npc.visible = false;
          npc.rig.group.visible = false;
          npc.angryTimer = 0;
        }
      }
      this.heroX = -1.65;
      this.heroZ = 1.98;
      this.heroY = 0;
      this.heroRotY = Math.PI * 0.92;
      this.heroVx = 0;
      this.heroVz = 0;
      this.wantedStars = 0;
      this.hp = this.maxHp;
      this.pushEvent('🏪 Back Inside Khaja Ghar');
    }

    this.emitHud(true);
    return this.mode;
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
    if (this.mode !== 'street') return;
    this.cameraYaw = clampAngle(this.cameraYaw + deltaYaw);
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + deltaPitch, 0.08, 0.92);
  }

  public zoomStreetCamera(factor: number) {
    if (this.mode !== 'street') return;
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist * factor, 3.0, 10.5);
  }

  public triggerPunch() {
    if (this.isGameOver || this.mode !== 'street' || this.drivingVehicle || this.respawnLockTimer > 0) return;
    if (this.punchCooldown > 0) return;

    this.punchStep = (this.punchStep + 1) % 3;
    this.punchTimer = 0.28;
    this.punchCooldown = 0.3;
    this.punchHitApplied = false;
  }

  public triggerHorn() {
    if (this.isGameOver || this.mode !== 'street' || !this.drivingVehicle) return;
    nepaliAudio.playVehicleHorn(this.drivingVehicle.kind);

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
    this.pushEvent('📢 Beep Beep!');
  }

  public getVehicleClickEntries(): { vehicleId: string; group: THREE.Group }[] {
    return this.vehicles.map((v) => ({ vehicleId: v.id, group: v.group }));
  }

  public hijackVehicleById(vehicleId: string) {
    if (this.isGameOver || this.mode !== 'street' || this.respawnLockTimer > 0) return;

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
    if (this.isGameOver || this.mode !== 'street' || this.respawnLockTimer > 0) return;

    if (this.drivingVehicle) {
      const v = this.drivingVehicle;
      const emergencyBail = v.damageStage === 'burning' || v.damageStage === 'wrecked';
      if ((v.kind === 'plane' || v.kind === 'helicopter') && v.altitude > 1.2 && !emergencyBail) {
        this.pushEvent('🛬 Bhumi ma land garera utranuhos!');
        return;
      }
      nepaliAudio.updateVehicleEngine(null, 0, false, false);
      const bailedMidAir = v.altitude > 2.5 && emergencyBail;
      v.state = v.damageStage === 'wrecked' ? 'wrecked' : 'parked';
      if (!bailedMidAir) {
        v.speed = 0;
        v.altitude = 0;
        v.pitch = 0;
        v.roll = 0;
        v.group.rotation.x = 0;
      }
      const sideOffset = v.halfWid + 0.75;
      const exitX = v.x - Math.sin(v.rotY) * sideOffset;
      const exitZ = v.z - Math.cos(v.rotY) * sideOffset;
      const resolved = this.resolveHeroCollision(exitX, exitZ);
      this.heroX = resolved.x;
      this.heroZ = resolved.z;
      this.heroY = getSurfaceHeight(this.heroX, this.heroZ);
      this.heroRotY = clampAngle(v.rotY + Math.PI / 2);
      this.heroRig.group.scale.setScalar(1);
      this.drivingVehicle = null;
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

    this.drivingVehicle = target;
    target.state = 'player';
    target.speed = 0;

    if (target.npcRiderGroup && target.npcRiderGroup.visible) {
      target.npcRiderGroup.visible = false;
      this.spawnEjectedDriver(target);
      this.bumpWanted(1);
      nepaliAudio.speakNepali(
        'Driver',
        'ओइ मेरो गाडी कहाँ लगेको?!',
        'Oi mero gadi kahan lageko?!',
        { priority: false }
      );
      this.pushEvent(`🚨 Hijacked ${this.labelForVehicle(target.kind)}!`);
    } else {
      this.pushEvent(
        target.kind === 'plane'
          ? '✈️ Boarding Nepal Airlines Plane!'
          : target.kind === 'helicopter'
            ? '🚁 Boarding Nepal Rescue Helicopter!'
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
      case 'plane':
        return 'Plane';
      case 'helicopter':
        return 'Rescue Helicopter';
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
    this.wantedStars = Math.min(5, this.wantedStars + delta);
    this.wantedDecayTimer = Math.max(this.wantedDecayTimer, 22.0);
  }

  private initPolicePool() {
    for (let idx = 0; idx < 4; idx++) {
      const rig = createPoliceOfficerMesh(this.maxAniso);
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
        visible: false,
      });
    }
  }

  private dispatchPoliceChase(incidentX: number, incidentZ: number) {
    this.bumpWanted(1);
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
      if (n.isPolice && n.visible && !n.isDead && n.koTimer <= 0) {
        n.angryTimer = 32.0;
        activeCount += 1;
      }
    }

    const anchorX = Number.isFinite(incidentX) ? this.heroX : this.heroX;
    const anchorZ = Number.isFinite(incidentZ) ? this.heroZ : this.heroZ;
    let spawnedAny = false;

    for (let idx = 0; idx < this.npcs.length && activeCount < desiredCount; idx++) {
      const p = this.npcs[idx];
      if (!p.isPolice || p.visible || p.isDead || p.koTimer > 0) continue;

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

    if (spawnedAny) {
      this.pushEvent('🚓 Nepal Police Chasing! (★ Wanted!)');
    }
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
      const d = this.getVehicleEdgeDistance(v, this.heroX, this.heroZ);
      if (d <= bestDist) {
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
    return {
      x: THREE.MathUtils.clamp(
        pushed.x,
        STREET_WORLD_BOUNDS.minX + PERSON_RADIUS,
        STREET_WORLD_BOUNDS.maxX - PERSON_RADIUS
      ),
      z: THREE.MathUtils.clamp(
        pushed.z,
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

    // Block Khaja Ghar front counters & rear walls while keeping left side doorway (x in -3.25..-2.65, z in 1.15..2.25) open!
    if (x > -2.78 && x < 3.22 && z > 0.22 && z < 2.95) {
      if (x < -2.35 && z >= 1.18 && z <= 2.24) {
        // Inside doorway passage — valid!
      } else if (z > 0.22 && z < 1.15 && x > -2.78) {
        if (z < 0.72) z = 0.22;
        else z = 1.15;
      } else if (z >= 2.24 && x > -2.78) {
        z = 2.95;
      } else if (x > 2.65 && z > 0.35 && z < 2.95) {
        x = 2.65;
      }
    }

    // Block flanking heritage shops behind Khaja Ghar left (x in -15.0..-5.55, z in 0.38..3.35) & right (x in 5.55..15.0, z in 0.38..3.35)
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

    // Prevent stepping off riverbanks/streams into deep water (bridges remain fully walkable!)
    if (isWaterHazard(x, z)) {
      if (!isWaterHazard(this.heroX, z)) x = this.heroX;
      else if (!isWaterHazard(x, this.heroZ)) z = this.heroZ;
      else {
        x = this.heroX;
        z = this.heroZ;
      }
    }

    // Solid separation from shop customers waiting outside counter
    for (let i = 0; i < this.shopCustomerCount; i++) {
      const cust = this.shopCustomerPositions[i];
      const dx = x - cust.x;
      const dz = z - cust.z;
      const dist = Math.hypot(dx, dz);
      if (dist < MIN_PERSON_SEP) {
        const nxDir = dist > 0.001 ? dx / dist : Math.sin(this.heroRotY);
        const nzDir = dist > 0.001 ? dz / dist : Math.cos(this.heroRotY);
        x = cust.x + nxDir * MIN_PERSON_SEP;
        z = cust.z + nzDir * MIN_PERSON_SEP;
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

    // Prevent driving into Khaja Ghar & flanking side heritage shops (bounded rectangle)
    const minFrontZ = -0.35 - v.halfWid;
    const maxShopZ = 3.35 + v.halfWid;
    if (z > minFrontZ && z < maxShopZ) {
      const hitKhaja = x > -3.55 - v.halfWid && x < 3.55 + v.halfWid;
      const hitLeftShops = x > -15.2 - v.halfWid && x < -5.3 + v.halfWid;
      const hitRightShops = x > 5.3 - v.halfWid && x < 15.2 + v.halfWid;
      if (hitKhaja || hitLeftShops || hitRightShops) {
        if (Math.abs(z - minFrontZ) <= Math.abs(maxShopZ - z)) {
          z = minFrontZ;
        } else {
          z = maxShopZ;
        }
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

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    orbitTarget: THREE.Vector3
  ) {
    this.simTime += dt;

    if (this.eventClearTimer > 0) {
      this.eventClearTimer -= dt;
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
      }
    }

    // Animate detailed articulated soaring sky birds above Kathmandu Valley, hills & airport
    for (let i = 0; i < this.skyBirds.length; i++) {
      const b = this.skyBirds[i];
      if (!b.group.visible) continue;
      b.phase += b.angularSpeed * dt;
      b.flapPhase += b.flapSpeed * dt;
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

    // 1. Update All Vehicles (Traffic AI + Player Driving + Solid Vehicle-to-Vehicle Collisions)
    this.updateVehicles(dt);

    // 2. Update Hero Locomotion / Driving Pose / Brawl Attacks / Death Collapse
    if (this.mode === 'shop') {
      nepaliAudio.updateVehicleEngine(null, 0, false, false);
      nepaliAudio.setOutdoorSkyBirds(false);
      this.updateHeroInShop(dt);
      this.nearbyVehicle = null;
    } else {
      this.updateHeroOnStreet(dt);
      const aircraftAlt =
        this.drivingVehicle &&
        (this.drivingVehicle.kind === 'plane' || this.drivingVehicle.kind === 'helicopter')
          ? this.drivingVehicle.altitude
          : 0;
      nepaliAudio.setOutdoorSkyBirds(!this.isGameOver, aircraftAlt);
      if (this.drivingVehicle && !this.isGameOver) {
        const dv = this.drivingVehicle;
        const speedRatio = Math.min(1, Math.abs(dv.speed) / Math.max(1, dv.maxSpeed));
        const isBraking = dv.speed > 0.6 && this.inputY < -0.15;
        nepaliAudio.updateVehicleEngine(dv.kind, speedRatio, isBraking, true, dv.altitude);
      } else {
        nepaliAudio.updateVehicleEngine(null, 0, false, false);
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

      // Update 3rd-person Vice City Follow Camera (or Wasted overhead pull-back on Game Over)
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
      const dist = this.cameraDist + speedDistBoost;

      if (this.isGameOver) {
        this.cameraYaw = clampAngle(this.cameraYaw + dt * 0.25);
        this.cameraPitch = THREE.MathUtils.damp(this.cameraPitch, 0.58, 2.2, dt);
      } else if (this.drivingVehicle && Math.abs(this.drivingVehicle.speed) > 1.2) {
        const desiredCamYaw = clampAngle(this.drivingVehicle.rotY + Math.PI / 2);
        const diff = clampAngle(desiredCamYaw - this.cameraYaw);
        this.cameraYaw = clampAngle(this.cameraYaw + diff * Math.min(1, dt * 3.2));
      }

      const horizDist = Math.cos(this.cameraPitch) * dist;
      const camX = focusX - Math.sin(this.cameraYaw) * horizDist;
      const camZ = focusZ - Math.cos(this.cameraYaw) * horizDist;
      const camY = focusY + Math.sin(this.cameraPitch) * dist + (this.isGameOver ? 1.1 : 0.35);

      _camTargetGoal.set(focusX, focusY, focusZ);
      _camGoal.set(camX, Math.max(0.85, camY), camZ);
      orbitTarget.lerp(_camTargetGoal, Math.min(1, dt * 11));
      camera.position.lerp(_camGoal, Math.min(1, dt * 9.5));
      if (this.camShakeTimer > 0) {
        this.camShakeTimer = Math.max(0, this.camShakeTimer - dt);
        const fade = Math.min(1, this.camShakeTimer / 0.48);
        const amp = this.camShakeIntensity * fade;
        camera.position.x += Math.sin(this.simTime * 54) * amp;
        camera.position.y += Math.cos(this.simTime * 67) * amp * 0.72;
        camera.position.z += Math.sin(this.simTime * 43 + 1.3) * amp;
      }
      camera.lookAt(orbitTarget);
    }

    // 3. Update Street NPCs
    this.updateNpcs(dt);

    // 4. Throttled HUD sync (10 Hz in street mode; instant only on event/state change)
    this.hudEmitAccum += dt;
    if (this.mode === 'street' && this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  public getFocusCoords(): { x: number; y: number; z: number } {
    if (this.drivingVehicle) {
      return {
        x: this.drivingVehicle.x,
        y: this.drivingVehicle.group.position.y,
        z: this.drivingVehicle.z,
      };
    }
    return { x: this.heroX, y: this.heroY, z: this.heroZ };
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
      this.impactGroup.visible = true;
    } else {
      this.heroRig.group.visible = this.mode === 'street';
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
      if (this.impactTimer <= 0) {
        this.impactGroup.visible = false;
      }
    }
  }

  private updateHeroInShop(_dt: number) {
    this.heroRig.group.visible = false;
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
      const cockpitScale = pose === 'plane' ? 0.68 : pose === 'helicopter' ? 0.76 : 1.0;
      this.heroRig.group.scale.setScalar(cockpitScale);

      const seatDrop =
        pose === 'tempo'
          ? 0.96
          : pose === 'bus'
            ? 1.08
            : pose === 'car'
              ? 1.24
              : pose === 'plane'
                ? 0.67
                : pose === 'helicopter'
                  ? 0.74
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
    this.heroY = getSurfaceHeight(this.heroX, this.heroZ);

    this.heroRig.group.position.set(this.heroX, this.heroY, this.heroZ);
    this.heroRig.group.rotation.set(0, this.heroRotY, 0);

    const hurtTilt = this.heroHurtFlash > 0 ? -0.34 * (this.heroHurtFlash / 0.3) : 0;
    if (this.punchTimer > 0) {
      const p = 1 - this.punchTimer / 0.28;
      const swing = Math.sin(p * Math.PI);

      if (!this.punchHitApplied && p >= 0.34) {
        this.punchHitApplied = true;
        this.applyHeroPunchHit();
      }

      if (this.punchStep === 0) {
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
      this.heroRig.rightArm.rotation.set(s * legAmp * 0.85, 0, -0.1);
      this.heroRig.leftForearm.rotation.set(-0.42, 0, 0);
      this.heroRig.rightForearm.rotation.set(-0.42, 0, 0);
    } else {
      const idleBreathe = Math.sin(performance.now() * 0.004) * 0.014;
      this.heroRig.bodyPivot.position.y = idleBreathe;
      this.heroRig.torsoPivot.rotation.set(0.02 + hurtTilt, 0, 0);
      this.heroRig.leftLeg.rotation.set(0, 0, 0);
      this.heroRig.rightLeg.rotation.set(0, 0, 0);
      this.heroRig.leftArm.rotation.set(0.08, 0, 0.1);
      this.heroRig.rightArm.rotation.set(0.08, 0, -0.1);
      this.heroRig.leftForearm.rotation.set(-0.22, 0, 0);
      this.heroRig.rightForearm.rotation.set(-0.22, 0, 0);
    }
  }

  private applyHeroPunchHit() {
    const isHeavy = this.punchStep === 2;
    const damage = isHeavy ? 32 : 20;
    const reach = 1.65;
    _fwd.set(Math.sin(this.heroRotY), 0, Math.cos(this.heroRotY));

    let hitAny = false;
    for (const npc of this.npcs) {
      if (!npc.visible || npc.koTimer > 0 || npc.isDead) continue;
      const dx = npc.x - this.heroX;
      const dz = npc.z - this.heroZ;
      const dist = Math.hypot(dx, dz);
      if (dist > reach) continue;

      const dot = dist > 0.05 ? (dx * _fwd.x + dz * _fwd.z) / dist : 1;
      if (dot < 0.08 && dist > 0.65) continue;

      hitAny = true;
      const pushDirX = dist > 0.05 ? dx / dist : _fwd.x;
      const pushDirZ = dist > 0.05 ? dz / dist : _fwd.z;
      const impulse = isHeavy ? 5.6 : 3.6;

      npc.hp = Math.max(0, npc.hp - damage);
      npc.vx = pushDirX * impulse;
      npc.vz = pushDirZ * impulse;
      npc.stunTimer = isHeavy ? 0.85 : 0.48;
      npc.neuCooldown = 0;
      npc.angryTimer = npc.hp > 0 ? 6.5 : 0;
      this.comboHits += 1;
      this.comboResetTimer = 3.2;

      this.spawnImpactBurst(npc.x, npc.y + 1.15, npc.z);
      this.spawnBloodSpray(
        npc.x,
        npc.y + 1.12,
        npc.z,
        pushDirX,
        pushDirZ,
        isHeavy ? 15 : 10,
        isHeavy ? 1.25 : 0.92
      );
      if (npc.hp <= 28) {
        this.spawnBloodPool(npc.x, npc.z, npc.hp <= 0 ? 1.28 : 0.72);
      }
      nepaliAudio.playPunchHit(isHeavy);

      if (npc.hp <= 0) {
        npc.isDead = true;
        npc.koTimer = 14.0;
        npc.angryTimer = 0;
        npc.fallTimer = 0;
        npc.stunTimer = 0;
        if (!npc.payoutAwarded) {
          npc.payoutAwarded = true;
          const bonus = isHeavy ? 75 : 50;
          this.callbacks.onCashEarned(bonus, npc.isPolice ? 'Officer Down' : 'Street Brawl KO');
          if (npc.isPolice) {
            this.bumpWanted(1);
          }
          this.pushEvent(`💀 Dead! +Rs ${bonus}`);
          nepaliAudio.playCoinEarned(bonus);
          this.dispatchPoliceChase(npc.x, npc.z);
        }
      } else {
        this.pushEvent(isHeavy ? '🦶 Heavy Kick!' : '👊 Nice Hit!');
      }
      break;
    }

    if (!hitAny) {
      nepaliAudio.playPunchHit(false);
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

    for (let i = 0; i < this.explosionBursts.length; i++) {
      const b = this.explosionBursts[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.duration) {
        b.active = false;
        b.fireball.visible = false;
        b.core.visible = false;
        b.ring.visible = false;
        b.light.intensity = 0;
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

      b.light.position.set(b.x, b.y + 1.8, b.z);
      b.light.intensity = Math.max(0, 14.0 * Math.pow(1 - t, 2.2));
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
      (v.kind === 'sajha_bus' ? 1.45 : v.kind === 'car' || v.kind === 'safa_tempo' ? 0.95 : 0.72);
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
    v.state = v.wasTraffic ? 'traffic' : 'parked';
    v.speed = v.wasTraffic ? v.baseSpeed : 0;
    v.prevSpeed = v.speed;
    if (v.npcRiderGroup) {
      v.npcRiderGroup.visible = v.wasTraffic;
    }
    const pose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
    v.terrainRoll = pose.roll;
    v.group.rotation.order = 'YXZ';
    v.group.position.set(v.x, pose.groundY, v.z);
    v.group.rotation.set(pose.roll, v.rotY, pose.pitch);

    if (!immediate && this.mode === 'street') {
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
      const sideOffset = v.halfWid + 1.5;
      const exitX = bx - Math.sin(v.rotY) * sideOffset;
      const exitZ = bz - Math.cos(v.rotY) * sideOffset;
      const resolved = this.resolveHeroCollision(exitX, exitZ);
      this.heroX = resolved.x;
      this.heroZ = resolved.z;
      this.heroY = getSurfaceHeight(this.heroX, this.heroZ);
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
    if (this.mode === 'street' && !this.isGameOver && distHero < blastRadius) {
      const falloff = Math.pow(Math.max(0, 1 - distHero / blastRadius), 1.35);
      const ux = distHero > 0.08 ? (this.heroX - bx) / distHero : -Math.sin(v.rotY);
      const uz = distHero > 0.08 ? (this.heroZ - bz) / distHero : -Math.cos(v.rotY);
      const heroDmg = Math.round(16 + 76 * falloff);
      this.damageHero(heroDmg, bx, bz);
      this.heroVx = ux * (4.0 + 7.5 * falloff);
      this.heroVz = uz * (4.0 + 7.5 * falloff);
    }

    // 6. Area-of-Effect Impact: Nearby NPCs & Police
    let hitAnyNpcOrPolice = false;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.visible || npc.isDead) continue;
      const dx = npc.x - bx;
      const dz = npc.z - bz;
      const d = Math.hypot(dx, dz);
      if (d >= blastRadius) continue;

      hitAnyNpcOrPolice = true;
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

    if (playerCaused && (hitAnyNpcOrPolice || distHero < blastRadius + 8)) {
      this.dispatchPoliceChase(bx, bz);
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

      // Apply residual radial blast/collision knockback velocity across all grounded vehicles
      if ((Math.abs(v.knockVx) > 0.06 || Math.abs(v.knockVz) > 0.06) && v.altitude <= 1.2) {
        const resKnock = this.resolveVehicleCollision(
          v,
          v.x + v.knockVx * dt,
          v.z + v.knockVz * dt
        );
        v.x = resKnock.x;
        v.z = resKnock.z;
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
        const wPose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
        v.pitch = wPose.pitch;
        v.roll = wPose.roll;
        v.group.rotation.order = 'YXZ';
        v.group.position.set(v.x, wPose.groundY, v.z);
        v.group.rotation.set(v.roll, v.rotY, v.pitch);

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
        if (!blocked && this.mode === 'street' && !this.drivingVehicle && !this.isGameOver) {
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
            v.altitude = Math.min(34.0, v.altitude + 6.4 * throttle * dt);
            v.speed = Math.min(v.maxSpeed, v.speed + v.accel * 0.82 * throttle * dt);
          } else if (throttle < -0.08) {
            if (v.altitude > 0.08) {
              v.altitude = Math.max(0, v.altitude - 6.8 * Math.abs(throttle) * dt);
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
            v.altitude = Math.min(34.0, v.altitude + 5.8 * throttle * dt);
          } else if (throttle < -0.05) {
            v.speed = Math.max(9.5, v.speed - v.accel * 0.95 * Math.abs(throttle) * dt);
            v.altitude = Math.max(0, v.altitude - 6.8 * Math.abs(throttle) * dt);
          } else {
            v.speed = Math.max(13.2, v.speed * Math.max(0, 1 - dt * 0.25));
          }
        } else {
          if (throttle > 0.05) {
            v.speed = Math.min(v.maxSpeed, v.speed + v.accel * throttle * dt);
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
            v.altitude = Math.min(34.0, v.altitude + 5.4 * throttle * dt);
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

        const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 2.2, 0.35, 1.0);
        const revSign = v.speed >= -0.05 ? 1 : -1;
        const canTurn = isHeli ? v.altitude > 0.2 || Math.abs(v.speed) > 0.15 : Math.abs(v.speed) > 0.18;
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
            throttle > 0.12 && v.altitude < 33.8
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
                  if (!npc.payoutAwarded) {
                    npc.payoutAwarded = true;
                    this.callbacks.onCashEarned(40, npc.isPolice ? 'Officer Down' : 'Vice City Street Smash');
                    if (npc.isPolice) {
                      this.bumpWanted(1);
                    }
                    this.pushEvent('💀 Smash! +Rs 40');
                    this.dispatchPoliceChase(npc.x, npc.z);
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
                  this.speakConfrontationLine();
                  this.pushEvent('😤 Gaadi le thokyo! Neu khojyo!');
                }
                this.spawnImpactBurst(npc.x, npc.y + 0.9, npc.z);
                nepaliAudio.playPunchHit(false);
              }
            }
          }
        }
      } else {
        // Parked vehicles smoothly bleed residual knockback speed & hug slope height + roll
        if (Math.abs(v.speed) > 0.05) {
          v.speed *= Math.max(0, 1 - dt * 5.0);
          const resolved = this.resolveVehicleCollision(
            v,
            v.x + Math.cos(v.rotY) * v.speed * dt,
            v.z - Math.sin(v.rotY) * v.speed * dt
          );
          v.x = resolved.x;
          v.z = resolved.z;
        } else {
          v.speed = 0;
        }
        const pPose = sampleVehicleTerrainPose(v.x, v.z, v.rotY, v.halfLen, v.halfWid);
        v.pitch = pPose.pitch;
        v.roll = pPose.roll;
        v.group.rotation.order = 'YXZ';
        v.group.position.set(v.x, pPose.groundY, v.z);
        v.group.rotation.set(v.roll, v.rotY, v.pitch);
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
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < this.vehicles.length; i++) {
        const a = this.vehicles[i];
        if (a.densityCulled) continue;
        for (let j = i + 1; j < this.vehicles.length; j++) {
          const b = this.vehicles[j];
          if (b.densityCulled) continue;
          // Airborne vehicles only collide if overlapping vertically
          if (Math.abs(a.altitude - b.altitude) > 2.1) continue;

          const hit = this.computeVehicleOBBCollision(a, b);
          if (!hit) continue;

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
          if (npc.isEjectedTemp || (npc.isPolice && npc.isDead)) {
            npc.visible = false;
            npc.rig.group.visible = false;
            npc.isDead = false;
            npc.hp = npc.maxHp;
            npc.payoutAwarded = false;
            npc.rig.group.rotation.set(0, npc.rotY, 0);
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
        if (this.mode === 'street' && !this.isGameOver && this.wantedStars > 0 && !heroHighAirborne) {
          npc.angryTimer = 28.0;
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
            const stopDist = this.drivingVehicle ? this.drivingVehicle.halfLen + 0.72 : 1.05;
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
            } else if (
              npc.attackCooldown <= 0 &&
              (!this.drivingVehicle ||
                (this.drivingVehicle.altitude < 1.0 && Math.abs(this.drivingVehicle.speed) < 3.5))
            ) {
              npc.attackCooldown = 1.05;
              npc.swingTimer = 0.26;
              this.damageHero(this.drivingVehicle ? 10 : 14, npc.x, npc.z);
            }

            npc.y = getSurfaceHeight(npc.x, npc.z);
            npc.rig.group.position.set(npc.x, npc.y, npc.z);
            npc.rig.group.rotation.y = npc.rotY;

            const swing = dist > stopDist ? Math.sin(npc.stridePhase) * 0.58 : 0;
            npc.rig.leftLeg.rotation.x = swing;
            npc.rig.rightLeg.rotation.x = -swing;
            if (npc.swingTimer > 0) {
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

        // Wanted cleared or Hero escaped in aircraft -> walk away & stand down cleanly
        npc.angryTimer = 0;
        const distToHero = Math.hypot(npc.x - this.heroX, npc.z - this.heroZ);
        if (distToHero > 24 || this.wantedStars <= 0) {
          npc.visible = false;
          npc.rig.group.visible = false;
          continue;
        }
      }

      if (npc.angryTimer > 0 && this.mode === 'street' && !this.drivingVehicle && !this.isGameOver) {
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
        // Hero entered vehicle, shop, or died -> immediately stop aggro & walk away calmly
        npc.angryTimer = 0;
        npc.neuCooldown = 12.0;
        npc.bumpCount = 0;
      }

      if (npc.isEjectedTemp) {
        npc.x += npc.baseSpeed * dt;
        if (Math.abs(npc.x) > 52) {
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

      if (this.mode === 'street' && !this.drivingVehicle && !this.isGameOver) {
        const dx = a.x - this.heroX;
        const dz = a.z - this.heroZ;
        const dist = Math.hypot(dx, dz);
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
            this.speakConfrontationLine();
            this.pushEvent('😤 "Bato chhod na!" — Neu Khojyo!');
          }
        }
      }

      for (const v of this.vehicles) {
        if (Math.abs(v.speed) > 0.35) continue;
        const dx = a.x - v.x;
        const dz = a.z - v.z;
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

      for (let j = i + 1; j < this.npcs.length; j++) {
        const b = this.npcs[j];
        if (!b.visible || b.koTimer > 0 || b.fallTimer > 0 || b.isDead) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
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

      a.y = getSurfaceHeight(a.x, a.z);
      a.rig.group.position.x = a.x;
      a.rig.group.position.z = a.z;
      a.rig.group.position.y = a.y;
    }
  }

  private damageHero(amount: number, attackerX?: number, attackerZ?: number) {
    if (this.isGameOver || this.respawnLockTimer > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.heroHurtFlash = 0.3;
    this.heroHurtAt = performance.now();

    let dirX = -Math.sin(this.heroRotY);
    let dirZ = -Math.cos(this.heroRotY);
    if (attackerX !== undefined && attackerZ !== undefined) {
      const dx = this.heroX - attackerX;
      const dz = this.heroZ - attackerZ;
      const dist = Math.max(0.1, Math.hypot(dx, dz));
      dirX = dx / dist;
      dirZ = dz / dist;
      this.heroVx = dirX * 3.1;
      this.heroVz = dirZ * 3.1;
    }

    nepaliAudio.playPunchHit(this.hp <= 0);
    this.spawnImpactBurst(this.heroX, this.heroY + 1.2, this.heroZ);
    this.spawnBloodSpray(
      this.heroX,
      this.heroY + 1.15,
      this.heroZ,
      dirX,
      dirZ,
      this.hp <= 0 ? 18 : 11,
      this.hp <= 0 ? 1.35 : 0.95
    );
    if (this.hp <= 36) {
      this.spawnBloodPool(this.heroX, this.heroZ, this.hp <= 0 ? 1.45 : 0.72);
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

  public isNearShopDoor(): boolean {
    if (this.isGameOver || this.mode !== 'street' || this.drivingVehicle) return false;
    return (
      (this.heroX > -4.6 && this.heroX < -2.3 && this.heroZ > 0.0 && this.heroZ < 2.4) ||
      (Math.abs(this.heroX) < 3.2 && this.heroZ > -0.7 && this.heroZ < 0.7)
    );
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

    return {
      mode: this.mode,
      hp: this.hp,
      maxHp: this.maxHp,
      wantedStars: this.wantedStars,
      isDriving: Boolean(this.drivingVehicle),
      drivingVehicle: this.drivingVehicle?.kind ?? null,
      drivingVehicleHp: this.drivingVehicle ? Math.round(this.drivingVehicle.hp) : 100,
      drivingVehicleMaxHp: this.drivingVehicle ? this.drivingVehicle.maxHp : 100,
      drivingVehicleStage: this.drivingVehicle?.damageStage ?? null,
      nearbyVehicle: this.nearbyVehicle?.kind ?? null,
      canEnterShop: this.isNearShopDoor(),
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
      radar: {
        heroX: Math.round(this.heroX * 10) / 10,
        heroZ: Math.round(this.heroZ * 10) / 10,
        heroRotY: Math.round(this.heroRotY * 20) / 20,
        vehicles: vehiclesRadar,
        npcs: npcsRadar,
      },
    };
  }

  private emitHud(force: boolean) {
    const snap = this.getSnapshot();
    const posKey =
      snap.mode === 'street'
        ? `|${Math.round(snap.radar.heroX * 2)}|${Math.round(snap.radar.heroZ * 2)}|${Math.round(snap.radar.heroRotY * 6)}`
        : '';
    const key = `${snap.mode}|${snap.hp}|${snap.isGameOver}|${snap.heroHurtAt}|${snap.wantedStars}|${snap.drivingVehicle}|${snap.drivingVehicleHp}|${snap.drivingVehicleStage}|${snap.nearbyVehicle}|${snap.canEnterShop}|${snap.comboHits}|${snap.speedKmh}|${snap.altitudeM}|${snap.eventId}|${snap.streetName}${posKey}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.callbacks.onHudUpdate(snap);
  }

  public dispose() {
    nepaliAudio.updateVehicleEngine(null, 0, false, false);
    nepaliAudio.setOutdoorSkyBirds(false);
    for (const obj of this.bonusObjects) {
      this.scene.remove(obj);
      obj.traverse((ch) => {
        if (ch instanceof THREE.Mesh) {
          ch.geometry.dispose();
          if (Array.isArray(ch.material)) {
            ch.material.forEach((m) => m.dispose());
          } else {
            ch.material.dispose();
          }
        }
      });
    }
    this.scene.remove(this.heroRig.group);
    this.heroRig.group.traverse((ch) => {
      if (ch instanceof THREE.Mesh) {
        ch.geometry.dispose();
        if (Array.isArray(ch.material)) {
          ch.material.forEach((m) => m.dispose());
        } else {
          ch.material.dispose();
        }
      }
    });
  }
}
