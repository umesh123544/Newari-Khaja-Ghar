import * as THREE from 'three';
import type { AreaBankSpec } from './streetAreaConfig';
import {
  makeBankMarbleFloorTexture,
  makeBanknoteStrapSideTexture,
  makeCarvedStoneTexture,
  makeMoneySackTexture,
  makeNepaliBanknoteTexture,
  makeSignTexture,
  makeVaultSteelTexture,
} from './textures';
import { createBankStaffRig, type BankStaffRig } from './models';

export type BankLootZoneKind = 'vault' | 'teller' | 'atm' | 'crate';

export interface BankInteractInfo {
  bankId: string;
  bankName: string;
  zone: BankLootZoneKind;
  payout: number;
  ready: boolean;
  cooldownSec: number;
}

export interface BankLocalRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const BANK_HALF_W = 4.4;
export const BANK_HALF_D = 3.1;
export const BANK_FLOOR_Y = 0.16;

// Clean bank-local collision AABBs (origin at bank center, +Z is front portico entrance)
export const BANK_LOCAL_COLLIDERS: BankLocalRect[] = [
  // Back armored wall (lz = -3.1..-2.86)
  { minX: -4.45, maxX: 4.45, minZ: -3.12, maxZ: -2.84 },
  // Left side wall (lx = -4.45..-4.16)
  { minX: -4.45, maxX: -4.16, minZ: -3.12, maxZ: 3.12 },
  // Right side wall (lx = 4.16..4.45)
  { minX: 4.16, maxX: 4.45, minZ: -3.12, maxZ: 3.12 },
  // Front wall left & right piers (leaving wide 2.3m entrance doorway lx = -1.15..1.15)
  { minX: -4.45, maxX: -1.16, minZ: 2.84, maxZ: 3.12 },
  { minX: 1.16, maxX: 4.45, minZ: 2.84, maxZ: 3.12 },
  // Front portico columns (4 pillars)
  { minX: -4.08, maxX: -3.62, minZ: 3.12, maxZ: 3.52 },
  { minX: -1.78, maxX: -1.32, minZ: 3.12, maxZ: 3.52 },
  { minX: 1.32, maxX: 1.78, minZ: 3.12, maxZ: 3.52 },
  { minX: 3.62, maxX: 4.08, minZ: 3.12, maxZ: 3.52 },
  // Exterior ATM Kiosk (front left porch) & Cash Delivery Trolley (front right porch)
  { minX: -3.48, maxX: -2.48, minZ: 3.1, maxZ: 3.72 },
  { minX: 2.48, maxX: 3.52, minZ: 3.1, maxZ: 3.72 },
  // Interior Cash / Teller Counters (left & right, shifted slightly forward so staff stand cleanly at lz = 0.08)
  { minX: -4.16, maxX: -1.32, minZ: 0.30, maxZ: 0.94 },
  { minX: 1.32, maxX: 4.16, minZ: 0.30, maxZ: 0.94 },
  // Lobby Customer Service / Manager Podium (left front corner)
  { minX: -3.92, maxX: -3.05, minZ: 1.98, maxZ: 2.68 },
  // Steel Vault Partition Wall (leaving 2.1m vault doorway lx = -1.05..1.05)
  { minX: -4.2, maxX: -1.06, minZ: -0.52, maxZ: -0.18 },
  { minX: 1.06, maxX: 4.2, minZ: -0.52, maxZ: -0.18 },
  // Vault Cash Table & Side Gold/Money Racks
  { minX: -0.88, maxX: 0.88, minZ: -2.18, maxZ: -1.32 },
  { minX: -3.45, maxX: -1.95, minZ: -2.84, maxZ: -2.02 },
  { minX: 1.95, maxX: 3.45, minZ: -2.84, maxZ: -2.02 },
];

export const BANK_LOOT_PAYOUT: Record<BankLootZoneKind, number> = {
  vault: 25000,
  teller: 6500,
  crate: 3500,
  atm: 2500,
};

export const BANK_LOOT_RESTOCK_SEC = 45;

export interface ManagedBankZoneState {
  kind: BankLootZoneKind;
  localX: number;
  localZ: number;
  radius: number;
  payout: number;
  lootGroup: THREE.Group;
  cooldownTimer: number;
  visualScale: number;
}

export interface ManagedBankInstance {
  spec: AreaBankSpec;
  group: THREE.Group;
  cutawayGroup: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  vaultWheelPivot: THREE.Group;
  alarmDomeMat: THREE.MeshStandardMaterial;
  alarmLight: THREE.PointLight | null;
  vaultLight: THREE.PointLight | null;
  doorOpenProgress: number;
  alarmTimer: number;
  groundY: number;
  zones: ManagedBankZoneState[];
  heroInside: boolean;
  update: (elapsed: number, dt: number, heroX: number, heroZ: number) => void;
  resetLoot: () => void;
  dispose: () => void;
}

export function worldToBankLocal(
  spec: AreaBankSpec,
  wx: number,
  wz: number
): { lx: number; lz: number } {
  const dx = wx - spec.centerX;
  const dz = wz - spec.centerZ;
  const cos = Math.cos(spec.rotY);
  const sin = Math.sin(spec.rotY);
  return {
    lx: dx * cos - dz * sin,
    lz: dx * sin + dz * cos,
  };
}

export function bankLocalToWorld(
  spec: AreaBankSpec,
  lx: number,
  lz: number
): { x: number; z: number } {
  const cos = Math.cos(spec.rotY);
  const sin = Math.sin(spec.rotY);
  return {
    x: spec.centerX + lx * cos + lz * sin,
    z: spec.centerZ - lx * sin + lz * cos,
  };
}

export function isPointInsideBank(
  spec: AreaBankSpec,
  wx: number,
  wz: number,
  margin = 0.08
): boolean {
  const { lx, lz } = worldToBankLocal(spec, wx, wz);
  return (
    Math.abs(lx) <= BANK_HALF_W - margin &&
    Math.abs(lz) <= BANK_HALF_D - margin
  );
}

export function resolveBankPersonCollision(
  spec: AreaBankSpec,
  wx: number,
  wz: number,
  radius: number
): { x: number; z: number; hit: boolean } {
  const local = worldToBankLocal(spec, wx, wz);
  let lx = local.lx;
  let lz = local.lz;
  if (Math.abs(lx) > BANK_HALF_W + 1.2 || Math.abs(lz) > BANK_HALF_D + 1.5) {
    return { x: wx, z: wz, hit: false };
  }

  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < BANK_LOCAL_COLLIDERS.length; i++) {
      const r = BANK_LOCAL_COLLIDERS[i];
      const minX = r.minX - radius;
      const maxX = r.maxX + radius;
      const minZ = r.minZ - radius;
      const maxZ = r.maxZ + radius;
      if (lx > minX && lx < maxX && lz > minZ && lz < maxZ) {
        hit = true;
        const dL = lx - minX;
        const dR = maxX - lx;
        const dN = lz - minZ;
        const dS = maxZ - lz;
        const m = Math.min(dL, dR, dN, dS);
        if (m === dL) lx = minX;
        else if (m === dR) lx = maxX;
        else if (m === dN) lz = minZ;
        else lz = maxZ;
      }
    }
  }
  if (!hit) return { x: wx, z: wz, hit: false };
  const world = bankLocalToWorld(spec, lx, lz);
  return { x: world.x, z: world.z, hit: true };
}

interface SharedBankMaterials {
  brickGoldMat: THREE.MeshStandardMaterial;
  sandstoneMat: THREE.MeshStandardMaterial;
  graniteMat: THREE.MeshStandardMaterial;
  marbleFloorMat: THREE.MeshStandardMaterial;
  carpetMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  darkTeakMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  vaultSteelMat: THREE.MeshStandardMaterial;
  vaultDarkSteelMat: THREE.MeshStandardMaterial;
  goldIngotMat: THREE.MeshStandardMaterial;
  goldCoinMat: THREE.MeshStandardMaterial;
  note1000Mat: THREE.MeshStandardMaterial;
  note500Mat: THREE.MeshStandardMaterial;
  stackSide1000Mat: THREE.MeshStandardMaterial;
  stackSide500Mat: THREE.MeshStandardMaterial;
  moneySackMat: THREE.MeshStandardMaterial;
  sackRopeMat: THREE.MeshStandardMaterial;
  redVelvetMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  crateWoodMat: THREE.MeshStandardMaterial;
  atmBodyMat: THREE.MeshStandardMaterial;
  atmScreenMat: THREE.MeshStandardMaterial;
}

export interface BankAssetBundle {
  mats: SharedBankMaterials;
  ingotGeo: THREE.BufferGeometry;
  sackGeo: THREE.BufferGeometry;
  brickStackGeo: THREE.BufferGeometry;
  looseBillGeo: THREE.BufferGeometry;
  coinGeo: THREE.BufferGeometry;
}

export function createSharedBankAssets(maxAniso: number): BankAssetBundle {
  const stoneTex = makeCarvedStoneTexture(maxAniso);
  stoneTex.repeat.set(3, 1.5);
  const marbleTex = makeBankMarbleFloorTexture(maxAniso);
  const vaultTex = makeVaultSteelTexture(maxAniso);
  const note1000Tex = makeNepaliBanknoteTexture(1000, maxAniso);
  const note500Tex = makeNepaliBanknoteTexture(500, maxAniso);
  const side1000Tex = makeBanknoteStrapSideTexture('#f3e8ff', '#991b1b', maxAniso);
  const side500Tex = makeBanknoteStrapSideTexture('#fef3c7', '#15803d', maxAniso);
  const sackTex = makeMoneySackTexture(maxAniso);

  // Extruded beveled trapezoidal gold bullion ingot
  const ingotShape = new THREE.Shape();
  ingotShape.moveTo(-0.072, -0.028);
  ingotShape.lineTo(0.072, -0.028);
  ingotShape.lineTo(0.052, 0.032);
  ingotShape.lineTo(-0.052, 0.032);
  ingotShape.closePath();
  const ingotGeo = new THREE.ExtrudeGeometry(ingotShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  ingotGeo.center();

  // LatheGeometry bulging money sack profile
  const sackPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.015),
    new THREE.Vector2(0.22, 0.12),
    new THREE.Vector2(0.2, 0.26),
    new THREE.Vector2(0.1, 0.36),
    new THREE.Vector2(0.068, 0.41),
    new THREE.Vector2(0.11, 0.49),
    new THREE.Vector2(0.03, 0.52),
    new THREE.Vector2(0.0, 0.48),
  ];
  const sackGeo = new THREE.LatheGeometry(sackPts, 14);

  const brickStackGeo = new THREE.BoxGeometry(0.26, 0.095, 0.13);
  const looseBillGeo = new THREE.PlaneGeometry(0.18, 0.09);
  looseBillGeo.rotateX(-Math.PI / 2);
  const coinGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.014, 12);

  return {
    ingotGeo,
    sackGeo,
    brickStackGeo,
    looseBillGeo,
    coinGeo,
    mats: {
      brickGoldMat: new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.62 }),
      sandstoneMat: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.78 }),
      graniteMat: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72 }),
      marbleFloorMat: new THREE.MeshStandardMaterial({
        map: marbleTex,
        roughness: 0.28,
        metalness: 0.08,
      }),
      carpetMat: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.88 }),
      brassMat: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        metalness: 0.85,
        roughness: 0.24,
      }),
      darkTeakMat: new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.65 }),
      glassMat: new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.42,
        roughness: 0.12,
        metalness: 0.35,
      }),
      vaultSteelMat: new THREE.MeshStandardMaterial({
        map: vaultTex,
        metalness: 0.78,
        roughness: 0.32,
      }),
      vaultDarkSteelMat: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.82,
        roughness: 0.28,
      }),
      goldIngotMat: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0x78350f,
        emissiveIntensity: 0.18,
        metalness: 0.92,
        roughness: 0.16,
      }),
      goldCoinMat: new THREE.MeshStandardMaterial({
        color: 0xfde047,
        metalness: 0.88,
        roughness: 0.2,
      }),
      note1000Mat: new THREE.MeshStandardMaterial({
        map: note1000Tex,
        roughness: 0.68,
        side: THREE.DoubleSide,
      }),
      note500Mat: new THREE.MeshStandardMaterial({
        map: note500Tex,
        roughness: 0.68,
        side: THREE.DoubleSide,
      }),
      stackSide1000Mat: new THREE.MeshStandardMaterial({
        map: side1000Tex,
        roughness: 0.72,
      }),
      stackSide500Mat: new THREE.MeshStandardMaterial({
        map: side500Tex,
        roughness: 0.72,
      }),
      moneySackMat: new THREE.MeshStandardMaterial({
        map: sackTex,
        roughness: 0.86,
      }),
      sackRopeMat: new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.82,
      }),
      redVelvetMat: new THREE.MeshStandardMaterial({
        color: 0xb91c1c,
        roughness: 0.75,
      }),
      roofTileMat: new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        roughness: 0.58,
        metalness: 0.25,
      }),
      crateWoodMat: new THREE.MeshStandardMaterial({
        color: 0x92400e,
        roughness: 0.84,
      }),
      atmBodyMat: new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.42,
        metalness: 0.55,
      }),
      atmScreenMat: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
    },
  };
}

function createCashBrickMesh(
  assets: BankAssetBundle,
  denom: 1000 | 500
): THREE.Mesh {
  const topMat = denom === 1000 ? assets.mats.note1000Mat : assets.mats.note500Mat;
  const sideMat = denom === 1000 ? assets.mats.stackSide1000Mat : assets.mats.stackSide500Mat;
  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
  return new THREE.Mesh(assets.brickStackGeo, [
    sideMat,
    sideMat,
    topMat,
    topMat,
    sideMat,
    sideMat,
  ]);
}

function createMoneySackMesh(assets: BankAssetBundle): THREE.Group {
  const g = new THREE.Group();
  const bag = new THREE.Mesh(assets.sackGeo, assets.mats.moneySackMat);
  g.add(bag);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 8, 14), assets.mats.sackRopeMat);
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 0.405;
  g.add(rope);
  return g;
}

export function createBankBuilding(
  spec: AreaBankSpec,
  groundY: number,
  maxAniso = 4,
  isSoftwareGl = false,
  sharedAssets?: BankAssetBundle
): ManagedBankInstance {
  const assets = sharedAssets ?? createSharedBankAssets(maxAniso);
  const m = assets.mats;

  const group = new THREE.Group();
  group.position.set(spec.centerX, groundY, spec.centerZ);
  group.rotation.y = spec.rotY;

  const cutawayGroup = new THREE.Group();
  group.add(cutawayGroup);

  // 1. Marble Floor & Granite Foundation Plinth + Front Entrance Steps
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.9, BANK_FLOOR_Y, 6.3), m.graniteMat);
  plinth.position.set(0, BANK_FLOOR_Y * 0.5, 0);
  plinth.receiveShadow = !isSoftwareGl;
  group.add(plinth);

  const floorSlab = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 5.9),
    m.marbleFloorMat
  );
  floorSlab.rotation.x = -Math.PI / 2;
  floorSlab.position.set(0, BANK_FLOOR_Y + 0.004, 0);
  floorSlab.receiveShadow = !isSoftwareGl;
  group.add(floorSlab);

  // Vault Dark Steel Floor Section (lz: -3.0..-0.25)
  const vaultFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.7), m.vaultDarkSteelMat);
  vaultFloor.rotation.x = -Math.PI / 2;
  vaultFloor.position.set(0, BANK_FLOOR_Y + 0.008, -1.62);
  group.add(vaultFloor);

  // Royal Red Carpet Runner from Front Steps to Vault Door
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.014, 3.2), m.carpetMat);
  carpet.position.set(0, BANK_FLOOR_Y + 0.012, 1.45);
  group.add(carpet);

  // Front Granite Entrance Steps (lz: 3.12..3.65)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.08, 0.62), m.graniteMat);
  step1.position.set(0, 0.04, 3.38);
  group.add(step1);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.34), m.graniteMat);
  step2.position.set(0, 0.07, 3.22);
  group.add(step2);

  // 2. Exterior & Interior Lower Walls (Always Visible) + Cutaway Upper Fascia
  const wallH = 3.55;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.8, wallH, 0.24), m.sandstoneMat);
  backWall.position.set(0, BANK_FLOOR_Y + wallH * 0.5, -2.98);
  group.add(backWall);

  // Interior armored steel back vault lining
  const vaultBackLining = new THREE.Mesh(new THREE.BoxGeometry(8.35, 3.1, 0.06), m.vaultSteelMat);
  vaultBackLining.position.set(0, BANK_FLOOR_Y + 1.55, -2.84);
  group.add(vaultBackLining);

  for (const sideX of [-4.28, 4.28]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 6.2), m.sandstoneMat);
    sideWall.position.set(sideX, BANK_FLOOR_Y + wallH * 0.5, 0);
    group.add(sideWall);

    // Side Vault steel plating in back half
    const sideVaultPlate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.1, 2.7), m.vaultSteelMat);
    sideVaultPlate.position.set(sideX + (sideX < 0 ? 0.14 : -0.14), BANK_FLOOR_Y + 1.55, -1.62);
    group.add(sideVaultPlate);

    // Decorative side classical bank window frame
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 1.45), m.glassMat);
    sideWin.position.set(sideX, BANK_FLOOR_Y + 1.65, 1.35);
    group.add(sideWin);
  }

  // Front Entrance Side Walls (lx = -4.4..-1.15 and 1.15..4.4)
  for (const fx of [-2.78, 2.78]) {
    const frontLower = new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.4, 0.24), m.sandstoneMat);
    frontLower.position.set(fx, BANK_FLOOR_Y + 1.2, 2.98);
    group.add(frontLower);

    // Front teller/lobby glass bay windows
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 0.28), m.glassMat);
    frontGlass.position.set(fx, BANK_FLOOR_Y + 1.45, 2.98);
    group.add(frontGlass);
  }

  // Upper Front Wall Header + Neoclassical Pediment + Roof + Grand Signboard (inside cutawayGroup!)
  const upperFrontWall = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.25, 0.24), m.sandstoneMat);
  upperFrontWall.position.set(0, BANK_FLOOR_Y + 3.02, 2.98);
  cutawayGroup.add(upperFrontWall);

  // 4 Classical Fluted Bank Columns along Front Portico (Lower shaft stays, upper capital cuts away cleanly)
  for (const cx of [-3.85, -1.55, 1.55, 3.85]) {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.46), m.graniteMat);
    colBase.position.set(cx, BANK_FLOOR_Y + 0.14, 3.3);
    group.add(colBase);

    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.15, 12), m.brickGoldMat);
    colShaft.position.set(cx, BANK_FLOOR_Y + 1.85, 3.3);
    cutawayGroup.add(colShaft);

    const colCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.46), m.brassMat);
    colCap.position.set(cx, BANK_FLOOR_Y + 3.45, 3.3);
    cutawayGroup.add(colCap);
  }

  // Bank Roof Cornice & Royal Blue-Gold Mansard Roof
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(9.35, 0.34, 6.95), m.sandstoneMat);
  cornice.position.set(0, BANK_FLOOR_Y + 3.72, 0.12);
  cutawayGroup.add(cornice);

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.65, 6.2), m.roofTileMat);
  roofDeck.position.set(0, BANK_FLOOR_Y + 4.18, 0.05);
  cutawayGroup.add(roofDeck);

  // Pediment Crown & Grand Bank Signboard ("नेपाल बैंक · NEPAL BANK")
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.85, 4), m.brassMat);
  pediment.rotation.y = Math.PI / 4;
  pediment.scale.set(2.4, 1, 0.6);
  pediment.position.set(0, BANK_FLOOR_Y + 4.82, 3.25);
  cutawayGroup.add(pediment);

  const bankSignTex = makeSignTexture(
    `🏦 ${spec.nepaliName} · ${spec.name.toUpperCase()}`,
    '#14532d',
    '#fef08a',
    maxAniso
  );
  const bankSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 0.72),
    new THREE.MeshBasicMaterial({ map: bankSignTex })
  );
  bankSign.position.set(0, BANK_FLOOR_Y + 3.22, 3.55);
  cutawayGroup.add(bankSign);

  // 3. Auto-Opening Double Brass & Glass Security Entrance Doors
  const createDoorLeaf = (hingeSide: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingeSide * 1.12, BANK_FLOOR_Y, 2.98);
    const leafW = 1.08;
    const xOff = -hingeSide * leafW * 0.5;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(leafW, 2.28, 0.08), m.brassMat);
    frame.position.set(xOff, 1.14, 0);
    pivot.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.18, 1.9, 0.1), m.glassMat);
    glass.position.set(xOff, 1.18, 0);
    pivot.add(glass);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8), m.goldIngotMat);
    handle.position.set(-hingeSide * (leafW - 0.16), 1.05, 0.07);
    pivot.add(handle);
    group.add(pivot);
    return pivot;
  };
  const leftDoorPivot = createDoorLeaf(-1);
  const rightDoorPivot = createDoorLeaf(1);

  // 4. Red Flashing Bank Alarm Beacon mounted on Exterior Front Corner Eave (Always Visible!)
  const alarmPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), m.vaultDarkSteelMat);
  alarmPost.position.set(4.15, BANK_FLOOR_Y + 2.65, 3.16);
  group.add(alarmPost);

  const alarmDomeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const alarmDome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), alarmDomeMat);
  alarmDome.position.set(4.15, BANK_FLOOR_Y + 2.92, 3.16);
  group.add(alarmDome);

  const alarmLight: THREE.PointLight | null = null;

  // 5. Lobby Brass Stanchions + Bulletproof Teller Counters + Register Cash
  for (const sx of [-1.25, 1.25]) {
    for (const sz of [1.15, 2.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.85, 8), m.brassMat);
      post.position.set(sx, BANK_FLOOR_Y + 0.425, sz);
      group.add(post);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), m.brassMat);
      ball.position.set(sx, BANK_FLOOR_Y + 0.88, sz);
      group.add(ball);
    }
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.1, 6), m.redVelvetMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.set(sx, BANK_FLOOR_Y + 0.72, 1.7);
    group.add(rope);
  }

  // Twin Cash / Teller Counters (lx = -2.75 & lx = +2.75, lz = 0.62)
  const tellerCashGroup = new THREE.Group();
  group.add(tellerCashGroup);

  const counterSignMat = new THREE.MeshBasicMaterial({
    map: makeSignTexture('💵 CASH COUNTER · नगद काउन्टर', '#0f172a', '#fde047', maxAniso),
  });
  const registerBodyMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.68,
    roughness: 0.34,
  });
  const ledScreenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  for (const tx of [-2.75, 2.75]) {
    const deskBase = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.98, 0.56), m.darkTeakMat);
    deskBase.position.set(tx, BANK_FLOOR_Y + 0.49, 0.62);
    group.add(deskBase);

    const marbleTop = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.08, 0.64), m.marbleFloorMat);
    marbleTop.position.set(tx, BANK_FLOOR_Y + 1.0, 0.62);
    group.add(marbleTop);

    // Bulletproof Glass Partition with Lower Cash Pass-Through Window Gap
    const glassPanel = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.88, 0.04), m.glassMat);
    glassPanel.position.set(tx, BANK_FLOOR_Y + 1.72, 0.78);
    group.add(glassPanel);

    for (const px of [-1.25, 0, 1.25]) {
      const brassPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.18, 0.06), m.brassMat);
      brassPost.position.set(tx + px, BANK_FLOOR_Y + 1.59, 0.78);
      group.add(brassPost);
    }

    // Illuminated CASH COUNTER Signboard above Glass Window
    const counterSign = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.28), counterSignMat);
    counterSign.position.set(tx, BANK_FLOOR_Y + 2.28, 0.79);
    group.add(counterSign);

    // Stainless Steel Deal Tray & Intercom Speaker Grille at Window
    const dealTray = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.24), m.vaultSteelMat);
    dealTray.position.set(tx, BANK_FLOOR_Y + 1.05, 0.78);
    group.add(dealTray);
    const speakerDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12), m.brassMat);
    speakerDisc.rotation.x = Math.PI / 2;
    speakerDisc.position.set(tx, BANK_FLOOR_Y + 1.55, 0.78);
    group.add(speakerDisc);

    // Teller Monitor + Keyboard facing Cashier
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.04), m.atmBodyMat);
    monitor.position.set(tx + (tx < 0 ? -0.75 : 0.75), BANK_FLOOR_Y + 1.22, 0.46);
    group.add(monitor);
    const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.14), m.atmBodyMat);
    keyboard.position.set(tx + (tx < 0 ? -0.75 : 0.75), BANK_FLOOR_Y + 1.05, 0.42);
    group.add(keyboard);

    // Cash Register Drawer + Desktop Note Counting Machine + POS Keypad
    const cashRegister = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.34), registerBodyMat);
    cashRegister.position.set(tx + (tx < 0 ? 0.55 : -0.55), BANK_FLOOR_Y + 1.11, 0.54);
    group.add(cashRegister);
    const regDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.04), ledScreenMat);
    regDisplay.position.set(tx + (tx < 0 ? 0.55 : -0.55), BANK_FLOOR_Y + 1.22, 0.52);
    group.add(regDisplay);

    const noteCounter = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.24), m.atmBodyMat);
    noteCounter.position.set(tx + (tx < 0 ? -0.22 : 0.22), BANK_FLOOR_Y + 1.13, 0.52);
    group.add(noteCounter);
    const counterLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.02), ledScreenMat);
    counterLed.position.set(tx + (tx < 0 ? -0.22 : 0.22), BANK_FLOOR_Y + 1.16, 0.645);
    group.add(counterLed);

    // Detailed Teller Cash Trays & Rupee Bundles (inside tellerCashGroup so they vanish when looted!)
    for (let b = 0; b < 4; b++) {
      const stack = createCashBrickMesh(assets, b % 2 === 0 ? 1000 : 500);
      stack.position.set(tx - 0.35 + b * 0.26, BANK_FLOOR_Y + 1.09, 0.68);
      stack.rotation.y = (b - 1.5) * 0.12;
      tellerCashGroup.add(stack);

      const upperStack = createCashBrickMesh(assets, 1000);
      upperStack.position.set(tx - 0.35 + b * 0.26, BANK_FLOOR_Y + 1.185, 0.67);
      upperStack.rotation.y = (b - 1) * -0.1;
      tellerCashGroup.add(upperStack);
    }
    const tellerSack = createMoneySackMesh(assets);
    tellerSack.scale.setScalar(0.82);
    tellerSack.position.set(tx + (tx < 0 ? 0.96 : -0.96), BANK_FLOOR_Y + 1.04, 0.52);
    tellerCashGroup.add(tellerSack);
  }

  // Lobby Manager Brass Desk Podium (Left Front Side)
  const podiumBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.96, 0.48), m.darkTeakMat);
  podiumBase.position.set(-3.48, BANK_FLOOR_Y + 0.48, 2.42);
  group.add(podiumBase);
  const podiumTop = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 0.54), m.brassMat);
  podiumTop.position.set(-3.48, BANK_FLOOR_Y + 0.99, 2.42);
  group.add(podiumTop);

  // 5b. Bank Staff Members (2 Cashiers/Tellers behind Cash Counters + 1 Bank Manager in Lobby)
  const bankStaff: { rig: BankStaffRig; baseY: number; phase: number; role: 'teller' | 'manager' }[] = [];
  const leftTeller = createBankStaffRig('teller', '#d99e77', '#18181b', maxAniso);
  leftTeller.group.position.set(-2.75, BANK_FLOOR_Y, 0.08);
  leftTeller.group.rotation.y = 0;
  group.add(leftTeller.group);
  bankStaff.push({ rig: leftTeller, baseY: BANK_FLOOR_Y, phase: 0.4, role: 'teller' });

  const rightTeller = createBankStaffRig('teller', '#c98860', '#09090b', maxAniso);
  rightTeller.group.position.set(2.75, BANK_FLOOR_Y, 0.08);
  rightTeller.group.rotation.y = 0;
  group.add(rightTeller.group);
  bankStaff.push({ rig: rightTeller, baseY: BANK_FLOOR_Y, phase: 2.1, role: 'teller' });

  const floorManager = createBankStaffRig('manager', '#e0a984', '#27272a', maxAniso);
  floorManager.group.position.set(-3.48, BANK_FLOOR_Y, 2.04);
  floorManager.group.rotation.y = 0.62;
  group.add(floorManager.group);
  bankStaff.push({ rig: floorManager, baseY: BANK_FLOOR_Y, phase: 1.3, role: 'manager' });

  // 6. Steel Armored Vault Wall & Giant Circular Spoked Vault Door (lz = -0.35)
  for (const vx of [-2.65, 2.65]) {
    const vWall = new THREE.Mesh(new THREE.BoxGeometry(3.15, 3.1, 0.28), m.vaultSteelMat);
    vWall.position.set(vx, BANK_FLOOR_Y + 1.55, -0.35);
    group.add(vWall);
  }
  const vHeader = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 0.28), m.vaultSteelMat);
  vHeader.position.set(0, BANK_FLOOR_Y + 2.68, -0.35);
  group.add(vHeader);

  const vaultSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.34),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture('🔐 GOLD VAULT · ढुकुटी', '#0f172a', '#facc15', maxAniso),
    })
  );
  vaultSign.position.set(0, BANK_FLOOR_Y + 2.52, -0.19);
  group.add(vaultSign);

  // Giant Swinging Circular Vault Door pivoted wide open into lobby!
  const vaultDoorPivot = new THREE.Group();
  vaultDoorPivot.position.set(-1.05, BANK_FLOOR_Y + 1.15, -0.35);
  vaultDoorPivot.rotation.y = 1.92; // Open ~110 deg so Vault interior & gold invite player inside!
  group.add(vaultDoorPivot);

  const doorPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 1.02, 0.22, 24),
    m.vaultSteelMat
  );
  doorPlate.rotation.x = Math.PI / 2;
  doorPlate.position.set(1.05, 0, 0);
  vaultDoorPivot.add(doorPlate);

  const doorTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.06, 10, 24),
    m.brassMat
  );
  doorTrim.position.set(1.05, 0, 0.12);
  vaultDoorPivot.add(doorTrim);

  const vaultWheelPivot = new THREE.Group();
  vaultWheelPivot.position.set(1.05, 0, 0.16);
  vaultDoorPivot.add(vaultWheelPivot);

  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.036, 8, 18), m.goldIngotMat);
  vaultWheelPivot.add(wheelRing);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 12), m.brassMat);
  wheelHub.rotation.x = Math.PI / 2;
  vaultWheelPivot.add(wheelHub);
  for (let s = 0; s < 6; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), m.goldIngotMat);
    spoke.rotation.z = (s * Math.PI) / 3;
    vaultWheelPivot.add(spoke);
  }

  // 7. Vault Interior Table, Bullion Racks & Rich Detailed Cash/Gold Loot (`vaultCashGroup`)
  const vaultTable = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.74, 0.85), m.vaultDarkSteelMat);
  vaultTable.position.set(0, BANK_FLOOR_Y + 0.37, -1.75);
  group.add(vaultTable);

  // Left Gold Rack & Right Sack Pallet Frames
  for (const rackX of [-2.7, 2.7]) {
    const shelfBottom = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 0.78), m.vaultDarkSteelMat);
    shelfBottom.position.set(rackX, BANK_FLOOR_Y + 0.32, -2.42);
    group.add(shelfBottom);
    const shelfTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.74), m.vaultDarkSteelMat);
    shelfTop.position.set(rackX, BANK_FLOOR_Y + 1.05, -2.42);
    group.add(shelfTop);
    for (const px of [-0.66, 0.66]) {
      for (const pz of [-0.32, 0.32]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 0.07), m.vaultDarkSteelMat);
        post.position.set(rackX + px, BANK_FLOOR_Y + 0.75, -2.42 + pz);
        group.add(post);
      }
    }
  }

  const vaultCashGroup = new THREE.Group();
  group.add(vaultCashGroup);

  // Pyramid of 16 Nepali Rs 1000 & Rs 500 Cash Brick Bundles on Vault Center Table
  const tableTopY = BANK_FLOOR_Y + 0.74;
  for (let layer = 0; layer < 3; layer++) {
    const cols = 4 - layer;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < 2 - Math.floor(layer / 2); r++) {
        const stack = createCashBrickMesh(assets, (c + layer) % 3 === 0 ? 500 : 1000);
        stack.position.set(
          (c - (cols - 1) * 0.5) * 0.32,
          tableTopY + 0.048 + layer * 0.095,
          -1.88 + r * 0.24 + layer * 0.06
        );
        stack.rotation.y = ((c + r) % 2 === 0 ? 1 : -1) * 0.06;
        vaultCashGroup.add(stack);
      }
    }
  }

  // Fanned Loose Rs 1000 & Rs 500 Banknotes scattered around Vault Table & Floor
  for (let i = 0; i < 18; i++) {
    const onFloor = i >= 10;
    const bill = new THREE.Mesh(
      assets.looseBillGeo,
      i % 2 === 0 ? m.note1000Mat : m.note500Mat
    );
    const angle = i * 1.17;
    if (onFloor) {
      bill.position.set(
        Math.cos(angle) * 1.15,
        BANK_FLOOR_Y + 0.014 + (i % 3) * 0.002,
        -1.35 + Math.sin(angle) * 0.65
      );
    } else {
      bill.position.set(
        -0.68 + (i % 5) * 0.34,
        tableTopY + 0.008 + (i % 2) * 0.003,
        -1.44 + Math.sin(i * 1.7) * 0.1
      );
    }
    bill.rotation.y = angle;
    vaultCashGroup.add(bill);
  }

  // Gold Coin Towers on Vault Table
  for (let t = 0; t < 4; t++) {
    const stackH = 5 + (t % 3) * 3;
    for (let c = 0; c < stackH; c++) {
      const coin = new THREE.Mesh(assets.coinGeo, m.goldCoinMat);
      coin.position.set(0.56 + (t % 2) * 0.11, tableTopY + 0.007 + c * 0.014, -1.56 - Math.floor(t / 2) * 0.14);
      vaultCashGroup.add(coin);
    }
  }

  // Gleaming Gold Bullion Bars Pyramid on Left Vault Rack (`lx = -2.7`)
  for (const shelfY of [BANK_FLOOR_Y + 0.41, BANK_FLOOR_Y + 1.12]) {
    for (let row = 0; row < 2; row++) {
      const count = row === 0 ? 4 : 3;
      for (let b = 0; b < count; b++) {
        const ingot = new THREE.Mesh(assets.ingotGeo, m.goldIngotMat);
        ingot.position.set(
          -2.7 + (b - (count - 1) * 0.5) * 0.22,
          shelfY + row * 0.065,
          -2.42
        );
        vaultCashGroup.add(ingot);
      }
    }
  }

  // Bulging Rupee Money Sacks & Stacked Cash Bricks on Right Vault Rack (`lx = +2.7`) & Floor
  for (let s = 0; s < 5; s++) {
    const sack = createMoneySackMesh(assets);
    const onTopShelf = s >= 3;
    sack.scale.setScalar(onTopShelf ? 0.92 : 1.05);
    sack.position.set(
      onTopShelf ? 2.45 + (s - 3) * 0.48 : 2.25 + s * 0.44,
      onTopShelf ? BANK_FLOOR_Y + 1.09 : BANK_FLOOR_Y + 0.38,
      -2.42
    );
    sack.rotation.y = s * 0.65;
    vaultCashGroup.add(sack);
  }
  for (let f = 0; f < 3; f++) {
    const floorSack = createMoneySackMesh(assets);
    floorSack.scale.setScalar(1.0);
    floorSack.position.set(-1.35 + f * 1.35, BANK_FLOOR_Y, -2.55);
    floorSack.rotation.y = 0.4 * (f - 1);
    vaultCashGroup.add(floorSack);
  }

  const vaultLight: THREE.PointLight | null = null;
  const vaultGlowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.05, 0.35),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  vaultGlowStrip.position.set(0, BANK_FLOOR_Y + 2.85, -1.75);
  group.add(vaultGlowStrip);

  // 8. Exterior Perimeter Money Around the Bank ("oripari bank ma paisa hosh"):
  //    8a. Left Porch 24/7 ATM Kiosk + Cash Tray (`atmCashGroup`)
  const atmGroup = new THREE.Group();
  atmGroup.position.set(-2.98, 0, 3.38);
  group.add(atmGroup);

  const atmBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.95, 0.56), m.atmBodyMat);
  atmBody.position.y = 0.975;
  atmGroup.add(atmBody);
  const atmScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.42), m.atmScreenMat);
  atmScreen.position.set(0, 1.38, 0.285);
  atmGroup.add(atmScreen);
  const atmHeader = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.24),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture('ATM · CASH 24/7', '#0f766e', '#fef08a', maxAniso),
    })
  );
  atmHeader.position.set(0, 1.8, 0.286);
  atmGroup.add(atmHeader);

  const atmCashGroup = new THREE.Group();
  atmCashGroup.position.set(-2.98, 0, 3.38);
  group.add(atmCashGroup);
  for (let k = 0; k < 4; k++) {
    const atmBrick = createCashBrickMesh(assets, k % 2 === 0 ? 1000 : 500);
    atmBrick.position.set(-0.2 + k * 0.14, 0.96 + Math.floor(k / 2) * 0.085, 0.34);
    atmBrick.rotation.y = (k - 1.5) * 0.25;
    atmCashGroup.add(atmBrick);
  }
  const atmSack = createMoneySackMesh(assets);
  atmSack.scale.setScalar(0.75);
  atmSack.position.set(0.55, 0.02, 0.22);
  atmCashGroup.add(atmSack);

  //    8b. Right Porch Armored Cash Delivery Crate & Trolley (`crateCashGroup`)
  const crateGroup = new THREE.Group();
  crateGroup.position.set(3.0, 0, 3.4);
  group.add(crateGroup);

  const trolleyDeck = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.62), m.crateWoodMat);
  trolleyDeck.position.y = 0.18;
  crateGroup.add(trolleyDeck);
  const crateBox = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.44, 0.52), m.crateWoodMat);
  crateBox.position.y = 0.46;
  crateGroup.add(crateBox);

  const crateCashGroup = new THREE.Group();
  crateCashGroup.position.set(3.0, 0, 3.4);
  group.add(crateCashGroup);
  for (let c = 0; c < 6; c++) {
    const stack = createCashBrickMesh(assets, c % 2 === 0 ? 1000 : 500);
    stack.position.set(-0.22 + (c % 3) * 0.22, 0.72 + Math.floor(c / 3) * 0.095, 0.02);
    stack.rotation.y = (c - 2.5) * 0.14;
    crateCashGroup.add(stack);
  }
  for (let s = 0; s < 2; s++) {
    const sack = createMoneySackMesh(assets);
    sack.scale.setScalar(0.86);
    sack.position.set(s === 0 ? -0.58 : 0.58, 0.02, 0.15);
    crateCashGroup.add(sack);
  }
  for (let i = 0; i < 6; i++) {
    const spilled = new THREE.Mesh(assets.looseBillGeo, i % 2 === 0 ? m.note1000Mat : m.note500Mat);
    spilled.position.set(-0.4 + i * 0.18, 0.015, 0.46 + (i % 2) * 0.14);
    spilled.rotation.y = i * 0.9;
    crateCashGroup.add(spilled);
  }

  // Enable shadows politely on architectural shells
  if (!isSoftwareGl) {
    group.traverse((ch) => {
      if (ch instanceof THREE.Mesh && !ch.userData?.noShadow && ch.material !== m.glassMat && !(ch.material instanceof THREE.MeshBasicMaterial)) {
        ch.castShadow = true;
        ch.receiveShadow = true;
      }
    });
  }

  const zones: ManagedBankZoneState[] = [
    {
      kind: 'vault',
      localX: 0,
      localZ: -1.65,
      radius: 2.35,
      payout: BANK_LOOT_PAYOUT.vault,
      lootGroup: vaultCashGroup,
      cooldownTimer: 0,
      visualScale: 1,
    },
    {
      kind: 'teller',
      localX: 0,
      localZ: 0.72,
      radius: 2.25,
      payout: BANK_LOOT_PAYOUT.teller,
      lootGroup: tellerCashGroup,
      cooldownTimer: 0,
      visualScale: 1,
    },
    {
      kind: 'atm',
      localX: -2.98,
      localZ: 3.65,
      radius: 1.9,
      payout: BANK_LOOT_PAYOUT.atm,
      lootGroup: atmCashGroup,
      cooldownTimer: 0,
      visualScale: 1,
    },
    {
      kind: 'crate',
      localX: 3.0,
      localZ: 3.65,
      radius: 1.9,
      payout: BANK_LOOT_PAYOUT.crate,
      lootGroup: crateCashGroup,
      cooldownTimer: 0,
      visualScale: 1,
    },
  ];

  const instance: ManagedBankInstance = {
    spec,
    group,
    cutawayGroup,
    leftDoorPivot,
    rightDoorPivot,
    vaultWheelPivot,
    alarmDomeMat,
    alarmLight,
    vaultLight,
    doorOpenProgress: 0,
    alarmTimer: 0,
    groundY,
    zones,
    heroInside: false,
    update(elapsed: number, dt: number, heroX: number, heroZ: number) {
      const local = worldToBankLocal(spec, heroX, heroZ);
      const inside =
        Math.abs(local.lx) <= BANK_HALF_W - 0.05 &&
        Math.abs(local.lz) <= BANK_HALF_D - 0.05;
      instance.heroInside = inside;
      cutawayGroup.visible = !inside;

      // Auto-open glass double doors when Hero approaches entrance
      const nearFrontDoor =
        Math.abs(local.lx) < 2.25 && local.lz > 0.65 && local.lz < 5.6;
      const doorGoal = nearFrontDoor ? 1 : 0;
      instance.doorOpenProgress = THREE.MathUtils.damp(
        instance.doorOpenProgress,
        doorGoal,
        8.5,
        dt
      );
      const swing = instance.doorOpenProgress * 1.48;
      leftDoorPivot.rotation.y = -swing;
      rightDoorPivot.rotation.y = swing;

      // Subtle vault wheel rotation
      vaultWheelPivot.rotation.z = Math.sin(elapsed * 0.45) * 0.12;

      // Flashing red bank heist alarm beacon
      if (instance.alarmTimer > 0) {
        instance.alarmTimer = Math.max(0, instance.alarmTimer - dt);
        const flash = Math.sin(elapsed * 16) > 0 ? 3.8 : 0.2;
        alarmDomeMat.emissiveIntensity = flash;
      } else {
        alarmDomeMat.emissiveIntensity = 0.4 + Math.sin(elapsed * 2.2) * 0.2;
      }

      // Animate Bank Staff (working behind cash counters normally, hands up & ducking during alarm!)
      const isPanic = instance.alarmTimer > 0;
      for (let sIdx = 0; sIdx < bankStaff.length; sIdx++) {
        const st = bankStaff[sIdx];
        if (isPanic) {
          const tremble = Math.sin(elapsed * 18 + st.phase) * 0.08;
          st.rig.bodyGroup.position.y = THREE.MathUtils.damp(st.rig.bodyGroup.position.y, -0.16, 10, dt);
          st.rig.leftArm.rotation.x = THREE.MathUtils.damp(st.rig.leftArm.rotation.x, -2.55 + tremble, 12, dt);
          st.rig.rightArm.rotation.x = THREE.MathUtils.damp(st.rig.rightArm.rotation.x, -2.55 - tremble, 12, dt);
          st.rig.head.rotation.y = Math.sin(elapsed * 7 + st.phase) * 0.28;
        } else if (st.role === 'teller') {
          st.rig.bodyGroup.position.y = THREE.MathUtils.damp(st.rig.bodyGroup.position.y, 0, 8, dt);
          const countSwing = Math.sin(elapsed * 2.8 + st.phase) * 0.1;
          st.rig.leftArm.rotation.x = THREE.MathUtils.damp(st.rig.leftArm.rotation.x, -0.72 + countSwing, 8, dt);
          st.rig.rightArm.rotation.x = THREE.MathUtils.damp(st.rig.rightArm.rotation.x, -0.74 - countSwing, 8, dt);
          st.rig.head.rotation.y = Math.sin(elapsed * 0.9 + st.phase) * 0.22;
        } else {
          st.rig.bodyGroup.position.y = THREE.MathUtils.damp(st.rig.bodyGroup.position.y, 0, 8, dt);
          st.rig.leftArm.rotation.x = THREE.MathUtils.damp(st.rig.leftArm.rotation.x, -0.18, 8, dt);
          st.rig.rightArm.rotation.x = THREE.MathUtils.damp(st.rig.rightArm.rotation.x, -0.45 + Math.sin(elapsed * 1.4) * 0.08, 8, dt);
          st.rig.head.rotation.y = inside ? Math.sin(elapsed * 1.2) * 0.24 : Math.sin(elapsed * 0.5) * 0.15;
        }
      }

      // Restock loot cooldowns & smooth cash pile pop-in/out scale
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (z.cooldownTimer > 0) {
          z.cooldownTimer = Math.max(0, z.cooldownTimer - dt);
        }
        const targetScale = z.cooldownTimer > 0 ? 0.001 : 1;
        z.visualScale = THREE.MathUtils.damp(z.visualScale, targetScale, 10, dt);
        if (z.visualScale <= 0.02 && z.cooldownTimer > 0) {
          z.lootGroup.visible = false;
        } else {
          z.lootGroup.visible = true;
          z.lootGroup.scale.setScalar(z.visualScale);
        }
      }
    },
    resetLoot() {
      instance.alarmTimer = 0;
      alarmDomeMat.emissiveIntensity = 0.4;
      for (const z of zones) {
        z.cooldownTimer = 0;
        z.visualScale = 1;
        z.lootGroup.visible = true;
        z.lootGroup.scale.setScalar(1);
      }
    },
    dispose() {
      group.traverse((ch) => {
        if (ch instanceof THREE.Mesh) {
          if (!ch.geometry?.userData?.shared) ch.geometry.dispose();
          if (Array.isArray(ch.material)) {
            ch.material.forEach((mat) => {
              if (!mat?.userData?.shared) mat.dispose();
            });
          } else if (!ch.material?.userData?.shared) {
            ch.material.dispose();
          }
        }
      });
    },
  };

  return instance;
}

export function getNearestBankLootZone(
  banks: ManagedBankInstance[],
  heroX: number,
  heroZ: number
): BankInteractInfo | null {
  for (let i = 0; i < banks.length; i++) {
    const bank = banks[i];
    const local = worldToBankLocal(bank.spec, heroX, heroZ);
    if (Math.abs(local.lx) > 6.5 || Math.abs(local.lz) > 6.5) continue;

    // 1. Vault Room (highest priority when inside vault!)
    const vaultZone = bank.zones[0];
    if (
      local.lz <= 0.15 &&
      Math.hypot(local.lx - vaultZone.localX, local.lz - vaultZone.localZ) <= vaultZone.radius
    ) {
      return {
        bankId: bank.spec.id,
        bankName: bank.spec.name,
        zone: 'vault',
        payout: vaultZone.payout,
        ready: vaultZone.cooldownTimer <= 0,
        cooldownSec: Math.ceil(vaultZone.cooldownTimer),
      };
    }

    // 2. Teller Counters (standing near either Left or Right Cash Counter)
    const tellerZone = bank.zones[1];
    if (
      local.lz >= 0.6 &&
      local.lz <= 2.45 &&
      Math.abs(local.lx) >= 0.6 &&
      Math.abs(local.lx) <= 4.1
    ) {
      return {
        bankId: bank.spec.id,
        bankName: bank.spec.name,
        zone: 'teller',
        payout: tellerZone.payout,
        ready: tellerZone.cooldownTimer <= 0,
        cooldownSec: Math.ceil(tellerZone.cooldownTimer),
      };
    }

    // 3. Exterior ATM Cash & Cash Delivery Crate
    for (let zIdx = 2; zIdx < bank.zones.length; zIdx++) {
      const z = bank.zones[zIdx];
      if (Math.hypot(local.lx - z.localX, local.lz - z.localZ) <= z.radius) {
        return {
          bankId: bank.spec.id,
          bankName: bank.spec.name,
          zone: z.kind,
          payout: z.payout,
          ready: z.cooldownTimer <= 0,
          cooldownSec: Math.ceil(z.cooldownTimer),
        };
      }
    }
  }
  return null;
}

