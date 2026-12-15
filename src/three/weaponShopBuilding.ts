import * as THREE from 'three';
import type { AreaWeaponShopSpec } from './streetAreaConfig';
import {
  createBankStaffRig,
  createKhukuriMesh,
  createPistolMesh,
  createToolsMesh,
  type BankStaffRig,
} from './models';
import {
  makeCarvedStoneTexture,
  makeSignTexture,
  makeVaultSteelTexture,
} from './textures';

export type WeaponShopItemId = 'tools' | 'khukuri' | 'gun' | 'ammo';

export interface WeaponShopCatalogItem {
  id: WeaponShopItemId;
  name: string;
  nepaliName: string;
  icon: string;
  price: number;
  summary: string;
  damageLabel: string;
}

export const WEAPON_SHOP_CATALOG: WeaponShopCatalogItem[] = [
  {
    id: 'tools',
    name: 'Heavy Wrench & Crowbar',
    nepaliName: 'भारी औजार (Tools)',
    icon: '🔧',
    price: 500,
    summary: 'Heavy knockback melee tool · गाडी र लडाइँको लागि बलियो औजार',
    damageLabel: '48 DMG · High Knockback',
  },
  {
    id: 'khukuri',
    name: 'Gorkhali Khukuri',
    nepaliName: 'गोर्खाली खुकुरी',
    icon: '🗡️',
    price: 1200,
    summary: 'Razor-sharp curved Nepali blade · तेज धार भएको गोर्खाली खुकुरी',
    damageLabel: '65 DMG · Fast Slash',
  },
  {
    id: 'gun',
    name: '9mm Tactical Pistol',
    nepaliName: '९ एमएम पेस्तोल (+18 गोली)',
    icon: '🔫',
    price: 2500,
    summary: 'Includes 18 rounds · टाढाबाट हान्न मिल्ने १८ गोली सहितको पेस्तोल',
    damageLabel: '58 DMG · 28m Range',
  },
  {
    id: 'ammo',
    name: '9mm Ammo Magazine (+18)',
    nepaliName: '९ एमएम गोली प्याक (+१८)',
    icon: '📦',
    price: 400,
    summary: 'Refills +18 bullets for your 9mm Pistol · पेस्तोलको १८ गोली थप्ने',
    damageLabel: '+18 Rounds',
  },
];

export interface WeaponShopInteractInfo {
  shopId: string;
  shopName: string;
  nepaliName: string;
}

export interface WeaponShopLocalRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const WEAPON_SHOP_HALF_W = 4.0;
export const WEAPON_SHOP_HALF_D = 2.6;
export const WEAPON_SHOP_FLOOR_Y = 0.14;

export const WEAPON_SHOP_LOCAL_COLLIDERS: WeaponShopLocalRect[] = [
  // Back wall
  { minX: -4.05, maxX: 4.05, minZ: -2.62, maxZ: -2.32 },
  // Left & right side walls
  { minX: -4.05, maxX: -3.72, minZ: -2.62, maxZ: 2.62 },
  { minX: 3.72, maxX: 4.05, minZ: -2.62, maxZ: 2.62 },
  // Front wall piers (wide 2.24m open entrance doorway lx: -1.12..1.12)
  { minX: -4.05, maxX: -1.12, minZ: 2.32, maxZ: 2.62 },
  { minX: 1.12, maxX: 4.05, minZ: 2.32, maxZ: 2.62 },
  // Exterior porch ammo crates flanking doorway
  { minX: -2.95, maxX: -2.05, minZ: 2.62, maxZ: 3.12 },
  { minX: 2.05, maxX: 2.95, minZ: 2.62, maxZ: 3.12 },
  // Main Glass & Steel Sales Counter (shopkeeper stands behind at lz = -1.38)
  { minX: -2.02, maxX: 2.02, minZ: -0.96, maxZ: -0.26 },
  // Left & Right side armory racks & stacked crates
  { minX: -3.72, maxX: -2.78, minZ: -2.32, maxZ: 0.45 },
  { minX: 2.78, maxX: 3.72, minZ: -2.32, maxZ: 0.45 },
];

export interface ManagedWeaponShopInstance {
  spec: AreaWeaponShopSpec;
  group: THREE.Group;
  cutawayGroup: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  doorOpenProgress: number;
  groundY: number;
  heroInside: boolean;
  update: (elapsed: number, dt: number, heroX: number, heroZ: number) => void;
  dispose: () => void;
}

export function worldToWeaponShopLocal(
  spec: AreaWeaponShopSpec,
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

export function weaponShopLocalToWorld(
  spec: AreaWeaponShopSpec,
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

export function isPointInsideWeaponShop(
  spec: AreaWeaponShopSpec,
  wx: number,
  wz: number,
  margin = 0.08
): boolean {
  const { lx, lz } = worldToWeaponShopLocal(spec, wx, wz);
  return (
    Math.abs(lx) <= WEAPON_SHOP_HALF_W - margin &&
    Math.abs(lz) <= WEAPON_SHOP_HALF_D - margin
  );
}

export function resolveWeaponShopPersonCollision(
  spec: AreaWeaponShopSpec,
  wx: number,
  wz: number,
  radius: number
): { x: number; z: number; hit: boolean } {
  const local = worldToWeaponShopLocal(spec, wx, wz);
  let lx = local.lx;
  let lz = local.lz;
  if (Math.abs(lx) > WEAPON_SHOP_HALF_W + 1.1 || Math.abs(lz) > WEAPON_SHOP_HALF_D + 1.3) {
    return { x: wx, z: wz, hit: false };
  }

  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < WEAPON_SHOP_LOCAL_COLLIDERS.length; i++) {
      const r = WEAPON_SHOP_LOCAL_COLLIDERS[i];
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
  const world = weaponShopLocalToWorld(spec, lx, lz);
  return { x: world.x, z: world.z, hit: true };
}

export interface WeaponShopAssetBundle {
  gunmetalMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  crimsonBrickMat: THREE.MeshStandardMaterial;
  graniteMat: THREE.MeshStandardMaterial;
  floorMat: THREE.MeshStandardMaterial;
  pegboardMat: THREE.MeshStandardMaterial;
  counterWoodMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  orangeAccentMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  ammoCrateGreenMat: THREE.MeshStandardMaterial;
  woodCrateMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  targetWhiteMat: THREE.MeshStandardMaterial;
  targetRedMat: THREE.MeshStandardMaterial;
}

export function createSharedWeaponShopAssets(maxAniso: number): WeaponShopAssetBundle {
  const steelTex = makeVaultSteelTexture(maxAniso);
  const stoneTex = makeCarvedStoneTexture(maxAniso);
  stoneTex.repeat.set(2.5, 1.2);

  const mats: WeaponShopAssetBundle = {
    gunmetalMat: new THREE.MeshStandardMaterial({
      map: steelTex,
      color: 0x334155,
      metalness: 0.72,
      roughness: 0.36,
    }),
    darkSteelMat: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.78,
      roughness: 0.34,
    }),
    crimsonBrickMat: new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x7f1d1d,
      roughness: 0.76,
    }),
    graniteMat: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.74,
    }),
    floorMat: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.56,
      metalness: 0.14,
    }),
    pegboardMat: new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.68,
      metalness: 0.32,
    }),
    counterWoodMat: new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.62,
    }),
    glassMat: new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.38,
      roughness: 0.14,
      metalness: 0.3,
    }),
    orangeAccentMat: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xc2410c,
      emissiveIntensity: 0.25,
      roughness: 0.36,
      metalness: 0.28,
    }),
    brassMat: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.86,
      roughness: 0.22,
    }),
    ammoCrateGreenMat: new THREE.MeshStandardMaterial({
      color: 0x365314,
      roughness: 0.74,
      metalness: 0.18,
    }),
    woodCrateMat: new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.82,
    }),
    roofMat: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.54,
      metalness: 0.35,
    }),
    targetWhiteMat: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.72,
    }),
    targetRedMat: new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.58,
    }),
  };

  Object.values(mats).forEach((mat) => {
    mat.userData.shared = true;
  });
  return mats;
}

function markNoShadow(obj: THREE.Object3D) {
  obj.traverse((ch) => {
    if (ch instanceof THREE.Mesh) {
      ch.userData.noShadow = true;
      ch.castShadow = false;
    }
  });
}

export function createWeaponShopBuilding(
  spec: AreaWeaponShopSpec,
  groundY: number,
  maxAniso = 4,
  isSoftwareGl = false,
  sharedAssets?: WeaponShopAssetBundle
): ManagedWeaponShopInstance {
  const m = sharedAssets ?? createSharedWeaponShopAssets(maxAniso);

  const group = new THREE.Group();
  group.position.set(spec.centerX, groundY, spec.centerZ);
  group.rotation.y = spec.rotY;

  const cutawayGroup = new THREE.Group();
  group.add(cutawayGroup);

  // 1. Plinth, Entrance Step & Tactical Interior Flooring
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(WEAPON_SHOP_HALF_W * 2 + 0.16, WEAPON_SHOP_FLOOR_Y, WEAPON_SHOP_HALF_D * 2 + 0.16),
    m.graniteMat
  );
  plinth.position.set(0, WEAPON_SHOP_FLOOR_Y * 0.5, 0);
  plinth.receiveShadow = !isSoftwareGl;
  group.add(plinth);

  const floorSlab = new THREE.Mesh(
    new THREE.PlaneGeometry(WEAPON_SHOP_HALF_W * 2 - 0.35, WEAPON_SHOP_HALF_D * 2 - 0.35),
    m.floorMat
  );
  floorSlab.rotation.x = -Math.PI / 2;
  floorSlab.position.set(0, WEAPON_SHOP_FLOOR_Y + 0.004, 0);
  floorSlab.receiveShadow = !isSoftwareGl;
  group.add(floorSlab);

  // Red-orange entryway tactical welcome runner strip
  const runnerStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.014, 2.35),
    m.crimsonBrickMat
  );
  runnerStrip.position.set(0, WEAPON_SHOP_FLOOR_Y + 0.01, 1.1);
  group.add(runnerStrip);

  const frontStep = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.56), m.graniteMat);
  frontStep.position.set(0, 0.05, WEAPON_SHOP_HALF_D + 0.25);
  group.add(frontStep);

  // 2. Perimeter Armored Walls & Storefront Windows
  const wallH = 3.25;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.05, wallH, 0.24), m.crimsonBrickMat);
  backWall.position.set(0, WEAPON_SHOP_FLOOR_Y + wallH * 0.5, -WEAPON_SHOP_HALF_D + 0.12);
  group.add(backWall);

  for (const sideX of [-WEAPON_SHOP_HALF_W + 0.12, WEAPON_SHOP_HALF_W - 0.12]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, 5.2), m.crimsonBrickMat);
    sideWall.position.set(sideX, WEAPON_SHOP_FLOOR_Y + wallH * 0.5, 0);
    group.add(sideWall);

    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 5.24), m.orangeAccentMat);
    sideAccent.position.set(sideX, WEAPON_SHOP_FLOOR_Y + 2.45, 0);
    group.add(sideAccent);
  }

  // Front lower walls & barred armored tactical display windows
  for (const fx of [-2.56, 2.56]) {
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.92, 0.24), m.crimsonBrickMat);
    lowerWall.position.set(fx, WEAPON_SHOP_FLOOR_Y + 0.46, WEAPON_SHOP_HALF_D - 0.12);
    group.add(lowerWall);

    const upperPierL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.48, 0.24), m.gunmetalMat);
    upperPierL.position.set(fx - 1.22, WEAPON_SHOP_FLOOR_Y + 1.66, WEAPON_SHOP_HALF_D - 0.12);
    group.add(upperPierL);

    const upperPierR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.48, 0.24), m.gunmetalMat);
    upperPierR.position.set(fx + 1.22, WEAPON_SHOP_FLOOR_Y + 1.66, WEAPON_SHOP_HALF_D - 0.12);
    group.add(upperPierR);

    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.38, 0.08), m.glassMat);
    winGlass.position.set(fx, WEAPON_SHOP_FLOOR_Y + 1.62, WEAPON_SHOP_HALF_D - 0.12);
    group.add(winGlass);

    // Steel security bars across front display window
    for (const bx of [-0.65, 0, 0.65]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.38, 6), m.darkSteelMat);
      bar.position.set(fx + bx, WEAPON_SHOP_FLOOR_Y + 1.62, WEAPON_SHOP_HALF_D - 0.04);
      markNoShadow(bar);
      group.add(bar);
    }

    // Small front window display shelf with showcase weapons visible from the street!
    const winShelf = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.36), m.darkSteelMat);
    winShelf.position.set(fx, WEAPON_SHOP_FLOOR_Y + 0.96, WEAPON_SHOP_HALF_D - 0.34);
    group.add(winShelf);

    const windowProp = fx < 0 ? createKhukuriMesh() : createPistolMesh();
    windowProp.scale.setScalar(1.45);
    windowProp.position.set(fx, WEAPON_SHOP_FLOOR_Y + 1.15, WEAPON_SHOP_HALF_D - 0.34);
    windowProp.rotation.y = fx < 0 ? 0.35 : -0.35;
    markNoShadow(windowProp);
    group.add(windowProp);
  }

  // Front orange hazard trim stripe
  for (const fx of [-2.56, 2.56]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.16, 0.28), m.orangeAccentMat);
    trim.position.set(fx, WEAPON_SHOP_FLOOR_Y + 2.38, WEAPON_SHOP_HALF_D - 0.12);
    group.add(trim);
  }

  // 3. Cutaway Upper Fascia, Roof, Rooftop Billboard & Grand Signboard (hides smoothly on entry)
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(8.05, 0.95, 0.24), m.gunmetalMat);
  frontHeader.position.set(0, WEAPON_SHOP_FLOOR_Y + 2.86, WEAPON_SHOP_HALF_D - 0.12);
  cutawayGroup.add(frontHeader);

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(8.35, 0.32, 5.65), m.roofMat);
  roofDeck.position.set(0, WEAPON_SHOP_FLOOR_Y + 3.42, 0.05);
  cutawayGroup.add(roofDeck);

  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.42, 0.22), m.orangeAccentMat);
  roofParapet.position.set(0, WEAPON_SHOP_FLOOR_Y + 3.74, WEAPON_SHOP_HALF_D);
  cutawayGroup.add(roofParapet);

  const mainSignTex = makeSignTexture(
    `🔫 ${spec.nepaliName} · WEAPON SHOP`,
    '#18181b',
    '#fb923c',
    maxAniso
  );
  const mainSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 0.78),
    new THREE.MeshBasicMaterial({ map: mainSignTex })
  );
  mainSign.position.set(0, WEAPON_SHOP_FLOOR_Y + 2.94, WEAPON_SHOP_HALF_D + 0.04);
  cutawayGroup.add(mainSign);

  // Rooftop Emblem: Giant Display Pistol & Khukuri Sign Crest on Roof
  const crestPanel = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.92, 0.14), m.darkSteelMat);
  crestPanel.position.set(0, WEAPON_SHOP_FLOOR_Y + 4.22, WEAPON_SHOP_HALF_D - 0.3);
  cutawayGroup.add(crestPanel);

  const roofGun = createPistolMesh();
  roofGun.scale.setScalar(2.6);
  roofGun.position.set(-0.55, WEAPON_SHOP_FLOOR_Y + 4.18, WEAPON_SHOP_HALF_D - 0.16);
  roofGun.rotation.set(0, Math.PI / 2, 0.22);
  markNoShadow(roofGun);
  cutawayGroup.add(roofGun);

  const roofKhukuri = createKhukuriMesh();
  roofKhukuri.scale.setScalar(2.1);
  roofKhukuri.position.set(0.65, WEAPON_SHOP_FLOOR_Y + 4.16, WEAPON_SHOP_HALF_D - 0.16);
  roofKhukuri.rotation.set(0, Math.PI / 2, -0.35);
  markNoShadow(roofKhukuri);
  cutawayGroup.add(roofKhukuri);

  // 4. Auto-Opening Double Steel & Glass Entrance Doors
  const createDoorLeaf = (hingeSide: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingeSide * 1.1, WEAPON_SHOP_FLOOR_Y, WEAPON_SHOP_HALF_D - 0.12);
    const leafW = 1.06;
    const xOff = -hingeSide * leafW * 0.5;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(leafW, 2.25, 0.07), m.gunmetalMat);
    frame.position.set(xOff, 1.125, 0);
    pivot.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.18, 1.88, 0.09), m.glassMat);
    glass.position.set(xOff, 1.15, 0);
    pivot.add(glass);
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.42, 8),
      m.orangeAccentMat
    );
    handle.position.set(-hingeSide * (leafW - 0.16), 1.05, 0.06);
    pivot.add(handle);
    group.add(pivot);
    return pivot;
  };
  const leftDoorPivot = createDoorLeaf(-1);
  const rightDoorPivot = createDoorLeaf(1);

  // 5. Exterior Olive Ammo Crates flanking doorway
  for (const cx of [-2.5, 2.5]) {
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.44), m.ammoCrateGreenMat);
    crate1.position.set(cx, 0.22, WEAPON_SHOP_HALF_D + 0.26);
    group.add(crate1);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.46), m.brassMat);
    strap.position.set(cx, 0.34, WEAPON_SHOP_HALF_D + 0.26);
    group.add(strap);
  }

  // 6. Detailed Interior: Back Armory Weapon Display Wall (Guns, Khukuris & Tools!)
  const pegboard = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.35, 0.08), m.pegboardMat);
  pegboard.position.set(0, WEAPON_SHOP_FLOOR_Y + 1.48, -WEAPON_SHOP_HALF_D + 0.3);
  group.add(pegboard);

  // Overhead warm strip light bar lighting the weapon rack
  const rackGlowBar = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 0.06, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  rackGlowBar.position.set(0, WEAPON_SHOP_FLOOR_Y + 2.74, -WEAPON_SHOP_HALF_D + 0.42);
  group.add(rackGlowBar);

  // Three Weapon Bay Headers on the Back Wall
  const bays: { x: number; label: string; fg: string }[] = [
    { x: -1.85, label: '🔧 TOOLS · औजार', fg: '#fb923c' },
    { x: 0.0, label: '🗡️ KHUKURI · खुकुरी', fg: '#facc15' },
    { x: 1.85, label: '🔫 9MM PISTOL · बन्दुक', fg: '#38bdf8' },
  ];
  bays.forEach((bay) => {
    const baySign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.62, 0.24),
      new THREE.MeshBasicMaterial({
        map: makeSignTexture(bay.label, '#090d16', bay.fg, maxAniso),
      })
    );
    baySign.position.set(bay.x, WEAPON_SHOP_FLOOR_Y + 2.48, -WEAPON_SHOP_HALF_D + 0.36);
    group.add(baySign);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.045, 0.06), m.orangeAccentMat);
    rail.position.set(bay.x, WEAPON_SHOP_FLOOR_Y + 1.15, -WEAPON_SHOP_HALF_D + 0.36);
    markNoShadow(rail);
    group.add(rail);
  });

  // Mount 3 Heavy Tools on Left Rack Bay (`lx = -1.85`)
  for (let i = 0; i < 3; i++) {
    const tool = createToolsMesh();
    tool.scale.setScalar(1.38);
    tool.position.set(-2.35 + i * 0.5, WEAPON_SHOP_FLOOR_Y + 1.62, -WEAPON_SHOP_HALF_D + 0.4);
    tool.rotation.set(0, 0, -Math.PI * 0.38);
    markNoShadow(tool);
    group.add(tool);
  }

  // Mount 4 Gorkhali Khukuris on Center Rack Bay (`lx = 0.0`)
  for (let i = 0; i < 4; i++) {
    const kh = createKhukuriMesh();
    kh.scale.setScalar(1.42);
    kh.position.set(
      -0.46 + (i % 2) * 0.92,
      WEAPON_SHOP_FLOOR_Y + (i < 2 ? 1.98 : 1.46),
      -WEAPON_SHOP_HALF_D + 0.4
    );
    kh.rotation.set(0, Math.PI / 2, -0.25);
    markNoShadow(kh);
    group.add(kh);
  }

  // Mount 4 Tactical 9mm Pistols on Right Rack Bay (`lx = +1.85`)
  for (let i = 0; i < 4; i++) {
    const gun = createPistolMesh();
    gun.scale.setScalar(1.75);
    gun.position.set(
      1.42 + (i % 2) * 0.86,
      WEAPON_SHOP_FLOOR_Y + (i < 2 ? 2.0 : 1.48),
      -WEAPON_SHOP_HALF_D + 0.4
    );
    gun.rotation.set(0, Math.PI / 2, 0.15);
    markNoShadow(gun);
    group.add(gun);
  }

  // 7. Interior Glass & Teak Sales Counter + Cash Register + Display Weapons
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.72, 0.62), m.counterWoodMat);
  counterBase.position.set(0, WEAPON_SHOP_FLOOR_Y + 0.36, -0.62);
  group.add(counterBase);

  const counterGlassBox = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.28, 0.6), m.glassMat);
  counterGlassBox.position.set(0, WEAPON_SHOP_FLOOR_Y + 0.86, -0.62);
  group.add(counterGlassBox);

  const counterTopRail = new THREE.Mesh(new THREE.BoxGeometry(3.94, 0.04, 0.64), m.darkSteelMat);
  counterTopRail.position.set(0, WEAPON_SHOP_FLOOR_Y + 1.02, -0.62);
  group.add(counterTopRail);

  // Sample Weapon Display inside Glass Countertop
  const showcasePistol = createPistolMesh();
  showcasePistol.scale.setScalar(1.4);
  showcasePistol.position.set(-1.1, WEAPON_SHOP_FLOOR_Y + 0.8, -0.6);
  showcasePistol.rotation.set(Math.PI / 2, 0, 0.4);
  markNoShadow(showcasePistol);
  group.add(showcasePistol);

  const showcaseKhukuri = createKhukuriMesh();
  showcaseKhukuri.scale.setScalar(1.2);
  showcaseKhukuri.position.set(0.0, WEAPON_SHOP_FLOOR_Y + 0.8, -0.6);
  showcaseKhukuri.rotation.set(Math.PI / 2, 0, -0.2);
  markNoShadow(showcaseKhukuri);
  group.add(showcaseKhukuri);

  // Counter Cash Register + Hanging "BUY WEAPONS · हतियार बिक्री" Overhead Sign
  const cashRegister = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.34), m.darkSteelMat);
  cashRegister.position.set(1.25, WEAPON_SHOP_FLOOR_Y + 1.12, -0.64);
  group.add(cashRegister);
  const regDisplay = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  regDisplay.position.set(1.25, WEAPON_SHOP_FLOOR_Y + 1.24, -0.62);
  group.add(regDisplay);

  const counterSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 0.32),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture('🔫 BUY WEAPONS · [R] हतियार किन्नुहोस्', '#090d16', '#fde047', maxAniso),
    })
  );
  counterSign.position.set(0, WEAPON_SHOP_FLOOR_Y + 2.28, -0.6);
  group.add(counterSign);

  // 8. Side Armory Shelves, Ammo Crates & Shooting Target Board
  // Left wall crate & ammo boxes
  const leftCrate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 1.35), m.woodCrateMat);
  leftCrate.position.set(-3.25, WEAPON_SHOP_FLOOR_Y + 0.28, -1.1);
  group.add(leftCrate);
  const ammoBoxTop = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.42), m.ammoCrateGreenMat);
  ammoBoxTop.position.set(-3.25, WEAPON_SHOP_FLOOR_Y + 0.72, -1.3);
  group.add(ammoBoxTop);
  const ammoBoxTop2 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.42), m.ammoCrateGreenMat);
  ammoBoxTop2.position.set(-3.25, WEAPON_SHOP_FLOOR_Y + 0.72, -0.78);
  group.add(ammoBoxTop2);

  // Right wall crate & concentric bullseye target poster
  const rightCrate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 1.35), m.ammoCrateGreenMat);
  rightCrate.position.set(3.25, WEAPON_SHOP_FLOOR_Y + 0.28, -1.1);
  group.add(rightCrate);

  const targetGroup = new THREE.Group();
  targetGroup.position.set(WEAPON_SHOP_HALF_W - 0.25, WEAPON_SHOP_FLOOR_Y + 1.55, -0.9);
  targetGroup.rotation.y = -Math.PI / 2;
  const targetOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 18), m.targetWhiteMat);
  targetOuter.rotation.x = Math.PI / 2;
  targetGroup.add(targetOuter);
  const targetMid = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), m.targetRedMat);
  targetMid.rotation.x = Math.PI / 2;
  targetGroup.add(targetMid);
  const targetBull = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 14), m.darkSteelMat);
  targetBull.rotation.x = Math.PI / 2;
  targetGroup.add(targetBull);
  markNoShadow(targetGroup);
  group.add(targetGroup);

  // 9. Uniformed Shopkeeper / Armorer NPC behind Sales Counter
  const shopkeeper: BankStaffRig = createBankStaffRig('manager', '#d59970', '#18181b', maxAniso);
  shopkeeper.group.position.set(0, WEAPON_SHOP_FLOOR_Y, -1.42);
  shopkeeper.group.rotation.y = 0; // Facing entrance (+Z)
  group.add(shopkeeper.group);

  if (!isSoftwareGl) {
    group.traverse((ch) => {
      if (
        ch instanceof THREE.Mesh &&
        !ch.userData?.noShadow &&
        ch.material !== m.glassMat &&
        !(ch.material instanceof THREE.MeshBasicMaterial)
      ) {
        ch.castShadow = true;
        ch.receiveShadow = true;
      }
    });
  }

  const instance: ManagedWeaponShopInstance = {
    spec,
    group,
    cutawayGroup,
    leftDoorPivot,
    rightDoorPivot,
    doorOpenProgress: 0,
    groundY,
    heroInside: false,
    update(elapsed: number, dt: number, heroX: number, heroZ: number) {
      const local = worldToWeaponShopLocal(spec, heroX, heroZ);
      const inside =
        Math.abs(local.lx) <= WEAPON_SHOP_HALF_W - 0.05 &&
        Math.abs(local.lz) <= WEAPON_SHOP_HALF_D - 0.05;
      instance.heroInside = inside;
      cutawayGroup.visible = !inside;

      // Auto-open glass entrance doors when Hero approaches
      const nearFrontDoor =
        Math.abs(local.lx) < 2.1 && local.lz > 0.45 && local.lz < 4.9;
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

      // Shopkeeper idle animation behind counter (welcomes hero when inside!)
      const wave = inside ? -0.92 + Math.sin(elapsed * 4.5) * 0.22 : -0.35 + Math.sin(elapsed * 1.5) * 0.08;
      shopkeeper.leftArm.rotation.x = THREE.MathUtils.damp(shopkeeper.leftArm.rotation.x, -0.32, 8, dt);
      shopkeeper.rightArm.rotation.x = THREE.MathUtils.damp(shopkeeper.rightArm.rotation.x, wave, 8, dt);
      shopkeeper.head.rotation.y = inside
        ? THREE.MathUtils.clamp(local.lx * 0.22, -0.45, 0.45)
        : Math.sin(elapsed * 0.65) * 0.18;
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

export function getNearestWeaponShopInteract(
  shops: ManagedWeaponShopInstance[],
  heroX: number,
  heroZ: number
): WeaponShopInteractInfo | null {
  for (let i = 0; i < shops.length; i++) {
    const shop = shops[i];
    const local = worldToWeaponShopLocal(shop.spec, heroX, heroZ);
    // Inside lobby near the sales counter OR right inside entrance
    if (
      Math.abs(local.lx) <= 2.65 &&
      local.lz >= -0.35 &&
      local.lz <= 2.15
    ) {
      return {
        shopId: shop.spec.id,
        shopName: shop.spec.name,
        nepaliName: shop.spec.nepaliName,
      };
    }
  }
  return null;
}
