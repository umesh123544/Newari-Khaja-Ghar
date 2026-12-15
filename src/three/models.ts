import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CustomerArchetypeId, DishId, IngredientId, RupeeDenomination } from '../game/data';
import {
  createSafeCanvasTexture,
  makeBanknoteTexture,
  makeBotanicalLeafSprigTexture,
  makeBrushedMetalBumpTexture,
  makeContactShadowTexture,
  makeDesignedPlateTexture,
  makeDhakaTexture,
  makeFabricTexture,
  makeFaceTexture,
  makeFoodBumpTexture,
  makeFoodTexture,
  makeGarmentTexture,
  makeGasCylinderLabelTexture,
  makeHammeredMetalBumpTexture,
  makeJarLabelTexture,
  makeJhingatiRoofTexture,
  makeLeafCanopyTexture,
  makeLicensePlateTexture,
  makeQRTexture,
  makeSignTexture,
  makeSkinBumpTexture,
  makeTerracottaTexture,
  makeTreeBarkBumpTexture,
  makeTreeBarkTexture,
  makeWoodBumpTexture,
  makeWoodTexture,
} from './textures';

export type HeroWeaponId = 'fists' | 'tools' | 'khukuri' | 'gun';
export type PickupWeaponId = 'tools' | 'khukuri' | 'gun';

export interface CustomerRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  anchor: THREE.Object3D;
  skullMat: THREE.MeshStandardMaterial;
}

export interface BankStaffRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
}

export interface StoveRig {
  group: THREE.Group;
  flameRing: THREE.Mesh;
  knob: THREE.Mesh;
  panGroup: THREE.Group;
  contentsGroup: THREE.Group;
  spatulaGroup: THREE.Group;
  oilRing: THREE.Mesh;
}

let cachedHammeredBump: THREE.Texture | null = null;
function getHammeredBump(maxAniso = 4): THREE.Texture {
  if (!cachedHammeredBump) {
    cachedHammeredBump = makeHammeredMetalBumpTexture(maxAniso);
  }
  return cachedHammeredBump;
}

let cachedBrushedBump: THREE.Texture | null = null;
function getBrushedBump(maxAniso = 4): THREE.Texture {
  if (!cachedBrushedBump) {
    cachedBrushedBump = makeBrushedMetalBumpTexture(maxAniso);
  }
  return cachedBrushedBump;
}

const cachedPlateTextures: Partial<
  Record<'brass_thal' | 'ceramic_mandala' | 'tapari_leaf', THREE.Texture>
> = {};
export function getPlateTexture(
  variant: 'brass_thal' | 'ceramic_mandala' | 'tapari_leaf',
  maxAniso = 4
): THREE.Texture {
  if (!cachedPlateTextures[variant]) {
    cachedPlateTextures[variant] = makeDesignedPlateTexture(variant, maxAniso);
  }
  return cachedPlateTextures[variant]!;
}

type FoodTexKind = 'chiura' | 'choila' | 'bara' | 'chatamari' | 'aalu_tama' | 'dhau';
const cachedFoodTextures: Partial<Record<FoodTexKind, THREE.Texture>> = {};
function getFoodTexture(kind: FoodTexKind, maxAniso = 4): THREE.Texture {
  if (!cachedFoodTextures[kind]) {
    cachedFoodTextures[kind] = makeFoodTexture(kind, maxAniso);
  }
  return cachedFoodTextures[kind]!;
}

type FoodBumpKind = 'chiura' | 'choila' | 'bara' | 'chatamari' | 'dhau';
const cachedFoodBumps: Partial<Record<FoodBumpKind, THREE.Texture>> = {};
function getFoodBumpTexture(kind: FoodBumpKind, maxAniso = 4): THREE.Texture {
  if (!cachedFoodBumps[kind]) {
    cachedFoodBumps[kind] = makeFoodBumpTexture(kind, maxAniso);
  }
  return cachedFoodBumps[kind]!;
}

let cachedBarkTex: THREE.Texture | null = null;
let cachedBarkBump: THREE.Texture | null = null;
const cachedLeafTextures: Partial<Record<'peepal' | 'blossom', THREE.Texture>> = {};
const cachedSprigTextures: Partial<Record<'peepal' | 'blossom', THREE.Texture>> = {};

function getTreeTextures(variant: 'peepal' | 'blossom', maxAniso = 4) {
  if (!cachedBarkTex) cachedBarkTex = makeTreeBarkTexture(maxAniso);
  if (!cachedBarkBump) cachedBarkBump = makeTreeBarkBumpTexture(maxAniso);
  if (!cachedLeafTextures[variant]) {
    cachedLeafTextures[variant] =
      variant === 'blossom'
        ? makeLeafCanopyTexture('#2a5c2a', '#4d7c0f', maxAniso)
        : makeLeafCanopyTexture('#2f6b2f', '#65a30d', maxAniso);
  }
  if (!cachedSprigTextures[variant]) {
    cachedSprigTextures[variant] = makeBotanicalLeafSprigTexture(variant, maxAniso);
  }
  return {
    barkTex: cachedBarkTex,
    barkBump: cachedBarkBump,
    leafTex: cachedLeafTextures[variant]!,
    sprigTex: cachedSprigTextures[variant]!,
  };
}

export function createSculptedDesignedPlate(
  variant: 'brass_thal' | 'ceramic_mandala' | 'tapari_leaf',
  radius = 0.124,
  depth = 0.024,
  maxAniso = 4
): THREE.Group {
  const g = new THREE.Group();
  const hammeredBump = getHammeredBump(maxAniso);
  const innerR = radius * 0.72;
  const footR = radius * 0.64;

  // Solid 3D Lathe base (foot ring, tapered underside, rolled outer lip)
  const plateProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(footR, 0),
    new THREE.Vector2(footR + 0.005, 0.004),
    new THREE.Vector2(innerR, 0.006),
    new THREE.Vector2(radius, depth),
    new THREE.Vector2(radius * 0.96, depth + 0.003),
    new THREE.Vector2(innerR * 0.96, 0.007),
    new THREE.Vector2(0, 0.007),
  ];

  const baseMat =
    variant === 'brass_thal'
      ? new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.24,
          metalness: 0.88,
          bumpMap: hammeredBump,
          bumpScale: 0.0018,
        })
      : variant === 'ceramic_mandala'
        ? new THREE.MeshStandardMaterial({
            color: 0xfef8ec,
            roughness: 0.16,
          })
        : new THREE.MeshStandardMaterial({
            color: 0x365314,
            roughness: 0.82,
            metalness: 0.02,
          });

  const baseMesh = new THREE.Mesh(
    new THREE.LatheGeometry(plateProfile, variant === 'tapari_leaf' ? 24 : 32),
    baseMat
  );
  g.add(baseMesh);

  // Radial-UV sculpted eating well + flared decorative rim liner
  const linerGeo = new THREE.RingGeometry(0.0005, radius * 0.985, 36, 5);
  const posAttr = linerGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const r = Math.hypot(vx, vy);
    const t = Math.min(1, r / (radius * 0.985));
    let lift = 0.0085;
    if (t > 0.7) {
      const rimT = (t - 0.7) / 0.3;
      lift += rimT * (depth - 0.0055);
      if (variant === 'tapari_leaf') {
        const angle = Math.atan2(vy, vx);
        lift += Math.sin(angle * 8) * 0.0024 * rimT;
      }
    }
    posAttr.setZ(i, lift);
  }
  linerGeo.rotateX(-Math.PI / 2);
  linerGeo.computeVertexNormals();

  const tex = getPlateTexture(variant, maxAniso);
  const linerMat =
    variant === 'brass_thal'
      ? new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.25,
          metalness: 0.78,
          bumpMap: hammeredBump,
          bumpScale: 0.0014,
        })
      : variant === 'ceramic_mandala'
        ? new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.14,
          })
        : new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.76,
            metalness: 0.02,
          });

  const liner = new THREE.Mesh(linerGeo, linerMat);
  g.add(liner);

  // Decorative outer rim trim ring (gold on ceramic, bright brass on thal, bamboo rim on tapari)
  const rimCol =
    variant === 'tapari_leaf' ? 0xc29b59 : variant === 'ceramic_mandala' ? 0xd97706 : 0xfbbf24;
  const rimMesh = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.985, variant === 'tapari_leaf' ? 0.003 : 0.0036, 8, 36),
    new THREE.MeshStandardMaterial({
      color: rimCol,
      roughness: variant === 'tapari_leaf' ? 0.75 : 0.2,
      metalness: variant === 'tapari_leaf' ? 0.05 : 0.9,
    })
  );
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = depth + 0.002;
  g.add(rimMesh);

  return g;
}

let cachedContactShadowTex: THREE.Texture | null = null;
export function createContactShadow(rx: number, rz: number, opacity = 0.52): THREE.Mesh {
  if (!cachedContactShadowTex) {
    cachedContactShadowTex = makeContactShadowTexture();
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({
      map: cachedContactShadowTex,
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.003;
  return m;
}

function makeRoundedBoxShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

// ============================================================================
// 1. REALISTIC KHAJA COOKING EQUIPMENT, GAS CYLINDER & INGREDIENTS
// ============================================================================

export function createStoveAndTawa(isSoftwareGl: boolean): StoveRig {
  const group = new THREE.Group();
  const hammeredBump = getHammeredBump();
  const brushedBump = getBrushedBump();

  group.add(createContactShadow(0.28, 0.25, 0.55));

  // Brushed stainless steel stove body with rounded bevels
  const bodyShape = makeRoundedBoxShape(0.47, 0.43, 0.045);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 3,
  });
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(
    bodyGeo,
    new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.28,
      metalness: 0.88,
      bumpMap: brushedBump,
      bumpScale: 0.002,
    })
  );
  body.position.y = 0.092;
  body.castShadow = !isSoftwareGl;
  body.receiveShadow = !isSoftwareGl;
  group.add(body);

  // Dark powder-coated front fascia strip
  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.056, 0.016),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.35 })
  );
  fascia.position.set(0, 0.055, 0.22);
  group.add(fascia);

  // 4 rubber feet
  const footMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.94 });
  [
    [-0.19, -0.17],
    [0.19, -0.17],
    [-0.19, 0.17],
    [0.19, 0.17],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.022, 12), footMat);
    foot.position.set(fx, 0.011, fz);
    group.add(foot);
  });

  // Mirror-polished stainless drip tray
  const dripProfile = [
    new THREE.Vector2(0.03, 0),
    new THREE.Vector2(0.145, 0.002),
    new THREE.Vector2(0.17, 0.016),
    new THREE.Vector2(0.185, 0.018),
    new THREE.Vector2(0.185, 0.012),
    new THREE.Vector2(0.142, 0),
  ];
  const dripTray = new THREE.Mesh(
    new THREE.LatheGeometry(dripProfile, 28),
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.18, metalness: 0.94 })
  );
  dripTray.position.set(0, 0.096, 0);
  group.add(dripTray);

  // Heavy brass burner head
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.88,
    bumpMap: hammeredBump,
    bumpScale: 0.002,
  });
  const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.022, 16), brassMat);
  burnerBase.position.set(0, 0.106, 0);
  group.add(burnerBase);

  const burnerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.016, 22), brassMat);
  burnerCap.position.set(0, 0.118, 0);
  group.add(burnerCap);

  // Cast-iron pan support trivet
  const grateMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.35 });
  const grateRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.01, 10, 28), grateMat);
  grateRing.rotation.x = Math.PI / 2;
  grateRing.position.set(0, 0.118, 0);
  group.add(grateRing);

  for (let i = 0; i < 6; i++) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, 0.1), grateMat);
    const angle = (i * Math.PI) / 3;
    prong.position.set(Math.sin(angle) * 0.102, 0.122, Math.cos(angle) * 0.102);
    prong.rotation.y = angle;
    group.add(prong);
  }

  // Glowing blue dual-ring gas flame + 12 radial flame tongues
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 3.0,
    roughness: 0.15,
    transparent: true,
    opacity: 0.92,
  });
  const flameRing = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.013, 10, 26), flameMat);
  flameRing.rotation.x = Math.PI / 2;
  flameRing.position.set(0, 0.121, 0);
  flameRing.visible = false;

  const tipMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.024, 6), tipMat);
    tongue.position.set(Math.cos(a) * 0.074, Math.sin(a) * 0.074, -0.008);
    tongue.rotation.x = -Math.PI / 2;
    tongue.rotation.z = -a;
    flameRing.add(tongue);
  }
  group.add(flameRing);

  // Braided orange LPG gas hose + brass inlet nozzle
  const inlet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.036, 10), brassMat);
  inlet.rotation.z = Math.PI / 2;
  inlet.position.set(-0.245, 0.052, -0.08);
  group.add(inlet);

  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.25, 0.052, -0.08),
    new THREE.Vector3(-0.36, 0.042, -0.14),
    new THREE.Vector3(-0.46, 0.018, -0.25),
  ]);
  const hose = new THREE.Mesh(
    new THREE.TubeGeometry(hoseCurve, 14, 0.013, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.58 })
  );
  group.add(hose);

  // Chrome control bezel & sculpted red rotary knob
  const bezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.039, 0.012, 18),
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.22, metalness: 0.92 })
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0.14, 0.055, 0.228);
  group.add(bezel);

  const knob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.028, 0.028, 16),
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.28,
      metalness: 0.15,
    })
  );
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.14, 0.055, 0.24);
  const pointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.026, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  );
  pointer.position.set(0, 0.014, 0.01);
  knob.add(pointer);
  group.add(knob);

  // Heavy seasoned cast-iron Bhadha / Karahi-Tawa with riveted wood handle
  const panGroup = new THREE.Group();
  panGroup.position.set(0, 0.128, 0);

  const panProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.132, 0.002),
    new THREE.Vector2(0.168, 0.02),
    new THREE.Vector2(0.184, 0.052),
    new THREE.Vector2(0.192, 0.06),
    new THREE.Vector2(0.184, 0.064),
    new THREE.Vector2(0.175, 0.054),
    new THREE.Vector2(0.132, 0.012),
    new THREE.Vector2(0.0, 0.012),
  ];
  const panMesh = new THREE.Mesh(
    new THREE.LatheGeometry(panProfile, 30),
    new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.34,
      metalness: 0.84,
      bumpMap: hammeredBump,
      bumpScale: 0.003,
      side: THREE.DoubleSide,
    })
  );
  panMesh.castShadow = !isSoftwareGl;
  panGroup.add(panMesh);

  const tang = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.01, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xa1a1aa, roughness: 0.26, metalness: 0.9 })
  );
  tang.position.set(0, 0.048, 0.205);
  tang.rotation.x = -0.2;
  panGroup.add(tang);

  [-0.008, 0.008].forEach((rx) => {
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), brassMat);
    rivet.position.set(rx, 0.054, 0.186);
    panGroup.add(rivet);
  });

  const handleProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.015, 0.006),
    new THREE.Vector2(0.014, 0.04),
    new THREE.Vector2(0.019, 0.095),
    new THREE.Vector2(0.016, 0.135),
    new THREE.Vector2(0.0, 0.14),
  ];
  const woodGrip = new THREE.Mesh(
    new THREE.LatheGeometry(handleProfile, 14),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.66 })
  );
  woodGrip.rotation.x = Math.PI / 2 - 0.2;
  woodGrip.position.set(0, 0.056, 0.22);
  panGroup.add(woodGrip);

  const spatulaGroup = new THREE.Group();
  spatulaGroup.position.set(0.095, 0.068, 0.055);
  spatulaGroup.rotation.set(0.2, 0.35, -0.52);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0045, 0.19, 8),
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.22, metalness: 0.92 })
  );
  spatulaGroup.add(shaft);
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.004, 0.056),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.24, metalness: 0.92 })
  );
  blade.position.y = -0.095;
  blade.rotation.x = 0.25;
  spatulaGroup.add(blade);
  panGroup.add(spatulaGroup);

  const oilRing = new THREE.Mesh(
    new THREE.RingGeometry(0.06, 0.125, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  oilRing.rotation.x = -Math.PI / 2;
  oilRing.position.y = 0.014;
  oilRing.visible = false;
  panGroup.add(oilRing);

  const contentsGroup = new THREE.Group();
  contentsGroup.position.y = 0.018;
  panGroup.add(contentsGroup);

  group.add(panGroup);
  return { group, flameRing, knob, panGroup, contentsGroup, spatulaGroup, oilRing };
}

export function createGasCylinderMesh(maxAniso = 4): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.24, 0.24, 0.55));

  const redTankMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.3,
    metalness: 0.28,
  });
  const darkRedMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.42,
    metalness: 0.35,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.28,
    metalness: 0.86,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.92,
  });

  // Solid base foot-ring + domed LPG cylinder tank
  const tankProfile = [
    new THREE.Vector2(0.115, 0),
    new THREE.Vector2(0.145, 0),
    new THREE.Vector2(0.145, 0.042),
    new THREE.Vector2(0.132, 0.046),
    new THREE.Vector2(0.162, 0.072),
    new THREE.Vector2(0.162, 0.365),
    new THREE.Vector2(0.144, 0.415),
    new THREE.Vector2(0.056, 0.452),
    new THREE.Vector2(0.032, 0.472),
    new THREE.Vector2(0, 0.472),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(tankProfile, 28), redTankMat);
  g.add(body);

  // Welded center belly seam ring
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.163, 0.0042, 8, 28), darkRedMat);
  seam.rotation.x = Math.PI / 2;
  seam.position.y = 0.215;
  g.add(seam);

  // Wrapped "नेपाल ग्यास • NEPAL GAS" identification label band
  const labelTex = makeGasCylinderLabelTexture(maxAniso);
  const labelBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.164, 0.164, 0.112, 28, 1, true),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.35, metalness: 0.1 })
  );
  labelBand.position.y = 0.295;
  labelBand.rotation.y = Math.PI * 0.22;
  g.add(labelBand);

  // Solid 3-strut sculpted safety guard collar (no single-sided open pipe!)
  const shroudRingProfile = [
    new THREE.Vector2(0.088, 0),
    new THREE.Vector2(0.106, 0),
    new THREE.Vector2(0.106, 0.026),
    new THREE.Vector2(0.098, 0.032),
    new THREE.Vector2(0.088, 0.026),
    new THREE.Vector2(0.088, 0),
  ];
  const topShroudRing = new THREE.Mesh(new THREE.LatheGeometry(shroudRingProfile, 28), redTankMat);
  topShroudRing.position.y = 0.525;
  g.add(topShroudRing);

  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.092, 0.016), redTankMat);
    strut.position.set(Math.cos(a) * 0.096, 0.492, Math.sin(a) * 0.096);
    strut.rotation.y = -a + Math.PI / 2;
    g.add(strut);
  }

  // Brass tank valve + snap-on LPG regulator + red/black switch + pressure dial
  const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.036, 14), brassMat);
  valveStem.position.y = 0.486;
  g.add(valveStem);

  const regBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.032, 0.034, 18),
    steelMat
  );
  regBody.position.y = 0.518;
  g.add(regBody);

  const regCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.036, 0.016, 18),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.34, metalness: 0.2 })
  );
  regCap.position.y = 0.542;
  g.add(regCap);

  // Rotary ON/OFF regulator lever
  const lever = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.01, 0.014),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 })
  );
  lever.position.set(0, 0.553, 0.012);
  lever.rotation.y = 0.42;
  g.add(lever);

  // Round pressure dial gauge facing front-right
  const gaugeCase = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 16), brassMat);
  gaugeCase.rotation.x = Math.PI / 2;
  gaugeCase.position.set(0.024, 0.532, 0.036);
  g.add(gaugeCase);

  const gaugeFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.016, 16),
    new THREE.MeshBasicMaterial({ color: 0xfefce8 })
  );
  gaugeFace.position.set(0.024, 0.532, 0.043);
  g.add(gaugeFace);

  const gaugeNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.0025, 0.012, 0.002),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  );
  gaugeNeedle.position.set(0.026, 0.534, 0.044);
  gaugeNeedle.rotation.z = -0.45;
  g.add(gaugeNeedle);

  // Brass hose barb pointing toward the stove (+X)
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.038, 10), brassMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.set(0.052, 0.518, 0);
  g.add(nozzle);

  return g;
}

export function createIngredientProp(
  id: IngredientId,
  nepaliLabel: string,
  colorHex: string,
  bowlHex: string,
  maxAniso: number
): THREE.Group {
  const group = new THREE.Group();
  const hammeredBump = getHammeredBump(maxAniso);
  const brushedBump = getBrushedBump(maxAniso);

  group.add(createContactShadow(0.11, 0.11, 0.48));

  if (id === 'mustard_achar') {
    const bottleProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.05, 0),
      new THREE.Vector2(0.056, 0.025),
      new THREE.Vector2(0.054, 0.115),
      new THREE.Vector2(0.022, 0.16),
      new THREE.Vector2(0.021, 0.21),
      new THREE.Vector2(0.027, 0.216),
      new THREE.Vector2(0.019, 0.216),
    ];
    const bottle = new THREE.Mesh(
      new THREE.LatheGeometry(bottleProfile, 24),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.5,
      })
    );
    group.add(bottle);

    const oilCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.105, 18),
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.08,
      })
    );
    oilCore.position.y = 0.06;
    group.add(oilCore);

    const cork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.017, 0.032, 12),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 })
    );
    cork.position.y = 0.222;
    group.add(cork);

    const labelTex = makeJarLabelTexture(nepaliLabel, '#fef3c7', '#991b1b', maxAniso);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.088, 0.048),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    label.position.set(0, 0.065, 0.057);
    label.visible = true;
    label.userData.isLabelMesh = true;
    group.add(label);
    return group;
  }

  if (id === 'aila_pour') {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.2,
      metalness: 0.92,
      bumpMap: hammeredBump,
      bumpScale: 0.0025,
    });
    const antiProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.048, 0),
      new THREE.Vector2(0.044, 0.014),
      new THREE.Vector2(0.028, 0.032),
      new THREE.Vector2(0.068, 0.095),
      new THREE.Vector2(0.055, 0.135),
      new THREE.Vector2(0.021, 0.165),
      new THREE.Vector2(0.026, 0.175),
      new THREE.Vector2(0.022, 0.225),
      new THREE.Vector2(0.046, 0.248),
      new THREE.Vector2(0.04, 0.252),
      new THREE.Vector2(0.019, 0.225),
    ];
    const anti = new THREE.Mesh(new THREE.LatheGeometry(antiProfile, 24), brassMat);
    group.add(anti);

    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.046, 0.1, 0),
      new THREE.Vector3(0.082, 0.13, 0),
      new THREE.Vector3(0.092, 0.19, 0),
      new THREE.Vector3(0.112, 0.21, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 14, 0.0085, 8, false), brassMat));

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.022, 0.195, 0),
      new THREE.Vector3(-0.075, 0.18, 0),
      new THREE.Vector3(-0.082, 0.115, 0),
      new THREE.Vector3(-0.052, 0.085, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 14, 0.0065, 8, false), brassMat));
    return group;
  }

  if (id === 'egg') {
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.032, 0.138),
      new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.92 })
    );
    tray.position.y = 0.016;
    group.add(tray);

    const eggProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.018, 0.006),
      new THREE.Vector2(0.024, 0.022),
      new THREE.Vector2(0.021, 0.042),
      new THREE.Vector2(0.011, 0.056),
      new THREE.Vector2(0, 0.06),
    ];
    const eggGeo = new THREE.LatheGeometry(eggProfile, 16);
    [-0.056, 0, 0.056].forEach((ex, ix) => {
      [-0.032, 0.032].forEach((ez, iz) => {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.026, 0.021, 0.018, 12),
          new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.95 })
        );
        cup.position.set(ex, 0.034, ez);
        group.add(cup);

        const isBrown = (ix + iz) % 2 === 0;
        const egg = new THREE.Mesh(
          eggGeo,
          new THREE.MeshStandardMaterial({
            color: isBrown ? 0xf3d7b6 : 0xfffbeb,
            roughness: 0.34,
          })
        );
        egg.position.set(ex, 0.025, ez);
        group.add(egg);
      });
    });

    const labelTex = makeJarLabelTexture(nepaliLabel, '#faf5ed', '#1c1512', maxAniso);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.034),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    label.position.set(0, 0.018, 0.071);
    label.visible = true;
    label.userData.isLabelMesh = true;
    group.add(label);
    return group;
  }

  if (id === 'lentil_batter' || id === 'rice_batter') {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe4e4e7,
      roughness: 0.2,
      metalness: 0.92,
      bumpMap: brushedBump,
      bumpScale: 0.0015,
    });
    const jugProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.054, 0),
      new THREE.Vector2(0.068, 0.055),
      new THREE.Vector2(0.06, 0.145),
      new THREE.Vector2(0.072, 0.168),
      new THREE.Vector2(0.066, 0.17),
      new THREE.Vector2(0.055, 0.14),
      new THREE.Vector2(0.055, 0.012),
      new THREE.Vector2(0, 0.012),
    ];
    group.add(new THREE.Mesh(new THREE.LatheGeometry(jugProfile, 24), steelMat));

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.062, 0.142, 0),
      new THREE.Vector3(0.105, 0.13, 0),
      new THREE.Vector3(0.102, 0.055, 0),
      new THREE.Vector3(0.064, 0.04, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.0065, 8, false), steelMat));

    const batter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.012, 18),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3})
    );
    batter.position.y = 0.142;
    group.add(batter);

    const ladleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 8), steelMat);
    ladleShaft.position.set(-0.02, 0.18, 0);
    ladleShaft.rotation.z = 0.35;
    group.add(ladleShaft);

    const ladleCup = new THREE.Mesh(
      new THREE.SphereGeometry(0.019, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
      steelMat
    );
    ladleCup.position.set(0.002, 0.135, 0);
    group.add(ladleCup);

    const labelTex = makeJarLabelTexture(nepaliLabel, '#fef3c7', '#1c1512', maxAniso);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.105, 0.054),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    label.position.set(0, 0.082, 0.067);
    label.visible = true;
    label.userData.isLabelMesh = true;
    group.add(label);
    return group;
  }

  // Hand-lathed terracotta/brass bowl with realistic textured food mound
  const isMetalBowl = id === 'choila_meat' || id === 'tama_masala';
  const bowlProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.052, 0),
    new THREE.Vector2(0.074, 0.036),
    new THREE.Vector2(0.085, 0.095),
    new THREE.Vector2(0.088, 0.125),
    new THREE.Vector2(0.078, 0.125),
    new THREE.Vector2(0.068, 0.055),
    new THREE.Vector2(0.048, 0.012),
    new THREE.Vector2(0, 0.012),
  ];
  const bowlMat = isMetalBowl
    ? new THREE.MeshStandardMaterial({
        color: bowlHex,
        roughness: 0.25,
        metalness: 0.82,
        bumpMap: hammeredBump,
        bumpScale: 0.002,
      })
    : new THREE.MeshStandardMaterial({
        map: makeTerracottaTexture(bowlHex, maxAniso),
        roughness: 0.68,
        metalness: 0.05,
      });
  group.add(new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 24), bowlMat));

  if (id === 'yomari_dough') {
    const doughMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.58 });
    [
      [-0.028, -0.02],
      [0.028, -0.018],
      [-0.02, 0.028],
      [0.026, 0.024],
    ].forEach(([dx, dz]) => {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), doughMat);
      ball.scale.set(1, 0.85, 1);
      ball.position.set(dx, 0.122, dz);
      group.add(ball);
    });
  } else if (id === 'salicha_cup') {
    const clayMat = new THREE.MeshStandardMaterial({
      map: makeTerracottaTexture('#9a3412', maxAniso),
      roughness: 0.72,
    });
    for (let s = 0; s < 3; s++) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.024, 0.04, 14), clayMat);
      cup.position.set((s - 1) * 0.012, 0.115 + s * 0.018, 0);
      group.add(cup);
    }
  } else {
    const foodMap =
      id === 'chiura'
        ? makeFoodTexture('chiura', maxAniso)
        : id === 'choila_meat'
        ? makeFoodTexture('choila', maxAniso)
        : id === 'aalu_tama_mix'
        ? makeFoodTexture('aalu_tama', maxAniso)
        : id === 'kataro_curd'
        ? makeFoodTexture('dhau', maxAniso)
        : null;

    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      foodMap
        ? new THREE.MeshStandardMaterial({
            map: foodMap,
            roughness: id === 'kataro_curd' ? 0.25 : 0.78,
          })
        : new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.8 })
    );
    mound.position.y = 0.105;
    group.add(mound);

    if (id === 'choila_meat' || id === 'aalu_tama_mix' || id === 'chiura') {
      for (let i = 0; i < 8; i++) {
        const pieceColor =
          id === 'choila_meat'
            ? i % 3 === 0
              ? 0x16a34a
              : 0x7f1d1d
            : id === 'aalu_tama_mix'
            ? i % 2 === 0
              ? 0xfacc15
              : 0xea580c
            : 0xfef3c7;
        const chunk = new THREE.Mesh(
          new THREE.DodecahedronGeometry(id === 'chiura' ? 0.011 : 0.016),
          new THREE.MeshStandardMaterial({ color: pieceColor, roughness: 0.62 })
        );
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 0.036 : 0.02;
        chunk.position.set(Math.cos(a) * rad, 0.145, Math.sin(a) * rad);
        chunk.rotation.set(i, i * 0.7, 0);
        group.add(chunk);
      }
    }
  }

  const brassSpoonMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.9,
  });
  const spoonGroup = new THREE.Group();
  spoonGroup.position.set(0.044, 0.158, -0.015);
  spoonGroup.rotation.z = -0.48;
  spoonGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0035, 0.11, 8), brassSpoonMat));
  const spoonHead = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), brassSpoonMat);
  spoonHead.scale.set(0.85, 0.35, 1.25);
  spoonHead.position.y = -0.056;
  spoonGroup.add(spoonHead);
  group.add(spoonGroup);

  const labelTex = makeJarLabelTexture(nepaliLabel, '#faf5ed', '#1c1512', maxAniso);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.114, 0.052),
    new THREE.MeshBasicMaterial({ map: labelTex })
  );
  label.position.set(0, 0.068, 0.082);
  label.visible = true;
  label.userData.isLabelMesh = true;
  group.add(label);

  return group;
}

export function createDishMesh(dishId: DishId, maxAniso = 4): THREE.Group {
  const g = new THREE.Group();
  const hammeredBump = getHammeredBump(maxAniso);

  const herbMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.62 });
  const gingerMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.35,
  });
  const chiliMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.25,
  });
  const sesameMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  const eggWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfffef8,
    roughness: 0.24,
  });
  const eggYolkMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.12,
  });

  const addFreshGarnish = (gx: number, gy: number, gz: number, withGinger = true) => {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + gx * 4;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), herbMat);
      leaf.scale.set(1.35, 0.25, 0.78);
      leaf.position.set(gx + Math.cos(a) * 0.006, gy, gz + Math.sin(a) * 0.006);
      leaf.rotation.set(0.18, a, 0.12);
      g.add(leaf);
    }
    if (withGinger) {
      for (let j = 0; j < 2; j++) {
        const sliver = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.0016, 0.015, 4, 6),
          gingerMat
        );
        sliver.rotation.set(Math.PI / 2, 0.4 + j * 0.9, 0.2);
        sliver.position.set(gx + (j - 0.5) * 0.007, gy + 0.003, gz + 0.004);
        g.add(sliver);
      }
    }
    const chiliRing = new THREE.Mesh(new THREE.TorusGeometry(0.005, 0.0018, 6, 10), chiliMat);
    chiliRing.rotation.x = Math.PI / 2 - 0.2;
    chiliRing.position.set(gx - 0.008, gy + 0.003, gz - 0.005);
    g.add(chiliRing);
  };

  const addChiuraMound = (mx: number, my: number, mz: number, r = 0.056) => {
    const domeGeo = new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const pos = domeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      if (py > 0.002) {
        const ripple = Math.sin(px * 110 + pz * 95) * 0.0018;
        pos.setY(i, py * 0.62 + ripple);
      }
    }
    domeGeo.computeVertexNormals();
    const chiura = new THREE.Mesh(
      domeGeo,
      new THREE.MeshStandardMaterial({
        map: getFoodTexture('chiura', maxAniso),
        bumpMap: getFoodBumpTexture('chiura', maxAniso),
        bumpScale: 0.0035,
        roughness: 0.84,
      })
    );
    chiura.position.set(mx, my, mz);
    g.add(chiura);
  };

  const addChoilaCluster = (cx: number, cy: number, cz: number, count = 5, spread = 0.036) => {
    const choilaTex = getFoodTexture('choila', maxAniso);
    const choilaBump = getFoodBumpTexture('choila', maxAniso);
    const meatMat = new THREE.MeshStandardMaterial({
      map: choilaTex,
      bumpMap: choilaBump,
      bumpScale: 0.0035,
      roughness: 0.34,
    });
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + 0.35;
      const dist = i === 0 ? 0.004 : spread * (0.55 + (i % 2) * 0.42);
      const chunkGeo = new THREE.DodecahedronGeometry(0.0155, 1);
      chunkGeo.scale(1.25, 0.72, 0.92);
      const chunk = new THREE.Mesh(chunkGeo, meatMat);
      chunk.position.set(
        cx + Math.cos(a) * dist,
        cy + (i === 0 ? 0.008 : 0.004),
        cz + Math.sin(a) * dist
      );
      chunk.rotation.set(i * 0.6, a, i * 0.4);
      g.add(chunk);
    }
    addFreshGarnish(cx, cy + 0.016, cz, true);
  };

  if (dishId === 'aalu_tama' || dishId === 'juju_dhau' || dishId === 'kwati') {
    const underPlate = createSculptedDesignedPlate('brass_thal', 0.106, 0.014, maxAniso);
    g.add(underPlate);

    const bowlProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.048, 0),
      new THREE.Vector2(0.079, 0.028),
      new THREE.Vector2(0.091, 0.066),
      new THREE.Vector2(0.082, 0.068),
      new THREE.Vector2(0.046, 0.012),
      new THREE.Vector2(0, 0.012),
    ];
    const bowl = new THREE.Mesh(
      new THREE.LatheGeometry(bowlProfile, 26),
      new THREE.MeshStandardMaterial({
        map: makeTerracottaTexture(
          dishId === 'juju_dhau' ? '#9a3412' : dishId === 'kwati' ? '#6b2511' : '#7c2d12',
          maxAniso
        ),
        roughness: dishId === 'juju_dhau' ? 0.42 : 0.68,
      })
    );
    bowl.position.y = 0.008;
    g.add(bowl);

    const contents = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.076, 0.014, 24),
      new THREE.MeshStandardMaterial({
        map: getFoodTexture(dishId === 'juju_dhau' ? 'dhau' : 'aalu_tama', maxAniso),
        bumpMap:
          dishId === 'juju_dhau'
            ? getFoodBumpTexture('dhau', maxAniso)
            : getFoodBumpTexture('choila', maxAniso),
        bumpScale: dishId === 'juju_dhau' ? 0.0014 : 0.0022,
        color: dishId === 'kwati' ? 0xc26d27 : 0xffffff,
        roughness: dishId === 'juju_dhau' ? 0.24 : 0.16,
      })
    );
    contents.position.y = 0.064;
    g.add(contents);

    if (dishId === 'aalu_tama') {
      [
        [-0.024, 0.014],
        [0.024, -0.016],
        [0.002, 0.028],
        [-0.014, -0.026],
      ].forEach(([px, pz], idx) => {
        const potato = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.0155, 1),
          new THREE.MeshStandardMaterial({
            color: idx % 2 === 0 ? 0xfacc15 : 0xd97706,
            roughness: 0.42,
          })
        );
        potato.scale.set(1.1, 0.85, 0.95);
        potato.position.set(px, 0.075, pz);
        potato.rotation.set(idx, idx * 0.7, 0.3);
        g.add(potato);
      });
      // Tender bamboo-shoot strips (Tama) + herb garnish
      for (let t = 0; t < 4; t++) {
        const a = t * 1.45;
        const tama = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.0032, 0.022, 4, 6),
          gingerMat
        );
        tama.rotation.set(Math.PI / 2, a, 0.15);
        tama.position.set(Math.cos(a) * 0.024, 0.074, Math.sin(a) * 0.024);
        g.add(tama);
      }
      addFreshGarnish(0, 0.076, 0, false);
    } else if (dishId === 'kwati') {
      const beanColors = [0x451a03, 0xfef3c7, 0x65a30d, 0x991b1b, 0xfde047, 0x78350f, 0x166534];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const r = i % 2 === 0 ? 0.038 : 0.022;
        const bean = new THREE.Mesh(
          new THREE.SphereGeometry(0.0105, 10, 8),
          new THREE.MeshStandardMaterial({
            color: beanColors[i % beanColors.length],
            roughness: 0.34,
          })
        );
        bean.scale.set(1.25, 0.75, 0.88);
        bean.rotation.y = a;
        bean.position.set(Math.cos(a) * r, 0.074, Math.sin(a) * r);
        g.add(bean);
      }
      addFreshGarnish(0, 0.077, 0, true);
    } else {
      // Rich saffron threads & crushed pistachios on Juju Dhau cream skin
      for (let s = 0; s < 5; s++) {
        const a = (s * Math.PI * 2) / 5;
        const strand = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.0014, 0.013, 3, 6),
          chiliMat
        );
        strand.rotation.set(Math.PI / 2, a + 0.5, 0);
        strand.position.set(Math.cos(a) * 0.012, 0.073, Math.sin(a) * 0.012);
        g.add(strand);
      }
      [
        [-0.018, 0.012],
        [0.016, -0.012],
        [0.005, 0.02],
        [-0.01, -0.022],
      ].forEach(([gx, gz]) => {
        const nut = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.0055),
          new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.52 })
        );
        nut.scale.set(1.2, 0.55, 0.9);
        nut.position.set(gx, 0.073, gz);
        g.add(nut);
      });
    }
    return g;
  }

  if (dishId === 'thwon_aila') {
    const platter = createSculptedDesignedPlate('brass_thal', 0.13, 0.016, maxAniso);
    g.add(platter);

    const cupProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.028, 0),
      new THREE.Vector2(0.056, 0.052),
      new THREE.Vector2(0.051, 0.054),
      new THREE.Vector2(0.026, 0.01),
      new THREE.Vector2(0, 0.01),
    ];
    const cup = new THREE.Mesh(
      new THREE.LatheGeometry(cupProfile, 22),
      new THREE.MeshStandardMaterial({
        map: makeTerracottaTexture('#9a3412', maxAniso),
        roughness: 0.72,
      })
    );
    cup.position.set(-0.038, 0.009, 0.012);
    g.add(cup);

    const drink = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.045, 0.01, 18),
      new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.08})
    );
    drink.position.set(-0.038, 0.057, 0.012);
    g.add(drink);

    // Foamy rice-beer swirl bubble ring
    const foamRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.004, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    foamRing.rotation.x = Math.PI / 2;
    foamRing.position.set(-0.038, 0.062, 0.012);
    g.add(foamRing);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.18,
      metalness: 0.92,
      bumpMap: hammeredBump,
      bumpScale: 0.002,
    });
    const antiProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.029, 0),
      new THREE.Vector2(0.018, 0.02),
      new THREE.Vector2(0.044, 0.058),
      new THREE.Vector2(0.014, 0.102),
      new THREE.Vector2(0.029, 0.128),
    ];
    const anti = new THREE.Mesh(new THREE.LatheGeometry(antiProfile, 22), brassMat);
    anti.position.set(0.046, 0.009, -0.014);
    g.add(anti);

    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.066, 0.058, -0.014),
      new THREE.Vector3(0.086, 0.076, -0.014),
      new THREE.Vector3(0.095, 0.104, -0.014),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 10, 0.005, 8, false), brassMat));

    // Roasted soy & spiced snack side (Chakhna) on brass platter
    const bhatmasMat = new THREE.MeshStandardMaterial({ color: 0x3b1704, roughness: 0.6 });
    for (let b = 0; b < 5; b++) {
      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), bhatmasMat);
      bean.position.set(-0.02 + b * 0.01, 0.014, -0.055 + (b % 2) * 0.012);
      g.add(bean);
    }
    return g;
  }

  const plateVariant =
    dishId === 'chiura_choila' || dishId === 'kachela' || dishId === 'khaja_platter'
      ? 'tapari_leaf'
      : dishId === 'samay_baji' || dishId === 'sel_roti' || dishId === 'bhoj_thali'
        ? 'brass_thal'
        : 'ceramic_mandala';
  const plate = createSculptedDesignedPlate(
    plateVariant,
    dishId === 'samay_baji' || dishId === 'bhoj_thali' ? 0.136 : 0.124,
    0.024,
    maxAniso
  );
  g.add(plate);

  if (dishId === 'samay_baji' || dishId === 'bhoj_thali') {
    const innerLeaf = new THREE.Mesh(
      new THREE.CircleGeometry(0.084, 24),
      new THREE.MeshStandardMaterial({
        map: getPlateTexture('tapari_leaf', maxAniso),
        roughness: 0.78,
      })
    );
    innerLeaf.rotation.x = -Math.PI / 2;
    innerLeaf.position.y = 0.01;
    g.add(innerLeaf);
  }

  if (dishId === 'chiura_choila' || dishId === 'samay_baji' || dishId === 'kachela') {
    addChiuraMound(-0.036, 0.011, 0.012, 0.054);
    addChoilaCluster(0.04, 0.022, 0.008, dishId === 'kachela' ? 6 : 5, 0.032);

    if (dishId === 'samay_baji') {
      // Boiled egg white oval + golden halved yolk
      const eggBase = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 10), eggWhiteMat);
      eggBase.scale.set(1.22, 0.56, 0.92);
      eggBase.position.set(0.018, 0.022, 0.058);
      g.add(eggBase);
      const eggYolk = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), eggYolkMat);
      eggYolk.scale.set(1, 0.5, 1);
      eggYolk.position.set(0.018, 0.031, 0.058);
      g.add(eggYolk);

      const bara = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.03, 0.014, 18),
        new THREE.MeshStandardMaterial({
          map: getFoodTexture('bara', maxAniso),
          bumpMap: getFoodBumpTexture('bara', maxAniso),
          bumpScale: 0.0028,
          roughness: 0.48,
        })
      );
      bara.position.set(-0.04, 0.022, -0.048);
      g.add(bara);

      // Spiced roasted black soybeans (Bhatmas Sadeko) & leafy Saag
      const bhatmasMat = new THREE.MeshStandardMaterial({ color: 0x3b1704, roughness: 0.55 });
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const bean = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), bhatmasMat);
        bean.position.set(0.032 + Math.cos(a) * 0.014, 0.017, -0.05 + Math.sin(a) * 0.014);
        g.add(bean);
      }
      addFreshGarnish(-0.004, 0.018, -0.052, false);
    }
  } else if (dishId === 'bara' || dishId === 'chatamari') {
    const isBara = dishId === 'bara';
    const pancake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.088, 0.015, 26),
      new THREE.MeshStandardMaterial({
        map: getFoodTexture(isBara ? 'bara' : 'chatamari', maxAniso),
        bumpMap: getFoodBumpTexture(isBara ? 'bara' : 'chatamari', maxAniso),
        bumpScale: 0.0032,
        roughness: isBara ? 0.46 : 0.62,
      })
    );
    pancake.position.y = 0.018;
    g.add(pancake);

    const crispyRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.006, 8, 28),
      new THREE.MeshStandardMaterial({ color: isBara ? 0x78350f : 0xb45309, roughness: 0.68 })
    );
    crispyRim.rotation.x = Math.PI / 2;
    crispyRim.position.y = 0.02;
    g.add(crispyRim);

    const eggWhite = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.051, 0.008, 18), eggWhiteMat);
    eggWhite.scale.set(1.06, 1, 0.94);
    eggWhite.position.y = 0.029;
    g.add(eggWhite);

    const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.021, 16, 12), eggYolkMat);
    yolk.scale.set(1, 0.62, 1);
    yolk.position.y = 0.036;
    g.add(yolk);

    if (!isBara) {
      const keemaMat = new THREE.MeshStandardMaterial({
        map: getFoodTexture('choila', maxAniso),
        roughness: 0.42,
      });
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const garnish = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.0085),
          i % 3 === 0 ? herbMat : i % 3 === 1 ? chiliMat : keemaMat
        );
        garnish.scale.set(1.2, 0.6, 0.9);
        garnish.position.set(Math.cos(a) * 0.062, 0.03, Math.sin(a) * 0.062);
        g.add(garnish);
      }
    }
  } else if (dishId === 'yomari') {
    const yomariProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.02, 0.004),
      new THREE.Vector2(0.035, 0.022),
      new THREE.Vector2(0.031, 0.044),
      new THREE.Vector2(0.015, 0.066),
      new THREE.Vector2(0.005, 0.086),
      new THREE.Vector2(0, 0.094),
    ];
    const yomariGeo = new THREE.LatheGeometry(yomariProfile, 24);
    const doughMat = new THREE.MeshStandardMaterial({
      color: 0xfffcf2,
      roughness: 0.3,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: 0xfef6dd,
      roughness: 0.34,
    });
    const chakuMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.16,
    });

    [-0.036, 0.036].forEach((ox, idx) => {
      const yGroup = new THREE.Group();
      yGroup.add(new THREE.Mesh(yomariGeo, doughMat));
      for (let r = 0; r < 6; r++) {
        const a = (r * Math.PI) / 3;
        const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.0028, 0.052, 4, 6), ribMat);
        rib.position.set(Math.cos(a) * 0.026, 0.034, Math.sin(a) * 0.026);
        rib.rotation.set(Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28);
        yGroup.add(rib);
      }
      const chakuDrop = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), chakuMat);
      chakuDrop.position.set(0, 0.024, 0.033);
      yGroup.add(chakuDrop);
      yGroup.position.set(ox, 0.01, idx === 0 ? 0.012 : -0.01);
      yGroup.rotation.z = idx === 0 ? 0.14 : -0.16;
      g.add(yGroup);
    });
    for (let s = 0; s < 6; s++) {
      const seed = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 4), sesameMat);
      seed.scale.set(1.4, 0.5, 0.8);
      seed.position.set(-0.03 + s * 0.012, 0.015, 0.045 - (s % 2) * 0.02);
      g.add(seed);
    }
  } else if (dishId === 'bhutan' || dishId === 'sanya_khuna') {
    const choilaTex = getFoodTexture('choila', maxAniso);
    const choilaBump = getFoodBumpTexture('choila', maxAniso);
    const glazedMeat = new THREE.MeshStandardMaterial({
      map: choilaTex,
      bumpMap: choilaBump,
      bumpScale: 0.003,
      roughness: 0.3,
    });
    const jellyMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.14,
      transparent: true,
      opacity: 0.88,
    });
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      const r = i === 0 ? 0.01 : 0.044;
      const chunk = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.0185, 1),
        dishId === 'sanya_khuna' && i % 2 === 1 ? jellyMat : glazedMeat
      );
      chunk.scale.set(1.18, 0.78, 0.92);
      chunk.position.set(Math.cos(a) * r, 0.024, Math.sin(a) * r);
      chunk.rotation.set(i, a, 0.2);
      g.add(chunk);
    }
    addFreshGarnish(0, 0.036, 0, true);
  } else if (dishId === 'sel_roti') {
    const selMat = new THREE.MeshStandardMaterial({
      map: getFoodTexture('bara', maxAniso),
      bumpMap: getFoodBumpTexture('bara', maxAniso),
      bumpScale: 0.004,
      color: 0xf59e0b,
      roughness: 0.34,
    });
    [0, 1].forEach((idx) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0145, 14, 30), selMat);
      ring.rotation.x = Math.PI / 2 + (idx === 1 ? 0.14 : 0);
      ring.position.set(-0.018 + idx * 0.01, 0.024 + idx * 0.018, -0.006 + idx * 0.012);
      g.add(ring);
    });
    for (let s = 0; s < 8; s++) {
      const a = (s * Math.PI) / 4;
      const seed = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 4), sesameMat);
      seed.position.set(-0.018 + Math.cos(a) * 0.052, 0.042, Math.sin(a) * 0.052);
      g.add(seed);
    }

    const acharCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.019, 0.024, 16),
      new THREE.MeshStandardMaterial({ map: makeTerracottaTexture('#7c2d12', maxAniso), roughness: 0.68 })
    );
    acharCup.position.set(0.056, 0.022, 0.022);
    g.add(acharCup);

    const achar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.02, 0.008, 14),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.25})
    );
    achar.position.set(0.056, 0.033, 0.022);
    g.add(achar);
  } else if (dishId === 'chyang_baji') {
    const curd = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.074, 0.016, 22),
      new THREE.MeshStandardMaterial({
        map: getFoodTexture('dhau', maxAniso),
        bumpMap: getFoodBumpTexture('dhau', maxAniso),
        bumpScale: 0.0014,
        roughness: 0.26,
      })
    );
    curd.position.set(0, 0.018, 0);
    g.add(curd);

    addChiuraMound(-0.028, 0.022, 0.01, 0.044);

    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 10), eggWhiteMat);
    egg.scale.set(1.2, 0.58, 0.94);
    egg.position.set(0.036, 0.03, -0.01);
    g.add(egg);
    const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), eggYolkMat);
    yolk.scale.set(1, 0.5, 1);
    yolk.position.set(0.036, 0.039, -0.01);
    g.add(yolk);
    addFreshGarnish(0.015, 0.028, 0.034, true);
  } else if (dishId === 'khaja_platter' || dishId === 'bhoj_thali') {
    addChiuraMound(-0.038, 0.014, 0.012, 0.052);

    const curdCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.02, 0.028, 16),
      new THREE.MeshStandardMaterial({ map: makeTerracottaTexture('#c2410c', maxAniso), roughness: 0.68 })
    );
    curdCup.position.set(0.048, 0.024, -0.036);
    g.add(curdCup);

    const curdTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.021, 0.008, 14),
      new THREE.MeshStandardMaterial({
        map: getFoodTexture('dhau', maxAniso),
        roughness: 0.24,
      })
    );
    curdTop.position.set(0.048, 0.038, -0.036);
    g.add(curdTop);

    if (dishId === 'khaja_platter') {
      const bara = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.034, 0.014, 18),
        new THREE.MeshStandardMaterial({
          map: getFoodTexture('bara', maxAniso),
          bumpMap: getFoodBumpTexture('bara', maxAniso),
          bumpScale: 0.0028,
          roughness: 0.48,
        })
      );
      bara.position.set(0.036, 0.02, 0.036);
      g.add(bara);
      addChoilaCluster(0.018, 0.02, -0.014, 3, 0.02);
    } else {
      addChoilaCluster(0.044, 0.022, 0.034, 4, 0.024);

      const potatoMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.36,
      });
      [
        [-0.018, -0.052],
        [0.004, -0.044],
        [-0.006, -0.064],
      ].forEach(([ax, az]) => {
        const potato = new THREE.Mesh(new THREE.DodecahedronGeometry(0.014, 1), potatoMat);
        potato.position.set(ax, 0.022, az);
        g.add(potato);
      });
    }
  }

  return g;
}

// ============================================================================
// 2. WORKBENCH PROPS (GALLA, KHATA, RADIO, QR, DUSTBIN, BUCKET, TRAY, CASH)
// ============================================================================

export function createGallaBox(): { group: THREE.Group; drawer: THREE.Mesh } {
  const group = new THREE.Group();
  group.add(createContactShadow(0.24, 0.18, 0.55));

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.54 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b1f10, roughness: 0.62 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.9 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.175, 0.28), woodMat);
  box.position.y = 0.0875;
  group.add(box);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.02, 0.305), darkWoodMat);
  trim.position.y = 0.175;
  group.add(trim);

  const slotPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.006, 0.034), brassMat);
  slotPlate.position.y = 0.186;
  group.add(slotPlate);

  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.009, 0.014),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 })
  );
  slot.position.y = 0.188;
  group.add(slot);

  const drawer = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.084, 0.035),
    new THREE.MeshStandardMaterial({ color: 0x7c4627, roughness: 0.45 })
  );
  drawer.position.set(0, 0.068, 0.135);
  group.add(drawer);

  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.008), brassMat);
  lockPlate.position.set(0, 0.002, 0.019);
  drawer.add(lockPlate);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 12), brassMat);
  knob.position.set(0, 0, 0.027);
  drawer.add(knob);

  return { group, drawer };
}

export function createKhataBook(maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.16, 0.19, 0.45));

  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.04, 0.31),
    new THREE.MeshStandardMaterial({
      map: makeFabricTexture('#b91c1c', maxAniso),
      roughness: 0.65,
    })
  );
  cover.position.y = 0.02;
  g.add(cover);

  const spine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.314, 12),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 })
  );
  spine.rotation.x = Math.PI / 2;
  spine.position.set(-0.118, 0.02, 0);
  g.add(spine);

  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.028, 0.292),
    new THREE.MeshStandardMaterial({ color: 0xfaf5ed, roughness: 0.9 })
  );
  pages.position.set(0.008, 0.02, 0);
  g.add(pages);

  const pen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.004, 0.16, 8),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32 })
  );
  pen.rotation.set(Math.PI / 2, 0, 0.28);
  pen.position.set(0.06, 0.044, 0.02);
  g.add(pen);

  const labelTex = makeJarLabelTexture('खाता', '#b91c1c', '#fef08a', maxAniso);
  const topLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.1),
    new THREE.MeshBasicMaterial({ map: labelTex })
  );
  topLabel.rotation.x = -Math.PI / 2;
  topLabel.position.y = 0.041;
  g.add(topLabel);

  return g;
}

export function createVintageRadio(): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.2, 0.12, 0.5));

  const bodyShape = makeRoundedBoxShape(0.32, 0.175, 0.024);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.115,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  const body = new THREE.Mesh(
    bodyGeo,
    new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.42})
  );
  body.position.set(0, 0.095, -0.058);
  g.add(body);

  const speaker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.054, 0.054, 0.01, 20),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.92 })
  );
  speaker.rotation.x = Math.PI / 2;
  speaker.position.set(-0.08, 0.095, 0.066);
  g.add(speaker);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.22, metalness: 0.9 });
  const grilleRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0055, 8, 22), brassMat);
  grilleRing.position.set(-0.08, 0.095, 0.07);
  g.add(grilleRing);

  const dialPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.125, 0.052, 0.012),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.4,
      roughness: 0.35,
    })
  );
  dialPanel.position.set(0.07, 0.12, 0.066);
  g.add(dialPanel);

  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.005, 0.044, 0.006),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  );
  needle.position.set(0.085, 0.12, 0.073);
  g.add(needle);

  [-0.028, 0.028].forEach((dx) => {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.022, 14), brassMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.07 + dx, 0.055, 0.07);
    g.add(knob);
  });

  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0035, 0.005, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.16, metalness: 0.95 })
  );
  antenna.position.set(-0.06, 0.32, -0.02);
  antenna.rotation.z = -0.35;
  g.add(antenna);

  return g;
}

export function createQRStandee(maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.09, 0.06, 0.42));

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.022, 0.085),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42 })
  );
  base.position.y = 0.011;
  g.add(base);

  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.134, 0.174, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22})
  );
  card.position.set(0, 0.098, -0.005);
  card.rotation.x = -0.18;
  g.add(card);

  const qrTex = makeQRTexture(maxAniso);
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(0.122, 0.158),
    new THREE.MeshBasicMaterial({ map: qrTex })
  );
  front.position.set(0, 0.098, 0.002);
  front.rotation.x = -0.18;
  g.add(front);

  return g;
}

export function createDustbin(): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.13, 0.13, 0.5));

  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.096, 0),
    new THREE.Vector2(0.132, 0.235),
    new THREE.Vector2(0.14, 0.244),
    new THREE.Vector2(0.126, 0.244),
    new THREE.Vector2(0.09, 0.012),
    new THREE.Vector2(0, 0.012),
  ];
  g.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(profile, 22),
      new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.65 })
    )
  );

  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.114, 0.1, 0.02, 18),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.95 })
  );
  inner.position.y = 0.21;
  g.add(inner);

  return g;
}

export function createWashingBucket(): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.16, 0.16, 0.5));

  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.122, 0),
    new THREE.Vector2(0.162, 0.235),
    new THREE.Vector2(0.172, 0.245),
    new THREE.Vector2(0.158, 0.245),
    new THREE.Vector2(0.118, 0.014),
    new THREE.Vector2(0, 0.014),
  ];
  g.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(profile, 24),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3})
    )
  );

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.145, 0.016, 20),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.06,
      transparent: true,
      opacity: 0.85,
    })
  );
  water.position.y = 0.205;
  g.add(water);

  const mugProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.034, 0),
    new THREE.Vector2(0.044, 0.092),
    new THREE.Vector2(0.04, 0.094),
    new THREE.Vector2(0.032, 0.008),
    new THREE.Vector2(0, 0.008),
  ];
  const mug = new THREE.Mesh(
    new THREE.LatheGeometry(mugProfile, 16),
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.2, metalness: 0.92 })
  );
  mug.position.set(0.045, 0.18, 0.015);
  mug.rotation.z = -0.35;
  g.add(mug);

  return g;
}

export function createServingTray(maxAniso = 4): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(0.49, 0.28, 0.45));

  const trayShape = makeRoundedBoxShape(0.94, 0.50, 0.036);
  const baseGeo = new THREE.ExtrudeGeometry(trayShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  baseGeo.rotateX(Math.PI / 2);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.2,
    metalness: 0.9,
    bumpMap: getBrushedBump(maxAniso),
    bumpScale: 0.0014,
  });
  const base = new THREE.Mesh(baseGeo, steelMat);
  base.position.y = 0.02;
  g.add(base);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.22,
    metalness: 0.88,
    bumpMap: getHammeredBump(maxAniso),
    bumpScale: 0.0015,
  });

  // Engraved brass inner trim border around tray deck
  const trimShape = makeRoundedBoxShape(0.90, 0.465, 0.028);
  const holePath = makeRoundedBoxShape(0.874, 0.44, 0.024);
  trimShape.holes.push(holePath);
  const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 0.003, bevelEnabled: false });
  trimGeo.rotateX(Math.PI / 2);
  const trim = new THREE.Mesh(trimGeo, brassMat);
  trim.position.y = 0.024;
  g.add(trim);

  // Carved brass side handles
  [-0.47, 0.47].forEach((hx) => {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.0065, 8, 14, Math.PI), brassMat);
    handle.rotation.z = hx < 0 ? Math.PI / 2 : -Math.PI / 2;
    handle.rotation.x = Math.PI / 2;
    handle.position.set(hx, 0.022, 0);
    g.add(handle);
  });

  // 3 inlaid ornamental Newari mandala & brass serving charger mats spaced wide across the tray
  [-0.30, 0, 0.30].forEach((cx, idx) => {
    const chargerTex = getPlateTexture(idx === 1 ? 'brass_thal' : 'ceramic_mandala', maxAniso);
    const charger = new THREE.Mesh(
      new THREE.CircleGeometry(0.088, 28),
      new THREE.MeshStandardMaterial({
        map: chargerTex,
        roughness: idx === 1 ? 0.26 : 0.18,
        metalness: idx === 1 ? 0.72 : 0.08,
      })
    );
    charger.rotation.x = -Math.PI / 2;
    charger.position.set(cx, 0.0225, 0);
    g.add(charger);

    const chargerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.089, 0.003, 6, 28),
      brassMat
    );
    chargerRing.rotation.x = Math.PI / 2;
    chargerRing.position.set(cx, 0.023, 0);
    g.add(chargerRing);
  });

  return g;
}

export function createBanknoteMesh(value: RupeeDenomination, maxAniso: number): THREE.Mesh {
  const tex = makeBanknoteTexture(value, maxAniso);
  return new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.008, 0.11),
    [
      new THREE.MeshStandardMaterial({ color: 0xfef3c7 }),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7 }),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7 }),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7 }),
    ]
  );
}

// ============================================================================
// 3. REALISTIC TEXTURED NEPALI CUSTOMERS (PAINTED FACE, WOVEN FABRICS, SHADOW)
// ============================================================================

interface DetailedShoeOptions {
  style: 'sneaker' | 'oxford' | 'boot' | 'loafer';
  cuffY: number;
  croppedAnkle?: boolean;
  trouserMat: THREE.Material;
  skinMat: THREE.Material;
  upperMat: THREE.Material;
  accentMat: THREE.Material;
  soleMat: THREE.Material;
  treadMat: THREE.Material;
  laceMat: THREE.Material;
  sockMat: THREE.Material;
}

function mergeStaticHierarchyByMaterial(
  tempRoot: THREE.Object3D,
  opts?: {
    noShadowMaterials?: Set<THREE.Material>;
    markShared?: boolean;
  }
): THREE.Mesh[] {
  tempRoot.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    {
      mat: THREE.Material;
      customDepthMaterial?: THREE.Material;
      noShadow: boolean;
      geos: THREE.BufferGeometry[];
    }
  >();
  const matIds = new WeakMap<THREE.Material, number>();
  let nextMatId = 1;
  const getMatId = (m: THREE.Material) => {
    let id = matIds.get(m);
    if (!id) {
      id = nextMatId++;
      matIds.set(m, id);
    }
    return id;
  };

  tempRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (Array.isArray(obj.material)) return;
    const mat = obj.material;
    const depthMat = obj.customDepthMaterial;
    const noShadow = Boolean(obj.userData?.noShadow || opts?.noShadowMaterials?.has(mat));
    const key = `${getMatId(mat)}_${depthMat ? getMatId(depthMat) : 0}_${noShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat, customDepthMaterial: depthMat, noShadow, geos: [] };
      buckets.set(key, bucket);
    }
    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    if (g.attributes.tangent) g.deleteAttribute('tangent');
    if (g.attributes.color) g.deleteAttribute('color');
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv && g.attributes.position) {
      g.setAttribute(
        'uv',
        new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)
      );
    }
    g.applyMatrix4(obj.matrixWorld);
    bucket.geos.push(g);
    obj.geometry.dispose();
  });

  const out: THREE.Mesh[] = [];
  for (const bucket of buckets.values()) {
    if (bucket.geos.length === 0) continue;
    const merged =
      bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
    if (bucket.geos.length > 1) {
      for (const g of bucket.geos) g.dispose();
    }
    if (!merged) continue;
    if (opts?.markShared) {
      merged.userData.shared = true;
      bucket.mat.userData.shared = true;
      if (bucket.customDepthMaterial) {
        bucket.customDepthMaterial.userData.shared = true;
      }
    }
    const mesh = new THREE.Mesh(merged, bucket.mat);
    if (bucket.customDepthMaterial) {
      mesh.customDepthMaterial = bucket.customDepthMaterial;
    }
    if (bucket.noShadow) {
      mesh.userData.noShadow = true;
    }
    out.push(mesh);
  }
  return out;
}

const SHARED_NAIL_MAT = new THREE.MeshStandardMaterial({
  color: 0xf6dcd2,
  roughness: 0.24,
  metalness: 0.06,
});
SHARED_NAIL_MAT.userData.shared = true;

const SHARED_CUFF_SHADOW_MAT = new THREE.MeshStandardMaterial({
  color: 0x35373a,
  roughness: 0.92,
});
SHARED_CUFF_SHADOW_MAT.userData.shared = true;

function addDetailedHand(
  parent: THREE.Object3D,
  wristPos: THREE.Vector3,
  opts: {
    isLeft: boolean;
    skinMat: THREE.Material;
    gripCurl?: number;
    handScale?: number;
  }
) {
  const { isLeft, skinMat, gripCurl = 0.22, handScale = 1.0 } = opts;
  const handBuild = new THREE.Group();
  const handGroup = new THREE.Group();
  handGroup.position.copy(wristPos);
  if (handScale !== 1.0) {
    handGroup.scale.setScalar(handScale);
  }

  // Smooth carpal wrist bridge tapering naturally into palm
  const wristBridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.023, 0.021, 0.018, 8),
    skinMat
  );
  wristBridge.scale.set(0.76, 1, 1.08);
  wristBridge.position.set(0, 0.019, -0.002);
  handBuild.add(wristBridge);

  // Sculpted metacarpal palm body + outer hypothenar pad + inner muscular thenar pad
  const palmCore = new THREE.Mesh(new THREE.CapsuleGeometry(0.0175, 0.028, 4, 8), skinMat);
  palmCore.scale.set(0.74, 1, 1.18);
  palmCore.position.set(0, -0.002, 0);
  handBuild.add(palmCore);

  const thenarPad = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 7, 6), skinMat);
  thenarPad.scale.set(0.88, 1.25, 0.95);
  thenarPad.position.set(isLeft ? 0.007 : -0.007, -0.004, 0.012);
  handBuild.add(thenarPad);

  const outerHeelPad = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 7, 6), skinMat);
  outerHeelPad.scale.set(0.82, 1.32, 0.9);
  outerHeelPad.position.set(isLeft ? 0.004 : -0.004, -0.006, -0.012);
  handBuild.add(outerHeelPad);

  // 4 distinct articulated fingers (index, middle longest, ring, pinky smallest)
  // with MCP knuckle joints, proximal + curled distal phalanges, and dorsal fingernails
  const fingerDefs: { z: number; proxLen: number; distLen: number; rad: number; splayZ: number }[] = [
    { z: 0.0138, proxLen: 0.0175, distLen: 0.0145, rad: 0.0046, splayZ: 0.05 },
    { z: 0.0046, proxLen: 0.0195, distLen: 0.0165, rad: 0.0048, splayZ: 0.01 },
    { z: -0.0046, proxLen: 0.018, distLen: 0.015, rad: 0.0045, splayZ: -0.025 },
    { z: -0.0134, proxLen: 0.014, distLen: 0.0115, rad: 0.0039, splayZ: -0.075 },
  ];

  const curlSign = isLeft ? -1 : 1;
  fingerDefs.forEach((f, idx) => {
    const mcpY = -0.023 + (idx === 3 ? 0.002 : idx === 1 ? -0.0015 : 0);
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(f.rad * 1.16, 6, 5), skinMat);
    knuckle.position.set(-curlSign * 0.002, mcpY, f.z);
    handBuild.add(knuckle);

    const fingerRoot = new THREE.Group();
    fingerRoot.position.set(0, mcpY, f.z);
    fingerRoot.rotation.x = f.splayZ;
    fingerRoot.rotation.z = curlSign * gripCurl * (0.65 + idx * 0.05);
    handBuild.add(fingerRoot);

    const proxSeg = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.rad, f.proxLen * 0.65, 3, 6),
      skinMat
    );
    proxSeg.position.y = -f.proxLen * 0.52;
    fingerRoot.add(proxSeg);

    const pipJoint = new THREE.Mesh(new THREE.SphereGeometry(f.rad * 1.04, 5, 5), skinMat);
    pipJoint.position.y = -f.proxLen;
    fingerRoot.add(pipJoint);

    const distPivot = new THREE.Group();
    distPivot.position.set(0, -f.proxLen, 0);
    distPivot.rotation.z = curlSign * (0.28 + gripCurl * 0.72);
    fingerRoot.add(distPivot);

    const distSeg = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.rad * 0.9, f.distLen * 0.68, 3, 6),
      skinMat
    );
    distSeg.position.y = -f.distLen * 0.5;
    distPivot.add(distSeg);

    const nail = new THREE.Mesh(
      new THREE.BoxGeometry(0.0016, f.distLen * 0.44, f.rad * 1.25),
      SHARED_NAIL_MAT
    );
    nail.position.set(-curlSign * f.rad * 0.82, -f.distLen * 0.76, 0);
    distPivot.add(nail);
  });

  // 2-jointed opposable thumb emerging forward from thenar saddle + thumbnail
  const thumbRoot = new THREE.Group();
  thumbRoot.position.set(isLeft ? 0.009 : -0.009, -0.008, 0.0175);
  thumbRoot.rotation.set(0.42, isLeft ? 0.18 : -0.18, isLeft ? -0.32 - gripCurl * 0.25 : 0.32 + gripCurl * 0.25);
  handBuild.add(thumbRoot);

  const thumbProx = new THREE.Mesh(new THREE.CapsuleGeometry(0.0056, 0.012, 3, 6), skinMat);
  thumbProx.position.y = -0.008;
  thumbRoot.add(thumbProx);

  const thumbDistPivot = new THREE.Group();
  thumbDistPivot.position.y = -0.017;
  thumbDistPivot.rotation.z = isLeft ? -0.22 - gripCurl * 0.35 : 0.22 + gripCurl * 0.35;
  thumbRoot.add(thumbDistPivot);

  const thumbDist = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.011, 3, 6), skinMat);
  thumbDist.position.y = -0.007;
  thumbDistPivot.add(thumbDist);

  const thumbNail = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.0062, 0.0065), SHARED_NAIL_MAT);
  thumbNail.position.set(isLeft ? 0.0046 : -0.0046, -0.01, 0.001);
  thumbDistPivot.add(thumbNail);

  const mergedHandMeshes = mergeStaticHierarchyByMaterial(handBuild, {
    noShadowMaterials: new Set<THREE.Material>([SHARED_NAIL_MAT]),
  });
  for (const m of mergedHandMeshes) {
    handGroup.add(m);
  }

  parent.add(handGroup);
}

function addDetailedLegAndShoe(
  legPivot: THREE.Group,
  xPos: number,
  opts: DetailedShoeOptions
) {
  const {
    style,
    cuffY,
    croppedAnkle = false,
    trouserMat,
    skinMat,
    upperMat,
    accentMat,
    soleMat,
    treadMat,
    laceMat,
    sockMat,
  } = opts;
  const sideSign = xPos < 0 ? -1 : 1;
  const legBuild = new THREE.Group();

  // Folded trouser hem cuff + clean inner shadow lip
  const cuff = new THREE.Mesh(
    new THREE.TorusGeometry(croppedAnkle ? 0.053 : 0.055, 0.0105, 7, 14),
    trouserMat
  );
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = cuffY;
  legBuild.add(cuff);

  const cuffShadow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.012, 10),
    SHARED_CUFF_SHADOW_MAT
  );
  cuffShadow.position.y = cuffY - 0.004;
  legBuild.add(cuffShadow);

  // Anatomical lower ankle/calf taper (visible realistic skin + ankle malleolus on cropped Nepali trousers)
  if (croppedAnkle) {
    const bareAnkle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.029, 0.095, 12),
      skinMat
    );
    bareAnkle.position.set(0, cuffY - 0.045, 0.002);
    legBuild.add(bareAnkle);

    // Subtle medial & lateral ankle malleolus contour
    [-0.028, 0.028].forEach((mx) => {
      const malleolus = new THREE.Mesh(new THREE.SphereGeometry(0.011, 7, 5), skinMat);
      malleolus.scale.set(0.65, 1.1, 0.95);
      malleolus.position.set(mx, -0.576, -0.002);
      legBuild.add(malleolus);
    });
  }

  // Ribbed sock emerging neatly from ankle/cuff into shoe collar
  const sockTopY = croppedAnkle ? -0.562 : cuffY - 0.01;
  const sockHeight = Math.max(0.032, sockTopY - -0.6);
  const sockTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.035, sockHeight, 10),
    sockMat
  );
  sockTube.position.set(0, sockTopY - sockHeight * 0.5, 0.004);
  legBuild.add(sockTube);

  const sockRib = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0045, 6, 12), sockMat);
  sockRib.rotation.x = Math.PI / 2;
  sockRib.position.set(0, sockTopY, 0.004);
  legBuild.add(sockRib);

  // Ground-flush shoe geometry (outsole bottom sits right at y = -0.660 in legPivot coordinates)
  const isBoot = style === 'boot';
  const isSneaker = style === 'sneaker';
  const isLoafer = style === 'loafer';

  // 1. Contoured outsole tread layer (heel block + sculpted midfoot arch + forefoot tread)
  const heelTread = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.016, 0.072), treadMat);
  heelTread.position.set(0, -0.652, -0.036);
  legBuild.add(heelTread);

  const archTread = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.01, 0.048), treadMat);
  archTread.position.set(0, -0.654, 0.02);
  legBuild.add(archTread);

  const foreTread = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.053, 0.012, 12), treadMat);
  foreTread.scale.set(1.0, 1, 1.38);
  foreTread.position.set(0, -0.654, 0.076);
  legBuild.add(foreTread);

  // 2. Cushioned midsole / stitched leather welt
  const midsoleH = isSneaker ? 0.022 : isBoot ? 0.02 : 0.015;
  const midsoleY = -0.644 + midsoleH * 0.5;
  const midsoleRear = new THREE.Mesh(new THREE.BoxGeometry(0.102, midsoleH, 0.135), soleMat);
  midsoleRear.position.set(0, midsoleY, 0.0);
  legBuild.add(midsoleRear);

  const midsoleToe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.053, midsoleH, 12),
    soleMat
  );
  midsoleToe.scale.set(1.0, 1, 1.36);
  midsoleToe.position.set(0, midsoleY + 0.001, 0.076);
  legBuild.add(midsoleToe);

  // Midsole foxing stripe on sneakers
  if (isSneaker) {
    const foxing = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.0045, 0.136), accentMat);
    foxing.position.set(0, midsoleY + 0.003, 0.0);
    legBuild.add(foxing);
  }

  // 3. Sculpted Upper: Heel Counter + Quarter Sides + Instep Vamp + Rounded Toe Box
  const upperBaseY = isSneaker ? -0.612 : isBoot ? -0.61 : -0.618;
  const mainBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.095, 6, 10), upperMat);
  mainBody.rotation.x = Math.PI / 2;
  mainBody.scale.set(1.03, 1.08, 0.84);
  mainBody.position.set(0, upperBaseY, 0.028);
  legBuild.add(mainBody);

  // Sculpted forefoot toe box + toe cap overlay
  const toeBox = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), upperMat);
  toeBox.scale.set(1.04, 0.68, 1.24);
  toeBox.position.set(0, upperBaseY - 0.005, 0.096);
  legBuild.add(toeBox);

  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 10, 7),
    isSneaker ? soleMat : isBoot ? treadMat : accentMat
  );
  toeCap.scale.set(1.03, 0.56, 1.05);
  toeCap.position.set(0, upperBaseY - 0.011, 0.106);
  legBuild.add(toeCap);

  // Rear rigid heel counter cup + vertical heel pull-tab
  const heelCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.049, isBoot ? 0.075 : 0.056, 10, 1, false, Math.PI * 0.65, Math.PI * 0.7),
    accentMat
  );
  heelCup.position.set(0, upperBaseY + (isBoot ? 0.024 : 0.014), -0.022);
  legBuild.add(heelCup);

  const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.008), accentMat);
  heelTab.position.set(0, upperBaseY + (isBoot ? 0.078 : 0.046), -0.058);
  heelTab.rotation.x = 0.25;
  legBuild.add(heelTab);

  // Side quarter overlays / athletic sneaker stripes
  [-1, 1].forEach((sx) => {
    if (isSneaker) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.072), accentMat);
      stripe.position.set(sx * 0.048, upperBaseY + 0.005, 0.026);
      stripe.rotation.x = -0.18;
      legBuild.add(stripe);
    } else if (style === 'oxford' || isBoot) {
      const quarter = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.032, 0.076), accentMat);
      quarter.position.set(sx * 0.046, upperBaseY + 0.008, 0.016);
      legBuild.add(quarter);
    }
  });

  // Boot high-ankle shaft OR sneaker/oxford padded ankle collar
  if (isBoot) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.049, 0.105, 12), upperMat);
    shaft.position.set(0, -0.558, 0.006);
    legBuild.add(shaft);

    const bootCollar = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.011, 7, 14), accentMat);
    bootCollar.rotation.x = Math.PI / 2;
    bootCollar.position.set(0, -0.506, 0.006);
    legBuild.add(bootCollar);
  } else {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 7, 14), upperMat);
    collar.rotation.x = Math.PI / 2 + 0.14;
    collar.scale.set(0.95, 1.18, 1);
    collar.position.set(0, upperBaseY + 0.036, 0.004);
    legBuild.add(collar);
  }

  // Padded shoe tongue & 3D crossed laces / penny-loafer saddle strap
  const tongue = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, isBoot ? 0.072 : 0.048, 0.014),
    accentMat
  );
  tongue.position.set(0, isBoot ? -0.548 : upperBaseY + 0.032, isBoot ? 0.034 : 0.044);
  tongue.rotation.x = isBoot ? -0.35 : -0.78;
  legBuild.add(tongue);

  if (isLoafer) {
    // Classic stitched leather loafer apron & saddle keeper strap across instep
    const keeper = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.016, 0.024), accentMat);
    keeper.position.set(0, upperBaseY + 0.024, 0.052);
    keeper.rotation.x = 0.22;
    legBuild.add(keeper);
  } else {
    // Eyelets + 3D crisscrossed laces along the instep throat
    const laceCount = isBoot ? 4 : 3;
    const eyeletMat = laceMat;
    for (let li = 0; li < laceCount; li++) {
      const t = li / Math.max(1, laceCount - 1);
      const lz = isBoot ? 0.042 + (1 - t) * 0.03 : 0.04 + t * 0.042;
      const ly = isBoot
        ? -0.588 + t * 0.068
        : upperBaseY + 0.034 - t * 0.016;

      [-0.02, 0.02].forEach((ex) => {
        const eyelet = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.006, 6), eyeletMat);
        eyelet.position.set(ex + sideSign * 0.0005, ly, lz);
        legBuild.add(eyelet);
      });

      const laceBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.044, 6), laceMat);
      laceBar.rotation.z = Math.PI / 2 + (li % 2 === 0 ? 0.14 : -0.14);
      laceBar.position.set(0, ly + 0.002, lz);
      legBuild.add(laceBar);
    }
  }

  const mergedLegMeshes = mergeStaticHierarchyByMaterial(legBuild, {
    noShadowMaterials: new Set<THREE.Material>([
      SHARED_CUFF_SHADOW_MAT,
      sockMat,
      treadMat,
      laceMat,
    ]),
  });
  for (const m of mergedLegMeshes) {
    legPivot.add(m);
  }
}

function buildOpenIstakot(
  parentGroup: THREE.Group,
  baseY: number,
  vestMat: THREE.Material,
  trimMat: THREE.Material,
  torsoFit: { scaleX: number; scaleZ: number; slim?: boolean } = { scaleX: 1.09, scaleZ: 0.69 }
) {
  // Exact torso profile points so the woven Istakot vest hugs the cream tunic cleanly without sticking out
  const profileKnots: [number, number][] = torsoFit.slim
    ? [
        [0.02, 0.165],
        [0.18, 0.16],
        [0.44, 0.194],
        [0.53, 0.172],
        [0.56, 0.072],
      ]
    : [
        [0.02, 0.172],
        [0.18, 0.168],
        [0.44, 0.198],
        [0.53, 0.176],
        [0.56, 0.074],
      ];

  const evalTorsoR = (yLocal: number): number => {
    if (yLocal <= profileKnots[0][0]) return profileKnots[0][1];
    for (let i = 1; i < profileKnots.length; i++) {
      const [y1, r1] = profileKnots[i];
      if (yLocal <= y1) {
        const [y0, r0] = profileKnots[i - 1];
        const t = (yLocal - y0) / (y1 - y0);
        return r0 + (r1 - r0) * t;
      }
    }
    return profileKnots[profileKnots.length - 1][1];
  };

  const vestPoint = (yLocal: number, theta: number, fabricOffset = 0.0075): THREE.Vector3 => {
    const r = evalTorsoR(yLocal) + fabricOffset;
    return new THREE.Vector3(
      r * torsoFit.scaleX * Math.sin(theta),
      baseY + yLocal,
      r * torsoFit.scaleZ * Math.cos(theta)
    );
  };

  // Smooth open front lapel curve leaving center chest open to show the cream tunic & round collar
  const frontOpeningAngle = (yLocal: number): number => {
    if (yLocal <= 0.24) {
      const u = (yLocal - 0.055) / (0.24 - 0.055);
      return 0.28 - u * 0.05; // slightly relaxed open lower hem -> ~0.23 at waist
    }
    const u = Math.min(1, (yLocal - 0.24) / (0.525 - 0.24));
    return 0.23 + u * u * 0.21; // smoothly widens to ~0.44 around neck collar
  };

  // Sleeveless curved armhole cutout clearing the cream rolled-sleeve shoulders cleanly
  const armholeHalfAngle = (yLocal: number): number => {
    if (yLocal <= 0.26) return 0;
    const u = Math.min(1, (yLocal - 0.26) / (0.525 - 0.26));
    return Math.sin(u * Math.PI * 0.88) * 0.54;
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const appendGrid = (grid: THREE.Vector3[][], uScale = 1, vScale = 1) => {
    const rows = grid.length;
    const cols = grid[0].length;
    const baseVertex = positions.length / 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = grid[r][c];
        positions.push(p.x, p.y, p.z);
        uvs.push((c / (cols - 1)) * uScale, (r / (rows - 1)) * vScale);
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = baseVertex + r * cols + c;
        const b = baseVertex + r * cols + (c + 1);
        const cIdx = baseVertex + (r + 1) * cols + (c + 1);
        const d = baseVertex + (r + 1) * cols + c;
        indices.push(a, b, cIdx, a, cIdx, d);
      }
    }
  };

  const buildShellPatch = (
    yStart: number,
    yEnd: number,
    ySegs: number,
    thetaSegs: number,
    thetaRangeForY: (y: number) => [number, number],
    uScale: number,
    vScale: number
  ) => {
    const grid: THREE.Vector3[][] = [];
    for (let iy = 0; iy <= ySegs; iy++) {
      const y = yStart + ((yEnd - yStart) * iy) / ySegs;
      const [t0, t1] = thetaRangeForY(y);
      const row: THREE.Vector3[] = [];
      for (let it = 0; it <= thetaSegs; it++) {
        const theta = t0 + ((t1 - t0) * it) / thetaSegs;
        row.push(vestPoint(y, theta));
      }
      grid.push(row);
    }
    appendGrid(grid, uScale, vScale);
  };

  // 1. Lower waist & rib wrap (y = 0.055 .. 0.26) hugging continuously around back & sides
  buildShellPatch(
    0.055,
    0.26,
    8,
    28,
    (y) => {
      const f = frontOpeningAngle(y);
      return [f, Math.PI * 2 - f];
    },
    1.8,
    0.45
  );

  // 2. Right front chest panel (y = 0.26 .. 0.525)
  buildShellPatch(
    0.26,
    0.525,
    10,
    8,
    (y) => [frontOpeningAngle(y), Math.PI / 2 - armholeHalfAngle(y)],
    0.4,
    0.55
  );

  // 3. Left front chest panel (y = 0.26 .. 0.525)
  buildShellPatch(
    0.26,
    0.525,
    10,
    8,
    (y) => [Math.PI * 1.5 + armholeHalfAngle(y), Math.PI * 2 - frontOpeningAngle(y)],
    0.4,
    0.55
  );

  // 4. Upper back panel (y = 0.26 .. 0.525)
  buildShellPatch(
    0.26,
    0.525,
    10,
    14,
    (y) => {
      const ah = armholeHalfAngle(y);
      return [Math.PI / 2 + ah, Math.PI * 1.5 - ah];
    },
    0.9,
    0.55
  );

  // 5. Seamless shoulder strap bridges connecting front panels smoothly over shoulder crest to back panel
  const topY = 0.525;
  const fTop = frontOpeningAngle(topY);
  const aTop = armholeHalfAngle(topY);
  const strapCols = 6;
  const strapRows = 5;

  // Right shoulder (+X)
  {
    const tInner = fTop;
    const tOuter = Math.PI / 2 - aTop;
    const grid: THREE.Vector3[][] = [];
    for (let sIdx = 0; sIdx <= strapRows; sIdx++) {
      const s = sIdx / strapRows;
      const row: THREE.Vector3[] = [];
      for (let j = 0; j <= strapCols; j++) {
        const tf = tInner + ((tOuter - tInner) * j) / strapCols;
        const tb = Math.PI - tf;
        const pf = vestPoint(topY, tf);
        const pb = vestPoint(topY, tb);
        row.push(
          new THREE.Vector3(
            pf.x,
            baseY + topY + Math.sin(s * Math.PI) * 0.013,
            pf.z + (pb.z - pf.z) * s
          )
        );
      }
      grid.push(row);
    }
    appendGrid(grid, 0.35, 0.25);
  }

  // Left shoulder (-X)
  {
    const tOuter = Math.PI * 1.5 + aTop;
    const tInner = Math.PI * 2 - fTop;
    const grid: THREE.Vector3[][] = [];
    for (let sIdx = 0; sIdx <= strapRows; sIdx++) {
      const s = sIdx / strapRows;
      const row: THREE.Vector3[] = [];
      for (let j = 0; j <= strapCols; j++) {
        const tf = tOuter + ((tInner - tOuter) * j) / strapCols;
        const tb = Math.PI * 3 - tf;
        const pf = vestPoint(topY, tf);
        const pb = vestPoint(topY, tb);
        row.push(
          new THREE.Vector3(
            pf.x,
            baseY + topY + Math.sin(s * Math.PI) * 0.013,
            pf.z + (pb.z - pf.z) * s
          )
        );
      }
      grid.push(row);
    }
    appendGrid(grid, 0.35, 0.25);
  }

  const vestGeo = new THREE.BufferGeometry();
  vestGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  vestGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  vestGeo.setIndex(indices);
  vestGeo.computeVertexNormals();
  parentGroup.add(new THREE.Mesh(vestGeo, vestMat));

  // Subtle cloth-hugging piping trim along front edges, bottom hem, and slim pocket welts
  const addPipingCurve = (pts: THREE.Vector3[], radius = 0.0036) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(8, pts.length * 2), radius, 5, false),
      trimMat
    );
    parentGroup.add(tube);
  };

  [-1, 1].forEach((side) => {
    const edgePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 7; i++) {
      const y = 0.058 + ((0.525 - 0.058) * i) / 7;
      const a = frontOpeningAngle(y);
      const theta = side > 0 ? a : Math.PI * 2 - a;
      edgePts.push(vestPoint(y, theta, 0.009));
    }
    addPipingCurve(edgePts, 0.0038);

    // Slim body-hugging chest/waist pocket welt
    const weltPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 4; i++) {
      const a = 0.44 + (0.42 * i) / 4;
      const theta = side > 0 ? a : Math.PI * 2 - a;
      weltPts.push(vestPoint(0.155, theta, 0.0095));
    }
    addPipingCurve(weltPts, 0.0035);
  });

  // Back collar & curved sleeveless armhole piping hugging the garment silhouette cleanly
  const collarPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = Math.PI - fTop + (fTop * 2 * i) / 10;
    collarPts.push(vestPoint(0.526, t, 0.0088));
  }
  addPipingCurve(collarPts, 0.004);

  [-1, 1].forEach((side) => {
    const armPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 5; i++) {
      const y = 0.26 + ((topY - 0.26) * i) / 5;
      const ah = armholeHalfAngle(y);
      const t = side > 0 ? Math.PI / 2 - ah : Math.PI * 1.5 + ah;
      armPts.push(vestPoint(y, t, 0.0086));
    }
    const tFrontTop = side > 0 ? Math.PI / 2 - aTop : Math.PI * 1.5 + aTop;
    const tBackTop = side > 0 ? Math.PI - tFrontTop : Math.PI * 3 - tFrontTop;
    const pF = vestPoint(topY, tFrontTop, 0.0086);
    const pB = vestPoint(topY, tBackTop, 0.0086);
    armPts.push(new THREE.Vector3(pF.x, baseY + topY + 0.013, (pF.z + pB.z) * 0.5));
    for (let i = 5; i >= 0; i--) {
      const y = 0.26 + ((topY - 0.26) * i) / 5;
      const ah = armholeHalfAngle(y);
      const t = side > 0 ? Math.PI / 2 + ah : Math.PI * 1.5 - ah;
      armPts.push(vestPoint(y, t, 0.0086));
    }
    addPipingCurve(armPts, 0.003);
  });

  const hemPts: THREE.Vector3[] = [];
  const fBot = frontOpeningAngle(0.058);
  for (let i = 0; i <= 18; i++) {
    const t = fBot + ((Math.PI * 2 - fBot * 2) * i) / 18;
    hemPts.push(vestPoint(0.058, t, 0.0085));
  }
  addPipingCurve(hemPts, 0.0034);
}

const CUSTOMER_SKIN_HEX: Record<CustomerArchetypeId, string> = {
  pasal_dai: '#e0a07a',
  college_didi: '#e8b694',
  bhaktapur_baje: '#d69c78',
  sarangi_artist: '#dc9c76',
  office_kanchha: '#e2a47e',
  mountain_trekker: '#f0c2a4',
  doctor_didi: '#e2ad89',
  festive_aama: '#cfa07e',
  local_sahuji: '#da9a74',
  food_critic: '#dcb08c',
};

export function getCustomerFaceConfig(archetypeId: CustomerArchetypeId) {
  const isTraditionalMale =
    archetypeId === 'pasal_dai' ||
    archetypeId === 'bhaktapur_baje' ||
    archetypeId === 'sarangi_artist' ||
    archetypeId === 'office_kanchha' ||
    archetypeId === 'local_sahuji';
  return {
    skinHex: CUSTOMER_SKIN_HEX[archetypeId],
    browHex:
      archetypeId === 'bhaktapur_baje' || archetypeId === 'festive_aama'
        ? '#9ca3af'
        : '#1c1917',
    mustache: archetypeId === 'bhaktapur_baje' || archetypeId === 'local_sahuji',
    tika:
      isTraditionalMale ||
      archetypeId === 'college_didi' ||
      archetypeId === 'doctor_didi' ||
      archetypeId === 'festive_aama',
    tikaStyle: (isTraditionalMale ? 'tilak' : 'dot') as 'dot' | 'tilak',
    stubble: archetypeId === 'mountain_trekker' || archetypeId === 'food_critic',
    wrinkles: archetypeId === 'bhaktapur_baje' || archetypeId === 'festive_aama',
  };
}

export function createCustomerMesh(
  archetypeId: CustomerArchetypeId,
  maxAniso = 4,
  customFaceTex?: THREE.Texture
): CustomerRig {
  const group = new THREE.Group();
  group.add(createContactShadow(0.28, 0.24, 0.55));

  const isReferenceMan =
    archetypeId === 'pasal_dai' ||
    archetypeId === 'bhaktapur_baje' ||
    archetypeId === 'sarangi_artist' ||
    archetypeId === 'office_kanchha' ||
    archetypeId === 'local_sahuji';

  const skinHexMap = CUSTOMER_SKIN_HEX;
  const shirtHexMap: Record<CustomerArchetypeId, string> = {
    pasal_dai: '#e7decb',
    college_didi: '#be185d',
    bhaktapur_baje: '#e4dbc8',
    sarangi_artist: '#eae1cf',
    office_kanchha: '#e6ddca',
    mountain_trekker: '#0f766e',
    doctor_didi: '#0f766e',
    festive_aama: '#1c1917',
    local_sahuji: '#e2d9c5',
    food_critic: '#f8fafc',
  };
  const pantsHexMap: Record<CustomerArchetypeId, string> = {
    pasal_dai: '#6d7074',
    college_didi: '#1e3a8a',
    bhaktapur_baje: '#636669',
    sarangi_artist: '#73767a',
    office_kanchha: '#686b6f',
    mountain_trekker: '#3f3f46',
    doctor_didi: '#0d9488',
    festive_aama: '#991b1b',
    local_sahuji: '#5f6266',
    food_critic: '#1e293b',
  };

  const shirtStyleMap: Record<
    CustomerArchetypeId,
    'formal' | 'kurta' | 'puffer' | 'wool' | 'denim' | 'leather' | 'cotton'
  > = {
    pasal_dai: 'cotton',
    college_didi: 'kurta',
    bhaktapur_baje: 'cotton',
    sarangi_artist: 'cotton',
    office_kanchha: 'cotton',
    mountain_trekker: 'puffer',
    doctor_didi: 'formal',
    festive_aama: 'kurta',
    local_sahuji: 'cotton',
    food_critic: 'formal',
  };
  const pantsStyleMap: Record<
    CustomerArchetypeId,
    'formal' | 'kurta' | 'puffer' | 'wool' | 'denim' | 'leather' | 'cotton'
  > = {
    pasal_dai: 'cotton',
    college_didi: 'denim',
    bhaktapur_baje: 'cotton',
    sarangi_artist: 'cotton',
    office_kanchha: 'cotton',
    mountain_trekker: 'denim',
    doctor_didi: 'formal',
    festive_aama: 'kurta',
    local_sahuji: 'cotton',
    food_critic: 'denim',
  };

  const skinBumpTex = makeSkinBumpTexture();
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinHexMap[archetypeId],
    roughness: 0.54,
    bumpMap: skinBumpTex,
    bumpScale: 0.0022,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture(shirtHexMap[archetypeId], shirtStyleMap[archetypeId], maxAniso),
    roughness: archetypeId === 'mountain_trekker' ? 0.5 : 0.86,
    side: THREE.DoubleSide,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture(pantsHexMap[archetypeId], pantsStyleMap[archetypeId], maxAniso),
    roughness: 0.9,
  });
  const shoeStyleByArchetype: Record<CustomerArchetypeId, 'sneaker' | 'oxford' | 'boot' | 'loafer'> = {
    pasal_dai: 'sneaker',
    college_didi: 'sneaker',
    bhaktapur_baje: 'loafer',
    sarangi_artist: 'boot',
    office_kanchha: 'sneaker',
    mountain_trekker: 'boot',
    doctor_didi: 'sneaker',
    festive_aama: 'loafer',
    local_sahuji: 'oxford',
    food_critic: 'oxford',
  };
  const shoeUpperHexByArchetype: Record<CustomerArchetypeId, number> = {
    pasal_dai: 0x334155,
    college_didi: 0xf8fafc,
    bhaktapur_baje: 0x5c3621,
    sarangi_artist: 0x713f12,
    office_kanchha: 0x1e293b,
    mountain_trekker: 0x78350f,
    doctor_didi: 0x0f766e,
    festive_aama: 0x7f1d1d,
    local_sahuji: 0x3f2314,
    food_critic: 0x1c1917,
  };
  const shoeAccentHexByArchetype: Record<CustomerArchetypeId, number> = {
    pasal_dai: 0xd6cfc2,
    college_didi: 0xe11d48,
    bhaktapur_baje: 0x3f2314,
    sarangi_artist: 0x451a03,
    office_kanchha: 0x64748b,
    mountain_trekker: 0xd97706,
    doctor_didi: 0xf8fafc,
    festive_aama: 0xfbbf24,
    local_sahuji: 0x29150b,
    food_critic: 0x44403c,
  };
  const chosenShoeStyle = shoeStyleByArchetype[archetypeId];
  const shoeMat = new THREE.MeshStandardMaterial({
    color: shoeUpperHexByArchetype[archetypeId],
    roughness: chosenShoeStyle === 'oxford' || chosenShoeStyle === 'loafer' ? 0.34 : 0.62,
  });
  const shoeAccentMat = new THREE.MeshStandardMaterial({
    color: shoeAccentHexByArchetype[archetypeId],
    roughness: 0.52,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: chosenShoeStyle === 'sneaker' ? 0xf3efe6 : 0x27272a,
    roughness: 0.78,
  });
  const treadMat = new THREE.MeshStandardMaterial({
    color: chosenShoeStyle === 'sneaker' ? 0x292524 : 0x18181b,
    roughness: 0.9,
  });
  const laceMat = new THREE.MeshStandardMaterial({
    color:
      archetypeId === 'mountain_trekker'
        ? 0xf59e0b
        : chosenShoeStyle === 'sneaker'
          ? 0xf8fafc
          : 0x27272a,
    roughness: 0.68,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: isReferenceMan ? 0xd6d3d1 : 0xf1f5f9,
    roughness: 0.88,
  });
  const leatherBeltMat = new THREE.MeshStandardMaterial({ color: 0x3f2314, roughness: 0.45 });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.22,
    metalness: 0.9,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.24,
    metalness: 0.88,
  });

  const legProfile = isReferenceMan
    ? [
        new THREE.Vector2(0, 0.115),
        new THREE.Vector2(0.056, 0.12),
        new THREE.Vector2(0.068, 0.26),
        new THREE.Vector2(0.076, 0.42),
        new THREE.Vector2(0.084, 0.62),
        new THREE.Vector2(0, 0.62),
      ]
    : [
        new THREE.Vector2(0, 0.04),
        new THREE.Vector2(0.052, 0.045),
        new THREE.Vector2(0.06, 0.24),
        new THREE.Vector2(0.068, 0.42),
        new THREE.Vector2(0.078, 0.62),
        new THREE.Vector2(0, 0.62),
      ];
  const legGeo = new THREE.LatheGeometry(legProfile, 16);
  const makeLeg = (xPos: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.66, 0);

    const legMesh = new THREE.Mesh(legGeo, pantsMat);
    legMesh.position.y = -0.62;
    legPivot.add(legMesh);

    if (archetypeId === 'doctor_didi') {
      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.52, 0.012), pantsMat);
      crease.position.set(0, -0.32, 0.064);
      legPivot.add(crease);
    }

    // Thigh cargo pockets with flaps for mountain trekker
    if (archetypeId === 'mountain_trekker') {
      const sideSign = xPos < 0 ? -1 : 1;
      const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.13, 0.095), pantsMat);
      cargoPocket.position.set(sideSign * 0.068, -0.25, 0.01);
      legPivot.add(cargoPocket);
      const pocketFlap = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.028, 0.098),
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.8 })
      );
      pocketFlap.position.set(sideSign * 0.07, -0.185, 0.01);
      legPivot.add(pocketFlap);
    }

    addDetailedLegAndShoe(legPivot, xPos, {
      style: chosenShoeStyle,
      cuffY: isReferenceMan ? -0.502 : -0.574,
      croppedAnkle: isReferenceMan,
      trouserMat: pantsMat,
      skinMat,
      upperMat: shoeMat,
      accentMat: shoeAccentMat,
      soleMat,
      treadMat,
      laceMat,
      sockMat,
    });

    return legPivot;
  };

  const leftLeg = makeLeg(-0.105);
  const rightLeg = makeLeg(0.105);
  group.add(leftLeg, rightLeg);

  const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.165, 0.12, 14), pantsMat);
  hip.scale.set(1.06, 1, 0.68);
  hip.position.y = 0.67;
  group.add(hip);

  // Leather waist belt + metallic buckle (only for non-tunic wearers)
  if (!isReferenceMan) {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.174, 0.016, 8, 22), leatherBeltMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.07, 0.7, 1.25);
    belt.position.y = 0.715;
    group.add(belt);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.028, 0.014),
      chromeMat
    );
    buckle.position.set(0, 0.715, 0.13);
    group.add(buckle);
  }

  const torsoProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.165, 0.02),
    new THREE.Vector2(0.16, 0.18),
    new THREE.Vector2(0.194, 0.44),
    new THREE.Vector2(0.172, 0.53),
    new THREE.Vector2(0.072, 0.56),
    new THREE.Vector2(0, 0.56),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 18), shirtMat);
  torso.scale.set(1.08, 1, 0.68);
  torso.position.y = 0.68;
  group.add(torso);

  // Seamless anatomical shoulder yoke bridging torso to arms cleanly
  const shoulderYoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.29, 8, 12), shirtMat);
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.scale.set(1, 1, 0.78);
  shoulderYoke.position.set(0, 1.135, 0);
  group.add(shoulderYoke);

  // Neckline collar ring
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.078, isReferenceMan ? 0.013 : 0.017, 8, 18),
    archetypeId === 'college_didi'
      ? new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 })
      : shirtMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, isReferenceMan ? 1.216 : 1.225, 0.008);
  group.add(collar);

  if (!isReferenceMan) {
    [-1, 1].forEach((side) => {
      const lapel = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.078, 0.014),
        archetypeId === 'college_didi'
          ? new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.6 })
          : shirtMat
      );
      lapel.position.set(side * 0.038, 1.19, 0.078);
      lapel.rotation.set(-0.4, side * 0.16, side * 0.34);
      group.add(lapel);
    });

    const placket = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.4, 0.012),
      archetypeId === 'mountain_trekker' ? chromeMat : shirtMat
    );
    placket.position.set(0, 0.96, 0.128);
    placket.rotation.x = -0.05;
    group.add(placket);

    if (archetypeId !== 'mountain_trekker' && archetypeId !== 'college_didi') {
      [0.84, 0.93, 1.02, 1.11, 1.18].forEach((by) => {
        const sBtn = new THREE.Mesh(
          new THREE.CylinderGeometry(0.007, 0.007, 0.008, 8),
          brassMat
        );
        sBtn.rotation.x = Math.PI / 2;
        sBtn.position.set(0, by, by > 1.14 ? 0.105 : 0.134);
        group.add(sBtn);
      });
    }
  }

  // Helper: Tailored Full-Shoulder V-Neck Outerwear (Askot Waistcoat / Blazer Coat)
  const buildTailoredVest = (vestMat: THREE.Material, buttonMat: THREE.Material, isCoat = false) => {
    // 1. Back + Side wrap shell reaching cleanly from waist up to shoulders (centered opening in front +Z)
    const backWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.198, 0.184, 0.49, 18, 1, false, Math.PI * 0.3, Math.PI * 1.4),
      vestMat
    );
    backWrap.scale.set(1.11, 1, 0.72);
    backWrap.position.y = 0.945;
    group.add(backWrap);

    // 2. Shoulder straps + upper back collar wrap so no white gap shows at top
    [-1, 1].forEach((side) => {
      const shoulderStrap = new THREE.Mesh(
        new THREE.BoxGeometry(0.105, 0.05, 0.165),
        vestMat
      );
      shoulderStrap.position.set(side * 0.135, 1.175, 0);
      shoulderStrap.rotation.z = side * -0.18;
      group.add(shoulderStrap);

      // Tailored front V-neck panel extending from shoulder down to waist (CCW winding for both sides)
      const panelShape = new THREE.Shape();
      if (side > 0) {
        panelShape.moveTo(0, 0);
        panelShape.lineTo(0.12, 0);
        panelShape.lineTo(0.145, 0.47);
        panelShape.lineTo(0.045, 0.5);
        panelShape.lineTo(0.008, 0.25);
        panelShape.lineTo(0, 0);
      } else {
        panelShape.moveTo(0, 0);
        panelShape.lineTo(-0.008, 0.25);
        panelShape.lineTo(-0.045, 0.5);
        panelShape.lineTo(-0.145, 0.47);
        panelShape.lineTo(-0.12, 0);
        panelShape.lineTo(0, 0);
      }

      const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
        depth: 0.032,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
      });
      const panel = new THREE.Mesh(panelGeo, vestMat);
      panel.position.set(side * 0.012, 0.7, 0.102);
      panel.rotation.y = side * -0.24;
      group.add(panel);

      // Folded V-neck lapel / piped trim
      const vLapel = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.24, 0.015),
        vestMat
      );
      vLapel.position.set(side * 0.048, 1.09, 0.124);
      vLapel.rotation.set(-0.18, side * 0.18, side * 0.28);
      group.add(vLapel);

      // Waist welt pocket
      const vp = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.014), vestMat);
      vp.position.set(side * 0.105, 0.81, 0.134);
      vp.rotation.y = side * 0.22;
      group.add(vp);
    });

    const collarWrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.016, 8, 16, Math.PI * 1.2),
      vestMat
    );
    collarWrap.rotation.x = Math.PI / 2;
    collarWrap.rotation.z = -Math.PI * 0.1;
    collarWrap.position.set(0, 1.21, -0.01);
    group.add(collarWrap);

    if (!isCoat) {
      [0.78, 0.86, 0.94].forEach((by) => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), buttonMat);
        btn.position.set(0.015, by, 0.144);
        group.add(btn);
      });
    }
  };

  if (isReferenceMan) {
    // Long cream cotton kurta/daura tunic skirt hanging cleanly over the hips below the open vest
    const kurtaSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.176, 0.214, 0.25, 22, 1, true),
      shirtMat
    );
    kurtaSkirt.scale.set(1.08, 1, 0.71);
    kurtaSkirt.position.y = 0.605;
    group.add(kurtaSkirt);

    const hemRoll = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.007, 6, 24), shirtMat);
    hemRoll.rotation.x = Math.PI / 2;
    hemRoll.scale.set(1.08, 0.71, 1);
    hemRoll.position.y = 0.482;
    group.add(hemRoll);

    const vestHex =
      archetypeId === 'pasal_dai'
        ? '#4c606e'
        : archetypeId === 'bhaktapur_baje'
        ? '#455764'
        : archetypeId === 'sarangi_artist'
        ? '#546876'
        : archetypeId === 'office_kanchha'
        ? '#4a5d6a'
        : '#3f505b';
    const vestTrimHex = '#33424c';
    const vestMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture(vestHex, 'wool', maxAniso),
      roughness: 0.84,
      side: THREE.DoubleSide,
    });
    const vestTrimMat = new THREE.MeshStandardMaterial({
      color: vestTrimHex,
      roughness: 0.86,
    });
    buildOpenIstakot(group, 0.68, vestMat, vestTrimMat, { scaleX: 1.08, scaleZ: 0.68, slim: true });

    if (archetypeId === 'bhaktapur_baje') {
      const stickMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.62 });
      const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.011, 0.92, 10), stickMat);
      stickShaft.position.set(0.24, 0.46, 0.08);
      group.add(stickShaft);
      const stickHandle = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.013, 8, 14, Math.PI),
        stickMat
      );
      stickHandle.position.set(0.24, 0.92, 0.112);
      stickHandle.rotation.y = Math.PI / 2;
      group.add(stickHandle);
    }
  }

  if (archetypeId === 'college_didi') {
    // Flared embroidered Kurti skirt over upper thighs + golden border trim
    const kurtiFlare = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.22, 0.25, 18, 1, true),
      shirtMat
    );
    kurtiFlare.scale.set(1.08, 1, 0.72);
    kurtiFlare.position.y = 0.61;
    group.add(kurtiFlare);

    const zariHem = new THREE.Mesh(new THREE.TorusGeometry(0.214, 0.01, 8, 22), brassMat);
    zariHem.rotation.x = Math.PI / 2;
    zariHem.scale.set(1.08, 0.72, 1);
    zariHem.position.y = 0.49;
    group.add(zariHem);

    // Flowing Dupatta scarf
    const scarfCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, 0.76, -0.11),
      new THREE.Vector3(-0.14, 1.21, -0.02),
      new THREE.Vector3(-0.07, 1.12, 0.13),
      new THREE.Vector3(0.08, 0.88, 0.14),
    ]);
    const scarf = new THREE.Mesh(
      new THREE.TubeGeometry(scarfCurve, 16, 0.032, 8, false),
      new THREE.MeshStandardMaterial({
        map: makeGarmentTexture('#f59e0b', 'kurta', maxAniso),
        roughness: 0.82,
      })
    );
    scarf.scale.set(1.25, 1, 0.55);
    group.add(scarf);

    // Crossbody sling handbag on right hip
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.13, 1.21, 0.03),
      new THREE.Vector3(0.04, 1.02, 0.13),
      new THREE.Vector3(0.2, 0.76, 0.04),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 14, 0.01, 6, false), leatherBeltMat));
    const purse = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.16), leatherBeltMat);
    purse.position.set(0.2, 0.7, 0.01);
    group.add(purse);
    const purseClasp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.03), brassMat);
    purseClasp.position.set(0.24, 0.73, 0.01);
    group.add(purseClasp);
  }

  if (archetypeId === 'mountain_trekker') {
    // Quilted horizontal puffer ribs + neck gaiter + folded jacket hood
    [0.82, 0.94, 1.06].forEach((ry) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.014, 8, 20), shirtMat);
      rib.rotation.x = Math.PI / 2;
      rib.scale.set(1.09, 0.69, 1);
      rib.position.y = ry;
      group.add(rib);
    });

    const hood = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.14, 6, 10), shirtMat);
    hood.rotation.z = Math.PI / 2;
    hood.position.set(0, 1.21, -0.11);
    group.add(hood);

    const gaiter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.095, 0.09, 14),
      new THREE.MeshStandardMaterial({
        map: makeGarmentTexture('#b91c1c', 'wool', maxAniso),
        roughness: 0.88,
      })
    );
    gaiter.position.set(0, 1.24, 0.005);
    group.add(gaiter);

    const packShape = makeRoundedBoxShape(0.28, 0.38, 0.045);
    const packGeo = new THREE.ExtrudeGeometry(packShape, {
      depth: 0.15,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 2,
    });
    const pack = new THREE.Mesh(
      packGeo,
      new THREE.MeshStandardMaterial({
        map: makeGarmentTexture('#0369a1', 'denim', maxAniso),
        roughness: 0.84,
      })
    );
    pack.position.set(0, 0.96, -0.26);
    group.add(pack);

    // Side mesh water bottle on backpack
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.15, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18})
    );
    bottle.position.set(0.165, 0.89, -0.19);
    group.add(bottle);

    // Front backpack shoulder harness straps + sternum buckle
    [-0.1, 0.1].forEach((sx) => {
      const harness = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.9, 1.14, -0.14),
        new THREE.Vector3(sx * 1.15, 1.23, 0.02),
        new THREE.Vector3(sx, 1.0, 0.135),
        new THREE.Vector3(sx * 1.15, 0.78, 0.08),
      ]);
      group.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(harness, 14, 0.015, 6, false),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
        )
      );
    });
    const sternumClip = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.018, 0.014),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
    );
    sternumClip.position.set(0, 1.0, 0.136);
    group.add(sternumClip);

    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.3, 12),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.75 })
    );
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 1.19, -0.19);
    group.add(roll);
  }

  const doctorCoatMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture('#f8fafc', 'formal', maxAniso),
    roughness: 0.68,
  });

  if (archetypeId === 'doctor_didi') {
    buildTailoredVest(doctorCoatMat, chromeMat, true);
    // White lab coat lower skirt drape over thighs
    const coatSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184, 0.21, 0.24, 18, 1, false, Math.PI * 0.2, Math.PI * 1.6),
      doctorCoatMat
    );
    coatSkirt.scale.set(1.09, 1, 0.72);
    coatSkirt.position.y = 0.62;
    group.add(coatSkirt);

    // Silver medical stethoscope around neck + chrome chest-piece
    const stethCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.075, 1.21, 0.06),
      new THREE.Vector3(-0.085, 1.07, 0.13),
      new THREE.Vector3(0, 0.99, 0.145),
      new THREE.Vector3(0.085, 1.07, 0.13),
      new THREE.Vector3(0.075, 1.21, 0.06),
    ]);
    const stethTube = new THREE.Mesh(
      new THREE.TubeGeometry(stethCurve, 18, 0.0085, 6, false),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 })
    );
    group.add(stethTube);
    const chestPiece = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12), chromeMat);
    chestPiece.rotation.x = Math.PI / 2;
    chestPiece.position.set(0.025, 0.96, 0.148);
    group.add(chestPiece);
  }

  if (archetypeId === 'sarangi_artist') {
    // Carved bamboo Bansuri flute slung cleanly at side without obscuring open Istakot
    const flute = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.011, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 })
    );
    flute.position.set(0.18, 0.82, 0.07);
    flute.rotation.z = 0.42;
    group.add(flute);
  }

  if (archetypeId === 'festive_aama') {
    // Iconic Newari Haku Patasi (black with bold crimson border + Patuka sash)
    const patasiSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.178, 0.228, 0.32, 18, 1, true),
      shirtMat
    );
    patasiSkirt.scale.set(1.08, 1, 0.74);
    patasiSkirt.position.y = 0.57;
    group.add(patasiSkirt);

    const crimsonBorder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.232, 0.065, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72, side: THREE.DoubleSide })
    );
    crimsonBorder.scale.set(1.08, 1, 0.74);
    crimsonBorder.position.y = 0.42;
    group.add(crimsonBorder);

    const patuka = new THREE.Mesh(
      new THREE.TorusGeometry(0.182, 0.024, 8, 22),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 })
    );
    patuka.rotation.x = Math.PI / 2;
    patuka.scale.set(1.08, 0.72, 1.25);
    patuka.position.y = 0.73;
    group.add(patuka);

    // Traditional golden Tilhari & green Potey necklace
    const poteyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, 1.21, 0.045),
      new THREE.Vector3(-0.045, 1.07, 0.132),
      new THREE.Vector3(0, 1.02, 0.14),
      new THREE.Vector3(0.045, 1.07, 0.132),
      new THREE.Vector3(0.07, 1.21, 0.045),
    ]);
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(poteyCurve, 14, 0.008, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 })
      )
    );
    const tilhari = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 10), brassMat);
    tilhari.rotation.z = Math.PI / 2;
    tilhari.position.set(0, 1.015, 0.143);
    group.add(tilhari);

    // Warm golden-cream shawl over left shoulder
    const shawlMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#fef3c7', 'wool', maxAniso),
      roughness: 0.84,
    });
    const shawlShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.2), shawlMat);
    shawlShoulder.position.set(-0.14, 1.19, 0);
    shawlShoulder.rotation.z = 0.22;
    group.add(shawlShoulder);
    const shawlDrape = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.34, 0.018), shawlMat);
    shawlDrape.position.set(-0.08, 0.99, 0.136);
    shawlDrape.rotation.set(-0.08, -0.16, 0.24);
    group.add(shawlDrape);
  }

  const vloggerJacketMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture('#365314', 'leather', maxAniso),
    roughness: 0.62,
  });

  if (archetypeId === 'food_critic') {
    buildTailoredVest(vloggerJacketMat, chromeMat, true);
    // DSLR Camera slung on crossbody strap at front-right chest
    const camStrap = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.13, 1.2, 0.02),
      new THREE.Vector3(0.02, 1.01, 0.138),
      new THREE.Vector3(0.15, 0.85, 0.11),
    ]);
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(camStrap, 14, 0.011, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 })
      )
    );
    const camBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.068, 0.048),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 })
    );
    camBody.position.set(0.08, 0.9, 0.148);
    camBody.rotation.y = -0.25;
    group.add(camBody);
    const camLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.026, 0.045, 14),
      chromeMat
    );
    camLens.rotation.x = Math.PI / 2;
    camLens.position.set(0.072, 0.895, 0.18);
    group.add(camLens);
  }

  const makeArm = (xPos: number, isLeft: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xPos, 1.135, 0);

    const sleeveOuterMat =
      archetypeId === 'doctor_didi'
        ? doctorCoatMat
        : archetypeId === 'food_critic'
        ? vloggerJacketMat
        : shirtMat;

    // Tapered tailored sleeve cap blending cleanly into shoulder yoke
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.051, 10, 10), sleeveOuterMat);
    cap.scale.set(0.95, 1.05, 0.9);
    armPivot.add(cap);

    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(isReferenceMan ? 0.049 : 0.046, isReferenceMan ? 0.205 : 0.19, 6, 10),
      sleeveOuterMat
    );
    sleeve.position.y = isReferenceMan ? -0.142 : -0.135;
    armPivot.add(sleeve);

    // Rolled / tailored sleeve cuff (thick layered rolled 3/4 cuff for reference Nepali dress)
    if (isReferenceMan) {
      const rollOuter = new THREE.Mesh(
        new THREE.TorusGeometry(0.046, 0.0125, 8, 16),
        shirtMat
      );
      rollOuter.rotation.x = Math.PI / 2;
      rollOuter.position.y = -0.252;
      armPivot.add(rollOuter);

      const rollInner = new THREE.Mesh(
        new THREE.TorusGeometry(0.043, 0.0085, 6, 14),
        shirtMat
      );
      rollInner.rotation.x = Math.PI / 2;
      rollInner.position.y = -0.236;
      armPivot.add(rollInner);
    } else {
      const sleeveCuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.044, 0.009, 8, 14),
        sleeveOuterMat
      );
      sleeveCuff.rotation.x = Math.PI / 2;
      sleeveCuff.position.y = -0.235;
      armPivot.add(sleeveCuff);
    }

    // Full sleeves only for coat/jacket/sari wearers; rolled 3/4 sleeves show bare forearms
    const hasFullSleeve =
      archetypeId === 'mountain_trekker' ||
      archetypeId === 'doctor_didi' ||
      archetypeId === 'festive_aama' ||
      archetypeId === 'food_critic';
    const forearmMat = hasFullSleeve ? sleeveOuterMat : skinMat;
    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(hasFullSleeve ? 0.041 : 0.035, 0.16, 6, 10),
      forearmMat
    );
    forearm.position.y = -0.335;
    armPivot.add(forearm);

    if (archetypeId === 'doctor_didi') {
      const innerCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12),
        shirtMat
      );
      innerCuff.position.y = -0.412;
      armPivot.add(innerCuff);
    }

    if (isLeft && !isReferenceMan) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.007, 6, 14), chromeMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.y = -0.415;
      armPivot.add(strap);
      const watchDial = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.01, 10), brassMat);
      watchDial.rotation.z = Math.PI / 2;
      watchDial.position.set(-0.038, -0.415, 0.008);
      armPivot.add(watchDial);
    }

    addDetailedHand(armPivot, new THREE.Vector3(0, -0.448, 0.006), {
      isLeft,
      skinMat,
      gripCurl: 0.24,
    });

    return armPivot;
  };

  const leftArm = makeArm(-0.212, true);
  const rightArm = makeArm(0.212, false);
  group.add(leftArm, rightArm);

  // Smooth anatomical neck blending collarbone & trapezius contour cleanly into shoulders
  const neckProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.082, 0),
    new THREE.Vector2(0.06, 0.028),
    new THREE.Vector2(0.052, 0.095),
    new THREE.Vector2(0.05, 0.115),
    new THREE.Vector2(0, 0.115),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckProfile, 16), skinMat);
  neck.position.y = 1.202;
  group.add(neck);

  // Sculpted Realistic Head with high-detail anatomical Face Texture + jawline/chin/nose/ears
  const head = new THREE.Group();
  head.position.y = 1.4;

  const faceCfg = getCustomerFaceConfig(archetypeId);
  const faceTex =
    customFaceTex ??
    makeFaceTexture(
      faceCfg.skinHex,
      {
        browHex: faceCfg.browHex,
        mustache: faceCfg.mustache,
        tika: faceCfg.tika,
        tikaStyle: faceCfg.tikaStyle,
        stubble: faceCfg.stubble,
        wrinkles: faceCfg.wrinkles,
        mood: isReferenceMan ? 'calm' : 'happy',
      },
      maxAniso
    );
  const skullMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.5,
    bumpMap: skinBumpTex,
    bumpScale: 0.0022,
  });
  const skull = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 32, 24),
    skullMat
  );
  skull.rotation.y = -Math.PI / 2;
  skull.scale.set(0.98, 1.07, 0.93);
  head.add(skull);

  // Subtle anatomical chin, supraorbital brow ridge & zygomatic cheekbones
  const jawContour = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), skinMat);
  jawContour.scale.set(0.95, 0.72, 0.94);
  jawContour.position.set(0, -0.094, 0.048);
  head.add(jawContour);

  const browRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.086, 6, 10), skinMat);
  browRidge.rotation.z = Math.PI / 2;
  browRidge.scale.set(0.8, 1, 0.65);
  browRidge.position.set(0, 0.036, 0.118);
  head.add(browRidge);

  [-1, 1].forEach((side) => {
    const cheekBone = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), skinMat);
    cheekBone.scale.set(1.05, 0.78, 0.68);
    cheekBone.position.set(side * 0.056, -0.022, 0.102);
    cheekBone.rotation.y = side * 0.36;
    head.add(cheekBone);
  });

  // Anatomical nose bridge + nasal tip + flared nostril wings (alae) + detailed ears
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.034, 6, 10), skinMat);
  noseBridge.position.set(0, -0.001, 0.132);
  noseBridge.rotation.x = -0.25;
  head.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 12, 10), skinMat);
  noseTip.scale.set(1.04, 0.84, 0.92);
  noseTip.position.set(0, -0.021, 0.142);
  head.add(noseTip);

  const earConchaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHexMap[archetypeId]).multiplyScalar(0.72),
    roughness: 0.72,
  });

  [-1, 1].forEach((side) => {
    const nostrilWing = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 8), skinMat);
    nostrilWing.scale.set(0.95, 0.85, 1.05);
    nostrilWing.position.set(side * 0.0125, -0.024, 0.136);
    head.add(nostrilWing);

    const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), skinMat);
    earOuter.scale.set(0.36, 1.06, 0.68);
    earOuter.position.set(side * 0.132, -0.004, -0.006);
    earOuter.rotation.y = side * -0.18;
    head.add(earOuter);

    const earInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.0135, 0.0042, 6, 12),
      skinMat
    );
    earInner.scale.set(0.68, 1.1, 0.5);
    earInner.rotation.y = Math.PI / 2;
    earInner.position.set(side * 0.137, -0.003, -0.006);
    head.add(earInner);

    const earBowl = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), earConchaMat);
    earBowl.scale.set(0.3, 0.9, 0.65);
    earBowl.position.set(side * 0.136, -0.005, -0.005);
    head.add(earBowl);

    const earLobe = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 8), skinMat);
    earLobe.scale.set(0.55, 1.0, 0.8);
    earLobe.position.set(side * 0.132, -0.026, -0.004);
    head.add(earLobe);
  });

  if (archetypeId === 'doctor_didi') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.8,
      roughness: 0.22,
    });
    const specLensMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.26,
      roughness: 0.06,
      depthWrite: false,
    });
    [-0.044, 0.044].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0036, 8, 18), frameMat);
      rim.position.set(gx, 0.015, 0.144);
      head.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), specLensMat);
      lens.position.set(gx, 0.015, 0.143);
      head.add(lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.004, 0.005), frameMat);
    bridge.position.set(0, 0.018, 0.145);
    head.add(bridge);
  }

  const hairMat = new THREE.MeshStandardMaterial({
    color:
      archetypeId === 'bhaktapur_baje' || archetypeId === 'festive_aama'
        ? 0x71717a
        : archetypeId === 'mountain_trekker'
        ? 0x78350f
        : 0x18181b,
    roughness: 0.84,
  });

  if (
    archetypeId === 'college_didi' ||
    archetypeId === 'mountain_trekker' ||
    archetypeId === 'doctor_didi' ||
    archetypeId === 'festive_aama'
  ) {
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.45),
      hairMat
    );
    hairTop.position.set(0, 0.036, -0.008);
    hairTop.rotation.x = -0.18;
    head.add(hairTop);

    // Softly parted front hairline wisps framing forehead
    [-1, 1].forEach((side) => {
      const swoop = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.075, 6, 10), hairMat);
      swoop.scale.set(1.15, 0.72, 0.65);
      swoop.position.set(side * 0.056, 0.092, 0.098);
      swoop.rotation.set(0.45, side * -0.25, side * -0.62);
      head.add(swoop);
    });

    if (archetypeId === 'doctor_didi' || archetypeId === 'festive_aama') {
      const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), hairMat);
      hairBun.position.set(0, 0.01, -0.15);
      head.add(hairBun);
      const bunTwist = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.015, 8, 16), hairMat);
      bunTwist.position.set(0, 0.01, -0.155);
      head.add(bunTwist);
      if (archetypeId === 'festive_aama') {
        const hairpin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 8), brassMat);
        hairpin.rotation.z = Math.PI / 2;
        hairpin.position.set(0, 0.025, -0.15);
        head.add(hairpin);
      }
    } else {
      const hairBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.18, 8, 12), hairMat);
      hairBack.position.set(0, -0.075, -0.068);
      head.add(hairBack);
    }

    if (archetypeId === 'mountain_trekker') {
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.155, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
        new THREE.MeshStandardMaterial({
          map: makeFabricTexture('#b91c1c', maxAniso),
          roughness: 0.88,
        })
      );
      beanie.position.set(0, 0.045, -0.008);
      beanie.rotation.x = -0.16;
      head.add(beanie);
    }
  } else {
    const wearsTopi = isReferenceMan;
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(wearsTopi ? 0.13 : 0.145, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
      hairMat
    );
    hair.position.set(0, wearsTopi ? 0.024 : 0.042, wearsTopi ? -0.022 : -0.01);
    hair.rotation.x = wearsTopi ? -0.34 : -0.22;
    head.add(hair);

    // Textured crown hair ridge / swept quiff for non-hatted male customers
    if (!wearsTopi && archetypeId !== 'food_critic') {
      const quiff = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.088, 6, 10), hairMat);
      quiff.rotation.z = Math.PI / 2;
      quiff.scale.set(0.7, 1, 0.9);
      quiff.position.set(0.008, 0.114, 0.064);
      quiff.rotation.y = 0.16;
      head.add(quiff);
    }

    if (wearsTopi) {
      // Nape hair & subtle temple tufts peeking cleanly below the slate Nepali Topi
      const napeHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.052, 8, 12), hairMat);
      napeHair.scale.set(1.1, 1, 0.62);
      napeHair.position.set(0, -0.04, -0.095);
      napeHair.rotation.x = 0.24;
      head.add(napeHair);

      const topiKind = archetypeId === 'local_sahuji' ? 'bhadgaaule' : 'slate';
      const topiGroup = createNepaliTopiMesh(topiKind, maxAniso);
      topiGroup.position.set(0, 0.114, -0.006);
      topiGroup.rotation.set(-0.08, 0, archetypeId === 'sarangi_artist' ? -0.035 : 0);
      head.add(topiGroup);
    }

    if (archetypeId === 'food_critic') {
      const capMat = new THREE.MeshStandardMaterial({
        map: makeFabricTexture('#b91c1c', maxAniso),
        roughness: 0.78,
      });
      const capDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.152, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
        capMat
      );
      capDome.position.set(0, 0.048, -0.006);
      head.add(capDome);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.155, 0.155, 0.014, 16, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
        capMat
      );
      visor.position.set(0, 0.052, 0.078);
      visor.rotation.x = 0.18;
      head.add(visor);
    }
  }

  // Tapered curved temple hair & natural sideburns framing jawline (tucked cleanly beneath topi)
  [-1, 1].forEach((side) => {
    const temple = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.048, 6, 8), hairMat);
    temple.scale.set(0.58, 1, 1.3);
    temple.position.set(side * 0.123, 0.018, 0.02);
    temple.rotation.x = 0.18;
    head.add(temple);
  });

  group.add(head);

  const anchor = new THREE.Object3D();
  anchor.position.set(0, 1.71, 0);
  group.add(anchor);

  return { group, leftLeg, rightLeg, leftArm, rightArm, head, anchor, skullMat };
}

export function createRectangularJhingatiRoof(
  wallWidth: number,
  wallDepth: number,
  rise: number,
  roofMat: THREE.Material,
  trimMat: THREE.Material,
  maxAniso = 4
): THREE.Group {
  const g = new THREE.Group();
  const halfW = (wallWidth + 0.76) * 0.5;
  const halfD = (wallDepth + 0.76) * 0.5;
  const ridgeAlongX = wallWidth >= wallDepth;
  const ridgeHalf = ridgeAlongX
    ? Math.max(0.22, halfW - halfD * 0.58)
    : Math.max(0.22, halfD - halfW * 0.58);

  const rx0 = ridgeAlongX ? -ridgeHalf : 0;
  const rz0 = ridgeAlongX ? 0 : -ridgeHalf;
  const rx1 = ridgeAlongX ? ridgeHalf : 0;
  const rz1 = ridgeAlongX ? 0 : ridgeHalf;

  // Build exact hipped Jhingati rectangular prism roof (0.38m eaves overhang on all 4 walls!)
  const pFL = [-halfW, 0, halfD];
  const pFR = [halfW, 0, halfD];
  const pBR = [halfW, 0, -halfD];
  const pBL = [-halfW, 0, -halfD];
  const pR0 = [rx0, rise, rz0];
  const pR1 = [rx1, rise, rz1];

  const pos: number[] = [];
  const uvs: number[] = [];
  const pushTri = (
    a: number[],
    b: number[],
    c: number[],
    uScale = 0.75,
    vScale = 0.75
  ) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const useX = Math.abs(a[2] - b[2]) < 0.01 && Math.abs(b[2] - c[2]) < 0.01 ? false : true;
    [a, b, c].forEach((p) => {
      uvs.push(
        (ridgeAlongX && useX ? p[0] : p[2]) * uScale,
        p[1] * vScale + (Math.abs(p[0]) + Math.abs(p[2])) * 0.18
      );
    });
  };

  if (ridgeAlongX) {
    // South slope (+Z)
    pushTri(pFL, pFR, pR1);
    pushTri(pFL, pR1, pR0);
    // North slope (-Z)
    pushTri(pBR, pBL, pR0);
    pushTri(pBR, pR0, pR1);
    // East hip (+X)
    pushTri(pFR, pBR, pR1);
    // West hip (-X)
    pushTri(pBL, pFL, pR0);
  } else {
    // East slope (+X)
    pushTri(pFR, pBR, pR0);
    pushTri(pFR, pR0, pR1);
    // West slope (-X)
    pushTri(pBL, pFL, pR1);
    pushTri(pBL, pR1, pR0);
    // South hip (+Z)
    pushTri(pFL, pFR, pR1);
    // North hip (-Z)
    pushTri(pBR, pBL, pR0);
  }

  const hipGeo = new THREE.BufferGeometry();
  hipGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hipGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hipGeo.computeVertexNormals();

  const tileMat =
    roofMat instanceof THREE.MeshStandardMaterial && roofMat.map
      ? roofMat
      : new THREE.MeshStandardMaterial({
          map: makeJhingatiRoofTexture(maxAniso),
          color: 0xb8764c,
          roughness: 0.78,
        });
  const roofMesh = new THREE.Mesh(hipGeo, tileMat);
  g.add(roofMesh);

  // Underside fascia eave skirt covering wall top cleanly
  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(wallWidth + 0.74, 0.09, wallDepth + 0.74),
    trimMat
  );
  fascia.position.y = -0.025;
  g.add(fascia);

  // Terracotta ridge beam cap + Nepalese gajur finial
  const ridgeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.1, ridgeHalf * 2.04, 10),
    trimMat
  );
  if (ridgeAlongX) {
    ridgeCap.rotation.z = Math.PI / 2;
  } else {
    ridgeCap.rotation.x = Math.PI / 2;
  }
  ridgeCap.position.y = rise + 0.025;
  g.add(ridgeCap);

  const finial = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.24, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.72, roughness: 0.3 })
  );
  finial.position.y = rise + 0.16;
  g.add(finial);

  return g;
}

export function createPistolMesh(): THREE.Group {
  const g = new THREE.Group();
  const slideMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.28,
    metalness: 0.85,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.56,
    metalness: 0.28,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.82,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.18,
    metalness: 0.92,
  });

  // Upper slide + muzzle barrel extending +Z
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.034, 0.21), slideMat);
  slide.position.set(0, 0.036, 0.072);
  g.add(slide);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.032, 10), chromeMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.036, 0.184);
  g.add(barrel);

  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.012), chromeMat);
  frontSight.position.set(0, 0.056, 0.165);
  g.add(frontSight);

  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.012), frameMat);
  rearSight.position.set(0, 0.056, -0.02);
  g.add(rearSight);

  // Lower polymer frame + grip tilted naturally
  const underRail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.02, 0.18), frameMat);
  underRail.position.set(0, 0.012, 0.068);
  g.add(underRail);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.105, 0.044), gripMat);
  grip.position.set(0, -0.04, -0.006);
  grip.rotation.x = -0.22;
  g.add(grip);

  const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.012, 0.048), chromeMat);
  magPlate.position.set(0, -0.092, -0.018);
  magPlate.rotation.x = -0.22;
  g.add(magPlate);

  const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.048), frameMat);
  triggerGuard.position.set(0, -0.008, 0.042);
  g.add(triggerGuard);

  return g;
}

export function createKhukuriMesh(): THREE.Group {
  const g = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.52,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.88,
  });

  // Carved hardwood handle along -Z/+Z grip
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.145, 10), handleMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0, -0.025);
  g.add(handle);

  const buttCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.022, 10), brassMat);
  buttCap.rotation.x = Math.PI / 2;
  buttCap.position.set(0, 0, -0.098);
  g.add(buttCap);

  const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.018, 0.024, 10), brassMat);
  bolster.rotation.x = Math.PI / 2;
  bolster.position.set(0, 0, 0.052);
  g.add(bolster);

  // Iconic forward-swept curved Nepali Khukuri steel blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.016);
  bladeShape.lineTo(0.11, -0.02);
  bladeShape.quadraticCurveTo(0.24, -0.002, 0.34, 0.055);
  bladeShape.quadraticCurveTo(0.25, 0.068, 0.15, 0.042);
  bladeShape.quadraticCurveTo(0.07, 0.024, 0, 0.022);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  bladeGeo.rotateY(-Math.PI / 2);
  bladeGeo.translate(0.004, 0, 0.058);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  g.add(blade);

  return g;
}

export function createToolsMesh(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.86,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.62,
  });
  const darkTipMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.36,
    metalness: 0.82,
  });

  // Rubberized industrial wrench/crowbar grip
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.021, 0.17, 10), gripMat);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0, 0, -0.015);
  g.add(grip);

  // Forged steel hexagonal shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.38, 8), steelMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 0, 0.24);
  g.add(shaft);

  // Heavy Open-End Mechanic Wrench + Pry Claw Head
  const wrenchHead = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.085, 0.075), darkTipMat);
  wrenchHead.position.set(0, 0.016, 0.44);
  g.add(wrenchHead);

  const upperJaw = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.055), steelMat);
  upperJaw.position.set(0, 0.048, 0.485);
  upperJaw.rotation.x = -0.25;
  g.add(upperJaw);

  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.055), steelMat);
  lowerJaw.position.set(0, -0.008, 0.485);
  lowerJaw.rotation.x = 0.25;
  g.add(lowerJaw);

  return g;
}

export function createWeaponPickupMesh(kind: PickupWeaponId): THREE.Group {
  const g = new THREE.Group();
  const colorHex = kind === 'gun' ? 0x22d3ee : kind === 'khukuri' ? 0xfacc15 : 0xf97316;

  const weaponModel =
    kind === 'gun'
      ? createPistolMesh()
      : kind === 'khukuri'
        ? createKhukuriMesh()
        : createToolsMesh();
  weaponModel.scale.setScalar(kind === 'gun' ? 1.85 : 1.38);
  weaponModel.rotation.set(-0.22, Math.PI * 0.2, 0.28);
  weaponModel.position.set(0, 0.44, 0);
  weaponModel.traverse((ch) => {
    if (ch instanceof THREE.Mesh) ch.userData.noShadow = true;
  });
  g.add(weaponModel);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.48, 24),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.userData.noShadow = true;
  g.add(ring);

  const auraDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.35, 20),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28,
    })
  );
  auraDisc.rotation.x = -Math.PI / 2;
  auraDisc.position.y = 0.032;
  auraDisc.userData.noShadow = true;
  g.add(auraDisc);

  g.userData.ringMesh = ring;
  g.userData.weaponModel = weaponModel;
  return g;
}

export function createBankStaffRig(
  role: 'teller' | 'manager',
  skinHex: string,
  hairHex: string,
  maxAniso = 4
): BankStaffRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinHex,
    roughness: 0.52,
    bumpMap: makeSkinBumpTexture(),
    bumpScale: 0.002,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture('#f8fafc', 'formal', maxAniso),
    roughness: 0.65,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture(role === 'manager' ? '#1e293b' : '#1e3a8a', 'formal', maxAniso),
    roughness: 0.72,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.82,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: role === 'manager' ? 0xb45309 : 0xb91c1c,
    roughness: 0.45,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.3, metalness: 0.16 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.86 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.86 });

  const legProfile = [
    new THREE.Vector2(0, 0.115),
    new THREE.Vector2(0.055, 0.12),
    new THREE.Vector2(0.064, 0.26),
    new THREE.Vector2(0.072, 0.44),
    new THREE.Vector2(0.08, 0.62),
    new THREE.Vector2(0, 0.62),
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 12);
  [-0.102, 0.102].forEach((xPos) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.66, 0);
    const legMesh = new THREE.Mesh(legGeo, pantsMat);
    legMesh.position.y = -0.62;
    legPivot.add(legMesh);
    addDetailedLegAndShoe(legPivot, xPos, {
      style: 'oxford',
      cuffY: -0.505,
      croppedAnkle: false,
      trouserMat: pantsMat,
      skinMat,
      upperMat: shoeMat,
      accentMat: leatherMat,
      soleMat: leatherMat,
      treadMat: shoeMat,
      laceMat: leatherMat,
      sockMat: pantsMat,
    });
    bodyGroup.add(legPivot);
  });

  const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.162, 0.13, 12), pantsMat);
  hip.scale.set(1.05, 1, 0.68);
  hip.position.y = 0.67;
  bodyGroup.add(hip);

  const torsoProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.16, 0.02),
    new THREE.Vector2(0.156, 0.19),
    new THREE.Vector2(0.188, 0.44),
    new THREE.Vector2(0.165, 0.53),
    new THREE.Vector2(0.07, 0.56),
    new THREE.Vector2(0, 0.56),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 16), shirtMat);
  torso.scale.set(1.06, 1, 0.68);
  torso.position.y = 0.705;
  bodyGroup.add(torso);

  // Tailored Bank Waistcoat / Blazer Vest + Necktie + Gold Bank Staff ID Badge
  const waistcoat = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.38, 0.245), vestMat);
  waistcoat.position.set(0, 0.96, 0.002);
  bodyGroup.add(waistcoat);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.25, 0.018), tieMat);
  tie.position.set(0, 1.07, 0.128);
  bodyGroup.add(tie);

  const idBadge = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.038, 0.012), goldMat);
  idBadge.position.set(0.088, 1.09, 0.128);
  bodyGroup.add(idBadge);

  const makeStaffArm = (xPos: number, isLeft: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xPos, 1.135, 0);
    const sleeveMat = role === 'manager' ? vestMat : shirtMat;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), sleeveMat);
    armPivot.add(cap);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.18, 6, 8), sleeveMat);
    sleeve.position.y = -0.135;
    armPivot.add(sleeve);
    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.036, 0.16, 6, 8),
      role === 'manager' ? sleeveMat : skinMat
    );
    forearm.position.y = -0.335;
    armPivot.add(forearm);
    addDetailedHand(armPivot, new THREE.Vector3(0, -0.445, 0.006), {
      isLeft,
      skinMat,
      gripCurl: 0.28,
      handScale: 1.0,
    });
    return armPivot;
  };
  const leftArm = makeStaffArm(-0.206, true);
  const rightArm = makeStaffArm(0.206, false);
  bodyGroup.add(leftArm, rightArm);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.098, 0.04, 12), shirtMat);
  collar.position.y = 1.232;
  bodyGroup.add(collar);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.11, 12), skinMat);
  neck.position.y = 1.265;
  bodyGroup.add(neck);

  const head = new THREE.Group();
  head.position.y = 1.402;
  const skullMat = new THREE.MeshStandardMaterial({
    map: makeFaceTexture(
      skinHex,
      { browHex: hairHex, tika: true, tikaStyle: 'dot', mood: 'happy' },
      maxAniso
    ),
    roughness: 0.5,
  });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.138, 20, 16), skullMat);
  skull.rotation.y = -Math.PI / 2;
  skull.scale.set(0.98, 1.06, 0.93);
  head.add(skull);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.143, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  hairCap.rotation.x = -0.26;
  hairCap.position.set(0, 0.015, -0.012);
  head.add(hairCap);
  bodyGroup.add(head);

  return { group, bodyGroup, leftArm, rightArm, head };
}

export function createPoliceOfficerMesh(
  maxAniso = 4,
  heldWeapon: PickupWeaponId = 'tools'
): CustomerRig {
  const group = new THREE.Group();
  group.add(createContactShadow(0.29, 0.25, 0.58));

  const skinBumpTex = makeSkinBumpTexture();
  const skinHex = '#d59a70';
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinHex,
    roughness: 0.54,
    bumpMap: skinBumpTex,
    bumpScale: 0.0022,
  });
  const tunicMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture('#1e3a8a', 'formal', maxAniso),
    roughness: 0.72,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture('#0f172a', 'formal', maxAniso),
    roughness: 0.82,
  });
  const tacticalVestMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.68,
    metalness: 0.14,
  });
  const neonReflectMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    emissive: 0x84cc16,
    emissiveIntensity: 0.25,
    roughness: 0.34,
  });
  const silverReflectMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.78,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.36 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.28, metalness: 0.18 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.9,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });
  const sunglassMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.08,
    metalness: 0.75,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.62 });

  const legProfile = [
    new THREE.Vector2(0, 0.115),
    new THREE.Vector2(0.056, 0.12),
    new THREE.Vector2(0.064, 0.24),
    new THREE.Vector2(0.072, 0.42),
    new THREE.Vector2(0.082, 0.62),
    new THREE.Vector2(0, 0.62),
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 14);
  const makeLeg = (xPos: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.66, 0);

    const legMesh = new THREE.Mesh(legGeo, pantsMat);
    legMesh.position.y = -0.62;
    legPivot.add(legMesh);

    // Side navy trouser stripe & knee guard pad
    const trouserStripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.5, 0.028), crimsonMat);
    trouserStripe.position.set(xPos < 0 ? -0.068 : 0.068, -0.32, 0);
    legPivot.add(trouserStripe);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.095, 0.032), tacticalVestMat);
    kneePad.position.set(0, -0.32, 0.065);
    legPivot.add(kneePad);

    addDetailedLegAndShoe(legPivot, xPos, {
      style: 'boot',
      cuffY: -0.502,
      croppedAnkle: false,
      trouserMat: pantsMat,
      skinMat,
      upperMat: shoeMat,
      accentMat: leatherMat,
      soleMat: leatherMat,
      treadMat: new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.92 }),
      laceMat: new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.72 }),
      sockMat: tacticalVestMat,
    });

    return legPivot;
  };

  const leftLeg = makeLeg(-0.108);
  const rightLeg = makeLeg(0.108);
  group.add(leftLeg, rightLeg);

  const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.17, 0.13, 14), pantsMat);
  hip.scale.set(1.06, 1, 0.68);
  hip.position.y = 0.67;
  group.add(hip);

  // Wide Sam Browne Police Duty Belt + Brass Buckle + Holster + Handcuff & Radio Pouches
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.022, 8, 22), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.07, 0.72, 1.35);
  belt.position.y = 0.72;
  group.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.038, 0.018), brassMat);
  buckle.position.set(0, 0.72, 0.136);
  group.add(buckle);

  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.125, 0.09), leatherMat);
  holster.position.set(-0.2, 0.68, 0.02);
  group.add(holster);

  const cuffCase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.088, 0.072), leatherMat);
  cuffCase.position.set(0.198, 0.69, 0.04);
  group.add(cuffCase);

  const magPouch = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.084, 0.045), leatherMat);
  magPouch.position.set(0.125, 0.705, 0.126);
  group.add(magPouch);

  // Tailored Officer Tunic Torso + Tactical Chest Vest + Reflective Patrol Striping
  const torsoProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.168, 0.02),
    new THREE.Vector2(0.162, 0.18),
    new THREE.Vector2(0.198, 0.44),
    new THREE.Vector2(0.175, 0.53),
    new THREE.Vector2(0.072, 0.56),
    new THREE.Vector2(0, 0.56),
  ];
  const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 18), tunicMat);
  torsoMesh.scale.set(1.08, 1, 0.68);
  torsoMesh.position.y = 0.705;
  group.add(torsoMesh);

  // Tailored Police Tactical Chest Vest & High-Vis Reflective Trim
  const vestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.255), tacticalVestMat);
  vestPanel.position.set(0, 0.99, 0.005);
  group.add(vestPanel);

  [0.86, 1.07].forEach((sy) => {
    const frontReflect = new THREE.Mesh(new THREE.BoxGeometry(0.326, 0.026, 0.262), silverReflectMat);
    frontReflect.position.set(0, sy, 0.005);
    group.add(frontReflect);
  });
  [-0.095, 0.095].forEach((rx) => {
    const vertTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.28, 0.264), neonReflectMat);
    vertTrim.position.set(rx, 0.99, 0.005);
    group.add(vertTrim);
  });

  // Back "POLICE" high-contrast placard
  const backPlacard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.075),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture('NEPAL POLICE', '#0f172a', '#d9f99d', maxAniso),
    })
  );
  backPlacard.rotation.y = Math.PI;
  backPlacard.position.set(0, 1.08, -0.128);
  group.add(backPlacard);

  // Diagonal Sam Browne cross-chest strap + Crimson whistle lanyard cord
  const crossStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.15, 1.21, -0.02),
    new THREE.Vector3(-0.02, 1.0, 0.145),
    new THREE.Vector3(0.14, 0.74, 0.08),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(crossStrapCurve, 14, 0.014, 6, false), leatherMat));

  const lanyardCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.13, 1.22, 0.02),
    new THREE.Vector3(-0.1, 1.12, 0.138),
    new THREE.Vector3(-0.06, 1.02, 0.14),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(lanyardCurve, 10, 0.007, 6, false), crimsonMat));

  // Brass Nepal Police Shield Crest, Chest Nameplate & Shoulder Walkie-Talkie Radio
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 6), brassMat);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(-0.075, 1.11, 0.14);
  group.add(badge);

  const nameTag = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.012), chromeMat);
  nameTag.position.set(0.08, 1.09, 0.14);
  group.add(nameTag);

  const radioBody = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.078, 0.032), tacticalVestMat);
  radioBody.position.set(-0.125, 1.13, 0.132);
  group.add(radioBody);
  const radioAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.12, 6), leatherMat);
  radioAnt.position.set(-0.14, 1.22, 0.132);
  group.add(radioAnt);

  [-0.148, 0.148].forEach((ex) => {
    const epaulette = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.058), tunicMat);
    epaulette.position.set(ex, 1.218, 0);
    epaulette.rotation.z = ex < 0 ? 0.18 : -0.18;
    group.add(epaulette);
    [-0.016, 0.016].forEach((pOff) => {
      const pip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.01, 6), brassMat);
      pip.position.set(ex * 1.05 + pOff * 0.5, 1.23, 0);
      group.add(pip);
    });
  });

  // Arms + Police Patch + Wooden/Brass-Tipped Lathi Baton in Right Hand!
  const makeArm = (xPos: number, isRight: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xPos, 1.135, 0);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), tunicMat);
    armPivot.add(cap);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.19, 6, 10), tunicMat);
    sleeve.position.y = -0.135;
    armPivot.add(sleeve);

    // Shoulder Nepal Police Crimson Arm Patch
    const armPatch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, 0.048), crimsonMat);
    armPatch.position.set(isRight ? 0.048 : -0.048, -0.075, 0);
    armPivot.add(armPatch);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.16, 6, 10), tunicMat);
    forearm.position.y = -0.335;
    armPivot.add(forearm);

    const cuffWatch = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.022, 10), leatherMat);
    cuffWatch.position.y = -0.415;
    armPivot.add(cuffWatch);

    addDetailedHand(armPivot, new THREE.Vector3(0, -0.45, 0.008), {
      isLeft: !isRight,
      skinMat,
      gripCurl: isRight ? 0.92 : 0.25,
      handScale: 1.04,
    });

    if (isRight) {
      // Modular Police Hand Weapons so each officer visually carries Tools, Khukuri, or Gun!
      const weaponMount = new THREE.Group();
      weaponMount.position.set(0, -0.452, 0.01);
      armPivot.add(weaponMount);

      const toolsGroup = createToolsMesh();
      toolsGroup.scale.setScalar(1.12);
      toolsGroup.rotation.x = Math.PI * 0.44;
      toolsGroup.visible = heldWeapon === 'tools';
      weaponMount.add(toolsGroup);

      const khukuriGroup = createKhukuriMesh();
      khukuriGroup.scale.setScalar(1.16);
      khukuriGroup.rotation.x = Math.PI * 0.42;
      khukuriGroup.visible = heldWeapon === 'khukuri';
      weaponMount.add(khukuriGroup);

      const gunGroup = createPistolMesh();
      gunGroup.scale.setScalar(1.24);
      gunGroup.rotation.x = Math.PI * 0.48;
      gunGroup.visible = heldWeapon === 'gun';
      weaponMount.add(gunGroup);

      group.userData.heldWeapon = heldWeapon;
      group.userData.weaponMeshes = {
        tools: toolsGroup,
        khukuri: khukuriGroup,
        gun: gunGroup,
      };
    }

    return armPivot;
  };

  const leftArm = makeArm(-0.218, false);
  const rightArm = makeArm(0.218, true);
  group.add(leftArm, rightArm);

  // Shirt Collar & Necktie + Anatomical Neck & Head
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.042, 14), tunicMat);
  collar.position.y = 1.235;
  group.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.072, 0.115, 14), skinMat);
  neck.position.y = 1.265;
  group.add(neck);

  const head = new THREE.Group();
  head.position.y = 1.405;
  const faceTex = makeFaceTexture(
    skinHex,
    { browHex: '#18181b', mustache: true, tika: false, mood: 'angry' },
    maxAniso
  );
  const skullMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.5,
    bumpMap: skinBumpTex,
    bumpScale: 0.0022,
  });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.142, 24, 18), skullMat);
  skull.rotation.y = -Math.PI / 2;
  skull.scale.set(0.98, 1.07, 0.93);
  head.add(skull);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), skinMat);
  noseTip.position.set(0, -0.018, 0.14);
  head.add(noseTip);

  [-0.138, 0.138].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(ex, -0.01, 0);
    head.add(ear);
  });

  // Patrol Officer Aviator Sunglasses
  [-0.043, 0.043].forEach((gx) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.038, 0.009), chromeMat);
    frame.position.set(gx, 0.018, 0.132);
    frame.rotation.y = gx > 0 ? -0.14 : 0.14;
    head.add(frame);

    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.032, 0.011), sunglassMat);
    lens.position.set(gx, 0.018, 0.134);
    lens.rotation.y = gx > 0 ? -0.14 : 0.14;
    head.add(lens);

    const templeArm = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.115), chromeMat);
    templeArm.position.set(gx > 0 ? 0.072 : -0.072, 0.02, 0.082);
    templeArm.rotation.y = gx > 0 ? 0.4 : -0.4;
    head.add(templeArm);
  });
  const aviBridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.004, 0.006), chromeMat);
  aviBridge.position.set(0, 0.022, 0.14);
  head.add(aviBridge);

  // Peaked Nepal Police Officer Cap (Navy Crown + Crimson Band + Gold Piping + Patent Visor + Khukuri Crest)
  const capCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.144, 0.096, 22),
    tunicMat
  );
  capCrown.position.set(0, 0.122, -0.004);
  capCrown.rotation.x = -0.08;
  head.add(capCrown);

  const capBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.146, 0.146, 0.038, 22),
    crimsonMat
  );
  capBand.position.set(0, 0.086, -0.002);
  head.add(capBand);

  const capGoldCord = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.0055, 6, 22),
    brassMat
  );
  capGoldCord.rotation.x = Math.PI / 2;
  capGoldCord.position.set(0, 0.07, 0.002);
  head.add(capGoldCord);

  const capVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.168, 0.015, 18, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
    leatherMat
  );
  capVisor.position.set(0, 0.068, 0.066);
  capVisor.rotation.x = 0.25;
  head.add(capVisor);

  const capCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 8), brassMat);
  capCrest.rotation.x = Math.PI / 2;
  capCrest.position.set(0, 0.12, 0.156);
  head.add(capCrest);

  group.add(head);

  const anchor = new THREE.Object3D();
  anchor.position.set(0, 1.76, 0);
  group.add(anchor);

  return { group, leftLeg, rightLeg, leftArm, rightArm, head, anchor, skullMat };
}

function createNepaliTopiMesh(
  kind: 'dhaka' | 'bhadgaaule' | 'slate',
  maxAniso = 4
): THREE.Group {
  const topi = new THREE.Group();
  const isDhaka = kind === 'dhaka';
  const isSlate = kind === 'slate';

  const outerMat = new THREE.MeshStandardMaterial({
    map: isDhaka
      ? makeDhakaTexture(maxAniso, 2, 1)
      : makeGarmentTexture(isSlate ? '#4f6472' : '#1f2328', 'wool', maxAniso),
    roughness: 0.84,
    side: THREE.DoubleSide,
  });

  const innerCrownMat = new THREE.MeshStandardMaterial({
    color: isDhaka ? 0x3b0710 : isSlate ? 0x2f3e48 : 0x11100f,
    roughness: 0.9,
  });

  // Tailored Nepali Topi wall: taller upright tapered fit for slate topi or classic creased crest
  const height = isSlate ? 0.124 : 0.098;
  const wallGeo = new THREE.CylinderGeometry(1, 1, height, 44, 8, true);
  const pos = wallGeo.attributes.position;

  const shapePoint = (ux: number, uz: number, t: number) => {
    const sideFactor = ux * ux;
    const frontBack = uz;
    const hemFlare = t < 0.14 ? (1 - t / 0.14) * 0.003 : 0;
    const topPinch = t > 0.86 ? ((t - 0.86) / 0.14) * 0.005 : 0;
    const rx =
      (isSlate ? 0.132 : 0.13) * (1 - (isSlate ? 0.2 : 0.15) * t - 0.05 * t * sideFactor) +
      hemFlare -
      topPinch;
    const rz = (isSlate ? 0.141 : 0.143) * (1 - (isSlate ? 0.11 : 0.04) * t) + hemFlare - topPinch;
    const yOffset =
      t * ((isSlate ? 0.007 : 0.017) * frontBack + 0.004 * (frontBack * frontBack - sideFactor));
    return {
      x: ux * rx,
      z: uz * rz,
      yOffset,
    };
  };

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const y = pos.getY(i);
    const uz = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (y + height / 2) / height));
    const shaped = shapePoint(ux, uz, t);
    pos.setXYZ(i, shaped.x, y + shaped.yOffset, shaped.z);
  }
  wallGeo.computeVertexNormals();
  const wallMesh = new THREE.Mesh(wallGeo, outerMat);
  topi.add(wallMesh);

  // Softly rounded / creased fabric crown inside the top rim
  const crownGeo = new THREE.CircleGeometry(1, 44);
  crownGeo.rotateX(-Math.PI / 2);
  const cPos = crownGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const cx = cPos.getX(i);
    const cz = cPos.getZ(i);
    const r = Math.hypot(cx, cz);
    if (r < 0.0001) {
      cPos.setY(i, height / 2 + (isSlate ? 0.006 : -0.014));
    } else {
      const ux = cx / r;
      const uz = cz / r;
      const edge = shapePoint(ux, uz, 0.92);
      const centerDip = isSlate ? (1 - r * r) * 0.008 - 0.002 : -0.012 + (1 - r * r) * 0.004;
      cPos.setXYZ(i, edge.x * r, height / 2 + edge.yOffset + centerDip, edge.z * r);
    }
  }
  crownGeo.computeVertexNormals();
  const crownMesh = new THREE.Mesh(crownGeo, isSlate ? outerMat : innerCrownMat);
  topi.add(crownMesh);

  // Subtle folded lower rim / sweatband seam
  const rimBandGeo = new THREE.CylinderGeometry(1, 1, 0.014, 36, 1, true);
  const rbPos = rimBandGeo.attributes.position;
  for (let i = 0; i < rbPos.count; i++) {
    const ux = rbPos.getX(i);
    const uz = rbPos.getZ(i);
    const y = rbPos.getY(i);
    const edge = shapePoint(ux, uz, 0.05);
    rbPos.setXYZ(i, edge.x * 1.006, -height / 2 + 0.007 + y, edge.z * 1.006);
  }
  rimBandGeo.computeVertexNormals();
  const rimBand = new THREE.Mesh(
    rimBandGeo,
    new THREE.MeshStandardMaterial({
      color: isSlate ? 0x354550 : 0x18181b,
      roughness: 0.9,
      side: THREE.DoubleSide,
    })
  );
  topi.add(rimBand);

  return topi;
}

// ============================================================================
// 4. REALISTIC BEVELED KATHMANDU VEHICLES, HELMETS & STREET DOG
// ============================================================================

function createDetailedHelmetMesh(
  opts: {
    style: 'full_face' | 'open_face';
    shellHex: string;
    accentHex: string;
    visorOpen?: boolean;
    scale?: number;
  },
  maxAniso = 4
): THREE.Group {
  const helmet = new THREE.Group();
  const s = opts.scale ?? 1;
  helmet.scale.setScalar(s);

  // Procedural glossy composite helmet graphic (center carbon-fiber spine + twin racing stripes + rear decal)
  const hCanvas = document.createElement('canvas');
  hCanvas.width = 256;
  hCanvas.height = 256;
  const hctx = hCanvas.getContext('2d')!;
  hctx.fillStyle = opts.shellHex;
  hctx.fillRect(0, 0, 256, 256);

  // Subtle metallic flake speckles
  for (let i = 0; i < 180; i++) {
    hctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    hctx.fillRect((i * 73) % 256, (i * 41) % 256, 2, 2);
  }
  // Center carbon-fiber racing spine & accent pinstripes (oriented along crown seam)
  hctx.fillStyle = '#18181b';
  hctx.fillRect(0, 110, 256, 36);
  for (let x = 0; x < 256; x += 6) {
    hctx.fillStyle = 'rgba(255,255,255,0.08)';
    hctx.fillRect(x, 112 + (x % 12 === 0 ? 0 : 16), 3, 14);
  }
  hctx.fillStyle = opts.accentHex;
  hctx.fillRect(0, 102, 256, 6);
  hctx.fillRect(0, 148, 256, 6);
  hctx.fillStyle = '#e2e8f0';
  hctx.fillRect(0, 99, 256, 2);
  hctx.fillRect(0, 155, 256, 2);

  // Reflective rear safety strip
  hctx.fillStyle = '#facc15';
  hctx.fillRect(108, 198, 40, 10);

  const shellTex = createSafeCanvasTexture(hCanvas);
  shellTex.colorSpace = THREE.SRGBColorSpace;
  shellTex.anisotropy = maxAniso;

  const shellMat = new THREE.MeshStandardMaterial({
    map: shellTex,
    roughness: 0.14,
    metalness: 0.16,
  });
  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.92,
    side: THREE.BackSide,
  });
  const paddingMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.88 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.72 });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.48,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.2,
    metalness: 0.92,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentHex,
    roughness: 0.28,
    metalness: 0.25,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.04,
    metalness: 0.22,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 1. Outer Composite Dome Shell & Inner Padded EPS Liner (opening faces +Z cleanly)
  const outerShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 28, 20, Math.PI * 0.5 + 0.74, Math.PI * 2 - 1.48, 0, Math.PI * 0.65),
    shellMat
  );
  outerShell.scale.set(0.98, 1.04, 1.05);
  outerShell.position.set(0, 0.015, -0.008);
  outerShell.rotation.x = -0.1;
  helmet.add(outerShell);

  const innerLiner = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 22, 16, Math.PI * 0.5 + 0.74, Math.PI * 2 - 1.48, 0, Math.PI * 0.65),
    linerMat
  );
  innerLiner.scale.set(0.98, 1.04, 1.05);
  innerLiner.position.set(0, 0.015, -0.008);
  innerLiner.rotation.x = -0.1;
  helmet.add(innerLiner);

  // Plush contoured cheek pads & lower neck roll cushion
  [-1, 1].forEach((side) => {
    const cheekPad = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.055, 6, 8), paddingMat);
    cheekPad.scale.set(0.65, 1, 1.25);
    cheekPad.position.set(side * 0.126, -0.048, 0.036);
    cheekPad.rotation.set(0.28, 0, side * 0.12);
    helmet.add(cheekPad);
  });

  const neckRoll = new THREE.Mesh(
    new THREE.TorusGeometry(0.132, 0.015, 8, 22, Math.PI * 1.38),
    rubberMat
  );
  neckRoll.rotation.x = Math.PI / 2;
  neckRoll.rotation.z = Math.PI * 0.81;
  neckRoll.position.set(0, -0.068, -0.016);
  helmet.add(neckRoll);

  // 2. Forehead Dual Intake Vents + Accent Sliders
  [-0.044, 0.044].forEach((vx) => {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.054), carbonMat);
    scoop.position.set(vx, 0.15, 0.062);
    scoop.rotation.x = 0.42;
    helmet.add(scoop);

    const grill = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.01, 0.01), rubberMat);
    grill.position.set(vx, 0.145, 0.088);
    grill.rotation.x = 0.42;
    helmet.add(grill);

    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.018), accentMat);
    slider.position.set(vx, 0.16, 0.054);
    slider.rotation.x = 0.42;
    helmet.add(slider);
  });

  // 3. Sculpted Rear Aerodynamic Spoiler Wing + Exhaust Diffusers
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.072), carbonMat);
  spoiler.position.set(0, 0.092, -0.16);
  spoiler.rotation.x = 0.48;
  helmet.add(spoiler);

  [-0.056, 0.056].forEach((sx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.082), accentMat);
    fin.position.set(sx, 0.088, -0.158);
    fin.rotation.x = 0.48;
    helmet.add(fin);

    const exhaust = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 0.014), rubberMat);
    exhaust.position.set(sx * 0.85, -0.012, -0.162);
    helmet.add(exhaust);
  });

  // 4. Side Visor Ratchet Pivot Plates + Titanium Hex Bolts
  [-0.152, 0.152].forEach((px) => {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.01, 14), carbonMat);
    plate.rotation.z = Math.PI / 2;
    plate.position.set(px, 0.02, 0.012);
    helmet.add(plate);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.013, 6), alloyMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(px, 0.02, 0.012);
    helmet.add(bolt);
  });

  // 5. Articulated Curved Polycarbonate Visor + Top Weather Seal + Thumb Lift Tab
  const visorPivot = new THREE.Group();
  visorPivot.position.set(0, 0.02, 0.012);
  visorPivot.rotation.x = opts.visorOpen !== false ? -0.44 : 0.04;
  helmet.add(visorPivot);

  const visorShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.156, 0.092, 24, 1, true, -0.82, 1.64),
    visorMat
  );
  visorShield.position.set(0, -0.005, -0.004);
  visorPivot.add(visorShield);

  const visorTopSeal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.162, 0.162, 0.012, 22, 1, true, -0.8, 1.6),
    rubberMat
  );
  visorTopSeal.position.set(0, 0.041, -0.004);
  visorPivot.add(visorTopSeal);

  const liftTab = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.01, 0.016), rubberMat);
  liftTab.position.set(-0.072, -0.048, 0.136);
  visorPivot.add(liftTab);

  // 6. Full-Face Chin Bar & Mesh Intake OR Open-Face Peak & Quick-Release Chin Strap
  if (opts.style === 'full_face') {
    const chinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.138, -0.036, 0.015),
      new THREE.Vector3(-0.11, -0.068, 0.128),
      new THREE.Vector3(0, -0.074, 0.162),
      new THREE.Vector3(0.11, -0.068, 0.128),
      new THREE.Vector3(0.138, -0.036, 0.015),
    ]);
    const chinBar = new THREE.Mesh(new THREE.TubeGeometry(chinCurve, 20, 0.026, 8, false), shellMat);
    helmet.add(chinBar);

    const chinTrim = new THREE.Mesh(new THREE.TubeGeometry(chinCurve, 20, 0.027, 8, false), rubberMat);
    chinTrim.scale.set(0.99, 0.45, 0.99);
    chinTrim.position.y = -0.016;
    helmet.add(chinTrim);

    const chinVent = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.026, 0.018), carbonMat);
    chinVent.position.set(0, -0.068, 0.168);
    chinVent.rotation.x = 0.25;
    helmet.add(chinVent);

    const chinMesh = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.01), alloyMat);
    chinMesh.position.set(0, -0.068, 0.176);
    chinMesh.rotation.x = 0.25;
    helmet.add(chinMesh);
  } else {
    // Open-Face urban scooter peak brim + chin strap & red buckle
    const peakBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158, 0.164, 0.014, 20, 1, false, -0.68, 1.36),
      carbonMat
    );
    peakBrim.position.set(0, 0.112, 0.044);
    peakBrim.rotation.x = -0.26;
    helmet.add(peakBrim);

    const chinStrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.0085, 6, 16, Math.PI * 0.96),
      rubberMat
    );
    chinStrap.rotation.z = Math.PI * 0.02;
    chinStrap.rotation.y = Math.PI / 2;
    chinStrap.position.set(0, -0.056, 0.012);
    helmet.add(chinStrap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.016), accentMat);
    buckle.position.set(0.032, -0.146, 0.025);
    helmet.add(buckle);
  }

  return helmet;
}

export function createVehicleMesh(
  kind:
    | 'scooter'
    | 'sajha_bus'
    | 'safa_tempo'
    | 'motorbike'
    | 'car'
    | 'police_car'
    | 'plane'
    | 'helicopter'
    | 'boat',
  maxAniso = 4
): THREE.Group {
  const g = new THREE.Group();
  const skinBumpTex = makeSkinBumpTexture();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x161619, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.18, metalness: 0.92 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.04,
    metalness: 0.34,
    envMapIntensity: 1.9,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const visorGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.03,
    metalness: 0.38,
    envMapIntensity: 2.0,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const lensGlassMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.03,
    metalness: 0.22,
    envMapIntensity: 1.85,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.02,
    metalness: 0.98,
    envMapIntensity: 2.0,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 2.2,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.6,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.45,
    metalness: 0.65,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.2,
    metalness: 0.94,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.6,
  });
  const blinkerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.9,
  });

  const wheels: THREE.Object3D[] = [];
  const propellers: THREE.Object3D[] = [];
  g.userData.wheels = wheels;
  g.userData.propellers = propellers;

  const makeWheel = (
    wx: number,
    wy: number,
    wz: number,
    radius: number,
    width: number,
    withBrakeDisc = false
  ) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);
    wheelGroup.userData.wheelRadius = radius;
    const tubeR = width * 0.42;
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius - tubeR * 0.65, tubeR, 16, 30),
      tireMat
    );
    wheelGroup.add(tire);

    // Subtle tire sidewall bead & tread blocks so wheel rotation is crisp
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.92 });
    for (let t = 0; t < 10; t++) {
      const ang = (t * Math.PI * 2) / 10;
      const lug = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.016, width * 0.74),
        treadMat
      );
      lug.position.set(Math.cos(ang) * radius * 0.985, Math.sin(ang) * radius * 0.985, 0);
      lug.rotation.z = ang;
      wheelGroup.add(lug);
    }

    // Machined alloy outer rim lip + recessed inner dark barrel + 5 Y-split spokes
    const outerRim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.67, width * 0.13, 8, 26),
      rimMat
    );
    wheelGroup.add(outerRim);

    const innerLip = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.59, width * 0.06, 6, 24),
      darkSteelMat
    );
    wheelGroup.add(innerLip);

    for (let s = 0; s < 5; s++) {
      const baseAng = (s * Math.PI * 2) / 5;
      [-0.14, 0.14].forEach((offset) => {
        const ang = baseAng + offset;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(radius * 0.54, width * 0.11, width * 0.24),
          rimMat
        );
        const midR = radius * 0.41;
        spoke.position.set(Math.cos(ang) * midR, Math.sin(ang) * midR, 0);
        spoke.rotation.z = ang + (offset > 0 ? -0.18 : 0.18);
        wheelGroup.add(spoke);
      });
    }

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.21, radius * 0.21, width * 0.8, 14),
      darkSteelMat
    );
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);

    const axleNut = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.085, radius * 0.085, width * 0.94, 6),
      rotorMat
    );
    axleNut.rotation.x = Math.PI / 2;
    wheelGroup.add(axleNut);

    if (withBrakeDisc) {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.012, 22),
        rotorMat
      );
      disc.rotation.x = Math.PI / 2;
      disc.position.z = width * 0.34;
      wheelGroup.add(disc);

      const carrier = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, 0.014, 14),
        darkSteelMat
      );
      carrier.rotation.x = Math.PI / 2;
      carrier.position.z = width * 0.345;
      wheelGroup.add(carrier);

      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.078, 0.036), caliperMat);
      caliper.position.set(-radius * 0.41, radius * 0.28, width * 0.36);
      caliper.rotation.z = -0.5;
      wheelGroup.add(caliper);
    }

    wheels.push(wheelGroup);
    return wheelGroup;
  };

  const finalizeVehicleScale = (scale: number) => {
    const scaleRoot = new THREE.Group();
    const children = [...g.children];
    for (const child of children) {
      scaleRoot.add(child);
    }
    scaleRoot.scale.setScalar(scale);
    g.add(scaleRoot);

    for (const w of wheels) {
      if (typeof w.userData.wheelRadius === 'number') {
        w.userData.wheelRadius = (w.userData.wheelRadius as number) * scale;
      }
    }
    const seat = g.userData.driverSeat as
      | { x: number; y: number; z: number; pose: string }
      | undefined;
    if (seat) {
      g.userData.driverSeat = {
        ...seat,
        x: seat.x * scale,
        y: seat.y * scale,
        z: seat.z * scale,
      };
    }
    return g;
  };

  // Helper: Build articulated capsule limb segment between two 3D points
  const addLimbSegment = (
    parent: THREE.Group,
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    mat: THREE.Material
  ) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.02, dir.length() - radius * 0.4);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, len, 6, 10), mat);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(mesh);
  };

  // Helper: Realistic sculpted Nepali human head facing +X (vehicle forward axis)
  const makeRealisticHead = (
    skinHex: string,
    opts: {
      browHex?: string;
      mustache?: boolean;
      tika?: boolean;
      tikaStyle?: 'dot' | 'tilak';
      stubble?: boolean;
      mood?: 'happy' | 'calm';
      hairHex?: number;
      scale?: number;
    } = {}
  ) => {
    const headGroup = new THREE.Group();
    const s = opts.scale ?? 1;
    const faceTex = makeFaceTexture(
      skinHex,
      {
        browHex: opts.browHex ?? '#1c1917',
        mustache: opts.mustache,
        tika: opts.tika,
        tikaStyle: opts.tikaStyle ?? 'tilak',
        stubble: opts.stubble,
        mood: opts.mood ?? 'calm',
      },
      maxAniso
    );
    const skinMat = new THREE.MeshStandardMaterial({
      color: skinHex,
      roughness: 0.54,
      bumpMap: skinBumpTex,
      bumpScale: 0.002,
    });
    const skullMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.5,
      bumpMap: skinBumpTex,
      bumpScale: 0.002,
    });

    // SphereGeometry default u=0.5 (face center) points straight along +X (rotation.y = 0)
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.116 * s, 24, 18), skullMat);
    skull.scale.set(0.95, 1.07, 0.96);
    headGroup.add(skull);

    // Sculpted neck, jaw/chin, brow ridge, nose & ears along +X
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044 * s, 0.054 * s, 0.1 * s, 12),
      skinMat
    );
    neck.position.set(-0.01 * s, -0.115 * s, 0);
    headGroup.add(neck);

    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.056 * s, 12, 10), skinMat);
    chin.scale.set(0.92, 0.72, 0.96);
    chin.position.set(0.042 * s, -0.076 * s, 0);
    headGroup.add(chin);

    const noseBridge = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.009 * s, 0.026 * s, 4, 8),
      skinMat
    );
    noseBridge.position.set(0.108 * s, -0.002 * s, 0);
    noseBridge.rotation.z = 0.26;
    headGroup.add(noseBridge);

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0125 * s, 10, 8), skinMat);
    noseTip.position.set(0.118 * s, -0.018 * s, 0);
    headGroup.add(noseTip);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021 * s, 8, 8), skinMat);
      ear.scale.set(0.65, 1.05, 0.36);
      ear.position.set(-0.004 * s, -0.004 * s, side * 0.112 * s);
      headGroup.add(ear);
    });

    if (opts.hairHex !== undefined) {
      const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairHex, roughness: 0.84 });
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.12 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
        hairMat
      );
      hairCap.position.set(-0.008 * s, 0.026 * s, 0);
      hairCap.rotation.z = 0.2;
      headGroup.add(hairCap);
    }

    return headGroup;
  };

  if (kind === 'boat') {
    const woodPlankBaseTex = makeWoodTexture('#f8fafc', '#cbd5e1', maxAniso);
    woodPlankBaseTex.repeat.set(3, 2);
    const woodTeakTex = makeWoodTexture('#854d27', '#5c3114', maxAniso);
    woodTeakTex.repeat.set(2, 2);
    const woodInnerTex = makeWoodTexture('#733a1a', '#4f240e', maxAniso);
    woodInnerTex.repeat.set(3, 2);
    const woodBumpTex = makeWoodBumpTexture(maxAniso);
    woodBumpTex.repeat.set(3, 2);

    const hullPaintMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      map: woodPlankBaseTex,
      bumpMap: woodBumpTex,
      bumpScale: 0.0085,
      roughness: 0.35,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const innerWoodMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodInnerTex,
      bumpMap: woodBumpTex,
      bumpScale: 0.007,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const teakMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTeakTex,
      bumpMap: woodBumpTex,
      bumpScale: 0.006,
      roughness: 0.68,
    });
    const darkKeelMat = new THREE.MeshStandardMaterial({ color: 0x2c1608, roughness: 0.88 });
    const trimGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36 });
    const trimRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.44 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.86,
      roughness: 0.24,
    });
    const cushionMat = new THREE.MeshStandardMaterial({
      map: makeDhakaTexture(maxAniso),
      roughness: 0.86,
    });
    const lifeVestMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.56 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6b585, roughness: 0.92 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });

    const boatHalfLen = 2.40;
    const boatHalfBeam = 0.68;
    const hullHalfW = (s: number) => {
      const beamProfile = Math.pow(Math.max(0.02, 1 - Math.pow(Math.abs(s), 2.18)), 0.62);
      return Math.max(0.032, boatHalfBeam * beamProfile);
    };
    const hullGunwaleY = (s: number) => 0.44 + Math.pow(Math.abs(s), 2.25) * 0.28;
    const hullKeelY = (s: number) => -0.17 + Math.pow(Math.abs(s), 2.35) * 0.24;

    // 1. Open, Hollow Tapered Wooden Hull (4.8m Double-Ended Pokhara Phewa Dhunga)
    const stations = 20;
    const profilePts = 13; // port gunwale -> bilge -> keel -> bilge -> starboard gunwale
    const buildHullGeo = (thicknessOffset: number): THREE.BufferGeometry => {
      const verts: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= stations; i++) {
        const u = i / stations; // 0 = stern (-2.40), 1 = bow (+2.40)
        const s = (u - 0.5) * 2;
        const x = s * boatHalfLen;
        const halfW = Math.max(0.028, hullHalfW(s) + thicknessOffset);
        const gunwaleY = hullGunwaleY(s) + (thicknessOffset < 0 ? -0.01 : 0);
        const keelY = hullKeelY(s) + Math.max(0, -thicknessOffset * 0.95);

        for (let j = 0; j < profilePts; j++) {
          const v = j / (profilePts - 1);
          const ang = (v - 0.5) * Math.PI;
          const pz = Math.sin(ang) * halfW;
          const depthT = Math.pow(Math.max(0, Math.cos(ang)), 0.88);
          const py = gunwaleY - depthT * (gunwaleY - keelY);
          verts.push(x, py, pz);
          uvs.push(u, v);
        }
      }
      for (let i = 0; i < stations; i++) {
        for (let j = 0; j < profilePts - 1; j++) {
          const a = i * profilePts + j;
          const b = a + 1;
          const c = (i + 1) * profilePts + j;
          const d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };

    // Keep painted outer hull as children[0] so spawnStaticVehicle tints boatHullHex cleanly
    g.add(new THREE.Mesh(buildHullGeo(0), hullPaintMat));
    g.add(new THREE.Mesh(buildHullGeo(-0.028), innerWoodMat));

    // Keel skeg & stern rudder blade below the waterline
    const keelSkeg = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.055), darkKeelMat);
    keelSkeg.position.set(-0.05, -0.175, 0);
    g.add(keelSkeg);

    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.032), teakMat);
    rudder.position.set(-2.06, -0.04, 0);
    rudder.rotation.z = -0.12;
    g.add(rudder);

    // Gunwale rails + dual-tone gold/crimson Pokhara trim stripes + brass gunwale bolts
    [-1, 1].forEach((side) => {
      const gunPts: THREE.Vector3[] = [];
      const stripePts: THREE.Vector3[] = [];
      const crimsonPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const s = (i / 18 - 0.5) * 2;
        const x = s * boatHalfLen;
        const hw = hullHalfW(s);
        const gy = hullGunwaleY(s);
        gunPts.push(new THREE.Vector3(x, gy + 0.016, side * hw));
        stripePts.push(new THREE.Vector3(x, gy - 0.072, side * (hw + 0.011)));
        crimsonPts.push(new THREE.Vector3(x, gy - 0.118, side * (hw + 0.008)));
      }
      g.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gunPts), 22, 0.034, 8, false),
          teakMat
        )
      );
      g.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripePts), 22, 0.02, 6, false),
          trimGoldMat
        )
      );
      g.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crimsonPts), 22, 0.014, 6, false),
          trimRedMat
        )
      );

      for (let b = -4; b <= 4; b++) {
        const s = (b * 0.42) / boatHalfLen;
        const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), brassMat);
        bolt.position.set(b * 0.42, hullGunwaleY(s) + 0.044, side * hullHalfW(s));
        g.add(bolt);
      }
    });

    // 2. Curved U-Shaped Interior Ribs + Slatted Teak Bilge Floorboards
    [-1.44, -0.96, -0.48, 0.0, 0.48, 0.96, 1.44].forEach((rx) => {
      const s = rx / boatHalfLen;
      const hw = Math.max(0.16, hullHalfW(s) - 0.032);
      const gy = hullGunwaleY(s) - 0.025;
      const ky = hullKeelY(s) + 0.036;
      const ribPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 8; k++) {
        const ang = (k / 8 - 0.5) * Math.PI;
        const pz = Math.sin(ang) * hw;
        const depthT = Math.pow(Math.max(0, Math.cos(ang)), 0.88);
        const py = gy - depthT * (gy - ky);
        ribPts.push(new THREE.Vector3(rx, py, pz));
      }
      g.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 12, 0.018, 6, false),
          teakMat
        )
      );
    });

    for (let f = -2; f <= 2; f++) {
      const slatLen = f === 0 || Math.abs(f) === 1 ? 3.05 : 2.55;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(slatLen, 0.022, 0.095), teakMat);
      slat.position.set(0, -0.025, f * 0.118);
      g.add(slat);
    }
    [-1.08, -0.46, 0.16, 0.78, 1.24].forEach((cx) => {
      const s = cx / boatHalfLen;
      const cw = Math.min(0.62, hullHalfW(s) * 0.92);
      const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, cw), darkKeelMat);
      cleat.position.set(cx, -0.044, 0);
      g.add(cleat);
    });

    // 3. Fitted Foredeck & Afterdeck, Brass Cleats, Coiled Rope, Life Jacket & Water Bailer
    const buildEndDeck = (dir: 1 | -1) => {
      const deckShape = new THREE.Shape();
      deckShape.moveTo(dir * 1.48, -0.45);
      deckShape.lineTo(dir * 2.28, -0.06);
      deckShape.lineTo(dir * 2.28, 0.06);
      deckShape.lineTo(dir * 1.48, 0.45);
      deckShape.closePath();
      const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.01,
        bevelThickness: 0.008,
      });
      deckGeo.rotateX(-Math.PI / 2);
      const deckMesh = new THREE.Mesh(deckGeo, teakMat);
      deckMesh.position.y = 0.50;
      g.add(deckMesh);

      const deckCoaming = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.9), trimRedMat);
      deckCoaming.position.set(dir * 1.48, 0.54, 0);
      g.add(deckCoaming);

      // Brass mooring T-cleat
      const cleatStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.055, 8), brassMat);
      cleatStem.position.set(dir * 2.02, 0.56, 0);
      g.add(cleatStem);
      const cleatBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8), brassMat);
      cleatBar.rotation.x = Math.PI / 2;
      cleatBar.position.set(dir * 2.02, 0.59, 0);
      g.add(cleatBar);
    };
    buildEndDeck(1);
    buildEndDeck(-1);

    // Coiled braided hemp rope on foredeck
    for (let r = 0; r < 3; r++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.115 - r * 0.026, 0.018, 7, 16), ropeMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(1.74, 0.558 + r * 0.014, 0.06);
      g.add(coil);
    }

    // Bright orange safety life jacket stowed on the bow thwart
    const lifeVestGroup = new THREE.Group();
    lifeVestGroup.position.set(0.86, 0.305, 0.22);
    lifeVestGroup.rotation.y = 0.32;
    const vestRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.042, 8, 16), lifeVestMat);
    vestRing.rotation.x = Math.PI / 2;
    vestRing.scale.set(1.15, 0.9, 0.72);
    lifeVestGroup.add(vestRing);
    const vestStrap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.036), trimGoldMat);
    vestStrap.position.y = 0.022;
    lifeVestGroup.add(vestStrap);
    g.add(lifeVestGroup);

    // Wooden water bailer scoop (kulo) on floorboards
    const bailer = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.17, 10, 1, true, 0, Math.PI * 1.3), teakMat);
    bailer.rotation.set(Math.PI / 2, 0.4, 0);
    bailer.position.set(0.55, 0.015, -0.18);
    g.add(bailer);

    // 4. Curved Sculpted Bow & Stern Stemposts + Brass Bow Bell + Marigold Garland + Nepali Stern Flag
    [1, -1].forEach((dir) => {
      const postShape = new THREE.Shape();
      postShape.moveTo(-0.04, 0);
      postShape.quadraticCurveTo(dir * 0.06, 0.25, dir * 0.14, 0.54);
      postShape.lineTo(dir * 0.04, 0.56);
      postShape.quadraticCurveTo(-dir * 0.02, 0.26, -0.09, 0);
      postShape.closePath();
      const postGeo = new THREE.ExtrudeGeometry(postShape, {
        depth: 0.068,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.008,
        bevelThickness: 0.008,
      });
      postGeo.translate(0, 0, -0.034);
      const postMesh = new THREE.Mesh(postGeo, trimRedMat);
      postMesh.position.set(dir * 2.26, 0.48, 0);
      g.add(postMesh);

      const postCap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), brassMat);
      postCap.position.set(dir * 2.36, 1.05, 0);
      g.add(postCap);
    });

    const bowBell = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.095, 12), brassMat);
    bowBell.position.set(2.38, 0.94, 0);
    g.add(bowBell);

    // Festive Pokhara marigold garland around bow stempost
    const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 });
    for (let m = 0; m < 7; m++) {
      const ang = (m / 6 - 0.5) * 1.4;
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.026, 7, 7), marigoldMat);
      flower.position.set(2.26 + Math.cos(ang) * 0.06, 0.78 - Math.abs(ang) * 0.05, Math.sin(ang) * 0.08);
      g.add(flower);
    }

    // Stern mast + double-pennant crimson Nepali flag with navy border & sun/moon emblems
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.86, 8), teakMat);
    mast.position.set(-2.14, 0.96, 0);
    g.add(mast);

    const npBorderShape = new THREE.Shape();
    npBorderShape.moveTo(0, 0);
    npBorderShape.lineTo(-0.34, 0.08);
    npBorderShape.lineTo(-0.14, 0.16);
    npBorderShape.lineTo(-0.28, 0.25);
    npBorderShape.lineTo(0, 0.35);
    npBorderShape.closePath();
    const npBorderMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(npBorderShape),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.58, side: THREE.DoubleSide })
    );
    npBorderMesh.position.set(-2.14, 1.03, 0);
    g.add(npBorderMesh);

    const npInnerShape = new THREE.Shape();
    npInnerShape.moveTo(-0.015, 0.018);
    npInnerShape.lineTo(-0.295, 0.086);
    npInnerShape.lineTo(-0.125, 0.16);
    npInnerShape.lineTo(-0.245, 0.244);
    npInnerShape.lineTo(-0.015, 0.326);
    npInnerShape.closePath();
    const npInnerMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(npInnerShape),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.58, side: THREE.DoubleSide })
    );
    npInnerMesh.position.set(-2.14, 1.03, 0.002);
    g.add(npInnerMesh);

    const emblemMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    [-0.003, 0.005].forEach((ez) => {
      const sunDot = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), emblemMat);
      sunDot.position.set(-2.22, 1.12, ez);
      g.add(sunDot);
      const moonDot = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), emblemMat);
      moonDot.position.set(-2.20, 1.24, ez);
      g.add(moonDot);
    });

    // 5. Three Wooden Thwart Benches with Dhaka & Crimson Cushions (Rower cushion top at y = 0.305)
    const benchSpecs = [
      { x: -1.16, hasBackrest: true, isDhaka: false },
      { x: -0.22, hasBackrest: false, isDhaka: true }, // Hero rower seat: cushion top = 0.305
      { x: 0.86, hasBackrest: false, isDhaka: false },
    ];
    benchSpecs.forEach(({ x: bx, hasBackrest, isDhaka }) => {
      const s = bx / boatHalfLen;
      const bw = Math.max(0.58, hullHalfW(s) * 1.94);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.038, bw), teakMat);
      bench.position.set(bx, 0.242, 0);
      g.add(bench);

      // Vertical under-bench knee supports to hull floor
      [-bw * 0.34, bw * 0.34].forEach((sz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.045), darkKeelMat);
        leg.position.set(bx, 0.12, sz);
        g.add(leg);
      });

      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.044, bw * 0.72),
        isDhaka ? cushionMat : trimRedMat
      );
      cushion.position.set(bx, 0.283, isDhaka ? 0 : -0.03); // top = 0.305
      g.add(cushion);

      if (hasBackrest) {
        const backRail = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.18, bw * 0.84), teakMat);
        backRail.position.set(bx - 0.14, 0.42, 0);
        backRail.rotation.z = 0.16;
        g.add(backRail);
      }
    });

    // Painted Phewa Boat Nameplate on port & starboard mid-hull
    const boatSignTex = makeSignTexture('फेवा डुङ्गा · ०४', '#0369a1', '#fef08a', maxAniso);
    const boatSignMat = new THREE.MeshBasicMaterial({ map: boatSignTex });
    [-1, 1].forEach((side) => {
      const s = 0.24 / boatHalfLen;
      const hw = hullHalfW(s);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.19), boatSignMat);
      plaque.position.set(0.24, 0.24, side * (hw + 0.008));
      if (side < 0) plaque.rotation.y = Math.PI;
      g.add(plaque);
    });

    // 6. Articulated Full-Length Twin Wooden Oars on Brass U-Oarlocks (Inboard Handles Meet Rower Hands!)
    const oars: THREE.Object3D[] = [];
    [-1, 1].forEach((side) => {
      const lockX = 0.14;
      const lockY = 0.47;
      const lockZ = side * 0.66;

      const oarlockBase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.075, 8), brassMat);
      oarlockBase.position.set(lockX, lockY - 0.035, lockZ);
      g.add(oarlockBase);
      const oarlockHorn = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.009, 6, 12, Math.PI * 1.2),
        brassMat
      );
      oarlockHorn.rotation.z = Math.PI * 0.9;
      oarlockHorn.position.set(lockX, lockY + 0.006, lockZ);
      g.add(oarlockHorn);

      const oarPivot = new THREE.Group();
      oarPivot.position.set(lockX, lockY, lockZ);
      oarPivot.userData.side = side;

      // Span from inboard hero hand (0.04, 0.13, -side * 0.39) through pivot (0,0,0) to outboard tip (-0.14, -0.455, side * 1.36)
      const inboardPt = new THREE.Vector3(0.04, 0.13, -side * 0.39);
      const outboardPt = new THREE.Vector3(-0.14, -0.455, side * 1.36);
      const oarDir = outboardPt.clone().sub(inboardPt);
      const oarLen = oarDir.length();
      const oarMid = inboardPt.clone().add(outboardPt).multiplyScalar(0.5);
      const shaftQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        oarDir.clone().normalize()
      );

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, oarLen, 10), teakMat);
      shaft.position.copy(oarMid);
      shaft.quaternion.copy(shaftQuat);
      oarPivot.add(shaft);

      // Carved grip handle at inboard end
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.20, 10), leatherMat);
      grip.position.copy(inboardPt).lerp(outboardPt, 0.055);
      grip.quaternion.copy(shaftQuat);
      oarPivot.add(grip);

      // Leather oarlock sleeve collar right at pivot
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 10), leatherMat);
      collar.quaternion.copy(shaftQuat);
      oarPivot.add(collar);

      // Sculpted tapered wooden paddle blade dipped into Phewa Lake
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.024, 0);
      bladeShape.quadraticCurveTo(-0.088, 0.22, -0.072, 0.48);
      bladeShape.quadraticCurveTo(0, 0.54, 0.072, 0.48);
      bladeShape.quadraticCurveTo(0.088, 0.22, 0.024, 0);
      bladeShape.closePath();
      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.004,
        bevelThickness: 0.004,
      });
      bladeGeo.translate(0, 0, -0.008);
      const blade = new THREE.Mesh(bladeGeo, trimGoldMat);
      blade.position.copy(inboardPt).lerp(outboardPt, 0.80);
      blade.quaternion.copy(shaftQuat);
      blade.rotateY(Math.PI / 2);
      oarPivot.add(blade);

      const bladeStripe = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.135), trimRedMat);
      bladeStripe.position.copy(inboardPt).lerp(outboardPt, 0.94);
      bladeStripe.quaternion.copy(shaftQuat);
      oarPivot.add(bladeStripe);

      g.add(oarPivot);
      oars.push(oarPivot);
    });
    g.userData.oars = oars;

    // 7. Animated Multi-Ring Water Wake Foam around Bow & Stern
    const wakeGroup = new THREE.Group();
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bowRingGeo = new THREE.RingGeometry(0.18, 0.36, 16);
    bowRingGeo.rotateX(-Math.PI / 2);
    const sternRingGeo = new THREE.RingGeometry(0.24, 0.48, 16);
    sternRingGeo.rotateX(-Math.PI / 2);
    const bowWake = new THREE.Mesh(bowRingGeo, wakeMat);
    bowWake.position.set(2.18, -0.03, 0);
    wakeGroup.add(bowWake);
    const sternWake = new THREE.Mesh(sternRingGeo, wakeMat);
    sternWake.position.set(-2.22, -0.03, 0);
    wakeGroup.add(sternWake);
    wakeGroup.visible = false;
    g.add(wakeGroup);
    g.userData.wakeGroup = wakeGroup;

    const npcRiderGroup = new THREE.Group();
    npcRiderGroup.visible = false;
    g.add(npcRiderGroup);
    g.userData.npcRiderGroup = npcRiderGroup;
    g.userData.vehicleKind = kind;
    g.userData.driverSeat = { x: -0.22, y: 0.305, z: 0, pose: 'boat' };

    return g;
  }

  if (kind === 'scooter') {
    g.add(createContactShadow(0.68, 0.3, 0.52));
    const pinkMat = new THREE.MeshStandardMaterial({
      color: 0xdb2777,
      roughness: 0.16,
      metalness: 0.42,
    });
    const fairingShape = new THREE.Shape();
    fairingShape.moveTo(-0.54, 0.28);
    fairingShape.lineTo(0.06, 0.22);
    fairingShape.lineTo(0.18, 0.48);
    fairingShape.lineTo(-0.42, 0.57);
    fairingShape.quadraticCurveTo(-0.58, 0.46, -0.54, 0.28);
    const fairingGeo = new THREE.ExtrudeGeometry(fairingShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 2,
    });
    fairingGeo.translate(0, 0, -0.17);
    g.add(new THREE.Mesh(fairingGeo, pinkMat));

    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.34), tireMat);
    floor.position.set(0.12, 0.21, 0);
    g.add(floor);

    const apron = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.4, 8, 12), pinkMat);
    apron.scale.set(0.75, 1, 1.15);
    apron.position.set(0.42, 0.54, 0);
    apron.rotation.z = -0.22;
    g.add(apron);

    const mudguard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.195, 0.14, 14, 1, false, -0.4, Math.PI * 0.65),
      pinkMat
    );
    mudguard.rotation.x = Math.PI / 2;
    mudguard.position.set(0.44, 0.2, 0);
    g.add(mudguard);

    // Steering stem + swept handlebar + rubber grips + brake levers + dials + reflective mirrors
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.34, 10), darkSteelMat);
    stem.position.set(0.39, 0.72, 0);
    stem.rotation.z = 0.22;
    g.add(stem);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 10), rimMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0.35, 0.87, 0);
    g.add(handle);

    [-0.25, 0.25].forEach((gz) => {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.11, 10), tireMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.set(0.35, 0.87, gz);
      g.add(grip);

      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.095), rimMat);
      lever.position.set(0.38, 0.865, gz > 0 ? gz - 0.03 : gz + 0.03);
      g.add(lever);

      // Rear-view mirror stalk + larger chrome-edged housing + gleaming mirror glass
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6), darkSteelMat);
      stalk.position.set(0.35, 0.945, gz * 0.82);
      stalk.rotation.x = gz > 0 ? -0.35 : 0.35;
      g.add(stalk);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.068, 0.11), darkSteelMat);
      mirror.position.set(0.35, 1.02, gz * 1.04);
      g.add(mirror);
      const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.096, 0.056), mirrorGlassMat);
      mirrorGlass.rotation.y = -Math.PI / 2;
      mirrorGlass.position.set(0.335, 1.02, gz * 1.04);
      g.add(mirrorGlass);
    });

    // Sculpted smoked front windscreen glass (sisa) + dark brackets above handlebar cowling
    const sVisorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.24), darkSteelMat);
    sVisorTrim.position.set(0.455, 0.875, 0);
    sVisorTrim.rotation.z = 0.36;
    g.add(sVisorTrim);
    const sWindscreen = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.22, 0.27), visorGlassMat);
    sWindscreen.position.set(0.415, 0.975, 0);
    sWindscreen.rotation.z = 0.36;
    g.add(sWindscreen);

    const speedo = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.04, 12), darkSteelMat);
    speedo.position.set(0.38, 0.88, 0);
    speedo.rotation.z = -0.6;
    g.add(speedo);
    const speedoFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 12),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    speedoFace.rotation.x = -Math.PI / 2;
    speedoFace.rotation.y = 0.6;
    speedoFace.position.set(0.37, 0.902, 0);
    g.add(speedoFace);
    const speedoGlass = new THREE.Mesh(new THREE.CircleGeometry(0.047, 12), lensGlassMat);
    speedoGlass.rotation.x = -Math.PI / 2;
    speedoGlass.rotation.y = 0.6;
    speedoGlass.position.set(0.368, 0.906, 0);
    g.add(speedoGlass);

    const pearlTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
    });

    const innerApron = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.28), pearlTrimMat);
    innerApron.position.set(0.32, 0.52, 0);
    innerApron.rotation.z = -0.22;
    g.add(innerApron);

    const frontCrest = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.055), rotorMat);
    frontCrest.position.set(0.51, 0.54, 0);
    frontCrest.rotation.z = -0.22;
    g.add(frontCrest);

    // Front forks + rear shock + center stand + pillion footpegs
    [-0.065, 0.065].forEach((fz) => {
      const fLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 8), rotorMat);
      fLeg.position.set(0.44, 0.28, fz);
      fLeg.rotation.z = 0.2;
      g.add(fLeg);
    });
    const rShock = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), caliperMat);
    rShock.position.set(-0.34, 0.34, -0.12);
    rShock.rotation.z = -0.3;
    g.add(rShock);

    const centerStand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.22), darkSteelMat);
    centerStand.position.set(-0.14, 0.14, 0);
    g.add(centerStand);

    // Optical headlight reflector cup + glowing bulb + clear outer glass dome
    const hlDish = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.035, 0.045, 14), rotorMat);
    hlDish.rotation.z = Math.PI / 2;
    hlDish.position.set(0.495, 0.72, 0);
    g.add(hlDish);
    const headlightBulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), headlightMat);
    headlightBulb.position.set(0.515, 0.72, 0);
    g.add(headlightBulb);
    const hlLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.064, 14, 12, -Math.PI * 0.5, Math.PI, 0, Math.PI),
      lensGlassMat
    );
    hlLens.rotation.y = Math.PI / 2;
    hlLens.position.set(0.505, 0.72, 0);
    g.add(hlLens);

    [-0.14, 0.14].forEach((bz) => {
      const fBlink = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), blinkerMat);
      fBlink.position.set(0.49, 0.7, bz);
      g.add(fBlink);
      const rBlink = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), blinkerMat);
      rBlink.position.set(-0.56, 0.45, bz);
      g.add(rBlink);
    });
    const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.065, 0.12), tailLightMat);
    tailLight.position.set(-0.57, 0.46, 0);
    g.add(tailLight);

    const sPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.075),
      new THREE.MeshBasicMaterial({
        map: makeLicensePlateTexture('बा ७५ प १२३४', '#b91c1c', '#ffffff', maxAniso),
      })
    );
    sPlate.rotation.y = -Math.PI / 2;
    sPlate.position.set(-0.58, 0.36, 0);
    g.add(sPlate);

    const seat = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.34, 8, 12),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.72 })
    );
    seat.rotation.z = Math.PI / 2;
    seat.scale.set(0.65, 1, 1.15);
    seat.position.set(-0.14, 0.57, 0);
    g.add(seat);

    const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 8, 14, Math.PI), rimMat);
    grabRail.rotation.x = Math.PI / 2;
    grabRail.rotation.z = Math.PI / 2;
    grabRail.position.set(-0.46, 0.57, 0);
    g.add(grabRail);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.44, 10), rimMat);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.set(-0.34, 0.24, 0.22);
    g.add(exhaust);

    const sHeatShield = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.018), darkSteelMat);
    sHeatShield.position.set(-0.34, 0.25, 0.255);
    g.add(sHeatShield);

    g.add(makeWheel(-0.36, 0.17, 0, 0.17, 0.11, false));
    g.add(makeWheel(0.44, 0.17, 0, 0.17, 0.11, true));

    const npcRiderGroup = new THREE.Group();
    g.add(npcRiderGroup);
    g.userData.npcRiderGroup = npcRiderGroup;
    g.userData.vehicleKind = kind;
    g.userData.driverSeat = { x: -0.14, y: 0.65, z: 0, pose: 'bike' };

    // Realistic Scooter Rider with visible textured Nepali face under raised open-face helmet
    const sJeansMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#1e3a8a', 'denim', maxAniso),
      roughness: 0.85,
    });
    const sJacketMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#9f1239', 'puffer', maxAniso),
      roughness: 0.56,
    });
    const sScarfMat = new THREE.MeshStandardMaterial({
      map: makeFabricTexture('#f59e0b', maxAniso),
      roughness: 0.82,
    });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.48 });

    const sPelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.1, 8, 10), sJeansMat);
    sPelvis.rotation.x = Math.PI / 2;
    sPelvis.scale.set(0.95, 1, 0.75);
    sPelvis.position.set(-0.14, 0.65, 0);
    npcRiderGroup.add(sPelvis);

    [-1, 1].forEach((side) => {
      const zSign = side;
      const hipPt = new THREE.Vector3(-0.12, 0.65, zSign * 0.11);
      const kneePt = new THREE.Vector3(0.14, 0.57, zSign * 0.13);
      const anklePt = new THREE.Vector3(0.14, 0.28, zSign * 0.12);
      addLimbSegment(npcRiderGroup, hipPt, kneePt, 0.062, sJeansMat);
      addLimbSegment(npcRiderGroup, kneePt, anklePt, 0.052, sJeansMat);

      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.09, 6, 8), gloveMat);
      boot.rotation.z = Math.PI / 2;
      boot.position.set(0.17, 0.26, zSign * 0.12);
      npcRiderGroup.add(boot);

      // Articulated Left & Right Arms gripping handlebars + curled gloved fingers
      const shoulderPt = new THREE.Vector3(-0.08, 1.06, zSign * 0.17);
      const elbowPt = new THREE.Vector3(0.11, 0.91, zSign * 0.24);
      const wristPt = new THREE.Vector3(0.34, 0.87, zSign * 0.24);
      addLimbSegment(npcRiderGroup, shoulderPt, elbowPt, 0.045, sJacketMat);
      addLimbSegment(npcRiderGroup, elbowPt, wristPt, 0.038, sJacketMat);

      const glove = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.042, 6, 8), gloveMat);
      glove.rotation.x = Math.PI / 2;
      glove.position.copy(wristPt);
      npcRiderGroup.add(glove);
    });

    const riderTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.132, 0.3, 8, 12), sJacketMat);
    riderTorso.position.set(-0.1, 0.92, 0);
    riderTorso.rotation.z = -0.14;
    npcRiderGroup.add(riderTorso);

    // Jacket front zipper + warm Nepali neck scarf + waist belt
    const sZipper = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.32, 0.014), rotorMat);
    sZipper.position.set(0.032, 0.92, 0);
    sZipper.rotation.z = -0.14;
    npcRiderGroup.add(sZipper);

    const sBelt = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.015, 8, 16), gloveMat);
    sBelt.rotation.x = Math.PI / 2;
    sBelt.position.set(-0.12, 0.76, 0);
    npcRiderGroup.add(sBelt);

    const rScarf = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.022, 8, 16), sScarfMat);
    rScarf.rotation.x = Math.PI / 2;
    rScarf.position.set(-0.055, 1.135, 0);
    npcRiderGroup.add(rScarf);

    // Real Textured Nepali Rider Head facing +X with open-face helmet + raised smoked clear visor
    const sRiderHead = makeRealisticHead('#dca782', {
      tika: true,
      mood: 'happy',
      hairHex: 0x18181b,
    });
    sRiderHead.position.set(-0.04, 1.29, 0);
    npcRiderGroup.add(sRiderHead);

    const scooterHelmet = createDetailedHelmetMesh(
      {
        style: 'open_face',
        shellHex: '#f8fafc',
        accentHex: '#be123c',
        visorOpen: true,
        scale: 1.0,
      },
      maxAniso
    );
    scooterHelmet.position.set(-0.042, 1.29, 0);
    scooterHelmet.rotation.y = Math.PI / 2;
    npcRiderGroup.add(scooterHelmet);

    const ponytail = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.034, 0.16, 6, 8),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 })
    );
    ponytail.position.set(-0.205, 1.18, 0);
    ponytail.rotation.z = -0.55;
    npcRiderGroup.add(ponytail);

    return finalizeVehicleScale(1.28);
  }

  if (kind === 'motorbike') {
    g.add(createContactShadow(0.76, 0.32, 0.55));
    const tankMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.16,
      metalness: 0.48,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.52,
      metalness: 0.65,
    });
    const engineFinMat = new THREE.MeshStandardMaterial({
      color: 0xa1a1aa,
      roughness: 0.28,
      metalness: 0.86,
    });
    const brassCaseMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.32,
      metalness: 0.82,
    });

    // 1. Tubular steel cradle chassis + twin rear swingarm + drive chain & sprocket
    const backboneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 0.52, 0),
      new THREE.Vector3(-0.1, 0.58, 0),
      new THREE.Vector3(0.36, 0.68, 0),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(backboneCurve, 12, 0.024, 8, false), frameMat));

    [-0.09, 0.09].forEach((sz) => {
      const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.038, 0.025), darkSteelMat);
      swingarm.position.set(-0.24, 0.25, sz);
      swingarm.rotation.z = 0.08;
      g.add(swingarm);

      const downtube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8), frameMat);
      downtube.position.set(0.24, 0.48, sz * 0.7);
      downtube.rotation.z = -0.45;
      g.add(downtube);
    });

    const rearSprocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.092, 0.012, 16),
      rotorMat
    );
    rearSprocket.rotation.x = Math.PI / 2;
    rearSprocket.position.set(-0.48, 0.22, -0.078);
    g.add(rearSprocket);

    const chainUpper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.014, 0.012), darkSteelMat);
    chainUpper.position.set(-0.26, 0.3, -0.078);
    chainUpper.rotation.z = -0.04;
    g.add(chainUpper);

    // 2. Sculpted Teardrop Fuel Tank + Silver Racing Stripe + Rubber Knee Pads + Chrome Fuel Cap
    const tankShape = new THREE.Shape();
    tankShape.moveTo(-0.22, 0);
    tankShape.quadraticCurveTo(-0.18, 0.15, 0.02, 0.19);
    tankShape.quadraticCurveTo(0.21, 0.18, 0.24, 0.04);
    tankShape.quadraticCurveTo(0.12, -0.02, -0.22, 0);
    const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.038,
      bevelSegments: 3,
    });
    tankGeo.translate(0, 0, -0.11);
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(0.11, 0.57, 0);
    g.add(tank);

    [-0.148, 0.148].forEach((kz) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.016), tireMat);
      pad.position.set(0.05, 0.64, kz);
      g.add(pad);
      const decalStripe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.01), rotorMat);
      decalStripe.position.set(0.14, 0.72, kz > 0 ? kz + 0.002 : kz - 0.002);
      decalStripe.rotation.z = -0.14;
      g.add(decalStripe);
    });
    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.018, 12), rotorMat);
    fuelCap.position.set(0.15, 0.79, 0);
    g.add(fuelCap);

    // 3. Stepped Rider + Pillion Leather Seat & Side Body Fairings
    const riderSeat = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.092, 0.26, 8, 12),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.72 })
    );
    riderSeat.rotation.z = Math.PI / 2;
    riderSeat.scale.set(0.62, 1, 1.24);
    riderSeat.position.set(-0.22, 0.56, 0);
    g.add(riderSeat);

    const pillionSeat = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 0.22, 8, 10),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.72 })
    );
    pillionSeat.rotation.z = Math.PI / 2 - 0.12;
    pillionSeat.scale.set(0.6, 1, 1.12);
    pillionSeat.position.set(-0.47, 0.62, 0);
    g.add(pillionSeat);

    const rearGrabBar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 12, Math.PI), rimMat);
    rearGrabBar.rotation.x = Math.PI / 2;
    rearGrabBar.rotation.z = Math.PI / 2;
    rearGrabBar.position.set(-0.58, 0.63, 0);
    g.add(rearGrabBar);

    // 4. Air-cooled 5-Fin Engine Block + Crankcase + Brass Clutch Cover + Rider & Pillion Footpegs
    const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.22), darkSteelMat);
    crankcase.position.set(0.02, 0.31, 0);
    g.add(crankcase);

    const clutchCover = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.04, 14),
      brassCaseMat
    );
    clutchCover.rotation.x = Math.PI / 2;
    clutchCover.position.set(-0.02, 0.3, 0.115);
    g.add(clutchCover);

    const cylCore = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 12), darkSteelMat);
    cylCore.position.set(0.06, 0.46, 0);
    cylCore.rotation.z = -0.18;
    g.add(cylCore);

    for (let f = 0; f < 5; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.011, 0.17), engineFinMat);
      fin.position.set(0.052 + f * 0.005, 0.395 + f * 0.028, 0);
      fin.rotation.z = -0.18;
      g.add(fin);
    }

    [-0.17, 0.17].forEach((pz) => {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 8), tireMat);
      peg.rotation.x = Math.PI / 2;
      peg.position.set(-0.08, 0.27, pz);
      g.add(peg);

      const pillionPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), rotorMat);
      pillionPeg.rotation.x = Math.PI / 2;
      pillionPeg.position.set(-0.42, 0.32, pz * 1.05);
      g.add(pillionPeg);
    });

    // 5. Swept Chrome Exhaust Header + Muffler Canister + Heat Shield
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.13, 0.46, 0.06),
      new THREE.Vector3(0.24, 0.24, 0.12),
      new THREE.Vector3(-0.02, 0.2, 0.15),
      new THREE.Vector3(-0.22, 0.24, 0.16),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(headerCurve, 18, 0.02, 10, false), rotorMat));

    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.44, 12), rotorMat);
    muffler.rotation.z = Math.PI / 2 - 0.14;
    muffler.position.set(-0.42, 0.29, 0.17);
    g.add(muffler);

    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.02), darkSteelMat);
    heatShield.rotation.z = -0.14;
    heatShield.position.set(-0.4, 0.31, 0.21);
    g.add(heatShield);

    // 6. Twin Rear Coil-Spring Shock Absorbers
    [-0.12, 0.12].forEach((sz) => {
      const shockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.28, 8), rotorMat);
      shockRod.position.set(-0.45, 0.42, sz);
      shockRod.rotation.z = -0.35;
      g.add(shockRod);
      for (let c = 0; c < 5; c++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12), caliperMat);
        coil.rotation.x = Math.PI / 2;
        coil.rotation.y = -0.35;
        coil.position.set(-0.42 - c * 0.012, 0.36 + c * 0.03, sz);
        g.add(coil);
      }
    });

    // 7. Twin Telescopic Front Forks + Triple Clamp + Mudguards
    [-0.075, 0.075].forEach((fz) => {
      const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.64, 10), rotorMat);
      forkTube.position.set(0.45, 0.49, fz);
      forkTube.rotation.z = 0.34;
      g.add(forkTube);
    });
    const tripleClamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.18), darkSteelMat);
    tripleClamp.position.set(0.36, 0.74, 0);
    g.add(tripleClamp);

    const frontMudguard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.245, 0.245, 0.12, 14, 1, false, -0.55, Math.PI * 0.62),
      tankMat
    );
    frontMudguard.rotation.x = Math.PI / 2;
    frontMudguard.position.set(0.54, 0.22, 0);
    g.add(frontMudguard);

    const rearMudguard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.245, 0.245, 0.13, 14, 1, false, 0.35, Math.PI * 0.55),
      darkSteelMat
    );
    rearMudguard.rotation.x = Math.PI / 2;
    rearMudguard.position.set(-0.48, 0.22, 0);
    g.add(rearMudguard);

    // 8. Swept Handlebar + Grips + Levers + Digital Cluster + Reflective Mirrors
    const bHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 10), rotorMat);
    bHandle.rotation.x = Math.PI / 2;
    bHandle.position.set(0.34, 0.78, 0);
    g.add(bHandle);

    [-0.24, 0.24].forEach((gz) => {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10), tireMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.set(0.34, 0.78, gz);
      g.add(grip);

      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.01, 0.095), rotorMat);
      lever.position.set(0.37, 0.775, gz > 0 ? gz - 0.03 : gz + 0.03);
      g.add(lever);

      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.15, 6), darkSteelMat);
      stalk.position.set(0.34, 0.855, gz * 0.8);
      stalk.rotation.x = gz > 0 ? -0.32 : 0.32;
      g.add(stalk);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.064, 0.11), darkSteelMat);
      mirror.position.set(0.34, 0.93, gz * 1.03);
      g.add(mirror);

      const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.096, 0.052), mirrorGlassMat);
      mirrorGlass.rotation.y = -Math.PI / 2;
      mirrorGlass.position.set(0.326, 0.93, gz * 1.03);
      g.add(mirrorGlass);
    });

    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.13), darkSteelMat);
    cluster.position.set(0.41, 0.79, 0);
    cluster.rotation.z = -0.5;
    g.add(cluster);
    const clusterScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.044),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    clusterScreen.rotation.x = -Math.PI / 2;
    clusterScreen.rotation.y = 0.5;
    clusterScreen.position.set(0.398, 0.81, 0);
    g.add(clusterScreen);
    const clusterGlass = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.008, 0.12), lensGlassMat);
    clusterGlass.position.set(0.4, 0.813, 0);
    clusterGlass.rotation.z = -0.5;
    g.add(clusterGlass);

    // Sporty smoked motorcycle wind-visor (sisa) above headlamp & instrument cluster
    const bikeVisorBracket = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.2), darkSteelMat);
    bikeVisorBracket.position.set(0.495, 0.77, 0);
    bikeVisorBracket.rotation.z = 0.48;
    g.add(bikeVisorBracket);
    const bikeWindVisor = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.21, 0.24), visorGlassMat);
    bikeWindVisor.position.set(0.45, 0.865, 0);
    bikeWindVisor.rotation.z = 0.48;
    g.add(bikeWindVisor);

    // 9. Optical Headlight Housing + Chrome Reflector + Clear Glass Dome + Blinkers + Plate
    const hlHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.055, 0.09, 14), darkSteelMat);
    hlHousing.rotation.z = Math.PI / 2;
    hlHousing.position.set(0.51, 0.68, 0);
    g.add(hlHousing);
    const hlDish = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.036, 0.04, 14), rotorMat);
    hlDish.rotation.z = Math.PI / 2;
    hlDish.position.set(0.54, 0.68, 0);
    g.add(hlDish);
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), headlightMat);
    headlight.position.set(0.555, 0.68, 0);
    g.add(headlight);
    const bHlLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.066, 14, 12, -Math.PI * 0.5, Math.PI, 0, Math.PI),
      lensGlassMat
    );
    bHlLens.rotation.y = Math.PI / 2;
    bHlLens.position.set(0.545, 0.68, 0);
    g.add(bHlLens);

    [-0.12, 0.12].forEach((bz) => {
      const fBlink = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), blinkerMat);
      fBlink.position.set(0.49, 0.66, bz);
      g.add(fBlink);
      const rBlink = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), blinkerMat);
      rBlink.position.set(-0.68, 0.52, bz);
      g.add(rBlink);
    });

    const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.05, 0.11), tailLightMat);
    tailLight.position.set(-0.69, 0.56, 0);
    g.add(tailLight);

    const bPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.15, 0.08),
      new THREE.MeshBasicMaterial({
        map: makeLicensePlateTexture('बा ८२ प ४५१२', '#b91c1c', '#ffffff', maxAniso),
      })
    );
    bPlate.rotation.y = -Math.PI / 2;
    bPlate.position.set(-0.71, 0.44, 0);
    g.add(bPlate);

    // Spoked Y-Alloy Wheels with Slotted Brake Discs & Red Calipers
    g.add(makeWheel(-0.48, 0.22, 0, 0.22, 0.11, true));
    g.add(makeWheel(0.54, 0.22, 0, 0.22, 0.1, true));

    const npcRiderGroup = new THREE.Group();
    g.add(npcRiderGroup);
    g.userData.npcRiderGroup = npcRiderGroup;
    g.userData.vehicleKind = kind;
    g.userData.driverSeat = { x: -0.22, y: 0.65, z: 0, pose: 'bike' };

    // 10. Realistic Articulated Motorbike Rider (Visible Real Face under Flip-Up Visor Helmet)
    const riderPantsMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#0f172a', 'denim', maxAniso),
      roughness: 0.85,
    });
    const riderJacketMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#1e293b', 'leather', maxAniso),
      roughness: 0.44,
    });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.4 });

    const rPelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.09, 8, 10), riderPantsMat);
    rPelvis.rotation.x = Math.PI / 2;
    rPelvis.scale.set(0.95, 1, 0.78);
    rPelvis.position.set(-0.22, 0.65, 0);
    npcRiderGroup.add(rPelvis);

    [-1, 1].forEach((side) => {
      const zSign = side;
      const hipPt = new THREE.Vector3(-0.2, 0.65, zSign * 0.12);
      const kneePt = new THREE.Vector3(0.05, 0.57, zSign * 0.18);
      const anklePt = new THREE.Vector3(-0.08, 0.31, zSign * 0.17);
      addLimbSegment(npcRiderGroup, hipPt, kneePt, 0.062, riderPantsMat);
      addLimbSegment(npcRiderGroup, kneePt, anklePt, 0.05, riderPantsMat);

      const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), bootMat);
      kneePad.position.copy(kneePt);
      npcRiderGroup.add(kneePad);

      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.1, 6, 8), bootMat);
      boot.rotation.z = Math.PI / 2;
      boot.position.set(-0.05, 0.285, zSign * 0.17);
      npcRiderGroup.add(boot);

      // Articulated Arms gripping handlebars + gloved hands
      const shoulderPt = new THREE.Vector3(-0.08, 1.03, zSign * 0.18);
      const elbowPt = new THREE.Vector3(0.13, 0.88, zSign * 0.25);
      const wristPt = new THREE.Vector3(0.33, 0.78, zSign * 0.24);
      addLimbSegment(npcRiderGroup, shoulderPt, elbowPt, 0.048, riderJacketMat);
      addLimbSegment(npcRiderGroup, elbowPt, wristPt, 0.04, riderJacketMat);

      const shoulderArmor = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), bootMat);
      shoulderArmor.position.copy(shoulderPt);
      npcRiderGroup.add(shoulderArmor);

      const glove = new THREE.Mesh(new THREE.CapsuleGeometry(0.029, 0.044, 6, 8), bootMat);
      glove.rotation.x = Math.PI / 2;
      glove.position.copy(wristPt);
      npcRiderGroup.add(glove);
    });

    const riderTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.32, 8, 12), riderJacketMat);
    riderTorso.position.set(-0.14, 0.89, 0);
    riderTorso.rotation.z = -0.34;
    npcRiderGroup.add(riderTorso);

    // Jacket collar + zipper + belt
    const rZipper = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.32, 0.014), rotorMat);
    rZipper.position.set(-0.015, 0.9, 0);
    rZipper.rotation.z = -0.34;
    npcRiderGroup.add(rZipper);

    const rBelt = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.015, 8, 16), bootMat);
    rBelt.rotation.x = Math.PI / 2;
    rBelt.rotation.y = -0.34;
    rBelt.position.set(-0.19, 0.74, 0);
    npcRiderGroup.add(rBelt);

    const rCollar = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.018, 8, 14), bootMat);
    rCollar.rotation.x = Math.PI / 2;
    rCollar.position.set(-0.04, 1.11, 0);
    npcRiderGroup.add(rCollar);

    // Real Nepali Rider Face inside Flip-Up Helmet with raised clear-smoked visor
    const mRiderHead = makeRealisticHead('#d4946b', {
      stubble: true,
      mood: 'calm',
      hairHex: 0x18181b,
    });
    mRiderHead.position.set(0.01, 1.255, 0);
    npcRiderGroup.add(mRiderHead);

    const bikeHelmet = createDetailedHelmetMesh(
      {
        style: 'full_face',
        shellHex: '#dc2626',
        accentHex: '#facc15',
        visorOpen: true,
        scale: 1.0,
      },
      maxAniso
    );
    bikeHelmet.position.set(0.006, 1.255, 0);
    bikeHelmet.rotation.y = Math.PI / 2;
    npcRiderGroup.add(bikeHelmet);

    // 11. Authentic Nepali Pillion Passenger seated behind rider holding grab rail / shoulder
    const pJacketMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#0f766e', 'puffer', maxAniso),
      roughness: 0.62,
    });
    const pPantsMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#334155', 'denim', maxAniso),
      roughness: 0.86,
    });
    const pPelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.08, 6, 8), pPantsMat);
    pPelvis.rotation.x = Math.PI / 2;
    pPelvis.scale.set(0.92, 1, 0.76);
    pPelvis.position.set(-0.47, 0.7, 0);
    npcRiderGroup.add(pPelvis);

    [-1, 1].forEach((side) => {
      const zSign = side;
      const pHip = new THREE.Vector3(-0.46, 0.7, zSign * 0.11);
      const pKnee = new THREE.Vector3(-0.27, 0.59, zSign * 0.185);
      const pAnkle = new THREE.Vector3(-0.42, 0.35, zSign * 0.175);
      addLimbSegment(npcRiderGroup, pHip, pKnee, 0.058, pPantsMat);
      addLimbSegment(npcRiderGroup, pKnee, pAnkle, 0.048, pPantsMat);

      const pBoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.09, 6, 8), bootMat);
      pBoot.rotation.z = Math.PI / 2;
      pBoot.position.set(-0.4, 0.33, zSign * 0.175);
      npcRiderGroup.add(pBoot);

      // Pillion arms holding onto rider's waist / jacket
      const pShoulder = new THREE.Vector3(-0.44, 1.07, zSign * 0.16);
      const pElbow = new THREE.Vector3(-0.34, 0.92, zSign * 0.2);
      const pHand = new THREE.Vector3(-0.22, 0.82, zSign * 0.14);
      addLimbSegment(npcRiderGroup, pShoulder, pElbow, 0.044, pJacketMat);
      addLimbSegment(npcRiderGroup, pElbow, pHand, 0.036, pJacketMat);
    });

    const pTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.28, 8, 10), pJacketMat);
    pTorso.position.set(-0.46, 0.94, 0);
    pTorso.rotation.z = -0.15;
    npcRiderGroup.add(pTorso);

    const pBackpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.25, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82 })
    );
    pBackpack.position.set(-0.59, 0.96, 0);
    pBackpack.rotation.z = -0.15;
    npcRiderGroup.add(pBackpack);

    const pHead = makeRealisticHead('#e0b38d', { mood: 'happy', hairHex: 0x18181b, scale: 0.95 });
    pHead.position.set(-0.42, 1.29, 0);
    npcRiderGroup.add(pHead);

    const pHelmet = createDetailedHelmetMesh(
      {
        style: 'open_face',
        shellHex: '#eab308',
        accentHex: '#0f172a',
        visorOpen: true,
        scale: 0.95,
      },
      maxAniso
    );
    pHelmet.position.set(-0.422, 1.29, 0);
    pHelmet.rotation.y = Math.PI / 2;
    npcRiderGroup.add(pHelmet);

    return finalizeVehicleScale(1.28);
  }

  if (kind === 'safa_tempo') {
    g.add(createContactShadow(1.08, 0.64, 0.56));
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.28,
    });
    const blueMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.26,
    });

    // Lower body chassis + open window cabin posts + roof (so interior, driver & passengers show through!)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.56, 0.98), whiteMat);
    lowerBody.position.set(0.02, 0.56, 0);
    g.add(lowerBody);

    const frontNoseShape = new THREE.Shape();
    frontNoseShape.moveTo(0.45, 0.28);
    frontNoseShape.lineTo(0.95, 0.28);
    frontNoseShape.lineTo(0.97, 0.64);
    frontNoseShape.lineTo(0.64, 0.84);
    frontNoseShape.lineTo(0.45, 0.84);
    const frontNoseGeo = new THREE.ExtrudeGeometry(frontNoseShape, {
      depth: 0.94,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    frontNoseGeo.translate(0, 0, -0.47);
    g.add(new THREE.Mesh(frontNoseGeo, whiteMat));

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 1.0), whiteMat);
    roof.position.set(-0.19, 1.56, 0);
    g.add(roof);

    // Interior facing side benches + overhead stainless grab pole
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.75 });
    [-0.36, 0.36].forEach((bz) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.1, 0.22), benchMat);
      bench.position.set(-0.34, 0.76, bz);
      g.add(bench);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.05), benchMat);
      backrest.position.set(-0.34, 0.9, bz > 0 ? 0.45 : -0.45);
      g.add(backrest);
    });
    const grabPole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.02, 8), rotorMat);
    grabPole.rotation.z = Math.PI / 2;
    grabPole.position.set(-0.34, 1.46, 0);
    g.add(grabPole);

    // Semi-transparent side & rear cabin window glass + rubber gaskets + sliding glass rails
    const tWindowGlass = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.68, 0.985), glassMat);
    tWindowGlass.position.set(-0.2, 1.18, 0);
    g.add(tWindowGlass);

    const tRearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.56, 0.78), glassMat);
    tRearGlass.position.set(-0.89, 1.21, 0);
    g.add(tRearGlass);
    const tRearTrimTop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.86), darkSteelMat);
    tRearTrimTop.position.set(-0.89, 1.5, 0);
    g.add(tRearTrimTop);
    const tRearTrimBot = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.86), darkSteelMat);
    tRearTrimBot.position.set(-0.89, 0.92, 0);
    g.add(tRearTrimBot);

    [-0.488, 0.488].forEach((sz) => {
      const sideSliderBar = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.024, 0.018), rotorMat);
      sideSliderBar.position.set(-0.2, 1.22, sz);
      g.add(sideSliderBar);
      const topGasket = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.028, 0.028), darkSteelMat);
      topGasket.position.set(-0.2, 1.515, sz);
      g.add(topGasket);
      const botGasket = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.028, 0.028), darkSteelMat);
      botGasket.position.set(-0.2, 0.845, sz);
      g.add(botGasket);
    });

    [-0.87, -0.46, -0.02, 0.48].forEach((px) => {
      [-0.475, 0.475].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.7, 0.05), whiteMat);
        post.position.set(px, 1.18, pz);
        g.add(post);
      });
    });

    const npcRiderGroup = new THREE.Group();
    g.add(npcRiderGroup);
    g.userData.npcRiderGroup = npcRiderGroup;
    g.userData.vehicleKind = kind;
    g.userData.driverSeat = { x: 0.26, y: 0.82, z: 0.04, pose: 'tempo' };

    // Realistic Safa Tempo Driver with real face, Dhaka topi & hands on tiller bar
    const tDriverJacket = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#0f766e', 'formal', maxAniso),
      roughness: 0.78,
    });
    const tDriverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 6, 8), tDriverJacket);
    tDriverTorso.position.set(0.32, 0.94, 0.04);
    npcRiderGroup.add(tDriverTorso);

    const tDriverHead = makeRealisticHead('#df9f79', {
      mustache: false,
      tika: true,
      tikaStyle: 'tilak',
      mood: 'calm',
      hairHex: 0x18181b,
      scale: 0.76,
    });
    tDriverHead.position.set(0.34, 1.14, 0.04);
    npcRiderGroup.add(tDriverHead);

    const driverTopi = createNepaliTopiMesh('slate', maxAniso);
    driverTopi.scale.setScalar(0.6);
    driverTopi.rotation.y = Math.PI / 2;
    driverTopi.position.set(0.32, 1.22, 0.04);
    npcRiderGroup.add(driverTopi);

    const tillerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.34, 8), darkSteelMat);
    tillerStem.position.set(0.55, 0.94, 0.04);
    tillerStem.rotation.z = 0.35;
    g.add(tillerStem);
    const tillerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 8), darkSteelMat);
    tillerBar.rotation.x = Math.PI / 2;
    tillerBar.position.set(0.49, 1.08, 0.04);
    g.add(tillerBar);

    [-1, 1].forEach((side) => {
      addLimbSegment(
        npcRiderGroup,
        new THREE.Vector3(0.33, 1.04, 0.04 + side * 0.11),
        new THREE.Vector3(0.49, 1.08, 0.04 + side * 0.16),
        0.028,
        tDriverJacket
      );
    });

    // Seated Nepali Passengers visible inside through clear side windows
    const tempoPaxSpecs: { x: number; z: number; rotY: number; shirt: string; skin: string }[] = [
      { x: -0.58, z: 0.35, rotY: Math.PI / 2, shirt: '#be185d', skin: '#dca782' },
      { x: -0.2, z: -0.35, rotY: -Math.PI / 2, shirt: '#1d4ed8', skin: '#d4946b' },
      { x: -0.62, z: -0.35, rotY: -Math.PI / 2, shirt: '#d97706', skin: '#e0b38d' },
    ];
    tempoPaxSpecs.forEach((pax) => {
      const pMat = new THREE.MeshStandardMaterial({ color: pax.shirt, roughness: 0.8 });
      const pTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.17, 6, 8), pMat);
      pTorso.position.set(pax.x, 0.93, pax.z);
      g.add(pTorso);
      const pHead = makeRealisticHead(pax.skin, { mood: 'calm', hairHex: 0x18181b, scale: 0.72 });
      pHead.rotation.y = pax.rotY;
      pHead.position.set(pax.x, 1.11, pax.z);
      g.add(pHead);
    });

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.68, 0.88), glassMat);
    windshield.position.set(0.58, 1.18, 0);
    windshield.rotation.z = 0.26;
    g.add(windshield);
    // Windshield rubber perimeter frame + top/bottom seals
    const wsTopSeal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.94), darkSteelMat);
    wsTopSeal.position.set(0.495, 1.505, 0);
    wsTopSeal.rotation.z = 0.26;
    g.add(wsTopSeal);
    const wsBotSeal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.94), darkSteelMat);
    wsBotSeal.position.set(0.665, 0.855, 0);
    wsBotSeal.rotation.z = 0.26;
    g.add(wsBotSeal);

    const tWiper = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.36, 0.015), darkSteelMat);
    tWiper.position.set(0.62, 1.08, 0.05);
    tWiper.rotation.z = 0.26;
    tWiper.rotation.x = 0.3;
    g.add(tWiper);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 1.015), blueMat);
    stripe.position.set(0.02, 0.52, 0);
    g.add(stripe);

    const signTex = makeSignTexture('सफा टेम्पो', '#0284c7', '#ffffff', maxAniso);
    const sideSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.22),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sideSign.position.set(-0.15, 0.52, 0.515);
    g.add(sideSign);

    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.07, 0.82), rimMat);
    rack.position.set(-0.2, 1.63, 0);
    g.add(rack);

    // Side mirrors with reflective silver glass + chrome headlight reflector + blinkers + plate
    [-0.52, 0.52].forEach((mz) => {
      const mArm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), darkSteelMat);
      mArm.rotation.x = Math.PI / 2;
      mArm.position.set(0.54, 0.94, mz);
      g.add(mArm);
      const mBox = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.11, 0.062), darkSteelMat);
      mBox.position.set(0.55, 0.94, mz * 1.12);
      g.add(mBox);
      const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.094), mirrorGlassMat);
      mGlass.rotation.y = -Math.PI / 2;
      mGlass.position.set(0.534, 0.94, mz * 1.12);
      g.add(mGlass);

      const tBlink = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), blinkerMat);
      tBlink.position.set(0.97, 0.5, mz * 0.72);
      g.add(tBlink);
    });

    const tHlRing = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 12), rotorMat);
    tHlRing.rotation.z = Math.PI / 2;
    tHlRing.position.set(0.98, 0.52, 0);
    g.add(tHlRing);

    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), headlightMat);
    headlight.position.set(1.0, 0.52, 0);
    g.add(headlight);
    const tHlLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 12, 10, -Math.PI * 0.5, Math.PI, 0, Math.PI),
      lensGlassMat
    );
    tHlLens.rotation.y = Math.PI / 2;
    tHlLens.position.set(0.99, 0.52, 0);
    g.add(tHlLens);

    const tPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.085),
      new THREE.MeshBasicMaterial({
        map: makeLicensePlateTexture('बा १ ज ५४८२', '#0f172a', '#ffffff', maxAniso),
      })
    );
    tPlate.rotation.y = Math.PI / 2;
    tPlate.position.set(1.01, 0.36, 0);
    g.add(tPlate);

    const rearStep = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.58), darkSteelMat);
    rearStep.position.set(-0.98, 0.25, 0);
    g.add(rearStep);

    g.add(makeWheel(0.74, 0.21, 0, 0.21, 0.14, true));
    g.add(makeWheel(-0.56, 0.21, 0.46, 0.21, 0.14, false));
    g.add(makeWheel(-0.56, 0.21, -0.46, 0.21, 0.14, false));

    return finalizeVehicleScale(1.32);
  }

  if (kind === 'car') {
    // ============================================================================
    // ULTRA-DETAILED NEPALI SPORTS SEDAN (Sculpted Hood, Sunroof, DRLs, Cabin)
    // ============================================================================
    g.add(createContactShadow(1.42, 0.74, 0.58));

    const carPaintMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c, // Deep metallic crimson-ruby Kathmandu sedan paint
      roughness: 0.16,
      metalness: 0.42,
    });
    const bumperTrimMat = new THREE.MeshStandardMaterial({
      color: 0x141418,
      roughness: 0.82,
      metalness: 0.1,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.12,
      metalness: 0.96,
    });
    const leatherSeatMat = new THREE.MeshStandardMaterial({
      color: 0x26211f,
      roughness: 0.72,
    });
    const seatStitchMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.6,
    });
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0x171e2b,
      roughness: 0.68,
    });
    const drlMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.0,
    });

    // 1. Sculpted Lower Sedan Silhouette via ExtrudeGeometry (curved hood, beltline, rear deck)
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-1.19, 0.23);
    bodyShape.lineTo(1.17, 0.23);
    bodyShape.lineTo(1.23, 0.42);
    bodyShape.quadraticCurveTo(1.25, 0.58, 1.07, 0.64);
    bodyShape.lineTo(0.46, 0.73);
    bodyShape.lineTo(-0.78, 0.74);
    bodyShape.lineTo(-1.15, 0.69);
    bodyShape.lineTo(-1.23, 0.46);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.04,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.032,
      bevelSegments: 3,
    });
    bodyGeo.translate(0, 0, -0.52);
    g.add(new THREE.Mesh(bodyGeo, carPaintMat));

    // Sculpted Hood Power-Dome + Cowl Vent + Hood Shutline Seams
    const hoodDome = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.54), carPaintMat);
    hoodDome.position.set(0.8, 0.68, 0);
    hoodDome.rotation.z = -0.14;
    g.add(hoodDome);
    const cowlVent = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.86), bumperTrimMat);
    cowlVent.position.set(0.51, 0.73, 0);
    cowlVent.rotation.z = -0.1;
    g.add(cowlVent);

    // Front Aero Splitter, Canards, Lower Mesh Intake & Rear Diffuser with Fins
    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 1.12), bumperTrimMat);
    frontSplitter.position.set(1.19, 0.21, 0);
    g.add(frontSplitter);
    const frontLowerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.68), bumperTrimMat);
    frontLowerIntake.position.set(1.22, 0.29, 0);
    g.add(frontLowerIntake);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 1.1), bumperTrimMat);
    rearBumper.position.set(-1.18, 0.28, 0);
    g.add(rearBumper);
    [-0.24, -0.08, 0.08, 0.24].forEach((dfz) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.018), bumperTrimMat);
      fin.position.set(-1.22, 0.23, dfz);
      g.add(fin);
    });

    // Side Aero Skirts, Layered Body-Colored Fender Flares, Beltline Chrome Trim & Door Handles
    [-1, 1].forEach((side) => {
      const sz = side * 0.545;
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.075, 0.075), bumperTrimMat);
      skirt.position.set(0, 0.235, sz);
      g.add(skirt);
      const skirtBlade = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.03), chromeMat);
      skirtBlade.position.set(0, 0.275, sz + side * 0.015);
      g.add(skirtBlade);

      [0.75, -0.75].forEach((wx) => {
        const archOuter = new THREE.Mesh(
          new THREE.TorusGeometry(0.295, 0.032, 8, 16, Math.PI),
          carPaintMat
        );
        archOuter.position.set(wx, 0.26, side * 0.545);
        g.add(archOuter);

        const archInner = new THREE.Mesh(
          new THREE.TorusGeometry(0.272, 0.022, 6, 14, Math.PI),
          bumperTrimMat
        );
        archInner.position.set(wx, 0.26, side * 0.555);
        g.add(archInner);
      });

      // Side fender vent trim behind front wheel
      const fenderVent = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.018), bumperTrimMat);
      fenderVent.position.set(0.42, 0.56, side * 0.562);
      g.add(fenderVent);
      const ventChrome = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.014, 0.022), chromeMat);
      ventChrome.position.set(0.42, 0.56, side * 0.565);
      g.add(ventChrome);

      // Door gap crease, chrome window beltline trim & sculpted door handles
      const doorLine = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.014, 0.018), bumperTrimMat);
      doorLine.position.set(-0.04, 0.51, side * 0.56);
      g.add(doorLine);

      const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.018, 0.022), chromeMat);
      beltTrim.position.set(-0.16, 0.735, side * 0.546);
      g.add(beltTrim);

      [0.16, -0.32].forEach((hx) => {
        const handleBase = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.024), carPaintMat);
        handleBase.position.set(hx, 0.64, side * 0.564);
        g.add(handleBase);
        const handleChrome = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.028), chromeMat);
        handleChrome.position.set(hx, 0.645, side * 0.568);
        g.add(handleChrome);
      });
    });

    // Fuel filler flap on rear left quarter panel
    const fuelDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.014, 12), bumperTrimMat);
    fuelDoor.rotation.x = Math.PI / 2;
    fuelDoor.position.set(-0.92, 0.6, -0.558);
    g.add(fuelDoor);

    // Sculpted Rear Trunk Lip Spoiler + High-Mount Center LED Stop Bar
    const spoilerDeck = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.036, 1.04), carPaintMat);
    spoilerDeck.position.set(-1.14, 0.725, 0);
    spoilerDeck.rotation.z = -0.2;
    g.add(spoilerDeck);
    const thirdBrake = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.32), tailLightMat);
    thirdBrake.position.set(-1.21, 0.74, 0);
    g.add(thirdBrake);

    // 2. Detailed Open-Interior Cabin (Multi-Tier Dash, Infotainment, Console, Bolstered Seats)
    const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 0.96), dashMat);
    cabinFloor.position.set(-0.12, 0.45, 0);
    g.add(cabinFloor);

    const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.16), dashMat);
    centerConsole.position.set(-0.02, 0.53, 0);
    g.add(centerConsole);

    const shifterBoot = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.08, 8), leatherSeatMat);
    shifterBoot.position.set(0.08, 0.64, 0);
    g.add(shifterBoot);
    const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), chromeMat);
    shiftKnob.position.set(0.08, 0.69, 0);
    g.add(shiftKnob);

    const dashboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.94), dashMat);
    dashboard.position.set(0.35, 0.68, 0);
    g.add(dashboard);

    const gaugeGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 0.075),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    gaugeGlow.rotation.y = -Math.PI / 2;
    gaugeGlow.position.set(0.208, 0.76, -0.24);
    g.add(gaugeGlow);

    const infoScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.09),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    infoScreen.rotation.y = -Math.PI / 2;
    infoScreen.position.set(0.206, 0.78, 0);
    g.add(infoScreen);

    // Steering wheel column + leather 3-spoke rim on right-hand drive (z = -0.24)
    const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8), darkSteelMat);
    steerCol.rotation.z = 0.72;
    steerCol.position.set(0.28, 0.74, -0.24);
    g.add(steerCol);
    const carSteering = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.016, 8, 18), darkSteelMat);
    carSteering.rotation.y = Math.PI / 2;
    carSteering.rotation.x = 0.52;
    carSteering.position.set(0.21, 0.8, -0.24);
    g.add(carSteering);

    // Sculpted bolstered front sport seats + rear bench
    [-0.24, 0.24].forEach((sz) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.09, 0.34), leatherSeatMat);
      base.position.set(0.02, 0.51, sz);
      g.add(base);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.39, 0.32), leatherSeatMat);
      back.position.set(-0.12, 0.7, sz);
      back.rotation.z = 0.14;
      g.add(back);
      const stitchStripe = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.32, 0.06), seatStitchMat);
      stitchStripe.position.set(-0.115, 0.7, sz);
      stitchStripe.rotation.z = 0.14;
      g.add(stitchStripe);
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.11, 0.16), leatherSeatMat);
      headrest.position.set(-0.15, 0.935, sz);
      g.add(headrest);
    });
    const rearBench = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.1, 0.88), leatherSeatMat);
    rearBench.position.set(-0.46, 0.52, 0);
    g.add(rearBench);
    const rearBack = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.88), leatherSeatMat);
    rearBack.position.set(-0.62, 0.7, 0);
    rearBack.rotation.z = 0.18;
    g.add(rearBack);

    // Cabin Roof Panel + Panoramic Smoked Sunroof + Shark-Fin Antenna
    const carRoof = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.89), carPaintMat);
    carRoof.position.set(-0.18, 1.16, 0);
    g.add(carRoof);

    const sunroofFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.015, 0.62), bumperTrimMat);
    sunroofFrame.position.set(-0.14, 1.186, 0);
    g.add(sunroofFrame);
    const sunroofGlass = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.018, 0.56), visorGlassMat);
    sunroofGlass.position.set(-0.14, 1.188, 0);
    g.add(sunroofGlass);

    const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), bumperTrimMat);
    antenna.position.set(-0.54, 1.22, 0);
    antenna.rotation.z = 0.3;
    g.add(antenna);

    [-0.44, 0.44].forEach((pz) => {
      addLimbSegment(
        g,
        new THREE.Vector3(0.45, 0.72, pz),
        new THREE.Vector3(0.24, 1.15, pz * 0.96),
        0.026,
        bumperTrimMat
      );
      addLimbSegment(
        g,
        new THREE.Vector3(-0.16, 0.72, pz),
        new THREE.Vector3(-0.16, 1.15, pz * 0.96),
        0.025,
        bumperTrimMat
      );
      addLimbSegment(
        g,
        new THREE.Vector3(-0.82, 0.72, pz),
        new THREE.Vector3(-0.6, 1.15, pz * 0.96),
        0.03,
        carPaintMat
      );
    });

    // Flush-Fitted Sloped Front & Rear Windshields + Interior Mirror Glass + Framed Side Cabin Glass
    const carWindshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.48, 0.855),
      visorGlassMat
    );
    carWindshield.position.set(0.345, 0.935, 0);
    carWindshield.rotation.z = 0.454;
    g.add(carWindshield);
    // Front windshield black rubber perimeter seal
    const wsTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.88), bumperTrimMat);
    wsTopTrim.position.set(0.245, 1.145, 0);
    wsTopTrim.rotation.z = 0.454;
    g.add(wsTopTrim);
    const wsBotTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.88), bumperTrimMat);
    wsBotTrim.position.set(0.445, 0.725, 0);
    wsBotTrim.rotation.z = 0.454;
    g.add(wsBotTrim);

    const interiorMirror = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.14), bumperTrimMat);
    interiorMirror.position.set(0.2, 1.07, 0);
    g.add(interiorMirror);
    const interiorMirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.125, 0.036),
      mirrorGlassMat
    );
    interiorMirrorGlass.rotation.y = -Math.PI / 2;
    interiorMirrorGlass.position.set(0.186, 1.07, 0);
    g.add(interiorMirrorGlass);

    const carRearGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.485, 0.845),
      visorGlassMat
    );
    carRearGlass.position.set(-0.71, 0.935, 0);
    carRearGlass.rotation.z = -0.473;
    g.add(carRearGlass);
    const rwTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.87), bumperTrimMat);
    rwTopTrim.position.set(-0.605, 1.145, 0);
    rwTopTrim.rotation.z = -0.473;
    g.add(rwTopTrim);
    const rwBotTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.87), bumperTrimMat);
    rwBotTrim.position.set(-0.815, 0.725, 0);
    rwBotTrim.rotation.z = -0.473;
    g.add(rwBotTrim);

    const sideWinShape = new THREE.Shape();
    sideWinShape.moveTo(-0.8, 0.73);
    sideWinShape.lineTo(0.43, 0.73);
    sideWinShape.lineTo(0.23, 1.145);
    sideWinShape.lineTo(-0.59, 1.145);
    sideWinShape.closePath();
    const sideWinGeo = new THREE.ExtrudeGeometry(sideWinShape, {
      depth: 0.012,
      bevelEnabled: false,
    });
    sideWinGeo.translate(0, 0, -0.006);
    [-0.432, 0.432].forEach((gz) => {
      const sideWindow = new THREE.Mesh(sideWinGeo, glassMat);
      sideWindow.position.set(0, 0, gz);
      sideWindow.rotation.x = gz > 0 ? -0.042 : 0.042;
      g.add(sideWindow);

      // Black rubber window sill + top trim + B-pillar & rear quarter window divider bars
      const sideSill = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.022, 0.024), bumperTrimMat);
      sideSill.position.set(-0.18, 0.732, gz * 1.03);
      g.add(sideSill);
      const sideHeader = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.024, 0.024), bumperTrimMat);
      sideHeader.position.set(-0.18, 1.148, gz * 0.99);
      g.add(sideHeader);
      const bPillarBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.026), bumperTrimMat);
      bPillarBar.position.set(-0.16, 0.94, gz * 1.01);
      g.add(bPillarBar);
      const qtrBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.43, 0.024), bumperTrimMat);
      qtrBar.position.set(-0.58, 0.94, gz * 1.01);
      qtrBar.rotation.z = -0.22;
      g.add(qtrBar);
    });

    [-0.14, 0.16].forEach((wz) => {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.24, 0.014), darkSteelMat);
      wiper.position.set(0.425, 0.765, wz);
      wiper.rotation.z = 0.454;
      wiper.rotation.x = 0.28;
      g.add(wiper);
    });

    // 3. Aero Wing Mirrors with LED Turn Strip & Reflective Silver Glass
    [-0.56, 0.56].forEach((mz) => {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.09), bumperTrimMat);
      stalk.position.set(0.28, 0.74, mz);
      g.add(stalk);
      const casing = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.084, 0.132), carPaintMat);
      casing.position.set(0.28, 0.75, mz * 1.08);
      g.add(casing);
      const mirrorBlink = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.014, 0.085), blinkerMat);
      mirrorBlink.position.set(0.312, 0.75, mz * 1.08);
      g.add(mirrorBlink);
      const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.108, 0.068), mirrorGlassMat);
      mGlass.rotation.y = -Math.PI / 2;
      mGlass.position.set(0.247, 0.75, mz * 1.08);
      g.add(mGlass);
    });

    // 4. Chrome Surround Radiator Grille + Twin LED Projectors + Signature DRL Strips + Dual Exhausts
    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.22, 0.54), chromeMat);
    grilleFrame.position.set(1.208, 0.44, 0);
    g.add(grilleFrame);
    const grilleBox = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.19, 0.5), bumperTrimMat);
    grilleBox.position.set(1.21, 0.44, 0);
    g.add(grilleBox);
    [0.39, 0.44, 0.49].forEach((gy) => {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.015, 0.47), chromeMat);
      slat.position.set(1.215, gy, 0);
      g.add(slat);
    });
    const emblemRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 14), chromeMat);
    emblemRing.rotation.y = Math.PI / 2;
    emblemRing.position.set(1.248, 0.45, 0);
    g.add(emblemRing);

    [-0.39, 0.39].forEach((hz) => {
      const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.22), darkSteelMat);
      hlHousing.position.set(1.19, 0.535, hz);
      g.add(hlHousing);

      // Twin LED projector bulbs inside each headlamp housing
      [-0.045, 0.045].forEach((pOff) => {
        const projector = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), headlightMat);
        projector.position.set(1.215, 0.54, hz + pOff);
        g.add(projector);
      });

      // Signature glowing LED DRL eyebrow strip
      const drlBar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.016, 0.2), drlMat);
      drlBar.position.set(1.224, 0.49, hz);
      g.add(drlBar);

      const cLens = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.1, 0.21), lensGlassMat);
      cLens.position.set(1.228, 0.535, hz);
      g.add(cLens);

      const ind = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.036, 0.065), blinkerMat);
      ind.position.set(1.22, 0.52, hz * 1.18);
      g.add(ind);

      const fogBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 12), bumperTrimMat);
      fogBezel.rotation.z = Math.PI / 2;
      fogBezel.position.set(1.205, 0.305, hz * 1.04);
      g.add(fogBezel);
      const fog = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), headlightMat);
      fog.position.set(1.216, 0.305, hz * 1.04);
      g.add(fog);

      // Multi-element LED Taillights (Red brake strip + Amber turn + White reverse slit)
      const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.26), darkSteelMat);
      tailHousing.position.set(-1.205, 0.56, hz * 0.94);
      g.add(tailHousing);
      const tailRed = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.075, 0.24), tailLightMat);
      tailRed.position.set(-1.216, 0.57, hz * 0.94);
      g.add(tailRed);
      const tailRev = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.14), drlMat);
      tailRev.position.set(-1.216, 0.52, hz * 0.9);
      g.add(tailRev);

      // Twin Dual-Bore Chrome Exhaust Tips
      [-0.04, 0.04].forEach((exOff) => {
        const exhaust = new THREE.Mesh(
          new THREE.CylinderGeometry(0.026, 0.026, 0.09, 10),
          chromeMat
        );
        exhaust.rotation.z = Math.PI / 2;
        exhaust.position.set(-1.22, 0.215, hz * 0.78 + exOff);
        g.add(exhaust);
        const bore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.019, 0.019, 0.02, 8),
          bumperTrimMat
        );
        bore.rotation.z = Math.PI / 2;
        bore.position.set(-1.26, 0.215, hz * 0.78 + exOff);
        g.add(bore);
      });
    });

    // 5. Embossed Nepali Private Car Number Plates (बा १८ च २०२४) Front & Rear
    const plateTex = makeLicensePlateTexture('बा १८ च २०२४', '#b91c1c', '#ffffff', maxAniso);
    const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
    const plateFront = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.09), plateMat);
    plateFront.rotation.y = Math.PI / 2;
    plateFront.position.set(1.266, 0.33, 0);
    g.add(plateFront);

    const plateRear = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.09), plateMat);
    plateRear.rotation.y = -Math.PI / 2;
    plateRear.position.set(-1.265, 0.44, 0);
    g.add(plateRear);

    // 6. NPC Driver Seated Inside Cabin Behind Steering Wheel
    const npcRiderGroup = new THREE.Group();
    g.add(npcRiderGroup);
    g.userData.npcRiderGroup = npcRiderGroup;
    g.userData.vehicleKind = kind;
    g.userData.driverSeat = { x: 0.02, y: 0.76, z: -0.24, pose: 'car' };

    const cDriverCoat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#1e293b', 'formal', maxAniso),
      roughness: 0.72,
    });
    const cDriverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.18, 6, 8), cDriverCoat);
    cDriverTorso.position.set(0.01, 0.72, -0.24);
    npcRiderGroup.add(cDriverTorso);

    const cDriverHead = makeRealisticHead('#df9f79', {
      mustache: false,
      tika: true,
      tikaStyle: 'tilak',
      mood: 'calm',
      hairHex: 0x18181b,
      scale: 0.72,
    });
    cDriverHead.position.set(0.02, 0.91, -0.24);
    npcRiderGroup.add(cDriverHead);

    const cDriverTopi = createNepaliTopiMesh('slate', maxAniso);
    cDriverTopi.scale.setScalar(0.58);
    cDriverTopi.rotation.y = Math.PI / 2;
    cDriverTopi.position.set(0.01, 0.99, -0.24);
    npcRiderGroup.add(cDriverTopi);

    [-1, 1].forEach((side) => {
      addLimbSegment(
        npcRiderGroup,
        new THREE.Vector3(0.03, 0.81, -0.24 + side * 0.1),
        new THREE.Vector3(0.2, 0.8, -0.24 + side * 0.082),
        0.025,
        cDriverCoat
      );
    });

    // 7. Four Machined Alloy Wheels with Slotted Brake Discs & Red Calipers
    [
      [-0.75, 0.525],
      [0.75, 0.525],
      [-0.75, -0.525],
      [0.75, -0.525],
    ].forEach(([wx, wz]) => {
      g.add(makeWheel(wx, 0.26, wz, 0.26, 0.165, true));
    });

    return finalizeVehicleScale(1.38);
  }

  if (kind === 'police_car') {
    // ============================================================================
    // ULTRA-DETAILED NEPAL POLICE INTERCEPTOR CRUISER (नेपाल प्रहरी · POLICE 100)
    // ============================================================================
    g.add(createContactShadow(1.48, 0.78, 0.6));

    const policeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.16,
      metalness: 0.18,
    });
    const policeNavyMat = new THREE.MeshStandardMaterial({
      color: 0x172554,
      roughness: 0.18,
      metalness: 0.38,
    });
    const policeRedAccentMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.34,
    });
    const bumperTrimMat = new THREE.MeshStandardMaterial({
      color: 0x141418,
      roughness: 0.78,
      metalness: 0.25,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.12,
      metalness: 0.96,
    });
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0x171e2b,
      roughness: 0.68,
    });
    const leatherSeatMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.7,
    });
    const drlMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.0,
    });
    const policeRedLampMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 2.4,
      roughness: 0.15,
    });
    const policeBlueLampMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 2.4,
      roughness: 0.15,
    });
    const policeWhiteLampMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    g.userData.policeRedMat = policeRedLampMat;
    g.userData.policeBlueMat = policeBlueLampMat;
    g.userData.policeWhiteMat = policeWhiteLampMat;

    // 1. Sculpted Cruiser Chassis (Two-Tone White Doors + Deep Police Navy Trim)
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-1.22, 0.24);
    bodyShape.lineTo(1.2, 0.24);
    bodyShape.lineTo(1.26, 0.44);
    bodyShape.quadraticCurveTo(1.28, 0.6, 1.09, 0.67);
    bodyShape.lineTo(0.47, 0.76);
    bodyShape.lineTo(-0.8, 0.77);
    bodyShape.lineTo(-1.18, 0.71);
    bodyShape.lineTo(-1.26, 0.47);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.08,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.032,
      bevelSegments: 3,
    });
    bodyGeo.translate(0, 0, -0.54);
    g.add(new THREE.Mesh(bodyGeo, policeWhiteMat));

    // Police Navy Hood + Trunk Lid Panels + Side Cruiser Stripes + Decals
    const navyHood = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.055, 0.98), policeNavyMat);
    navyHood.position.set(0.84, 0.69, 0);
    navyHood.rotation.z = -0.14;
    g.add(navyHood);

    const navyTrunk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.98), policeNavyMat);
    navyTrunk.position.set(-1.0, 0.735, 0);
    navyTrunk.rotation.z = 0.08;
    g.add(navyTrunk);

    const hoodBadgeTex = makeSignTexture('NEPAL POLICE · 100', '#172554', '#facc15', maxAniso);
    const hoodDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.28),
      new THREE.MeshBasicMaterial({ map: hoodBadgeTex })
    );
    hoodDecal.rotation.x = -Math.PI / 2;
    hoodDecal.rotation.z = -Math.PI / 2;
    hoodDecal.position.set(0.85, 0.725, 0);
    g.add(hoodDecal);

    const doorBadgeTex = makeSignTexture('नेपाल प्रहरी · POLICE 100', '#1e3a8a', '#ffffff', maxAniso);
    [-1, 1].forEach((side) => {
      const sz = side * 0.566;
      const navySill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.06), policeNavyMat);
      navySill.position.set(0, 0.29, sz);
      g.add(navySill);

      const redStripe = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.055, 0.024), policeRedAccentMat);
      redStripe.position.set(-0.02, 0.52, sz + side * 0.01);
      g.add(redStripe);

      const blueStripe = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.042, 0.024), policeNavyMat);
      blueStripe.position.set(-0.02, 0.465, sz + side * 0.01);
      g.add(blueStripe);

      const sidePlacard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.17),
        new THREE.MeshBasicMaterial({ map: doorBadgeTex })
      );
      sidePlacard.rotation.y = side > 0 ? 0 : Math.PI;
      sidePlacard.position.set(-0.04, 0.625, sz + side * 0.022);
      g.add(sidePlacard);

      [0.77, -0.77].forEach((wx) => {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(0.3, 0.032, 8, 16, Math.PI),
          policeNavyMat
        );
        arch.position.set(wx, 0.27, side * 0.562);
        g.add(arch);
      });
    });

    // Heavy Tubular Steel Front Ramming Push-Bar / Bullbar + Twin Pursuit Spotlights
    const pushBarMain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.72), bumperTrimMat);
    pushBarMain.position.set(1.31, 0.42, 0);
    g.add(pushBarMain);
    [-0.22, 0.22].forEach((pz) => {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.055), bumperTrimMat);
      upright.position.set(1.31, 0.42, pz);
      g.add(upright);
      const auxPod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10), headlightMat);
      auxPod.rotation.z = Math.PI / 2;
      auxPod.position.set(1.34, 0.53, pz * 0.7);
      g.add(auxPod);
    });

    // Rear Bumper, Trunk Spoiler & Twin Chrome Exhausts
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.14), bumperTrimMat);
    rearBumper.position.set(-1.21, 0.29, 0);
    g.add(rearBumper);
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 1.06), policeNavyMat);
    spoiler.position.set(-1.17, 0.75, 0);
    spoiler.rotation.z = -0.18;
    g.add(spoiler);

    // 2. Police Cabin Interior (MDT Radar Terminal, Prisoner Partition Cage, Steering, Seats)
    const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.04, 0.98), dashMat);
    cabinFloor.position.set(-0.12, 0.46, 0);
    g.add(cabinFloor);
    const dashboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.96), dashMat);
    dashboard.position.set(0.36, 0.7, 0);
    g.add(dashboard);

    const mdtArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), bumperTrimMat);
    mdtArm.position.set(0.18, 0.78, 0.02);
    g.add(mdtArm);
    const mdtScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    mdtScreen.rotation.y = -Math.PI / 2;
    mdtScreen.position.set(0.155, 0.87, 0.02);
    g.add(mdtScreen);

    const steerRim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 8, 16), bumperTrimMat);
    steerRim.rotation.y = Math.PI / 2;
    steerRim.rotation.x = 0.52;
    steerRim.position.set(0.22, 0.82, -0.24);
    g.add(steerRim);

    [-0.24, 0.24].forEach((sz) => {
      const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.09, 0.34), leatherSeatMat);
      seatBase.position.set(0.02, 0.52, sz);
      g.add(seatBase);
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.32), leatherSeatMat);
      seatBack.position.set(-0.12, 0.71, sz);
      seatBack.rotation.z = 0.14;
      g.add(seatBack);
    });
    const rearBench = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.9), leatherSeatMat);
    rearBench.position.set(-0.48, 0.53, 0);
    g.add(rearBench);
    // Security partition screen behind front seats
    const dividerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.36, 0.86), bumperTrimMat);
    dividerFrame.position.set(-0.24, 0.92, 0);
    g.add(dividerFrame);

    // Roof + Pillars + Windshields + Flashing Emergency Lightbar + Long VHF Whip Antenna
    const carRoof = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.055, 0.92), policeWhiteMat);
    carRoof.position.set(-0.18, 1.18, 0);
    g.add(carRoof);

    const barRack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.032, 0.86), bumperTrimMat);
    barRack.position.set(-0.1, 1.225, 0);
    g.add(barRack);
    const redBeaconPod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.31), policeRedLampMat);
    redBeaconPod.position.set(-0.1, 1.275, -0.26);
    g.add(redBeaconPod);
    const whiteSirenSpeaker = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.085, 0.21), policeWhiteLampMat);
    whiteSirenSpeaker.position.set(-0.1, 1.275, 0);
    g.add(whiteSirenSpeaker);
    const blueBeaconPod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.31), policeBlueLampMat);
    blueBeaconPod.position.set(-0.1, 1.275, 0.26);
    g.add(blueBeaconPod);

    const whipBase = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.05, 8), bumperTrimMat);
    whipBase.position.set(-1.08, 0.77, -0.4);
    g.add(whipBase);
    const whipMast = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.009, 0.68, 6), chromeMat);
    whipMast.position.set(-1.12, 1.11, -0.4);
    whipMast.rotation.z = 0.12;
    g.add(whipMast);

    [-0.45, 0.45].forEach((pz) => {
      addLimbSegment(
        g,
        new THREE.Vector3(0.46, 0.74, pz),
        new THREE.Vector3(0.24, 1.17, pz * 0.96),
        0.028,
        bumperTrimMat
      );
      addLimbSegment(
        g,
        new THREE.Vector3(-0.16, 0.74, pz),
        new THREE.Vector3(-0.16, 1.17, pz * 0.96),
        0.026,
        bumperTrimMat
      );
      addLimbSegment(
        g,
        new THREE.Vector3(-0.84, 0.74, pz),
        new THREE.Vector3(-0.62, 1.17, pz * 0.96),
        0.032,
        policeWhiteMat
      );
    });

    const carWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.49, 0.87), visorGlassMat);
    carWindshield.position.set(0.35, 0.955, 0);
    carWindshield.rotation.z = 0.454;
    g.add(carWindshield);
    const pWsTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.89), bumperTrimMat);
    pWsTopTrim.position.set(0.25, 1.165, 0);
    pWsTopTrim.rotation.z = 0.454;
    g.add(pWsTopTrim);
    const pWsBotTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.89), bumperTrimMat);
    pWsBotTrim.position.set(0.45, 0.745, 0);
    pWsBotTrim.rotation.z = 0.454;
    g.add(pWsBotTrim);

    const pIntMirror = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.14), bumperTrimMat);
    pIntMirror.position.set(0.21, 1.09, 0);
    g.add(pIntMirror);
    const pIntMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.036), mirrorGlassMat);
    pIntMirrorGlass.rotation.y = -Math.PI / 2;
    pIntMirrorGlass.position.set(0.196, 1.09, 0);
    g.add(pIntMirrorGlass);

    [-0.14, 0.16].forEach((wz) => {
      const pWiper = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.24, 0.014), darkSteelMat);
      pWiper.position.set(0.43, 0.785, wz);
      pWiper.rotation.z = 0.454;
      pWiper.rotation.x = 0.28;
      g.add(pWiper);
    });

    const carRearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.49, 0.86), visorGlassMat);
    carRearGlass.position.set(-0.73, 0.955, 0);
    carRearGlass.rotation.z = -0.473;
    g.add(carRearGlass);
    const pRwTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.88), bumperTrimMat);
    pRwTopTrim.position.set(-0.625, 1.165, 0);
    pRwTopTrim.rotation.z = -0.473;
    g.add(pRwTopTrim);
    const pRwBotTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.88), bumperTrimMat);
    pRwBotTrim.position.set(-0.835, 0.745, 0);
    pRwBotTrim.rotation.z = -0.473;
    g.add(pRwBotTrim);

    const pSideWinShape = new THREE.Shape();
    pSideWinShape.moveTo(-0.82, 0.75);
    pSideWinShape.lineTo(0.44, 0.75);
    pSideWinShape.lineTo(0.24, 1.165);
    pSideWinShape.lineTo(-0.6, 1.165);
    pSideWinShape.closePath();
    const pSideWinGeo = new THREE.ExtrudeGeometry(pSideWinShape, { depth: 0.012, bevelEnabled: false });
    pSideWinGeo.translate(0, 0, -0.006);
    [-0.442, 0.442].forEach((gz) => {
      const sideWindow = new THREE.Mesh(pSideWinGeo, glassMat);
      sideWindow.position.set(0, 0, gz);
      sideWindow.rotation.x = gz > 0 ? -0.042 : 0.042;
      g.add(sideWindow);

      const pSideSill = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.022, 0.024), bumperTrimMat);
      pSideSill.position.set(-0.18, 0.752, gz * 1.03);
      g.add(pSideSill);
      const pSideHeader = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.024, 0.024), bumperTrimMat);
      pSideHeader.position.set(-0.18, 1.168, gz * 0.99);
      g.add(pSideHeader);
      const pBPillar = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.42, 0.026), bumperTrimMat);
      pBPillar.position.set(-0.16, 0.96, gz * 1.01);
      g.add(pBPillar);
      const pQtrBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.43, 0.024), bumperTrimMat);
      pQtrBar.position.set(-0.59, 0.96, gz * 1.01);
      pQtrBar.rotation.z = -0.22;
      g.add(pQtrBar);
    });

    // Headlights with Clear Glass Covers, Wing Mirror Stalks & Reflective Glass, Taillights
    [-0.57, 0.57].forEach((mz) => {
      const pStalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.09), bumperTrimMat);
      pStalk.position.set(0.28, 0.76, mz);
      g.add(pStalk);
      const mirrorCasing = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.084, 0.132), policeNavyMat);
      mirrorCasing.position.set(0.28, 0.77, mz * 1.08);
      g.add(mirrorCasing);
      const pMGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.108, 0.068), mirrorGlassMat);
      pMGlass.rotation.y = -Math.PI / 2;
      pMGlass.position.set(0.247, 0.77, mz * 1.08);
      g.add(pMGlass);
    });
    [-0.4, 0.4].forEach((hz) => {
      const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.22), darkSteelMat);
      hlHousing.position.set(1.22, 0.55, hz);
      g.add(hlHousing);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), headlightMat);
      hl.position.set(1.242, 0.55, hz);
      g.add(hl);
      const pHlLens = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.1, 0.21), lensGlassMat);
      pHlLens.position.set(1.258, 0.55, hz);
      g.add(pHlLens);
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.016, 0.2), drlMat);
      drl.position.set(1.254, 0.495, hz);
      g.add(drl);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.24), tailLightMat);
      tail.position.set(-1.24, 0.58, hz * 0.94);
      g.add(tail);
    });

    // Official Nepal Government Police License Plates (बा १ झ १००)
    const pPlateTex = makeLicensePlateTexture('बा १ झ १००', '#dc2626', '#ffffff', maxAniso);
    const pPlateMat = new THREE.MeshBasicMaterial({ map: pPlateTex });
    const pPlateFront = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.095), pPlateMat);
    pPlateFront.rotation.y = Math.PI / 2;
    pPlateFront.position.set(1.355, 0.33, 0);
    g.add(pPlateFront);
    const pPlateRear = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.095), pPlateMat);
    pPlateRear.rotation.y = -Math.PI / 2;
    pPlateRear.position.set(-1.3, 0.45, 0);
    g.add(pPlateRear);

    // Uniformed Nepal Police Officer Driver inside Patrol Car (hidden when parked or hijacked!)
    const npcRiderGroup = new THREE.Group();
    g.add(npcRiderGroup);
    g.userData.npcRiderGroup = npcRiderGroup;
    g.userData.vehicleKind = kind;
    g.userData.driverSeat = { x: 0.02, y: 0.78, z: -0.24, pose: 'car' };

    const pUniformMat = new THREE.MeshStandardMaterial({
      map: makeGarmentTexture('#1e3a8a', 'formal', maxAniso),
      roughness: 0.7,
    });
    const pDriverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.19, 6, 8), pUniformMat);
    pDriverTorso.position.set(0.01, 0.74, -0.24);
    npcRiderGroup.add(pDriverTorso);
    const pDriverHead = makeRealisticHead('#d29368', {
      mustache: true,
      mood: 'calm',
      hairHex: 0x18181b,
      scale: 0.72,
    });
    pDriverHead.position.set(0.02, 0.93, -0.24);
    npcRiderGroup.add(pDriverHead);
    const pCapCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.056, 14), pUniformMat);
    pCapCrown.position.set(0.02, 1.015, -0.24);
    npcRiderGroup.add(pCapCrown);
    const pCapBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.084, 0.02, 14),
      policeRedAccentMat
    );
    pCapBand.position.set(0.02, 0.995, -0.24);
    npcRiderGroup.add(pCapBand);

    [
      [-0.77, 0.545],
      [0.77, 0.545],
      [-0.77, -0.545],
      [0.77, -0.545],
    ].forEach(([wx, wz]) => {
      g.add(makeWheel(wx, 0.27, wz, 0.27, 0.17, true));
    });

    return finalizeVehicleScale(1.38);
  }

  if (kind === 'plane') {
    // ============================================================================
    // ULTRA-DETAILED TWIN-TURBOPROP AIRLINER (नेपाल वायुसेवा · 9N-NVA)
    // ============================================================================
    g.add(createContactShadow(2.45, 1.75, 0.54));
    const wheels: THREE.Object3D[] = [];
    const propellers: THREE.Object3D[] = [];
    g.userData.wheels = wheels;
    g.userData.propellers = propellers;

    const addPlaneWheel = (wx: number, wy: number, wz: number, radius: number, width: number) => {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, wy, wz);
      wheelGroup.userData.wheelRadius = radius;
      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, width, 16),
        tireMat
      );
      tire.rotation.x = Math.PI / 2;
      wheelGroup.add(tire);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.014, 12),
        rotorMat
      );
      hub.rotation.x = Math.PI / 2;
      wheelGroup.add(hub);
      const nut = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.024, 8),
        darkSteelMat
      );
      nut.rotation.x = Math.PI / 2;
      wheelGroup.add(nut);
      g.add(wheelGroup);
      wheels.push(wheelGroup);
    };

    const fusePaintMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.16,
      metalness: 0.22,
    });
    const crimsonLiveryMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.22,
      metalness: 0.28,
    });
    const skyBlueLiveryMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.24,
      metalness: 0.25,
    });
    const navyAccentMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.34,
      metalness: 0.42,
    });
    const wingAlloyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.48,
    });
    const deiceBootMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.72,
      metalness: 0.15,
    });
    const exhaustMetalMat = new THREE.MeshStandardMaterial({
      color: 0x71717a,
      roughness: 0.35,
      metalness: 0.85,
    });
    const propBladeMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.36,
      metalness: 0.58,
    });
    const propTipMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.35,
    });
    const navRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 2.2,
    });
    const navGreenMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 2.2,
    });
    const strobeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.6,
    });
    const cockpitSeatMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.68,
    });
    const bezelSilverMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.78,
    });

    // 1. Contoured Semi-Monocoque Fuselage, Rounded Spine, Belly Radome & Fairings
    const fuselageShape = new THREE.Shape();
    fuselageShape.moveTo(-2.12, 0.88);
    fuselageShape.lineTo(-0.62, 0.48);
    fuselageShape.lineTo(1.28, 0.46);
    fuselageShape.quadraticCurveTo(1.98, 0.5, 2.22, 0.76);
    fuselageShape.quadraticCurveTo(2.02, 1.0, 1.5, 1.07);
    fuselageShape.lineTo(1.14, 1.48);
    fuselageShape.lineTo(-0.78, 1.48);
    fuselageShape.lineTo(-1.92, 1.1);
    fuselageShape.closePath();

    const fuselageGeo = new THREE.ExtrudeGeometry(fuselageShape, {
      depth: 0.96,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 4,
    });
    fuselageGeo.translate(0, 0, -0.48);
    g.add(new THREE.Mesh(fuselageGeo, fusePaintMat));

    // Belly landing fairing + keel strake + anti-collision red beacon
    const bellyFairing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.5, 1.85, 16, 1, false, 0, Math.PI),
      fusePaintMat
    );
    bellyFairing.rotation.z = Math.PI / 2;
    bellyFairing.rotation.x = Math.PI;
    bellyFairing.scale.set(0.32, 1, 1);
    bellyFairing.position.set(0.2, 0.44, 0);
    g.add(bellyFairing);

    const bellyBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), navRedMat);
    bellyBeacon.position.set(-0.22, 0.36, 0);
    g.add(bellyBeacon);

    // Belly VHF/UHF Blade Antennas, Transponder Fin & Pressurization Outflow Valve
    [-0.58, 0.42].forEach((ax, idx) => {
      const bellyAnt = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, idx === 0 ? 0.12 : 0.08, 0.014),
        bezelSilverMat
      );
      bellyAnt.position.set(ax, 0.37, idx === 0 ? 0.06 : -0.06);
      bellyAnt.rotation.z = -0.34;
      g.add(bellyAnt);
    });
    const fuselageBellyStrake = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.032, 0.06),
      crimsonLiveryMat
    );
    fuselageBellyStrake.position.set(-1.38, 0.57, 0);
    fuselageBellyStrake.rotation.z = -0.26;
    g.add(fuselageBellyStrake);

    // Sculpted Nose Radome Cone + Weather Radar Seam + Twin L-Pitot & AoA Probes
    const radome = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 18), darkSteelMat);
    radome.rotation.z = -Math.PI / 2;
    radome.position.set(2.26, 0.77, 0);
    g.add(radome);

    const radomeRing = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.014, 8, 18), bezelSilverMat);
    radomeRing.rotation.y = Math.PI / 2;
    radomeRing.position.set(2.04, 0.77, 0);
    g.add(radomeRing);

    const noseTip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.035, 0.14, 10), bezelSilverMat);
    noseTip.rotation.z = Math.PI / 2;
    noseTip.position.set(2.48, 0.77, 0);
    g.add(noseTip);

    [-0.18, 0.18].forEach((pz) => {
      const pitotMount = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.03), bezelSilverMat);
      pitotMount.position.set(1.88, 0.7, pz);
      g.add(pitotMount);
      const pitotTube = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.18, 6), bezelSilverMat);
      pitotTube.rotation.z = Math.PI / 2;
      pitotTube.position.set(1.98, 0.7, pz * 1.12);
      g.add(pitotTube);
    });

    // Dual Taxi/Landing Lights + Roof VHF/Satcom Antennas, ADF Rail & Dorsal Strobe
    [-0.095, 0.095].forEach((lz) => {
      const lightBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 12), bezelSilverMat);
      lightBezel.rotation.z = Math.PI / 2;
      lightBezel.position.set(2.04, 0.65, lz);
      g.add(lightBezel);
      const taxiLight = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), headlightMat);
      taxiLight.position.set(2.055, 0.65, lz);
      g.add(taxiLight);
    });

    const satcomDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      fusePaintMat
    );
    satcomDome.scale.set(1.75, 0.75, 0.9);
    satcomDome.position.set(0.32, 1.54, 0);
    g.add(satcomDome);

    const gpsTeardrop = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      navyAccentMat
    );
    gpsTeardrop.scale.set(1.6, 0.7, 0.8);
    gpsTeardrop.position.set(0.84, 1.54, 0);
    g.add(gpsTeardrop);

    const vhfBlade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.016), fusePaintMat);
    vhfBlade.position.set(-0.68, 1.58, 0);
    vhfBlade.rotation.z = 0.35;
    g.add(vhfBlade);

    // Dorsal wire sense antenna running from crown to tail fin
    addLimbSegment(
      g,
      new THREE.Vector3(-0.68, 1.63, 0),
      new THREE.Vector3(-1.78, 1.94, 0),
      0.005,
      darkSteelMat
    );

    const dorsalBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), navRedMat);
    dorsalBeacon.position.set(-0.35, 1.58, 0);
    g.add(dorsalBeacon);

    // 2. Crimson/Sky-Blue Nepali Cheatlines, Framed Passenger Windows & Boarding Door
    [-0.562, 0.562].forEach((fz) => {
      const zSign = fz > 0 ? 1 : -1;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.072, 0.018), crimsonLiveryMat);
      stripe.position.set(-0.02, 0.77, fz);
      g.add(stripe);

      const stripeMid = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.034, 0.02), skyBlueLiveryMat);
      stripeMid.position.set(-0.02, 0.71, fz);
      g.add(stripeMid);

      const stripeSub = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.022, 0.022), navyAccentMat);
      stripeSub.position.set(-0.02, 0.675, fz);
      g.add(stripeSub);

      // 5 Precision Cabin Windows with Silver Bezel Frames
      [-0.78, -0.46, -0.14, 0.18, 0.44].forEach((wx) => {
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.16, 0.022), bezelSilverMat);
        bezel.position.set(wx, 0.99, fz);
        g.add(bezel);
        const innerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.135, 0.026), darkSteelMat);
        innerFrame.position.set(wx, 0.99, fz);
        g.add(innerFrame);
        const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.115), visorGlassMat);
        winGlass.rotation.y = zSign > 0 ? 0 : Math.PI;
        winGlass.position.set(wx, 0.99, fz + zSign * 0.016);
        g.add(winGlass);
      });

      // Cabin Entry Door seam outline & latch on port side (-Z)
      const doorOutline = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.76, 0.014), darkSteelMat);
      doorOutline.position.set(-0.98, 0.92, fz - zSign * 0.002);
      g.add(doorOutline);
      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.018), fusePaintMat);
      doorPanel.position.set(-0.98, 0.92, fz);
      g.add(doorPanel);
      const doorLatch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.026), bezelSilverMat);
      doorLatch.position.set(-0.84, 0.88, fz + zSign * 0.008);
      g.add(doorLatch);

      const airlineTex = makeSignTexture('नेपाल वायुसेवा · 9N-NVA', '#b91c1c', '#fef08a', maxAniso);
      const airlineBanner = new THREE.Mesh(
        new THREE.PlaneGeometry(1.24, 0.19),
        new THREE.MeshBasicMaterial({ map: airlineTex })
      );
      airlineBanner.rotation.y = zSign > 0 ? 0 : Math.PI;
      airlineBanner.position.set(-0.16, 1.24, fz + zSign * 0.016);
      g.add(airlineBanner);
    });

    // 3. Detailed 4-Pane Cockpit Windshield, Wipers, Dual Glass Avionics & Centered Pilot Seat
    const canopyWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.56, 0.92), visorGlassMat);
    canopyWindshield.position.set(1.37, 1.26, 0);
    canopyWindshield.rotation.z = 0.68;
    g.add(canopyWindshield);

    // Center & outer cockpit window mullions + brow frame
    [-0.44, 0, 0.44].forEach((mz) => {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.034), darkSteelMat);
      mullion.position.set(1.375, 1.26, mz);
      mullion.rotation.z = 0.68;
      g.add(mullion);
    });
    const browBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.98), darkSteelMat);
    browBar.position.set(1.16, 1.49, 0);
    g.add(browBar);

    [-0.2, 0.2].forEach((wz) => {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.25, 0.016), darkSteelMat);
      wiper.position.set(1.5, 1.13, wz);
      wiper.rotation.z = 0.68;
      wiper.rotation.x = 0.25;
      g.add(wiper);
    });

    const cockpitSideShape = new THREE.Shape();
    cockpitSideShape.moveTo(0.44, 1.0);
    cockpitSideShape.lineTo(1.46, 1.0);
    cockpitSideShape.lineTo(1.16, 1.46);
    cockpitSideShape.lineTo(0.44, 1.46);
    cockpitSideShape.closePath();
    const cockpitSideGeo = new THREE.ExtrudeGeometry(cockpitSideShape, {
      depth: 0.016,
      bevelEnabled: false,
    });
    cockpitSideGeo.translate(0, 0, -0.008);
    [-0.556, 0.556].forEach((cz) => {
      const cWin = new THREE.Mesh(cockpitSideGeo, visorGlassMat);
      cWin.position.set(0, 0, cz);
      g.add(cWin);
    });

    // Multi-screen Glass Cockpit Panel, Overhead Switch Console, Glare Shield & Throttle Quadrant
    const avionicsPanel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.88), darkSteelMat);
    avionicsPanel.position.set(1.33, 0.9, 0);
    g.add(avionicsPanel);
    const glareShield = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.9), cockpitSeatMat);
    glareShield.position.set(1.31, 1.01, 0);
    g.add(glareShield);
    const overheadSwitchPanel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.42), darkSteelMat);
    overheadSwitchPanel.position.set(1.06, 1.44, 0);
    overheadSwitchPanel.rotation.z = -0.18;
    g.add(overheadSwitchPanel);
    [-0.22, 0, 0.22].forEach((sx, sIdx) => {
      const mfd = new THREE.Mesh(
        new THREE.PlaneGeometry(sIdx === 1 ? 0.16 : 0.2, 0.11),
        new THREE.MeshBasicMaterial({ color: sIdx === 1 ? 0x22d3ee : 0x38bdf8 })
      );
      mfd.rotation.y = -Math.PI / 2;
      mfd.position.set(1.216, 0.91, sx);
      g.add(mfd);
    });

    const throttleQuad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.16), darkSteelMat);
    throttleQuad.position.set(1.06, 0.72, 0.18);
    g.add(throttleQuad);
    [-0.03, 0.03].forEach((lz) => {
      const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), bezelSilverMat);
      lever.position.set(1.06, 0.82, 0.18 + lz);
      lever.rotation.z = -0.24;
      g.add(lever);
    });
    // Twin Rudder Pedals
    [-0.1, 0.1].forEach((pz) => {
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.07), bezelSilverMat);
      pedal.position.set(1.26, 0.63, pz);
      pedal.rotation.z = -0.32;
      g.add(pedal);
    });

    const pilotYoke = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.015, 6, 14), darkSteelMat);
    pilotYoke.rotation.y = Math.PI / 2;
    pilotYoke.position.set(1.15, 0.89, 0);
    g.add(pilotYoke);

    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.36), cockpitSeatMat);
    seatBase.position.set(0.72, 0.66, 0);
    g.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.36, 0.36), cockpitSeatMat);
    seatBack.position.set(0.57, 0.84, 0);
    seatBack.rotation.z = 0.14;
    g.add(seatBack);
    const seatHeadrest = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.2), cockpitSeatMat);
    seatHeadrest.position.set(0.55, 1.05, 0);
    g.add(seatHeadrest);

    // 4. Tapered Airfoil Main Wings, De-Ice Boots, Flap Track Canoes, Struts & Blended Winglets
    const airfoilShape = new THREE.Shape();
    airfoilShape.moveTo(0.48, 0.0);
    airfoilShape.quadraticCurveTo(0.28, 0.075, -0.08, 0.068);
    airfoilShape.lineTo(-0.48, 0.008);
    airfoilShape.lineTo(-0.48, -0.022);
    airfoilShape.quadraticCurveTo(0.0, -0.042, 0.44, -0.024);
    airfoilShape.closePath();

    [-1, 1].forEach((side) => {
      const wingGroup = new THREE.Group();
      wingGroup.position.set(0.16, 1.33, side * 0.48);
      wingGroup.rotation.x = side * 0.048;
      g.add(wingGroup);

      // Wingroot aerodynamic fairing cuff
      const rootFairing = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.24), fusePaintMat);
      rootFairing.position.set(0, -0.01, side * 0.08);
      wingGroup.add(rootFairing);

      // Extruded real cambered wing span
      const wingSpanGeo = new THREE.ExtrudeGeometry(airfoilShape, {
        depth: 1.94,
        bevelEnabled: false,
      });
      if (side < 0) wingSpanGeo.translate(0, 0, -1.94);
      const mainWing = new THREE.Mesh(wingSpanGeo, wingAlloyMat);
      wingGroup.add(mainWing);

      // Black pneumatic de-icing leading-edge boot
      const deiceBoot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.028, 1.88, 10),
        deiceBootMat
      );
      deiceBoot.rotation.x = Math.PI / 2;
      deiceBoot.position.set(0.46, -0.006, side * 0.97);
      wingGroup.add(deiceBoot);

      // Livery crimson wing tip panel & Fowler flap track fairings under trailing edge
      const wingTipPanel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.058, 0.34), crimsonLiveryMat);
      wingTipPanel.position.set(-0.04, 0.015, side * 1.76);
      wingGroup.add(wingTipPanel);

      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 1.48), navyAccentMat);
      flap.position.set(-0.49, -0.018, side * 0.88);
      flap.rotation.z = 0.09;
      wingGroup.add(flap);

      [0.42, 0.96, 1.48].forEach((fz) => {
        const flapCanoe = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.28, 8), fusePaintMat);
        flapCanoe.rotation.z = Math.PI / 2;
        flapCanoe.position.set(-0.36, -0.058, side * fz);
        wingGroup.add(flapCanoe);
      });

      // Wing-Surface Vortex Generators, Fuel Filler Cap & Static-Discharge Wicks
      [0.36, 0.66, 1.38, 1.62].forEach((vx) => {
        const vGen = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.022, 0.014), bezelSilverMat);
        vGen.position.set(0.16, 0.075, side * vx);
        vGen.rotation.y = side * 0.28;
        wingGroup.add(vGen);
      });
      const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 10), crimsonLiveryMat);
      fuelCap.position.set(0.04, 0.072, side * 1.48);
      wingGroup.add(fuelCap);

      // Swept Blended Winglet + Navigation Light + Static Strobe + Static Wicks
      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.3, 0.046), crimsonLiveryMat);
      winglet.position.set(-0.08, 0.14, side * 1.94);
      winglet.rotation.x = side * -0.26;
      winglet.rotation.z = 0.22;
      wingGroup.add(winglet);

      [-0.36, -0.18].forEach((sx) => {
        const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 5), darkSteelMat);
        wick.rotation.z = Math.PI / 2;
        wick.position.set(sx - 0.15, 0.02, side * 1.92);
        wingGroup.add(wick);
      });

      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.048, 8, 8),
        side < 0 ? navRedMat : navGreenMat
      );
      navLight.position.set(0.22, 0.02, side * 1.96);
      wingGroup.add(navLight);

      const wingStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), strobeWhiteMat);
      wingStrobe.position.set(-0.26, 0.24, side * 1.98);
      wingGroup.add(wingStrobe);

      // Twin Aerodynamic Wing-to-Fuselage Support Struts
      addLimbSegment(
        g,
        new THREE.Vector3(0.18, 0.52, side * 0.5),
        new THREE.Vector3(0.2, 1.32, side * 1.38),
        0.026,
        bezelSilverMat
      );

      // 5. Twin Sculpted Turboprop Nacelles, Oil-Cooler Scoops, Titanium Exhaust & 4-Blade Feathering Props
      const nacelleZ = side * 1.05;
      const nacelle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.165, 0.195, 1.04, 16),
        fusePaintMat
      );
      nacelle.rotation.z = Math.PI / 2;
      nacelle.position.set(0.44, 1.26, nacelleZ);
      g.add(nacelle);

      const cowlingLip = new THREE.Mesh(
        new THREE.TorusGeometry(0.162, 0.022, 8, 18),
        bezelSilverMat
      );
      cowlingLip.rotation.y = Math.PI / 2;
      cowlingLip.position.set(0.95, 1.26, nacelleZ);
      g.add(cowlingLip);

      const nacelleBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.175, 0.175, 0.16, 16),
        crimsonLiveryMat
      );
      nacelleBand.rotation.z = Math.PI / 2;
      nacelleBand.position.set(0.74, 1.26, nacelleZ);
      g.add(nacelleBand);

      const intakeScoop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.17), darkSteelMat);
      intakeScoop.position.set(0.76, 1.08, nacelleZ);
      g.add(intakeScoop);

      const intakeGrid = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.13), bezelSilverMat);
      intakeGrid.position.set(0.9, 1.08, nacelleZ);
      g.add(intakeGrid);

      const exhaustPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.056, 0.24, 10),
        exhaustMetalMat
      );
      exhaustPipe.rotation.z = -Math.PI * 0.36;
      exhaustPipe.position.set(-0.08, 1.18, nacelleZ + side * 0.12);
      g.add(exhaustPipe);

      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.26, 16), bezelSilverMat);
      spinner.rotation.z = -Math.PI / 2;
      spinner.position.set(1.06, 1.26, nacelleZ);
      g.add(spinner);

      const spinnerTip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.1, 12), crimsonLiveryMat);
      spinnerTip.rotation.z = -Math.PI / 2;
      spinnerTip.position.set(1.15, 1.26, nacelleZ);
      g.add(spinnerTip);

      const propRig = new THREE.Group();
      propRig.position.set(0.98, 1.26, nacelleZ);
      for (let b = 0; b < 4; b++) {
        const bladeHolder = new THREE.Group();
        bladeHolder.rotation.x = (b * Math.PI) / 2;
        const rootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.1, 8), bezelSilverMat);
        rootCuff.position.y = 0.09;
        bladeHolder.add(rootCuff);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4, 0.072), propBladeMat);
        blade.position.y = 0.27;
        blade.rotation.y = 0.32;
        bladeHolder.add(blade);
        const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.07, 0.064), propTipMat);
        bladeTip.position.y = 0.49;
        bladeTip.rotation.y = 0.32;
        bladeHolder.add(bladeTip);
        propRig.add(bladeHolder);
      }
      g.add(propRig);
      propellers.push(propRig);
    });

    // 6. Swept Vertical Fin with Dorsal Fillet, Rudder Trim & Horizontal Stabilizers
    const dorsalFillet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.07), fusePaintMat);
    dorsalFillet.position.set(-1.26, 1.32, 0);
    dorsalFillet.rotation.z = 0.42;
    g.add(dorsalFillet);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.94, 0.075), crimsonLiveryMat);
    tailFin.position.set(-1.72, 1.54, 0);
    tailFin.rotation.z = 0.28;
    g.add(tailFin);

    const rudderTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.82, 0.062), skyBlueLiveryMat);
    rudderTrim.position.set(-2.0, 1.5, 0);
    rudderTrim.rotation.z = 0.28;
    g.add(rudderTrim);

    const tailStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.084), navyAccentMat);
    tailStripe.position.set(-1.7, 1.66, 0);
    tailStripe.rotation.z = 0.28;
    g.add(tailStripe);

    const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), strobeWhiteMat);
    tailStrobe.position.set(-2.04, 2.02, 0);
    g.add(tailStrobe);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.056, 1.78), wingAlloyMat);
    hStab.position.set(-1.78, 1.15, 0);
    g.add(hStab);
    const hStabTip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.8), crimsonLiveryMat);
    hStabTip.position.set(-1.94, 1.15, 0);
    g.add(hStabTip);

    // 7. Heavy Oleo-Strut Tricycle Landing Gear with Bay Doors, Torque Scissors & Dual Main Bogies
    const noseStrutOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.24, 10), darkSteelMat);
    noseStrutOuter.position.set(1.52, 0.44, 0);
    g.add(noseStrutOuter);
    const nosePiston = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10), bezelSilverMat);
    nosePiston.position.set(1.52, 0.26, 0);
    g.add(nosePiston);
    const noseTaxiLamp = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), headlightMat);
    noseTaxiLamp.position.set(1.57, 0.36, 0);
    g.add(noseTaxiLamp);
    [-0.1, 0.1].forEach((dz) => {
      const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.02), fusePaintMat);
      bayDoor.position.set(1.52, 0.44, dz);
      bayDoor.rotation.x = dz > 0 ? 0.22 : -0.22;
      g.add(bayDoor);
    });
    addPlaneWheel(1.52, 0.17, 0, 0.17, 0.12);

    [-0.68, 0.68].forEach((gz) => {
      const gSign = Math.sign(gz);
      addLimbSegment(
        g,
        new THREE.Vector3(-0.18, 0.56, gz * 0.5),
        new THREE.Vector3(-0.22, 0.24, gz),
        0.036,
        darkSteelMat
      );
      addLimbSegment(
        g,
        new THREE.Vector3(-0.34, 0.52, gz * 0.62),
        new THREE.Vector3(-0.22, 0.28, gz * 0.94),
        0.02,
        bezelSilverMat
      );
      const gearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.024), fusePaintMat);
      gearDoor.position.set(-0.22, 0.44, gz + gSign * 0.14);
      gearDoor.rotation.x = gSign * -0.18;
      g.add(gearDoor);
      addPlaneWheel(-0.22, 0.22, gz - gSign * 0.06, 0.22, 0.11);
      addPlaneWheel(-0.22, 0.22, gz + gSign * 0.06, 0.22, 0.11);
    });

    // 8. Optional NPC Pilot Rig & Seated Metadata (Spacious Centered Cockpit!)
    const npcRiderGroup = new THREE.Group();
    g.add(npcRiderGroup);
    g.userData.npcRiderGroup = npcRiderGroup;
    g.userData.vehicleKind = kind;
    g.userData.driverSeat = { x: 0.72, y: 0.7, z: 0, pose: 'plane' };

    const pilotCoat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.65,
    });
    const pilotTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.16, 6, 8), pilotCoat);
    pilotTorso.position.set(0.72, 0.85, 0);
    npcRiderGroup.add(pilotTorso);
    const pilotHead = makeRealisticHead('#d29368', {
      mustache: true,
      mood: 'calm',
      hairHex: 0x18181b,
      scale: 0.68,
    });
    pilotHead.position.set(0.74, 1.04, 0);
    npcRiderGroup.add(pilotHead);

    return g;
  }

  // ============================================================================
  // ULTRA-DETAILED NEPAL RESCUE HELICOPTER (9N-HLI · Winch, FLIR Pod, Swashplate Rotor)
  // ============================================================================
  if (kind === 'helicopter') {
    g.add(createContactShadow(2.45, 0.98, 0.56));
    const propellers: THREE.Object3D[] = [];
    g.userData.propellers = propellers;
    g.userData.wheels = [];

    const fuseMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.18,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.24,
    });
    const navyMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.36,
      metalness: 0.34,
    });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.48,
    });
    const bladeTipMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.38,
    });
    const aluminumMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.28,
      metalness: 0.78,
    });
    const exhaustTiMat = new THREE.MeshStandardMaterial({
      color: 0x71717a,
      roughness: 0.34,
      metalness: 0.86,
    });
    const navRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 2.3,
    });
    const navGreenMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 2.2,
    });
    const strobeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.5,
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.68 });

    // 1. High-Clearance Aluminum Mountain Rescue Skids, Cross-Tubes & Rear Bear-Paw Pads
    [-0.64, 0.64].forEach((sz) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.42, 12), aluminumMat);
      skid.rotation.z = Math.PI / 2;
      skid.position.set(0.1, 0.048, sz);
      g.add(skid);

      const frontToe = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.38, 12), aluminumMat);
      frontToe.rotation.z = -Math.PI * 0.32;
      frontToe.position.set(1.42, 0.16, sz);
      g.add(frontToe);

      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), darkSteelMat);
      toeCap.position.set(1.56, 0.25, sz);
      g.add(toeCap);

      // Bear-paw snow/mountain landing shoe at rear skid & yellow pop-out floatation canister
      const bearPaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.22), darkSteelMat);
      bearPaw.position.set(-0.62, 0.022, sz);
      g.add(bearPaw);

      const floatPod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.72, 10),
        bladeTipMat
      );
      floatPod.rotation.z = Math.PI / 2;
      floatPod.position.set(0.18, 0.09, sz * 1.09);
      g.add(floatPod);

      // Cabin boarding stirrup step rail
      const stepBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 8), aluminumMat);
      stepBar.rotation.z = Math.PI / 2;
      stepBar.position.set(0.05, 0.29, sz * 0.92);
      g.add(stepBar);

      addLimbSegment(
        g,
        new THREE.Vector3(0.72, 0.05, sz),
        new THREE.Vector3(0.64, 0.52, sz * 0.62),
        0.028,
        darkSteelMat
      );
      addLimbSegment(
        g,
        new THREE.Vector3(-0.52, 0.05, sz),
        new THREE.Vector3(-0.48, 0.52, sz * 0.62),
        0.028,
        darkSteelMat
      );
    });

    // 2. Aerodynamic Teardrop Fuselage (High-Clearance 1.62m Cockpit + Chin Glass + Sliding Doors)
    const cabinShape = new THREE.Shape();
    cabinShape.moveTo(-1.02, 0.5);
    cabinShape.lineTo(0.88, 0.46);
    cabinShape.quadraticCurveTo(1.62, 0.52, 1.58, 0.88);
    cabinShape.quadraticCurveTo(1.22, 1.44, 0.64, 1.62);
    cabinShape.lineTo(-0.92, 1.64);
    cabinShape.lineTo(-1.16, 1.06);
    cabinShape.closePath();

    const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
      depth: 0.98,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.07,
      bevelSegments: 4,
    });
    cabinGeo.translate(0, 0, -0.49);
    g.add(new THREE.Mesh(cabinGeo, fuseMat));

    // Wire-Strike Cable Cutters above canopy & beneath nose + Belly VHF Whip Antennas
    const upperCutter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.024), darkSteelMat);
    upperCutter.position.set(0.82, 1.69, 0);
    upperCutter.rotation.z = -0.35;
    g.add(upperCutter);
    const lowerCutter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.024), darkSteelMat);
    lowerCutter.position.set(1.24, 0.42, 0);
    lowerCutter.rotation.z = 0.35;
    g.add(lowerCutter);
    [-0.14, 0.14].forEach((az) => {
      const bellyWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.009, 0.24, 6), aluminumMat);
      bellyWhip.position.set(-0.38, 0.36, az);
      bellyWhip.rotation.z = -0.32;
      g.add(bellyWhip);
    });
    // Convex Rescue Observation Mirrors mounted on forward nose arms
    [-0.56, 0.56].forEach((mz) => {
      const mArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.018), aluminumMat);
      mArm.position.set(1.38, 0.98, mz);
      g.add(mArm);
      const mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.06), darkSteelMat);
      mirrorPod.position.set(1.46, 0.94, mz * 1.06);
      g.add(mirrorPod);
    });

    // Dual-Side Rescue Livery Stripes, Sliding Cabin Doors with Track Rails & Navigation Pods
    [-0.562, 0.562].forEach((fz) => {
      const zSign = fz > 0 ? 1 : -1;
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.11, 0.02), crimsonMat);
      band.position.set(-0.08, 0.72, fz);
      g.add(band);

      const band2 = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.044, 0.022), navyMat);
      band2.position.set(-0.08, 0.635, fz);
      g.add(band2);

      // Sliding cabin door frame, track rail & recessed window
      const trackRail = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.028, 0.03), aluminumMat);
      trackRail.position.set(-0.34, 1.44, fz + zSign * 0.01);
      g.add(trackRail);

      const doorBezel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.02), darkSteelMat);
      doorBezel.position.set(-0.22, 1.18, fz);
      g.add(doorBezel);

      const sideDoorWin = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), visorGlassMat);
      sideDoorWin.rotation.y = zSign > 0 ? 0 : Math.PI;
      sideDoorWin.position.set(-0.22, 1.18, fz + zSign * 0.014);
      g.add(sideDoorWin);

      // Cockpit forward side observation door window
      const fwdWin = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.34), visorGlassMat);
      fwdWin.rotation.y = zSign > 0 ? 0 : Math.PI;
      fwdWin.position.set(0.42, 1.18, fz + zSign * 0.014);
      g.add(fwdWin);

      const heliTex = makeSignTexture('नेपाल हेली · RESCUE 9N-HLI', '#b91c1c', '#fef08a', maxAniso);
      const placard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 0.16),
        new THREE.MeshBasicMaterial({ map: heliTex })
      );
      placard.rotation.y = zSign > 0 ? 0 : Math.PI;
      placard.position.set(-0.28, 0.89, fz + zSign * 0.016);
      g.add(placard);

      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 8, 8),
        fz < 0 ? navRedMat : navGreenMat
      );
      navLight.position.set(0.36, 1.44, fz);
      g.add(navLight);
    });

    // External Electric Rescue Winch Hoist Boom on Starboard (+Z) Cabin Side
    const winchArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), crimsonMat);
    winchArm.position.set(0.06, 1.48, 0.64);
    g.add(winchArm);
    const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 12), aluminumMat);
    winchDrum.rotation.z = Math.PI / 2;
    winchDrum.position.set(0.06, 1.44, 0.72);
    g.add(winchDrum);
    const hoistCable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.28, 6), aluminumMat);
    hoistCable.position.set(0.06, 1.28, 0.74);
    g.add(hoistCable);
    const hoistHook = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 10), bladeTipMat);
    hoistHook.position.set(0.06, 1.12, 0.74);
    g.add(hoistHook);

    // Nose FLIR Gyro-Camera Turret + Searchlight + Chin Windows + Panoramic Cockpit Mullions
    const flirMount = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), darkSteelMat);
    flirMount.position.set(1.44, 0.42, 0);
    g.add(flirMount);
    const flirBall = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), darkSteelMat);
    flirBall.position.set(1.48, 0.34, 0);
    g.add(flirBall);
    const flirLens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10), headlightMat);
    flirLens.rotation.z = Math.PI / 2;
    flirLens.position.set(1.56, 0.34, 0);
    g.add(flirLens);

    const canopyGlass = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.68, 0.94), visorGlassMat);
    canopyGlass.position.set(1.18, 1.28, 0);
    canopyGlass.rotation.z = 0.64;
    g.add(canopyGlass);

    // Canopy frame mullions + lower nose chin visibility glass
    [-0.45, 0, 0.45].forEach((mz) => {
      const cMullion = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.66, 0.03), darkSteelMat);
      cMullion.position.set(1.185, 1.28, mz);
      cMullion.rotation.z = 0.64;
      g.add(cMullion);
    });
    [-0.24, 0.24].forEach((cz) => {
      const chinWin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.34), visorGlassMat);
      chinWin.position.set(1.42, 0.68, cz);
      chinWin.rotation.z = -0.35;
      g.add(chinWin);
    });

    // Detailed Helicopter Instrument Pedestal, Overhead Console, Dual Avionics, Collective & Cyclic
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.48), darkSteelMat);
    consoleBox.position.set(1.04, 0.88, 0);
    g.add(consoleBox);
    const overheadPanel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.44), darkSteelMat);
    overheadPanel.position.set(0.86, 1.56, 0);
    overheadPanel.rotation.z = -0.15;
    g.add(overheadPanel);
    const heliMfd = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    heliMfd.rotation.y = -Math.PI / 2;
    heliMfd.position.set(0.908, 0.92, 0);
    g.add(heliMfd);

    const cyclicStick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.34, 8), darkSteelMat);
    cyclicStick.position.set(0.84, 0.84, 0);
    cyclicStick.rotation.z = -0.22;
    g.add(cyclicStick);

    const collectiveStick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.3, 8), darkSteelMat);
    collectiveStick.position.set(0.68, 0.78, -0.24);
    collectiveStick.rotation.z = 0.75;
    g.add(collectiveStick);

    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.38), seatMat);
    seatBase.position.set(0.56, 0.72, 0);
    g.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.4, 0.36), seatMat);
    seatBack.position.set(0.4, 0.92, 0);
    seatBack.rotation.z = 0.12;
    g.add(seatBack);
    const seatHead = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.13, 0.2), seatMat);
    seatHead.position.set(0.37, 1.15, 0);
    g.add(seatHead);

    // 3. Sculpted Twin-Turbine Doghouse Cowling, FOD Mesh Intakes & Titanium Exhaust Nozzles
    const turbineHousing = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 0.66), crimsonMat);
    turbineHousing.position.set(-0.24, 1.78, 0);
    g.add(turbineHousing);
    const turbineSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.18, 12), fuseMat);
    turbineSpine.rotation.z = Math.PI / 2;
    turbineSpine.position.set(-0.24, 1.9, 0);
    g.add(turbineSpine);

    [-0.19, 0.19].forEach((iz) => {
      const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 8, 14), aluminumMat);
      intakeRing.rotation.y = Math.PI / 2;
      intakeRing.position.set(0.48, 1.8, iz);
      g.add(intakeRing);
      const fodMesh = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 6), aluminumMat);
      fodMesh.scale.set(0.5, 1, 1);
      fodMesh.position.set(0.49, 1.8, iz);
      g.add(fodMesh);
      const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.26, 12), darkSteelMat);
      intake.rotation.z = Math.PI / 2;
      intake.position.set(0.38, 1.8, iz);
      g.add(intake);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.095, 0.32, 12), exhaustTiMat);
      exhaust.rotation.z = -Math.PI * 0.4;
      exhaust.rotation.y = iz > 0 ? 0.18 : -0.18;
      exhaust.position.set(-0.92, 1.84, iz * 1.12);
      g.add(exhaust);
    });

    // 4. Articulated Swashplate Mast, Pitch-Change Control Rods & Swept-Tip 4-Blade Main Rotor
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.082, 0.36, 14), aluminumMat);
    mast.position.set(0.06, 2.06, 0);
    g.add(mast);

    const swashplate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.036, 16), crimsonMat);
    swashplate.position.set(0.06, 2.08, 0);
    g.add(swashplate);

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0.06, 2.22, 0);
    mainRotor.userData.rotorAxis = 'y';
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.11, 16), navyMat);
    mainRotor.add(hubCap);
    const hubBeanie = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), fuseMat);
    hubBeanie.position.y = 0.055;
    mainRotor.add(hubBeanie);
    for (let b = 0; b < 4; b++) {
      const holder = new THREE.Group();
      holder.rotation.y = (b * Math.PI) / 2;
      const rootGrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.044, 0.09), aluminumMat);
      rootGrip.position.x = 0.22;
      holder.add(rootGrip);
      const pitchLink = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 6), aluminumMat);
      pitchLink.position.set(0.14, -0.075, 0.045);
      holder.add(pitchLink);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.022, 0.125), bladeMat);
      blade.position.x = 1.04;
      holder.add(blade);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.12), bladeTipMat);
      tip.position.x = 1.88;
      tip.rotation.y = -0.14;
      holder.add(tip);
      mainRotor.add(holder);
    }
    g.add(mainRotor);
    propellers.push(mainRotor);

    // 5. Tapered Tail Boom, Drive-Shaft Fairing, Stabilizers + Endplates, Skeg & 4-Blade Tail Rotor
    const tailBoom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.19, 1.72, 14),
      fuseMat
    );
    tailBoom.rotation.z = Math.PI / 2;
    tailBoom.position.set(-1.76, 1.28, 0);
    g.add(tailBoom);

    const tailBand = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.132, 0.22, 14), crimsonMat);
    tailBand.rotation.z = Math.PI / 2;
    tailBand.position.set(-1.92, 1.28, 0);
    g.add(tailBand);

    const driveCover = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.065, 0.085), crimsonMat);
    driveCover.position.set(-1.74, 1.4, 0);
    g.add(driveCover);

    const hFin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.042, 0.98), crimsonMat);
    hFin.position.set(-2.14, 1.28, 0);
    g.add(hFin);
    [-0.49, 0.49].forEach((ez) => {
      const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.028), navyMat);
      endPlate.position.set(-2.16, 1.28, ez);
      g.add(endPlate);
    });

    const ventralSkeg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.04), darkSteelMat);
    ventralSkeg.position.set(-2.36, 1.06, 0);
    ventralSkeg.rotation.z = -0.32;
    g.add(ventralSkeg);

    const tailGuardHoops = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.015, 6, 18, Math.PI * 1.2),
      aluminumMat
    );
    tailGuardHoops.position.set(-2.54, 1.48, 0.1);
    tailGuardHoops.rotation.z = -0.9;
    g.add(tailGuardHoops);

    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.74, 0.07), crimsonMat);
    vFin.position.set(-2.5, 1.54, 0);
    vFin.rotation.z = 0.34;
    g.add(vFin);

    const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), strobeWhiteMat);
    tailStrobe.position.set(-2.65, 1.92, 0);
    g.add(tailStrobe);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(-2.54, 1.48, 0.1);
    tailRotor.userData.rotorAxis = 'z';
    const tailHub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.075, 12), aluminumMat);
    tailHub.rotation.x = Math.PI / 2;
    tailRotor.add(tailHub);
    for (let b = 0; b < 4; b++) {
      const tHolder = new THREE.Group();
      tHolder.rotation.z = (b * Math.PI) / 2;
      const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.38, 0.02), bladeMat);
      tBlade.position.y = 0.21;
      tHolder.add(tBlade);
      const tTip = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.075, 0.022), bladeTipMat);
      tTip.position.y = 0.39;
      tHolder.add(tTip);
      tailRotor.add(tHolder);
    }
    g.add(tailRotor);
    propellers.push(tailRotor);

    // 6. Optional Pilot Rig & Spacious Centered Cockpit Metadata
    const npcRiderGroup = new THREE.Group();
    g.add(npcRiderGroup);
    g.userData.npcRiderGroup = npcRiderGroup;
    g.userData.vehicleKind = kind;
    g.userData.driverSeat = { x: 0.56, y: 0.82, z: 0, pose: 'helicopter' };

    const pilotTorso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.085, 0.16, 6, 8),
      navyMat
    );
    pilotTorso.position.set(0.56, 0.96, 0);
    npcRiderGroup.add(pilotTorso);
    const pilotHead = makeRealisticHead('#d29368', {
      mustache: true,
      mood: 'calm',
      hairHex: 0x18181b,
      scale: 0.68,
    });
    pilotHead.position.set(0.58, 1.15, 0);
    npcRiderGroup.add(pilotHead);

    return g;
  }

  // ============================================================================
  // HIGH-DETAIL SAJHA YATAYAT CITY BUS (Open Interior, Driver, Passengers, Doors)
  // ============================================================================
  g.add(createContactShadow(2.2, 0.8, 0.58));
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.28,
  });
  const darkGreenMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.45 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const cabinWallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 });

  // Lower body shell + separate upper roof cap so passenger cabin & windows are genuinely open inside!
  const lowerBus = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.82, 1.3), greenMat);
  lowerBus.position.y = 0.72;
  g.add(lowerBus);

  const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.26, 1.28), greenMat);
  upperRoof.position.y = 1.8;
  g.add(upperRoof);

  // Corner pillar posts & rear bulkhead with framed rear bus window glass (sisa)
  [-1.92, 1.92].forEach((cx) => {
    [-0.6, 0.6].forEach((cz) => {
      const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.1), greenMat);
      cornerPost.position.set(cx, 1.39, cz);
      g.add(cornerPost);
    });
  });
  const rearLowerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 1.12), greenMat);
  rearLowerTrim.position.set(-1.93, 1.15, 0);
  g.add(rearLowerTrim);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.98), glassMat);
  rearGlass.position.set(-1.93, 1.44, 0);
  g.add(rearGlass);
  const rearGlassTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 1.04), darkSteelMat);
  rearGlassTop.position.set(-1.93, 1.66, 0);
  g.add(rearGlassTop);
  const rearGlassBot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 1.04), darkSteelMat);
  rearGlassBot.position.set(-1.93, 1.22, 0);
  g.add(rearGlassBot);

  // Interior floor deck, dashboard, grab rails & passenger seat rows visible through semi-transparent glass
  const busFloor = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.04, 1.2), darkSteelMat);
  busFloor.position.y = 1.12;
  g.add(busFloor);

  const busDash = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 1.16), darkSteelMat);
  busDash.position.set(1.8, 1.16, 0);
  g.add(busDash);

  const busSeatMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.75 });
  [-1.35, -0.7, -0.05, 0.6].forEach((sx) => {
    [-0.4, 0.4].forEach((sz) => {
      const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.34), busSeatMat);
      seatBase.position.set(sx, 1.18, sz);
      g.add(seatBase);
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.34), busSeatMat);
      seatBack.position.set(sx - 0.13, 1.34, sz);
      g.add(seatBack);
    });
  });
  [-0.36, 0.36].forEach((rz) => {
    const roofRail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.8, 8), yellowMat);
    roofRail.rotation.z = Math.PI / 2;
    roofRail.position.set(-0.2, 1.62, rz);
    g.add(roofRail);
  });

  // Semi-transparent panoramic side glass band
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(3.64, 0.54, 1.28), glassMat);
  glassBand.position.y = 1.39;
  g.add(glassBand);

  const npcRiderGroup = new THREE.Group();
  g.add(npcRiderGroup);
  g.userData.npcRiderGroup = npcRiderGroup;
  g.userData.vehicleKind = kind;
  g.userData.driverSeat = { x: 1.54, y: 1.15, z: -0.28, pose: 'bus' };

  // Uniformed Sajha Bus Driver with realistic face, driver cap & arms gripping steering wheel
  const bDriverJacket = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture('#1e3a8a', 'formal', maxAniso),
    roughness: 0.72,
  });
  const bDriverTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.19, 6, 8), bDriverJacket);
  bDriverTorso.position.set(1.54, 1.26, -0.28);
  npcRiderGroup.add(bDriverTorso);

  const bDriverHead = makeRealisticHead('#cd8c63', {
    mustache: true,
    mood: 'calm',
    hairHex: 0x18181b,
    scale: 0.68,
  });
  bDriverHead.position.set(1.56, 1.44, -0.28);
  npcRiderGroup.add(bDriverHead);

  const driverCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.088, 0.038, 12),
    bDriverJacket
  );
  driverCap.position.set(1.55, 1.515, -0.28);
  npcRiderGroup.add(driverCap);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.012, 0.12), darkSteelMat);
  capBrim.position.set(1.62, 1.498, -0.28);
  npcRiderGroup.add(capBrim);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.015, 6, 14), darkSteelMat);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = 0.52;
  steeringWheel.position.set(1.74, 1.3, -0.28);
  g.add(steeringWheel);

  [-1, 1].forEach((side) => {
    addLimbSegment(
      npcRiderGroup,
      new THREE.Vector3(1.56, 1.34, -0.28 + side * 0.095),
      new THREE.Vector3(1.73, 1.32, -0.28 + side * 0.095),
      0.025,
      bDriverJacket
    );
  });

  // Seated Nepali Passengers visible through Sajha Bus side windows
  const busPaxSpecs: { x: number; z: number; shirt: string; skin: string; tika?: boolean }[] = [
    { x: 0.62, z: 0.4, shirt: '#be185d', skin: '#dca782', tika: true },
    { x: -0.02, z: -0.4, shirt: '#f59e0b', skin: '#d4946b' },
    { x: -0.68, z: 0.4, shirt: '#0f766e', skin: '#e0b38d' },
    { x: -1.32, z: -0.4, shirt: '#334155', skin: '#c9865c' },
    { x: -1.32, z: 0.4, shirt: '#b91c1c', skin: '#dca782', tika: true },
  ];
  busPaxSpecs.forEach((pax) => {
    const pMat = new THREE.MeshStandardMaterial({ color: pax.shirt, roughness: 0.8 });
    const pTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.17, 6, 8), pMat);
    pTorso.position.set(pax.x, 1.3, pax.z);
    g.add(pTorso);
    const pHead = makeRealisticHead(pax.skin, {
      tika: pax.tika,
      mood: 'calm',
      hairHex: 0x18181b,
      scale: 0.66,
    });
    pHead.position.set(pax.x + 0.01, 1.47, pax.z);
    g.add(pHead);
  });

  // Interior ceiling strip glow (subtle warm bus cabin interior feel)
  const ceilingStrip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 0.24), cabinWallMat);
  ceilingStrip.position.y = 1.66;
  g.add(ceilingStrip);

  // Framed window pillars + rubber gaskets along sides
  [-1.38, -0.82, -0.26, 0.3, 0.86, 1.42].forEach((px) => {
    [-0.635, 0.635].forEach((pz) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.58, 0.05), greenMat);
      pillar.position.set(px, 1.39, pz);
      g.add(pillar);
    });
  });

  // Horizontal sliding-window bar + black rubber top/bottom gaskets on left & right walls
  [-0.642, 0.642].forEach((mz) => {
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(3.64, 0.026, 0.028), rotorMat);
    midBar.position.set(0, 1.49, mz);
    g.add(midBar);
    const topSeal = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.028, 0.032), darkSteelMat);
    topSeal.position.set(0, 1.66, mz);
    g.add(topSeal);
    const botSeal = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.028, 0.032), darkSteelMat);
    botSeal.position.set(0, 1.13, mz);
    g.add(botSeal);
  });

  // Front & Rear Folding Pneumatic Passenger Doors on both sides
  [-0.652, 0.652].forEach((dz) => {
    const zSign = dz > 0 ? 1 : -1;
    [-1.08, 1.12].forEach((dx) => {
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.18, 0.03), darkGreenMat);
      doorFrame.position.set(dx, 1.06, dz);
      g.add(doorFrame);

      const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.036), glassMat);
      doorGlass.position.set(dx, 1.34, dz + zSign * 0.002);
      g.add(doorGlass);

      const doorSplit = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.16, 0.042), darkSteelMat);
      doorSplit.position.set(dx, 1.06, dz + zSign * 0.004);
      g.add(doorSplit);

      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8), yellowMat);
      rail.position.set(dx + 0.23, 1.02, dz + zSign * 0.018);
      g.add(rail);
    });
  });

  // Front 2-piece panoramic windshield + rubber perimeter frame + wipers + LED Route Board
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 1.16), visorGlassMat);
  frontGlass.position.set(1.98, 1.4, 0);
  g.add(frontGlass);
  const fWsTop = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 1.2), darkSteelMat);
  fWsTop.position.set(1.985, 1.675, 0);
  g.add(fWsTop);
  const fWsBot = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 1.2), darkSteelMat);
  fWsBot.position.set(1.985, 1.125, 0);
  g.add(fWsBot);
  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.58, 0.045), darkSteelMat);
  centerMullion.position.set(1.985, 1.4, 0);
  g.add(centerMullion);

  [-0.28, 0.28].forEach((wz) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 0.018), darkSteelMat);
    wiper.position.set(2.01, 1.24, wz);
    wiper.rotation.x = 0.42;
    g.add(wiper);
  });

  const routeTex = makeSignTexture('लगनखेल - रत्नपार्क', '#09090b', '#facc15', maxAniso);
  const routeBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.16),
    new THREE.MeshBasicMaterial({ map: routeTex })
  );
  routeBoard.rotation.y = Math.PI / 2;
  routeBoard.position.set(2.0, 1.79, 0);
  g.add(routeBoard);

  // Slatted Front Radiator Grille
  const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.72), darkSteelMat);
  grilleBg.position.set(1.98, 0.74, 0);
  g.add(grilleBg);
  [0.65, 0.71, 0.77, 0.83].forEach((gy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.68), rotorMat);
    slat.position.set(1.985, gy, 0);
    g.add(slat);
  });

  // Yellow body stripe + Sajha Yatayat Nepali side banner
  const yStripe = new THREE.Mesh(new THREE.BoxGeometry(3.98, 0.14, 1.31), yellowMat);
  yStripe.position.y = 0.86;
  g.add(yStripe);

  const busSignTex = makeSignTexture('साझा यातायात', '#15803d', '#fef08a', maxAniso);
  const busSignMat = new THREE.MeshBasicMaterial({ map: busSignTex });
  const busSignF = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.32), busSignMat);
  busSignF.position.set(0.02, 0.62, 0.656);
  g.add(busSignF);
  const busSignB = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.32), busSignMat);
  busSignB.rotation.y = Math.PI;
  busSignB.position.set(0.02, 0.62, -0.656);
  g.add(busSignB);

  // Long-Arm Side Rear-View Mirrors with reflective silver glass
  [-0.68, 0.68].forEach((mz) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.022, 0.022), darkSteelMat);
    arm.position.set(2.06, 1.56, mz);
    g.add(arm);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.23, 0.095), darkSteelMat);
    mirror.position.set(2.14, 1.47, mz * 1.08);
    g.add(mirror);
    const bMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.205), mirrorGlassMat);
    bMirrorGlass.rotation.y = -Math.PI / 2;
    bMirrorGlass.position.set(2.118, 1.47, mz * 1.08);
    g.add(bMirrorGlass);
  });

  // Roof AC Pods with cooling vents + amber marker lights
  [-0.9, 0.75].forEach((ax) => {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.78), rimMat);
    ac.position.set(ax, 1.98, 0);
    g.add(ac);
    const acVent = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.58), darkSteelMat);
    acVent.position.set(ax, 2.04, 0);
    g.add(acVent);
  });
  [-0.48, 0.48].forEach((mz) => {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), blinkerMat);
    marker.position.set(1.96, 1.88, mz);
    g.add(marker);
  });

  // Wrap-around Front & Rear Bumpers + License Plates + Optical Headlights
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 1.32), darkSteelMat);
  frontBumper.position.set(1.98, 0.42, 0);
  g.add(frontBumper);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 1.32), darkSteelMat);
  rearBumper.position.set(-1.98, 0.42, 0);
  g.add(rearBumper);

  const busPlateF = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.11),
    new THREE.MeshBasicMaterial({
      map: makeLicensePlateTexture('बा ५ ख २१४८', '#0f172a', '#ffffff', maxAniso),
    })
  );
  busPlateF.rotation.y = Math.PI / 2;
  busPlateF.position.set(2.055, 0.42, 0);
  g.add(busPlateF);

  const busPlateR = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.11),
    new THREE.MeshBasicMaterial({
      map: makeLicensePlateTexture('बा ५ ख २१४८', '#0f172a', '#ffffff', maxAniso),
    })
  );
  busPlateR.rotation.y = -Math.PI / 2;
  busPlateR.position.set(-2.055, 0.42, 0);
  g.add(busPlateR);

  [-0.44, 0.44].forEach((hz) => {
    const hlBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 14), rotorMat);
    hlBezel.rotation.z = Math.PI / 2;
    hlBezel.position.set(1.98, 0.64, hz);
    g.add(hlBezel);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), headlightMat);
    lamp.position.set(2.0, 0.64, hz);
    g.add(lamp);

    const bLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.076, 12, 10, -Math.PI * 0.5, Math.PI, 0, Math.PI),
      lensGlassMat
    );
    bLens.rotation.y = Math.PI / 2;
    bLens.position.set(2.0, 0.64, hz);
    g.add(bLens);

    const fBlink = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.09), blinkerMat);
    fBlink.position.set(1.99, 0.78, hz * 1.15);
    g.add(fBlink);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.14), tailLightMat);
    tail.position.set(-1.99, 0.7, hz);
    g.add(tail);
  });

  // Heavy-Duty Wheel Mudflaps + Y-Spoke Wheels with Brake Discs
  [
    [-1.18, 0.58],
    [1.18, 0.58],
    [-1.18, -0.58],
    [1.18, -0.58],
  ].forEach(([wx, wz]) => {
    g.add(makeWheel(wx, 0.3, wz, 0.3, 0.18, true));
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.2), tireMat);
    flap.position.set(wx - 0.32, 0.2, wz);
    g.add(flap);
  });

  return finalizeVehicleScale(1.48);
}

// ============================================================================
// 5. REALISTIC ANIMATED NEPALI STREET DOG (Walk, Sit, Tail Wag & Bark)
// ============================================================================

export interface DogRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  tail: THREE.Group;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
  anchor: THREE.Object3D;
}

export function createStreetDog(): DogRig {
  const g = new THREE.Group();
  g.add(createContactShadow(0.32, 0.22, 0.45));

  const fur = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
  const darkFur = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
  const belly = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
  const pawPadMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.55 });

  // Body pivot centered at standing height y = 0.21; tilts up smoothly when sitting
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.21, 0);
  g.add(bodyPivot);

  // Main muscular torso aligned horizontally along +X
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.26, 10, 14), fur);
  torso.rotation.z = Math.PI / 2;
  torso.position.set(0.01, 0.02, 0);
  bodyPivot.add(torso);

  // Cream chest & underbelly
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.102, 12, 10), belly);
  chest.scale.set(1.0, 1.02, 0.92);
  chest.position.set(0.13, 0.015, 0);
  bodyPivot.add(chest);

  // Muscular rump/haunches
  [-0.068, 0.068].forEach((hz) => {
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), fur);
    haunch.scale.set(1.18, 0.96, 0.78);
    haunch.position.set(-0.115, 0.01, hz);
    bodyPivot.add(haunch);
  });

  // Helper to build articulated leg hanging down from shoulder/hip pivot
  const makeLeg = (xPos: number, zPos: number, isHind: boolean) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, -0.01, zPos);
    bodyPivot.add(legPivot);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(isHind ? 0.032 : 0.026, 0.145, 6, 8),
      fur
    );
    upper.position.set(0, -0.09, 0);
    legPivot.add(upper);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.029, 8, 8), belly);
    paw.scale.set(1.32, 0.62, 0.95);
    paw.position.set(0.016, -0.18, 0);
    legPivot.add(paw);

    return legPivot;
  };

  const frontLeftLeg = makeLeg(0.13, -0.064, false);
  const frontRightLeg = makeLeg(0.13, 0.064, false);
  const backLeftLeg = makeLeg(-0.12, -0.074, true);
  const backRightLeg = makeLeg(-0.12, 0.074, true);

  // Neck & Red Leather Collar + Hanging Brass Bell
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.082, 0.12, 10), fur);
  neck.position.set(0.185, 0.075, 0);
  neck.rotation.z = -0.45;
  bodyPivot.add(neck);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.074, 0.014, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 })
  );
  collar.rotation.y = Math.PI / 2;
  collar.rotation.x = 0.42;
  collar.position.set(0.19, 0.078, 0);
  bodyPivot.add(collar);

  const tagBell = new THREE.Mesh(
    new THREE.SphereGeometry(0.017, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.9 })
  );
  tagBell.position.set(0.255, 0.038, 0);
  bodyPivot.add(tagBell);

  // Articulated Head Pivot (turns, nods, perks up when barking)
  const head = new THREE.Group();
  head.position.set(0.225, 0.145, 0);
  bodyPivot.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 14), fur);
  head.add(skull);

  // Upper snout & nose
  const upperSnout = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.062, 6, 8), belly);
  upperSnout.rotation.z = Math.PI / 2 + 0.04;
  upperSnout.position.set(0.095, -0.01, 0);
  head.add(upperSnout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), pawPadMat);
  nose.position.set(0.142, 0.002, 0);
  head.add(nose);

  // Articulated Lower Jaw Pivot + Pink Tongue (opens smoothly on bark!)
  const jaw = new THREE.Group();
  jaw.position.set(0.048, -0.036, 0);
  head.add(jaw);

  const lowerMuzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.052, 6, 8), belly);
  lowerMuzzle.rotation.z = Math.PI / 2;
  lowerMuzzle.position.set(0.042, 0, 0);
  jaw.add(lowerMuzzle);

  const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.032, 4, 6), tongueMat);
  tongue.rotation.z = Math.PI / 2;
  tongue.scale.set(1, 0.45, 1.1);
  tongue.position.set(0.048, 0.012, 0);
  jaw.add(tongue);

  // Semi-perked Nepali Pariah ears + eyes + brow dots
  [-0.058, 0.058].forEach((ez) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.033, 0.09, 8), darkFur);
    ear.position.set(-0.02, 0.092, ez * 1.12);
    ear.rotation.x = ez < 0 ? -0.4 : 0.4;
    ear.rotation.z = 0.22;
    head.add(ear);

    const browDot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), belly);
    browDot.position.set(0.068, 0.042, ez * 0.65);
    head.add(browDot);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), pawPadMat);
    eye.position.set(0.082, 0.022, ez * 0.68);
    head.add(eye);
  });

  // Projected anchor above the dog's head for "भौ! भौ!" speech bubble
  const anchor = new THREE.Object3D();
  anchor.position.set(0.03, 0.24, 0);
  head.add(anchor);

  // Articulated curled tail pivoting at rump
  const tail = new THREE.Group();
  tail.position.set(-0.17, 0.055, 0);
  bodyPivot.add(tail);

  const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.16, 6, 8), fur);
  tailMesh.position.set(-0.055, 0.06, 0);
  tailMesh.rotation.z = 0.72;
  tail.add(tailMesh);

  return {
    group: g,
    bodyPivot,
    head,
    jaw,
    tail,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
    anchor,
  };
}

export interface CatRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  tailTip: THREE.Group;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
  anchor: THREE.Object3D;
}

export function createStrayCat(): CatRig {
  const g = new THREE.Group();
  g.add(createContactShadow(0.22, 0.16, 0.38));

  const gingerFur = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.84 });
  const tabbyStripe = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.86 });
  const creamFur = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.84 });
  const pinkNoseMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.55 });
  const eyeIrisMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.25,
    roughness: 0.25,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.2 });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.145, 0);
  g.add(bodyPivot);

  // Sleek feline torso aligned along +X
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.19, 8, 12), gingerFur);
  torso.rotation.z = Math.PI / 2;
  torso.position.set(0, 0.01, 0);
  bodyPivot.add(torso);

  // Calico / tabby dorsal saddle & soft cream chest bib
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), tabbyStripe);
  saddle.scale.set(1.4, 0.72, 0.92);
  saddle.position.set(-0.02, 0.032, 0);
  bodyPivot.add(saddle);

  const chestBib = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), creamFur);
  chestBib.scale.set(0.92, 0.96, 0.88);
  chestBib.position.set(0.095, 0.005, 0);
  bodyPivot.add(chestBib);

  const makeLeg = (xPos: number, zPos: number, isHind: boolean) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, -0.01, zPos);
    bodyPivot.add(legPivot);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(isHind ? 0.023 : 0.019, 0.105, 5, 8),
      gingerFur
    );
    upper.position.set(0, -0.062, 0);
    legPivot.add(upper);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), creamFur);
    paw.scale.set(1.25, 0.6, 0.95);
    paw.position.set(0.012, -0.122, 0);
    legPivot.add(paw);

    return legPivot;
  };

  const frontLeftLeg = makeLeg(0.095, -0.044, false);
  const frontRightLeg = makeLeg(0.095, 0.044, false);
  const backLeftLeg = makeLeg(-0.09, -0.048, true);
  const backRightLeg = makeLeg(-0.09, 0.048, true);

  // Articulated Feline Head
  const head = new THREE.Group();
  head.position.set(0.145, 0.095, 0);
  bodyPivot.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 12), gingerFur);
  skull.scale.set(0.98, 0.94, 1.06);
  head.add(skull);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), creamFur);
  muzzle.scale.set(1.0, 0.78, 1.12);
  muzzle.position.set(0.056, -0.018, 0);
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.011, 7, 7), pinkNoseMat);
  nose.position.set(0.086, -0.008, 0);
  head.add(nose);

  // Perked Triangular Cat Ears + Inner Pink + Whiskers + Emerald Eyes
  [-0.045, 0.045].forEach((ez) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.027, 0.068, 4), tabbyStripe);
    ear.position.set(-0.005, 0.074, ez);
    ear.rotation.y = Math.PI / 4;
    ear.rotation.x = ez < 0 ? -0.25 : 0.25;
    head.add(ear);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.042, 4), pinkNoseMat);
    innerEar.position.set(0.005, 0.071, ez);
    innerEar.rotation.y = Math.PI / 4;
    innerEar.rotation.x = ez < 0 ? -0.25 : 0.25;
    head.add(innerEar);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeIrisMat);
    eye.position.set(0.058, 0.016, ez * 0.72);
    head.add(eye);

    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, 0.005), pupilMat);
    pupil.position.set(0.069, 0.016, ez * 0.72);
    head.add(pupil);

    // Delicate white whiskers
    [-0.12, 0.08].forEach((ang) => {
      const whisker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0018, 0.0012, 0.052, 4),
        whiskerMat
      );
      whisker.rotation.x = Math.PI / 2;
      whisker.rotation.z = ang;
      whisker.position.set(0.064, -0.016, ez * 0.95);
      head.add(whisker);
    });
  });

  // Projected anchor above cat head
  const anchor = new THREE.Object3D();
  anchor.position.set(0.02, 0.19, 0);
  head.add(anchor);

  // Two-segment articulated S-curved tail
  const tail = new THREE.Group();
  tail.position.set(-0.12, 0.035, 0);
  bodyPivot.add(tail);

  const tailSeg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.11, 5, 7), gingerFur);
  tailSeg1.position.set(-0.035, 0.055, 0);
  tailSeg1.rotation.z = 0.56;
  tail.add(tailSeg1);

  const tailTip = new THREE.Group();
  tailTip.position.set(-0.072, 0.105, 0);
  tail.add(tailTip);

  const tailSeg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.09, 5, 7), creamFur);
  tailSeg2.position.set(-0.015, 0.045, 0);
  tailSeg2.rotation.z = -0.32;
  tailTip.add(tailSeg2);

  return {
    group: g,
    bodyPivot,
    head,
    tail,
    tailTip,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
    anchor,
  };
}

export function createSukundaLampMesh(): THREE.Group {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.18,
    metalness: 0.92,
    bumpMap: getHammeredBump(),
    bumpScale: 0.002,
  });

  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.075, 0),
    new THREE.Vector2(0.04, 0.05),
    new THREE.Vector2(0.022, 0.16),
    new THREE.Vector2(0.072, 0.21),
    new THREE.Vector2(0.03, 0.22),
    new THREE.Vector2(0, 0.2),
  ];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 22), brass));

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.022, 0.055, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 2.6,
    })
  );
  flame.position.y = 0.25;
  g.add(flame);

  return g;
}

export function createMarigoldGarlandMesh(): THREE.Group {
  const g = new THREE.Group();
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72 });

  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = -2.2 + t * 4.4;
    const sag = Math.sin(t * 3 * Math.PI);
    const y = 2.48 - Math.abs(sag) * 0.24;
    const flower = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.06, 1),
      i % 2 === 0 ? orangeMat : yellowMat
    );
    flower.position.set(x, y, 0.45);
    g.add(flower);
  }

  return g;
}

interface TreeBlueprint {
  baseY: number;
  baseMeshes: THREE.Mesh[];
  canopyMeshes: THREE.Mesh[];
  contactShadowScale: [number, number, number];
}

const REALISTIC_TREE_BLUEPRINT_CACHE = new Map<string, TreeBlueprint>();

export function createRealisticTree(
  variant: 'peepal' | 'blossom' = 'peepal',
  withPlanter = true,
  maxAniso = 4
): { group: THREE.Group; canopyGroup: THREE.Group } {
  const cacheKey = `${variant}_${withPlanter ? 'p' : 'n'}`;
  let bp = REALISTIC_TREE_BLUEPRINT_CACHE.get(cacheKey);

  if (!bp) {
    const { barkTex, barkBump, leafTex, sprigTex } = getTreeTextures(variant, maxAniso);
    const baseTemp = new THREE.Group();
    const canopyTemp = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8c8275, roughness: 0.88 });
    const noShadowMats = new Set<THREE.Material>();

    if (withPlanter) {
      // Traditional octagonal Kathmandu Chautara brick planter with sandstone coping
      const planterBrick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.49, 0.53, 0.18, 8),
        new THREE.MeshStandardMaterial({
          map: makeTerracottaTexture('#8c3919', maxAniso),
          roughness: 0.86,
        })
      );
      planterBrick.position.y = 0.09;
      baseTemp.add(planterBrick);

      const copingSlab = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.52, 0.045, 8),
        stoneMat
      );
      copingSlab.position.y = 0.185;
      baseTemp.add(copingSlab);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 0.055, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.95 })
      );
      soil.position.y = 0.19;
      baseTemp.add(soil);
    } else {
      // Natural mossy earth mound & weathered base stones
      const mound = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.56, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0x3f4f28, roughness: 0.95 })
      );
      mound.position.y = 0.07;
      baseTemp.add(mound);
    }

    const barkMat = new THREE.MeshStandardMaterial({
      map: barkTex,
      bumpMap: barkBump,
      bumpScale: 0.022,
      roughness: 0.9,
    });

    const baseY = withPlanter ? 0.19 : 0.06;

    // Exposed twisting flared buttress roots + mossy root pebbles
    for (let r = 0; r < 6; r++) {
      const a = (r * Math.PI * 2) / 6 + (r % 2) * 0.18;
      const rootReach = 0.3 + (r % 2) * 0.06;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, baseY + 0.3, 0),
        new THREE.Vector3(Math.cos(a) * 0.15, baseY + 0.12, Math.sin(a) * 0.15),
        new THREE.Vector3(
          Math.cos(a + 0.14) * rootReach,
          baseY + 0.01,
          Math.sin(a + 0.14) * rootReach
        ),
      ]);
      baseTemp.add(new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 7, 0.048, 6, false), barkMat));

      if (r % 2 === 0) {
        const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), stoneMat);
        pebble.scale.set(1.2, 0.65, 1.0);
        pebble.position.set(
          Math.cos(a + 0.4) * 0.28,
          baseY + 0.02,
          Math.sin(a + 0.4) * 0.28
        );
        baseTemp.add(pebble);
      }
    }

    // Naturally curved gnarled Lathe trunk with slight organic lean
    const trunkProfile = [
      new THREE.Vector2(0.19, 0),
      new THREE.Vector2(0.145, 0.32),
      new THREE.Vector2(0.125, 0.72),
      new THREE.Vector2(0.112, 1.16),
      new THREE.Vector2(0.095, 1.54),
      new THREE.Vector2(0.072, 1.82),
    ];
    const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkProfile, 12), barkMat);
    trunk.position.y = baseY;
    baseTemp.add(trunk);

    const twigTips: THREE.Vector3[] = [];
    const limbAngles = [0.15, 1.22, 2.32, 3.38, 4.46, 5.48];
    limbAngles.forEach((a, idx) => {
      const reach = 0.78 + (idx % 3) * 0.14;
      const rise = 0.58 + (idx % 2) * 0.24;
      const midPt = new THREE.Vector3(
        Math.cos(a) * (reach * 0.48),
        rise * 0.52,
        Math.sin(a) * (reach * 0.48)
      );
      const tipPt = new THREE.Vector3(Math.cos(a) * reach, rise, Math.sin(a) * reach);
      const limbCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), midPt, tipPt]);
      canopyTemp.add(new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 7, 0.045, 6, false), barkMat));
      twigTips.push(tipPt);

      // Secondary forked twigs sprouting upward and outward from each main limb
      for (const side of [-1, 1]) {
        const subAngle = a + side * 0.48;
        const subLen = 0.42 + (idx % 2) * 0.1;
        const subTip = new THREE.Vector3(
          midPt.x + Math.cos(subAngle) * subLen,
          midPt.y + 0.38 + (side > 0 ? 0.12 : 0),
          midPt.z + Math.sin(subAngle) * subLen
        );
        const twigCurve = new THREE.CatmullRomCurve3([
          midPt.clone(),
          midPt.clone().lerp(subTip, 0.5).add(new THREE.Vector3(0, 0.08, 0)),
          subTip,
        ]);
        canopyTemp.add(
          new THREE.Mesh(new THREE.TubeGeometry(twigCurve, 5, 0.022, 5, false), barkMat)
        );
        twigTips.push(subTip);
      }

      // Slender hanging Peepal aerial tendrils from lower boughs
      if (variant === 'peepal' && idx % 2 === 0) {
        const vineCurve = new THREE.CatmullRomCurve3([
          midPt.clone(),
          new THREE.Vector3(midPt.x * 1.08, midPt.y - 0.34, midPt.z * 1.08),
          new THREE.Vector3(midPt.x * 1.12, midPt.y - 0.68, midPt.z * 1.12),
        ]);
        canopyTemp.add(
          new THREE.Mesh(new THREE.TubeGeometry(vineCurve, 5, 0.011, 4, false), barkMat)
        );
      }
    });

    // Shaded inner foliage core for realistic crown density (casts soft canopy shadow!)
    const innerCoreMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      color: 0x1d4b22,
      roughness: 0.92,
    });
    const coreSpecs: [number, number, number, number][] = [
      [0, 0.68, 0, 0.44],
      [-0.36, 0.5, 0.24, 0.32],
      [0.38, 0.54, -0.2, 0.32],
      [0.04, 0.88, 0.08, 0.34],
    ];
    coreSpecs.forEach(([cx, cy, cz, cr]) => {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(cr, 1), innerCoreMat);
      core.scale.set(1.12, 0.85, 1.08);
      core.position.set(cx, cy, cz);
      canopyTemp.add(core);
    });

    // Curved alpha-cutout botanical leaf sprig cards (merged per material; inner core handles canopy shadows)
    const sprigGeo = new THREE.PlaneGeometry(0.76, 0.8, 2, 2);
    const sPos = sprigGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sPos.count; i++) {
      const sx = sPos.getX(i);
      const sy = sPos.getY(i);
      sPos.setZ(i, -(sx * sx + sy * sy) * 0.42);
    }
    sprigGeo.computeVertexNormals();

    const sprigMatSun = new THREE.MeshStandardMaterial({
      map: sprigTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.72,
      color: 0xf7fee7,
    });
    const sprigMatMid = new THREE.MeshStandardMaterial({
      map: sprigTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.78,
      color: 0xd9f99d,
    });
    noShadowMats.add(sprigMatSun);
    noShadowMats.add(sprigMatMid);

    const addSprigCluster = (center: THREE.Vector3, scale: number, seed: number) => {
      for (let p = 0; p < 2; p++) {
        const card = new THREE.Mesh(sprigGeo, (seed + p) % 3 === 0 ? sprigMatMid : sprigMatSun);
        card.position.copy(center);
        card.rotation.set(
          ((seed % 5) - 2) * 0.24 + p * 0.38,
          seed * 1.15 + p * 1.48,
          ((seed % 3) - 1) * 0.3
        );
        card.scale.setScalar(scale * (p === 0 ? 1.0 : 0.88));
        canopyTemp.add(card);
      }
    };

    twigTips.forEach((tip, idx) => {
      addSprigCluster(tip, idx < 6 ? 1.08 : 0.92, idx);
    });

    const apexPts: [number, number, number][] = [
      [0, 1.18, 0],
      [-0.38, 1.02, 0.24],
      [0.36, 1.04, -0.22],
      [0.12, 1.06, 0.42],
      [-0.14, 1.0, -0.4],
    ];
    apexPts.forEach(([ax, ay, az], idx) => {
      addSprigCluster(new THREE.Vector3(ax, ay, az), 1.02, idx + 20);
    });

    // Multi-petal 3D blossom clusters merged into 3 draw calls instead of 108 per tree!
    if (variant === 'blossom') {
      const petalMatA = new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        roughness: 0.48,
        side: THREE.DoubleSide,
      });
      const petalMatB = new THREE.MeshStandardMaterial({
        color: 0xfb7185,
        roughness: 0.46,
        side: THREE.DoubleSide,
      });
      const stamenMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 });
      noShadowMats.add(petalMatA);
      noShadowMats.add(petalMatB);
      noShadowMats.add(stamenMat);
      const petalGeo = new THREE.CircleGeometry(0.036, 5);
      const stamenGeo = new THREE.SphereGeometry(0.015, 5, 4);

      twigTips.forEach((tip, idx) => {
        const flower = new THREE.Group();
        flower.position.copy(tip).add(new THREE.Vector3(0, 0.08, 0));
        flower.rotation.set((idx % 3) * 0.3, idx * 0.9, 0.25);

        for (let p = 0; p < 5; p++) {
          const pa = (p * Math.PI * 2) / 5;
          const pet = new THREE.Mesh(petalGeo, idx % 2 === 0 ? petalMatA : petalMatB);
          pet.position.set(Math.cos(pa) * 0.032, 0.008, Math.sin(pa) * 0.032);
          pet.rotation.x = -Math.PI * 0.36;
          pet.rotation.z = -pa;
          flower.add(pet);
        }
        const center = new THREE.Mesh(stamenGeo, stamenMat);
        center.position.y = 0.012;
        flower.add(center);
        canopyTemp.add(flower);
      });
    }

    bp = {
      baseY,
      baseMeshes: mergeStaticHierarchyByMaterial(baseTemp, {
        noShadowMaterials: new Set<THREE.Material>([stoneMat]),
        markShared: true,
      }),
      canopyMeshes: mergeStaticHierarchyByMaterial(canopyTemp, {
        noShadowMaterials: noShadowMats,
        markShared: true,
      }),
      contactShadowScale: [0.84, 0.84, 0.44],
    };
    REALISTIC_TREE_BLUEPRINT_CACHE.set(cacheKey, bp);
  }

  const group = new THREE.Group();
  group.add(createContactShadow(...bp.contactShadowScale));
  for (const m of bp.baseMeshes) {
    const clone = new THREE.Mesh(m.geometry, m.material);
    if (m.userData.noShadow) clone.userData.noShadow = true;
    group.add(clone);
  }

  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, bp.baseY + 1.54, 0);
  for (const m of bp.canopyMeshes) {
    const clone = new THREE.Mesh(m.geometry, m.material);
    if (m.userData.noShadow) clone.userData.noShadow = true;
    canopyGroup.add(clone);
  }
  group.add(canopyGroup);

  return { group, canopyGroup };
}

export function createBloomingFlowerBed(
  style: 'marigold' | 'mixed' = 'marigold',
  maxAniso = 4
): { group: THREE.Group; flowerTops: THREE.Object3D[] } {
  const group = new THREE.Group();
  const flowerTops: THREE.Object3D[] = [];

  group.add(createContactShadow(0.36, 0.28, 0.46));

  // Carved terracotta planter trough grounded cleanly at y = 0
  const potMat = new THREE.MeshStandardMaterial({
    map: makeTerracottaTexture('#9a3412', maxAniso),
    roughness: 0.78,
  });
  const potRimMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.74,
  });

  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.34), potMat);
  trough.position.y = 0.1;
  group.add(trough);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.04, 0.39), potRimMat);
  rim.position.y = 0.21;
  group.add(rim);

  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(0.51, 0.03, 0.29),
    new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.95 })
  );
  soil.position.y = 0.205;
  group.add(soil);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const petalColors =
    style === 'marigold'
      ? [0xf97316, 0xfacc15, 0xfb923c, 0xfde047]
      : [0xe11d48, 0xf97316, 0xf43f5e, 0xfacc15];
  const centerMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });

  // Lush foliage base rosette + blooming multi-petal flowers
  for (let i = 0; i < 6; i++) {
    const px = -0.2 + (i % 3) * 0.2 + (i >= 3 ? 0.03 : -0.03);
    const pz = i < 3 ? -0.055 : 0.06;
    const stalkGroup = new THREE.Group();
    stalkGroup.position.set(px, 0.21, pz);
    group.add(stalkGroup);
    flowerTops.push(stalkGroup);

    const h = 0.16 + (i % 3) * 0.045;
    const leanX = (px > 0 ? 1 : -1) * 0.08;
    const leanZ = pz > 0 ? 0.08 : -0.06;
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanX * 0.5, h * 0.55, leanZ * 0.5),
      new THREE.Vector3(leanX, h, leanZ),
    ]);
    stalkGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 6, 0.0085, 6, false), stemMat));

    // Three radiating green garden leaves around lower stem
    for (let l = 0; l < 3; l++) {
      const la = (l * Math.PI * 2) / 3 + i;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), leafMat);
      leaf.scale.set(1.5, 0.22, 0.72);
      leaf.position.set(Math.cos(la) * 0.055, 0.045 + l * 0.025, Math.sin(la) * 0.055);
      leaf.rotation.set(0.32, la, 0.22);
      stalkGroup.add(leaf);
    }

    // Sculpted 3D multi-petal bloom head
    const bloom = new THREE.Group();
    bloom.position.set(leanX, h, leanZ);
    bloom.rotation.set(leanZ * 2.2, i * 0.8, -leanX * 2.2);
    const petalMat = new THREE.MeshStandardMaterial({
      color: petalColors[i % petalColors.length],
      roughness: 0.58,
    });

    const petalCount = style === 'marigold' ? 8 : 6;
    for (let p = 0; p < petalCount; p++) {
      const pa = (p * Math.PI * 2) / petalCount;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), petalMat);
      petal.scale.set(1.25, 0.35, 0.82);
      petal.position.set(Math.cos(pa) * 0.026, 0.004, Math.sin(pa) * 0.026);
      petal.rotation.set(0, -pa, 0.28);
      bloom.add(petal);
    }
    if (style === 'marigold') {
      for (let p = 0; p < 5; p++) {
        const pa = (p * Math.PI * 2) / 5 + 0.3;
        const innerPetal = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), petalMat);
        innerPetal.scale.set(1.1, 0.45, 0.75);
        innerPetal.position.set(Math.cos(pa) * 0.014, 0.014, Math.sin(pa) * 0.014);
        bloom.add(innerPetal);
      }
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), centerMat);
    core.position.y = 0.01;
    bloom.add(core);
    stalkGroup.add(bloom);
  }

  return { group, flowerTops };
}

// ============================================================================
// 6. VICE-CITY MEETS KATHMANDU MAIN PROTAGONIST HERO RIG
// ============================================================================

export interface HeroRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  head: THREE.Group;
  topi: THREE.Group;
  helmet: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  anchor: THREE.Object3D;
  weaponMeshes: Record<PickupWeaponId, THREE.Group>;
  muzzleFlash: THREE.Mesh;
}

export function createHeroCharacterMesh(maxAniso = 4): HeroRig {
  const g = new THREE.Group();
  g.add(createContactShadow(0.32, 0.25, 0.48));

  const bodyPivot = new THREE.Group();
  g.add(bodyPivot);

  const skinHex = '#e2a37d';
  const skinBumpTex = makeSkinBumpTexture();
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinHex,
    roughness: 0.48,
    bumpMap: skinBumpTex,
    bumpScale: 0.0024,
  });

  // 1. Authentic Cream Handloom Cotton Tunic + Open Slate-Blue-Grey Istakot + Cropped Grey Cotton Trousers
  const tunicTex = makeGarmentTexture('#e7decb', 'cotton', maxAniso);
  const tunicMat = new THREE.MeshStandardMaterial({
    map: tunicTex,
    roughness: 0.86,
  });
  const tunicSkirtMat = new THREE.MeshStandardMaterial({
    map: tunicTex,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  const istakotMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture('#4c606e', 'wool', maxAniso),
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const istakotTrimMat = new THREE.MeshStandardMaterial({ color: 0x35444e, roughness: 0.86 });

  const trouserMat = new THREE.MeshStandardMaterial({
    map: makeGarmentTexture('#6c6f73', 'cotton', maxAniso),
    roughness: 0.9,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.24,
    metalness: 0.88,
  });
  const watchDialMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });

  // 2. Relaxed Cropped Charcoal-Grey Cotton Trousers + Folded Cuffs + Anatomical Ankles & Street Sneakers
  const heroShoeUpperMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d5c,
    roughness: 0.62,
  });
  const heroShoeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xe7decb,
    roughness: 0.68,
  });
  const heroShoeSoleMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.78,
  });
  const heroShoeTreadMat = new THREE.MeshStandardMaterial({
    color: 0x785032,
    roughness: 0.9,
  });
  const heroLaceMat = new THREE.MeshStandardMaterial({
    color: 0xfafaf9,
    roughness: 0.66,
  });
  const heroSockMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3d1,
    roughness: 0.88,
  });

  const trouserProfile = [
    new THREE.Vector2(0, 0.115),
    new THREE.Vector2(0.058, 0.12),
    new THREE.Vector2(0.07, 0.26),
    new THREE.Vector2(0.078, 0.42),
    new THREE.Vector2(0.088, 0.62),
    new THREE.Vector2(0, 0.62),
  ];
  const trouserGeo = new THREE.LatheGeometry(trouserProfile, 18);

  const makeHeroLeg = (xPos: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.66, 0);

    const legMesh = new THREE.Mesh(trouserGeo, trouserMat);
    legMesh.position.y = -0.62;
    legPivot.add(legMesh);

    addDetailedLegAndShoe(legPivot, xPos, {
      style: 'sneaker',
      cuffY: -0.502,
      croppedAnkle: true,
      trouserMat,
      skinMat,
      upperMat: heroShoeUpperMat,
      accentMat: heroShoeAccentMat,
      soleMat: heroShoeSoleMat,
      treadMat: heroShoeTreadMat,
      laceMat: heroLaceMat,
      sockMat: heroSockMat,
    });
    return legPivot;
  };

  const leftLeg = makeHeroLeg(-0.105);
  const rightLeg = makeHeroLeg(0.105);
  bodyPivot.add(leftLeg, rightLeg);

  const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.174, 0.17, 0.125, 16), trouserMat);
  hip.scale.set(1.06, 1, 0.68);
  hip.position.y = 0.67;
  bodyPivot.add(hip);

  // 3. Cream Cotton Tunic + Round Bound Neckline + Open Slate-Blue-Grey Sleeveless Istakot Vest
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.68, 0);
  bodyPivot.add(torsoPivot);

  const torsoProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.172, 0.02),
    new THREE.Vector2(0.168, 0.18),
    new THREE.Vector2(0.198, 0.44),
    new THREE.Vector2(0.176, 0.53),
    new THREE.Vector2(0.074, 0.56),
    new THREE.Vector2(0, 0.56),
  ];
  const tunicTorso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 20), tunicMat);
  tunicTorso.scale.set(1.09, 1, 0.69);
  torsoPivot.add(tunicTorso);

  const shoulderYoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.29, 8, 12), tunicMat);
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.scale.set(1, 1, 0.78);
  shoulderYoke.position.set(0, 0.455, 0);
  torsoPivot.add(shoulderYoke);

  // Loose Cream Tunic Hem Skirt hanging naturally below the open vest over the grey trousers
  const tunicSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.178, 0.218, 0.25, 24, 1, true),
    tunicSkirtMat
  );
  tunicSkirt.scale.set(1.09, 1, 0.72);
  tunicSkirt.position.y = -0.075;
  torsoPivot.add(tunicSkirt);

  const skirtHemRoll = new THREE.Mesh(new THREE.TorusGeometry(0.216, 0.007, 6, 26), tunicMat);
  skirtHemRoll.rotation.x = Math.PI / 2;
  skirtHemRoll.scale.set(1.09, 0.72, 1);
  skirtHemRoll.position.y = -0.198;
  torsoPivot.add(skirtHemRoll);

  // Clean Round Bound Tunic Collar
  const tunicCollar = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.013, 8, 20), tunicMat);
  tunicCollar.rotation.x = Math.PI / 2;
  tunicCollar.position.set(0, 0.538, 0.006);
  torsoPivot.add(tunicCollar);

  // Tailored Open Sleeveless Slate-Blue-Grey Istakot Vest
  buildOpenIstakot(torsoPivot, 0, istakotMat, istakotTrimMat);

  // 4. Rolled-Up 3/4 Cream Cotton Sleeves + Layered Rolled Cuffs + Bare Forearms + 5-Finger Hands
  const makeHeroArm = (xPos: number, isLeft: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xPos, 0.455, 0);
    torsoPivot.add(armPivot);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), tunicMat);
    cap.scale.set(0.95, 1.05, 0.9);
    armPivot.add(cap);

    const upperSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.049, 0.17, 8, 12), tunicMat);
    upperSleeve.position.y = -0.115;
    armPivot.add(upperSleeve);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.22, 0);
    armPivot.add(forearmPivot);

    const elbowSleeve = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), tunicMat);
    forearmPivot.add(elbowSleeve);

    const upperForearmSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.042, 0.052, 12),
      tunicMat
    );
    upperForearmSleeve.position.y = -0.026;
    forearmPivot.add(upperForearmSleeve);

    // Sculpted layered rolled-up 3/4 sleeve cuff
    const rollOuter = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0125, 8, 16), tunicMat);
    rollOuter.rotation.x = Math.PI / 2;
    rollOuter.position.y = -0.056;
    forearmPivot.add(rollOuter);

    const rollFold = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0085, 6, 14), tunicMat);
    rollFold.rotation.x = Math.PI / 2;
    rollFold.position.y = -0.041;
    forearmPivot.add(rollFold);

    // Bare forearm & wrist skin below the rolled cuff
    const bareForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.033, 0.125, 8, 12), skinMat);
    bareForearm.position.y = -0.132;
    forearmPivot.add(bareForearm);

    const wristSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.027, 0.03, 10), skinMat);
    wristSkin.position.y = -0.205;
    forearmPivot.add(wristSkin);

    if (isLeft) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0045, 6, 14), brassMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.y = -0.198;
      forearmPivot.add(strap);
      const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 14), brassMat);
      watchCase.rotation.z = Math.PI / 2;
      watchCase.position.set(-0.032, -0.198, 0.006);
      forearmPivot.add(watchCase);
      const watchFace = new THREE.Mesh(new THREE.CircleGeometry(0.01, 12), watchDialMat);
      watchFace.rotation.y = -Math.PI / 2;
      watchFace.position.set(-0.036, -0.198, 0.006);
      forearmPivot.add(watchFace);
    }

    addDetailedHand(forearmPivot, new THREE.Vector3(0, -0.232, 0.006), {
      isLeft,
      skinMat,
      gripCurl: 0.24,
      handScale: 1.04,
    });
    return { armPivot, forearmPivot };
  };

  const leftArmRig = makeHeroArm(-0.212, true);
  const rightArmRig = makeHeroArm(0.212, false);

  // Hero Right Hand Weapon Mount (ALL hidden initially until Hero defeats police & loots pickups!)
  const heroWeaponMount = new THREE.Group();
  heroWeaponMount.position.set(0, -0.236, 0.012);
  rightArmRig.forearmPivot.add(heroWeaponMount);

  const heroToolsMesh = createToolsMesh();
  heroToolsMesh.scale.setScalar(1.1);
  heroToolsMesh.rotation.x = Math.PI * 0.44;
  heroToolsMesh.visible = false;
  heroWeaponMount.add(heroToolsMesh);

  const heroKhukuriMesh = createKhukuriMesh();
  heroKhukuriMesh.scale.setScalar(1.14);
  heroKhukuriMesh.rotation.x = Math.PI * 0.42;
  heroKhukuriMesh.visible = false;
  heroWeaponMount.add(heroKhukuriMesh);

  const heroGunMesh = createPistolMesh();
  heroGunMesh.scale.setScalar(1.22);
  heroGunMesh.rotation.x = Math.PI * 0.48;
  heroGunMesh.visible = false;
  heroWeaponMount.add(heroGunMesh);

  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.16, 6),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 })
  );
  muzzleFlash.rotation.x = Math.PI / 2;
  muzzleFlash.position.set(0, 0.036, 0.25);
  muzzleFlash.visible = false;
  muzzleFlash.userData.noShadow = true;
  heroGunMesh.add(muzzleFlash);

  const weaponMeshes: Record<PickupWeaponId, THREE.Group> = {
    tools: heroToolsMesh,
    khukuri: heroKhukuriMesh,
    gun: heroGunMesh,
  };

  // 5. Anatomical Neck & Expressive Rosy-Cheeked Nepali Face + Red Tilak Tika + Slate Nepali Topi
  const neckProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.082, 0),
    new THREE.Vector2(0.06, 0.028),
    new THREE.Vector2(0.052, 0.095),
    new THREE.Vector2(0.05, 0.115),
    new THREE.Vector2(0, 0.115),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckProfile, 16), skinMat);
  neck.position.y = 0.522;
  torsoPivot.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.72;
  torsoPivot.add(head);

  const faceTex = makeFaceTexture(
    skinHex,
    {
      browHex: '#18181b',
      tika: true,
      tikaStyle: 'tilak',
      stubble: false,
      mood: 'calm',
    },
    maxAniso
  );
  const skullMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.48,
    bumpMap: skinBumpTex,
    bumpScale: 0.0024,
  });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.142, 32, 24), skullMat);
  skull.rotation.y = -Math.PI / 2;
  skull.scale.set(0.98, 1.07, 0.93);
  head.add(skull);

  const jawContour = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), skinMat);
  jawContour.scale.set(0.95, 0.72, 0.94);
  jawContour.position.set(0, -0.094, 0.048);
  head.add(jawContour);

  const browRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.086, 6, 10), skinMat);
  browRidge.rotation.z = Math.PI / 2;
  browRidge.scale.set(0.8, 1, 0.65);
  browRidge.position.set(0, 0.036, 0.118);
  head.add(browRidge);

  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.84 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xb6685a, roughness: 0.65 });

  [-1, 1].forEach((side) => {
    const browArch = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.034, 4, 8), hairMat);
    browArch.rotation.z = Math.PI / 2 + side * -0.12;
    browArch.position.set(side * 0.042, 0.036, 0.128);
    head.add(browArch);

    const cheekBone = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), skinMat);
    cheekBone.scale.set(1.05, 0.78, 0.68);
    cheekBone.position.set(side * 0.056, -0.022, 0.102);
    cheekBone.rotation.y = side * 0.36;
    head.add(cheekBone);
  });

  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.026, 4, 8), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, -0.053, 0.127);
  head.add(upperLip);

  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.02, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.062, 0.124);
  head.add(lowerLip);

  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.032, 6, 10), skinMat);
  noseBridge.position.set(0, -0.001, 0.132);
  noseBridge.rotation.x = -0.25;
  head.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 12, 10), skinMat);
  noseTip.scale.set(1.04, 0.84, 0.92);
  noseTip.position.set(0, -0.021, 0.142);
  head.add(noseTip);

  const earConchaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skinHex).multiplyScalar(0.72),
    roughness: 0.72,
  });

  [-1, 1].forEach((side) => {
    const nostrilWing = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 8), skinMat);
    nostrilWing.scale.set(0.95, 0.85, 1.05);
    nostrilWing.position.set(side * 0.0125, -0.024, 0.136);
    head.add(nostrilWing);

    const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), skinMat);
    earOuter.scale.set(0.36, 1.06, 0.68);
    earOuter.position.set(side * 0.132, -0.004, -0.006);
    earOuter.rotation.y = side * -0.18;
    head.add(earOuter);

    const earInner = new THREE.Mesh(new THREE.TorusGeometry(0.0135, 0.0042, 6, 12), skinMat);
    earInner.scale.set(0.68, 1.1, 0.5);
    earInner.rotation.y = Math.PI / 2;
    earInner.position.set(side * 0.137, -0.003, -0.006);
    head.add(earInner);

    const earBowl = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), earConchaMat);
    earBowl.scale.set(0.3, 0.9, 0.65);
    earBowl.position.set(side * 0.136, -0.005, -0.005);
    head.add(earBowl);

    const earLobe = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 8), skinMat);
    earLobe.scale.set(0.55, 1.0, 0.8);
    earLobe.position.set(side * 0.132, -0.026, -0.004);
    head.add(earLobe);
  });

  // Low-profile neatly trimmed hair peeking around temples & nape beneath the tall Slate Topi
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.42),
    hairMat
  );
  hairTop.position.set(0, 0.024, -0.022);
  hairTop.rotation.x = -0.34;
  head.add(hairTop);

  const napeHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.052, 8, 12), hairMat);
  napeHair.scale.set(1.1, 1, 0.62);
  napeHair.position.set(0, -0.04, -0.095);
  napeHair.rotation.x = 0.24;
  head.add(napeHair);

  [-1, 1].forEach((side) => {
    const temple = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.048, 6, 8), hairMat);
    temple.scale.set(0.58, 1, 1.3);
    temple.position.set(side * 0.123, 0.018, 0.02);
    temple.rotation.x = 0.18;
    head.add(temple);
  });

  // Tall Slate-Blue-Grey Nepali Topi matching reference character
  const topi = createNepaliTopiMesh('slate', maxAniso);
  topi.scale.set(1.03, 1.04, 1.03);
  topi.position.set(0, 0.114, -0.006);
  topi.rotation.set(-0.08, 0, 0);
  head.add(topi);

  // Realistic Full-Face Hero Riding Helmet (shown automatically on motorbikes & scooters while Topi hides!)
  const helmet = createDetailedHelmetMesh(
    {
      style: 'full_face',
      shellHex: '#18181b',
      accentHex: '#b91c1c',
      visorOpen: true,
      scale: 1.02,
    },
    maxAniso
  );
  helmet.visible = false;
  head.add(helmet);

  const anchor = new THREE.Object3D();
  anchor.position.set(0, 1.73, 0);
  g.add(anchor);

  return {
    group: g,
    bodyPivot,
    torsoPivot,
    head,
    topi,
    helmet,
    leftArm: leftArmRig.armPivot,
    rightArm: rightArmRig.armPivot,
    leftForearm: leftArmRig.forearmPivot,
    rightForearm: rightArmRig.forearmPivot,
    leftLeg,
    rightLeg,
    anchor,
    weaponMeshes,
    muzzleFlash,
  };
}

export function createPoliceHelicopterMesh(maxAniso = 4): THREE.Group {
  const g = new THREE.Group();
  const propellers: THREE.Object3D[] = [];
  g.userData.propellers = propellers;

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.2,
    metalness: 0.38,
  });
  const whiteStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.18,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.28,
  });
  const navyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.34,
    metalness: 0.35,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3f3f46,
    roughness: 0.42,
    metalness: 0.72,
  });
  const aluminumMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.28,
    metalness: 0.82,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.36,
    metalness: 0.5,
  });
  const bladeTipMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.35,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const redStrobeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.8,
  });
  const blueStrobeMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 2.8,
  });
  const searchLensMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 3.4,
  });
  g.userData.policeRedMat = redStrobeMat;
  g.userData.policeBlueMat = blueStrobeMat;

  // 1. Tactical Skid Gear + Boarding Step Rails
  const addSkidStrut = (a: THREE.Vector3, b: THREE.Vector3) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), steelMat);
    strut.position.addVectors(a, b).multiplyScalar(0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    g.add(strut);
  };
  [-0.68, 0.68].forEach((sz) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 10), steelMat);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0.1, 0.05, sz);
    g.add(skid);
    const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.42, 10), steelMat);
    toe.rotation.z = -Math.PI * 0.32;
    toe.position.set(1.5, 0.17, sz);
    g.add(toe);
    const stepBoard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.032, 0.14), aluminumMat);
    stepBoard.position.set(-0.08, 0.28, sz * 1.05);
    g.add(stepBoard);
    addSkidStrut(
      new THREE.Vector3(0.74, 0.05, sz),
      new THREE.Vector3(0.64, 0.54, sz * 0.62)
    );
    addSkidStrut(
      new THREE.Vector3(-0.56, 0.05, sz),
      new THREE.Vector3(-0.5, 0.54, sz * 0.62)
    );
  });

  // 2. Sculpted Tactical Airframe + Police Livery Placards + Canopy
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.08, 0.5);
  cabinShape.lineTo(0.92, 0.46);
  cabinShape.quadraticCurveTo(1.68, 0.52, 1.64, 0.9);
  cabinShape.quadraticCurveTo(1.24, 1.48, 0.66, 1.66);
  cabinShape.lineTo(-0.96, 1.68);
  cabinShape.lineTo(-1.22, 1.08);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.04,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 4,
  });
  cabinGeo.translate(0, 0, -0.52);
  g.add(new THREE.Mesh(cabinGeo, hullMat));

  const policeAirTex = makeSignTexture('नेपाल प्रहरी · POLICE AIR', '#1e3a8a', '#fef08a', maxAniso);
  // Sliding Door Rails, Wire-Strike Cutters & Belly Antennas
  [-0.59, 0.59].forEach((fz) => {
    const zSign = fz > 0 ? 1 : -1;
    const whiteBand = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.02), whiteStripeMat);
    whiteBand.position.set(-0.08, 0.72, fz);
    g.add(whiteBand);
    const redBand = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.048, 0.022), crimsonMat);
    redBand.position.set(-0.08, 0.64, fz);
    g.add(redBand);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.028, 0.032), aluminumMat);
    rail.position.set(-0.32, 1.46, fz + zSign * 0.012);
    g.add(rail);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.02), steelMat);
    doorFrame.position.set(-0.18, 1.2, fz);
    g.add(doorFrame);

    const doorWin = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.38), visorMat);
    doorWin.rotation.y = zSign > 0 ? 0 : Math.PI;
    doorWin.position.set(-0.18, 1.2, fz + zSign * 0.015);
    g.add(doorWin);

    // Tactical Hailer Loudspeaker Pod mounted on side hardpoint
    const speakerBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.14), steelMat);
    speakerBox.position.set(0.24, 0.54, fz + zSign * 0.08);
    g.add(speakerBox);
    const speakerHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.08, 10), aluminumMat);
    speakerHorn.rotation.z = Math.PI / 2;
    speakerHorn.position.set(0.35, 0.54, fz + zSign * 0.08);
    g.add(speakerHorn);

    const placard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.18),
      new THREE.MeshBasicMaterial({ map: policeAirTex })
    );
    placard.rotation.y = zSign > 0 ? 0 : Math.PI;
    placard.position.set(-0.28, 0.9, fz + zSign * 0.018);
    g.add(placard);
  });

  const upperCutter = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.025), steelMat);
  upperCutter.position.set(0.86, 1.72, 0);
  upperCutter.rotation.z = -0.35;
  g.add(upperCutter);
  const lowerCutter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.025), steelMat);
  lowerCutter.position.set(1.26, 0.42, 0);
  lowerCutter.rotation.z = 0.35;
  g.add(lowerCutter);

  // Starboard Electric Tactical Hoist Winch
  const pWinchArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), navyMat);
  pWinchArm.position.set(0.08, 1.5, 0.68);
  g.add(pWinchArm);
  const pWinchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 12), aluminumMat);
  pWinchDrum.rotation.z = Math.PI / 2;
  pWinchDrum.position.set(0.08, 1.46, 0.76);
  g.add(pWinchDrum);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.72, 0.98), visorMat);
  canopy.position.set(1.22, 1.3, 0);
  canopy.rotation.z = 0.64;
  g.add(canopy);

  // Canopy Frame Mullions + Lower Chin Glass + Tactical Avionics Glare Console
  [-0.46, 0, 0.46].forEach((mz) => {
    const mull = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.7, 0.032), steelMat);
    mull.position.set(1.225, 1.3, mz);
    mull.rotation.z = 0.64;
    g.add(mull);
  });
  [-0.24, 0.24].forEach((cz) => {
    const chinWin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.34), visorMat);
    chinWin.position.set(1.46, 0.68, cz);
    chinWin.rotation.z = -0.35;
    g.add(chinWin);
  });
  const pConsole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.56), steelMat);
  pConsole.position.set(1.06, 0.88, 0);
  g.add(pConsole);
  const pMfd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  pMfd.rotation.y = -Math.PI / 2;
  pMfd.position.set(0.928, 0.92, 0);
  g.add(pMfd);

  // Two Uniformed Police Flight Officers inside Cockpit
  [-0.18, 0.18].forEach((pz) => {
    const pTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.16, 6, 8), navyMat);
    pTorso.position.set(0.62, 0.96, pz);
    g.add(pTorso);
    const pHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), whiteStripeMat);
    pHelmet.position.set(0.64, 1.18, pz);
    g.add(pHelmet);
    const pVisor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.12), steelMat);
    pVisor.position.set(0.71, 1.18, pz);
    g.add(pVisor);
  });

  // 3. Belly Searchlight Pod + Gimbal Yoke + Tactical Red/Blue Strobe Bar
  const lightBarPod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.42), steelMat);
  lightBarPod.position.set(0.55, 0.43, 0);
  g.add(lightBarPod);
  const redPod = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), redStrobeMat);
  redPod.position.set(0.55, 0.42, -0.22);
  g.add(redPod);
  const bluePod = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), blueStrobeMat);
  bluePod.position.set(0.55, 0.42, 0.22);
  g.add(bluePod);

  const searchYoke = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10), steelMat);
  searchYoke.position.set(1.46, 0.44, 0);
  g.add(searchYoke);
  const searchPod = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), steelMat);
  searchPod.position.set(1.48, 0.35, 0);
  g.add(searchPod);
  const searchLens = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.045, 12), searchLensMat);
  searchLens.rotation.x = Math.PI * 0.18;
  searchLens.position.set(1.52, 0.28, 0);
  g.add(searchLens);

  // 4. Twin Turbine Cowling + FOD Intakes + Titanium Exhausts + Articulated Swashplate Main Rotor
  const cowling = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.36, 0.68), navyMat);
  cowling.position.set(-0.26, 1.82, 0);
  g.add(cowling);
  const cowlingSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.24, 12), hullMat);
  cowlingSpine.rotation.z = Math.PI / 2;
  cowlingSpine.position.set(-0.26, 1.94, 0);
  g.add(cowlingSpine);

  [-0.2, 0.2].forEach((iz) => {
    const iRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 8, 12), aluminumMat);
    iRing.rotation.y = Math.PI / 2;
    iRing.position.set(0.42, 1.84, iz);
    g.add(iRing);
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.098, 0.34, 12), steelMat);
    exh.rotation.z = -Math.PI * 0.4;
    exh.rotation.y = iz > 0 ? 0.18 : -0.18;
    exh.position.set(-0.96, 1.88, iz * 1.12);
    g.add(exh);
  });

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.088, 0.36, 12), aluminumMat);
  mast.position.set(0.06, 2.1, 0);
  g.add(mast);
  const pSwashplate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.036, 16), crimsonMat);
  pSwashplate.position.set(0.06, 2.12, 0);
  g.add(pSwashplate);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0.06, 2.26, 0);
  mainRotor.userData.rotorAxis = 'y';
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.11, 14), steelMat);
  mainRotor.add(hub);
  const hubDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    hullMat
  );
  hubDome.position.y = 0.055;
  mainRotor.add(hubDome);
  for (let b = 0; b < 4; b++) {
    const holder = new THREE.Group();
    holder.rotation.y = (b * Math.PI) / 2;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.048, 0.095), aluminumMat);
    grip.position.x = 0.22;
    holder.add(grip);
    const pLink = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 6), aluminumMat);
    pLink.position.set(0.15, -0.075, 0.048);
    holder.add(pLink);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.024, 0.135), bladeMat);
    blade.position.x = 1.06;
    holder.add(blade);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.026, 0.13), bladeTipMat);
    tip.position.x = 2.02;
    tip.rotation.y = -0.14;
    holder.add(tip);
    mainRotor.add(holder);
  }
  g.add(mainRotor);
  propellers.push(mainRotor);

  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.2, 1.84, 12), hullMat);
  tailBoom.rotation.z = Math.PI / 2;
  tailBoom.position.set(-1.82, 1.3, 0);
  g.add(tailBoom);
  const tailShaftCover = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.065, 0.088), navyMat);
  tailShaftCover.position.set(-1.8, 1.42, 0);
  g.add(tailShaftCover);

  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.78, 0.075), crimsonMat);
  vFin.position.set(-2.6, 1.56, 0);
  vFin.rotation.z = 0.32;
  g.add(vFin);
  const hFin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 1.04), navyMat);
  hFin.position.set(-2.22, 1.3, 0);
  g.add(hFin);
  [-0.52, 0.52].forEach((ez) => {
    const endP = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.03), crimsonMat);
    endP.position.set(-2.24, 1.3, ez);
    g.add(endP);
  });
  const tailSkeg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.04), steelMat);
  tailSkeg.position.set(-2.46, 1.08, 0);
  tailSkeg.rotation.z = -0.32;
  g.add(tailSkeg);
  const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), redStrobeMat);
  tailStrobe.position.set(-2.74, 1.96, 0);
  g.add(tailStrobe);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(-2.64, 1.5, 0.11);
  tailRotor.userData.rotorAxis = 'z';
  const tailHub = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.08, 12), aluminumMat);
  tailHub.rotation.x = Math.PI / 2;
  tailRotor.add(tailHub);
  for (let b = 0; b < 4; b++) {
    const th = new THREE.Group();
    th.rotation.z = (b * Math.PI) / 2;
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.42, 0.022), bladeMat);
    tb.position.y = 0.22;
    th.add(tb);
    const tTip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.075, 0.024), bladeTipMat);
    tTip.position.y = 0.42;
    th.add(tTip);
    tailRotor.add(th);
  }
  g.add(tailRotor);
  propellers.push(tailRotor);

  return g;
}

export function createPoliceStationMesh(maxAniso = 4): THREE.Group {
  const g = new THREE.Group();

  const ivoryWallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
  const navyTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.45,
    metalness: 0.25,
  });
  const crimsonTrimMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
  const glassLobbyMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.3,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.75,
  });
  const redBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 2.2,
  });
  const blueBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 2.2,
  });
  g.userData.policeRedMat = redBeaconMat;
  g.userData.policeBlueMat = blueBeaconMat;

  // 1. Stepped Granite Foundation Plinth & Main Two-Story Station Block
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.24, 4.4), graniteMat);
  plinth.position.set(0, 0.12, 0.15);
  g.add(plinth);

  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(7.4, 4.5, 3.6), ivoryWallMat);
  mainBody.position.set(0, 2.45, 0);
  g.add(mainBody);

  // Lower Navy Police Wainscoting & Mid Crimson-Blue Official Band
  const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(7.48, 1.1, 3.68), navyTrimMat);
  lowerSkirt.position.set(0, 0.72, 0);
  g.add(lowerSkirt);

  const redStripe = new THREE.Mesh(new THREE.BoxGeometry(7.52, 0.16, 3.72), crimsonTrimMat);
  redStripe.position.set(0, 2.48, 0);
  g.add(redStripe);
  const blueStripe = new THREE.Mesh(new THREE.BoxGeometry(7.52, 0.18, 3.72), navyTrimMat);
  blueStripe.position.set(0, 2.66, 0);
  g.add(blueStripe);

  // Rooftop Parapet Crown & Penthouse Dispatch Box
  const roofCornice = new THREE.Mesh(new THREE.BoxGeometry(7.72, 0.3, 3.92), navyTrimMat);
  roofCornice.position.set(0, 4.78, 0);
  g.add(roofCornice);

  const dispatchBox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 1.8), ivoryWallMat);
  dispatchBox.position.set(0, 5.36, -0.2);
  g.add(dispatchBox);

  // Glowing Red & Blue Police Station Roof Beacons + Radio Mast + Nepal Flag
  const redDome = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.34, 12), redBeaconMat);
  redDome.position.set(-1.1, 5.1, 1.55);
  g.add(redDome);
  const blueDome = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.34, 12), blueBeaconMat);
  blueDome.position.set(1.1, 5.1, 1.55);
  g.add(blueDome);

  const radioTower = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 2.1, 8), steelFrameMat);
  radioTower.position.set(-2.3, 5.9, -0.2);
  g.add(radioTower);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.1, 0.14, 12), ivoryWallMat);
  dish.rotation.x = Math.PI * 0.35;
  dish.position.set(-2.3, 6.75, 0.08);
  g.add(dish);

  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.3, 8), steelFrameMat);
  flagPole.position.set(2.35, 6.0, 0.2);
  g.add(flagPole);
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.lineTo(0.85, 0);
  flagShape.lineTo(0.32, 0.45);
  flagShape.lineTo(0.75, 0.45);
  flagShape.lineTo(0, 0.95);
  flagShape.closePath();
  const flagMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(flagShape),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, side: THREE.DoubleSide, roughness: 0.6 })
  );
  flagMesh.position.set(2.38, 6.15, 0.2);
  g.add(flagMesh);

  // 2. Front Entry Portico Canopy + Pillars + Double Glass Doors + Security Windows
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 1.25), navyTrimMat);
  porticoRoof.position.set(0, 2.42, 2.22);
  g.add(porticoRoof);
  [-1.4, 1.4].forEach((px) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.3, 12), ivoryWallMat);
    col.position.set(px, 1.26, 2.65);
    g.add(col);
  });

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.0, 0.14), steelFrameMat);
  doorFrame.position.set(0, 1.18, 1.82);
  g.add(doorFrame);
  const lobbyGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.82), glassLobbyMat);
  lobbyGlass.position.set(0, 1.18, 1.9);
  g.add(lobbyGlass);

  // Upper & Lower Barred Duty Room Windows
  [-2.45, -1.55, 1.55, 2.45].forEach((wx) => {
    const upWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.98, 0.12), steelFrameMat);
    upWinFrame.position.set(wx, 3.65, 1.8);
    g.add(upWinFrame);
    const upWin = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.86), glassLobbyMat);
    upWin.position.set(wx, 3.65, 1.87);
    g.add(upWin);
  });
  [-2.4, 2.4].forEach((wx) => {
    const loWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.12), steelFrameMat);
    loWinFrame.position.set(wx, 1.62, 1.8);
    g.add(loWinFrame);
    const loWin = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.82), glassLobbyMat);
    loWin.position.set(wx, 1.62, 1.87);
    g.add(loWin);
  });

  // 3. Illuminated Illuminated Front Signboard ("नेपाल प्रहरी कार्यालय · POLICE OFFICE 100")
  const signBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(6.3, 0.72),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture('नेपाल प्रहरी कार्यालय · POLICE OFFICE 100', '#172554', '#fef08a', maxAniso),
    })
  );
  signBoard.position.set(0, 2.75, 2.87);
  g.add(signBoard);

  return g;
}
