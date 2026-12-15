import * as THREE from 'three';
import {
  createSafeCanvasTexture,
  makeBrickWallTexture,
  makeCarvedStoneTexture,
  makeDhakaTexture,
  makeGlowingNewariWindowTexture,
  makeJhingatiRoofTexture,
  makeSignTexture,
  makeWoodBumpTexture,
} from './textures';

export type HomeRoomId = 'hall' | 'kitchen' | 'bedroom' | 'bathroom';
export type HomeInteractKind = 'rest' | 'snack';

export const HERO_HOME_BOUNDS = {
  minX: -4.0,
  maxX: 4.0,
  minZ: 0.65,
  maxZ: 8.65,
  floorY: 0.02,
} as const;

export interface HomeColliderRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Walkable architectural AABBs for Hero's 4-room Kathmandu house:
 *  - Exterior walls with open front door (x: -2.65..-1.15 at z: 0.65)
 *  - Interior partition walls with doorways:
 *      Hall <-> Kitchen: x = 0, z in [1.7, 3.65]
 *      Hall <-> Bedroom: z = 4.65, x in [-2.75, -1.2]
 *      Kitchen <-> Bathroom: z = 4.65, x in [1.25, 2.55]
 *      Bedroom <-> Bathroom: x = 0, z in [5.85, 7.15]
 *  - Major furniture footprints so Hero moves realistically around beds, sofas, counters & tub.
 */
export const HERO_HOME_COLLIDERS: HomeColliderRect[] = [
  // Exterior West & East walls
  { minX: -4.08, maxX: -3.76, minZ: 0.6, maxZ: 8.7 },
  { minX: 3.76, maxX: 4.08, minZ: 0.6, maxZ: 8.7 },
  // Exterior South back wall
  { minX: -4.08, maxX: 4.08, minZ: 8.42, maxZ: 8.72 },
  // Exterior North front wall (split around front doorway x: -2.65..-1.15)
  { minX: -4.08, maxX: -2.65, minZ: 0.56, maxZ: 0.88 },
  { minX: -1.15, maxX: 4.08, minZ: 0.56, maxZ: 0.88 },

  // Central N-S partition (x = 0): split by Hall<->Kitchen (1.7..3.65) & Bedroom<->Bathroom (5.85..7.15)
  { minX: -0.1, maxX: 0.1, minZ: 0.78, maxZ: 1.7 },
  { minX: -0.1, maxX: 0.1, minZ: 3.65, maxZ: 5.85 },
  { minX: -0.1, maxX: 0.1, minZ: 7.15, maxZ: 8.55 },

  // Central E-W partition (z = 4.65): split by Hall<->Bedroom (-2.75..-1.2) & Kitchen<->Bathroom (1.25..2.55)
  { minX: -3.9, maxX: -2.75, minZ: 4.55, maxZ: 4.75 },
  { minX: -1.2, maxX: 1.25, minZ: 4.55, maxZ: 4.75 },
  { minX: 2.55, maxX: 3.9, minZ: 4.55, maxZ: 4.75 },

  // Hall furniture: West sofa, coffee table, TV stand
  { minX: -3.78, maxX: -2.95, minZ: 1.9, maxZ: 3.75 },
  { minX: -2.52, maxX: -1.72, minZ: 2.45, maxZ: 3.18 },
  { minX: -0.62, maxX: -0.08, minZ: 2.15, maxZ: 3.45 },

  // Kitchen furniture: East L-counter, fridge, central dining table
  { minX: 3.05, maxX: 3.84, minZ: 0.9, maxZ: 3.65 },
  { minX: 2.95, maxX: 3.84, minZ: 3.82, maxZ: 4.56 },
  { minX: 1.12, maxX: 2.28, minZ: 2.05, maxZ: 3.05 },

  // Bedroom furniture: Double bed, wardrobe, study desk
  { minX: -3.2, maxX: -1.75, minZ: 6.42, maxZ: 8.42 },
  { minX: -3.82, maxX: -3.15, minZ: 4.92, maxZ: 6.18 },
  { minX: -1.28, maxX: -0.22, minZ: 7.72, maxZ: 8.44 },

  // Bathroom furniture: Shower enclosure, vanity & commode
  { minX: 2.75, maxX: 3.82, minZ: 6.95, maxZ: 8.45 },
  { minX: 1.45, maxX: 2.55, minZ: 7.82, maxZ: 8.46 },
  { minX: 0.42, maxX: 1.05, minZ: 7.72, maxZ: 8.45 },
];

export function isPointInsideHeroHome(x: number, z: number, pad = 0.05): boolean {
  return (
    x >= HERO_HOME_BOUNDS.minX - pad &&
    x <= HERO_HOME_BOUNDS.maxX + pad &&
    z >= HERO_HOME_BOUNDS.minZ - pad &&
    z <= HERO_HOME_BOUNDS.maxZ + pad
  );
}

export function getHomeRoomAt(x: number, z: number): HomeRoomId | null {
  if (!isPointInsideHeroHome(x, z, 0)) return null;
  if (z < 4.65) {
    return x < 0 ? 'hall' : 'kitchen';
  }
  return x < 0 ? 'bedroom' : 'bathroom';
}

export function getHomeInteractiveZone(x: number, z: number): HomeInteractKind | null {
  const room = getHomeRoomAt(x, z);
  if (room === 'bedroom') return 'rest';
  if (room === 'kitchen') return 'snack';
  return null;
}

export function getHomeRoomLabel(room: HomeRoomId): string {
  switch (room) {
    case 'hall':
      return '🏠 Home Hall · बैठक कोठा';
    case 'kitchen':
      return '🍳 Home Kitchen · भान्सा कोठा';
    case 'bedroom':
      return '🛏️ Bedroom · सुत्ने कोठा';
    case 'bathroom':
      return '🚿 Bathroom · बाथरुम';
  }
}

export interface HeroHomeHouseHandle {
  group: THREE.Group;
  update: (
    elapsed: number,
    dt: number,
    rainIntensity: number,
    heroInside: boolean,
    heroX?: number,
    heroZ?: number
  ) => void;
  dispose: () => void;
}

interface BulbEntry {
  phase: number;
  baseColorIdx: number;
  basePos: THREE.Vector3;
}

const _bulbColor = new THREE.Color();
const _altColor = new THREE.Color();
const _bulbDummy = new THREE.Object3D();

const JILI_MILI_PALETTE = [
  new THREE.Color(0xfef08a),
  new THREE.Color(0xff9e1b),
  new THREE.Color(0xf43f5e),
  new THREE.Color(0x34d399),
  new THREE.Color(0x38bdf8),
  new THREE.Color(0xfbbf24),
];

function makeTileFloorTexture(
  cA: string,
  cB: string,
  groutColor: string,
  tiles = 8,
  maxAniso = 4
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const step = 512 / tiles;
  ctx.fillStyle = groutColor;
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? cA : cB;
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }
  const tex = createSafeCanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodPlankFloorTexture(
  baseHex: string,
  darkHex: string,
  maxAniso = 4
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 42;
  for (let row = 0; row < Math.ceil(512 / plankH); row++) {
    const y = row * plankH;
    ctx.fillStyle = row % 2 === 0 ? baseHex : darkHex;
    ctx.fillRect(0, y, 512, plankH - 2);
    ctx.fillStyle = 'rgba(42, 22, 10, 0.35)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);

    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(72, 38, 16, 0.16)';
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 3; g++) {
      ctx.beginPath();
      ctx.moveTo(0, y + 8 + g * 11);
      ctx.bezierCurveTo(160, y + 4 + g * 12, 340, y + 14 + g * 9, 512, y + 8 + g * 11);
      ctx.stroke();
    }
    const jointX = ((row * 173 + 90) % 440) + 32;
    ctx.fillRect(jointX, y, 2, plankH);
  }
  const tex = createSafeCanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJhingatiGableSlope(
  width: number,
  depth: number,
  rise: number,
  roofMat: THREE.Material,
  woodMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const halfW = width / 2;
  const halfD = depth / 2;
  const ridgeHalfW = halfW - 0.38;

  const segX = 16;
  const segZ = 8;
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const buildSlope = (zSign: number) => {
    const baseVertex = positions.length / 3;
    for (let iz = 0; iz <= segZ; iz++) {
      const tz = iz / segZ;
      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX;
        const sx = (tx - 0.5) * 2;
        const curHalfW = THREE.MathUtils.lerp(ridgeHalfW, halfW, tz);
        const x = sx * curHalfW;
        const z = zSign * tz * halfD;
        const edgeRatio = Math.abs(sx);
        const sag = Math.sin(tz * Math.PI) * rise * 0.14;
        const cornerLift = Math.pow(tz, 1.8) * Math.pow(edgeRatio, 2.2) * rise * 0.25;
        const y = rise * (1 - tz) - sag + cornerLift;
        positions.push(x, y, z);
        uvs.push(tx * 4.5, tz * 2.5);
      }
    }
    const row = segX + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = baseVertex + iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        if (zSign > 0) indices.push(a, c, b, b, c, d);
        else indices.push(a, b, c, b, d, c);
      }
    }
  };

  buildSlope(-1);
  buildSlope(1);

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  g.add(new THREE.Mesh(geo, roofMat));

  const ridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, ridgeHalfW * 2.04, 10),
    woodMat
  );
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = rise + 0.04;
  g.add(ridge);

  [-halfD + 0.06, halfD - 0.06].forEach((fz) => {
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.09, 0.08), woodMat);
    fascia.position.set(0, -0.02, fz);
    g.add(fascia);
  });

  [-1, 1].forEach((xSign) => {
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-halfD * 0.88, 0);
    gableShape.lineTo(halfD * 0.88, 0);
    gableShape.lineTo(0, rise * 0.96);
    gableShape.closePath();

    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: 0.12,
      bevelEnabled: false,
    });
    gableGeo.rotateY(Math.PI / 2);
    const gable = new THREE.Mesh(gableGeo, woodMat);
    gable.position.set(xSign * (ridgeHalfW - 0.12), 0.02, 0);
    g.add(gable);
  });

  return g;
}

function createAnkhijhyaWindow(
  w: number,
  h: number,
  glowMat: THREE.Material,
  woodMat: THREE.Material,
  brassMat: THREE.Material
): THREE.Group {
  const win = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, h + 0.24, 0.14), woodMat);
  win.add(frame);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMat);
  glass.position.z = 0.075;
  win.add(glass);

  [-0.22, 0, 0.22].forEach((mx) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.036, h, 0.04), woodMat);
    bar.position.set(mx * w, 0, 0.09);
    win.add(bar);
  });
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.09, 0.22), woodMat);
  sill.position.set(0, -h / 2 - 0.08, 0.04);
  win.add(sill);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), brassMat);
  finial.position.set(0, h / 2 + 0.16, 0.06);
  win.add(finial);
  return win;
}

export function createHeroHomeHouse(
  maxAniso = 4,
  isSoftwareGl = false,
  homeTitle = 'मेरो घर · HERO HOME'
): HeroHomeHouseHandle {
  const group = new THREE.Group();
  const cutawayExteriorGroup = new THREE.Group();
  group.add(cutawayExteriorGroup);

  const disposableTextures: THREE.Texture[] = [];
  const regTex = <T extends THREE.Texture>(tex: T): T => {
    disposableTextures.push(tex);
    return tex;
  };

  const houseW = HERO_HOME_BOUNDS.maxX - HERO_HOME_BOUNDS.minX; // 8.0m
  const houseD = HERO_HOME_BOUNDS.maxZ - HERO_HOME_BOUNDS.minZ; // 8.0m
  const centerZ = (HERO_HOME_BOUNDS.minZ + HERO_HOME_BOUNDS.maxZ) * 0.5; // 4.65
  const groundH = 2.72;

  // Textures & materials
  const brickTex = regTex(makeBrickWallTexture('#9e381c', '#d8c5ad', maxAniso));
  brickTex.repeat.set(3.2, 2.0);
  const stoneTex = regTex(makeCarvedStoneTexture(maxAniso));
  stoneTex.repeat.set(4, 1);
  const woodBump = regTex(makeWoodBumpTexture(maxAniso));
  woodBump.repeat.set(2, 2);
  const jhingatiTex = regTex(makeJhingatiRoofTexture(maxAniso));
  jhingatiTex.repeat.set(3.6, 2.6);
  const glowingWinTex = regTex(makeGlowingNewariWindowTexture(maxAniso));
  const dhakaTex = regTex(makeDhakaTexture(maxAniso));
  dhakaTex.repeat.set(2, 2);
  const hallWoodFloorTex = regTex(makeWoodPlankFloorTexture('#b77b47', '#a66b3a', maxAniso));
  hallWoodFloorTex.repeat.set(2.5, 2.5);
  const bedWoodFloorTex = regTex(makeWoodPlankFloorTexture('#8d5830', '#7c4c27', maxAniso));
  bedWoodFloorTex.repeat.set(2.5, 2.5);
  const kitchenTileTex = regTex(makeTileFloorTexture('#f5efe6', '#d6ccc2', '#9b8d7e', 8, maxAniso));
  kitchenTileTex.repeat.set(2, 2);
  const bathTileTex = regTex(makeTileFloorTexture('#e0f2fe', '#bae6fd', '#7dd3fc', 10, maxAniso));
  bathTileTex.repeat.set(2, 2);

  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.88,
    metalness: 0.05,
  });
  const innerWallMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe2,
    roughness: 0.85,
  });
  const bathWallMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.42,
    metalness: 0.05,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b1f10,
    bumpMap: woodBump,
    bumpScale: 0.008,
    roughness: 0.65,
  });
  const carvedWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c2e16,
    bumpMap: woodBump,
    bumpScale: 0.009,
    roughness: 0.6,
  });
  const lightOakMat = new THREE.MeshStandardMaterial({
    color: 0x9b6438,
    bumpMap: woodBump,
    bumpScale: 0.006,
    roughness: 0.6,
  });
  const jhingatiMat = new THREE.MeshStandardMaterial({
    map: jhingatiTex,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const glowWinMat = new THREE.MeshStandardMaterial({
    map: glowingWinTex,
    emissiveMap: glowingWinTex,
    emissive: 0xffb347,
    emissiveIntensity: 1.0,
    roughness: 0.42,
  });
  const signTex = regTex(makeSignTexture(homeTitle, '#3f1e10', '#fde68a', maxAniso));
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: 0xffcf77,
    emissiveIntensity: 0.48,
    roughness: 0.36,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x18181b });

  // --------------------------------------------------------------------------
  // 1. STONE PLINTH & 4 DISTINCT ROOM FLOORS
  // --------------------------------------------------------------------------
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.3, 0.14, houseD + 0.26),
    stoneMat
  );
  plinth.position.set(0, -0.05, centerZ);
  group.add(plinth);

  // Front Entrance Porch Steps & Threshold Mat (x: -2.9..-0.9, z: -0.15..0.72)
  const porchBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 0.92), stoneMat);
  porchBase.position.set(-1.9, 0.015, 0.24);
  group.add(porchBase);

  const welcomeMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.018, 0.52),
    new THREE.MeshStandardMaterial({ map: dhakaTex, roughness: 0.88 })
  );
  welcomeMat.position.set(-1.9, 0.048, 0.45);
  group.add(welcomeMat);

  // Room Floor Slabs (y = 0.025)
  const makeFloorSlab = (
    w: number,
    d: number,
    x: number,
    z: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, HERO_HOME_BOUNDS.floorY + 0.005, z);
    group.add(m);
  };

  makeFloorSlab(3.92, 3.92, -1.96, 2.7, new THREE.MeshStandardMaterial({ map: hallWoodFloorTex, roughness: 0.62 }));
  makeFloorSlab(3.92, 3.92, 1.96, 2.7, new THREE.MeshStandardMaterial({ map: kitchenTileTex, roughness: 0.38 }));
  makeFloorSlab(3.92, 3.92, -1.96, 6.6, new THREE.MeshStandardMaterial({ map: bedWoodFloorTex, roughness: 0.65 }));
  makeFloorSlab(3.92, 3.92, 1.96, 6.6, new THREE.MeshStandardMaterial({ map: bathTileTex, roughness: 0.24, metalness: 0.06 }));

  // --------------------------------------------------------------------------
  // 2. LOWER / PERMANENT WALLS + CUTAWAY FRONT TRANSOM
  // --------------------------------------------------------------------------
  const addWallBox = (
    parent: THREE.Group,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    y0: number,
    h: number,
    mat: THREE.Material
  ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((minX + maxX) * 0.5, y0 + h * 0.5, (minZ + maxZ) * 0.5);
    parent.add(mesh);
  };

  // West & East Side Walls (2.68m permanent height for interior room framing)
  addWallBox(group, -4.02, -3.82, 0.65, 8.65, 0, groundH, brickMat);
  addWallBox(group, 3.82, 4.02, 0.65, 8.65, 0, groundH, brickMat);
  // Inner plaster skins on West/East
  addWallBox(group, -3.82, -3.79, 0.8, 8.5, 0, groundH - 0.04, innerWallMat);
  addWallBox(group, 3.79, 3.82, 0.8, 4.65, 0, groundH - 0.04, innerWallMat);
  addWallBox(group, 3.79, 3.82, 4.65, 8.5, 0, groundH - 0.04, bathWallMat);

  // Back South Wall
  addWallBox(group, -4.02, 4.02, 8.46, 8.66, 0, groundH, brickMat);
  addWallBox(group, -3.8, 0.0, 8.43, 8.46, 0, groundH - 0.04, innerWallMat);
  addWallBox(group, 0.0, 3.8, 8.43, 8.46, 0, groundH - 0.04, bathWallMat);

  // Front North Wall (permanent lower waist section + doorway posts; upper part goes in cutawayExteriorGroup so camera looking from front sees inside!)
  addWallBox(group, -4.02, -2.65, 0.64, 0.84, 0, 1.05, brickMat);
  addWallBox(group, -1.15, 4.02, 0.64, 0.84, 0, 1.05, brickMat);
  // Upper part of front wall hides cleanly when Hero enters Home
  addWallBox(cutawayExteriorGroup, -4.02, -2.65, 0.64, 0.84, 1.05, groundH - 1.05, brickMat);
  addWallBox(cutawayExteriorGroup, -2.65, -1.15, 0.64, 0.84, 2.15, groundH - 2.15, brickMat);
  addWallBox(cutawayExteriorGroup, -1.15, 4.02, 0.64, 0.84, 1.05, groundH - 1.05, brickMat);

  // Carved Front Doorway Timber Jambs + Open Wooden Door Leaf (swung inside left!)
  [-2.66, -1.14].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.22, 0.24), carvedWoodMat);
    post.position.set(px, 1.11, 0.74);
    group.add(post);
  });
  const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.16, 0.28), carvedWoodMat);
  doorLintel.position.set(-1.9, 2.22, 0.74);
  group.add(doorLintel);

  const DOOR_CLOSED_ROT = Math.PI / 2;
  const DOOR_OPEN_ROT = 0.08;
  const openDoorPivot = new THREE.Group();
  openDoorPivot.position.set(-2.59, 0.02, 0.76);
  openDoorPivot.rotation.y = DOOR_CLOSED_ROT;
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.12, 1.38), darkWoodMat);
  doorLeaf.position.set(0, 1.06, 0.69);
  openDoorPivot.add(doorLeaf);
  [-0.036, 0.036].forEach((fx) => {
    [0.62, 1.54].forEach((py) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.66, 0.96), carvedWoodMat);
      panel.position.set(fx, py, 0.69);
      openDoorPivot.add(panel);
    });
    const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), brassMat);
    doorKnob.position.set(fx + Math.sign(fx) * 0.025, 1.02, 1.2);
    openDoorPivot.add(doorKnob);
  });
  group.add(openDoorPivot);

  // Front Exterior Kitchen Window (visible low waist trim + upper glow window in cutaway)
  const frontWinLow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.24), carvedWoodMat);
  frontWinLow.position.set(1.85, 1.04, 0.72);
  group.add(frontWinLow);
  const frontKitchenWin = createAnkhijhyaWindow(1.68, 1.08, glowWinMat, carvedWoodMat, brassMat);
  frontKitchenWin.position.set(1.85, 1.68, 0.62);
  frontKitchenWin.rotation.y = Math.PI;
  cutawayExteriorGroup.add(frontKitchenWin);

  // Interior Partition Walls (1.85m cozy cutaway height so all 4 rooms read clearly!)
  const partH = 1.92;
  // Central N-S spine (x = 0)
  addWallBox(group, -0.07, 0.07, 0.84, 1.7, 0, partH, innerWallMat);
  addWallBox(group, -0.07, 0.07, 3.65, 5.85, 0, partH, innerWallMat);
  addWallBox(group, -0.07, 0.07, 7.15, 8.46, 0, partH, bathWallMat);

  // Central E-W spine (z = 4.65)
  addWallBox(group, -3.82, -2.75, 4.58, 4.72, 0, partH, innerWallMat);
  addWallBox(group, -1.2, 1.25, 4.58, 4.72, 0, partH, innerWallMat);
  addWallBox(group, 2.55, 3.82, 4.58, 4.72, 0, partH, bathWallMat);

  // Interior timber door frames over open archways
  const addDoorArchHeader = (x: number, z: number, width: number, rotY = 0) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.14, 0.2), lightOakMat);
    beam.position.set(x, partH + 0.04, z);
    beam.rotation.y = rotY;
    group.add(beam);
  };
  addDoorArchHeader(-1.97, 4.65, 1.55, 0);
  addDoorArchHeader(1.9, 4.65, 1.3, 0);
  addDoorArchHeader(0, 2.68, 1.95, Math.PI / 2);
  addDoorArchHeader(0, 6.5, 1.3, Math.PI / 2);

  // --------------------------------------------------------------------------
  // 3. FURNISHED 4 ROOMS: HALL, KITCHEN, BEDROOM, BATHROOM
  // --------------------------------------------------------------------------
  const fabricSofaMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 });
  const ceramicWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.05 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.25, metalness: 0.18 });

  // --- ROOM 1: HALL (Front-Left) ---
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.016, 1.95),
    new THREE.MeshStandardMaterial({ map: dhakaTex, roughness: 0.9 })
  );
  rug.position.set(-2.05, 0.032, 2.8);
  group.add(rug);

  // L-Sofa base + back + throw cushions
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 1.8), fabricSofaMat);
  sofaBase.position.set(-3.36, 0.2, 2.82);
  group.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 1.8), fabricSofaMat);
  sofaBack.position.set(-3.66, 0.56, 2.82);
  group.add(sofaBack);
  [-0.55, 0.0, 0.55].forEach((cz) => {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.38), cushionMat);
    pillow.position.set(-3.45, 0.52, 2.82 + cz);
    pillow.rotation.z = -0.18;
    group.add(pillow);
  });

  // Coffee table + tea pot
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.32, 0.68), lightOakMat);
  coffeeTbl.position.set(-2.12, 0.18, 2.82);
  group.add(coffeeTbl);
  const glassTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.03, 0.72),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.75 })
  );
  glassTop.position.set(-2.12, 0.355, 2.82);
  group.add(glassTop);
  const teacup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.09, 10), ceramicWhiteMat);
  teacup.position.set(-2.1, 0.415, 2.82);
  group.add(teacup);

  // TV Console + Glowing Wall TV against partition wall (x = -0.35, z = 2.8)
  const tvStand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 1.25), darkWoodMat);
  tvStand.position.set(-0.34, 0.24, 2.8);
  group.add(tvStand);
  const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.06), darkMetalMat);
  tvFrame.position.set(-0.22, 0.92, 2.8);
  group.add(tvFrame);
  const tvScreenMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.58,
    roughness: 0.2,
  });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.52), tvScreenMat);
  tvScreen.rotation.y = -Math.PI / 2;
  tvScreen.position.set(-0.265, 0.92, 2.8);
  group.add(tvScreen);

  // Potted indoor plant in corner
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.12, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 })
  );
  pot.position.set(-3.45, 0.16, 1.22);
  group.add(pot);
  const plantLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), plantLeafMat);
    leaf.position.set(-3.45 + Math.cos(a) * 0.1, 0.42, 1.22 + Math.sin(a) * 0.1);
    leaf.rotation.z = Math.cos(a) * 0.55;
    leaf.rotation.x = Math.sin(a) * 0.55;
    group.add(leaf);
  }

  // --- ROOM 2: KITCHEN & DINING (Front-Right) ---
  // Granite Kitchen Counter along East wall
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 2.65), lightOakMat);
  counterBase.position.set(3.45, 0.43, 2.28);
  group.add(counterBase);
  const counterSlab = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 2.72), graniteMat);
  counterSlab.position.set(3.44, 0.87, 2.28);
  group.add(counterSlab);

  // Stainless steel sink + gooseneck tap
  const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.52), chromeMat);
  sinkBasin.position.set(3.42, 0.91, 1.55);
  group.add(sinkBasin);
  const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 8), chromeMat);
  tapStem.position.set(3.64, 1.02, 1.55);
  group.add(tapStem);

  // Cooktop + Steel Pot on Kitchen Counter
  const stoveTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.62), darkMetalMat);
  stoveTop.position.set(3.42, 0.92, 2.75);
  group.add(stoveTop);
  const cookingPot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.14, 12), chromeMat);
  cookingPot.position.set(3.42, 1.01, 2.62);
  group.add(cookingPot);

  // Tall Refrigerator (x: 3.38, z: 4.18)
  const fridgeBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.72, 0.68),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.52 })
  );
  fridgeBody.position.set(3.38, 0.88, 4.18);
  group.add(fridgeBody);
  const fridgeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), chromeMat);
  fridgeHandle.position.set(2.99, 1.08, 4.02);
  group.add(fridgeHandle);

  // Dining Table & 2 Benches/Chairs
  const diningTbl = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.88), carvedWoodMat);
  diningTbl.position.set(1.7, 0.74, 2.55);
  group.add(diningTbl);
  [
    [-0.44, -0.34],
    [0.44, -0.34],
    [-0.44, 0.34],
    [0.44, 0.34],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), darkWoodMat);
    leg.position.set(1.7 + lx, 0.38, 2.55 + lz);
    group.add(leg);
  });
  // Fruit bowl on dining table
  const fruitBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.09, 0.08, 12), brassMat);
  fruitBowl.position.set(1.7, 0.81, 2.55);
  group.add(fruitBowl);
  [1.12, 2.28].forEach((cx) => {
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.38), lightOakMat);
    chairSeat.position.set(cx, 0.44, 2.55);
    group.add(chairSeat);
    const chairLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), darkWoodMat);
    chairLeg.position.set(cx, 0.22, 2.55);
    group.add(chairLeg);
  });

  // --- ROOM 3: BEDROOM (Back-Left) ---
  // Double Wooden Bed (x: -2.48, z: 7.42)
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.32, 1.94), carvedWoodMat);
  bedFrame.position.set(-2.48, 0.18, 7.42);
  group.add(bedFrame);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.88, 0.12), darkWoodMat);
  headboard.position.set(-2.48, 0.56, 8.34);
  group.add(headboard);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.2, 1.82), ceramicWhiteMat);
  mattress.position.set(-2.48, 0.44, 7.4);
  group.add(mattress);
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 0.22, 1.18),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.85 })
  );
  blanket.position.set(-2.48, 0.45, 7.06);
  group.add(blanket);
  [-2.78, -2.18].forEach((px) => {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.32), ceramicWhiteMat);
    pillow.position.set(px, 0.58, 8.06);
    group.add(pillow);
  });

  // Nightstand + Warm Bedside Lamp
  const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.44), darkWoodMat);
  nightstand.position.set(-3.46, 0.25, 8.1);
  group.add(nightstand);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.16, 0.22, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.25,
      roughness: 0.4,
    })
  );
  lampShade.position.set(-3.46, 0.66, 8.1);
  group.add(lampShade);

  // Tall Wooden Wardrobe (x: -3.48, z: 5.55)
  const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.82, 1.16), darkWoodMat);
  wardrobe.position.set(-3.48, 0.93, 5.55);
  group.add(wardrobe);

  // Study Desk + Laptop (x: -0.75, z: 8.05)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.72, 0.56), lightOakMat);
  desk.position.set(-0.75, 0.38, 8.08);
  group.add(desk);
  const laptopScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.24, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x60a5fa, emissiveIntensity: 0.7 })
  );
  laptopScreen.position.set(-0.75, 0.87, 8.18);
  laptopScreen.rotation.x = -0.18;
  group.add(laptopScreen);

  // --- ROOM 4: BATHROOM (Back-Right) ---
  // Glass Walk-in Shower Enclosure (x: 3.3, z: 7.7)
  const showerTray = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 1.36), ceramicWhiteMat);
  showerTray.position.set(3.28, 0.06, 7.72);
  group.add(showerTray);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
    metalness: 0.15,
  });
  const glassFront = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.75, 1.36), glassMat);
  glassFront.position.set(2.82, 0.92, 7.72);
  group.add(glassFront);
  const showerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.05, 12), chromeMat);
  showerHead.position.set(3.45, 1.76, 7.72);
  group.add(showerHead);

  // Vanity Cabinet + Sink + Glowing Mirror (x: 2.0, z: 8.14)
  const vanity = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.78, 0.5), lightOakMat);
  vanity.position.set(2.0, 0.41, 8.14);
  group.add(vanity);
  const sinkBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.12, 12), ceramicWhiteMat);
  sinkBowl.position.set(2.0, 0.85, 8.12);
  group.add(sinkBowl);
  const mirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.68, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x93c5fd, emissiveIntensity: 0.32, roughness: 0.1, metalness: 0.85 })
  );
  mirror.position.set(2.0, 1.38, 8.38);
  group.add(mirror);

  // Ceramic Toilet (x: 0.74, z: 8.08)
  const toiletBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.38, 12), ceramicWhiteMat);
  toiletBase.position.set(0.74, 0.21, 7.98);
  group.add(toiletBase);
  const toiletTank = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 0.2), ceramicWhiteMat);
  toiletTank.position.set(0.74, 0.56, 8.26);
  group.add(toiletTank);

  // Warm Interior Ceiling Strip (lit softly by engine homeFillLight without extra dynamic PointLight)
  const ceilingGlowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.04, 0.35),
    new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
  );
  ceilingGlowStrip.position.set(0, 2.75, centerZ);
  group.add(ceilingGlowStrip);

  // --------------------------------------------------------------------------
  // 4. EXTERIOR UPPER STORY, ROOF, GAJUR, SIGNBOARD & JILI MILI FAIRY LIGHTS
  //    (Placed in cutawayExteriorGroup -> hides smoothly when Hero walks indoors!)
  // --------------------------------------------------------------------------
  // Front Porch Pali Canopy & House Name Signboard
  const frontPali = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.56, 0.1, 0.96),
    jhingatiMat
  );
  frontPali.position.set(0, groundH + 0.08, HERO_HOME_BOUNDS.minZ - 0.38);
  frontPali.rotation.x = 0.28;
  cutawayExteriorGroup.add(frontPali);

  const signBacking = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.76, 0.08), carvedWoodMat);
  signBacking.position.set(-0.2, groundH + 0.28, HERO_HOME_BOUNDS.minZ - 0.64);
  cutawayExteriorGroup.add(signBacking);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(3.26, 0.64), signMat);
  signFace.position.set(-0.2, groundH + 0.28, HERO_HOME_BOUNDS.minZ - 0.69);
  signFace.rotation.y = Math.PI;
  cutawayExteriorGroup.add(signFace);

  // Second-Floor Cozy Loft Body + Carved Newari Windows
  const f2Y = groundH;
  const f2H = 2.05;
  const f2Body = new THREE.Mesh(new THREE.BoxGeometry(houseW - 0.2, f2H, houseD - 0.2), brickMat);
  f2Body.position.set(0, f2Y + f2H * 0.5, centerZ);
  cutawayExteriorGroup.add(f2Body);

  [-2.25, 0, 2.25].forEach((wx) => {
    const win = createAnkhijhyaWindow(1.18, 1.05, glowWinMat, carvedWoodMat, brassMat);
    win.position.set(wx, f2Y + 1.05, HERO_HOME_BOUNDS.minZ + 0.04);
    win.rotation.y = Math.PI;
    cutawayExteriorGroup.add(win);
  });

  // Projecting Carved Newari Timber Balcony (Balkoni) with Draped Woven Dhaka Tapestry
  const balDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.78), darkWoodMat);
  balDeck.position.set(0, f2Y + 0.22, HERO_HOME_BOUNDS.minZ - 0.34);
  cutawayExteriorGroup.add(balDeck);
  [-1.2, 0, 1.2].forEach((cx) => {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.62), carvedWoodMat);
    corbel.position.set(cx, f2Y + 0.06, HERO_HOME_BOUNDS.minZ - 0.24);
    corbel.rotation.x = -0.35;
    cutawayExteriorGroup.add(corbel);
  });
  const balTopRail = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.09, 0.1), carvedWoodMat);
  balTopRail.position.set(0, f2Y + 0.96, HERO_HOME_BOUNDS.minZ - 0.68);
  cutawayExteriorGroup.add(balTopRail);
  for (let bx = -1.48; bx <= 1.49; bx += 0.28) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.72, 7), carvedWoodMat);
    post.position.set(bx, f2Y + 0.59, HERO_HOME_BOUNDS.minZ - 0.68);
    cutawayExteriorGroup.add(post);
  }
  [-1.56, 1.56].forEach((sx) => {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.74, 0.7), carvedWoodMat);
    sideRail.position.set(sx, f2Y + 0.59, HERO_HOME_BOUNDS.minZ - 0.36);
    cutawayExteriorGroup.add(sideRail);
  });

  // Colorful Draped Embroidered Dhaka Rug over Front Balcony Rail
  const balconyRugMat = new THREE.MeshStandardMaterial({
    map: dhakaTex,
    roughness: 0.85,
  });
  const balconyRugFront = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.045), balconyRugMat);
  balconyRugFront.position.set(0.15, f2Y + 0.64, HERO_HOME_BOUNDS.minZ - 0.735);
  cutawayExteriorGroup.add(balconyRugFront);
  const balconyRugTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.14), balconyRugMat);
  balconyRugTop.position.set(0.15, f2Y + 1.0, HERO_HOME_BOUNDS.minZ - 0.69);
  cutawayExteriorGroup.add(balconyRugTop);

  // Colorful Tibetan/Nepali Prayer Flag Banner (Lungta) along Front Balcony Eave
  const flagPalette = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xeab308];
  const flagMats = flagPalette.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.76, side: THREE.DoubleSide })
  );
  const eaveRopeCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-4.05, f2Y + 1.82, HERO_HOME_BOUNDS.minZ - 0.24),
    new THREE.Vector3(0, f2Y + 1.54, HERO_HOME_BOUNDS.minZ - 0.24),
    new THREE.Vector3(4.05, f2Y + 1.82, HERO_HOME_BOUNDS.minZ - 0.24)
  );
  cutawayExteriorGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(eaveRopeCurve, 16, 0.01, 4, false), wireMat)
  );
  const lungtaGeo = new THREE.PlaneGeometry(0.24, 0.28);
  for (let i = 1; i <= 18; i++) {
    const pt = eaveRopeCurve.getPoint(i / 19);
    const f = new THREE.Mesh(lungtaGeo, flagMats[i % flagMats.length]);
    f.position.set(pt.x, pt.y - 0.14, pt.z);
    cutawayExteriorGroup.add(f);
  }

  // Grand Double-Sloped Jhingati Roof + Brass Gajur Pinnacle
  const roofBaseY = f2Y + f2H;
  const roofRise = 1.68;
  const mainRoof = createJhingatiGableSlope(
    houseW + 1.15,
    houseD + 1.15,
    roofRise,
    jhingatiMat,
    carvedWoodMat
  );
  mainRoof.position.set(0, roofBaseY, centerZ);
  cutawayExteriorGroup.add(mainRoof);

  const gajurBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.16, 12), brassMat);
  gajurBase.position.set(0, roofBaseY + roofRise + 0.12, centerZ);
  cutawayExteriorGroup.add(gajurBase);
  const gajurSpire = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.42, 12), brassMat);
  gajurSpire.position.set(0, roofBaseY + roofRise + 0.4, centerZ);
  cutawayExteriorGroup.add(gajurSpire);

  // Twinkling Jili Mili Fairy Lights along front Pali & Roof eaves
  const bulbEntries: BulbEntry[] = [];
  const addFairySwag = (start: THREE.Vector3, end: THREE.Vector3, sag: number, count: number) => {
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    cutawayExteriorGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.007, 4, false), wireMat)
    );
    for (let i = 0; i < count; i++) {
      bulbEntries.push({
        phase: i * 0.62 + start.x * 0.4 + start.y * 0.3,
        baseColorIdx: (i + Math.round(Math.abs(start.x))) % JILI_MILI_PALETTE.length,
        basePos: curve.getPoint((i + 0.5) / count).clone(),
      });
    }
  };
  addFairySwag(
    new THREE.Vector3(-4.15, groundH + 0.02, HERO_HOME_BOUNDS.minZ - 0.78),
    new THREE.Vector3(0, groundH + 0.02, HERO_HOME_BOUNDS.minZ - 0.78),
    0.22,
    14
  );
  addFairySwag(
    new THREE.Vector3(0, groundH + 0.02, HERO_HOME_BOUNDS.minZ - 0.78),
    new THREE.Vector3(4.15, groundH + 0.02, HERO_HOME_BOUNDS.minZ - 0.78),
    0.22,
    14
  );
  addFairySwag(
    new THREE.Vector3(-4.3, roofBaseY - 0.02, HERO_HOME_BOUNDS.minZ - 0.45),
    new THREE.Vector3(0, roofBaseY - 0.02, HERO_HOME_BOUNDS.minZ - 0.45),
    0.26,
    16
  );
  addFairySwag(
    new THREE.Vector3(0, roofBaseY - 0.02, HERO_HOME_BOUNDS.minZ - 0.45),
    new THREE.Vector3(4.3, roofBaseY - 0.02, HERO_HOME_BOUNDS.minZ - 0.45),
    0.26,
    16
  );

  const bulbGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const fairyBulbsMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbEntries.length);
  fairyBulbsMesh.frustumCulled = false;
  bulbEntries.forEach((b, i) => {
    _bulbDummy.position.copy(b.basePos);
    _bulbDummy.scale.setScalar(1);
    _bulbDummy.updateMatrix();
    fairyBulbsMesh.setMatrixAt(i, _bulbDummy.matrix);
    fairyBulbsMesh.setColorAt(i, JILI_MILI_PALETTE[b.baseColorIdx]);
  });
  fairyBulbsMesh.instanceMatrix.needsUpdate = true;
  if (fairyBulbsMesh.instanceColor) fairyBulbsMesh.instanceColor.needsUpdate = true;
  fairyBulbsMesh.computeBoundingSphere();
  cutawayExteriorGroup.add(fairyBulbsMesh);

  if (!isSoftwareGl) {
    group.traverse((ch) => {
      if (ch instanceof THREE.Mesh && !ch.userData?.noShadow && !(ch.material instanceof THREE.MeshBasicMaterial)) {
        ch.castShadow = !ch.material?.transparent;
        ch.receiveShadow = true;
      }
    });
  }

  let bulbColorAccum = 0.05;

  const update = (
    elapsed: number,
    dt: number,
    rainIntensity: number,
    heroInside: boolean,
    heroX = -1.9,
    heroZ = 2.3
  ) => {
    // Open front door smoothly as Hero nears threshold; close automatically once exited or deep inside
    const nearFrontDoor =
      Math.abs(heroX + 1.9) < 1.15 && heroZ > -0.22 && heroZ < 2.12;
    const targetDoorRot = nearFrontDoor ? DOOR_OPEN_ROT : DOOR_CLOSED_ROT;
    if (Math.abs(openDoorPivot.rotation.y - targetDoorRot) > 0.002) {
      openDoorPivot.rotation.y = THREE.MathUtils.damp(
        openDoorPivot.rotation.y,
        targetDoorRot,
        nearFrontDoor ? 11.5 : 8.5,
        dt
      );
    } else {
      openDoorPivot.rotation.y = targetDoorRot;
    }

    // Architectural dollhouse cutaway when Hero walks inside any of the 4 rooms!
    cutawayExteriorGroup.visible = !heroInside;

    const weatherGlowBoost = 1.0 + rainIntensity * 0.65;
    glowWinMat.emissiveIntensity =
      (0.98 + Math.sin(elapsed * 2.1) * 0.08) * weatherGlowBoost;
    if (heroInside) {
      tvScreenMat.emissiveIntensity = 0.48 + Math.sin(elapsed * 5.2) * 0.14;
    }

    if (!heroInside) {
      const dxHome = heroX;
      const dzHome = heroZ - 4.65;
      if (dxHome * dxHome + dzHome * dzHome < 1024) {
        bulbColorAccum += dt;
        if (bulbColorAccum >= 0.042) {
          bulbColorAccum = 0;
          for (let i = 0; i < bulbEntries.length; i++) {
            const b = bulbEntries[i];
            const wave = Math.sin(elapsed * 4.4 - b.phase);
            const fast = Math.sin(elapsed * 10.5 + b.phase * 2.3);
            const brightness = 0.55 + 0.45 * (wave * 0.6 + fast * 0.4 + 0.5);
            const c1 = JILI_MILI_PALETTE[b.baseColorIdx];
            const c2 = JILI_MILI_PALETTE[(b.baseColorIdx + 1) % JILI_MILI_PALETTE.length];
            const blend = 0.5 + 0.5 * Math.sin(elapsed * 1.4 + b.phase * 0.4);
            _bulbColor.copy(c1).lerp(_altColor.copy(c2), blend).multiplyScalar(brightness);
            fairyBulbsMesh.setColorAt(i, _bulbColor);
          }
          if (fairyBulbsMesh.instanceColor) {
            fairyBulbsMesh.instanceColor.needsUpdate = true;
          }
        }
      }
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        if (!obj.geometry?.userData?.shared) obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (!m?.userData?.shared) m.dispose();
          });
        } else if (!obj.material?.userData?.shared) {
          obj.material.dispose();
        }
      }
    });
    for (const tex of disposableTextures) {
      tex.dispose();
    }
  };

  return { group, update, dispose };
}
