import * as THREE from 'three';
import { createRealisticTree } from './models';
import {
  makeCarvedStoneTexture,
  makeHillTerrainTexture,
  makeHimalayanBumpTexture,
  makeHimalayanRockTexture,
  makeJhingatiRoofTexture,
  makeMandirWallTexture,
  makeRiverBumpTexture,
  makeRiverWaterTexture,
  makeStupaEyesTexture,
} from './textures';

export interface DistantLandscapeHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, rainIntensity: number, focusX?: number, focusZ?: number) => void;
  dispose: () => void;
}

function createSeededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

import {
  AREA_BANKS,
  AREA_BUILDINGS,
  AREA_ROADS,
  AREA_WEAPON_SHOPS,
  PHEWA_BARAHI_ISLAND,
  getDrivableSurfaceHeight,
  getGodawariStreamCenterX,
  getGodawariStreamHalfWidth,
  getOuterHillTerrainHeight,
  getRaptiRiverCenterZ,
  getRaptiRiverHalfWidth,
  getRiverCenterZ,
  getRiverHalfWidth,
  isInsidePhewaIsland,
  isInsidePhewaLake,
} from './streetAreaConfig';

export { getRiverCenterZ, getRiverHalfWidth };

function getDistToNearestOuterRoad(x: number, z: number): number {
  let bestSq = 998001;
  for (let i = 0; i < AREA_ROADS.length; i++) {
    const r = AREA_ROADS[i];
    const hw = r.width * 0.5;
    if (r.axis === 'x') {
      const dx = x < r.start ? r.start - x : x > r.end ? x - r.end : 0;
      const dz = Math.max(0, Math.abs(z - r.centerCoord) - hw);
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) bestSq = dSq;
    } else {
      const dz = z < r.start ? r.start - z : z > r.end ? z - r.end : 0;
      const dx = Math.max(0, Math.abs(x - r.centerCoord) - hw);
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) bestSq = dSq;
    }
  }
  return Math.sqrt(bestSq);
}

export function getValleyTerrainHeight(x: number, z: number): number {
  // Exact O(1) fast paths for flat urban basins (zero effect outside city interiors)
  if (x >= -53.0 && x <= 53.0 && z >= -12.5 && z <= 43.0) {
    return -0.22;
  }
  if (x >= 92.5 && x <= 158.0 && z >= -9.0 && z <= 45.5) {
    return -0.18;
  }
  if (x >= -293.0 && x <= -195.0 && z >= -33.0 && z <= 69.0) {
    return -0.22;
  }
  if (x >= 239.0 && x <= 357.0 && z >= -1.0 && z <= 113.0) {
    return -0.22;
  }
  if (x >= -67.0 && x <= 93.0 && z >= 153.0 && z <= 225.0) {
    return -0.22;
  }
  if (x >= 63.0 && x <= 199.0 && z <= -159.0 && z >= -211.0) {
    return 7.32;
  }

  const inBagmatiSpan = x >= -196.0 && x <= 218.0;
  const rCenter = getRiverCenterZ(x);
  const rHalfW = getRiverHalfWidth(x);
  const distRiver = inBagmatiSpan ? Math.abs(z - rCenter) : 999;

  // Far outer valley rim beyond all 5 connected Nepali cities
  const farNorthRim = smoothstep(-225.0, -285.0, z);
  const farSideRim = Math.max(smoothstep(-355.0, -425.0, x), smoothstep(375.0, 445.0, x));
  const farSouthRim = smoothstep(252.0, 305.0, z);

  const undulation =
    Math.sin(x * 0.045 + 0.4) * Math.cos(z * 0.052 - 0.3) * 3.1 +
    Math.sin(x * 0.11 - z * 0.07) * 1.45 +
    Math.cos(x * 0.22 + z * 0.18) * 0.45;

  const rimBoost =
    farNorthRim * (14.0 + Math.abs(Math.sin(x * 0.032)) * 6.5 + undulation * 0.7) +
    farSideRim * (7.5 + undulation * 0.65) +
    farSouthRim * (5.2 + undulation * 0.55);

  // Smooth base elevation shared directly with drivable roads & highways
  const baseOuterH = getOuterHillTerrainHeight(x, z);
  const roadDist = getDistToNearestOuterRoad(x, z);
  const offRoadSwellMask = smoothstep(1.4, 8.5, roadDist);
  const localBerm = offRoadSwellMask * Math.max(-0.4, undulation * 0.8 + 1.15);

  let h =
    baseOuterH +
    localBerm * smoothstep(52.0, 62.0, Math.max(Math.abs(x), Math.max(0, -z - 4), Math.max(0, z + 6))) +
    rimBoost;

  if (inBagmatiSpan) {
    const northBankClear = smoothstep(rHalfW + 0.6, rHalfW + 6.0, distRiver);
    h *= northBankClear;
  }

  // Scenic Himalayan river gorge opening along center-north (z in -82..-48)
  if (z < -48 && z > -140 && Math.abs(x) < 42) {
    const gorgeMask = 1 - smoothstep(3.0, 14.0, Math.abs(x + Math.sin(z * 0.06) * 2.2));
    h *= THREE.MathUtils.lerp(1.0, 0.42, gorgeMask);
  }

  // Dedicated scenic terraces for central Kathmandu temples north of Bagmati river
  const flattenPlateau = (px: number, pz: number, radius: number, targetY: number) => {
    const d = Math.hypot(x - px, z - pz);
    const blend = 1 - smoothstep(radius * 0.45, radius, d);
    h = THREE.MathUtils.lerp(h, targetY, blend);
  };

  flattenPlateau(-0.7, -26.0, 5.4, 0.95);
  flattenPlateau(5.8, -33.5, 8.2, 4.9);
  flattenPlateau(14.8, -24.2, 4.8, 1.35);
  flattenPlateau(-12.8, -23.6, 4.6, 0.9);
  // Pokhara World Peace Stupa Hilltop overlooking Phewa Lake
  flattenPlateau(-356.0, 58.0, 9.5, 6.2);

  // Central stone ghat path leading from street alley to the Bagmati footbridge
  const inCentralPath =
    Math.abs(x) < 2.6 && z <= -12.6 && z >= rCenter - rHalfW - 0.5;
  if (inCentralPath) {
    const pathBlend = 1 - smoothstep(1.4, 2.6, Math.abs(x));
    h = THREE.MathUtils.lerp(h, 0.08, pathBlend);
  }

  // Recessed Bagmati riverbed channel
  if (inBagmatiSpan && distRiver < rHalfW + 1.8) {
    const bankT = smoothstep(rHalfW - 0.5, rHalfW + 1.8, distRiver);
    const bedDepth = -1.25 + Math.sin(x * 0.25) * 0.08;
    h = THREE.MathUtils.lerp(bedDepth, Math.max(0.18, h), bankT);
  }

  // South Godawari Forest Khola ravine channel under Godawari Jungle Pul
  if (z >= 45.5 && z <= 94.0) {
    const gCenter = getGodawariStreamCenterX(z);
    const gHalf = getGodawariStreamHalfWidth(z);
    const distG = Math.abs(x - gCenter);
    if (distG < gHalf + 2.2) {
      const ravineMask = smoothstep(45.5, 48.0, z) * (1 - smoothstep(86.0, 94.0, z));
      const bankT = smoothstep(gHalf - 0.4, gHalf + 2.2, distG);
      const bedY = THREE.MathUtils.lerp(h, -0.75, ravineMask);
      h = THREE.MathUtils.lerp(bedY, h, bankT);
    }
  }

  // Pin outer roadbed terrain cleanly below road surface so hills never poke through highways
  if (roadDist < 4.2) {
    const outsideCore = Math.max(
      smoothstep(52.5, 57.0, Math.abs(x)),
      smoothstep(43.0, 47.5, z),
      smoothstep(-11.0, -15.5, z)
    );
    const exactRoadY = getDrivableSurfaceHeight(x, z) - 0.16;
    const roadBlend = (1 - smoothstep(0.6, 4.2, roadDist)) * outsideCore;
    h = THREE.MathUtils.lerp(h, exactRoadY, roadBlend);
  }

  // Keep expanded Kathmandu urban district flat below road/courtyard plane (-0.22)
  const inUrbanX = smoothstep(54.5, 61.5, Math.abs(x));
  const outUrbanZFront = smoothstep(44.0, 50.0, z);
  const outUrbanZBack = smoothstep(-13.4, -15.8, z);
  const urbanMask = Math.max(inUrbanX, outUrbanZFront, outUrbanZBack);
  h = THREE.MathUtils.lerp(-0.22, h, urbanMask);

  // Keep East Tribhuvan Airport plateau flat slightly below apron (-0.18)
  const airportFlatMask =
    smoothstep(83.5, 92.0, x) *
    (1 - smoothstep(159.0, 170.0, x)) *
    smoothstep(-16.0, -9.5, z) *
    (1 - smoothstep(46.0, 54.5, z));
  h = lerp(h, -0.18, airportFlatMask);

  // Regional City Basins: Pokhara (-0.22), Bhaktapur (-0.22), Chitwan (-0.22), Nagarkot (7.32)
  const pokharaFlat =
    smoothstep(-308.0, -294.0, x) *
    (1 - smoothstep(-194.0, -178.0, x)) *
    smoothstep(-48.0, -34.0, z) *
    (1 - smoothstep(70.0, 84.0, z));
  h = lerp(h, -0.22, pokharaFlat);

  const bhaktapurFlat =
    smoothstep(224.0, 238.0, x) *
    (1 - smoothstep(358.0, 374.0, x)) *
    smoothstep(-16.0, -2.0, z) *
    (1 - smoothstep(114.0, 128.0, z));
  h = lerp(h, -0.22, bhaktapurFlat);

  const chitwanFlat =
    smoothstep(-82.0, -68.0, x) *
    (1 - smoothstep(94.0, 108.0, x)) *
    smoothstep(140.0, 152.0, z) *
    (1 - smoothstep(226.0, 238.0, z));
  h = lerp(h, -0.22, chitwanFlat);

  const nagarkotFlat =
    smoothstep(48.0, 62.0, x) *
    (1 - smoothstep(200.0, 218.0, x)) *
    smoothstep(-146.0, -158.0, z) *
    (1 - smoothstep(-212.0, -228.0, z));
  h = lerp(h, 7.32, nagarkotFlat);

  // Pokhara Phewa Lake carved basin + Barahi Temple Island
  if (x >= -360.0 && x <= -290.0 && z >= -54.0 && z <= 82.0) {
    if (isInsidePhewaIsland(x, z)) {
      const islT =
        1 -
        smoothstep(
          PHEWA_BARAHI_ISLAND.radius * 0.45,
          PHEWA_BARAHI_ISLAND.radius,
          Math.hypot(x - PHEWA_BARAHI_ISLAND.x, z - PHEWA_BARAHI_ISLAND.z)
        );
      h = lerp(-0.35, 0.36, islT);
    } else if (isInsidePhewaLake(x, z)) {
      h = -1.35;
    }
  }

  // Far South Chitwan Rapti River channel
  if (x >= -112.0 && x <= 132.0 && z >= 232.0 && z <= 258.0) {
    const rpCenter = getRaptiRiverCenterZ(x);
    const rpHalf = getRaptiRiverHalfWidth(x);
    const distRp = Math.abs(z - rpCenter);
    if (distRp < rpHalf + 2.2) {
      const bankT = smoothstep(rpHalf - 0.5, rpHalf + 2.2, distRp);
      h = lerp(-1.12, Math.max(0.12, h), bankT);
    }
  }

  return h;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// 5-Octave domain-warped ridged multifractal Himalayan heightfield along the far Northern horizon
function getHimalayaHeight(x: number, z: number): number {
  const distZ = Math.max(0, -z - 242);
  const edgeFade =
    smoothstep(-242, -278, z) *
    (1 - Math.max(smoothstep(-380, -445, x), smoothstep(435, 505, x)));
  if (edgeFade <= 0.001) return 0;

  const wx = x + Math.sin(z * 0.025) * 14.0 + Math.cos(x * 0.018) * 7.5;
  const wz = z + Math.cos(x * 0.022) * 12.0;

  const ridge = (nx: number, nz: number) => {
    const s = Math.sin(nx) * Math.cos(nz) + 0.45 * Math.sin(nx * 0.7 - nz * 0.9);
    return Math.max(0, 1 - Math.abs(s) * 0.78);
  };

  const r1 = Math.pow(ridge(wx * 0.018 + 0.6, wz * 0.024 - 0.3), 1.85);
  const r2 = Math.pow(ridge(wx * 0.042 - wz * 0.028 + 1.4, wz * 0.045 + wx * 0.02), 1.75) * 0.56;
  const r3 = Math.pow(ridge(wx * 0.095 + wz * 0.05 - 0.8, wz * 0.098 - wx * 0.05), 1.65) * 0.28;
  const r4 = Math.pow(ridge(wx * 0.19 - 1.2, wz * 0.21 + 0.7), 1.5) * 0.14;
  const couloir = Math.pow(Math.abs(Math.sin(wx * 0.28 + wz * 0.12)), 0.75) * 0.09;

  // Monumental Himalayan Massifs spanning Pokhara (Annapurna/Machhapuchhre) -> Langtang -> Everest East
  const peaks: { px: number; pz: number; rx: number; rz: number; amp: number; rot: number }[] = [
    { px: -310, pz: -318, rx: 58, rz: 36, amp: 58, rot: 0.32 }, // Annapurna West / Machhapuchhre
    { px: -220, pz: -306, rx: 52, rz: 34, amp: 54, rot: -0.24 },
    { px: -125, pz: -322, rx: 55, rz: 35, amp: 52, rot: 0.38 }, // Manaslu / Ganesh Himal
    { px: -22, pz: -310, rx: 48, rz: 32, amp: 64, rot: -0.18 }, // Langtang Lirung
    { px: 42, pz: -324, rx: 50, rz: 34, amp: 68, rot: 0.22 },
    { px: 135, pz: -312, rx: 48, rz: 32, amp: 62, rot: -0.3 }, // Dorje Lakpa behind Nagarkot
    { px: 245, pz: -320, rx: 54, rz: 36, amp: 66, rot: 0.26 },
    { px: 345, pz: -315, rx: 58, rz: 36, amp: 72, rot: -0.2 }, // Sagarmatha / Everest East Massif
  ];

  let peakBoost = 0;
  for (const p of peaks) {
    const dx = x - p.px;
    const dz = z - p.pz;
    const c = Math.cos(p.rot);
    const s = Math.sin(p.rot);
    const lx = (dx * c - dz * s) / p.rx;
    const lz = (dx * s + dz * c) / p.rz;
    const spur = Math.min(Math.abs(lx), Math.abs(lz)) * 0.34;
    const dist = Math.hypot(lx, lz) - spur * 0.45;
    const t = Math.max(0, 1 - dist);
    if (t > 0) {
      peakBoost += Math.pow(t, 1.48) * p.amp;
    }
  }

  const alpineBase = (r1 + r2 + r3 + r4 - couloir) * (10.5 + Math.min(34, distZ * 0.45));
  return Math.max(0, (alpineBase + peakBoost) * edgeFade);
}

function createPrayerFlagString(
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  flagCount: number,
  flagSize: number,
  animatedFlags: { mesh: THREE.Object3D; phase: number }[]
): THREE.Group {
  const group = new THREE.Group();
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mid.y -= sag;

  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const ropeGeo = new THREE.TubeGeometry(curve, 14, 0.013, 4, false);
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  group.add(new THREE.Mesh(ropeGeo, ropeMat));

  const palette = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xeab308];
  const flagGeo = new THREE.PlaneGeometry(flagSize, flagSize * 1.25);
  flagGeo.translate(0, -flagSize * 0.62, 0);

  const flagMats = palette.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.78,
        side: THREE.DoubleSide,
      })
  );

  const dir = new THREE.Vector3().subVectors(end, start).normalize();
  const yaw = Math.atan2(dir.z, dir.x);

  for (let i = 1; i <= flagCount; i++) {
    const t = i / (flagCount + 1);
    const pt = curve.getPoint(t);
    const flag = new THREE.Mesh(flagGeo, flagMats[i % flagMats.length]);
    flag.position.copy(pt);
    flag.rotation.y = -yaw;
    group.add(flag);
    animatedFlags.push({ mesh: flag, phase: i * 0.75 + start.x * 0.4 });
  }

  return group;
}

// Helper to build a sculpted scalloped Jhingati Pagoda roof tier with upturned corners & corner bells
function createPagodaRoofTier(
  radius: number,
  height: number,
  roofMat: THREE.Material,
  woodMat: THREE.Material,
  goldMat: THREE.Material,
  withFrontBanner: boolean
): THREE.Group {
  const tier = new THREE.Group();

  // Subdivided square pyramid roof with curved Nepali pagoda droop & upturned corner tips
  const roofGeo = new THREE.ConeGeometry(radius, height, 4, 4);
  const pos = roofGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rNorm = Math.min(1, Math.hypot(x, z) / Math.max(0.01, radius));
    // Concave pagoda sweep + subtle corner lift
    const cornerFlare = Math.pow(rNorm, 2.2) * height * 0.24;
    const midSag = Math.sin(rNorm * Math.PI) * height * 0.1;
    pos.setY(i, y - midSag + cornerFlare);
  }
  roofGeo.computeVertexNormals();

  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.rotation.y = Math.PI / 4;
  tier.add(roof);

  // Carved dark timber eave beam & ornamental dentil trim under the roof skirt
  const eaveSpan = radius * 1.41;
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(eaveSpan, 0.075, eaveSpan),
    woodMat
  );
  trim.position.y = -height * 0.44;
  tier.add(trim);

  // 4 upturned golden corner finials + hanging brass temple bells (Ghanta) at the eaves
  const halfSpan = eaveSpan * 0.49;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * halfSpan;
      const cz = sz * halfSpan;
      const eaveBird = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), goldMat);
      eaveBird.position.set(cx, -height * 0.34, cz);
      eaveBird.rotation.z = -sx * 0.45;
      eaveBird.rotation.x = sz * 0.45;
      tier.add(eaveBird);

      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.1, 8), goldMat);
      bell.position.set(cx * 0.94, -height * 0.54, cz * 0.94);
      tier.add(bell);
    }
  }

  // Traditional gilded brass banner strip (Pata / Kinkini) running down front center roof slope
  if (withFrontBanner) {
    const slopeLen = Math.hypot(radius * 0.72, height);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.035, slopeLen),
      goldMat
    );
    banner.position.set(0, 0.02, radius * 0.36);
    banner.rotation.x = Math.atan2(height, radius * 0.72);
    tier.add(banner);
  }

  return tier;
}

// Hyper-Detailed 3-Tier Newari Pagoda Mandir (Nyatapola / Taleju Style)
function createNewariPagodaMandir(
  maxAniso: number,
  scale = 1,
  disposableTextures?: THREE.Texture[]
): THREE.Group {
  const mandir = new THREE.Group();

  const carvedStoneTex = makeCarvedStoneTexture(maxAniso);
  const mandirWallTex = makeMandirWallTexture(maxAniso);
  const jhingatiTex = makeJhingatiRoofTexture(maxAniso);
  jhingatiTex.repeat.set(3, 2);
  disposableTextures?.push(carvedStoneTex, mandirWallTex, jhingatiTex);

  const stoneMat = new THREE.MeshStandardMaterial({ map: carvedStoneTex, roughness: 0.88 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
  const brickWallMat = new THREE.MeshStandardMaterial({ map: mandirWallTex, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ map: jhingatiTex, roughness: 0.76 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b1d0f, roughness: 0.7 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.9,
  });

  // 1. Stone Courtyard Parapet Floor (Chauk) + 3-Stepped Peti Plinth
  const chauk = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 5.8), darkStoneMat);
  chauk.position.y = 0.07;
  mandir.add(chauk);

  const steps: [number, number, number][] = [
    [4.65, 0.38, 0.28],
    [3.85, 0.34, 0.64],
    [3.08, 0.32, 0.96],
  ];
  steps.forEach(([w, h, y]) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), stoneMat);
    step.position.y = y;
    mandir.add(step);
  });

  // Front ceremonial staircase with stone cheek walls
  for (let s = 0; s < 5; s++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.22, 0.36), darkStoneMat);
    tread.position.set(0, 0.14 + s * 0.21, 2.52 - s * 0.3);
    mandir.add(tread);
  }
  [-0.78, 0.78].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 1.55), stoneMat);
    cheek.position.set(cx, 0.48, 2.02);
    cheek.rotation.x = 0.54;
    mandir.add(cheek);
  });

  // Twin Carved Stone Guardian Lions (Singha) with manes & pedestals flanking stairs
  [-0.96, 0.96].forEach((lx) => {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.42), darkStoneMat);
    ped.position.set(lx, 0.56, 2.26);
    mandir.add(ped);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.34), stoneMat);
    body.position.set(lx, 0.92, 2.24);
    mandir.add(body);

    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), stoneMat);
    chest.position.set(lx, 1.06, 2.33);
    mandir.add(chest);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), darkStoneMat);
    head.position.set(lx, 1.19, 2.37);
    mandir.add(head);
  });

  // Ceremonial Brass Hanging Temple Bell (Ghanta) Archway + Diyo Lamp Stand at entrance
  const bellPostMat = woodMat;
  [-0.58, 0.58].forEach((bx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 8), bellPostMat);
    post.position.set(bx, 1.48, 2.38);
    mandir.add(post);
  });
  const bellBar = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.07, 0.08), bellPostMat);
  bellBar.position.set(0, 1.94, 2.38);
  mandir.add(bellBar);

  const mainBell = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 12), goldMat);
  mainBell.position.set(0, 1.76, 2.38);
  mandir.add(mainBell);

  const bellClapper = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), goldMat);
  bellClapper.position.set(0, 1.63, 2.38);
  mandir.add(bellClapper);

  // Brass Diyo Oil Lamp stand & Trident (Trishul) on side of courtyard
  const diyoStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.09, 0.72, 10), goldMat);
  diyoStem.position.set(1.85, 0.5, 2.25);
  mandir.add(diyoStem);
  const diyoBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.06, 0.09, 12), goldMat);
  diyoBowl.position.set(1.85, 0.88, 2.25);
  mandir.add(diyoBowl);

  // 2. Red-Brick Dachi Appa Sanctum + Pillared Timber Colonnade + Ornate Golden Torana
  const sanctum = new THREE.Mesh(new THREE.BoxGeometry(2.18, 1.62, 2.18), brickWallMat);
  sanctum.position.y = 1.92;
  mandir.add(sanctum);

  // Colonnade perimeter wooden pillars (12 carved pillars around ground gallery)
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const pZ = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 1.56, 8), woodMat);
      pZ.position.set(i * 1.18, 1.88, side * 1.32);
      mandir.add(pZ);

      if (i !== 0) {
        const pX = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 1.56, 8), woodMat);
        pX.position.set(side * 1.32, 1.88, i * 0.58);
        mandir.add(pX);
      }
    }
  }

  // Ornate carved wooden doorframe + gilded embossed doorway + golden Torana tympanum
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.24, 0.18), woodMat);
  doorFrame.position.set(0, 1.72, 1.1);
  mandir.add(doorFrame);

  const doorGold = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.92, 0.09), goldMat);
  doorGold.position.set(0, 1.62, 1.16);
  mandir.add(doorGold);

  const toranaBack = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.54, 4), goldMat);
  toranaBack.rotation.y = Math.PI / 4;
  toranaBack.scale.set(1.15, 1, 0.28);
  toranaBack.position.set(0, 2.38, 1.18);
  mandir.add(toranaBack);

  // 3. Three Progressive Flared Jhingati Pagoda Roofs + Tudal Struts + Upper Brick Cores
  const tiers: { y: number; roofR: number; roofH: number; coreW: number; coreH: number }[] = [
    { y: 2.94, roofR: 2.65, roofH: 0.78, coreW: 1.62, coreH: 0.98 },
    { y: 4.12, roofR: 2.04, roofH: 0.68, coreW: 1.12, coreH: 0.8 },
    { y: 5.14, roofR: 1.46, roofH: 0.62, coreW: 0.68, coreH: 0.45 },
  ];

  tiers.forEach((t, idx) => {
    // 8 diagonal carved wooden Tudal struts per tier supporting wide roof overhang
    for (let s = 0; s < 8; s++) {
      const ang = (s * Math.PI) / 4;
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.68, 0.085), woodMat);
      strut.position.set(
        Math.cos(ang) * (t.coreW * 0.62),
        t.y - 0.36,
        Math.sin(ang) * (t.coreW * 0.62)
      );
      strut.lookAt(0, t.y + 0.14, 0);
      mandir.add(strut);
    }

    const roofTier = createPagodaRoofTier(
      t.roofR,
      t.roofH,
      roofMat,
      woodMat,
      goldMat,
      true
    );
    roofTier.position.y = t.y;
    mandir.add(roofTier);

    if (idx < 2) {
      const upperBrick = new THREE.Mesh(
        new THREE.BoxGeometry(t.coreW, t.coreH, t.coreW),
        brickWallMat
      );
      upperBrick.position.y = t.y + t.coreH * 0.54;
      mandir.add(upperBrick);
    }
  });

  // 4. Ornate Crowning Golden Gajur Pinnacle + Parasol Rings
  const gajurBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.2, 14), goldMat);
  gajurBase.position.y = 5.52;
  mandir.add(gajurBase);

  const gajurRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16), goldMat);
  gajurRing.rotation.x = Math.PI / 2;
  gajurRing.position.y = 5.66;
  mandir.add(gajurRing);

  const gajurBulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), goldMat);
  gajurBulb.position.y = 5.84;
  mandir.add(gajurBulb);

  const gajurUmbrella = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.06, 14), goldMat);
  gajurUmbrella.position.y = 6.12;
  mandir.add(gajurUmbrella);

  const gajurSpire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 12), goldMat);
  gajurSpire.position.y = 6.48;
  mandir.add(gajurSpire);

  mandir.scale.setScalar(scale);
  return mandir;
}

// Hyper-Detailed Swayambhu / Boudha-Style Maha-Stupa (Chaitya)
function createNepaliStupa(
  maxAniso: number,
  animatedFlags: { mesh: THREE.Object3D; phase: number }[],
  scale = 1,
  disposableTextures?: THREE.Texture[]
): THREE.Group {
  const stupa = new THREE.Group();

  const stoneTex = makeCarvedStoneTexture(maxAniso);
  const eyesTex = makeStupaEyesTexture(maxAniso);
  disposableTextures?.push(stoneTex, eyesTex);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.86 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.2,
    metalness: 0.9,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.32,
    metalness: 0.82,
  });
  const harmikaMat = new THREE.MeshStandardMaterial({
    map: eyesTex,
    roughness: 0.38,
    metalness: 0.42,
  });

  // 1. 3-Tiered Mandala Plinth + Kora Parapet Wall + Brass Mani Prayer Wheels
  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.44, 5.8), stoneMat);
  plinth1.position.y = 0.22;
  stupa.add(plinth1);

  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.46, 4.9), whiteMat);
  plinth2.position.y = 0.67;
  stupa.add(plinth2);

  const plinth3 = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.36, 4.1), whiteMat);
  plinth3.position.y = 1.08;
  stupa.add(plinth3);

  // Brass Mani Prayer Wheels embedded along the front terrace wall
  for (let i = -3; i <= 3; i++) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10), goldMat);
    wheel.position.set(i * 0.56, 0.68, 2.48);
    stupa.add(wheel);
  }

  // 4 Corner Miniature Whitewashed Chaitya Turrets on terrace corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const miniBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.4, 0.56), whiteMat);
      miniBase.position.set(sx * 2.15, 1.1, sz * 2.15);
      stupa.add(miniBase);
      const miniDome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), whiteMat);
      miniDome.position.set(sx * 2.15, 1.32, sz * 2.15);
      stupa.add(miniDome);
      const miniSpire = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 8), goldMat);
      miniSpire.position.set(sx * 2.15, 1.66, sz * 2.15);
      stupa.add(miniSpire);
    }
  }

  // 2. Hemispherical White Garbha Dome + Saffron Petal Garland
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.88, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
    whiteMat
  );
  dome.position.y = 1.2;
  stupa.add(dome);

  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.62 });
  const petalGarland = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.065, 8, 28), saffronMat);
  petalGarland.rotation.x = Math.PI / 2;
  petalGarland.position.y = 2.38;
  stupa.add(petalGarland);

  // 4 Cardinal Golden Dhyani Buddha Shrine Niches around base of dome
  const cardinalDirs: [number, number, number][] = [
    [0, 1.88, 0],
    [0, -1.88, Math.PI],
    [1.88, 0, Math.PI / 2],
    [-1.88, 0, -Math.PI / 2],
  ];
  cardinalDirs.forEach(([nx, nz, ry]) => {
    const shrine = new THREE.Group();
    shrine.position.set(nx, 1.54, nz);
    shrine.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.66, 0.24), goldMat);
    shrine.add(frame);
    const arch = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.36, 4), copperMat);
    arch.rotation.y = Math.PI / 4;
    arch.position.y = 0.44;
    shrine.add(arch);
    stupa.add(shrine);
  });

  // 3. Ornate Golden Harmika with Wisdom Eyes + Upper Crown Molding
  const harmika = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.96), harmikaMat);
  harmika.position.y = 3.24;
  stupa.add(harmika);

  const harmikaCap = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.1, 1.08), goldMat);
  harmikaCap.position.y = 3.56;
  stupa.add(harmikaCap);

  // 4. 13-Stepped Golden Chhatravali Spire + Pierced Parasol Canopy (Chhatra)
  for (let i = 0; i < 13; i++) {
    const r = 0.5 - i * 0.031;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, 0.1, 16), goldMat);
    disc.position.y = 3.66 + i * 0.115;
    stupa.add(disc);
  }

  const umbrellaRim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.09, 16), goldMat);
  umbrellaRim.position.y = 5.24;
  stupa.add(umbrellaRim);

  const gajurCrown = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
  gajurCrown.position.y = 5.42;
  stupa.add(gajurCrown);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.48, 10), goldMat);
  finial.position.y = 5.68;
  stupa.add(finial);

  // 5. Twin Whitewashed Votive Pratapa Pillars flanking front approach
  [-2.9, 2.9].forEach((px) => {
    const pillarBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), stoneMat);
    pillarBase.position.set(px, 0.225, 2.85);
    stupa.add(pillarBase);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 2.6, 10), whiteMat);
    pillar.position.set(px, 1.72, 2.85);
    stupa.add(pillar);
    const pillarCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 8), goldMat);
    pillarCap.position.set(px, 3.22, 2.85);
    stupa.add(pillarCap);
  });

  // 6. Radiating Prayer Flag Strings (Lungta) down to perimeter stone poles
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 });
  const spireAnchor = new THREE.Vector3(0, 4.95, 0);
  const poleCoords: [number, number][] = [
    [-2.75, -2.75],
    [2.75, -2.75],
    [-2.75, 2.75],
    [2.75, 2.75],
  ];
  poleCoords.forEach(([px, pz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.9, 6), poleMat);
    pole.position.set(px, 0.95, pz);
    stupa.add(pole);

    stupa.add(
      createPrayerFlagString(
        spireAnchor,
        new THREE.Vector3(px, 1.82, pz),
        0.42,
        8,
        0.24,
        animatedFlags
      )
    );
  });

  stupa.scale.setScalar(scale);
  return stupa;
}

// Hyper-Detailed Patan Krishna-Mandir-Style Carved Stone Shikhara Mandir
function createStoneShikharaMandir(
  maxAniso: number,
  scale = 1,
  disposableTextures?: THREE.Texture[]
): THREE.Group {
  const mandir = new THREE.Group();
  const stoneTex = makeCarvedStoneTexture(maxAniso);
  stoneTex.repeat.set(2, 2);
  disposableTextures?.push(stoneTex);

  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.84 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.9,
  });

  // 1. Stepped Carved Stone Plinth + Approach Steps + Freestanding Garuda Pillar
  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.44, 4.4), darkStoneMat);
  plinth1.position.y = 0.22;
  mandir.add(plinth1);
  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.4, 3.6), stoneMat);
  plinth2.position.y = 0.64;
  mandir.add(plinth2);

  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.34), darkStoneMat);
    step.position.set(0, 0.14 + s * 0.2, 2.35 - s * 0.28);
    mandir.add(step);
  }

  // Iconic Garuda Stone Pillar standing in front of Krishna Mandir
  const garudaBase = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.45), darkStoneMat);
  garudaBase.position.set(0, 0.21, 2.95);
  mandir.add(garudaBase);
  const garudaShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.95, 10), stoneMat);
  garudaShaft.position.set(0, 1.38, 2.95);
  mandir.add(garudaShaft);
  const garudaStatue = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), goldMat);
  garudaStatue.position.set(0, 2.48, 2.95);
  mandir.add(garudaStatue);

  // 2. Pillared Colonnaded Mandapa Arcade
  const core = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 2.1), stoneMat);
  core.position.y = 1.66;
  mandir.add(core);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 1.65, 8), darkStoneMat);
      col.position.set(sx * 1.4, 1.66, sz * 1.4);
      mandir.add(col);

      // 4 Corner Miniature Kuta Shikhara Turrets flanking the main tower!
      const turret = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 4), stoneMat);
      turret.rotation.y = Math.PI / 4;
      turret.position.set(sx * 1.24, 3.02, sz * 1.24);
      mandir.add(turret);
      const turretTip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), goldMat);
      turretTip.position.set(sx * 1.24, 3.58, sz * 1.24);
      mandir.add(turretTip);
    }
  }

  // 3. Towering Ribbed Parabolic Shikhara Spire (8 carved tapering stone tiers)
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const w = THREE.MathUtils.lerp(2.25, 0.64, Math.pow(t, 0.82));
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 0.44, w), stoneMat);
    tier.position.y = 2.68 + i * 0.4;
    mandir.add(tier);

    // Fluted vertical corner stone ribs & carved cornice lip
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.14, 0.08, w + 0.14),
      darkStoneMat
    );
    cornice.position.y = 2.48 + i * 0.4;
    mandir.add(cornice);
  }

  // 4. Crowning Spoked Amalaka Wheel + Golden Kalash Spire
  const amalaka = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.24, 16), darkStoneMat);
  amalaka.position.y = 5.76;
  mandir.add(amalaka);

  const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), goldMat);
  kalash.position.y = 6.06;
  mandir.add(kalash);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.62, 10), goldMat);
  spire.position.y = 6.46;
  mandir.add(spire);

  mandir.scale.setScalar(scale);
  return mandir;
}

function createRiverFootbridge(
  animatedFlags: { mesh: THREE.Object3D; phase: number }[]
): THREE.Group {
  const bridge = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.76 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x785233, roughness: 0.84 });

  const halfSpanZ = 4.35;

  [-halfSpanZ, halfSpanZ].forEach((pz) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.55, 1.3), stoneMat);
    pier.position.set(0, -0.35, pz);
    bridge.add(pier);

    [-1.08, 1.08].forEach((bx) => {
      const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.92, 0.24), stoneMat);
      bollard.position.set(bx, 0.72, pz);
      bridge.add(bollard);
    });
  });

  const plankCount = 18;
  for (let i = 0; i < plankCount; i++) {
    const t = i / (plankCount - 1);
    const z = THREE.MathUtils.lerp(-halfSpanZ + 0.35, halfSpanZ - 0.35, t);
    const archY = Math.sin(t * Math.PI) * 0.68 + 0.28;
    const slope = Math.cos(t * Math.PI) * 0.24;

    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.14, 0.5), deckMat);
    plank.position.set(0, archY, z);
    plank.rotation.x = -slope;
    bridge.add(plank);
  }

  [-0.98, 0.98].forEach((rx) => {
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const z = THREE.MathUtils.lerp(-halfSpanZ + 0.2, halfSpanZ - 0.2, t);
      const y = Math.sin(t * Math.PI) * 0.68 + 0.92;
      railPts.push(new THREE.Vector3(rx, y, z));

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.68, 6), timberMat);
      post.position.set(rx, y - 0.32, z);
      bridge.add(post);
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const railMesh = new THREE.Mesh(
      new THREE.TubeGeometry(railCurve, 18, 0.042, 6, false),
      timberMat
    );
    bridge.add(railMesh);
  });

  for (const [px, pz] of [
    [-1.02, -1.8],
    [1.02, 1.8],
    [-1.02, 1.8],
    [1.02, -1.8],
  ] as [number, number][]) {
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.9, 6), timberMat);
    flagPole.position.set(px, 1.5, pz);
    bridge.add(flagPole);
  }

  bridge.add(
    createPrayerFlagString(
      new THREE.Vector3(-1.02, 2.38, -1.8),
      new THREE.Vector3(1.02, 2.38, 1.8),
      0.32,
      8,
      0.22,
      animatedFlags
    )
  );
  bridge.add(
    createPrayerFlagString(
      new THREE.Vector3(-1.02, 2.38, 1.8),
      new THREE.Vector3(1.02, 2.38, -1.8),
      0.32,
      8,
      0.22,
      animatedFlags
    )
  );

  return bridge;
}

// Helper to sculpt natural notched/scalloped Himalayan conifer bough rings instead of smooth cones
function createSculptedConiferTierGeometry(
  radius: number,
  height: number,
  yOffset: number
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 11, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.05) {
      const ang = Math.atan2(vz, vx);
      // Irregular branch bough lobes & natural needle droop
      const lobe = 0.84 + 0.24 * Math.sin(ang * 5.0 + yOffset) + 0.12 * Math.cos(ang * 3.0);
      const droop = -0.14 * (1 - (vy + height * 0.5) / height) * Math.abs(Math.sin(ang * 5));
      pos.setXYZ(i, vx * lobe, vy + droop, vz * lobe);
    }
  }
  geo.translate(0, yOffset, 0);
  geo.computeVertexNormals();
  return geo;
}

export function buildDistantNepalLandscape(
  maxAniso: number,
  isSoftwareGl: boolean
): DistantLandscapeHandle {
  const group = new THREE.Group();
  const rand = createSeededRand(2083);
  const animatedFlags: { mesh: THREE.Object3D; phase: number }[] = [];
  const animatedMist: { mesh: THREE.Mesh; baseX: number; phase: number; speed: number }[] = [];
  const animatedCanopies: { obj: THREE.Object3D; phase: number }[] = [];
  const disposableTextures: THREE.Texture[] = [];

  // ============================================================================
  // 1. SCULPTED EXPANDED NEPAL VALLEY, REGIONAL BASINS & HILL TERRAIN
  // ============================================================================
  const terrainGeo = new THREE.PlaneGeometry(
    940,
    650,
    isSoftwareGl ? 108 : 140,
    isSoftwareGl ? 78 : 100
  );
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate(30, 0, 15);

  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const tColors = new Float32Array(tPos.count * 3);
  const cTmp = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const y = getValleyTerrainHeight(x, z);
    tPos.setY(i, y);

    const inBagmati = x >= -196.0 && x <= 218.0;
    const distRiver = inBagmati ? Math.abs(z - getRiverCenterZ(x)) : 999;
    const rHalf = getRiverHalfWidth(x);
    const inLake = x >= -355.0 && x <= -294.0 && z >= -50.0 && z <= 78.0 && isInsidePhewaLake(x, z);

    if (inLake || (distRiver < rHalf + 0.5 && y < 0.05)) {
      cTmp.setHex(0x69655e);
    } else if (distRiver < rHalf + 2.2 && y < 0.45) {
      cTmp.setHex(0x8e8679);
    } else if (y > 12) {
      cTmp.setHex(0x3a5242);
    } else if (y > 4.5) {
      cTmp.setHex(0x3e6b36);
    } else {
      cTmp.setHex(0x52803e);
    }

    const n = (Math.sin(x * 0.21 + z * 0.17) + 1) * 0.04;
    tColors[i * 3] = Math.min(1, cTmp.r + n);
    tColors[i * 3 + 1] = Math.min(1, cTmp.g + n * 0.8);
    tColors[i * 3 + 2] = Math.min(1, cTmp.b + n * 0.5);
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const hillTex = makeHillTerrainTexture(maxAniso);
  hillTex.repeat.set(42, 32);
  disposableTextures.push(hillTex);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: hillTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = !isSoftwareGl;
  group.add(terrainMesh);

  // ============================================================================
  // 2. HYPER-DETAILED SNOW-CAPPED HIMALAYAS (FAR NORTH HORIZON) + CLOUD WISPS
  // ============================================================================
  const himalSegX = isSoftwareGl ? 116 : 144;
  const himalSegZ = isSoftwareGl ? 28 : 38;
  const himalGeo = new THREE.PlaneGeometry(1060, 130, himalSegX, himalSegZ);
  himalGeo.rotateX(-Math.PI / 2);
  himalGeo.translate(30, 0, -315);

  const hPos = himalGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const z = hPos.getZ(i);
    hPos.setY(i, getHimalayaHeight(x, z));
  }
  himalGeo.computeVertexNormals();

  const hNorm = himalGeo.attributes.normal as THREE.BufferAttribute;
  const hColors = new Float32Array(hPos.count * 3);
  const rockDark = new THREE.Color(0x283242);
  const slateMid = new THREE.Color(0x526178);
  const glacierShadow = new THREE.Color(0x9fc2ea);
  const snowBright = new THREE.Color(0xfff1d6);

  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const y = hPos.getY(i);
    const z = hPos.getZ(i);
    const nx = hNorm.getX(i);
    const ny = hNorm.getY(i);

    const snowLine = 14.5 + Math.sin(x * 0.08) * 2.2 + Math.cos(z * 0.12) * 1.4;
    const altitudeFactor = smoothstep(snowLine - 2.4, snowLine + 5.5, y);
    const gullySnow = Math.max(0, Math.sin(x * 0.34 + z * 0.18)) * 0.18;
    const slopeFactor = smoothstep(0.5, 0.75, ny + gullySnow);
    const snowCover = THREE.MathUtils.clamp(altitudeFactor * slopeFactor, 0, 1);

    const sunFacing = smoothstep(-0.35, 0.48, nx);
    cTmp.lerpColors(rockDark, slateMid, smoothstep(5, 24, y));

    const snowTint = cTmp.clone().lerpColors(glacierShadow, snowBright, sunFacing);
    cTmp.lerp(snowTint, snowCover);

    hColors[i * 3] = cTmp.r;
    hColors[i * 3 + 1] = cTmp.g;
    hColors[i * 3 + 2] = cTmp.b;
  }
  himalGeo.setAttribute('color', new THREE.BufferAttribute(hColors, 3));

  const rockTex = makeHimalayanRockTexture(maxAniso);
  rockTex.repeat.set(36, 9);
  const rockBumpTex = makeHimalayanBumpTexture(maxAniso);
  rockBumpTex.repeat.set(42, 10);
  disposableTextures.push(rockTex, rockBumpTex);

  const himalMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    bumpMap: rockBumpTex,
    bumpScale: 0.32,
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.04,
  });
  const himalMesh = new THREE.Mesh(himalGeo, himalMat);
  group.add(himalMesh);

  // Delicate alpine cloud-mist ribbons drifting across Himalayan flanks
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const mistGeo = new THREE.SphereGeometry(1, 10, 6);
  const mistSpecs: [number, number, number, number, number][] = [
    [-220, 22.0, -280, 32, 0.42],
    [-65, 24.5, -274, 28, 0.35],
    [85, 26.0, -282, 34, 0.46],
    [240, 25.0, -278, 36, 0.32],
  ];
  mistSpecs.forEach(([mx, my, mz, mw, spd], idx) => {
    const mist = new THREE.Mesh(mistGeo, mistMat);
    mist.position.set(mx, my, mz);
    mist.scale.set(mw, 2.4, 6.2);
    group.add(mist);
    animatedMist.push({ mesh: mist, baseX: mx, phase: idx * 1.4, speed: spd });
  });

  // ============================================================================
  // 3. FLOWING RIVERS, POKHARA PHEWA LAKE & CHITWAN RAPTI STREAM
  // ============================================================================
  const riverWaterTex = makeRiverWaterTexture(maxAniso);
  riverWaterTex.repeat.set(22, 1);
  const riverBumpTex = makeRiverBumpTexture(maxAniso);
  riverBumpTex.repeat.set(26, 2);
  disposableTextures.push(riverWaterTex, riverBumpTex);

  const riverSegX = 124;
  const riverSegZ = 10;
  const riverGeo = new THREE.BufferGeometry();
  const rVerts: number[] = [];
  const rUvs: number[] = [];
  const rIndices: number[] = [];

  for (let ix = 0; ix <= riverSegX; ix++) {
    const u = ix / riverSegX;
    const x = THREE.MathUtils.lerp(-194, 216, u);
    const cz = getRiverCenterZ(x);
    const hw = getRiverHalfWidth(x) + 0.55;
    for (let iz = 0; iz <= riverSegZ; iz++) {
      const v = iz / riverSegZ;
      const z = THREE.MathUtils.lerp(cz - hw, cz + hw, v);
      rVerts.push(x, -0.32, z);
      rUvs.push(u * 22, v);
    }
  }
  for (let ix = 0; ix < riverSegX; ix++) {
    for (let iz = 0; iz < riverSegZ; iz++) {
      const a = ix * (riverSegZ + 1) + iz;
      const b = a + 1;
      const c = (ix + 1) * (riverSegZ + 1) + iz;
      const d = c + 1;
      rIndices.push(a, b, c, b, d, c);
    }
  }
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
  riverGeo.setIndex(rIndices);
  riverGeo.computeVertexNormals();

  const riverUniforms = { uTime: { value: 0 } };
  const riverMat = new THREE.MeshStandardMaterial({
    map: riverWaterTex,
    bumpMap: riverBumpTex,
    bumpScale: 0.048,
    roughness: 0.14,
    metalness: 0.18,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.9,
  });
  riverMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = riverUniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      transformed.y += sin(position.x * 0.75 + uTime * 2.2) * 0.028
                     + cos(position.z * 1.4 - uTime * 1.6) * 0.018;
      `
    );
  };

  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.receiveShadow = !isSoftwareGl;
  group.add(riverMesh);

  // Flowing South Godawari Forest Khola under the Southern Jungle Wooden Bridge
  const gStreamSegZ = 36;
  const gStreamSegX = 6;
  const gStreamGeo = new THREE.BufferGeometry();
  const gsVerts: number[] = [];
  const gsUvs: number[] = [];
  const gsIndices: number[] = [];
  for (let iz = 0; iz <= gStreamSegZ; iz++) {
    const v = iz / gStreamSegZ;
    const z = THREE.MathUtils.lerp(46.0, 92.0, v);
    const cx = getGodawariStreamCenterX(z);
    const hw = getGodawariStreamHalfWidth(z) + 0.5;
    for (let ix = 0; ix <= gStreamSegX; ix++) {
      const u = ix / gStreamSegX;
      const x = THREE.MathUtils.lerp(cx - hw, cx + hw, u);
      gsVerts.push(x, -0.18, z);
      gsUvs.push(u, v * 8);
    }
  }
  for (let iz = 0; iz < gStreamSegZ; iz++) {
    for (let ix = 0; ix < gStreamSegX; ix++) {
      const a = iz * (gStreamSegX + 1) + ix;
      const b = a + 1;
      const c = (iz + 1) * (gStreamSegX + 1) + ix;
      const d = c + 1;
      gsIndices.push(a, c, b, b, c, d);
    }
  }
  gStreamGeo.setAttribute('position', new THREE.Float32BufferAttribute(gsVerts, 3));
  gStreamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gsUvs, 2));
  gStreamGeo.setIndex(gsIndices);
  gStreamGeo.computeVertexNormals();
  const gStreamMesh = new THREE.Mesh(gStreamGeo, riverMat);
  gStreamMesh.receiveShadow = !isSoftwareGl;
  group.add(gStreamMesh);

  // Pokhara Phewa Lake shimmering water plane & Barahi Island Pier
  const phewaGeo = new THREE.PlaneGeometry(58, 124, 18, 28);
  phewaGeo.rotateX(-Math.PI / 2);
  phewaGeo.translate(-324.5, -0.28, 14.0);
  const phewaMesh = new THREE.Mesh(phewaGeo, riverMat);
  phewaMesh.receiveShadow = !isSoftwareGl;
  group.add(phewaMesh);

  // Pokhara Lakeside Ghat Pier & Tal Barahi Island Pier with pilings & bollards (real rideable boats spawn in streetSandbox)
  const pierWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const pierTrimMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.92 });

  const buildDetailedPier = (cx: number, cz: number, lengthX: number, widthZ: number) => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(lengthX, 0.24, widthZ), pierWoodMat);
    deck.position.set(cx, 0.12, cz);
    group.add(deck);
    const curbGeo = new THREE.BoxGeometry(lengthX, 0.08, 0.1);
    [-widthZ * 0.48, widthZ * 0.48].forEach((oz) => {
      const curb = new THREE.Mesh(curbGeo, pierTrimMat);
      curb.position.set(cx, 0.26, cz + oz);
      group.add(curb);
    });
    const postCount = Math.max(2, Math.round(lengthX / 3.4));
    for (let p = 0; p < postCount; p++) {
      const px = cx - lengthX * 0.44 + (p / Math.max(1, postCount - 1)) * lengthX * 0.88;
      [-widthZ * 0.46, widthZ * 0.46].forEach((oz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.35, 8), pilingMat);
        post.position.set(px, -0.22, cz + oz);
        group.add(post);
      });
    }
  };

  buildDetailedPier(-296.8, 18.0, 12.2, 2.8);
  buildDetailedPier(-315.4, 18.0, 5.2, 2.5);

  // Chitwan Rapti River channel south of Sauraha Safari City
  const raptiSegX = 64;
  const raptiSegZ = 8;
  const raptiGeo = new THREE.BufferGeometry();
  const rpVerts: number[] = [];
  const rpUvs: number[] = [];
  const rpIndices: number[] = [];
  for (let ix = 0; ix <= raptiSegX; ix++) {
    const u = ix / raptiSegX;
    const x = THREE.MathUtils.lerp(-108, 128, u);
    const cz = getRaptiRiverCenterZ(x);
    const hw = getRaptiRiverHalfWidth(x) + 0.55;
    for (let iz = 0; iz <= raptiSegZ; iz++) {
      const v = iz / raptiSegZ;
      const z = THREE.MathUtils.lerp(cz - hw, cz + hw, v);
      rpVerts.push(x, -0.26, z);
      rpUvs.push(u * 16, v);
    }
  }
  for (let ix = 0; ix < raptiSegX; ix++) {
    for (let iz = 0; iz < raptiSegZ; iz++) {
      const a = ix * (raptiSegZ + 1) + iz;
      const b = a + 1;
      const c = (ix + 1) * (raptiSegZ + 1) + iz;
      const d = c + 1;
      rpIndices.push(a, b, c, b, d, c);
    }
  }
  raptiGeo.setAttribute('position', new THREE.Float32BufferAttribute(rpVerts, 3));
  raptiGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rpUvs, 2));
  raptiGeo.setIndex(rpIndices);
  raptiGeo.computeVertexNormals();
  const raptiMesh = new THREE.Mesh(raptiGeo, riverMat);
  raptiMesh.receiveShadow = !isSoftwareGl;
  group.add(raptiMesh);

  const ghatStoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
  const ghatPath = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 4.6), ghatStoneMat);
  ghatPath.position.set(0.1, -0.02, -12.6);
  group.add(ghatPath);

  const boulderCount = isSoftwareGl ? 105 : 175;
  const boulderGeo = new THREE.DodecahedronGeometry(0.46, 1);
  const boulderMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.04 });
  const bouldersMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  const dummy = new THREE.Object3D();
  const boulderColors = [0x6b7280, 0x78716c, 0x57534e, 0x847e74, 0x5d675c];

  for (let i = 0; i < boulderCount; i++) {
    const isSouthStream = i >= Math.floor(boulderCount * 0.78);
    let bx: number;
    let bz: number;
    let by: number;
    if (isSouthStream) {
      bz = 48.0 + ((i - boulderCount * 0.78) / (boulderCount * 0.22)) * 32.0 + (rand() - 0.5) * 1.4;
      const cx = getGodawariStreamCenterX(bz);
      const hw = getGodawariStreamHalfWidth(bz);
      const side = rand() > 0.5 ? 1 : -1;
      bx = cx + side * hw * (0.85 + rand() * 0.4);
      by = -0.05 + rand() * 0.45;
    } else {
      bx = -95 + (i / (boulderCount * 0.78)) * 190 + (rand() - 0.5) * 1.6;
      const cz = getRiverCenterZ(bx);
      const hw = getRiverHalfWidth(bx);
      const isBridgeClear =
        Math.abs(bx - -78) < 4.5 ||
        Math.abs(bx - -46) < 4.8 ||
        Math.abs(bx - 46) < 4.8 ||
        Math.abs(bx - 78) < 4.5;
      const isMidstream = !isBridgeClear && i % 5 === 0 && Math.abs(bx) > 3.2;
      const side = rand() > 0.5 ? 1 : -1;
      bz = isMidstream
        ? cz + (rand() - 0.5) * hw * 1.15
        : cz + side * (hw * (0.95 + rand() * 0.42));
      by = isMidstream ? -0.36 + rand() * 0.14 : -0.16 + rand() * 0.3;
    }

    dummy.position.set(bx, by, bz);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
    dummy.scale.set(0.65 + rand() * 1.35, 0.45 + rand() * 0.72, 0.6 + rand() * 1.2);
    dummy.updateMatrix();
    bouldersMesh.setMatrixAt(i, dummy.matrix);

    cTmp.setHex(boulderColors[i % boulderColors.length]);
    bouldersMesh.setColorAt(i, cTmp);
  }
  bouldersMesh.instanceMatrix.needsUpdate = true;
  if (bouldersMesh.instanceColor) bouldersMesh.instanceColor.needsUpdate = true;
  bouldersMesh.computeBoundingSphere();
  group.add(bouldersMesh);

  const bridge = createRiverFootbridge(animatedFlags);
  bridge.position.set(0.1, 0, getRiverCenterZ(0.1));
  group.add(bridge);

  // ============================================================================
  // 4. HYPER-DETAILED NEPALI TEMPLES (MANDIR HARU)
  // ============================================================================
  const mainPagoda = createNewariPagodaMandir(maxAniso, 1.08, disposableTextures);
  mainPagoda.position.set(-0.7, 0.92, -26.0);
  mainPagoda.rotation.y = 0.08;
  group.add(mainPagoda);

  const stupa = createNepaliStupa(maxAniso, animatedFlags, 1.44, disposableTextures);
  stupa.position.set(5.8, 4.82, -33.5);
  stupa.rotation.y = -0.25;
  group.add(stupa);

  // Lush Swoyambhunath-style rounded green canopy grove blanketing the Stupa hillside
  const stupaHillLeafMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02 });
  const stupaHillGeo = new THREE.IcosahedronGeometry(1.18, 1);
  const stupaHillNodes: [number, number, number][] = [];
  for (let i = 0; i < 34; i++) {
    const ang = (i / 34) * Math.PI * 2 + (i % 2) * 0.14;
    const rad = 5.4 + (i % 3) * 1.45;
    const sx = 5.8 + Math.cos(ang) * rad;
    const sz = -33.5 + Math.sin(ang) * rad * 0.78;
    if (getDistToNearestOuterRoad(sx, sz) < 2.2) continue;
    if (Math.hypot(sx - -0.7, sz - -26.0) < 4.5) continue;
    stupaHillNodes.push([sx, getValleyTerrainHeight(sx, sz) + 0.65, sz]);
  }
  if (stupaHillNodes.length > 0) {
    const hillFoliage = new THREE.InstancedMesh(stupaHillGeo, stupaHillLeafMat, stupaHillNodes.length);
    const hillShades = [0x4c7c2c, 0x5c8b32, 0x3b6923, 0x679438];
    stupaHillNodes.forEach(([hx, hy, hz], idx) => {
      dummy.position.set(hx, hy, hz);
      dummy.rotation.set(0, idx * 0.9, 0);
      const sc = 0.95 + (idx % 4) * 0.22;
      dummy.scale.set(sc * 1.18, sc * 0.88, sc * 1.12);
      dummy.updateMatrix();
      hillFoliage.setMatrixAt(idx, dummy.matrix);
      cTmp.setHex(hillShades[idx % hillShades.length]);
      hillFoliage.setColorAt(idx, cTmp);
    });
    hillFoliage.instanceMatrix.needsUpdate = true;
    if (hillFoliage.instanceColor) hillFoliage.instanceColor.needsUpdate = true;
    hillFoliage.computeBoundingSphere();
    group.add(hillFoliage);
  }

  // Sunlit Bagmati Riverbank Terraced Newari Brick Townscape across the Valley
  const valleyWallTex = makeMandirWallTexture(maxAniso);
  valleyWallTex.repeat.set(2, 2);
  const valleyRoofTex = makeJhingatiRoofTexture(maxAniso);
  valleyRoofTex.repeat.set(2, 1);
  disposableTextures.push(valleyWallTex, valleyRoofTex);

  const valleyWallMat = new THREE.MeshStandardMaterial({ map: valleyWallTex, roughness: 0.84 });
  const valleyRoofMat = new THREE.MeshStandardMaterial({ map: valleyRoofTex, roughness: 0.78 });
  const valleyTrimMat = new THREE.MeshStandardMaterial({ color: 0x3b1d0f, roughness: 0.72 });

  const townSpots: [number, number, number, number, number][] = [
    [-24.5, -24.5, 3.4, 3.6, 0.14],
    [-19.2, -23.8, 3.8, 4.2, -0.08],
    [-7.6, -24.0, 3.2, 3.4, 0.12],
    [7.8, -23.4, 3.6, 3.9, -0.15],
    [20.5, -24.8, 3.5, 4.0, 0.18],
    [26.2, -23.6, 3.8, 3.4, -0.1],
    [31.8, -25.2, 3.4, 4.1, 0.09],
  ];
  townSpots.forEach(([vx, vz, vw, vh, ry]) => {
    const vy = Math.max(0.2, getValleyTerrainHeight(vx, vz));
    const houseG = new THREE.Group();
    houseG.position.set(vx, vy, vz);
    houseG.rotation.y = ry;
    const body = new THREE.Mesh(new THREE.BoxGeometry(vw, vh, 2.6), valleyWallMat);
    body.position.y = vh * 0.5;
    houseG.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(vw * 0.76, 1.15, 4), valleyRoofMat);
    roof.position.y = vh + 0.56;
    roof.rotation.y = Math.PI / 4;
    houseG.add(roof);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(vw + 0.25, 0.12, 2.75), valleyTrimMat);
    beam.position.y = vh * 0.55;
    houseG.add(beam);
    group.add(houseG);
  });

  const shikhara = createStoneShikharaMandir(maxAniso, 1.05, disposableTextures);
  shikhara.position.set(14.8, 1.3, -24.2);
  shikhara.rotation.y = -0.35;
  group.add(shikhara);

  const westShrine = createNewariPagodaMandir(maxAniso, 0.78, disposableTextures);
  westShrine.position.set(-12.8, 0.86, -23.6);
  westShrine.rotation.y = 0.32;
  group.add(westShrine);

  // Regional City Iconic Monuments (Pokhara Barahi + Peace Stupa, Bhaktapur Nyatapola, Nagarkot View Tower)
  const barahiTemple = createNewariPagodaMandir(maxAniso, 0.92, disposableTextures);
  barahiTemple.position.set(-322.0, 0.36, 18.0);
  barahiTemple.rotation.y = Math.PI * 0.5;
  group.add(barahiTemple);

  const pokharaStupa = createNepaliStupa(maxAniso, animatedFlags, 1.55, disposableTextures);
  pokharaStupa.position.set(-356.0, getValleyTerrainHeight(-356.0, 58.0), 58.0);
  group.add(pokharaStupa);

  const bhaktapurNyatapola = createNewariPagodaMandir(maxAniso, 1.65, disposableTextures);
  bhaktapurNyatapola.position.set(295.0, 0.0, 34.0);
  group.add(bhaktapurNyatapola);

  // Nagarkot Himalayan View Tower (x: 132, z: -206)
  const towerY = getValleyTerrainHeight(132.0, -206.0);
  const nagarkotTower = new THREE.Group();
  nagarkotTower.position.set(132.0, towerY, -206.0);
  const twBaseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
  const twAccentMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.55 });
  const twDeck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.6, 12), twBaseMat);
  twDeck.position.y = 0.3;
  nagarkotTower.add(twDeck);
  const twShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 10.5, 10), twBaseMat);
  twShaft.position.y = 5.5;
  nagarkotTower.add(twShaft);
  const twObs = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.8, 1.4, 12), twAccentMat);
  twObs.position.y = 11.2;
  nagarkotTower.add(twObs);
  const twCap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.4, 12), twBaseMat);
  twCap.position.y = 13.1;
  nagarkotTower.add(twCap);
  group.add(nagarkotTower);

  // ============================================================================
  // 5. HERO BOTANICAL TREES ALONG NEAR RIVERBANK & EXPANDED NEPAL FORESTS
  // ============================================================================
  const heroGroveSpecs: {
    x: number;
    z: number;
    scale: number;
    variant: 'peepal' | 'blossom';
    rotY: number;
  }[] = [
    { x: -6.8, z: -15.9, scale: 0.98, variant: 'peepal', rotY: 0.7 },
    { x: 6.8, z: -15.9, scale: 0.96, variant: 'blossom', rotY: 2.3 },
    { x: -16.8, z: -15.8, scale: 1.04, variant: 'blossom', rotY: 1.1 },
    { x: 16.8, z: -15.8, scale: 1.04, variant: 'peepal', rotY: 3.4 },
    { x: -23.5, z: -15.6, scale: 1.08, variant: 'peepal', rotY: 0.3 },
    { x: 23.5, z: -15.6, scale: 1.08, variant: 'blossom', rotY: 2.8 },
    { x: -4.2, z: -24.2, scale: 1.04, variant: 'blossom', rotY: 1.6 },
    { x: 4.2, z: -24.2, scale: 1.02, variant: 'peepal', rotY: 4.1 },
  ];

  heroGroveSpecs.forEach((spec, idx) => {
    const { group: tree, canopyGroup } = createRealisticTree(spec.variant, false, maxAniso);
    const ty = Math.max(-0.08, getValleyTerrainHeight(spec.x, spec.z));
    tree.position.set(spec.x, ty, spec.z);
    tree.rotation.y = spec.rotY;
    tree.scale.setScalar(spec.scale);
    group.add(tree);
    animatedCanopies.push({ obj: canopyGroup, phase: idx * 0.9 });
  });

  // Sculpted 4-Part Himalayan Pine / Deodar Forest across hills, Nagarkot & mountain corridors
  const pineCount = isSoftwareGl ? 380 : 680;
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.17, 1.7, 7);
  trunkGeo.translate(0, 0.85, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x452d1e, roughness: 0.94 });

  const tier1Geo = createSculptedConiferTierGeometry(1.12, 1.75, 1.85);
  const tier2Geo = createSculptedConiferTierGeometry(0.86, 1.65, 2.72);
  const tier3Geo = createSculptedConiferTierGeometry(0.56, 1.5, 3.55);
  const pineLeafMat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.02 });

  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const pineTiers1 = new THREE.InstancedMesh(tier1Geo, pineLeafMat, pineCount);
  const pineTiers2 = new THREE.InstancedMesh(tier2Geo, pineLeafMat, pineCount);
  const pineTiers3 = new THREE.InstancedMesh(tier3Geo, pineLeafMat, pineCount);

  const pinePalette = [0x1c4b2b, 0x245932, 0x2c6639, 0x194025, 0x346b3b];

  const isValidForestSpot = (tx: number, tz: number): boolean => {
    // Keep clear of every drivable road, bridge, and shoulder across all 5 cities
    if (getDistToNearestOuterRoad(tx, tz) < 3.4) return false;
    // Clear Kathmandu central district (including Hero Home, Side Shops & Opposite Buildings) & Tribhuvan Airport
    if (Math.abs(tx) < 57.5 && tz > -16.8 && tz < 46.5) return false;
    if (tx > 86.0 && tx < 164.0 && tz > -15.5 && tz < 50.5) return false;
    // Clear Pokhara Airstrip, Helipad & Phewa Lake water
    if (tx > -242.0 && tx < -212.0 && tz > 16.0 && tz < 54.0) return false;
    if (isInsidePhewaIsland(tx, tz) || isInsidePhewaLake(tx, tz)) return false;
    if (tx > -301.0 && tx < -294.0 && tz > -30.0 && tz < 70.0) return false;
    // Clear Bhaktapur Helipad & Nyatapola Plaza
    if (Math.hypot(tx - 334.0, tz - 26.0) < 7.2) return false;
    if (Math.hypot(tx - 295.0, tz - 34.0) < 6.8) return false;
    // Clear Bharatpur Airstrip & Helipad
    if (tx > 48.0 && tx < 88.0 && tz > 172.0 && tz < 216.0) return false;
    // Clear Nagarkot Helipad & View Tower
    if (Math.hypot(tx - 173.0, tz - -178.0) < 7.2) return false;
    if (Math.hypot(tx - 132.0, tz - -206.0) < 7.5) return false;
    // Clear all named regional buildings & banks with generous 2.4m setback
    for (let i = 0; i < AREA_BUILDINGS.length; i++) {
      const b = AREA_BUILDINGS[i];
      const absSin = Math.abs(Math.sin(b.rotY));
      const hx = (absSin > 0.7 ? b.d : b.w) * 0.5 + 2.6;
      const hz = (absSin > 0.7 ? b.w : b.d) * 0.5 + 2.6;
      if (Math.abs(tx - b.x) < hx && Math.abs(tz - b.z) < hz) return false;
    }
    for (let i = 0; i < AREA_BANKS.length; i++) {
      const bk = AREA_BANKS[i];
      if (Math.abs(tx - bk.centerX) < 7.2 && Math.abs(tz - bk.centerZ) < 6.2) return false;
    }
    for (let i = 0; i < AREA_WEAPON_SHOPS.length; i++) {
      const ws = AREA_WEAPON_SHOPS[i];
      if (Math.abs(tx - ws.centerX) < 6.8 && Math.abs(tz - ws.centerZ) < 5.6) return false;
    }
    // Clear Bagmati, Godawari, and Rapti waterways
    if (tx >= -196.0 && xRangeBagmati(tx)) {
      const distR = Math.abs(tz - getRiverCenterZ(tx));
      if (distR < getRiverHalfWidth(tx) + 2.1) return false;
    }
    if (tz > 45.0 && tz < 94.0) {
      const distG = Math.abs(tx - getGodawariStreamCenterX(tz));
      if (distG < getGodawariStreamHalfWidth(tz) + 2.0) return false;
    }
    if (tx >= -112.0 && tx <= 132.0 && tz >= 228.0 && tz <= 262.0) {
      if (Math.abs(tz - getRaptiRiverCenterZ(tx)) < getRaptiRiverHalfWidth(tx) + 2.2) return false;
    }
    if (Math.abs(tx) < 3.0 && tz <= -10 && tz >= -23) return false;
    if (Math.hypot(tx - -0.7, tz - -26.0) < 4.5) return false;
    if (Math.hypot(tx - 5.8, tz - -33.5) < 4.8) return false;
    if (Math.hypot(tx - 14.8, tz - -24.2) < 4.0) return false;
    if (Math.hypot(tx - -12.8, tz - -23.6) < 3.8) return false;
    return true;
  };
  function xRangeBagmati(tx: number): boolean {
    return tx <= 218.0;
  }

  let placedPines = 0;
  let attempts = 0;
  while (placedPines < pineCount && attempts < pineCount * 12) {
    attempts++;
    const zone = rand();
    let tx: number;
    let tz: number;
    if (zone < 0.28) {
      // North Dandakanda & Nagarkot alpine pine forest (including town outskirts!)
      tx = -220 + rand() * 520;
      tz = -24.0 - rand() * 212;
    } else if (zone < 0.54) {
      // West Nagarjun -> Prithvi Highway -> Pokhara Rani Ban & Phewa hills
      tx = -58.0 - rand() * 318;
      tz = -98 + rand() * 214;
    } else if (zone < 0.80) {
      // East Gokarna -> Araniko Highway -> Bhaktapur Surya Binayak & Changunarayan pines
      tx = 58.0 + rand() * 336;
      tz = -98 + rand() * 238;
    } else {
      // South Phulchoki -> Chitwan corridor hills
      tx = -190 + rand() * 380;
      tz = 46.0 + rand() * 140;
    }

    if (!isValidForestSpot(tx, tz)) continue;
    const ty = getValleyTerrainHeight(tx, tz);
    if (ty < -0.08) continue;

    const s = (0.85 + rand() * 0.72) * (tz < -90 ? 1.32 : 1.06);
    dummy.position.set(tx, ty - 0.08, tz);
    dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
    dummy.scale.set(
      s * (0.9 + rand() * 0.22),
      s * (0.88 + rand() * 0.3),
      s * (0.9 + rand() * 0.22)
    );
    dummy.updateMatrix();

    pineTrunks.setMatrixAt(placedPines, dummy.matrix);
    pineTiers1.setMatrixAt(placedPines, dummy.matrix);
    pineTiers2.setMatrixAt(placedPines, dummy.matrix);
    pineTiers3.setMatrixAt(placedPines, dummy.matrix);

    cTmp.setHex(pinePalette[placedPines % pinePalette.length]);
    pineTiers1.setColorAt(placedPines, cTmp);
    cTmp.offsetHSL(0, 0, 0.035);
    pineTiers2.setColorAt(placedPines, cTmp);
    cTmp.offsetHSL(0, 0, 0.035);
    pineTiers3.setColorAt(placedPines, cTmp);

    placedPines++;
  }
  pineTrunks.count = placedPines;
  pineTiers1.count = placedPines;
  pineTiers2.count = placedPines;
  pineTiers3.count = placedPines;
  [pineTrunks, pineTiers1, pineTiers2, pineTiers3].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  });
  group.add(pineTrunks, pineTiers1, pineTiers2, pineTiers3);

  // Broadleaf Sal, Tropical Terai Canopy & Blooming Laliguras Trees across ALL 5 Cities & Safari Jungles
  const broadCount = isSoftwareGl ? 260 : 460;
  const broadTrunkGeo = new THREE.CylinderGeometry(0.09, 0.15, 1.45, 7);
  broadTrunkGeo.translate(0, 0.72, 0);
  const crownGeo1 = new THREE.IcosahedronGeometry(0.88, 1);
  crownGeo1.scale(1.18, 0.82, 1.12);
  crownGeo1.translate(0, 2.1, 0);
  const crownGeo2 = new THREE.IcosahedronGeometry(0.68, 1);
  crownGeo2.scale(1.12, 0.85, 1.05);
  crownGeo2.translate(0.48, 1.85, 0.28);
  const crownGeo3 = new THREE.IcosahedronGeometry(0.64, 1);
  crownGeo3.scale(1.1, 0.84, 1.1);
  crownGeo3.translate(-0.44, 1.9, -0.24);

  const broadTrunks = new THREE.InstancedMesh(broadTrunkGeo, trunkMat, broadCount);
  const broadCanopyA = new THREE.InstancedMesh(crownGeo1, pineLeafMat, broadCount);
  const broadCanopyB = new THREE.InstancedMesh(crownGeo2, pineLeafMat, broadCount);
  const broadCanopyC = new THREE.InstancedMesh(crownGeo3, pineLeafMat, broadCount);

  const broadGreens = [0x2e6f3a, 0x3b7d3e, 0x4b8742, 0x265c32, 0x1e5a2c];
  const laligurasReds = [0xbe294b, 0xd63b5c, 0xc93152];

  let placedBroad = 0;
  attempts = 0;
  while (placedBroad < broadCount && attempts < broadCount * 12) {
    attempts++;
    const zZone = rand();
    let tx: number;
    let tz: number;
    if (zZone < 0.2) {
      // North foothills & Nagarkot ridge blooming Laliguras groves
      tx = -210 + rand() * 440;
      tz = -22.5 - rand() * 195;
    } else if (zZone < 0.44) {
      // Pokhara Lakeside & Phewa forest belt
      tx = -356.0 + rand() * 165;
      tz = -48 + rand() * 130;
    } else if (zZone < 0.68) {
      // Bhaktapur outskirts & Araniko green corridor
      tx = 175.0 + rand() * 205;
      tz = -20 + rand() * 155;
    } else {
      // Dense Chitwan Terai Sal Jungle & Rapti Safari National Park!
      tx = -125 + rand() * 255;
      tz = 115.0 + rand() * 152;
    }
    if (!isValidForestSpot(tx, tz)) continue;
    const ty = getValleyTerrainHeight(tx, tz);
    if (ty < -0.24) continue;

    const s = (0.86 + rand() * 0.65) * (tz > 135 ? 1.18 : 1.0);
    dummy.position.set(tx, ty - 0.06, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.9 + rand() * 0.24), s);
    dummy.updateMatrix();

    broadTrunks.setMatrixAt(placedBroad, dummy.matrix);
    broadCanopyA.setMatrixAt(placedBroad, dummy.matrix);
    broadCanopyB.setMatrixAt(placedBroad, dummy.matrix);
    broadCanopyC.setMatrixAt(placedBroad, dummy.matrix);

    const isRhododendron = tz < -20 && placedBroad % 4 === 0;
    cTmp.setHex(
      isRhododendron
        ? laligurasReds[placedBroad % laligurasReds.length]
        : broadGreens[placedBroad % broadGreens.length]
    );
    broadCanopyA.setColorAt(placedBroad, cTmp);
    cTmp.offsetHSL(0, 0, 0.03);
    broadCanopyB.setColorAt(placedBroad, cTmp);
    cTmp.offsetHSL(0, 0, -0.04);
    broadCanopyC.setColorAt(placedBroad, cTmp);

    placedBroad++;
  }
  broadTrunks.count = placedBroad;
  broadCanopyA.count = placedBroad;
  broadCanopyB.count = placedBroad;
  broadCanopyC.count = placedBroad;
  [broadTrunks, broadCanopyA, broadCanopyB, broadCanopyC].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  });
  group.add(broadTrunks, broadCanopyA, broadCanopyB, broadCanopyC);

  // Dense Multi-Lobed Jungle Undergrowth Bushes & Ferns around Chitwan, Pokhara, Bhaktapur, Nagarkot & Highways
  const bushCount = isSoftwareGl ? 240 : 440;
  const bushGeo = new THREE.DodecahedronGeometry(0.58, 1);
  bushGeo.scale(1.32, 0.72, 1.24);
  bushGeo.translate(0, 0.34, 0);
  const bushInst = new THREE.InstancedMesh(bushGeo, pineLeafMat, bushCount);
  const bushShades = [0x2a6631, 0x397a3a, 0x1e4d26, 0x4b893d, 0x316e35];
  let placedBushes = 0;
  attempts = 0;
  while (placedBushes < bushCount && attempts < bushCount * 10) {
    attempts++;
    const bZone = rand();
    let bx: number;
    let bz: number;
    if (bZone < 0.28) {
      // Chitwan Rapti & Safari jungle floor
      bx = -115 + rand() * 230;
      bz = 140 + rand() * 124;
    } else if (bZone < 0.54) {
      // Pokhara Phewa shore & hills
      bx = -355 + rand() * 165;
      bz = -46 + rand() * 126;
    } else if (bZone < 0.78) {
      // Bhaktapur & Nagarkot green slopes
      bx = 64 + rand() * 310;
      bz = bZone < 0.66 ? -224 + rand() * 92 : -6 + rand() * 134;
    } else {
      // Kathmandu Valley outer jungle rims
      bx = -120 + rand() * 240;
      bz = -64 + rand() * 144;
    }
    if (!isValidForestSpot(bx, bz)) continue;
    const by = getValleyTerrainHeight(bx, bz);
    if (by < -0.24) continue;

    const sc = 0.72 + rand() * 0.95;
    dummy.position.set(bx, by - 0.04, bz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc * (0.9 + rand() * 0.35), sc * (0.75 + rand() * 0.38), sc * (0.9 + rand() * 0.35));
    dummy.updateMatrix();
    bushInst.setMatrixAt(placedBushes, dummy.matrix);
    cTmp.setHex(bushShades[placedBushes % bushShades.length]);
    bushInst.setColorAt(placedBushes, cTmp);
    placedBushes++;
  }
  bushInst.count = placedBushes;
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  group.add(bushInst);

  // Mossy Regional Hillside & Rapti Riverbank Jungle Boulders
  const jungleRockCount = isSoftwareGl ? 85 : 150;
  const jungleRockInst = new THREE.InstancedMesh(boulderGeo, boulderMat, jungleRockCount);
  let placedRocks = 0;
  attempts = 0;
  while (placedRocks < jungleRockCount && attempts < jungleRockCount * 10) {
    attempts++;
    const rZone = rand();
    let rx: number;
    let rz: number;
    if (rZone < 0.36) {
      // Chitwan Rapti riverbanks
      rx = -102 + rand() * 224;
      const rc = getRaptiRiverCenterZ(rx);
      const rh = getRaptiRiverHalfWidth(rx);
      rz = rc + (rand() > 0.5 ? 1 : -1) * (rh + 0.9 + rand() * 2.2);
    } else if (rZone < 0.68) {
      // Pokhara Phewa eastern shore & Nagarkot ridge slopes
      if (rand() > 0.5) {
        rx = -302 - rand() * 52;
        rz = -42 + rand() * 114;
      } else {
        rx = 60 + rand() * 150;
        rz = -218 + rand() * 88;
      }
    } else {
      // Bhaktapur & highway mountain outcrops
      rx = 180 + rand() * 190;
      rz = -24 + rand() * 145;
    }
    if (getDistToNearestOuterRoad(rx, rz) < 3.5) continue;
    const ry = getValleyTerrainHeight(rx, rz);
    if (ry < -0.3) continue;
    dummy.position.set(rx, ry - 0.08, rz);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
    dummy.scale.set(0.8 + rand() * 1.5, 0.5 + rand() * 0.8, 0.75 + rand() * 1.4);
    dummy.updateMatrix();
    jungleRockInst.setMatrixAt(placedRocks, dummy.matrix);
    cTmp.setHex(boulderColors[placedRocks % boulderColors.length]);
    jungleRockInst.setColorAt(placedRocks, cTmp);
    placedRocks++;
  }
  jungleRockInst.count = placedRocks;
  jungleRockInst.instanceMatrix.needsUpdate = true;
  if (jungleRockInst.instanceColor) jungleRockInst.instanceColor.needsUpdate = true;
  jungleRockInst.computeBoundingSphere();
  group.add(jungleRockInst);

  return {
    group,
    update: (elapsed: number, dt: number, rainIntensity: number, focusX = 0, focusZ = 0) => {
      riverUniforms.uTime.value = elapsed;
      riverWaterTex.offset.x = (riverWaterTex.offset.x + dt * (0.12 + rainIntensity * 0.06)) % 1;
      riverBumpTex.offset.x = (riverBumpTex.offset.x + dt * 0.21) % 1;
      riverBumpTex.offset.y = Math.sin(elapsed * 0.55) * 0.04;

      const windBoost = 1 + rainIntensity * 0.85;
      if (Math.abs(focusZ) < 110 && (Math.abs(focusX) < 110 || focusX < -230)) {
        for (let i = 0; i < animatedFlags.length; i++) {
          const f = animatedFlags[i];
          f.mesh.rotation.x = Math.sin(elapsed * 4.2 + f.phase) * 0.24 * windBoost;
          f.mesh.rotation.z = Math.cos(elapsed * 3.1 + f.phase * 1.3) * 0.14 * windBoost;
        }
      }
      if (Math.abs(focusX) < 88 && Math.abs(focusZ) < 88) {
        for (let i = 0; i < animatedCanopies.length; i++) {
          const c = animatedCanopies[i];
          c.obj.rotation.z = Math.sin(elapsed * 1.35 + c.phase) * 0.018 * windBoost;
          c.obj.rotation.x = Math.cos(elapsed * 1.05 + c.phase * 1.2) * 0.012 * windBoost;
        }
      }
      for (let i = 0; i < animatedMist.length; i++) {
        const m = animatedMist[i];
        m.mesh.position.x = m.baseX + Math.sin(elapsed * 0.08 * m.speed + m.phase) * 9.5;
      }
    },
    dispose: () => {
      disposableTextures.forEach((t) => t.dispose());
    },
  };
}
