import * as THREE from 'three';
import type { CustomerArchetypeId, DishId, IngredientId } from '../game/data';
import type { RupeeDenomination } from '../components/NepaliNote';
import {
  makeBanknoteTexture,
  makeDhakaTexture,
  makeJarLabelTexture,
  makeQRTexture,
  makeSignTexture,
} from './textures';

export interface CustomerRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  anchor: THREE.Object3D;
}

export interface StoveRig {
  group: THREE.Group;
  flameRing: THREE.Mesh;
  knob: THREE.Mesh;
  panGroup: THREE.Group;
  contentsGroup: THREE.Group;
}

// ============================================================================
// 1. DETAILED KHAJA COOKING EQUIPMENT & INGREDIENTS
// ============================================================================

export function createStoveAndTawa(isSoftwareGl: boolean): StoveRig {
  const group = new THREE.Group();

  // Brushed stainless & matte enamel stove body
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.085, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.45, metalness: 0.65 })
  );
  body.position.y = 0.055;
  body.castShadow = !isSoftwareGl;
  body.receiveShadow = !isSoftwareGl;
  group.add(body);

  // Stainless steel top drip tray
  const dripTray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.145, 0.014, 24),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.28, metalness: 0.88 })
  );
  dripTray.position.set(0, 0.1, 0);
  group.add(dripTray);

  // 4 rubber feet
  const footMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.95 });
  [
    [-0.2, -0.18],
    [0.2, -0.18],
    [-0.2, 0.18],
    [0.2, 0.18],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.02, 10), footMat);
    foot.position.set(fx, 0.01, fz);
    group.add(foot);
  });

  // Brass central burner head
  const burnerHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.075, 0.024, 18),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.8 })
  );
  burnerHead.position.set(0, 0.11, 0);
  group.add(burnerHead);

  // Cast-iron 6-prong trivet grate
  const grateMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.35 });
  const grateRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.011, 8, 24), grateMat);
  grateRing.rotation.x = Math.PI / 2;
  grateRing.position.set(0, 0.115, 0);
  group.add(grateRing);

  for (let i = 0; i < 6; i++) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.095), grateMat);
    const angle = (i * Math.PI) / 3;
    prong.position.set(Math.sin(angle) * 0.1, 0.118, Math.cos(angle) * 0.1);
    prong.rotation.y = angle;
    group.add(prong);
  }

  // Glowing blue gas flame ring
  const flameRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.017, 10, 24),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    })
  );
  flameRing.rotation.x = Math.PI / 2;
  flameRing.position.set(0, 0.116, 0);
  flameRing.visible = false;
  group.add(flameRing);

  // Braided orange LPG gas hose + brass clamp
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, 0.05, -0.08),
    new THREE.Vector3(-0.36, 0.04, -0.14),
    new THREE.Vector3(-0.46, 0.02, -0.25),
  ]);
  const hose = new THREE.Mesh(
    new THREE.TubeGeometry(hoseCurve, 12, 0.013, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 })
  );
  group.add(hose);

  // Front control bezel & clickable rotary knob
  const bezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.038, 0.012, 16),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.3, metalness: 0.85 })
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0.14, 0.055, 0.222);
  group.add(bezel);

  const knob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.03, 0.03, 14),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4, metalness: 0.25 })
  );
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.14, 0.055, 0.235);
  const pointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.028, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
  );
  pointer.position.set(0, 0.015, 0.012);
  knob.add(pointer);
  group.add(knob);

  // Lathed heavy cast-iron Tawa / Karahi pan with riveted wooden handle
  const panGroup = new THREE.Group();
  panGroup.position.set(0, 0.128, 0);

  const panProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.135, 0.002),
    new THREE.Vector2(0.175, 0.028),
    new THREE.Vector2(0.185, 0.056),
    new THREE.Vector2(0.178, 0.058),
    new THREE.Vector2(0.13, 0.012),
    new THREE.Vector2(0.0, 0.012),
  ];
  const panGeo = new THREE.LatheGeometry(panProfile, 26);
  const panMesh = new THREE.Mesh(
    panGeo,
    new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.42,
      metalness: 0.8,
      side: THREE.DoubleSide,
    })
  );
  panGroup.add(panMesh);

  // Metal tang + wooden grip handle
  const tang = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.01, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.35, metalness: 0.85 })
  );
  tang.position.set(0, 0.045, 0.2);
  tang.rotation.x = -0.18;
  panGroup.add(tang);

  const woodGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.015, 0.13, 12),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 })
  );
  woodGrip.rotation.x = Math.PI / 2 - 0.18;
  woodGrip.position.set(0, 0.062, 0.28);
  panGroup.add(woodGrip);

  // Brass spatula (Puniu) resting in pan edge
  const spatulaShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.3, metalness: 0.88 })
  );
  spatulaShaft.position.set(0.09, 0.075, 0.06);
  spatulaShaft.rotation.z = -0.55;
  spatulaShaft.rotation.x = 0.2;
  panGroup.add(spatulaShaft);

  const contentsGroup = new THREE.Group();
  contentsGroup.position.y = 0.018;
  panGroup.add(contentsGroup);

  group.add(panGroup);
  return { group, flameRing, knob, panGroup, contentsGroup };
}

export function createIngredientProp(
  id: IngredientId,
  nepaliLabel: string,
  colorHex: string,
  bowlHex: string,
  maxAniso: number
): THREE.Group {
  const group = new THREE.Group();

  if (id === 'mustard_achar') {
    // Clear lathed glass Mustard Oil bottle + wooden cork + side pickle bowl
    const bottleProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.052, 0),
      new THREE.Vector2(0.055, 0.11),
      new THREE.Vector2(0.022, 0.16),
      new THREE.Vector2(0.022, 0.21),
      new THREE.Vector2(0.027, 0.215),
      new THREE.Vector2(0.02, 0.215),
    ];
    const bottle = new THREE.Mesh(
      new THREE.LatheGeometry(bottleProfile, 18),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.18,
        metalness: 0.05,
        transparent: true,
        opacity: 0.85,
      })
    );
    group.add(bottle);

    const cork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.017, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
    );
    cork.position.y = 0.22;
    group.add(cork);

    const labelTex = makeJarLabelTexture(nepaliLabel, '#fef3c7', '#991b1b', maxAniso);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.085, 0.048),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    label.position.set(0, 0.065, 0.056);
    group.add(label);
    return group;
  }

  if (id === 'aila_pour') {
    // Traditional Lathed Newari Brass Anti (tall spouted liquor pitcher)
    const antiProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.045, 0),
      new THREE.Vector2(0.032, 0.025),
      new THREE.Vector2(0.065, 0.095),
      new THREE.Vector2(0.022, 0.165),
      new THREE.Vector2(0.024, 0.225),
      new THREE.Vector2(0.042, 0.245),
    ];
    const anti = new THREE.Mesh(
      new THREE.LatheGeometry(antiProfile, 20),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.88 })
    );
    group.add(anti);

    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.014, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.22, metalness: 0.88 })
    );
    spout.position.set(0.055, 0.145, 0);
    spout.rotation.z = -0.85;
    group.add(spout);

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.04, 0.007, 8, 14, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.22, metalness: 0.88 })
    );
    handle.position.set(-0.045, 0.13, 0);
    handle.rotation.z = Math.PI / 2;
    group.add(handle);
    return group;
  }

  if (id === 'egg') {
    // Molded pulp egg carton with 6 realistic eggs
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.185, 0.032, 0.135),
      new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.9 })
    );
    tray.position.y = 0.016;
    group.add(tray);

    const eggMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.42 });
    [-0.055, 0, 0.055].forEach((ex) => {
      [-0.032, 0.032].forEach((ez) => {
        const egg = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), eggMat);
        egg.scale.set(1, 1.32, 1);
        egg.position.set(ex, 0.044, ez);
        group.add(egg);
      });
    });

    const labelTex = makeJarLabelTexture(nepaliLabel, '#faf5ed', '#1c1512', maxAniso);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.032),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    label.position.set(0, 0.018, 0.069);
    group.add(label);
    return group;
  }

  if (id === 'lentil_batter' || id === 'rice_batter') {
    // Stainless steel batter pitcher with handle, ladle & label
    const jug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.056, 0.165, 18),
      new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.25, metalness: 0.85 })
    );
    jug.position.y = 0.0825;
    group.add(jug);

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.007, 8, 14, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 })
    );
    handle.position.set(0.062, 0.09, 0);
    handle.rotation.z = -Math.PI / 2;
    group.add(handle);

    const batter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.059, 0.059, 0.012, 16),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45 })
    );
    batter.position.y = 0.16;
    group.add(batter);

    // Ladle sticking out
    const ladle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 })
    );
    ladle.position.set(-0.02, 0.19, 0);
    ladle.rotation.z = 0.35;
    group.add(ladle);

    const labelTex = makeJarLabelTexture(nepaliLabel, '#fef3c7', '#1c1512', maxAniso);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.105, 0.058),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    label.position.set(0, 0.085, 0.063);
    group.add(label);
    return group;
  }

  // Hand-crafted wide earthen/brass/bamboo bowl with textured food mound & spoon
  const bowlProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.056, 0),
    new THREE.Vector2(0.078, 0.065),
    new THREE.Vector2(0.082, 0.125),
    new THREE.Vector2(0.074, 0.125),
    new THREE.Vector2(0.052, 0.012),
    new THREE.Vector2(0, 0.012),
  ];
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry(bowlProfile, 20),
    new THREE.MeshStandardMaterial({
      color: bowlHex,
      roughness: id === 'choila_meat' ? 0.35 : 0.72,
      metalness: id === 'choila_meat' ? 0.65 : 0.08,
    })
  );
  group.add(bowl);

  // Mound of food inside
  const mound = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.8 })
  );
  mound.position.y = 0.11;
  group.add(mound);

  // Garnish / chunky food pieces on top
  if (id === 'choila_meat' || id === 'aalu_tama_mix') {
    for (let i = 0; i < 6; i++) {
      const chunk = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.017),
        new THREE.MeshStandardMaterial({
          color: id === 'choila_meat' ? (i % 2 === 0 ? 0x7f1d1d : 0x16a34a) : 0xfacc15,
          roughness: 0.7,
        })
      );
      const a = (i * Math.PI) / 3;
      chunk.position.set(Math.cos(a) * 0.032, 0.145, Math.sin(a) * 0.032);
      group.add(chunk);
    }
  }

  // Brass serving spoon sticking out
  const spoon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.004, 0.12, 8),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 })
  );
  spoon.position.set(0.04, 0.16, -0.02);
  spoon.rotation.z = -0.45;
  group.add(spoon);

  const labelTex = makeJarLabelTexture(nepaliLabel, '#faf5ed', '#1c1512', maxAniso);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.052),
    new THREE.MeshBasicMaterial({ map: labelTex })
  );
  label.position.set(0, 0.066, 0.075);
  group.add(label);

  return group;
}

export function createDishMesh(dishId: DishId): THREE.Group {
  const g = new THREE.Group();

  if (dishId === 'aalu_tama' || dishId === 'juju_dhau') {
    const bowlProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.052, 0),
      new THREE.Vector2(0.088, 0.062),
      new THREE.Vector2(0.08, 0.064),
      new THREE.Vector2(0.048, 0.01),
      new THREE.Vector2(0, 0.01),
    ];
    const bowl = new THREE.Mesh(
      new THREE.LatheGeometry(bowlProfile, 20),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.72 })
    );
    g.add(bowl);

    const contents = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.078, 0.012, 18),
      new THREE.MeshStandardMaterial({
        color: dishId === 'aalu_tama' ? 0xea580c : 0xfffbeb,
        roughness: dishId === 'aalu_tama' ? 0.3 : 0.65,
      })
    );
    contents.position.y = 0.055;
    g.add(contents);

    if (dishId === 'aalu_tama') {
      [
        [-0.025, 0.015],
        [0.025, -0.018],
        [0.0, 0.03],
      ].forEach(([px, pz]) => {
        const potato = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.017),
          new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.7 })
        );
        potato.position.set(px, 0.066, pz);
        g.add(potato);
      });
    } else {
      const garnish = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.008, 8),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 })
      );
      garnish.position.y = 0.066;
      g.add(garnish);
    }
    return g;
  }

  if (dishId === 'thwon_aila') {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.032, 0.055, 16),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.75 })
    );
    cup.position.set(-0.03, 0.028, 0);
    g.add(cup);

    const drink = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.01, 14),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.15 })
    );
    drink.position.set(-0.03, 0.052, 0);
    g.add(drink);

    const anti = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.04, 0.115, 14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.88 })
    );
    anti.position.set(0.055, 0.058, -0.01);
    g.add(anti);
    return g;
  }

  // Flat Tapari / Brass Thali
  const isBrass = dishId === 'samay_baji' || dishId === 'bara';
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.092, 0.022, 20),
    new THREE.MeshStandardMaterial({
      color: isBrass ? 0xd97706 : 0x4d7c0f,
      roughness: isBrass ? 0.26 : 0.78,
      metalness: isBrass ? 0.8 : 0.05,
    })
  );
  plate.position.y = 0.011;
  g.add(plate);

  if (dishId === 'chiura_choila' || dishId === 'samay_baji') {
    const chiura = new THREE.Mesh(
      new THREE.SphereGeometry(0.054, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0xf5e6c8, roughness: 0.85 })
    );
    chiura.position.set(-0.03, 0.02, 0.01);
    g.add(chiura);

    [
      [0.038, -0.018],
      [0.052, 0.012],
      [0.025, 0.02],
    ].forEach(([cx, cz]) => {
      const choila = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.022),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 })
      );
      choila.position.set(cx, 0.032, cz);
      g.add(choila);
    });

    if (dishId === 'samay_baji') {
      const egg = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      egg.scale.set(1.2, 0.7, 1);
      egg.position.set(0.025, 0.03, 0.052);
      g.add(egg);

      const bara = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.014, 12),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 })
      );
      bara.position.set(-0.04, 0.028, -0.045);
      g.add(bara);
    }
  } else if (dishId === 'bara' || dishId === 'chatamari') {
    const pancake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.014, 18),
      new THREE.MeshStandardMaterial({
        color: dishId === 'bara' ? 0xb45309 : 0xfef9c3,
        roughness: 0.65,
      })
    );
    pancake.position.y = 0.026;
    g.add(pancake);

    const eggWhite = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.008, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    eggWhite.position.y = 0.036;
    g.add(eggWhite);

    const yolk = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25 })
    );
    yolk.scale.set(1, 0.65, 1);
    yolk.position.y = 0.042;
    g.add(yolk);
  } else if (dishId === 'yomari') {
    [-0.038, 0.038].forEach((ox) => {
      const yomari = new THREE.Mesh(
        new THREE.ConeGeometry(0.032, 0.068, 14),
        new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.55 })
      );
      yomari.position.set(ox, 0.052, 0);
      g.add(yomari);
    });
  }

  return g;
}

// ============================================================================
// 2. WORKBENCH PROPS (GALLA, KHATA, RADIO, QR, DUSTBIN, BUCKET, TRAY, CASH)
// ============================================================================

export function createGallaBox(): { group: THREE.Group; drawer: THREE.Mesh } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.62 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.17, 0.27), woodMat);
  box.position.y = 0.085;
  group.add(box);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.018, 0.29),
    new THREE.MeshStandardMaterial({ color: 0x3b1f10, roughness: 0.7 })
  );
  trim.position.y = 0.17;
  group.add(trim);

  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.012, 0.018),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 })
  );
  slot.position.y = 0.18;
  group.add(slot);

  const drawer = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.035),
    new THREE.MeshStandardMaterial({ color: 0x7c4627, roughness: 0.52 })
  );
  drawer.position.set(0, 0.065, 0.135);
  group.add(drawer);

  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.017, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.88 })
  );
  knob.position.set(0, 0, 0.022);
  drawer.add(knob);

  return { group, drawer };
}

export function createKhataBook(maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.038, 0.31),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.68 })
  );
  cover.position.y = 0.019;
  g.add(cover);

  const spine = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.042, 0.312),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.75 })
  );
  spine.position.set(-0.11, 0.021, 0);
  g.add(spine);

  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.026, 0.29),
    new THREE.MeshStandardMaterial({ color: 0xfaf5ed, roughness: 0.9 })
  );
  pages.position.set(0.008, 0.019, 0);
  g.add(pages);

  const labelTex = makeJarLabelTexture('खाता', '#b91c1c', '#fef08a', maxAniso);
  const topLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.1),
    new THREE.MeshBasicMaterial({ map: labelTex })
  );
  topLabel.rotation.x = -Math.PI / 2;
  topLabel.position.y = 0.039;
  g.add(topLabel);

  return g;
}

export function createVintageRadio(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.17, 0.13),
    new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.58 })
  );
  body.position.y = 0.085;
  g.add(body);

  const speaker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.01, 18),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.92 })
  );
  speaker.rotation.x = Math.PI / 2;
  speaker.position.set(-0.08, 0.085, 0.065);
  g.add(speaker);

  const grilleRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.054, 0.005, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 })
  );
  grilleRing.position.set(-0.08, 0.085, 0.068);
  g.add(grilleRing);

  const dialPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.052, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 })
  );
  dialPanel.position.set(0.07, 0.11, 0.065);
  g.add(dialPanel);

  [-0.028, 0.028].forEach((dx) => {
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.8 })
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.07 + dx, 0.048, 0.068);
    g.add(knob);
  });

  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.4, 8),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.2, metalness: 0.92 })
  );
  antenna.position.set(-0.06, 0.31, -0.02);
  antenna.rotation.z = -0.35;
  g.add(antenna);

  return g;
}

export function createQRStandee(maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.02, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 })
  );
  base.position.y = 0.01;
  g.add(base);

  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.17, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
  );
  card.position.set(0, 0.095, -0.005);
  card.rotation.x = -0.18;
  g.add(card);

  const qrTex = makeQRTexture(maxAniso);
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 0.155),
    new THREE.MeshBasicMaterial({ map: qrTex })
  );
  front.position.set(0, 0.095, 0.002);
  front.rotation.x = -0.18;
  g.add(front);

  return g;
}

export function createDustbin(): THREE.Group {
  const g = new THREE.Group();
  const bin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.098, 0.24, 18),
    new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.72 })
  );
  bin.position.y = 0.12;
  g.add(bin);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.01, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.24;
  g.add(rim);

  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.115, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.95 })
  );
  inner.position.y = 0.232;
  g.add(inner);

  return g;
}

export function createWashingBucket(): THREE.Group {
  const g = new THREE.Group();
  const bucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.125, 0.24, 20),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 })
  );
  bucket.position.y = 0.12;
  g.add(bucket);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.165, 0.011, 8, 22),
    new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.4 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.24;
  g.add(rim);

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.148, 0.02, 18),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.12, metalness: 0.15 })
  );
  water.position.y = 0.21;
  g.add(water);

  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.036, 0.095, 14),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.3, metalness: 0.75 })
  );
  mug.position.set(0.05, 0.22, 0.02);
  mug.rotation.z = -0.35;
  g.add(mug);

  return g;
}

export function createServingTray(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.022, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.28, metalness: 0.82 })
  );
  base.position.y = 0.011;
  g.add(base);

  const rimFront = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.028, 0.016),
    new THREE.MeshStandardMaterial({ color: 0xa1a1aa, roughness: 0.3, metalness: 0.82 })
  );
  rimFront.position.set(0, 0.022, 0.142);
  g.add(rimFront);

  // Subtle brass plate mat center pad
  const mat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.004, 24),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.4 })
  );
  mat.position.y = 0.024;
  g.add(mat);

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
// 3. DETAILED NEPALI CUSTOMERS (12+ PART COMPOSITE ARTICULATED CHARACTERS)
// ============================================================================

export function createCustomerMesh(
  archetypeId: CustomerArchetypeId,
  maxAniso = 4
): CustomerRig {
  const group = new THREE.Group();

  const skinColors: Record<CustomerArchetypeId, number> = {
    pasal_dai: 0xd99b72,
    college_didi: 0xe8b694,
    bhaktapur_baje: 0xcfa07e,
    office_kanchha: 0xd89e79,
    mountain_trekker: 0xf0c2a4,
    local_sahuji: 0xd4946b,
  };
  const shirtColors: Record<CustomerArchetypeId, number> = {
    pasal_dai: 0xf5f5f4,
    college_didi: 0xbe185d,
    bhaktapur_baje: 0xe7e5e4,
    office_kanchha: 0x1d4ed8,
    mountain_trekker: 0x0f766e,
    local_sahuji: 0x7c2d12,
  };
  const pantsColors: Record<CustomerArchetypeId, number> = {
    pasal_dai: 0x1e293b,
    college_didi: 0x1e3a8a,
    bhaktapur_baje: 0x44403c,
    office_kanchha: 0x0f172a,
    mountain_trekker: 0x3f3f46,
    local_sahuji: 0x27272a,
  };

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColors[archetypeId], roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColors[archetypeId], roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColors[archetypeId], roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });

  // Articulated Left & Right Legs with shoes
  const makeLeg = (xPos: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xPos, 0.66, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.062, 0.62, 10),
      pantsMat
    );
    thigh.position.y = -0.31;
    legPivot.add(thigh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.2), shoeMat);
    shoe.position.set(0, -0.625, 0.035);
    legPivot.add(shoe);
    return legPivot;
  };

  const leftLeg = makeLeg(-0.105);
  const rightLeg = makeLeg(0.105);
  group.add(leftLeg, rightLeg);

  // Sculpted Torso + Waist Belt / Askot Vest / Shawl / Backpack
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.175, 0.54, 12),
    shirtMat
  );
  torso.scale.set(1.05, 1, 0.68);
  torso.position.y = 0.94;
  group.add(torso);

  // Collar V-neck detail
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.018, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.2, 0.01);
  group.add(collar);

  if (archetypeId === 'pasal_dai' || archetypeId === 'bhaktapur_baje' || archetypeId === 'local_sahuji') {
    // Traditional Askot waistcoat
    const vestColor =
      archetypeId === 'pasal_dai'
        ? 0x334155
        : archetypeId === 'bhaktapur_baje'
        ? 0x44403c
        : 0x991b1b;
    const vest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.185, 0.48, 12, 1, false, 0.4, Math.PI * 1.78),
      new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.78 })
    );
    vest.scale.set(1.05, 1, 0.7);
    vest.position.y = 0.94;
    vest.rotation.y = Math.PI * 0.62;
    group.add(vest);

    // Gold buttons on vest
    [0.86, 0.96, 1.06].forEach((by) => {
      const btn = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 })
      );
      btn.position.set(0.03, by, 0.145);
      group.add(btn);
    });
  }

  if (archetypeId === 'college_didi') {
    // Bright mustard Dupatta / Scarf draped across shoulder
    const scarf = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.46, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.82 })
    );
    scarf.position.set(-0.14, 0.98, 0.02);
    scarf.rotation.z = -0.15;
    group.add(scarf);
  }

  if (archetypeId === 'mountain_trekker') {
    // Trekking backpack on back
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.4, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.85 })
    );
    pack.position.set(0, 0.96, -0.18);
    group.add(pack);
  }

  // Articulated Arms with Sleeves & Hands
  const makeArm = (xPos: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xPos, 1.15, 0);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.052, 0.28, 10),
      shirtMat
    );
    sleeve.position.y = -0.14;
    armPivot.add(sleeve);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.038, 0.22, 10),
      skinMat
    );
    forearm.position.y = -0.36;
    armPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), skinMat);
    hand.position.y = -0.48;
    armPivot.add(hand);

    return armPivot;
  };

  const leftArm = makeArm(-0.26);
  const rightArm = makeArm(0.26);
  group.add(leftArm, rightArm);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.1, 10), skinMat);
  neck.position.y = 1.24;
  group.add(neck);

  // Detailed Sculpted Head
  const head = new THREE.Group();
  head.position.y = 1.39;

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  skull.scale.set(0.95, 1.08, 0.98);
  head.add(skull);

  // Ears
  [-0.135, 0.135].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), skinMat);
    ear.scale.set(0.55, 1, 0.7);
    ear.position.set(ex, 0, 0);
    head.add(ear);
  });

  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 8), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.145);
  head.add(nose);

  // Eyes (white sclera + dark pupils + brows)
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
  const browMat = new THREE.MeshStandardMaterial({
    color: archetypeId === 'bhaktapur_baje' ? 0xd6d3d1 : 0x18181b,
    roughness: 0.85,
  });

  [-0.052, 0.052].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), scleraMat);
    sclera.scale.set(1.1, 0.85, 0.45);
    sclera.position.set(ex, 0.028, 0.132);
    head.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), pupilMat);
    pupil.position.set(ex, 0.028, 0.139);
    head.add(pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.014), browMat);
    brow.position.set(ex, 0.058, 0.134);
    head.add(brow);
  });

  // Smile mouth
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.006, 6, 12, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x7f1d1d })
  );
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.058, 0.132);
  head.add(mouth);

  // Spectacles for Bikram
  if (archetypeId === 'office_kanchha') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.7, roughness: 0.3 });
    [-0.052, 0.052].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.005, 8, 14), frameMat);
      rim.position.set(gx, 0.028, 0.145);
      head.add(rim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.005, 0.005), frameMat);
    bridge.position.set(0, 0.03, 0.146);
    head.add(bridge);
  }

  // Mustache for Baje & Sahuji
  if (archetypeId === 'bhaktapur_baje' || archetypeId === 'local_sahuji') {
    const stache = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.018, 0.022),
      browMat
    );
    stache.position.set(0, -0.038, 0.14);
    head.add(stache);
  }

  // Hair + Traditional Nepali Headwear
  if (archetypeId === 'college_didi' || archetypeId === 'mountain_trekker') {
    const hairColor = archetypeId === 'mountain_trekker' ? 0x78350f : 0x18181b;
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 });
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairTop.position.y = 0.02;
    head.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 12), hairMat);
    hairBack.position.set(0, -0.06, -0.055);
    head.add(hairBack);

    if (archetypeId === 'college_didi') {
      const tika = new THREE.Mesh(
        new THREE.SphereGeometry(0.01, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xdc2626 })
      );
      tika.position.set(0, 0.065, 0.142);
      head.add(tika);
    }
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      browMat
    );
    hair.position.y = 0.015;
    head.add(hair);

    if (archetypeId === 'pasal_dai') {
      // Patterned Dhaka Topi
      const dhakaTex = makeDhakaTexture(maxAniso);
      const topi = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.14, 0.125, 14),
        new THREE.MeshStandardMaterial({ map: dhakaTex, roughness: 0.78 })
      );
      topi.position.set(0, 0.15, -0.01);
      topi.rotation.x = -0.1;
      head.add(topi);
    } else if (archetypeId === 'bhaktapur_baje') {
      // Black Bhadgaunle Topi
      const topi = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.142, 0.125, 14),
        new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.75 })
      );
      topi.position.set(0, 0.15, -0.01);
      topi.rotation.x = -0.08;
      head.add(topi);
    }
  }

  group.add(head);

  const anchor = new THREE.Object3D();
  anchor.position.set(0, 1.8, 0);
  group.add(anchor);

  return { group, leftLeg, rightLeg, leftArm, rightArm, head, anchor };
}

// ============================================================================
// 4. DETAILED BACKGROUND VEHICLES & STREET DOG (10–14 PART MODELS)
// ============================================================================

export function createVehicleMesh(
  kind: 'scooter' | 'sajha_bus' | 'safa_tempo' | 'motorbike',
  maxAniso = 4
): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.15,
    metalness: 0.35,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 1.8,
  });

  const makeWheel = (wx: number, wy: number, wz: number, radius: number, width: number) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 16),
      tireMat
    );
    tire.rotation.x = Math.PI / 2;
    wheelGroup.add(tire);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.01, 12),
      rimMat
    );
    rim.rotation.x = Math.PI / 2;
    wheelGroup.add(rim);
    return wheelGroup;
  };

  if (kind === 'scooter') {
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.28, metalness: 0.45 });
    // Rear body fairing
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.4), pinkMat);
    rearBody.position.set(-0.22, 0.38, 0);
    g.add(rearBody);

    // Floorboard
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.36), tireMat);
    floor.position.set(0.12, 0.22, 0);
    g.add(floor);

    // Front apron & mudguard
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.34), pinkMat);
    apron.position.set(0.42, 0.54, 0);
    apron.rotation.z = -0.18;
    g.add(apron);

    // Handlebar & mirrors
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 10), rimMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0.38, 0.86, 0);
    g.add(handle);

    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), headlightMat);
    headlight.position.set(0.51, 0.72, 0);
    g.add(headlight);

    // Leather seat
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.1, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.75 })
    );
    seat.position.set(-0.14, 0.58, 0);
    g.add(seat);

    // Exhaust muffler
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 10), rimMat);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.set(-0.34, 0.24, 0.22);
    g.add(exhaust);

    g.add(makeWheel(-0.36, 0.17, 0, 0.17, 0.11));
    g.add(makeWheel(0.44, 0.17, 0, 0.17, 0.11));

    // Detailed Rider with Helmet & Vest
    const riderLegs = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.42, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85 })
    );
    riderLegs.position.set(-0.02, 0.54, 0);
    g.add(riderLegs);

    const riderTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.14, 0.46, 10),
      new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.72 })
    );
    riderTorso.position.set(-0.08, 0.94, 0);
    riderTorso.rotation.z = -0.12;
    g.add(riderTorso);

    const riderArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.036, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
    );
    riderArm.position.set(0.16, 0.92, 0.16);
    riderArm.rotation.z = 1.15;
    g.add(riderArm);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2 })
    );
    helmet.position.set(-0.04, 1.32, 0);
    g.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.15, metalness: 0.7 })
    );
    visor.position.set(0.06, 1.32, 0);
    g.add(visor);

    return g;
  }

  if (kind === 'motorbike') {
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.28, metalness: 0.5 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.6, metalness: 0.5 });

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.24), rimMat);
    engine.position.set(0, 0.34, 0);
    g.add(engine);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.26), tankMat);
    tank.position.set(0.14, 0.62, 0);
    g.add(tank);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.22), frameMat);
    seat.position.set(-0.26, 0.58, 0);
    g.add(seat);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8), rimMat);
    fork.position.set(0.46, 0.48, 0);
    fork.rotation.z = 0.32;
    g.add(fork);

    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), headlightMat);
    headlight.position.set(0.54, 0.68, 0);
    g.add(headlight);

    g.add(makeWheel(-0.46, 0.22, 0, 0.22, 0.1));
    g.add(makeWheel(0.52, 0.22, 0, 0.22, 0.1));

    const riderTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.14, 0.48, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
    );
    riderTorso.position.set(-0.14, 0.92, 0);
    riderTorso.rotation.z = -0.3;
    g.add(riderTorso);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 })
    );
    helmet.position.set(-0.02, 1.28, 0);
    g.add(helmet);

    return g;
  }

  if (kind === 'safa_tempo') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });

    // Lower body + rear cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, 0.98), whiteMat);
    cabin.position.set(-0.18, 0.78, 0);
    g.add(cabin);

    // Sloped front nose
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.94), whiteMat);
    nose.position.set(0.65, 0.62, 0);
    g.add(nose);

    // Front angled windshield
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.86), glassMat);
    windshield.position.set(0.62, 1.08, 0);
    windshield.rotation.z = 0.45;
    g.add(windshield);

    // Blue iconic Safa Tempo stripe + Nepali signboard
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 1.0), blueMat);
    stripe.position.set(0.04, 0.54, 0);
    g.add(stripe);

    const signTex = makeSignTexture('सफा टेम्पो', '#0284c7', '#ffffff', maxAniso);
    const sideSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.22),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sideSign.position.set(-0.15, 0.54, 0.505);
    g.add(sideSign);

    // Rooftop rack
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.84), rimMat);
    rack.position.set(-0.18, 1.35, 0);
    g.add(rack);

    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), headlightMat);
    headlight.position.set(0.93, 0.55, 0);
    g.add(headlight);

    // Authentic 3 wheels (1 front + 2 rear)
    g.add(makeWheel(0.74, 0.21, 0, 0.21, 0.14));
    g.add(makeWheel(-0.56, 0.21, 0.44, 0.21, 0.14));
    g.add(makeWheel(-0.56, 0.21, -0.44, 0.21, 0.14));

    return g;
  }

  // Detailed Green Sajha Yatayat Bus
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.85, 1.56, 1.24), greenMat);
  hull.position.y = 1.04;
  g.add(hull);

  // Rounded roof pod & AC units
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.14, 1.16), greenMat);
  roof.position.y = 1.88;
  g.add(roof);

  [-0.85, 0.75].forEach((ax) => {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.75), rimMat);
    ac.position.set(ax, 1.98, 0);
    g.add(ac);
  });

  // Passenger windows + pillars
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.54, 1.26), glassMat);
  winBand.position.y = 1.32;
  g.add(winBand);

  [-1.2, -0.4, 0.4, 1.2].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 1.28), greenMat);
    pillar.position.set(px, 1.32, 0);
    g.add(pillar);
  });

  // Yellow stripe + Sajha Bus Nepali signboard
  const yStripe = new THREE.Mesh(new THREE.BoxGeometry(3.87, 0.14, 1.26), yellowMat);
  yStripe.position.y = 0.84;
  g.add(yStripe);

  const busSignTex = makeSignTexture('साझा यातायात', '#15803d', '#fef08a', maxAniso);
  const busSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.85, 0.34),
    new THREE.MeshBasicMaterial({ map: busSignTex })
  );
  busSign.position.set(0, 0.62, 0.625);
  g.add(busSign);

  // Front bumpers & twin headlights
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 1.28), tireMat);
  bumper.position.set(1.94, 0.42, 0);
  g.add(bumper);

  [-0.4, 0.4].forEach((hz) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), headlightMat);
    lamp.rotation.z = Math.PI / 2;
    lamp.position.set(1.93, 0.62, hz);
    g.add(lamp);
  });

  // 4 detailed wheels
  g.add(makeWheel(-1.18, 0.3, 0.56, 0.3, 0.18));
  g.add(makeWheel(1.18, 0.3, 0.56, 0.3, 0.18));
  g.add(makeWheel(-1.18, 0.3, -0.56, 0.3, 0.18));
  g.add(makeWheel(1.18, 0.3, -0.56, 0.3, 0.18));

  return g;
}

export function createStreetDog(): { group: THREE.Group; tail: THREE.Mesh } {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
  const belly = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.46, 12), fur);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.26;
  g.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), belly);
  chest.position.set(0.18, 0.27, 0);
  g.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), fur);
  head.position.set(0.27, 0.41, 0);
  g.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.08), belly);
  snout.position.set(0.36, 0.38, 0);
  g.add(snout);

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x18181b })
  );
  nose.position.set(0.415, 0.4, 0);
  g.add(nose);

  [-0.06, 0.06].forEach((ez) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), fur);
    ear.position.set(0.24, 0.52, ez);
    g.add(ear);
  });

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.014, 6, 14),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  );
  collar.rotation.y = Math.PI / 2;
  collar.position.set(0.22, 0.34, 0);
  g.add(collar);

  [
    [-0.15, -0.065],
    [-0.15, 0.065],
    [0.15, -0.065],
    [0.15, 0.065],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.2, 8), fur);
    leg.position.set(lx, 0.1, lz);
    g.add(leg);
  });

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.2, 8), fur);
  tail.position.set(-0.27, 0.35, 0);
  tail.rotation.z = 0.65;
  g.add(tail);

  return { group: g, tail };
}

export function createSukundaLampMesh(): THREE.Group {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.88,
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
  const lamp = new THREE.Mesh(new THREE.LatheGeometry(profile, 18), brass);
  g.add(lamp);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.022, 0.055, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 2.5,
    })
  );
  flame.position.y = 0.25;
  g.add(flame);

  return g;
}

export function createMarigoldGarlandMesh(): THREE.Group {
  const g = new THREE.Group();
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 });

  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = -2.2 + t * 4.4;
    const sag = Math.sin(t * 3 * Math.PI);
    const y = 2.48 - Math.abs(sag) * 0.24;
    const flower = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.062),
      i % 2 === 0 ? orangeMat : yellowMat
    );
    flower.position.set(x, y, 0.45);
    g.add(flower);
  }

  return g;
}
