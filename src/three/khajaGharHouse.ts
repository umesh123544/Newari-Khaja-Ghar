import * as THREE from 'three';
import {
  makeBrickWallTexture,
  makeCarvedStoneTexture,
  makeDhakaTexture,
  makeGlowingNewariWindowTexture,
  makeHeritageKhajaSignTexture,
  makeJhingatiRoofTexture,
  makeSideShopSignTexture,
  makeWoodBumpTexture,
} from './textures';

export interface KhajaGharHouseHandle {
  group: THREE.Group;
  rearWallGroup: THREE.Group;
  update: (
    elapsed: number,
    dt: number,
    rainIntensity: number,
    cameraPos?: THREE.Vector3
  ) => void;
  dispose: () => void;
}

interface BulbEntry {
  phase: number;
  baseColorIdx: number;
  basePos: THREE.Vector3;
  isDrop: boolean;
}

interface LanternPivot {
  pivot: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  phase: number;
}

const _bulbColor = new THREE.Color();
const _altColor = new THREE.Color();
const _bulbDummy = new THREE.Object3D();

const JILI_MILI_PALETTE = [
  new THREE.Color(0xfef08a), // warm gold
  new THREE.Color(0xff9e1b), // festive deep amber
  new THREE.Color(0xf43f5e), // ruby rose
  new THREE.Color(0x34d399), // emerald
  new THREE.Color(0x38bdf8), // sky jewel
  new THREE.Color(0xfbbf24), // marigold yellow
];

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
  const ridgeHalfW = halfW - 0.35;

  // 4-sided pitched pagoda-gable geometry with flared upturned corner eaves
  const segX = 16;
  const segZ = 8;
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build front slope (-Z) and back slope (+Z) smoothly joined at the ridge
  const buildSlope = (zSign: number) => {
    const baseVertex = positions.length / 3;
    for (let iz = 0; iz <= segZ; iz++) {
      const tz = iz / segZ; // 0 = ridge, 1 = eave
      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX; // 0..1 across width
        const sx = (tx - 0.5) * 2; // -1..1
        const curHalfW = THREE.MathUtils.lerp(ridgeHalfW, halfW, tz);
        const x = sx * curHalfW;
        const z = zSign * tz * halfD;

        // Concave Nepali roof sag + upturned corner tips
        const edgeRatio = Math.abs(sx);
        const sag = Math.sin(tz * Math.PI) * rise * 0.14;
        const cornerLift = Math.pow(tz, 1.8) * Math.pow(edgeRatio, 2.2) * rise * 0.28;
        const y = rise * (1 - tz) - sag + cornerLift;

        positions.push(x, y, z);
        uvs.push(tx * 4.5, tz * 2.2);
      }
    }

    const row = segX + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = baseVertex + iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        if (zSign > 0) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
  };

  buildSlope(-1);
  buildSlope(1);

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(geo, roofMat);
  g.add(roofMesh);

  // Sculpted terracotta ridge beam & end caps
  const ridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, ridgeHalfW * 2.04, 10),
    woodMat
  );
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = rise + 0.04;
  g.add(ridge);

  // Carved underside timber fascia boards along front & back eaves
  [-halfD + 0.06, halfD - 0.06].forEach((fz) => {
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.09, 0.08), woodMat);
    fascia.position.set(0, -0.02, fz);
    g.add(fascia);
  });

  // Left & right carved gable triangle infill + bargeboards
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
  winMat: THREE.Material,
  woodMat: THREE.Material,
  brassMat: THREE.Material,
  withFlowerBox = false
): THREE.Group {
  const g = new THREE.Group();

  // Outer carved Sal-wood stepped frame
  const outer = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.2, 0.12), woodMat);
  g.add(outer);

  // Crown lintel cornice with brass bosses
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.11, 0.2), woodMat);
  crown.position.y = h / 2 + 0.12;
  crown.position.z = 0.03;
  g.add(crown);

  // Projecting carved wooden sill
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.09, 0.22), woodMat);
  sill.position.y = -h / 2 - 0.1;
  sill.position.z = 0.04;
  g.add(sill);

  // Glowing carved lattice window pane
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), winMat);
  pane.position.z = 0.055;
  g.add(pane);

  // Twin brass studs on top cornice
  [-w * 0.42, w * 0.42].forEach((bx) => {
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), brassMat);
    stud.position.set(bx, h / 2 + 0.12, 0.13);
    g.add(stud);
  });

  if (withFlowerBox) {
    const planter = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.92, 0.12, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.82 })
    );
    planter.position.set(0, -h / 2 - 0.01, 0.13);
    g.add(planter);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
    const marigoldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      roughness: 0.65,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.65 });

    const count = 5;
    for (let i = 0; i < count; i++) {
      const fx = THREE.MathUtils.lerp(-w * 0.34, w * 0.34, i / (count - 1));
      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), leafMat);
      foliage.position.set(fx, -h / 2 + 0.08, 0.14);
      g.add(foliage);

      const bloom = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 7, 7),
        i % 2 === 0 ? marigoldMat : crimsonMat
      );
      bloom.position.set(fx, -h / 2 + 0.13, 0.16);
      g.add(bloom);
    }
  }

  return g;
}

function createSkyLantern(
  brassMat: THREE.Material,
  wireMat: THREE.Material,
  tintHex: number,
  emissiveHex: number,
  phase: number
): LanternPivot {
  const pivot = new THREE.Group();

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), wireMat);
  cord.position.y = -0.17;
  pivot.add(cord);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, 0.07, 8), brassMat);
  cap.position.y = -0.35;
  pivot.add(cap);

  const coreMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    emissive: emissiveHex,
    emissiveIntensity: 2.2,
    roughness: 0.35,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.26, 8), coreMat);
  body.position.y = -0.51;
  pivot.add(body);

  // Brass ribs framing lantern
  [-0.4, -0.51, -0.62].forEach((ry) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.01, 6, 12), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    pivot.add(ring);
  });

  const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.04, 0.06, 8), brassMat);
  bottomCap.position.y = -0.66;
  pivot.add(bottomCap);

  // Hanging red-gold tassel
  const tassel = new THREE.Mesh(
    new THREE.ConeGeometry(0.032, 0.14, 7),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 })
  );
  tassel.position.y = -0.75;
  pivot.add(tassel);

  return { pivot, coreMat, phase };
}

export function createKhajaGharHouse(
  maxAniso = 4,
  isSoftwareGl = false
): KhajaGharHouseHandle {
  const group = new THREE.Group();
  const rearWallGroup = new THREE.Group();
  group.add(rearWallGroup);

  const disposableTextures: THREE.Texture[] = [];
  const registerTex = <T extends THREE.Texture>(tex: T): T => {
    disposableTextures.push(tex);
    return tex;
  };

  // Architectural PBR Textures & Materials
  const dachiBrickTex = registerTex(makeBrickWallTexture('#8f2f16', '#cbb8a3', maxAniso));
  dachiBrickTex.repeat.set(3, 2.2);
  const sideBrickTex = registerTex(makeBrickWallTexture('#882c14', '#cbb8a3', maxAniso));
  sideBrickTex.repeat.set(2.2, 2.2);

  const stoneTex = registerTex(makeCarvedStoneTexture(maxAniso));
  stoneTex.repeat.set(4, 1);

  const woodBump = registerTex(makeWoodBumpTexture(maxAniso));
  woodBump.repeat.set(2, 2);

  const jhingatiTex = registerTex(makeJhingatiRoofTexture(maxAniso));
  jhingatiTex.repeat.set(3, 2);

  const glowingWinTex = registerTex(makeGlowingNewariWindowTexture(maxAniso));
  const khajaSignTex = registerTex(makeHeritageKhajaSignTexture(maxAniso));
  const dhakaTex = registerTex(makeDhakaTexture(maxAniso));
  dhakaTex.repeat.set(6, 1);

  const brickMat = new THREE.MeshStandardMaterial({
    map: dachiBrickTex,
    roughness: 0.85,
    metalness: 0.04,
  });
  const sideBrickMat = new THREE.MeshStandardMaterial({
    map: sideBrickTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b1d0f,
    bumpMap: woodBump,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.04,
  });
  const carvedWoodMat = new THREE.MeshStandardMaterial({
    color: 0x522914,
    bumpMap: woodBump,
    bumpScale: 0.01,
    roughness: 0.64,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.9,
  });
  const jhingatiMat = new THREE.MeshStandardMaterial({
    map: jhingatiTex,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const glowWinMat = new THREE.MeshStandardMaterial({
    map: glowingWinTex,
    emissiveMap: glowingWinTex,
    emissive: 0xffb347,
    emissiveIntensity: 1.05,
    roughness: 0.42,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x18181b });

  const enableObjShadows = (obj: THREE.Object3D) => {
    if (isSoftwareGl) return;
    obj.traverse((ch) => {
      if (ch instanceof THREE.Mesh && !(ch.material instanceof THREE.MeshBasicMaterial)) {
        ch.castShadow = true;
        ch.receiveShadow = true;
      }
    });
  };

  // Footprint coordinates (aligns around existing counters/pillars at z = 0.55..2.65, x = -2.8..2.8)
  const houseW = 6.2; // x in [-3.1, +3.1]
  const wallX = 2.96; // side walls centered at ±2.96 (outer face ±3.11)
  const frontZ = 0.55;
  const backZ = 2.84;
  const centerZ = (frontZ + backZ) / 2; // 1.695
  const depth = backZ - frontZ; // 2.29

  // ============================================================================
  // 1. GROUND FLOOR (CHHIDI, y = 0 .. 3.08m) — Side Walls, Plinth, Front Canopy
  // ============================================================================
  // Carved stone plinth framing left, right, and rear walls
  [-wallX, wallX].forEach((sx) => {
    const isLeftExit = sx < 0;
    if (isLeftExit) {
      // Left-side carved wooden exit doorway (z = 1.15 .. 2.30) so Hero walks out to the street!
      const sidePlinthFront = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.72), stoneMat);
      sidePlinthFront.position.set(sx, 0.08, frontZ + 0.26);
      group.add(sidePlinthFront);

      const sidePlinthRear = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.62), stoneMat);
      sidePlinthRear.position.set(sx, 0.08, backZ - 0.18);
      group.add(sidePlinthRear);

      const frontPier = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.08, 0.62), sideBrickMat);
      frontPier.position.set(sx, 1.54, frontZ + 0.25);
      group.add(frontPier);

      const rearPier = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.08, 0.56), sideBrickMat);
      rearPier.position.set(sx, 1.54, backZ - 0.2);
      group.add(rearPier);

      const doorHeaderWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.96, 1.24), sideBrickMat);
      doorHeaderWall.position.set(sx, 2.6, 1.74);
      group.add(doorHeaderWall);

      const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 1.32), carvedWoodMat);
      doorLintel.position.set(sx, 2.08, 1.74);
      group.add(doorLintel);

      [1.14, 2.32].forEach((dz) => {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.1, 0.09), carvedWoodMat);
        jamb.position.set(sx, 1.05, dz);
        group.add(jamb);
      });

      const threshold = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 1.26), stoneMat);
      threshold.position.set(sx, 0.03, 1.73);
      group.add(threshold);
    } else {
      const sidePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.24, depth + 0.36),
        stoneMat
      );
      sidePlinth.position.set(sx, 0.08, centerZ);
      group.add(sidePlinth);

      // Full Dachi Appa brick side wall
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 3.08, depth + 0.12),
        sideBrickMat
      );
      wall.position.set(sx, 1.54, centerZ);
      group.add(wall);
    }

    // Front & rear brick corner pilasters
    [frontZ, backZ].forEach((pz) => {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.1, 0.42), brickMat);
      pilaster.position.set(sx, 1.55, pz);
      group.add(pilaster);
    });

    // Side glowing Ankhijhya windows facing street/side gardens (raised above doorway on left)
    const sideSign = Math.sign(sx);
    const sideWin = createAnkhijhyaWindow(
      isLeftExit ? 0.72 : 0.88,
      isLeftExit ? 0.62 : 0.92,
      glowWinMat,
      carvedWoodMat,
      brassMat,
      !isLeftExit
    );
    sideWin.position.set(
      sx + sideSign * 0.16,
      isLeftExit ? 2.55 : 1.72,
      centerZ + 0.05
    );
    sideWin.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(sideWin);
  });

  // Ground Floor Rear Wall (camera-aware cutaway group so player cooking camera is never occluded!)
  const rearPlinth = new THREE.Mesh(new THREE.BoxGeometry(houseW + 0.26, 0.24, 0.44), stoneMat);
  rearPlinth.position.set(0, 0.08, backZ);
  rearWallGroup.add(rearPlinth);

  const rearGroundWall = new THREE.Mesh(
    new THREE.BoxGeometry(houseW, 3.08, 0.32),
    brickMat
  );
  rearGroundWall.position.set(0, 1.54, backZ);
  rearWallGroup.add(rearGroundWall);

  // Carved courtyard double door (Dhwakha) on rear ground facade
  const rearDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.58, 2.25, 0.38), carvedWoodMat);
  rearDoorFrame.position.set(0, 1.15, backZ);
  rearWallGroup.add(rearDoorFrame);

  const rearDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.02, 0.42), darkWoodMat);
  rearDoorPanel.position.set(0, 1.06, backZ);
  rearWallGroup.add(rearDoorPanel);

  // Brass door knockers & central Torana arch
  [-0.22, 0.22].forEach((kx) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 16), brassMat);
    ring.position.set(kx, 1.08, backZ + 0.22);
    rearWallGroup.add(ring);
  });
  [-1.92, 1.92].forEach((wx) => {
    const rWin = createAnkhijhyaWindow(0.86, 0.94, glowWinMat, carvedWoodMat, brassMat, false);
    rWin.position.set(wx, 1.72, backZ + 0.16);
    rearWallGroup.add(rWin);
  });

  // Front Shopfront Sloped Jhingati Canopy Eave (Pali) + Carved Tundal Struts
  const frontEave = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.72, 0.12, 1.24),
    jhingatiMat
  );
  frontEave.position.set(0, 3.24, 0.16);
  frontEave.rotation.x = 0.3;
  group.add(frontEave);

  const frontEaveTrim = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.74, 0.08, 0.08),
    carvedWoodMat
  );
  frontEaveTrim.position.set(0, 3.04, -0.4);
  group.add(frontEaveTrim);

  // Festive Dhaka valence border along front eave trim
  const dhakaValance = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.56, 0.13, 0.04),
    new THREE.MeshStandardMaterial({ map: dhakaTex, roughness: 0.75 })
  );
  dhakaValance.position.set(0, 2.97, -0.39);
  group.add(dhakaValance);

  // 4 Angled Carved Tundal Roof Struts supporting front Pali eave
  [-2.75, -1.62, 1.62, 2.75].forEach((tx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.68, 0.13), carvedWoodMat);
    strut.position.set(tx, 2.94, 0.12);
    strut.rotation.x = 0.72;
    group.add(strut);
  });

  // Grand Heritage "नेवारी खाजा घर" Signboard centered above shopfront
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.74, 0.09), carvedWoodMat);
  signFrame.position.set(0, 3.36, -0.22);
  group.add(signFrame);

  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.82, 0.64),
    new THREE.MeshStandardMaterial({
      map: khajaSignTex,
      emissiveMap: khajaSignTex,
      emissive: 0xffd28a,
      emissiveIntensity: 0.58,
      roughness: 0.35,
    })
  );
  signFace.position.set(0, 3.36, -0.27);
  signFace.rotation.y = Math.PI; // Faces -Z toward road & street customers!
  group.add(signFace);

  // Also add an inner-facing warm welcome plate on the back of the beam for behind-counter charm
  const innerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.42),
    new THREE.MeshStandardMaterial({
      map: khajaSignTex,
      emissiveMap: khajaSignTex,
      emissive: 0xffd28a,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    })
  );
  innerSign.position.set(0, 2.98, 0.89);
  group.add(innerSign);

  // ============================================================================
  // 2. SECOND FLOOR (MATAN, y = 3.08 .. 5.56m) — Dhalin Beams & Sanjhya Bay
  // ============================================================================
  const secondFloorY = 3.08;
  const secondFloorH = 2.46;

  // Projecting Newari Dhalin floor joist stringcourse beams wrapping front & sides
  const stringBeamFront = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.3, 0.16, 0.24),
    darkWoodMat
  );
  stringBeamFront.position.set(0, secondFloorY, frontZ - 0.04);
  group.add(stringBeamFront);

  for (let jx = -2.85; jx <= 2.86; jx += 0.48) {
    const joistTip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.22), carvedWoodMat);
    joistTip.position.set(jx, secondFloorY - 0.02, frontZ - 0.14);
    group.add(joistTip);
  }

  // Second floor walls (front, left, right + rear inside rearWallGroup)
  const frontMatanWall = new THREE.Mesh(
    new THREE.BoxGeometry(houseW, secondFloorH, 0.32),
    brickMat
  );
  frontMatanWall.position.set(0, secondFloorY + secondFloorH / 2, frontZ);
  group.add(frontMatanWall);

  [-wallX, wallX].forEach((sx) => {
    const sideMatan = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, secondFloorH, depth + 0.12),
      sideBrickMat
    );
    sideMatan.position.set(sx, secondFloorY + secondFloorH / 2, centerZ);
    group.add(sideMatan);

    const sideSign = Math.sign(sx);
    const sWin = createAnkhijhyaWindow(
      0.92,
      1.04,
      glowWinMat,
      carvedWoodMat,
      brassMat,
      true
    );
    sWin.position.set(sx + sideSign * 0.16, secondFloorY + 1.24, centerZ);
    sWin.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(sWin);
  });

  // Rear Matan wall (in rearWallGroup)
  const rearMatanWall = new THREE.Mesh(
    new THREE.BoxGeometry(houseW, secondFloorH, 0.32),
    brickMat
  );
  rearMatanWall.position.set(0, secondFloorY + secondFloorH / 2, backZ);
  rearWallGroup.add(rearMatanWall);

  [-1.7, 0, 1.7].forEach((wx) => {
    const rWin = createAnkhijhyaWindow(
      0.88,
      1.02,
      glowWinMat,
      carvedWoodMat,
      brassMat,
      wx === 0
    );
    rWin.position.set(wx, secondFloorY + 1.24, backZ + 0.16);
    rearWallGroup.add(rWin);
  });

  // Grand Center Triple-Bay Sloped Sanjhya Window + Flanking Tiki-Jhya on Front Matan
  const sanjhyaGroup = new THREE.Group();
  sanjhyaGroup.position.set(0, secondFloorY + 1.28, frontZ - 0.18);
  sanjhyaGroup.rotation.y = Math.PI; // Faces -Z toward road

  const sanjhyaBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.32, 0.24), carvedWoodMat);
  sanjhyaGroup.add(sanjhyaBody);

  const sanjhyaRoof = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.1, 0.44), jhingatiMat);
  sanjhyaRoof.position.set(0, 0.76, 0.08);
  sanjhyaRoof.rotation.x = 0.28;
  sanjhyaGroup.add(sanjhyaRoof);

  [-0.72, 0, 0.72].forEach((bx) => {
    const bayPane = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.98, 0.05), glowWinMat);
    bayPane.position.set(bx, 0, 0.13);
    sanjhyaGroup.add(bayPane);
  });

  const sanjhyaSill = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.12, 0.32), darkWoodMat);
  sanjhyaSill.position.set(0, -0.7, 0.08);
  sanjhyaGroup.add(sanjhyaSill);
  group.add(sanjhyaGroup);

  [-2.05, 2.05].forEach((wx) => {
    const fWin = createAnkhijhyaWindow(0.84, 1.0, glowWinMat, carvedWoodMat, brassMat, true);
    fWin.position.set(wx, secondFloorY + 1.24, frontZ - 0.16);
    fWin.rotation.y = Math.PI;
    group.add(fWin);
  });

  // Second-tier Jhingati Eave Skirt wrapping around the 2nd floor top
  const midEaveFront = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.72, 0.1, 0.68),
    jhingatiMat
  );
  midEaveFront.position.set(0, secondFloorY + secondFloorH + 0.06, frontZ - 0.22);
  midEaveFront.rotation.x = 0.34;
  group.add(midEaveFront);

  [-1, 1].forEach((xSign) => {
    const midEaveSide = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.1, depth + 0.9),
      jhingatiMat
    );
    midEaveSide.position.set(
      xSign * (wallX + 0.22),
      secondFloorY + secondFloorH + 0.06,
      centerZ
    );
    midEaveSide.rotation.z = -xSign * 0.34;
    group.add(midEaveSide);
  });

  const midEaveRear = new THREE.Mesh(
    new THREE.BoxGeometry(houseW + 0.72, 0.1, 0.68),
    jhingatiMat
  );
  midEaveRear.position.set(0, secondFloorY + secondFloorH + 0.06, backZ + 0.22);
  midEaveRear.rotation.x = -0.34;
  rearWallGroup.add(midEaveRear);

  // ============================================================================
  // 3. THIRD FLOOR (CHOTA, y = 5.54 .. 7.52m) & CARVED WOODEN BALCONY (KAUSI)
  // ============================================================================
  const thirdFloorY = secondFloorY + secondFloorH; // 5.54
  const thirdFloorH = 1.98;

  const frontChotaWall = new THREE.Mesh(
    new THREE.BoxGeometry(houseW - 0.16, thirdFloorH, 0.3),
    brickMat
  );
  frontChotaWall.position.set(0, thirdFloorY + thirdFloorH / 2, frontZ + 0.08);
  group.add(frontChotaWall);

  [-wallX + 0.04, wallX - 0.04].forEach((sx) => {
    const sideChota = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, thirdFloorH, depth),
      sideBrickMat
    );
    sideChota.position.set(sx, thirdFloorY + thirdFloorH / 2, centerZ);
    group.add(sideChota);

    const sideSign = Math.sign(sx);
    const tWin = createAnkhijhyaWindow(0.84, 0.86, glowWinMat, carvedWoodMat, brassMat);
    tWin.position.set(sx + sideSign * 0.15, thirdFloorY + 1.0, centerZ);
    tWin.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(tWin);
  });

  const rearChotaWall = new THREE.Mesh(
    new THREE.BoxGeometry(houseW - 0.16, thirdFloorH, 0.3),
    brickMat
  );
  rearChotaWall.position.set(0, thirdFloorY + thirdFloorH / 2, backZ - 0.04);
  rearWallGroup.add(rearChotaWall);

  [-1.4, 0, 1.4].forEach((wx) => {
    const rTopWin = createAnkhijhyaWindow(0.76, 0.84, glowWinMat, carvedWoodMat, brassMat);
    rTopWin.position.set(wx, thirdFloorY + 0.98, backZ + 0.11);
    rearWallGroup.add(rTopWin);
  });

  // Projecting Carved Newari Wooden Balcony (Kausi) along 3rd floor front
  const balconyZ = frontZ - 0.36;
  const balconyDeck = new THREE.Mesh(
    new THREE.BoxGeometry(houseW - 0.1, 0.12, 0.68),
    darkWoodMat
  );
  balconyDeck.position.set(0, thirdFloorY + 0.06, frontZ - 0.16);
  group.add(balconyDeck);

  // Turned wooden balusters & top handrail
  const handrail = new THREE.Mesh(
    new THREE.BoxGeometry(houseW - 0.14, 0.08, 0.1),
    carvedWoodMat
  );
  handrail.position.set(0, thirdFloorY + 0.72, balconyZ);
  group.add(handrail);

  for (let bx = -2.8; bx <= 2.81; bx += 0.28) {
    const baluster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.036, 0.62, 8),
      carvedWoodMat
    );
    baluster.position.set(bx, thirdFloorY + 0.4, balconyZ);
    group.add(baluster);
  }

  // Balcony timber columns supporting top roof eave + terracotta marigold pots
  [-2.85, -1.05, 1.05, 2.85].forEach((px, idx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, thirdFloorH, 0.14), darkWoodMat);
    post.position.set(px, thirdFloorY + thirdFloorH / 2, balconyZ);
    group.add(post);

    if (idx === 1 || idx === 2) {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.08, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.84 })
      );
      pot.position.set(px * 1.5, thirdFloorY + 0.2, balconyZ + 0.16);
      group.add(pot);

      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.11, 0),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 })
      );
      bush.position.set(px * 1.5, thirdFloorY + 0.34, balconyZ + 0.16);
      group.add(bush);
    }
  });

  // Glowing 3rd floor front windows behind balcony
  [-1.75, 0, 1.75].forEach((wx, idx) => {
    const win = createAnkhijhyaWindow(
      idx === 1 ? 1.32 : 0.92,
      1.1,
      glowWinMat,
      carvedWoodMat,
      brassMat
    );
    win.position.set(wx, thirdFloorY + 1.05, frontZ - 0.06);
    win.rotation.y = Math.PI;
    group.add(win);
  });

  // ============================================================================
  // 4. DOUBLE-SLOPED JHINGATI ROOF, GOLDEN GAJUR & PRAYER FLAGS (y = 7.52..9.8m)
  // ============================================================================
  const roofBaseY = thirdFloorY + thirdFloorH; // 7.52
  const roofRise = 1.72;
  const mainRoof = createJhingatiGableSlope(
    houseW + 1.35,
    depth + 1.55,
    roofRise,
    jhingatiMat,
    carvedWoodMat
  );
  mainRoof.position.set(0, roofBaseY, centerZ - 0.1);
  group.add(mainRoof);

  // Brick & terracotta hearth chimney rising neatly from left rear slope
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.15, 0.44), brickMat);
  chimney.position.set(-2.1, roofBaseY + 1.15, centerZ + 0.42);
  group.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), jhingatiMat);
  chimneyCap.position.set(-2.1, roofBaseY + 1.74, centerZ + 0.42);
  group.add(chimneyCap);

  // Sculpted 3-tier Golden Brass Gajur Pinnacle at Roof Crown
  const gajurBaseY = roofBaseY + roofRise + 0.06;
  const gajurGroup = new THREE.Group();
  gajurGroup.position.set(0, gajurBaseY, centerZ - 0.1);

  const gPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.16, 16), brassMat);
  gPedestal.position.y = 0.08;
  gajurGroup.add(gPedestal);

  const gKalash = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), brassMat);
  gKalash.scale.set(1, 0.85, 1);
  gKalash.position.y = 0.26;
  gajurGroup.add(gKalash);

  const gSpire = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.44, 16), brassMat);
  gSpire.position.y = 0.56;
  gajurGroup.add(gSpire);
  group.add(gajurGroup);

  // Twin side brass finials on ridge ends
  [-2.68, 2.68].forEach((fx) => {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.3, 12), brassMat);
    finial.position.set(fx, gajurBaseY + 0.15, centerZ - 0.1);
    group.add(finial);
  });

  // Colorful Nepali 5-color Prayer Flags strung from central Gajur to corner eaves!
  const animatedFlags: { mesh: THREE.Object3D; phase: number }[] = [];
  const flagPalette = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xeab308];
  const flagMats = flagPalette.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.76,
        side: THREE.DoubleSide,
      })
  );
  const flagGeo = new THREE.PlaneGeometry(0.16, 0.2);
  flagGeo.translate(0, -0.1, 0);

  const addFlagString = (start: THREE.Vector3, end: THREE.Vector3, count: number) => {
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mid.y -= 0.24;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.008, 4, false), wireMat);
    group.add(rope);

    const dir = new THREE.Vector3().subVectors(end, start).normalize();
    const yaw = Math.atan2(dir.z, dir.x);
    for (let i = 1; i <= count; i++) {
      const flag = new THREE.Mesh(flagGeo, flagMats[i % flagMats.length]);
      flag.position.copy(curve.getPoint(i / (count + 1)));
      flag.rotation.y = -yaw;
      group.add(flag);
      animatedFlags.push({ mesh: flag, phase: i * 0.7 + start.x });
    }
  };

  addFlagString(
    new THREE.Vector3(0, gajurBaseY + 0.44, centerZ - 0.1),
    new THREE.Vector3(-3.35, roofBaseY + 0.08, -0.22),
    10
  );
  addFlagString(
    new THREE.Vector3(0, gajurBaseY + 0.44, centerZ - 0.1),
    new THREE.Vector3(3.35, roofBaseY + 0.08, -0.22),
    10
  );

  // ============================================================================
  // 5. FESTIVE "JILI MILI" TWINKLING FAIRY LIGHTS & HANGING SKY LANTERNS
  // ============================================================================
  const bulbEntries: BulbEntry[] = [];

  const addFairySwag = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    sag: number,
    bulbCount: number,
    parent: THREE.Group = group
  ) => {
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.007, 4, false), wireMat);
    parent.add(cord);

    for (let i = 0; i < bulbCount; i++) {
      const t = (i + 0.5) / bulbCount;
      const pt = curve.getPoint(t);
      bulbEntries.push({
        phase: i * 0.62 + start.x * 0.45 + start.y * 0.35,
        baseColorIdx: (i + Math.round(Math.abs(start.y))) % JILI_MILI_PALETTE.length,
        basePos: pt.clone(),
        isDrop: false,
      });
    }
  };

  const addVerticalLightDrop = (
    x: number,
    topY: number,
    bottomY: number,
    z: number,
    bulbCount: number,
    parent: THREE.Group = group
  ) => {
    const height = topY - bottomY;
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, height, 4),
      wireMat
    );
    cord.position.set(x, (topY + bottomY) / 2, z);
    parent.add(cord);

    for (let i = 0; i < bulbCount; i++) {
      const y = THREE.MathUtils.lerp(topY - 0.06, bottomY + 0.06, i / (bulbCount - 1));
      bulbEntries.push({
        phase: i * 0.55 + x * 0.5,
        baseColorIdx: i % JILI_MILI_PALETTE.length,
        basePos: new THREE.Vector3(x, y, z),
        isDrop: true,
      });
    }
  };

  // Front Pali Canopy Scalloped Swags (3 rich festival arcs across the shopfront)
  addFairySwag(new THREE.Vector3(-3.36, 3.04, -0.45), new THREE.Vector3(-1.12, 3.04, -0.45), 0.24, 12);
  addFairySwag(new THREE.Vector3(-1.12, 3.04, -0.45), new THREE.Vector3(1.12, 3.04, -0.45), 0.22, 12);
  addFairySwag(new THREE.Vector3(1.12, 3.04, -0.45), new THREE.Vector3(3.36, 3.04, -0.45), 0.24, 12);

  // Second-Floor Mid-Eave Fairy Swags
  addFairySwag(new THREE.Vector3(-3.32, 5.44, 0.06), new THREE.Vector3(0, 5.44, 0.06), 0.28, 16);
  addFairySwag(new THREE.Vector3(0, 5.44, 0.06), new THREE.Vector3(3.32, 5.44, 0.06), 0.28, 16);

  // Third-Floor Balcony Rail Sparkling Lights
  addFairySwag(new THREE.Vector3(-2.92, 6.26, 0.16), new THREE.Vector3(0, 6.26, 0.16), 0.22, 15);
  addFairySwag(new THREE.Vector3(0, 6.26, 0.16), new THREE.Vector3(2.92, 6.26, 0.16), 0.22, 15);

  // Top Jhingati Roof Front & Side Eave Fairy Strings
  addFairySwag(new THREE.Vector3(-3.65, 7.5, -0.34), new THREE.Vector3(0, 7.5, -0.34), 0.3, 16);
  addFairySwag(new THREE.Vector3(0, 7.5, -0.34), new THREE.Vector3(3.65, 7.5, -0.34), 0.3, 16);
  addFairySwag(new THREE.Vector3(-3.65, 7.5, -0.34), new THREE.Vector3(-3.65, 7.5, 3.15), 0.26, 14);
  addFairySwag(new THREE.Vector3(3.65, 7.5, -0.34), new THREE.Vector3(3.65, 7.5, 3.15), 0.26, 14);

  // Vertical Waterfall Jili Mili Curtains flanking front corner pilasters & upper facade
  addVerticalLightDrop(-2.98, 5.42, 1.18, 0.34, 12);
  addVerticalLightDrop(2.98, 5.42, 1.18, 0.34, 12);
  addVerticalLightDrop(-2.42, 2.95, 1.16, 0.42, 8);
  addVerticalLightDrop(2.42, 2.95, 1.16, 0.42, 8);

  // Side Wall Mid-Eave Fairy Strings
  addFairySwag(new THREE.Vector3(-3.32, 5.44, 0.15), new THREE.Vector3(-3.32, 5.44, 3.05), 0.22, 11);
  addFairySwag(new THREE.Vector3(3.32, 5.44, 0.15), new THREE.Vector3(3.32, 5.44, 3.05), 0.22, 11);

  const bulbGeo = new THREE.SphereGeometry(0.044, 8, 8);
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
  group.add(fairyBulbsMesh);

  // Hanging Festive Aakash-Deep / Paper & Brass Sky Lanterns (sway gently in breeze)
  const lanterns: LanternPivot[] = [];
  const lanternCoords: [number, number, number, number, number][] = [
    [-3.18, 3.04, -0.38, 0xffedd5, 0xf59e0b], // Front-left Pali corner
    [3.18, 3.04, -0.38, 0xffedd5, 0xf59e0b],  // Front-right Pali corner
    [-2.78, 7.42, 0.08, 0xfee2e2, 0xef4444],  // Upper-left roof corner
    [2.78, 7.42, 0.08, 0xfee2e2, 0xef4444],   // Upper-right roof corner
  ];
  lanternCoords.forEach(([lx, ly, lz, tint, glow], idx) => {
    const lantern = createSkyLantern(brassMat, wireMat, tint, glow, idx * 1.6);
    lantern.pivot.position.set(lx, ly, lz);
    group.add(lantern.pivot);
    lanterns.push(lantern);
  });

  // Soft Warm Golden Facade Accent Light illuminating upper carved wood & signboard
  const facadeGlowLight = new THREE.PointLight(0xffb454, 1.45, 9.5);
  facadeGlowLight.position.set(0, 4.15, -1.25);
  group.add(facadeGlowLight);

  enableObjShadows(group);

  const update = (
    elapsed: number,
    _dt: number,
    rainIntensity: number,
    cameraPos?: THREE.Vector3
  ) => {
    // Smooth camera-aware cutaway for rear ground/upper wall when player is behind cooking workbench
    if (cameraPos) {
      const behindCounter =
        cameraPos.z > 1.75 && Math.abs(cameraPos.x) < 4.2 && cameraPos.y < 5.5;
      rearWallGroup.visible = !behindCounter;
    } else {
      rearWallGroup.visible = true;
    }

    // Warm windows shine extra bright when cloudy/rainy
    const weatherGlowBoost = 1.0 + rainIntensity * 0.65;
    glowWinMat.emissiveIntensity =
      (1.0 + Math.sin(elapsed * 2.1) * 0.08) * weatherGlowBoost;
    facadeGlowLight.intensity =
      (1.4 + Math.sin(elapsed * 3.4) * 0.14) * (1 + rainIntensity * 0.45);

    // Animate Jili Mili sparkling fairy lights (rainbow-gold festival chase + sparkle shimmer!)
    for (let i = 0; i < bulbEntries.length; i++) {
      const b = bulbEntries[i];
      const wave = Math.sin(elapsed * 4.4 - b.phase);
      const fastTwinkle = Math.sin(elapsed * 10.5 + b.phase * 2.3);
      const brightness = 0.55 + 0.45 * (wave * 0.6 + fastTwinkle * 0.4 + 0.5);

      // Gentle color shimmer cycling smoothly toward warm gold at crest
      const c1 = JILI_MILI_PALETTE[b.baseColorIdx];
      const c2 = JILI_MILI_PALETTE[(b.baseColorIdx + 1) % JILI_MILI_PALETTE.length];
      const blend = 0.5 + 0.5 * Math.sin(elapsed * 1.4 + b.phase * 0.4);
      _bulbColor.copy(c1).lerp(_altColor.copy(c2), blend).multiplyScalar(brightness);
      fairyBulbsMesh.setColorAt(i, _bulbColor);
    }
    if (fairyBulbsMesh.instanceColor) {
      fairyBulbsMesh.instanceColor.needsUpdate = true;
    }

    // Gentle wind sway on hanging lanterns & rooftop prayer flags
    const breeze = 1 + rainIntensity * 0.85;
    for (const l of lanterns) {
      l.pivot.rotation.z = Math.sin(elapsed * 1.6 + l.phase) * 0.065 * breeze;
      l.pivot.rotation.x = Math.cos(elapsed * 1.2 + l.phase) * 0.045 * breeze;
      l.coreMat.emissiveIntensity =
        (2.1 + Math.sin(elapsed * 5.2 + l.phase) * 0.35) * weatherGlowBoost;
    }

    for (const f of animatedFlags) {
      f.mesh.rotation.x = Math.sin(elapsed * 3.4 + f.phase) * 0.24 * breeze;
      f.mesh.rotation.z = Math.cos(elapsed * 2.7 + f.phase) * 0.11 * breeze;
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    for (const tex of disposableTextures) {
      tex.dispose();
    }
  };

  return { group, rearWallGroup, update, dispose };
}

export interface SideHeritageShopsHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, rainIntensity: number) => void;
  dispose: () => void;
}

type SideShopTheme = 'chiya' | 'brass' | 'mithai' | 'kirana';

export function createSideHeritageShops(
  maxAniso = 4,
  isSoftwareGl = false
): SideHeritageShopsHandle {
  const group = new THREE.Group();
  const disposableTextures: THREE.Texture[] = [];
  const registerTex = <T extends THREE.Texture>(tex: T): T => {
    disposableTextures.push(tex);
    return tex;
  };

  const brickTexA = registerTex(makeBrickWallTexture('#8b2f17', '#cbb8a3', maxAniso));
  brickTexA.repeat.set(2.4, 2.2);
  const brickTexB = registerTex(makeBrickWallTexture('#9a3412', '#d2c2ae', maxAniso));
  brickTexB.repeat.set(2.4, 2.0);

  const stoneTex = registerTex(makeCarvedStoneTexture(maxAniso));
  stoneTex.repeat.set(3, 1);

  const woodBump = registerTex(makeWoodBumpTexture(maxAniso));
  woodBump.repeat.set(2, 2);

  const jhingatiTex = registerTex(makeJhingatiRoofTexture(maxAniso));
  jhingatiTex.repeat.set(2.5, 1.8);

  const glowingWinTex = registerTex(makeGlowingNewariWindowTexture(maxAniso));
  const dhakaTex = registerTex(makeDhakaTexture(maxAniso));
  dhakaTex.repeat.set(4, 1);

  const brickMatA = new THREE.MeshStandardMaterial({
    map: brickTexA,
    roughness: 0.85,
    metalness: 0.04,
  });
  const brickMatB = new THREE.MeshStandardMaterial({
    map: brickTexB,
    roughness: 0.86,
    metalness: 0.04,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b1d0f,
    bumpMap: woodBump,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.04,
  });
  const carvedWoodMat = new THREE.MeshStandardMaterial({
    color: 0x522914,
    bumpMap: woodBump,
    bumpScale: 0.01,
    roughness: 0.64,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.9,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.28,
    metalness: 0.85,
  });
  const jhingatiMat = new THREE.MeshStandardMaterial({
    map: jhingatiTex,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const glowWinMat = new THREE.MeshStandardMaterial({
    map: glowingWinTex,
    emissiveMap: glowingWinTex,
    emissive: 0xffb347,
    emissiveIntensity: 0.98,
    roughness: 0.42,
  });
  const interiorGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.42,
    roughness: 0.75,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x18181b });

  const bulbEntries: BulbEntry[] = [];
  const lanterns: LanternPivot[] = [];

  const addSwag = (
    parent: THREE.Group,
    start: THREE.Vector3,
    end: THREE.Vector3,
    sag: number,
    count: number,
    worldOffsetX: number,
    worldOffsetZ: number
  ) => {
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.006, 4, false), wireMat);
    parent.add(cord);

    for (let i = 0; i < count; i++) {
      const pt = curve.getPoint((i + 0.5) / count);
      bulbEntries.push({
        phase: i * 0.65 + (worldOffsetX + pt.x) * 0.4 + pt.y * 0.3,
        baseColorIdx: (i + Math.abs(Math.round(worldOffsetX))) % JILI_MILI_PALETTE.length,
        basePos: new THREE.Vector3(pt.x + worldOffsetX, pt.y, pt.z + worldOffsetZ),
        isDrop: false,
      });
    }
  };

  const specs: {
    x: number;
    z: number;
    w: number;
    d: number;
    stories: 2 | 3;
    theme: SideShopTheme;
    title: string;
    subtitle: string;
    signBg: string;
    brickAlt: boolean;
    lanternTint: number;
    lanternGlow: number;
  }[] = [
    {
      x: -7.9,
      z: 1.72,
      w: 4.4,
      d: 2.2,
      stories: 3,
      theme: 'chiya',
      title: 'भक्तपुर चिया पसल',
      subtitle: 'ताजा दूध चिया • सेलरोटी',
      signBg: '#1e3a8a',
      brickAlt: false,
      lanternTint: 0xffedd5,
      lanternGlow: 0xf59e0b,
    },
    {
      x: -12.5,
      z: 1.78,
      w: 4.4,
      d: 2.15,
      stories: 2,
      theme: 'brass',
      title: 'तामा र हस्तकला',
      subtitle: 'करुवा • सुकुन्दा • ढाका',
      signBg: '#14532d',
      brickAlt: true,
      lanternTint: 0xfef08a,
      lanternGlow: 0xeab308,
    },
    {
      x: 7.9,
      z: 1.72,
      w: 4.4,
      d: 2.2,
      stories: 3,
      theme: 'mithai',
      title: 'ललितपुर मिठाई',
      subtitle: 'जुजु धौ • लड्डु • जेरी',
      signBg: '#881337',
      brickAlt: true,
      lanternTint: 0xfee2e2,
      lanternGlow: 0xef4444,
    },
    {
      x: 12.5,
      z: 1.78,
      w: 4.4,
      d: 2.15,
      stories: 2,
      theme: 'kirana',
      title: 'नेपाली मसला पसल',
      subtitle: 'बेसार • जिरा • अचार',
      signBg: '#78350f',
      brickAlt: false,
      lanternTint: 0xffedd5,
      lanternGlow: 0xf59e0b,
    },
  ];

  specs.forEach((s) => {
    const shop = new THREE.Group();
    shop.position.set(s.x, 0, s.z);
    group.add(shop);

    const bMat = s.brickAlt ? brickMatB : brickMatA;
    const hw = s.w / 2;
    const hd = s.d / 2;
    const groundH = 2.95;

    // Stone Plinth foundation
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(s.w + 0.24, 0.22, s.d + 0.28),
      stoneMat
    );
    plinth.position.set(0, 0.08, 0);
    shop.add(plinth);

    // Ground floor side & back brick walls + warm illuminated shop interior
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(s.w, groundH, 0.24), bMat);
    backWall.position.set(0, groundH / 2, hd - 0.12);
    shop.add(backWall);

    const backGlowWall = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w - 0.65, groundH - 0.35),
      interiorGlowMat
    );
    backGlowWall.position.set(0, groundH / 2, hd - 0.26);
    backGlowWall.rotation.y = Math.PI;
    shop.add(backGlowWall);

    [-hw + 0.16, hw - 0.16].forEach((sx) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, groundH, s.d), bMat);
      sideWall.position.set(sx, groundH / 2, 0);
      shop.add(sideWall);
    });

    // Carved wooden ground shopfront pillars & upper header lintel
    [-hw + 0.28, hw - 0.28].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, groundH, 0.32), darkWoodMat);
      pillar.position.set(px, groundH / 2, -hd + 0.16);
      shop.add(pillar);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.4), carvedWoodMat);
      cap.position.set(px, groundH - 0.24, -hd + 0.16);
      shop.add(cap);
    });

    const header = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.12, 0.28, 0.36), darkWoodMat);
    header.position.set(0, groundH - 0.06, -hd + 0.16);
    shop.add(header);

    // Open Shopfront Display Counter + Theme-Specific Merchandise
    const counterBase = new THREE.Mesh(
      new THREE.BoxGeometry(s.w - 0.72, 0.94, 0.56),
      carvedWoodMat
    );
    counterBase.position.set(0, 0.48, -hd + 0.28);
    shop.add(counterBase);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(s.w - 0.62, 0.08, 0.66),
      darkWoodMat
    );
    counterTop.position.set(0, 0.98, -hd + 0.26);
    shop.add(counterTop);

    // Back display shelf inside each side shop
    const backShelf = new THREE.Mesh(
      new THREE.BoxGeometry(s.w - 0.85, 0.08, 0.36),
      carvedWoodMat
    );
    backShelf.position.set(0, 1.56, 0.22);
    shop.add(backShelf);

    const merchY = 1.03;
    const merchZ = -hd + 0.26;
    if (s.theme === 'chiya') {
      // Brass samovar kettle + stacked clay kulhad cups
      const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.38, 12), brassMat);
      kettle.position.set(-0.95, merchY + 0.19, merchZ);
      shop.add(kettle);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), brassMat);
      dome.position.set(-0.95, merchY + 0.39, merchZ);
      shop.add(dome);
      const cupMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.76 });
      for (let i = 0; i < 5; i++) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.1, 8), cupMat);
        cup.position.set(-0.2 + i * 0.24, merchY + 0.05, merchZ);
        shop.add(cup);
      }
      const selPlatter = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 14), copperMat);
      selPlatter.rotation.x = Math.PI / 2;
      selPlatter.position.set(1.15, merchY + 0.04, merchZ);
      shop.add(selPlatter);
    } else if (s.theme === 'brass') {
      // Gleaming brass Karuwa pitchers, Gagri water pots & Dhaka fabric rolls
      [-1.1, -0.35, 0.45].forEach((mx, idx) => {
        const pot = new THREE.Mesh(
          new THREE.SphereGeometry(0.14 + (idx % 2) * 0.03, 12, 10),
          idx === 1 ? copperMat : brassMat
        );
        pot.position.set(mx, merchY + 0.13, merchZ);
        shop.add(pot);
        const neck = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, 0.12, 10),
          idx === 1 ? copperMat : brassMat
        );
        neck.position.set(mx, merchY + 0.26, merchZ);
        shop.add(neck);
      });
      const clothRoll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.56, 10),
        new THREE.MeshStandardMaterial({ map: dhakaTex, roughness: 0.72 })
      );
      clothRoll.rotation.z = Math.PI / 2;
      clothRoll.position.set(1.15, merchY + 0.09, merchZ);
      shop.add(clothRoll);
    } else if (s.theme === 'mithai') {
      // Colorful brass mithai thals piled with laddoos, jalebis & juju dhau bowls
      const sweetColors = [0xf59e0b, 0xf97316, 0xfde047, 0xfecdd3];
      [-1.15, -0.38, 0.38, 1.15].forEach((mx, idx) => {
        const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.03, 14), brassMat);
        tray.position.set(mx, merchY + 0.015, merchZ);
        shop.add(tray);

        const mithaiMat = new THREE.MeshStandardMaterial({
          color: sweetColors[idx],
          roughness: 0.45,
        });
        for (let k = -1; k <= 1; k++) {
          const piece = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mithaiMat);
          piece.position.set(mx + k * 0.08, merchY + 0.075, merchZ);
          shop.add(piece);
        }
      });
    } else {
      // Open jute spice sacks (turmeric, chili, lentils) + back spice jars
      const sackMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.92 });
      const spiceColors = [0xeab308, 0xdc2626, 0xca8a04, 0x15803d];
      [-1.15, -0.38, 0.38, 1.15].forEach((mx, idx) => {
        const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.28, 10), sackMat);
        sack.position.set(mx, merchY + 0.14, merchZ);
        shop.add(sack);

        const spice = new THREE.Mesh(
          new THREE.ConeGeometry(0.15, 0.1, 10),
          new THREE.MeshStandardMaterial({ color: spiceColors[idx], roughness: 0.85 })
        );
        spice.position.set(mx, merchY + 0.31, merchZ);
        shop.add(spice);
      });
    }

    // Sloped Front Pali Eave Canopy + Decorative Signboard
    const frontPali = new THREE.Mesh(
      new THREE.BoxGeometry(s.w + 0.42, 0.1, 0.92),
      jhingatiMat
    );
    frontPali.position.set(0, groundH + 0.14, -hd - 0.22);
    frontPali.rotation.x = 0.3;
    shop.add(frontPali);

    const signTex = registerTex(
      makeSideShopSignTexture(s.title, s.subtitle, s.signBg, '#fbbf24', maxAniso)
    );
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w * 0.68, 0.56),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: 0xffd28a,
        emissiveIntensity: 0.46,
        roughness: 0.38,
      })
    );
    signBoard.position.set(0, groundH + 0.22, -hd - 0.52);
    signBoard.rotation.y = Math.PI;
    shop.add(signBoard);

    // Ground Pali Jili Mili Fairy Lights
    addSwag(
      shop,
      new THREE.Vector3(-hw - 0.16, groundH - 0.02, -hd - 0.62),
      new THREE.Vector3(0, groundH - 0.02, -hd - 0.62),
      0.18,
      8,
      s.x,
      s.z
    );
    addSwag(
      shop,
      new THREE.Vector3(0, groundH - 0.02, -hd - 0.62),
      new THREE.Vector3(hw + 0.16, groundH - 0.02, -hd - 0.62),
      0.18,
      8,
      s.x,
      s.z
    );

    // Second Floor (Matan)
    const f2Y = groundH;
    const f2H = 2.38;
    const f2Beam = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.22, 0.14, s.d + 0.2), darkWoodMat);
    f2Beam.position.set(0, f2Y, 0);
    shop.add(f2Beam);

    const f2Body = new THREE.Mesh(new THREE.BoxGeometry(s.w, f2H, s.d), bMat);
    f2Body.position.set(0, f2Y + f2H / 2, 0);
    shop.add(f2Body);

    // Carved Sanjhya center window or twin Ankhijhya windows on 2nd floor front
    if (s.stories === 3) {
      const centerWin = createAnkhijhyaWindow(
        1.56,
        1.12,
        glowWinMat,
        carvedWoodMat,
        brassMat,
        true
      );
      centerWin.position.set(0, f2Y + 1.2, -hd - 0.04);
      centerWin.rotation.y = Math.PI;
      shop.add(centerWin);

      [-1.52, 1.52].forEach((wx) => {
        const sideW = createAnkhijhyaWindow(
          0.66,
          0.88,
          glowWinMat,
          carvedWoodMat,
          brassMat,
          false
        );
        sideW.position.set(wx, f2Y + 1.2, -hd - 0.03);
        sideW.rotation.y = Math.PI;
        shop.add(sideW);
      });
    } else {
      [-1.12, 1.12].forEach((wx) => {
        const win = createAnkhijhyaWindow(
          0.95,
          1.05,
          glowWinMat,
          carvedWoodMat,
          brassMat,
          true
        );
        win.position.set(wx, f2Y + 1.2, -hd - 0.04);
        win.rotation.y = Math.PI;
        shop.add(win);
      });
    }

    // Side & Back glowing windows on 2nd floor
    [-hw - 0.03, hw + 0.03].forEach((sx) => {
      const sw = createAnkhijhyaWindow(0.84, 0.94, glowWinMat, carvedWoodMat, brassMat);
      sw.position.set(sx, f2Y + 1.2, 0);
      sw.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      shop.add(sw);
    });
    const backW = createAnkhijhyaWindow(1.15, 0.98, glowWinMat, carvedWoodMat, brassMat);
    backW.position.set(0, f2Y + 1.2, hd + 0.04);
    shop.add(backW);

    let topFloorY = f2Y + f2H;

    // Optional Third Floor + Balcony on inner flanking 3-story shops
    if (s.stories === 3) {
      const f3H = 1.92;
      const midSkirt = new THREE.Mesh(
        new THREE.BoxGeometry(s.w + 0.48, 0.1, 0.56),
        jhingatiMat
      );
      midSkirt.position.set(0, topFloorY + 0.04, -hd - 0.16);
      midSkirt.rotation.x = 0.34;
      shop.add(midSkirt);

      const f3Body = new THREE.Mesh(
        new THREE.BoxGeometry(s.w - 0.12, f3H, s.d - 0.1),
        bMat
      );
      f3Body.position.set(0, topFloorY + f3H / 2, 0.05);
      shop.add(f3Body);

      // Front Kausi wooden balcony rail
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(s.w - 0.18, 0.08, 0.09),
        carvedWoodMat
      );
      rail.position.set(0, topFloorY + 0.68, -hd - 0.22);
      shop.add(rail);
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(s.w - 0.1, 0.1, 0.54),
        darkWoodMat
      );
      deck.position.set(0, topFloorY + 0.05, -hd - 0.04);
      shop.add(deck);
      for (let bx = -hw + 0.26; bx <= hw - 0.25; bx += 0.32) {
        const bal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.032, 0.58, 7),
          carvedWoodMat
        );
        bal.position.set(bx, topFloorY + 0.38, -hd - 0.22);
        shop.add(bal);
      }

      [-1.08, 1.08].forEach((wx) => {
        const topWin = createAnkhijhyaWindow(0.92, 0.96, glowWinMat, carvedWoodMat, brassMat);
        topWin.position.set(wx, topFloorY + 1.02, -hd - 0.01);
        topWin.rotation.y = Math.PI;
        shop.add(topWin);
      });

      addSwag(
        shop,
        new THREE.Vector3(-hw + 0.08, topFloorY + 0.64, -hd - 0.28),
        new THREE.Vector3(hw - 0.08, topFloorY + 0.64, -hd - 0.28),
        0.18,
        12,
        s.x,
        s.z
      );

      topFloorY += f3H;
    }

    // Grand Double-Sloped Jhingati Roof + Brass Gajur Finial
    const roofRise = s.stories === 3 ? 1.52 : 1.38;
    const roof = createJhingatiGableSlope(
      s.w + 0.95,
      s.d + 1.15,
      roofRise,
      jhingatiMat,
      carvedWoodMat
    );
    roof.position.set(0, topFloorY, -0.05);
    shop.add(roof);

    const gajurBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.14, 12), brassMat);
    gajurBase.position.set(0, topFloorY + roofRise + 0.12, -0.05);
    shop.add(gajurBase);

    const gajurSpire = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 12), brassMat);
    gajurSpire.position.set(0, topFloorY + roofRise + 0.36, -0.05);
    shop.add(gajurSpire);

    // Top Roof Eave Jili Mili Fairy Lights
    addSwag(
      shop,
      new THREE.Vector3(-hw - 0.34, topFloorY - 0.04, -hd - 0.44),
      new THREE.Vector3(0, topFloorY - 0.04, -hd - 0.44),
      0.22,
      10,
      s.x,
      s.z
    );
    addSwag(
      shop,
      new THREE.Vector3(0, topFloorY - 0.04, -hd - 0.44),
      new THREE.Vector3(hw + 0.34, topFloorY - 0.04, -hd - 0.44),
      0.22,
      10,
      s.x,
      s.z
    );

    // Swaying Hanging Sky Lantern on outer Pali corner
    const outerSide = Math.sign(s.x) || 1;
    const lantern = createSkyLantern(
      brassMat,
      wireMat,
      s.lanternTint,
      s.lanternGlow,
      Math.abs(s.x) * 0.35
    );
    lantern.pivot.position.set(outerSide * (hw + 0.04), groundH - 0.02, -hd - 0.56);
    shop.add(lantern.pivot);
    lanterns.push(lantern);
  });

  // Single batched InstancedMesh for all side-shop Jili Mili lights
  const bulbGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sideBulbsMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbEntries.length);
  sideBulbsMesh.frustumCulled = false;

  bulbEntries.forEach((b, i) => {
    _bulbDummy.position.copy(b.basePos);
    _bulbDummy.scale.setScalar(1);
    _bulbDummy.updateMatrix();
    sideBulbsMesh.setMatrixAt(i, _bulbDummy.matrix);
    sideBulbsMesh.setColorAt(i, JILI_MILI_PALETTE[b.baseColorIdx]);
  });
  sideBulbsMesh.instanceMatrix.needsUpdate = true;
  if (sideBulbsMesh.instanceColor) sideBulbsMesh.instanceColor.needsUpdate = true;
  sideBulbsMesh.computeBoundingSphere();
  group.add(sideBulbsMesh);

  if (!isSoftwareGl) {
    group.traverse((ch) => {
      if (ch instanceof THREE.Mesh && !(ch.material instanceof THREE.MeshBasicMaterial)) {
        ch.castShadow = true;
        ch.receiveShadow = true;
      }
    });
  }

  let sideBulbAccum = 0.05;

  const update = (elapsed: number, dt: number, rainIntensity: number) => {
    const weatherGlowBoost = 1.0 + rainIntensity * 0.65;
    glowWinMat.emissiveIntensity =
      (0.95 + Math.sin(elapsed * 2.0 + 0.8) * 0.08) * weatherGlowBoost;
    interiorGlowMat.emissiveIntensity = (0.42 + rainIntensity * 0.25);

    sideBulbAccum += dt;
    if (sideBulbAccum >= 0.042) {
      sideBulbAccum = 0;
      for (let i = 0; i < bulbEntries.length; i++) {
        const b = bulbEntries[i];
        const wave = Math.sin(elapsed * 4.4 - b.phase);
        const fastTwinkle = Math.sin(elapsed * 10.5 + b.phase * 2.3);
        const brightness = 0.55 + 0.45 * (wave * 0.6 + fastTwinkle * 0.4 + 0.5);

        const c1 = JILI_MILI_PALETTE[b.baseColorIdx];
        const c2 = JILI_MILI_PALETTE[(b.baseColorIdx + 1) % JILI_MILI_PALETTE.length];
        const blend = 0.5 + 0.5 * Math.sin(elapsed * 1.4 + b.phase * 0.4);
        _bulbColor.copy(c1).lerp(_altColor.copy(c2), blend).multiplyScalar(brightness);
        sideBulbsMesh.setColorAt(i, _bulbColor);
      }
      if (sideBulbsMesh.instanceColor) {
        sideBulbsMesh.instanceColor.needsUpdate = true;
      }
    }

    const breeze = 1 + rainIntensity * 0.85;
    for (const l of lanterns) {
      l.pivot.rotation.z = Math.sin(elapsed * 1.6 + l.phase) * 0.065 * breeze;
      l.pivot.rotation.x = Math.cos(elapsed * 1.2 + l.phase) * 0.045 * breeze;
      l.coreMat.emissiveIntensity =
        (2.1 + Math.sin(elapsed * 5.2 + l.phase) * 0.35) * weatherGlowBoost;
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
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

