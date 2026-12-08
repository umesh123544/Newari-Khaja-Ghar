import * as THREE from 'three';
import { nepaliAudio } from '../audio/nepaliAudio';
import type { CustomerArchetypeId } from '../game/data';
import {
  createCustomerMesh,
  createHeroCharacterMesh,
  createRealisticTree,
  createVehicleMesh,
  type CustomerRig,
  type HeroRig,
} from './models';
import {
  AREA_BUILDINGS,
  AREA_ROADS,
  STREET_WORLD_BOUNDS,
  getStreetNameAt,
  isPointOnAsphaltRoad,
} from './streetAreaConfig';
import {
  makeBrickWallTexture,
  makeNewariWindowTexture,
  makeRoadTexture,
  makeSignTexture,
  makeStonePavementTexture,
} from './textures';

export type PlayMode = 'shop' | 'street';
export type VehicleKind = 'scooter' | 'motorbike' | 'safa_tempo' | 'sajha_bus';

export interface StreetRadarData {
  heroX: number;
  heroZ: number;
  heroRotY: number;
  vehicles: { x: number; z: number; kind: VehicleKind; isPlayer: boolean }[];
  npcs: { x: number; z: number; angry: boolean }[];
}

export interface StreetHudSnapshot {
  mode: PlayMode;
  hp: number;
  maxHp: number;
  wantedStars: number;
  isDriving: boolean;
  drivingVehicle: VehicleKind | null;
  nearbyVehicle: VehicleKind | null;
  canEnterShop: boolean;
  comboHits: number;
  speedKmh: number;
  eventText: string | null;
  eventId: number;
  streetName: string;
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

interface ManagedVehicle {
  id: string;
  kind: VehicleKind;
  group: THREE.Group;
  npcRiderGroup: THREE.Object3D | null;
  driverSeat: { x: number; y: number; z: number; pose: 'bike' | 'tempo' | 'bus' };
  wheels: THREE.Object3D[];
  state: 'traffic' | 'parked' | 'player';
  trafficAxis: 'x' | 'z';
  trafficMin: number;
  trafficMax: number;
  baseSpeed: number;
  laneCoord: number;
  x: number;
  z: number;
  rotY: number;
  speed: number;
  steerAngle: number;
  roll: number;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  turnRate: number;
  halfLen: number;
  halfWid: number;
  wasTraffic: boolean;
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
  attackCooldown: number;
  swingTimer: number;
  bumpCooldown: number;
  fallTimer: number;
  bumpCount: number;
  payoutAwarded: boolean;
  isEjectedTemp: boolean;
  visible: boolean;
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

// Pre-allocated scratch vectors (zero per-frame allocations)
const _camGoal = new THREE.Vector3();
const _camTargetGoal = new THREE.Vector3();
const _fwd = new THREE.Vector3();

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
        halfLen: 0.72,
        halfWid: 0.34,
      };
    case 'motorbike':
      return {
        maxSpeed: 13.0,
        reverseSpeed: 3.6,
        accel: 14.5,
        turnRate: 2.8,
        halfLen: 0.8,
        halfWid: 0.36,
      };
    case 'safa_tempo':
      return {
        maxSpeed: 9.2,
        reverseSpeed: 3.8,
        accel: 8.8,
        turnRate: 2.15,
        halfLen: 1.08,
        halfWid: 0.56,
      };
    case 'sajha_bus':
      return {
        maxSpeed: 8.4,
        reverseSpeed: 3.2,
        accel: 6.2,
        turnRate: 1.45,
        halfLen: 2.08,
        halfWid: 0.74,
      };
  }
}

function getSurfaceHeight(x: number, z: number): number {
  if (isPointOnAsphaltRoad(x, z)) return -0.02; // Any asphalt road or cross street
  if (z <= -8.72) return 0.11; // Far north sidewalk
  return 0.0; // Block plazas, sidewalks, and Khaja Ghar courtyard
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

  // Impact particles pool
  private impactGroup: THREE.Group;
  private impactPuffs: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
  private impactTimer = 0;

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
  private shopCustomerPositions: { x: number; z: number }[] = [];
  private shopCustomerCount = 0;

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
      this.vehicles.push({
        id: `traffic_${idx}_${kind}`,
        kind,
        group: v.group,
        npcRiderGroup: (v.group.userData.npcRiderGroup as THREE.Object3D) ?? null,
        driverSeat: seat,
        wheels: (v.group.userData.wheels as THREE.Object3D[]) ?? [],
        state: 'traffic',
        trafficAxis: 'x',
        trafficMin: -54,
        trafficMax: 54,
        baseSpeed: v.speed,
        laneCoord: v.z,
        x: v.x,
        z: v.z,
        rotY: v.speed >= 0 ? 0 : Math.PI,
        speed: v.speed,
        steerAngle: 0,
        roll: 0,
        wasTraffic: true,
        ...stats,
      });
    });

    // 3. Add a parked Vice-City Street Motorbike right near Khaja Ghar curb for instant getaways!
    this.spawnStaticVehicle('parked_hero_bike', 'motorbike', -4.75, -1.92, 0.22);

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
        patrolMin: -44,
        patrolMax: 44,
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

    this.emitHud(true);
  }

  private spawnStaticVehicle(
    id: string,
    kind: VehicleKind,
    x: number,
    z: number,
    rotY: number
  ) {
    const mesh = createVehicleMesh(kind, this.maxAniso);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotY;
    if (mesh.userData.npcRiderGroup) {
      (mesh.userData.npcRiderGroup as THREE.Object3D).visible = false;
    }
    this.enableShadows(mesh);
    this.scene.add(mesh);
    this.bonusObjects.push(mesh);
    const stats = getVehicleStats(kind);
    this.vehicles.push({
      id,
      kind,
      group: mesh,
      npcRiderGroup: (mesh.userData.npcRiderGroup as THREE.Object3D) ?? null,
      driverSeat: (mesh.userData.driverSeat as ManagedVehicle['driverSeat']) ?? {
        x: -0.2,
        y: 0.65,
        z: 0,
        pose: 'bike',
      },
      wheels: (mesh.userData.wheels as THREE.Object3D[]) ?? [],
      state: 'parked',
      trafficAxis: 'x',
      trafficMin: -54,
      trafficMax: 54,
      baseSpeed: 0,
      laneCoord: z,
      x,
      z,
      rotY,
      speed: 0,
      steerAngle: 0,
      roll: 0,
      wasTraffic: false,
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
    mesh.position.set(startX, 0, startZ);
    mesh.rotation.y = rotY;
    this.enableShadows(mesh);
    this.scene.add(mesh);
    this.bonusObjects.push(mesh);
    const stats = getVehicleStats(kind);
    this.vehicles.push({
      id,
      kind,
      group: mesh,
      npcRiderGroup: (mesh.userData.npcRiderGroup as THREE.Object3D) ?? null,
      driverSeat: (mesh.userData.driverSeat as ManagedVehicle['driverSeat']) ?? {
        x: -0.2,
        y: 0.65,
        z: 0,
        pose: 'bike',
      },
      wheels: (mesh.userData.wheels as THREE.Object3D[]) ?? [],
      state: 'traffic',
      trafficAxis: axis,
      trafficMin: minRange,
      trafficMax: maxRange,
      baseSpeed: speed,
      laneCoord: axis === 'x' ? startZ : startX,
      x: startX,
      z: startZ,
      rotY,
      speed,
      steerAngle: 0,
      roll: 0,
      wasTraffic: true,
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

    const ewRoadTex = makeRoadTexture(this.maxAniso);
    ewRoadTex.repeat.set(16, 1);
    const ewRoadMat = new THREE.MeshStandardMaterial({
      map: ewRoadTex,
      roughness: 0.9,
      metalness: 0.08,
    });

    const nsRoadTex = makeRoadTexture(this.maxAniso);
    nsRoadTex.repeat.set(8, 1);
    const nsRoadMat = new THREE.MeshStandardMaterial({
      map: nsRoadTex,
      roughness: 0.9,
      metalness: 0.08,
    });

    const intersectionMat = new THREE.MeshStandardMaterial({
      color: 0x33373d,
      roughness: 0.92,
      metalness: 0.06,
    });
    const crosswalkMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.72,
    });
    const stoneTex = makeStonePavementTexture(this.maxAniso);
    stoneTex.repeat.set(6, 4);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.88,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });

    // 1. Additional East-West Avenues & North-South Cross Streets from shared AREA_ROADS config
    const ewRoads = AREA_ROADS.filter((r) => r.axis === 'x');
    const nsRoads = AREA_ROADS.filter((r) => r.axis === 'z');

    for (const r of AREA_ROADS) {
      if (r.id === 'khaja_marg') continue; // Primary avenue already built by NewariKhaja3DEngine
      const len = r.end - r.start;
      const mid = (r.start + r.end) * 0.5;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(len, r.width),
        r.axis === 'x' ? ewRoadMat : nsRoadMat
      );
      mesh.rotation.x = -Math.PI / 2;
      if (r.axis === 'z') {
        mesh.rotation.z = Math.PI / 2;
        mesh.position.set(r.centerCoord, -0.018, mid);
      } else {
        mesh.position.set(mid, -0.019, r.centerCoord);
      }
      mesh.receiveShadow = !this.isSoftwareGl;
      areaGroup.add(mesh);
    }

    // 2. Clean Junction Pads & White Zebra Crosswalks at Every 4-Way Intersection
    for (const ew of ewRoads) {
      for (const ns of nsRoads) {
        const junc = new THREE.Mesh(
          new THREE.PlaneGeometry(ns.width + 0.25, ew.width + 0.25),
          intersectionMat
        );
        junc.rotation.x = -Math.PI / 2;
        junc.position.set(ns.centerCoord, -0.015, ew.centerCoord);
        junc.receiveShadow = !this.isSoftwareGl;
        areaGroup.add(junc);

        // Zebra crosswalk bars on North & South approaches of each junction
        for (const zSign of [-1, 1]) {
          const cz = ew.centerCoord + zSign * (ew.width * 0.5 + 0.65);
          for (let s = -2; s <= 2; s++) {
            const stripe = new THREE.Mesh(
              new THREE.PlaneGeometry(0.55, 1.15),
              crosswalkMat
            );
            stripe.rotation.x = -Math.PI / 2;
            stripe.position.set(ns.centerCoord + s * 1.1, -0.011, cz);
            areaGroup.add(stripe);
          }
        }
      }
    }

    // 3. Stone-Paved City Block Plazas & Sidewalk Islands inside Non-Road Blocks
    const blockPads: { x: number; z: number; w: number; d: number }[] = [
      // Mid Tier Blocks (between Khaja Marg z=-1.5 and Patan Durbar Rd z=14.6)
      { x: -34.0, z: 6.55, w: 17.2, d: 16.1 },
      { x: 0.0, z: 9.0, w: 37.2, d: 11.2 }, // Behind Khaja Ghar & side shops down to Patan Durbar Rd
      { x: 34.0, z: 6.55, w: 17.2, d: 16.1 },
      // South Tier Blocks (between Patan Durbar Rd z=21.4 and Ring Rd z=34.6)
      { x: -34.0, z: 28.0, w: 17.2, d: 13.2 },
      { x: 0.0, z: 28.0, w: 37.2, d: 13.2 },
      { x: 34.0, z: 28.0, w: 17.2, d: 13.2 },
      // Outer District Sidewalk Borders
      { x: -51.6, z: 16.3, w: 4.4, d: 56.0 },
      { x: 51.6, z: 16.3, w: 4.4, d: 56.0 },
      { x: 0.0, z: 43.3, w: 108.0, d: 3.8 },
    ];
    for (const pad of blockPads) {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(pad.w, 0.08, pad.d),
        plazaMat
      );
      base.position.set(pad.x, -0.04, pad.z);
      base.receiveShadow = !this.isSoftwareGl;
      areaGroup.add(base);

      // Subtle border curbs on South-facing edge
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(pad.w + 0.12, 0.04, 0.16),
        curbMat
      );
      trim.position.set(pad.x, 0.005, pad.z + pad.d * 0.5);
      areaGroup.add(trim);
    }

    // 4. All 17 Named Kathmandu Area Buildings (Bricks, Jhingati Roofs, Ankhijhya Windows, Signboards)
    const winTex = makeNewariWindowTexture(this.maxAniso);
    const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.52 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });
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
      bGroup.add(body);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.74, 1.0, 4),
        roofMat
      );
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(b.w / Math.max(b.w, b.d), 1, (b.d / Math.max(b.w, b.d)) * 0.88);
      roof.position.set(0, b.h + 0.48, 0);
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

      this.enableShadows(bGroup);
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
    this.enableShadows(chautariGroup);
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
    this.enableShadows(depotGroup);
    areaGroup.add(depotGroup);

    // 6. Neighborhood Block Trees & Brass Streetlamps
    const districtTrees: [number, number, 'peepal' | 'blossom'][] = [
      [-17.2, 2.0, 'peepal'],
      [17.2, 2.0, 'blossom'],
      [-26.6, 13.0, 'blossom'],
      [26.6, 13.0, 'peepal'],
      [-17.4, 22.8, 'peepal'],
      [17.4, 22.8, 'blossom'],
      [-43.0, 24.5, 'blossom'],
      [43.0, 24.5, 'peepal'],
    ];
    for (const [tx, tz, variant] of districtTrees) {
      const { group: t } = createRealisticTree(variant, true, this.maxAniso);
      t.position.set(tx, 0, tz);
      t.scale.setScalar(1.0);
      this.enableShadows(t);
      areaGroup.add(t);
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
    ];
    for (const [lx, lz] of lampCoords) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 8), lampPoleMat);
      pole.position.set(lx, 2.1, lz);
      areaGroup.add(pole);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lampBulbMat);
      globe.position.set(lx, 4.25, lz);
      areaGroup.add(globe);
    }

    // 7. Extra Parked Vehicles Across the District (Scooter, Bike, Tempo, Sajha Bus)
    this.spawnStaticVehicle('parked_bakery_scooter', 'scooter', -31.5, -1.0, 0.15);
    this.spawnStaticVehicle('parked_boudha_bike', 'motorbike', 25.8, 7.2, -Math.PI / 2);
    this.spawnStaticVehicle('parked_chowk_tempo', 'safa_tempo', -7.5, 22.0, 0.08);
    this.spawnStaticVehicle('parked_depot_bus', 'sajha_bus', 34.0, 32.2, 0.0);

    // 8. Live Cruising Traffic Across South & Cross-Street Avenues
    this.spawnAreaTrafficVehicle('traffic_patan_tempo', 'safa_tempo', 'x', -24, 19.6, 3.2, -52, 52);
    this.spawnAreaTrafficVehicle('traffic_patan_bike', 'motorbike', 'x', 22, 16.4, -3.5, -52, 52);
    this.spawnAreaTrafficVehicle('traffic_ring_scooter', 'scooter', 'x', -14, 39.6, 2.9, -52, 52);
    this.spawnAreaTrafficVehicle('traffic_ring_bus', 'sajha_bus', 'x', 26, 36.4, -2.5, -52, 52);
    this.spawnAreaTrafficVehicle('traffic_basantapur_bike', 'motorbike', 'z', -23.4, 8.0, 3.3, -7.5, 40.5);
    this.spawnAreaTrafficVehicle('traffic_boudha_scooter', 'scooter', 'z', 23.4, 24.0, -2.8, -7.5, 40.5);

    // 9. Extra District Sidewalk Pedestrians
    this.spawnPatrolNpc('dist_ped_0', 'college_didi', -12.0, 13.8, 'x', -18, 18, 1.0, 0.5);
    this.spawnPatrolNpc('dist_ped_1', 'local_sahuji', 10.5, 22.0, 'x', -18, 18, -0.95, 1.4);
    this.spawnPatrolNpc('dist_ped_2', 'doctor_didi', -34.0, 13.8, 'x', -41.5, -26.5, 1.05, 2.1);
    this.spawnPatrolNpc('dist_ped_3', 'mountain_trekker', 34.0, 13.8, 'x', 26.5, 41.5, -0.95, 3.0);
    this.spawnPatrolNpc('dist_ped_4', 'festive_aama', -18.2, 6.0, 'z', 2.0, 13.5, 0.9, 1.1);
    this.spawnPatrolNpc('dist_ped_5', 'sarangi_artist', 18.2, 29.0, 'z', 22.5, 33.8, -0.95, 2.4);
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

  public setMode(nextMode: PlayMode): PlayMode {
    if (nextMode === this.mode) return this.mode;
    this.mode = nextMode;

    if (nextMode === 'street') {
      // Show hero outside through the carved left Khaja Ghar doorway onto courtyard sidewalk
      this.heroRig.group.visible = true;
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
      this.heroRig.group.visible = false;
      if (this.drivingVehicle) {
        this.drivingVehicle.state = 'parked';
        this.drivingVehicle.speed = 0;
        this.drivingVehicle.roll = 0;
        this.drivingVehicle.group.rotation.x = 0;
        this.drivingVehicle = null;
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
    if (this.mode !== 'street' || this.drivingVehicle || this.respawnLockTimer > 0) return;
    if (this.punchCooldown > 0) return;

    this.punchStep = (this.punchStep + 1) % 3;
    this.punchTimer = 0.28;
    this.punchCooldown = 0.3;
    this.punchHitApplied = false;
  }

  public triggerHorn() {
    if (this.mode !== 'street' || !this.drivingVehicle) return;
    nepaliAudio.playVehicleHorn(this.drivingVehicle.kind);

    for (const npc of this.npcs) {
      if (!npc.visible || npc.koTimer > 0) continue;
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
    if (this.mode !== 'street' || this.respawnLockTimer > 0) return;

    if (this.drivingVehicle) {
      if (this.drivingVehicle.id === vehicleId) {
        this.triggerVehicleAction();
      }
      return;
    }

    const target = this.vehicles.find((v) => v.id === vehicleId && v.state !== 'player');
    if (!target) return;

    const edgeDist = this.getVehicleEdgeDistance(target, this.heroX, this.heroZ);
    if (edgeDist > 5.5) {
      this.pushEvent(`🏃‍♂️ ${this.labelForVehicle(target.kind)} ko najik jaanu hos!`);
      return;
    }

    this.triggerVehicleAction(target);
  }

  public triggerVehicleAction(explicitTarget?: ManagedVehicle) {
    if (this.mode !== 'street' || this.respawnLockTimer > 0) return;

    if (this.drivingVehicle) {
      const v = this.drivingVehicle;
      v.state = 'parked';
      v.speed = 0;
      v.roll = 0;
      v.group.rotation.x = 0;
      const sideOffset = v.halfWid + 0.55;
      const exitX = v.x - Math.sin(v.rotY) * sideOffset;
      const exitZ = v.z - Math.cos(v.rotY) * sideOffset;
      const resolved = this.resolveHeroCollision(exitX, exitZ);
      this.heroX = resolved.x;
      this.heroZ = resolved.z;
      this.heroY = getSurfaceHeight(this.heroX, this.heroZ);
      this.heroRotY = clampAngle(v.rotY + Math.PI / 2);
      this.drivingVehicle = null;
      this.emitHud(true);
      return;
    }

    const target = explicitTarget ?? this.findNearestVehicle(3.6);
    if (!target) {
      this.pushEvent('🚗 Gaadi ko najik jaanu hos! (Walk closer)');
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
      this.pushEvent(`🏍️ Mounted ${this.labelForVehicle(target.kind)}`);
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
    slot.stunTimer = 0.9;
    slot.koTimer = 0;
    slot.angryTimer = 14.0;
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
    this.wantedDecayTimer = 11.0;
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

  private getVehicleEdgeDistance(v: ManagedVehicle, px: number, pz: number): number {
    const dx = px - v.x;
    const dz = pz - v.z;
    const cosR = Math.cos(v.rotY);
    const sinR = Math.sin(v.rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    const ex = Math.max(0, Math.abs(lx) - v.halfLen);
    const ez = Math.max(0, Math.abs(lz) - v.halfWid);
    return Math.hypot(ex, ez);
  }

  private findNearestVehicle(maxEdgeDist: number): ManagedVehicle | null {
    let best: ManagedVehicle | null = null;
    let bestDist = maxEdgeDist;
    for (const v of this.vehicles) {
      if (v.state === 'player') continue;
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
      if (v === this.drivingVehicle) continue;
      const dx = x - v.x;
      const dz = z - v.z;
      const cosR = Math.cos(v.rotY);
      const sinR = Math.sin(v.rotY);
      const localX = dx * cosR - dz * sinR;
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
        x = v.x + adjLX * cosR + adjLZ * sinR;
        z = v.z - adjLX * sinR + adjLZ * cosR;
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
          npc.fallTimer <= 0 &&
          npc.bumpCooldown <= 0 &&
          (heroSpeed > 0.35 || Math.abs(npc.baseSpeed) > 0.2)
        ) {
          npc.bumpCooldown = 0.85;
          npc.bumpCount += 1;
          const isHardBump = heroSpeed > 3.1 || npc.bumpCount >= 2;
          const impulse = isHardBump ? 4.4 : 2.6;

          npc.vx = -nxDir * impulse;
          npc.vz = -nzDir * impulse;
          npc.rotY = Math.atan2(nxDir, nzDir);
          npc.angryTimer = 16.0;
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
    let z = THREE.MathUtils.clamp(nz, -9.2, STREET_WORLD_BOUNDS.maxZ - pad);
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

    // Prevent driving through district buildings & Chowk monuments
    const pushed = this.pushOutOfBuildingObstacles(x, z, pad, pad);
    if (pushed.hit) {
      x = pushed.x;
      z = pushed.z;
      hitWall = true;
    }

    return { x, z, hitWall };
  }

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    orbitTarget: THREE.Vector3
  ) {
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

    // 1. Update All Vehicles (Traffic AI + Player Driving)
    this.updateVehicles(dt);

    // 2. Update Hero Locomotion / Driving Pose / Brawl Attacks
    if (this.mode === 'shop') {
      this.updateHeroInShop(dt);
      this.nearbyVehicle = null;
    } else {
      this.updateHeroOnStreet(dt);
      this.nearbyVehicle = this.drivingVehicle ? null : this.findNearestVehicle(3.6);

      // Update 3rd-person Vice City Follow Camera
      const focusX = this.drivingVehicle ? this.drivingVehicle.x : this.heroX;
      const focusZ = this.drivingVehicle ? this.drivingVehicle.z : this.heroZ;
      const focusY = (this.drivingVehicle ? 1.18 : 1.38) + this.heroY;
      const speedDistBoost = this.drivingVehicle
        ? Math.min(2.4, Math.abs(this.drivingVehicle.speed) * 0.18)
        : 0;
      const dist = this.cameraDist + speedDistBoost;

      if (this.drivingVehicle && Math.abs(this.drivingVehicle.speed) > 1.2) {
        const desiredCamYaw = clampAngle(this.drivingVehicle.rotY + Math.PI / 2);
        const diff = clampAngle(desiredCamYaw - this.cameraYaw);
        this.cameraYaw = clampAngle(this.cameraYaw + diff * Math.min(1, dt * 3.2));
      }

      const horizDist = Math.cos(this.cameraPitch) * dist;
      const camX = focusX - Math.sin(this.cameraYaw) * horizDist;
      const camZ = focusZ - Math.cos(this.cameraYaw) * horizDist;
      const camY = focusY + Math.sin(this.cameraPitch) * dist + 0.35;

      _camTargetGoal.set(focusX, focusY, focusZ);
      _camGoal.set(camX, Math.max(0.85, camY), camZ);
      orbitTarget.lerp(_camTargetGoal, Math.min(1, dt * 11));
      camera.position.lerp(_camGoal, Math.min(1, dt * 9.5));
      camera.lookAt(orbitTarget);
    }

    // 3. Update Street NPCs
    this.updateNpcs(dt);

    // 4. Throttled HUD sync
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private updateHeroInShop(_dt: number) {
    this.heroRig.group.visible = false;
  }

  private updateHeroOnStreet(dt: number) {
    this.heroRig.group.visible = true;
    if (this.punchCooldown > 0) this.punchCooldown = Math.max(0, this.punchCooldown - dt);
    if (this.punchTimer > 0) this.punchTimer = Math.max(0, this.punchTimer - dt);

    if (this.drivingVehicle) {
      const v = this.drivingVehicle;
      const cosR = Math.cos(v.rotY);
      const sinR = Math.sin(v.rotY);
      const worldX = v.x + cosR * v.driverSeat.x + sinR * v.driverSeat.z;
      const worldZ = v.z - sinR * v.driverSeat.x + cosR * v.driverSeat.z;

      this.heroX = worldX;
      this.heroZ = worldZ;
      this.heroY = v.group.position.y + v.driverSeat.y - 0.68;
      this.heroRig.group.position.set(this.heroX, this.heroY, this.heroZ);
      this.heroRig.group.rotation.set(0, v.rotY + Math.PI / 2, 0);
      this.heroRig.bodyPivot.position.y = 0;

      if (v.driverSeat.pose === 'bike') {
        this.heroRig.helmet.visible = true;
        this.heroRig.topi.visible = false;
        this.heroRig.torsoPivot.rotation.set(0.24, 0, v.roll * 0.45);
        this.heroRig.leftLeg.rotation.set(-0.85, 0, 0.16);
        this.heroRig.rightLeg.rotation.set(-0.85, 0, -0.16);
        this.heroRig.leftArm.rotation.set(-1.12, 0, 0.15);
        this.heroRig.rightArm.rotation.set(-1.12, 0, -0.15);
        this.heroRig.leftForearm.rotation.set(-0.32, 0, 0);
        this.heroRig.rightForearm.rotation.set(-0.32, 0, 0);
      } else {
        this.heroRig.helmet.visible = false;
        this.heroRig.topi.visible = true;
        this.heroRig.torsoPivot.rotation.set(0.08, 0, 0);
        this.heroRig.leftLeg.rotation.set(-1.2, 0, 0.1);
        this.heroRig.rightLeg.rotation.set(-1.2, 0, -0.1);
        this.heroRig.leftArm.rotation.set(-0.98, 0, 0.12);
        this.heroRig.rightArm.rotation.set(-0.98, 0, -0.12);
        this.heroRig.leftForearm.rotation.set(-0.42, 0, 0);
        this.heroRig.rightForearm.rotation.set(-0.42, 0, 0);
      }
      return;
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
      if (!npc.visible || npc.koTimer > 0) continue;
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

      npc.hp -= damage;
      npc.vx = pushDirX * impulse;
      npc.vz = pushDirZ * impulse;
      npc.stunTimer = isHeavy ? 0.85 : 0.48;
      npc.angryTimer = 14.0;
      this.comboHits += 1;
      this.comboResetTimer = 3.2;

      this.spawnImpactBurst(npc.x, npc.y + 1.15, npc.z);
      nepaliAudio.playPunchHit(isHeavy);

      if (npc.hp <= 0) {
        npc.koTimer = 6.5;
        npc.angryTimer = 0;
        if (!npc.payoutAwarded) {
          npc.payoutAwarded = true;
          const bonus = isHeavy ? 75 : 50;
          this.callbacks.onCashEarned(bonus, 'Street Brawl KO');
          this.bumpWanted(1);
          this.pushEvent(`💥 K.O.! +Rs ${bonus}`);
          nepaliAudio.playCoinEarned(bonus);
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

  private updateVehicles(dt: number) {
    for (const v of this.vehicles) {
      if (v.state === 'traffic') {
        let blockedByHero = false;
        if (this.mode === 'street' && !this.drivingVehicle) {
          const edgeDist = this.getVehicleEdgeDistance(v, this.heroX, this.heroZ);
          if (edgeDist < 2.8) {
            blockedByHero = true;
          } else if (v.trafficAxis === 'x') {
            const dz = Math.abs(this.heroZ - v.z);
            const ahead = (this.heroX - v.x) * Math.sign(v.baseSpeed);
            if (dz < v.halfWid + 1.2 && ahead > 0 && ahead < v.halfLen + 4.5) {
              blockedByHero = true;
            }
          } else {
            const dx = Math.abs(this.heroX - v.x);
            const ahead = (this.heroZ - v.z) * Math.sign(v.baseSpeed);
            if (dx < v.halfWid + 1.2 && ahead > 0 && ahead < v.halfLen + 4.5) {
              blockedByHero = true;
            }
          }
        }
        const targetSpd = blockedByHero ? 0 : v.baseSpeed;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, blockedByHero ? 10.5 : 4.5, dt);

        if (v.trafficAxis === 'x') {
          v.x += v.speed * dt;
          if (v.baseSpeed > 0 && v.x > v.trafficMax) v.x = v.trafficMin;
          if (v.baseSpeed < 0 && v.x < v.trafficMin) v.x = v.trafficMax;
          v.z = v.laneCoord;
          v.rotY = v.baseSpeed >= 0 ? 0 : Math.PI;
          v.group.position.set(v.x, Math.abs(Math.sin(v.x * 1.15)) * 0.007, v.z);
        } else {
          v.z += v.speed * dt;
          if (v.baseSpeed > 0 && v.z > v.trafficMax) v.z = v.trafficMin;
          if (v.baseSpeed < 0 && v.z < v.trafficMin) v.z = v.trafficMax;
          v.x = v.laneCoord;
          v.rotY = v.baseSpeed >= 0 ? -Math.PI / 2 : Math.PI / 2;
          v.group.position.set(v.x, Math.abs(Math.sin(v.z * 1.15)) * 0.007, v.z);
        }
        v.group.rotation.set(0, v.rotY, 0);
      } else if (v.state === 'player') {
        const throttle = this.inputY;
        const steer = this.inputX;

        if (throttle > 0.05) {
          v.speed = Math.min(v.maxSpeed, v.speed + v.accel * throttle * dt);
        } else if (throttle < -0.05) {
          if (v.speed > 0.5) {
            v.speed = Math.max(0, v.speed - v.accel * 1.8 * dt);
          } else {
            v.speed = Math.max(-v.reverseSpeed, v.speed + v.accel * 0.7 * throttle * dt);
          }
        } else {
          v.speed *= Math.max(0, 1 - dt * 2.4);
          if (Math.abs(v.speed) < 0.05) v.speed = 0;
        }

        const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 2.2, 0.25, 1.0);
        const revSign = v.speed >= -0.05 ? 1 : -1;
        if (Math.abs(v.speed) > 0.18 && Math.abs(steer) > 0.05) {
          v.rotY = clampAngle(v.rotY - steer * v.turnRate * speedFactor * revSign * dt);
        }

        const fwdX = Math.cos(v.rotY);
        const fwdZ = -Math.sin(v.rotY);
        const nextX = v.x + fwdX * v.speed * dt;
        const nextZ = v.z + fwdZ * v.speed * dt;
        const resolved = this.resolveVehicleCollision(v, nextX, nextZ);
        v.x = resolved.x;
        v.z = resolved.z;
        if (resolved.hitWall) {
          v.speed *= -0.25;
        }

        const targetRoll =
          v.kind === 'scooter' || v.kind === 'motorbike'
            ? -steer * THREE.MathUtils.clamp(v.speed / v.maxSpeed, 0, 1) * 0.26
            : -steer * THREE.MathUtils.clamp(v.speed / v.maxSpeed, 0, 1) * 0.05;
        v.roll = THREE.MathUtils.damp(v.roll, targetRoll, 9, dt);

        const bounce =
          Math.abs(Math.sin(performance.now() * 0.012)) *
          Math.min(0.015, Math.abs(v.speed) * 0.002);
        v.group.position.set(v.x, bounce, v.z);
        v.group.rotation.set(v.roll, v.rotY, 0);

        if (Math.abs(v.speed) > 0.35) {
          const cosR = Math.cos(v.rotY);
          const sinR = Math.sin(v.rotY);
          for (const npc of this.npcs) {
            if (!npc.visible || npc.koTimer > 0) continue;
            const dx = npc.x - v.x;
            const dz = npc.z - v.z;
            const localX = dx * cosR - dz * sinR;
            const localZ = dx * sinR + dz * cosR;
            if (Math.abs(localX) < v.halfLen + 0.34 && Math.abs(localZ) < v.halfWid + 0.36) {
              const len = Math.max(0.1, Math.hypot(dx, dz));
              const pushX = dx / len;
              const pushZ = dz / len;
              if (Math.abs(v.speed) > 3.2) {
                npc.vx = pushX * 6.5;
                npc.vz = pushZ * 6.5;
                npc.hp -= 65;
                npc.koTimer = 6.5;
                npc.stunTimer = 1.0;
                if (!npc.payoutAwarded) {
                  npc.payoutAwarded = true;
                  this.callbacks.onCashEarned(35, 'Vice City Street Bump');
                  this.bumpWanted(1);
                  this.pushEvent('💥 Smash! +Rs 35');
                }
                this.spawnImpactBurst(npc.x, npc.y + 1.0, npc.z);
                nepaliAudio.playPunchHit(true);
              } else if (npc.fallTimer <= 0 && npc.bumpCooldown <= 0) {
                npc.bumpCooldown = 1.0;
                npc.x += pushX * 0.45;
                npc.z += pushZ * 0.45;
                npc.vx = pushX * 4.0;
                npc.vz = pushZ * 4.0;
                npc.fallTimer = 1.35;
                npc.angryTimer = 15.0;
                this.spawnImpactBurst(npc.x, npc.y + 0.9, npc.z);
                nepaliAudio.playPunchHit(false);
                this.speakConfrontationLine();
                this.pushEvent('😤 Gaadi le thokyo! Neu khojyo!');
              }
            }
          }
        }
      } else {
        v.group.position.set(v.x, 0, v.z);
        v.group.rotation.set(0, v.rotY, 0);
      }

      if (Math.abs(v.speed) > 0.02) {
        const distMoved = v.speed * dt;
        for (const wheel of v.wheels) {
          const r = (wheel.userData.wheelRadius as number) || 0.22;
          wheel.rotation.z -= distMoved / r;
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

        if (npc.koTimer <= 0) {
          if (npc.isEjectedTemp) {
            npc.visible = false;
            npc.rig.group.visible = false;
          } else {
            npc.hp = npc.maxHp;
            npc.bumpCount = 0;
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

      if (npc.angryTimer > 0 && this.mode === 'street' && !this.drivingVehicle) {
        npc.angryTimer -= dt;
        if (npc.attackCooldown > 0) npc.attackCooldown -= dt;
        if (npc.swingTimer > 0) npc.swingTimer -= dt;

        const dx = this.heroX - npc.x;
        const dz = this.heroZ - npc.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 12.5) {
          npc.rotY = Math.atan2(dx, dz);
          if (dist > 0.98) {
            const chaseSpd = 2.65;
            const p = this.clampPersonToDistrict(
              npc.x + (dx / dist) * chaseSpd * dt,
              npc.z + (dz / dist) * chaseSpd * dt
            );
            npc.x = p.x;
            npc.z = p.z;
            npc.stridePhase += chaseSpd * dt * 5.2;
          } else if (npc.attackCooldown <= 0) {
            npc.attackCooldown = 1.18;
            npc.swingTimer = 0.25;
            this.damageHero(10, npc.x, npc.z);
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
        }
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
      if (!a.visible || a.koTimer > 0 || a.fallTimer > 0) continue;

      if (this.mode === 'street' && !this.drivingVehicle) {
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

          if (a.bumpCooldown <= 0 && a.angryTimer <= 0) {
            a.bumpCooldown = 1.1;
            a.bumpCount += 1;
            a.vx = nx * 2.3;
            a.vz = nz * 2.3;
            a.stunTimer = 0.45;
            a.angryTimer = 12.0;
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
        if (!b.visible || b.koTimer > 0 || b.fallTimer > 0) continue;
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
    if (this.respawnLockTimer > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.heroHurtFlash = 0.3;
    if (attackerX !== undefined && attackerZ !== undefined) {
      const dx = this.heroX - attackerX;
      const dz = this.heroZ - attackerZ;
      const dist = Math.max(0.1, Math.hypot(dx, dz));
      this.heroVx = (dx / dist) * 3.1;
      this.heroVz = (dz / dist) * 3.1;
    }
    nepaliAudio.playPunchHit(false);
    this.spawnImpactBurst(this.heroX, this.heroY + 1.2, this.heroZ);

    if (this.hp <= 0) {
      this.hp = this.maxHp;
      this.wantedStars = 0;
      this.respawnLockTimer = 1.2;
      this.pushEvent('🏥 Wasted — Back at Khaja Ghar!');
      this.setMode('shop');
    } else {
      this.emitHud(true);
    }
  }

  public isNearShopDoor(): boolean {
    if (this.mode !== 'street' || this.drivingVehicle) return false;
    return (
      (this.heroX > -4.6 && this.heroX < -2.3 && this.heroZ > 0.0 && this.heroZ < 2.4) ||
      (Math.abs(this.heroX) < 3.2 && this.heroZ > -0.7 && this.heroZ < 0.7)
    );
  }

  public getSnapshot(): StreetHudSnapshot {
    const vehiclesRadar = this.vehicles.map((v) => ({
      x: Math.round(v.x * 10) / 10,
      z: Math.round(v.z * 10) / 10,
      kind: v.kind,
      isPlayer: v.state === 'player',
    }));
    const npcsRadar = this.npcs
      .filter((n) => n.visible && n.koTimer <= 0)
      .map((n) => ({
        x: Math.round(n.x * 10) / 10,
        z: Math.round(n.z * 10) / 10,
        angry: n.angryTimer > 0,
      }));

    return {
      mode: this.mode,
      hp: this.hp,
      maxHp: this.maxHp,
      wantedStars: this.wantedStars,
      isDriving: Boolean(this.drivingVehicle),
      drivingVehicle: this.drivingVehicle?.kind ?? null,
      nearbyVehicle: this.nearbyVehicle?.kind ?? null,
      canEnterShop: this.isNearShopDoor(),
      comboHits: this.comboHits,
      speedKmh: this.drivingVehicle ? Math.round(Math.abs(this.drivingVehicle.speed) * 6.4) : 0,
      eventText: this.eventText,
      eventId: this.eventSeq,
      streetName: getStreetNameAt(this.heroX, this.heroZ),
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
    const key = `${snap.mode}|${snap.hp}|${snap.wantedStars}|${snap.drivingVehicle}|${snap.nearbyVehicle}|${snap.canEnterShop}|${snap.comboHits}|${snap.speedKmh}|${snap.eventId}|${snap.streetName}${posKey}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.callbacks.onHudUpdate(snap);
  }

  public dispose() {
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
