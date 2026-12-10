import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createCustomerMesh,
  createDishMesh,
  createGallaBox,
  createKhataBook,
  createMarigoldGarlandMesh,
  createStoveAndTawa,
  createStrayCat,
  createStreetDog,
  createSukundaLampMesh,
  createVehicleMesh,
  createVintageRadio,
  type CatRig,
  type CustomerRig,
  type DogRig,
  type StoveRig,
} from './models';
import {
  makeBrickWallTexture,
  makeMenuBoardTexture,
  makeNewariWindowTexture,
  makeRoadTexture,
  makeSignTexture,
  makeSkyDomeTexture,
  makeStonePavementTexture,
  makeWoodBumpTexture,
  makeWoodTexture,
} from './textures';
import {
  buildDistantNepalLandscape,
  type DistantLandscapeHandle,
} from './distantLandscape';
import {
  createKhajaGharHouse,
  createSideHeritageShops,
  type KhajaGharHouseHandle,
  type SideHeritageShopsHandle,
} from './khajaGharHouse';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  resolveEffectiveGraphics,
  type FpsLimit,
  type GraphicsSettings,
} from '../game/settings';

const _emberDummy = new THREE.Object3D();
const EMBER_COUNT = 42;

export class TitleDiorama3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;

  private baseCamY = 1.78;
  private baseCamZ = 2.42;
  private pointerX = 0;
  private pointerY = 0;

  // Animated hero & ambient props
  private heroPlatterPivot!: THREE.Group;
  private stoveRig!: StoveRig;
  private steamPuffs: THREE.Mesh[] = [];
  private lampLights: THREE.PointLight[] = [];
  private garlandsGroup!: THREE.Group;
  private customerGuests: { rig: CustomerRig; baseY: number; phase: number }[] = [];
  private dogRig!: DogRig;
  private catRig!: CatRig;
  private vehicles: { group: THREE.Group; x: number; speed: number }[] = [];
  private emberMesh!: THREE.InstancedMesh;
  private emberData = new Float32Array(EMBER_COUNT * 4); // x, y, z, phase
  private disposableTextures: THREE.Texture[] = [];
  private distantLandscape: DistantLandscapeHandle | null = null;
  private khajaHouse: KhajaGharHouseHandle | null = null;
  private sideShops: SideHeritageShopsHandle | null = null;

  private cleanupListeners = () => {};
  private sunLight: THREE.DirectionalLight | null = null;
  private targetFps: FpsLimit = 60;
  private resolutionScale = 1.0;
  private lastLoopRenderAt = 0;

  constructor(container: HTMLElement, initialGraphics?: GraphicsSettings) {
    this.container = container;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight)
    );
    this.maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a1b16);
    this.scene.fog = new THREE.Fog(0x2a1b16, 32, 185);

    // Golden-hour / dusk tinted Kathmandu skyline dome
    const skyTex = makeSkyDomeTexture();
    this.disposableTextures.push(skyTex);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(220, 32, 18),
      new THREE.MeshBasicMaterial({
        map: skyTex,
        color: 0xd9a074,
        side: THREE.BackSide,
        fog: false,
      })
    );
    skyDome.rotation.y = Math.PI / 2;
    this.scene.add(skyDome);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      45,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      320
    );
    this.applyResponsiveCamera(container.clientWidth, container.clientHeight);

    this.setupLighting();
    this.buildStage();
    this.distantLandscape = buildDistantNepalLandscape(this.maxAniso, this.isSoftwareGl);
    this.scene.add(this.distantLandscape.group);
    this.buildStreetLife();
    this.buildEmbers();

    if (!this.isSoftwareGl) {
      const asyncCompiler = (
        this.renderer as unknown as {
          compileAsync?: (scene: THREE.Scene, camera: THREE.Camera) => Promise<unknown>;
        }
      ).compileAsync;
      if (typeof asyncCompiler === 'function') {
        void asyncCompiler.call(this.renderer, this.scene, this.camera).catch(() => {});
      }
    }

    this.bindEvents();
    this.applyGraphics(initialGraphics ?? DEFAULT_GRAPHICS_SETTINGS);
    this.startLoop();
  }

  private getEffectivePixelRatio(): number {
    if (this.isSoftwareGl) return Math.max(0.6, Math.min(1, this.resolutionScale));
    return Math.max(0.55, Math.min(window.devicePixelRatio || 1, 1.5) * this.resolutionScale);
  }

  public applyGraphics(graphics: GraphicsSettings) {
    if (this.disposed) return;
    const resolved = resolveEffectiveGraphics(graphics);
    this.resolutionScale = resolved.resolutionScale;
    this.targetFps = resolved.fpsLimit;
    this.lastLoopRenderAt = 0;

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());
    this.renderer.setSize(w, h, false);

    const shadowsOn = !this.isSoftwareGl && resolved.shadowsEnabled;
    this.renderer.shadowMap.enabled = shadowsOn;
    if (this.sunLight) {
      this.sunLight.castShadow = shadowsOn;
      if (shadowsOn) {
        this.sunLight.shadow.needsUpdate = true;
      }
    }

    const farDist =
      resolved.drawDistance === 'near' ? 165 : resolved.drawDistance === 'medium' ? 240 : 320;
    if (Math.abs(this.camera.far - farDist) > 1) {
      this.camera.far = farDist;
      this.camera.updateProjectionMatrix();
    }
    if (this.scene.fog instanceof THREE.Fog) {
      const fogScale =
        resolved.drawDistance === 'near' ? 0.58 : resolved.drawDistance === 'medium' ? 0.8 : 1.0;
      this.scene.fog.near = 32 * fogScale;
      this.scene.fog.far = 185 * fogScale;
    }
  }

  private applyResponsiveCamera(width: number, height: number) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const aspect = w / h;
    const isShortLandscape = aspect > 1.35 && h < 560;

    const targetTanHalfH = 0.88;
    const minTanHalfV = Math.tan(THREE.MathUtils.degToRad((isShortLandscape ? 50 : 44) / 2));
    const neededTanHalfV = Math.max(minTanHalfV, targetTanHalfH / Math.max(0.6, aspect));
    const fov = THREE.MathUtils.clamp(
      THREE.MathUtils.radToDeg(2 * Math.atan(neededTanHalfV)),
      44,
      64
    );

    const extraBack = Math.min(0.95, Math.max(0, 1.4 - aspect) * 1.05) + (isShortLandscape ? 0.24 : 0);
    this.baseCamY = 1.76 + extraBack * 0.14;
    this.baseCamZ = 2.38 + extraBack;

    this.camera.fov = fov;
    this.camera.aspect = aspect;
    this.camera.position.set(0, this.baseCamY, this.baseCamZ);
    this.camera.lookAt(0, isShortLandscape ? 1.14 : 1.18, 0.56);
    this.camera.updateProjectionMatrix();
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xfde68a, 0x3b2216, 0.72);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffcf96, 1.65);
    sun.position.set(4.5, 7.2, 4.2);
    sun.castShadow = !this.isSoftwareGl;
    if (sun.castShadow) {
      sun.shadow.mapSize.set(512, 512);
      sun.shadow.camera.left = -5;
      sun.shadow.camera.right = 5;
      sun.shadow.camera.top = 5;
      sun.shadow.camera.bottom = -5;
      sun.shadow.bias = -0.0004;
    }
    this.sunLight = sun;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rim.position.set(-4.2, 4.0, -5.5);
    this.scene.add(rim);

    const counterWarm = new THREE.PointLight(0xffb454, 2.8, 7.5);
    counterWarm.position.set(0, 2.35, 1.15);
    this.scene.add(counterWarm);
  }

  private buildStage() {
    const woodTex = makeWoodTexture('#a87344', '#7e5028', this.maxAniso);
    woodTex.repeat.set(3, 1);
    const woodBump = makeWoodBumpTexture(this.maxAniso);
    woodBump.repeat.set(3, 1);
    this.disposableTextures.push(woodTex, woodBump);

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      bumpMap: woodBump,
      bumpScale: 0.008,
      roughness: 0.62,
      metalness: 0.05,
    });

    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x4a2917,
      bumpMap: woodBump,
      bumpScale: 0.006,
      roughness: 0.72,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.24,
      metalness: 0.88,
    });

    // Workbench & Upper Counter
    const lowerCounter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.88, 1.44), woodMat);
    lowerCounter.position.set(0, 0.44, 1.48);
    lowerCounter.receiveShadow = !this.isSoftwareGl;
    this.scene.add(lowerCounter);

    const upperTop = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.09, 0.66), woodMat);
    upperTop.position.set(0, 1.12, 0.62);
    upperTop.castShadow = !this.isSoftwareGl;
    upperTop.receiveShadow = !this.isSoftwareGl;
    this.scene.add(upperTop);

    const upperFront = new THREE.Mesh(new THREE.BoxGeometry(4.9, 1.08, 0.48), darkWoodMat);
    upperFront.position.set(0, 0.54, 0.62);
    this.scene.add(upperFront);

    // Carved Pillars & Newari Heritage Roof Header
    const carvedFriezeCanvas = document.createElement('canvas');
    carvedFriezeCanvas.width = 1024;
    carvedFriezeCanvas.height = 128;
    const fctx = carvedFriezeCanvas.getContext('2d')!;
    fctx.fillStyle = '#3b1d0f';
    fctx.fillRect(0, 0, 1024, 128);
    fctx.strokeStyle = '#d97706';
    fctx.lineWidth = 5;
    fctx.strokeRect(8, 8, 1008, 112);
    fctx.strokeStyle = '#78350f';
    fctx.lineWidth = 3;
    fctx.strokeRect(18, 18, 988, 92);
    for (let cx = 48; cx <= 976; cx += 64) {
      fctx.fillStyle = '#f59e0b';
      fctx.beginPath();
      fctx.moveTo(cx, 32);
      fctx.lineTo(cx + 20, 64);
      fctx.lineTo(cx, 96);
      fctx.lineTo(cx - 20, 64);
      fctx.closePath();
      fctx.fill();
      fctx.fillStyle = '#451a03';
      fctx.beginPath();
      fctx.arc(cx, 64, 7, 0, Math.PI * 2);
      fctx.fill();
    }
    const friezeTex = new THREE.CanvasTexture(carvedFriezeCanvas);
    friezeTex.colorSpace = THREE.SRGBColorSpace;
    friezeTex.anisotropy = this.maxAniso;
    this.disposableTextures.push(friezeTex);

    [-2.35, 2.35].forEach((px, idx) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 3.3, 0.58), darkWoodMat);
      pillar.position.set(px, 1.65, 0.55);
      this.scene.add(pillar);

      // Carved Newari corbel bracket (Meth) leaning inward under the beam
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.32), darkWoodMat);
      bracket.position.set(px + (idx === 0 ? 0.3 : -0.3), 2.52, 0.62);
      bracket.rotation.z = idx === 0 ? -0.48 : 0.48;
      this.scene.add(bracket);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.68), darkWoodMat);
      cap.position.set(px, 2.74, 0.55);
      this.scene.add(cap);

      // Brass pillar boss
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 16), brassMat);
      boss.rotation.x = Math.PI / 2;
      boss.position.set(px, 2.74, 0.9);
      this.scene.add(boss);
    });

    const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.36, 0.64), darkWoodMat);
    headerBeam.position.set(0, 2.96, 0.55);
    this.scene.add(headerBeam);

    const carvedFrieze = new THREE.Mesh(
      new THREE.BoxGeometry(4.32, 0.3, 0.05),
      new THREE.MeshStandardMaterial({ map: friezeTex, roughness: 0.45, metalness: 0.25 })
    );
    carvedFrieze.position.set(0, 2.96, 0.88);
    this.scene.add(carvedFrieze);

    // Full 3-Story Newari Heritage Khaja Ghar House & Flanking Heritage Shops
    this.khajaHouse = createKhajaGharHouse(this.maxAniso, this.isSoftwareGl);
    this.scene.add(this.khajaHouse.group);
    this.sideShops = createSideHeritageShops(this.maxAniso, this.isSoftwareGl);
    this.scene.add(this.sideShops.group);

    // Festive Tihar Canopy Lights + Marigold Garlands
    this.garlandsGroup = createMarigoldGarlandMesh();
    this.scene.add(this.garlandsGroup);

    const tiharCloth = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 })
    );
    tiharCloth.position.set(0, 2.66, 0.56);
    this.scene.add(tiharCloth);

    for (let i = 0; i < 16; i++) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: i % 2 === 0 ? 0xf59e0b : 0xef4444,
          emissiveIntensity: 2.6,
        })
      );
      bulb.position.set(-2.1 + i * 0.28, 2.55, 0.6);
      this.scene.add(bulb);
    }

    // Hanging Chalkboard Menu
    const menuTex = makeMenuBoardTexture(
      ['chiura_choila', 'bara', 'aalu_tama', 'yomari', 'juju_dhau', 'samay_baji'],
      1,
      0,
      this.maxAniso
    );
    this.disposableTextures.push(menuTex);
    const menuMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.84),
      new THREE.MeshBasicMaterial({ map: menuTex })
    );
    menuMesh.position.set(1.78, 1.94, 0.78);
    menuMesh.rotation.y = -0.24;
    this.scene.add(menuMesh);

    // Flanking Flickering Brass Sukunda Oil Lamps
    [-1.65, 1.35].forEach((lx) => {
      const lamp = createSukundaLampMesh();
      lamp.position.set(lx, 1.165, 0.64);
      this.scene.add(lamp);

      const pt = new THREE.PointLight(0xff8c24, 1.35, 3.2);
      pt.position.set(lx, 1.46, 0.66);
      this.scene.add(pt);
      this.lampLights.push(pt);
    });

    // Hero Rotating Brass Pedestal with Grand Samay Baji Platter
    const pedestalBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.07, 28),
      brassMat
    );
    pedestalBase.position.set(0, 1.2, 0.66);
    this.scene.add(pedestalBase);

    this.heroPlatterPivot = new THREE.Group();
    this.heroPlatterPivot.position.set(0, 1.245, 0.66);
    const samayBaji = createDishMesh('samay_baji', this.maxAniso);
    samayBaji.scale.setScalar(1.38);
    this.heroPlatterPivot.add(samayBaji);
    this.scene.add(this.heroPlatterPivot);

    // Flanking Authentic Newari Dishes on Upper & Lower Counter
    const counterShowcase: { id: Parameters<typeof createDishMesh>[0]; x: number; y: number; z: number; scale: number }[] = [
      { id: 'yomari', x: -0.92, y: 1.165, z: 0.64, scale: 1.2 },
      { id: 'juju_dhau', x: -0.52, y: 1.165, z: 0.62, scale: 1.22 },
      { id: 'thwon_aila', x: 0.54, y: 1.165, z: 0.62, scale: 1.22 },
      { id: 'aalu_tama', x: 0.94, y: 1.165, z: 0.64, scale: 1.2 },
      { id: 'chiura_choila', x: -0.1, y: 0.88, z: 1.26, scale: 1.28 },
      { id: 'chatamari', x: 0.36, y: 0.88, z: 1.32, scale: 1.22 },
    ];

    counterShowcase.forEach((item) => {
      const dish = createDishMesh(item.id, this.maxAniso);
      dish.position.set(item.x, item.y, item.z);
      dish.scale.setScalar(item.scale);
      this.scene.add(dish);
    });

    // Sizzling Gas Stove + Egg Bara in pan on left workbench + animated steam
    this.stoveRig = createStoveAndTawa(this.isSoftwareGl);
    this.stoveRig.group.position.set(-1.12, 0.88, 1.22);
    this.stoveRig.panGroup.position.set(0, 0.128, 0);
    this.stoveRig.flameRing.visible = true;
    this.stoveRig.knob.rotation.z = Math.PI / 3;
    const sizzlingBara = createDishMesh('bara', this.maxAniso);
    sizzlingBara.scale.setScalar(0.95);
    sizzlingBara.position.y = 0.015;
    this.stoveRig.contentsGroup.add(sizzlingBara);
    this.scene.add(this.stoveRig.group);

    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xfff7ed,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    for (let s = 0; s < 5; s++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), steamMat);
      puff.position.set(-1.12, 1.14 + s * 0.08, 1.22);
      this.scene.add(puff);
      this.steamPuffs.push(puff);
    }

    // Right Workbench Props (Galla, Khata, Vintage Radio)
    const galla = createGallaBox();
    galla.group.position.set(0.84, 0.88, 1.18);
    this.scene.add(galla.group);

    const khata = createKhataBook(this.maxAniso);
    khata.position.set(1.3, 0.88, 1.22);
    khata.rotation.y = -0.2;
    this.scene.add(khata);

    const radio = createVintageRadio();
    radio.position.set(1.66, 0.88, 1.12);
    radio.rotation.y = -0.3;
    radio.traverse((child) => {
      if (
        child instanceof THREE.Mesh &&
        child.material instanceof THREE.MeshStandardMaterial &&
        child.material.emissive.getHex() === 0xfde68a
      ) {
        child.material.emissiveIntensity = 0.04;
      }
    });
    this.scene.add(radio);

    // Sidewalks, Wide Asphalt Road & Opposite Kathmandu Heritage Shops
    const pavementTex = makeStonePavementTexture(this.maxAniso);
    pavementTex.repeat.set(14, 1);
    this.disposableTextures.push(pavementTex);
    const pavementMat = new THREE.MeshStandardMaterial({ map: pavementTex, roughness: 0.88 });

    const nearSidewalk = new THREE.Mesh(new THREE.BoxGeometry(44, 0.1, 2.1), pavementMat);
    nearSidewalk.position.set(0, -0.05, -0.45);
    this.scene.add(nearSidewalk);

    const roadTex = makeRoadTexture(this.maxAniso);
    roadTex.repeat.set(22, 1);
    this.disposableTextures.push(roadTex);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 7.2),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.02, -5.1);
    this.scene.add(road);

    const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
    const nearCurb = new THREE.Mesh(new THREE.BoxGeometry(180, 0.1, 0.22), curbMat);
    nearCurb.position.set(0, 0.01, -1.48);
    this.scene.add(nearCurb);

    const farCurb = new THREE.Mesh(new THREE.BoxGeometry(180, 0.1, 0.22), curbMat);
    farCurb.position.set(0, 0.01, -8.72);
    this.scene.add(farCurb);

    const farSidewalk = new THREE.Mesh(new THREE.BoxGeometry(46, 0.14, 2.2), pavementMat);
    farSidewalk.position.set(0, 0.04, -9.8);
    this.scene.add(farSidewalk);

    const winTex = makeNewariWindowTexture(this.maxAniso);
    this.disposableTextures.push(winTex);
    const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });

    const shops = [
      { x: -8.9, w: 4.2, h: 4.2, brick: '#b45309', sign: 'नेपाल डेरी', bg: '#1d4ed8', fg: '#ffffff' },
      { x: -3.9, w: 4.4, h: 4.5, brick: '#9a3412', sign: 'मम पसल', bg: '#f59e0b', fg: '#1c1512' },
      { x: 4.1, w: 4.4, h: 4.3, brick: '#7c2d12', sign: 'किराना स्टोर', bg: '#15803d', fg: '#fef08a' },
      { x: 9.1, w: 4.2, h: 4.4, brick: '#881337', sign: 'मिठाई भण्डार', bg: '#b91c1c', fg: '#ffffff' },
    ];

    shops.forEach((b) => {
      const brickTex = makeBrickWallTexture(b.brick, '#c7b8a1', this.maxAniso);
      brickTex.repeat.set(2, 2);
      this.disposableTextures.push(brickTex);

      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, 2.5),
        new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.86 })
      );
      bldg.position.set(b.x, b.h / 2, -12.0);
      this.scene.add(bldg);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(b.w * 0.74, 0.95, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, 0.65);
      roof.position.set(b.x, b.h + 0.45, -11.95);
      this.scene.add(roof);

      [-1.15, 1.15].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.78, 0.08), winMat);
        win.position.set(b.x + wx, 2.82, -10.72);
        this.scene.add(win);
      });

      const signTex = makeSignTexture(b.sign, b.bg, b.fg, this.maxAniso);
      this.disposableTextures.push(signTex);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(b.w * 0.72, 0.52),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(b.x, 2.12, -10.7);
      this.scene.add(sign);
    });
  }

  private buildStreetLife() {
    // Welcoming Newari regulars standing outside counter
    const guestSpecs: {
      archetype: 'bhaktapur_baje' | 'sarangi_artist' | 'festive_aama';
      x: number;
      z: number;
      rotY: number;
      phase: number;
    }[] = [
      { archetype: 'bhaktapur_baje', x: -1.15, z: -0.15, rotY: 0.25, phase: 0.4 },
      { archetype: 'sarangi_artist', x: 1.18, z: -0.2, rotY: -0.32, phase: 2.1 },
      { archetype: 'festive_aama', x: 0.22, z: -0.45, rotY: -0.1, phase: 3.7 },
    ];

    guestSpecs.forEach((g) => {
      const rig = createCustomerMesh(g.archetype, this.maxAniso);
      rig.group.position.set(g.x, 0, g.z);
      rig.group.rotation.y = g.rotY;
      this.scene.add(rig.group);
      this.customerGuests.push({ rig, baseY: 0, phase: g.phase });
    });

    // Kathmandu Street Dog sitting near the counter & wagging tail
    this.dogRig = createStreetDog();
    this.dogRig.group.position.set(-1.78, 0.02, -0.48);
    this.dogRig.group.rotation.y = 0.55;
    this.dogRig.group.scale.setScalar(1.25);
    this.scene.add(this.dogRig.group);

    // Subtle alley cat curled comfortably beside the right counter edge
    this.catRig = createStrayCat();
    this.catRig.group.position.set(1.92, 0.01, -0.34);
    this.catRig.group.rotation.y = 2.45;
    this.catRig.group.scale.setScalar(1.12);
    this.catRig.bodyPivot.position.y = 0.115;
    this.catRig.bodyPivot.rotation.z = 0.25;
    this.catRig.frontLeftLeg.rotation.z = -0.42;
    this.catRig.frontRightLeg.rotation.z = -0.4;
    this.catRig.backLeftLeg.rotation.z = 0.72;
    this.catRig.backRightLeg.rotation.z = 0.72;
    this.scene.add(this.catRig.group);

    // Passing Nepali Street Vehicles
    const scooter = createVehicleMesh('scooter', this.maxAniso);
    scooter.position.set(-5.0, 0, -2.45);
    this.scene.add(scooter);
    this.vehicles.push({ group: scooter, x: -5.0, speed: 2.2 });

    const bus = createVehicleMesh('sajha_bus', this.maxAniso);
    bus.position.set(8.0, 0, -6.45);
    bus.rotation.y = Math.PI;
    this.scene.add(bus);
    this.vehicles.push({ group: bus, x: 8.0, speed: -1.75 });
  }

  private buildEmbers() {
    const geo = new THREE.SphereGeometry(0.016, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.emberMesh = new THREE.InstancedMesh(geo, mat, EMBER_COUNT);
    this.emberMesh.frustumCulled = false;

    for (let i = 0; i < EMBER_COUNT; i++) {
      this.emberData[i * 4] = (Math.random() - 0.5) * 6.0;
      this.emberData[i * 4 + 1] = 0.7 + Math.random() * 2.4;
      this.emberData[i * 4 + 2] = -2.2 + Math.random() * 3.8;
      this.emberData[i * 4 + 3] = Math.random() * Math.PI * 2;
    }
    this.scene.add(this.emberMesh);
  }

  private bindEvents() {
    const handlePointerMove = (e: PointerEvent) => {
      const rect = this.container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handleResize = () => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.renderer.setPixelRatio(this.getEffectivePixelRatio());
      this.applyResponsiveCamera(w, h);
      this.renderer.setSize(w, h, true);
    };

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    ro?.observe(this.container);

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    this.cleanupListeners = () => {
      ro?.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, Math.max(32, Math.round(1000 / this.targetFps)));
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    this.lastTime = performance.now();

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      if (!this.isSoftwareGl && this.targetFps < 60 && this.lastLoopRenderAt > 0) {
        const minInterval = 1000 / this.targetFps - 2;
        if (now - this.lastLoopRenderAt < minInterval) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }
      this.lastLoopRenderAt = now;
      const dt = Math.min((now - this.lastTime) / 1000, 0.065);
      this.lastTime = now;
      this.elapsed += dt;

      // Gentle cinematic orbital camera sweep + pointer parallax (zoomed on Khaja counter)
      const orbitX = Math.sin(this.elapsed * 0.32) * 0.32 + this.pointerX * 0.22;
      const orbitY =
        this.baseCamY + Math.sin(this.elapsed * 0.45) * 0.05 + this.pointerY * 0.1;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, orbitX, 4.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, orbitY, 4.5, dt);
      this.camera.position.z = this.baseCamZ;
      this.camera.lookAt(0, 1.18, 0.56);

      // Rotate centerpiece Samay Baji platter with gentle hover bob
      if (this.heroPlatterPivot) {
        this.heroPlatterPivot.rotation.y = this.elapsed * 0.55;
        this.heroPlatterPivot.position.y = 1.245 + Math.sin(this.elapsed * 2.1) * 0.012;
      }

      // Stove flame pulse + rising steam puffs
      if (this.stoveRig?.flameRing) {
        const s = 1 + Math.sin(this.elapsed * 22) * 0.07;
        this.stoveRig.flameRing.scale.set(s, s, 1);
      }
      this.steamPuffs.forEach((puff, idx) => {
        const cycle = (this.elapsed * 0.62 + idx * 0.2) % 1;
        puff.position.y = 1.14 + cycle * 0.42;
        puff.position.x = -1.12 + Math.sin(this.elapsed * 2.4 + idx) * 0.05;
        puff.scale.setScalar(0.65 + cycle * 1.15);
      });

      // Warm Sukunda oil lamp flicker & gentle garland sway
      this.lampLights.forEach((pt, idx) => {
        pt.intensity = 1.25 + Math.sin(this.elapsed * 9.5 + idx * 2.3) * 0.22;
      });
      if (this.garlandsGroup) {
        this.garlandsGroup.rotation.z = Math.sin(this.elapsed * 1.1) * 0.008;
      }

      // Friendly animated guests & wagging street dog
      this.customerGuests.forEach((g) => {
        g.rig.head.rotation.y = Math.sin(this.elapsed * 1.25 + g.phase) * 0.18;
        g.rig.head.rotation.z = Math.sin(this.elapsed * 0.9 + g.phase) * 0.04;
      });
      if (this.dogRig) {
        this.dogRig.tail.rotation.y = Math.sin(this.elapsed * 10.5) * 0.48;
        this.dogRig.head.rotation.y = Math.sin(this.elapsed * 1.4) * 0.15;
      }
      if (this.catRig) {
        this.catRig.tail.rotation.y = Math.sin(this.elapsed * 2.8) * 0.34;
        this.catRig.tailTip.rotation.y = Math.cos(this.elapsed * 3.5) * 0.42;
        this.catRig.head.rotation.y = Math.sin(this.elapsed * 1.1) * 0.14;
      }

      // Background Kathmandu road traffic with spinning wheels & subtle road suspension
      for (const v of this.vehicles) {
        v.x += v.speed * dt;
        if (v.speed > 0 && v.x > 32) v.x = -32;
        if (v.speed < 0 && v.x < -32) v.x = 32;
        v.group.position.x = v.x;
        v.group.position.y = Math.abs(Math.sin(v.x * 1.15)) * 0.007;

        const wheels = v.group.userData.wheels as THREE.Object3D[] | undefined;
        if (wheels) {
          const forwardDist = Math.abs(v.speed) * dt;
          for (const wheel of wheels) {
            const r = (wheel.userData.wheelRadius as number) || 0.22;
            wheel.rotation.z -= forwardDist / r;
          }
        }
      }

      // Floating warm dusk lantern embers
      for (let i = 0; i < EMBER_COUNT; i++) {
        const idx = i * 4;
        let ey = this.emberData[idx + 1] + dt * 0.28;
        if (ey > 3.2) ey = 0.65;
        this.emberData[idx + 1] = ey;
        const ex =
          this.emberData[idx] + Math.sin(this.elapsed * 1.1 + this.emberData[idx + 3]) * 0.12;
        const ez = this.emberData[idx + 2];
        const pulse = 0.65 + Math.sin(this.elapsed * 3.2 + this.emberData[idx + 3]) * 0.35;
        _emberDummy.position.set(ex, ey, ez);
        _emberDummy.scale.setScalar(pulse);
        _emberDummy.updateMatrix();
        this.emberMesh.setMatrixAt(i, _emberDummy.matrix);
      }
      this.emberMesh.instanceMatrix.needsUpdate = true;

      this.khajaHouse?.update(this.elapsed, dt, 0.25, this.camera.position);
      this.sideShops?.update(this.elapsed, dt, 0.25);
      this.distantLandscape?.update(this.elapsed, dt, 0);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      tick();
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.disposableTextures.forEach((t) => t.dispose());
    this.khajaHouse?.dispose();
    this.sideShops?.dispose();
    this.distantLandscape?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
