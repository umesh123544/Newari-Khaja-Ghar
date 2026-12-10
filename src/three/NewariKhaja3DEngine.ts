import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  INGREDIENTS,
  type CustomerArchetypeId,
  type DecorId,
  type DishId,
  type EquipmentId,
  type IngredientId,
  type WeatherType,
} from '../game/data';
import type { RupeeDenomination } from '../components/NepaliNote';
import {
  createBanknoteMesh,
  createBloomingFlowerBed,
  createCustomerMesh,
  createDishMesh,
  createDustbin,
  createGallaBox,
  createGasCylinderMesh,
  createIngredientProp,
  createKhataBook,
  createMarigoldGarlandMesh,
  createQRStandee,
  createRealisticTree,
  createRectangularJhingatiRoof,
  createSculptedDesignedPlate,
  createServingTray,
  createStoveAndTawa,
  createStreetDog,
  createSukundaLampMesh,
  createVehicleMesh,
  createVintageRadio,
  createWashingBucket,
  getCustomerFaceConfig,
  type CustomerRig,
  type DogRig,
  type StoveRig,
} from './models';
import { nepaliAudio } from '../audio/nepaliAudio';
import {
  makeBrickWallTexture,
  makeCalendarTexture,
  makeFaceTexture,
  makeFoodBumpTexture,
  makeFoodTexture,
  makeMenuBoardTexture,
  makeNewariWindowTexture,
  makeRainCurtainTexture,
  makeRoadTexture,
  makeSignTexture,
  makeSkyDomeTexture,
  makeStonePavementTexture,
  makeWoodBumpTexture,
  makeWoodTexture,
  type PatienceMood,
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
  createStrayAnimalsSystem,
  type StrayAnimalsHandle,
  type StrayAnimalsUpdateResult,
  type StrayCustomerSnapshot,
} from './strayAnimals';
import {
  StreetSandbox,
  type PlayMode,
  type StreetHudSnapshot,
} from './streetSandbox';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  resolveEffectiveGraphics,
  type CrowdDensityLevel,
  type DrawDistanceLevel,
  type FpsLimit,
  type GraphicsSettings,
} from '../game/settings';

export type { PlayMode, StreetHudSnapshot };

export type ClickAction =
  | { type: 'toggle_flame' }
  | { type: 'place_pan' }
  | { type: 'ingredient'; id: IngredientId }
  | { type: 'station'; index: number }
  | { type: 'stir_station'; index: number }
  | { type: 'clear_station'; index: number }
  | { type: 'ready_plate'; plateId: string }
  | { type: 'clear_plate'; plateId: string }
  | { type: 'tray_serve' }
  | { type: 'customer'; customerId: string }
  | { type: 'galla' }
  | { type: 'khata' }
  | { type: 'radio' }
  | { type: 'radio_news' }
  | { type: 'dustbin' }
  | { type: 'bucket' }
  | { type: 'dog' }
  | { type: 'stray_dog' }
  | { type: 'stray_cat' }
  | { type: 'street_vehicle'; vehicleId: string };

export interface ProjectedPoint {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface EngineSceneSync {
  flameOn: boolean;
  panOnStove: boolean;
  radioOn?: boolean;
  weather?: WeatherType;
  unlockedDishes: DishId[];
  ownedDecor: DecorId[];
  ownedEquipment: EquipmentId[];
  priceMultiplier: number;
  drinkBonusRs: number;
  stations: {
    slotIndex: number;
    targetDishId: DishId | null;
    addedIngredients: IngredientId[];
    cooking: boolean;
    cookProgress: number;
    ready: boolean;
  }[];
  readyTray: { id: string; dishId: DishId }[];
  customers: {
    instanceId: string;
    slotIndex: number;
    archetypeId: CustomerArchetypeId;
    phase: 'walking_in' | 'ordering' | 'paying' | 'walking_out';
    walkX: number; // -1..1 normalized street x
    approach: number; // 0..1
    stridePhase: number;
    paidNotes: RupeeDenomination[];
    orders: { dishId: DishId; served: boolean }[];
    patienceLeft: number;
    maxPatience: number;
  }[];
  maxCustomers: number;
}

const _vec3 = new THREE.Vector3();
const _spherical = new THREE.Spherical();
const _weatherDummy = new THREE.Object3D();
const _targetSkyTint = new THREE.Color();
const _targetFogColor = new THREE.Color();
const _targetSunColor = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _targetCloudColor = new THREE.Color();

const RAIN_DROP_COUNT = 1200;
const RAIN_SPLASH_COUNT = 110;

export class NewariKhaja3DEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private clickables: THREE.Object3D[] = [];
  private controls!: OrbitControls;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;

  // Callbacks
  private onAction: (action: ClickAction) => void;
  private onFrameUpdate: (dt: number, projected: Record<string, ProjectedPoint> | null) => void;
  private onTouchPreview?: (action: ClickAction | null) => void;
  private onStreetHudUpdate?: (snap: StreetHudSnapshot) => void;
  private onStreetCashEarned?: (amount: number, reason: string) => void;
  private onLoadProgress?: (progress: number, label: string, ready: boolean) => void;
  private streetSandbox: StreetSandbox | null = null;
  private shopCustomerCoords: { x: number; z: number }[] = [];

  // Async phased build, shader warmup & projection throttle state
  private sceneBuilt = false;
  private pendingSync: EngineSceneSync | null = null;
  private pendingPlayMode: PlayMode | null = null;
  private sunLightTarget = new THREE.Object3D();
  private lastShadowFocusX = Number.NaN;
  private lastShadowFocusZ = Number.NaN;
  private lastShadowMode: PlayMode | null = null;
  private projEmitAccum = 0.05;
  private projectedCache: Record<string, ProjectedPoint> = {};
  private lastProjKeysLen = -1;

  // Dynamic Scene Rigs
  private stoveRig!: StoveRig;
  private extraStoves: StoveRig[] = [];
  private boardStackGroup!: THREE.Group;
  private boardContentsGroup!: THREE.Group;
  private panOnStove = false;
  private panMoveProgress = 0;
  private stirBurstTimers: [number, number, number] = [0, 0, 0];
  private gallaRig!: { group: THREE.Group; drawer: THREE.Mesh };
  private radioDialMat: THREE.MeshStandardMaterial | null = null;
  private menuBoardMesh!: THREE.Mesh;
  private menuBoardTex: THREE.CanvasTexture | null = null;
  private trayGroup!: THREE.Group;
  private readyPlateMeshes = new Map<string, THREE.Group>();
  private customerRigs = new Map<
    string,
    {
      rig: CustomerRig;
      phase: 'walking_in' | 'ordering' | 'paying' | 'walking_out';
      lastMood: PatienceMood;
      counterDishGroup: THREE.Group;
      cashGroup: THREE.Group;
      counterAnchor: THREE.Object3D;
      cashAnchor: THREE.Object3D;
      lastPaidCount: number;
      lastServedCount: number;
    }
  >();
  private customerFaceTextures = new Map<string, THREE.CanvasTexture>();
  private ingredientProps = new Map<IngredientId, THREE.Group>();
  private steamPuffs: THREE.Mesh[] = [];

  // Decor groups & outdoor foliage
  private decorGroups: Partial<Record<DecorId, THREE.Group>> = {};
  private distantLandscape: DistantLandscapeHandle | null = null;
  private khajaHouse: KhajaGharHouseHandle | null = null;
  private sideShops: SideHeritageShopsHandle | null = null;
  private foliageSwayItems: { obj: THREE.Object3D; phase: number; amp: number }[] = [];
  private panFoodTextures = new Map<string, THREE.CanvasTexture>();
  private dogRig!: DogRig;
  private strayAnimals: StrayAnimalsHandle | null = null;
  private strayCustomerSnapshots: StrayCustomerSnapshot[] = [];
  private lastStrayUpdate: StrayAnimalsUpdateResult | null = null;
  private dogState = {
    x: -0.65,
    targetX: 1.55,
    mode: 'walking' as 'walking' | 'sitting',
    stateTimer: 5.0,
    sitProgress: 0,
    walkPhase: 0,
    barkTimer: 0,
    nextAutoBarkIn: 4.5,
  };
  private trafficPool: {
    group: THREE.Group;
    x: number;
    z: number;
    speed: number;
  }[] = [];
  private pedestrianPool: {
    rig: CustomerRig;
    x: number;
    z: number;
    speed: number;
    stridePhase: number;
  }[] = [];

  // Static label anchors
  private labelAnchors = new Map<string, THREE.Object3D>();

  private latestSync: EngineSceneSync | null = null;
  private lastMenuKey = '';
  private lastDecorKey = '';

  // Dynamic 3D weather system state & scene refs
  private targetWeather: WeatherType = 'sunny';
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private shopFillLight!: THREE.PointLight;
  private skyDomeMat!: THREE.MeshBasicMaterial;
  private roadMat!: THREE.MeshStandardMaterial;
  private pavementMat!: THREE.MeshStandardMaterial;
  private cloudMat!: THREE.MeshStandardMaterial;
  private cloudClusters: { group: THREE.Group; speed: number; baseY: number; phase: number }[] = [];
  private rainMesh!: THREE.InstancedMesh;
  private rainMat!: THREE.MeshBasicMaterial;
  private rainData = new Float32Array(RAIN_DROP_COUNT * 4); // x, y, z, speed
  private splashMesh!: THREE.InstancedMesh;
  private splashMat!: THREE.MeshBasicMaterial;
  private splashData = new Float32Array(RAIN_SPLASH_COUNT * 4); // x, z, phase, y
  private farRainGroup: THREE.Group | null = null;
  private farRainMat: THREE.MeshBasicMaterial | null = null;
  private farRainTex: THREE.CanvasTexture | null = null;
  private rainIntensity = 0;
  private cloudIntensity = 0;

  // Mobile performance & steering controls
  private targetFps: FpsLimit = 60;
  private resolutionScale = 1.0;
  private drawDistanceLevel: DrawDistanceLevel = 'far';
  private shadowsWanted = true;
  private activeCrowdDensity: CrowdDensityLevel = 'high';
  private steeringSensitivity = 1.0;
  private lastLoopRenderAt = 0;
  private rainActiveCount = RAIN_DROP_COUNT;
  private splashActiveCount = RAIN_SPLASH_COUNT;

  constructor(
    container: HTMLElement,
    onAction: (action: ClickAction) => void,
    onFrameUpdate: (dt: number, projected: Record<string, ProjectedPoint> | null) => void,
    onTouchPreview?: (action: ClickAction | null) => void,
    onStreetHudUpdate?: (snap: StreetHudSnapshot) => void,
    onStreetCashEarned?: (amount: number, reason: string) => void,
    onLoadProgress?: (progress: number, label: string, ready: boolean) => void,
    initialGraphics?: GraphicsSettings,
    initialSensitivity = 1.0
  ) {
    this.container = container;
    this.onAction = onAction;
    this.onFrameUpdate = onFrameUpdate;
    this.onTouchPreview = onTouchPreview;
    this.onStreetHudUpdate = onStreetHudUpdate;
    this.onStreetCashEarned = onStreetCashEarned;
    this.onLoadProgress = onLoadProgress;

    const initialResolved = resolveEffectiveGraphics(
      initialGraphics ?? DEFAULT_GRAPHICS_SETTINGS
    );
    this.resolutionScale = initialResolved.resolutionScale;
    this.targetFps = initialResolved.fpsLimit;
    this.shadowsWanted = initialResolved.shadowsEnabled;
    this.drawDistanceLevel = initialResolved.drawDistance;
    this.activeCrowdDensity = initialResolved.crowdDensity;
    this.steeringSensitivity = initialSensitivity;
    this.rainActiveCount =
      initialResolved.crowdDensity === 'low'
        ? 360
        : initialResolved.crowdDensity === 'normal'
          ? 720
          : RAIN_DROP_COUNT;
    this.splashActiveCount =
      initialResolved.crowdDensity === 'low'
        ? 36
        : initialResolved.crowdDensity === 'normal'
          ? 72
          : RAIN_SPLASH_COUNT;

    // Software WebGL guard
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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.shadowsWanted;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight)
    );
    this.renderer.domElement.style.touchAction = 'none';
    this.maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd8cfc4);
    this.scene.fog = new THREE.Fog(0xd8cfc4, 92, 410);

    // Panoramic Kathmandu Sky & Himalayan Horizon Dome
    const skyTex = makeSkyDomeTexture();
    this.skyDomeMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      color: 0xffffff,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(385, 32, 18),
      this.skyDomeMat
    );
    skyDome.rotation.y = Math.PI / 2;
    this.scene.add(skyDome);

    // Studio environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    const initialFar =
      this.drawDistanceLevel === 'near'
        ? 185
        : this.drawDistanceLevel === 'medium'
          ? 310
          : 460;

    // First-person shopkeeper camera behind counter with full 360° orbit & zoom
    this.camera = new THREE.PerspectiveCamera(
      54,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      initialFar
    );
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.enableRotate = true;
    this.controls.rotateSpeed = 0.8;
    this.controls.enableZoom = true;
    this.controls.zoomSpeed = 1.0;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.65;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 1.35;
    this.controls.maxDistance = 28.0;
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.485;

    this.applyResponsiveCamera(container.clientWidth, container.clientHeight, true);
    this.setupLighting();
    this.bindEvents();
    void this.initSceneAsync();
  }

  private yieldFrame(): Promise<void> {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };
      requestAnimationFrame(finish);
      window.setTimeout(finish, 40);
    });
  }

  private async initSceneAsync() {
    this.onLoadProgress?.(14, 'काठमाडौँ आकाश र प्रकाश तयार हुँदैछ...', false);
    await this.yieldFrame();
    if (this.disposed) return;

    this.buildShopAndStreet();
    this.buildWorkbenchProps();
    this.buildDecorGroups();
    this.onLoadProgress?.(42, 'नेवारी खाजा घर र पसल बन्दैछ...', false);
    await this.yieldFrame();
    if (this.disposed) return;

    this.distantLandscape = buildDistantNepalLandscape(this.maxAniso, this.isSoftwareGl);
    this.scene.add(this.distantLandscape.group);
    this.onLoadProgress?.(66, 'हिमाल, नदी र पहाडी बाटो बन्दैछ...', false);
    await this.yieldFrame();
    if (this.disposed) return;

    this.buildStreetTraffic();
    this.buildWeatherSystem();
    this.onLoadProgress?.(84, 'सडक, पुल, जंगल र गाडीहरू लोड हुँदैछन्...', false);
    await this.yieldFrame();
    if (this.disposed) return;

    this.sceneBuilt = true;
    if (this.pendingSync) {
      const pending = this.pendingSync;
      this.pendingSync = null;
      this.syncState(pending);
    }

    this.onLoadProgress?.(93, 'GPU शेडर र ग्राफिक्स स्मूथ हुँदैछ...', false);
    await this.yieldFrame();
    if (this.disposed) return;

    await this.warmUpGraphics();
    if (this.disposed) return;

    if (this.pendingPlayMode) {
      const mode = this.pendingPlayMode;
      this.pendingPlayMode = null;
      this.setPlayMode(mode);
    }

    this.onLoadProgress?.(100, 'तयार भयो!', true);
    this.startLoop();
  }

  private async warmUpGraphics() {
    const prevDecorVis: Partial<Record<DecorId, boolean>> = {};
    (Object.keys(this.decorGroups) as DecorId[]).forEach((id) => {
      const g = this.decorGroups[id];
      if (g) {
        prevDecorVis[id] = g.visible;
        g.visible = true;
      }
    });

    this.rainMesh.visible = true;
    this.rainMat.opacity = 0.25;
    this.splashMesh.visible = true;
    this.splashMat.opacity = 0.25;
    if (this.farRainGroup && this.farRainMat) {
      this.farRainGroup.visible = true;
      this.farRainMat.opacity = 0.2;
    }
    this.steamPuffs.forEach((p) => {
      p.visible = true;
    });
    this.streetSandbox?.setWarmupVisibility(true);

    const asyncCompiler = (
      this.renderer as unknown as {
        compileAsync?: (scene: THREE.Scene, camera: THREE.Camera) => Promise<unknown>;
      }
    ).compileAsync;
    if (!this.isSoftwareGl && typeof asyncCompiler === 'function') {
      await asyncCompiler.call(this.renderer, this.scene, this.camera).catch(() => {});
    } else {
      this.renderer.compile(this.scene, this.camera);
    }
    if (this.disposed) return;

    if (!this.isSoftwareGl) {
      const savedPos = this.camera.position.clone();
      const savedQuat = this.camera.quaternion.clone();

      // Warm-render shop view, North Bagmati/Dandakanda hills & bridges, and South jungle bridge
      this.renderer.render(this.scene, this.camera);

      this.camera.position.set(0, 7.2, -16);
      this.camera.lookAt(0, 2.2, -72);
      this.camera.updateMatrixWorld();
      this.renderer.render(this.scene, this.camera);

      this.camera.position.set(4, 6.8, 30);
      this.camera.lookAt(0, 1.5, 82);
      this.camera.updateMatrixWorld();
      this.renderer.render(this.scene, this.camera);

      this.camera.position.set(118, 9.5, 18);
      this.camera.lookAt(143, 1.5, 18);
      this.camera.updateMatrixWorld();
      this.renderer.render(this.scene, this.camera);

      this.camera.position.copy(savedPos);
      this.camera.quaternion.copy(savedQuat);
      this.controls.update();
      await this.yieldFrame();
    }

    this.rainMesh.visible = false;
    this.rainMat.opacity = 0;
    this.splashMesh.visible = false;
    this.splashMat.opacity = 0;
    if (this.farRainGroup && this.farRainMat) {
      this.farRainGroup.visible = false;
      this.farRainMat.opacity = 0;
    }
    this.steamPuffs.forEach((p) => {
      p.visible = false;
    });
    this.streetSandbox?.setWarmupVisibility(false);

    if (this.latestSync) {
      this.lastDecorKey = '';
      (Object.keys(this.decorGroups) as DecorId[]).forEach((id) => {
        const g = this.decorGroups[id];
        if (g) g.visible = this.latestSync!.ownedDecor.includes(id);
      });
    } else {
      (Object.keys(this.decorGroups) as DecorId[]).forEach((id) => {
        const g = this.decorGroups[id];
        if (g) g.visible = Boolean(prevDecorVis[id]);
      });
    }

    this.elapsed = 0;
  }

  private hasUserMovedCamera = false;
  private baseCamY = 2.48;
  private baseCamZ = 3.56;
  private baseLookY = 0.96;
  private baseLookZ = 0.98;

  private isCssRotatedPortrait(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 900px) and (orientation: portrait)').matches
    );
  }

  private applyResponsiveCamera(width: number, height: number, resetPose = false) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const aspect = w / h;
    const isShortLandscape = aspect > 1.3 && h < 580;

    // Fit full workbench (cylinder x=-2.27 to bucket x=+2.24, plus front/back counter) cleanly across portrait & landscape mobile screens
    const portraitBack = Math.min(2.6, Math.max(0, 1.56 - aspect) * 2.15);
    const landscapeBack = isShortLandscape ? 0.72 : 0;
    const extraBack = Math.max(portraitBack, landscapeBack);

    this.baseCamY = 2.28 + extraBack * 0.30;
    this.baseCamZ = 3.56 + extraBack;
    this.baseLookY = 1.06;
    this.baseLookZ = isShortLandscape ? 1.02 : 0.98;

    const dist = Math.hypot(
      this.baseCamY - this.baseLookY,
      this.baseCamZ - this.baseLookZ
    );
    const neededTanHalfH = 2.46 / Math.max(2.5, dist);
    const minTanHalfV = Math.tan(
      THREE.MathUtils.degToRad((isShortLandscape ? 64 : 60) / 2)
    );
    const neededTanHalfV = Math.max(
      minTanHalfV,
      neededTanHalfH / Math.max(0.45, aspect)
    );
    const fov = THREE.MathUtils.clamp(
      THREE.MathUtils.radToDeg(2 * Math.atan(neededTanHalfV)),
      isShortLandscape ? 64 : 60,
      86
    );

    const isStreet = this.streetSandbox?.getMode() === 'street';
    this.controls.enabled = !isStreet && !this.isCssRotatedPortrait();
    this.camera.fov = fov;
    this.camera.aspect = aspect;
    if (resetPose && !isStreet) {
      this.camera.position.set(0, this.baseCamY, this.baseCamZ);
      this.controls.target.set(0, this.baseLookY, this.baseLookZ);
      this.controls.update();
    }
    this.camera.updateProjectionMatrix();
  }

  public resetCamera() {
    if (this.streetSandbox?.getMode() === 'street') {
      this.streetSandbox.zoomStreetCamera(1);
      return;
    }
    this.hasUserMovedCamera = false;
    this.camera.position.set(0, this.baseCamY, this.baseCamZ);
    this.controls.target.set(0, this.baseLookY, this.baseLookZ);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
  }

  public zoomCamera(scale: number) {
    if (this.streetSandbox?.getMode() === 'street') {
      this.streetSandbox.zoomStreetCamera(scale);
      return;
    }
    const offset = _vec3.copy(this.camera.position).sub(this.controls.target);
    const dist = offset.length();
    if (dist <= 0.0001) return;
    const nextDist = THREE.MathUtils.clamp(
      dist * scale,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    offset.multiplyScalar(nextDist / dist);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  public getPlayMode(): PlayMode {
    return this.streetSandbox?.getMode() ?? 'shop';
  }

  public setPlayMode(mode: PlayMode) {
    if (!this.sceneBuilt || !this.streetSandbox) {
      this.pendingPlayMode = mode;
      return;
    }
    const actual = this.streetSandbox.setMode(mode);
    if (actual === 'street') {
      this.controls.enabled = false;
    } else {
      this.controls.enabled = !this.isCssRotatedPortrait();
      this.resetCamera();
      this.projEmitAccum = 1;
      this.lastProjKeysLen = -1;
    }
    this.updateShadowFocus(actual === 'street');
  }

  public setStreetInput(moveX: number, moveY: number, sprint: boolean) {
    this.streetSandbox?.setInput(moveX, moveY, sprint);
  }

  public triggerStreetPunch() {
    this.streetSandbox?.triggerPunch();
  }

  public triggerStreetVehicleAction() {
    this.streetSandbox?.triggerVehicleAction();
  }

  public triggerStreetHorn() {
    this.streetSandbox?.triggerHorn();
  }

  public getStreetSnapshot(): StreetHudSnapshot | null {
    return this.streetSandbox ? this.streetSandbox.getSnapshot() : null;
  }

  public resetStreetSandbox() {
    this.streetSandbox?.resetForNewGame();
  }

  private getEffectivePixelRatio(): number {
    if (this.isSoftwareGl) {
      return Math.max(0.6, Math.min(1, this.resolutionScale));
    }
    return Math.max(0.55, Math.min(window.devicePixelRatio || 1, 1.5) * this.resolutionScale);
  }

  public applyPerformanceSettings(
    graphics: GraphicsSettings,
    steeringSensitivity = this.steeringSensitivity
  ) {
    if (this.disposed) return;
    const resolved = resolveEffectiveGraphics(graphics);
    this.resolutionScale = resolved.resolutionScale;
    this.targetFps = resolved.fpsLimit;
    this.shadowsWanted = resolved.shadowsEnabled;
    this.drawDistanceLevel = resolved.drawDistance;
    this.activeCrowdDensity = resolved.crowdDensity;
    this.steeringSensitivity = steeringSensitivity;
    this.lastLoopRenderAt = 0;

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());
    this.renderer.setSize(w, h, false);

    const shadowsOn = !this.isSoftwareGl && this.shadowsWanted;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.autoUpdate = shadowsOn;
    if (this.sunLight) {
      this.sunLight.castShadow = shadowsOn;
      if (shadowsOn) {
        this.sunLight.shadow.needsUpdate = true;
        this.lastShadowMode = null;
      }
    }

    const farDist =
      this.drawDistanceLevel === 'near'
        ? 185
        : this.drawDistanceLevel === 'medium'
          ? 310
          : 460;
    if (Math.abs(this.camera.far - farDist) > 1) {
      this.camera.far = farDist;
      this.camera.updateProjectionMatrix();
    }

    this.rainActiveCount =
      this.activeCrowdDensity === 'low'
        ? 360
        : this.activeCrowdDensity === 'normal'
          ? 720
          : RAIN_DROP_COUNT;
    this.splashActiveCount =
      this.activeCrowdDensity === 'low'
        ? 36
        : this.activeCrowdDensity === 'normal'
          ? 72
          : RAIN_SPLASH_COUNT;

    if (this.rainMesh) {
      this.rainMesh.count = this.rainActiveCount;
    }
    if (this.splashMesh) {
      this.splashMesh.count = this.splashActiveCount;
    }

    this.streetSandbox?.applyPerformanceSettings(
      this.activeCrowdDensity,
      this.steeringSensitivity
    );
  }

  private setupLighting() {
    // Cool sky / warm wood ground bounce fill
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x573b29, 0.85);
    this.scene.add(this.hemiLight);

    // Warm Kathmandu afternoon sun key light with crisp shadows
    this.sunLight = new THREE.DirectionalLight(0xffedd5, 1.85);
    this.sunLight.position.set(4.5, 8.2, 3.8);
    this.sunLightTarget.position.set(0, 0, 0);
    this.scene.add(this.sunLightTarget);
    this.sunLight.target = this.sunLightTarget;
    this.sunLight.castShadow = !this.isSoftwareGl && this.shadowsWanted;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -9.5;
    this.sunLight.shadow.camera.right = 9.5;
    this.sunLight.shadow.camera.top = 9.5;
    this.sunLight.shadow.camera.bottom = -9.5;
    this.sunLight.shadow.camera.far = 38;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.018;
    this.scene.add(this.sunLight);

    // Subtle cool street rim light to separate customer silhouettes
    this.rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.52);
    this.rimLight.position.set(-4, 4.5, -5.5);
    this.scene.add(this.rimLight);

    // Warm indoor shop brass pendant light directly above the counter
    this.shopFillLight = new THREE.PointLight(0xffb454, 1.9, 6.5);
    this.shopFillLight.position.set(0, 2.32, 1.18);
    this.scene.add(this.shopFillLight);
  }

  private updateShadowFocus(inStreetMode: boolean) {
    if (!this.sunLight.castShadow) return;
    const mode: PlayMode = inStreetMode ? 'street' : 'shop';
    let tx = 0;
    let ty = 0;
    let tz = 0;
    if (inStreetMode && this.streetSandbox) {
      const focus = this.streetSandbox.getFocusCoords();
      tx = Math.round(focus.x / 2) * 2;
      ty = Math.round(focus.y / 2) * 2;
      tz = Math.round(focus.z / 2) * 2;
    }
    const modeChanged = mode !== this.lastShadowMode;
    if (
      !modeChanged &&
      tx === this.lastShadowFocusX &&
      tz === this.lastShadowFocusZ &&
      Math.abs(ty - this.sunLightTarget.position.y) < 1.5
    ) {
      return;
    }
    this.lastShadowFocusX = tx;
    this.lastShadowFocusZ = tz;
    this.sunLightTarget.position.set(tx, ty, tz);
    this.sunLight.position.set(tx + 4.5, ty + (inStreetMode ? 11.5 : 8.2), tz + 3.8);
    if (modeChanged) {
      this.lastShadowMode = mode;
      const extent = inStreetMode ? 16 : 9.5;
      this.sunLight.shadow.camera.left = -extent;
      this.sunLight.shadow.camera.right = extent;
      this.sunLight.shadow.camera.top = extent;
      this.sunLight.shadow.camera.bottom = -extent;
      this.sunLight.shadow.camera.far = inStreetMode ? 44 : 38;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }
  }

  private enableShadows(obj: THREE.Object3D) {
    if (this.isSoftwareGl) return;
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh && !(child.material instanceof THREE.MeshBasicMaterial)) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  private registerClickable(obj: THREE.Object3D, action: ClickAction) {
    obj.userData.clickAction = action;
    obj.traverse((child) => {
      child.userData.clickAction = action;
    });
    if (!this.clickables.includes(obj)) {
      this.clickables.push(obj);
    }
  }

  private unregisterClickable(obj: THREE.Object3D) {
    delete obj.userData.clickAction;
    obj.traverse((child) => {
      delete child.userData.clickAction;
    });
    const idx = this.clickables.indexOf(obj);
    if (idx !== -1) {
      this.clickables.splice(idx, 1);
    }
  }

  private registerAnchor(id: string, x: number, y: number, z: number) {
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    this.scene.add(obj);
    this.labelAnchors.set(id, obj);
  }

  private buildShopAndStreet() {
    const woodTex = makeWoodTexture('#a87344', '#7e5028', this.maxAniso);
    woodTex.repeat.set(3, 1);
    const woodBump = makeWoodBumpTexture(this.maxAniso);
    woodBump.repeat.set(3, 1);

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      bumpMap: woodBump,
      bumpScale: 0.008,
      roughness: 0.65,
      metalness: 0.05,
    });

    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x4a2917,
      bumpMap: woodBump,
      bumpScale: 0.006,
      roughness: 0.72,
    });

    // 1. Lower Workbench Counter (spacious depth forward, leaves clean left alcove for LPG cylinder)
    const lowerCounter = new THREE.Mesh(
      new THREE.BoxGeometry(4.56, 0.88, 1.72),
      woodMat
    );
    lowerCounter.position.set(0.38, 0.44, 1.56);
    lowerCounter.receiveShadow = !this.isSoftwareGl;
    this.scene.add(lowerCounter);

    const courtyardGround = new THREE.Mesh(
      new THREE.PlaneGeometry(132, 62.5),
      new THREE.MeshStandardMaterial({ color: 0x4b433b, roughness: 0.94 })
    );
    courtyardGround.rotation.x = -Math.PI / 2;
    courtyardGround.position.set(0, -0.095, 17.75);
    this.scene.add(courtyardGround);

    const shopFloor = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.08, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 })
    );
    shopFloor.position.set(0, -0.04, 1.45);
    this.scene.add(shopFloor);

    // 2. Slimmer Upper Customer Serving Counter (keeps entire lower workbench & gas stove 100% uncovered)
    const upperCounterTop = new THREE.Mesh(
      new THREE.BoxGeometry(5.1, 0.09, 0.44),
      woodMat
    );
    upperCounterTop.position.set(0, 1.12, 0.54);
    upperCounterTop.castShadow = !this.isSoftwareGl;
    upperCounterTop.receiveShadow = !this.isSoftwareGl;
    this.scene.add(upperCounterTop);

    const counterTrim = new THREE.Mesh(
      new THREE.BoxGeometry(5.14, 0.035, 0.46),
      darkWoodMat
    );
    counterTrim.position.set(0, 1.06, 0.54);
    this.scene.add(counterTrim);

    const upperCounterFront = new THREE.Mesh(
      new THREE.BoxGeometry(4.9, 1.08, 0.34),
      darkWoodMat
    );
    upperCounterFront.position.set(0, 0.54, 0.54);
    this.scene.add(upperCounterFront);

    // 3. Left & Right Carved Shop Pillars + Capitals + Header Beam
    [-2.35, 2.35].forEach((px) => {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 3.25, 0.6),
        darkWoodMat
      );
      pillar.position.set(px, 1.62, 0.55);
      this.scene.add(pillar);

      const capital = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.14, 0.68),
        darkWoodMat
      );
      capital.position.set(px, 2.72, 0.55);
      this.scene.add(capital);
    });

    const headerBeam = new THREE.Mesh(
      new THREE.BoxGeometry(5.3, 0.35, 0.65),
      darkWoodMat
    );
    headerBeam.position.set(0, 2.95, 0.55);
    this.scene.add(headerBeam);

    // Full 3-Story Newari Heritage Khaja Ghar House & Flanking Heritage Shops on Both Sides
    this.khajaHouse = createKhajaGharHouse(this.maxAniso, this.isSoftwareGl);
    this.scene.add(this.khajaHouse.group);
    this.sideShops = createSideHeritageShops(this.maxAniso, this.isSoftwareGl);
    this.scene.add(this.sideShops.group);

    const lampCord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.48, 8),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 })
    );
    lampCord.position.set(-0.2, 2.72, 1.15);
    this.scene.add(lampCord);

    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.1, 18, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.28,
        metalness: 0.85,
        side: THREE.DoubleSide,
      })
    );
    lampShade.position.set(-0.2, 2.48, 1.15);
    this.scene.add(lampShade);

    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xffb454,
        emissiveIntensity: 3.2,
      })
    );
    lampBulb.position.set(-0.2, 2.43, 1.15);
    this.scene.add(lampBulb);

    // 4. Left Pillar Calendar (मंसिर २०८३)
    const calTex = makeCalendarTexture(this.maxAniso);
    const calendar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.54),
      new THREE.MeshBasicMaterial({ map: calTex })
    );
    calendar.position.set(-2.02, 1.98, 0.88);
    calendar.rotation.y = 0.25;
    this.scene.add(calendar);

    // 5. Right Pillar Hanging Price Chalkboard (नेवारी खाजा मेनु)
    this.menuBoardTex = makeMenuBoardTexture(
      ['chiura_choila', 'bara', 'aalu_tama'],
      1,
      0,
      this.maxAniso
    );
    const menuFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 1.0, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.78 })
    );
    menuFrame.position.set(1.75, 1.94, 0.76);
    menuFrame.rotation.y = -0.22;
    this.scene.add(menuFrame);

    this.menuBoardMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.94),
      new THREE.MeshBasicMaterial({ map: this.menuBoardTex })
    );
    this.menuBoardMesh.position.set(1.746, 1.94, 0.778);
    this.menuBoardMesh.rotation.y = -0.22;
    this.scene.add(this.menuBoardMesh);

    // 6. Upper Counter Side Jars & QR Standee
    const leftJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.1, 0.22, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        roughness: 0.35,
        transparent: true,
        opacity: 0.88,
      })
    );
    leftJar.position.set(-1.95, 1.28, 0.56);
    this.scene.add(leftJar);
    const leftLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
    );
    leftLid.position.set(-1.95, 1.4, 0.56);
    this.scene.add(leftLid);

    const rightJar = leftJar.clone();
    rightJar.material = new THREE.MeshStandardMaterial({
      color: 0xfdba74,
      roughness: 0.35,
      transparent: true,
      opacity: 0.88,
    });
    rightJar.position.set(1.98, 1.28, 0.56);
    this.scene.add(rightJar);
    const rightLid = leftLid.clone();
    rightLid.position.set(1.98, 1.4, 0.56);
    this.scene.add(rightLid);

    const qr = createQRStandee(this.maxAniso);
    qr.position.set(1.52, 1.165, 0.55);
    qr.rotation.y = -0.25;
    this.scene.add(qr);

    // 7. Kathmandu Stone-Paved Sidewalks & Wide Valley-Spanning Boulevard Road
    const pavementTex = makeStonePavementTexture(this.maxAniso);
    pavementTex.repeat.set(1, 1);
    this.pavementMat = new THREE.MeshStandardMaterial({
      map: pavementTex,
      roughness: 0.88,
    });
    const addSidewalkSpan = (xStart: number, xEnd: number, y: number, h: number, z: number, d: number) => {
      const len = xEnd - xStart;
      const geo = new THREE.BoxGeometry(len, h, d);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, uv.getX(i) * (len / 3.2));
      }
      const mesh = new THREE.Mesh(geo, this.pavementMat!);
      mesh.position.set((xStart + xEnd) * 0.5, y, z);
      mesh.receiveShadow = !this.isSoftwareGl;
      this.scene.add(mesh);
    };

    const nearSpans: [number, number][] = [
      [-53.5, -49.4],
      [-42.6, -25.4],
      [-18.6, 18.6],
      [25.4, 42.6],
      [49.4, 53.5],
    ];
    for (const [xs, xe] of nearSpans) {
      addSidewalkSpan(xs, xe, -0.05, 0.1, -0.45, 2.1);
    }

    const roadTex = makeRoadTexture(this.maxAniso);
    roadTex.repeat.set(107 / 8, 1);
    this.roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9, metalness: 0.08 });
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(107, 7.2),
      this.roadMat
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.02, -5.1);
    road.receiveShadow = !this.isSoftwareGl;
    this.scene.add(road);

    const curbMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
    for (const [xs, xe] of nearSpans) {
      const curbNear = new THREE.Mesh(new THREE.BoxGeometry(xe - xs, 0.06, 0.18), curbMat);
      curbNear.position.set((xs + xe) * 0.5, 0.0, -1.48);
      this.scene.add(curbNear);
    }

    const farSpans: [number, number][] = [
      [-53.5, -49.4],
      [-42.6, 42.6],
      [49.4, 53.5],
    ];
    for (const [xs, xe] of farSpans) {
      const curbFar = new THREE.Mesh(new THREE.BoxGeometry(xe - xs, 0.06, 0.18), curbMat);
      curbFar.position.set((xs + xe) * 0.5, 0.0, -8.72);
      this.scene.add(curbFar);
      addSidewalkSpan(xs, xe, 0.04, 0.14, -9.8, 2.2);
    }

    // 8. Opposite Kathmandu Brick Buildings with Carved Ankhijhya Windows & Sloped Roofs
    const winTex = makeNewariWindowTexture(this.maxAniso);
    const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.52 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x3b1808, roughness: 0.76 });

    const buildings: {
      x: number;
      w: number;
      h: number;
      brickHex: string;
      sign: string;
      signBg: string;
      signFg: string;
    }[] = [
      {
        x: -8.9,
        w: 4.2,
        h: 4.2,
        brickHex: '#b45309',
        sign: 'नेपाल डेरी',
        signBg: '#1d4ed8',
        signFg: '#ffffff',
      },
      {
        x: -3.9,
        w: 4.4,
        h: 4.5,
        brickHex: '#9a3412',
        sign: 'मम पसल',
        signBg: '#f59e0b',
        signFg: '#1c1512',
      },
      {
        x: 4.1,
        w: 4.4,
        h: 4.3,
        brickHex: '#7c2d12',
        sign: 'किराना स्टोर',
        signBg: '#15803d',
        signFg: '#fef08a',
      },
      {
        x: 9.1,
        w: 4.2,
        h: 4.4,
        brickHex: '#881337',
        sign: 'मिठाई भण्डार',
        signBg: '#b91c1c',
        signFg: '#ffffff',
      },
    ];

    buildings.forEach((b) => {
      const brickTex = makeBrickWallTexture(b.brickHex, '#c7b8a1', this.maxAniso);
      brickTex.repeat.set(2, 2);
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, 2.5),
        new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.86 })
      );
      bldg.position.set(b.x, b.h / 2, -12.0);
      this.scene.add(bldg);

      // Flush rectangular sloped Jhingati tiled roof with overhanging eaves & ridge finial
      const roof = createRectangularJhingatiRoof(
        b.w,
        2.5,
        1.05,
        roofMat,
        roofTrimMat,
        this.maxAniso
      );
      roof.position.set(b.x, b.h, -12.0);
      this.scene.add(roof);

      // Corrugated steel shutter door
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.55, 1.75, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.45 })
      );
      shutter.position.set(b.x, 0.92, -10.72);
      this.scene.add(shutter);

      // Carved Newari Ankhijhya windows
      [-1.15, 1.15].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.78, 0.08), winMat);
        win.position.set(b.x + wx, 2.82, -10.72);
        this.scene.add(win);
      });

      // Signboard
      const signTex = makeSignTexture(b.sign, b.signBg, b.signFg, this.maxAniso);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(b.w * 0.72, 0.52),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(b.x, 2.12, -10.7);
      this.scene.add(sign);
    });

    // 9. Iconic Kathmandu Roadside Electric Utility Poles & Sagging Wires
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.75, metalness: 0.35 });
    const poleXs = [-40.5, -26.5, -5.2, 5.2, 26.5, 40.5];
    poleXs.forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 10), poleMat);
      pole.position.set(px, 2.5, -9.1);
      this.scene.add(pole);

      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), poleMat);
      crossArm.position.set(px, 4.65, -9.1);
      this.scene.add(crossArm);
    });

    const wireMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
    [4.6, 4.45].forEach((wy, idx) => {
      const zWire = -9.1 + idx * 0.12;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < poleXs.length; i++) {
        pts.push(new THREE.Vector3(poleXs[i], wy, zWire));
        if (i < poleXs.length - 1) {
          pts.push(new THREE.Vector3((poleXs[i] + poleXs[i + 1]) * 0.5, wy - 0.34, zWire));
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.012, 4, false), wireMat);
      this.scene.add(wire);
    });

    // 10. Realistic 3D Trees & Blooming Flower Beds flanking left & right sides of the Khaja Ghar
    const treeSpecs: {
      x: number;
      y: number;
      z: number;
      scale: number;
      variant: 'peepal' | 'blossom';
      withPlanter: boolean;
      rotY: number;
    }[] = [
      { x: -4.4, y: 0, z: -0.32, scale: 0.88, variant: 'peepal', withPlanter: true, rotY: 0.4 },
      { x: 4.4, y: 0, z: -0.32, scale: 0.9, variant: 'blossom', withPlanter: true, rotY: 2.1 },
      { x: -4.45, y: -0.09, z: 1.85, scale: 0.96, variant: 'blossom', withPlanter: false, rotY: 1.2 },
      { x: 4.45, y: -0.09, z: 1.85, scale: 0.95, variant: 'peepal', withPlanter: false, rotY: 3.6 },
      { x: -6.15, y: 0.11, z: -9.25, scale: 1.05, variant: 'peepal', withPlanter: true, rotY: 0.9 },
      { x: 6.15, y: 0.11, z: -9.25, scale: 1.08, variant: 'blossom', withPlanter: true, rotY: 2.8 },
    ];

    treeSpecs.forEach((spec, idx) => {
      const { group: treeGroup, canopyGroup } = createRealisticTree(
        spec.variant,
        spec.withPlanter,
        this.maxAniso
      );
      treeGroup.position.set(spec.x, spec.y, spec.z);
      treeGroup.rotation.y = spec.rotY;
      treeGroup.scale.setScalar(spec.scale);
      this.enableShadows(treeGroup);
      this.scene.add(treeGroup);
      this.foliageSwayItems.push({ obj: canopyGroup, phase: idx * 1.15, amp: 0.022 });
    });

    const flowerSpecs: {
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      style: 'marigold' | 'mixed';
    }[] = [
      { x: -3.48, y: 0, z: 0.12, rotY: 0.18, scale: 1.05, style: 'marigold' },
      { x: 3.48, y: 0, z: 0.12, rotY: -0.18, scale: 1.05, style: 'marigold' },
      { x: -3.56, y: 0, z: 1.08, rotY: 0.55, scale: 1.0, style: 'mixed' },
      { x: 3.56, y: 0, z: 1.08, rotY: -0.55, scale: 1.0, style: 'mixed' },
      { x: -2.75, y: 0, z: -1.16, rotY: 0.08, scale: 0.96, style: 'mixed' },
      { x: 2.75, y: 0, z: -1.16, rotY: -0.08, scale: 0.96, style: 'marigold' },
    ];

    flowerSpecs.forEach((spec, idx) => {
      const { group: flowerBed, flowerTops } = createBloomingFlowerBed(spec.style, this.maxAniso);
      flowerBed.position.set(spec.x, spec.y, spec.z);
      flowerBed.rotation.y = spec.rotY;
      flowerBed.scale.setScalar(spec.scale);
      this.enableShadows(flowerBed);
      this.scene.add(flowerBed);
      flowerTops.forEach((top, j) => {
        this.foliageSwayItems.push({ obj: top, phase: idx * 0.9 + j * 0.6, amp: 0.045 });
      });
    });
  }

  private buildWorkbenchProps() {
    const benchY = 0.88;
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const addTouchHitbox = (
      parent: THREE.Object3D,
      radius: number,
      height: number,
      yOffset = 0.08
    ) => {
      const box = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 10), hitMat);
      box.position.y = yOffset;
      parent.add(box);
    };

    // 1. Primary 3D Gas Stove (brought forward cleanly clear of upper counter + open breathing room around it)
    this.stoveRig = createStoveAndTawa(this.isSoftwareGl);
    this.stoveRig.group.position.set(-1.46, benchY, 1.08);
    // Start Bhadha resting cleanly beside the gas stove until clicked
    this.stoveRig.panGroup.position.set(0.60, 0.014, 0);
    this.scene.add(this.stoveRig.group);

    // Heat-resistant wooden/brass Bhadha resting pad at (-0.86, benchY, 1.08)
    const bhadhaPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.19, 0.014, 24),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 })
    );
    bhadhaPad.position.set(-0.86, benchY + 0.007, 1.08);
    this.scene.add(bhadhaPad);
    const padRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.175, 0.007, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.75 })
    );
    padRim.rotation.x = Math.PI / 2;
    padRim.position.set(-0.86, benchY + 0.015, 1.08);
    this.scene.add(padRim);

    addTouchHitbox(this.stoveRig.knob, 0.12, 0.14, 0.02);
    addTouchHitbox(this.stoveRig.panGroup, 0.22, 0.16, 0.04);
    this.registerClickable(this.stoveRig.knob, { type: 'toggle_flame' });
    this.registerClickable(this.stoveRig.panGroup, { type: 'place_pan' });
    this.registerAnchor('flame', -1.32, benchY + 0.02, 1.32);
    this.registerAnchor('station_0', -1.46, benchY + 0.34, 1.08);
    this.registerAnchor('bhadha_stand', -0.86, benchY + 0.02, 1.28);

    // 2. Second Prep Area (Carved Teak & Brass Prep Board with stacked Sal-leaf Tapari plates)
    const boardFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.022, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.56 })
    );
    boardFrame.position.set(-0.18, benchY + 0.011, 1.04);
    this.scene.add(boardFrame);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.31, 0.008, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.86 })
    );
    board.position.set(-0.18, benchY + 0.024, 1.04);
    this.scene.add(board);

    this.boardStackGroup = new THREE.Group();
    this.boardStackGroup.position.set(-0.18, benchY, 1.04);
    for (let s = 0; s < 3; s++) {
      const tapari = createSculptedDesignedPlate('tapari_leaf', 0.114, 0.021, this.maxAniso);
      tapari.position.y = 0.028 + s * 0.013;
      tapari.rotation.y = s * 0.48;
      this.boardStackGroup.add(tapari);
    }
    this.boardContentsGroup = new THREE.Group();
    this.boardContentsGroup.position.y = 0.068;
    this.boardStackGroup.add(this.boardContentsGroup);
    addTouchHitbox(this.boardStackGroup, 0.21, 0.16, 0.06);
    this.scene.add(this.boardStackGroup);
    this.registerClickable(boardFrame, { type: 'station', index: 1 });
    this.registerClickable(board, { type: 'station', index: 1 });
    this.registerClickable(this.boardStackGroup, { type: 'station', index: 1 });
    this.registerAnchor('station_1', -0.18, benchY + 0.26, 1.04);

    // Extra stoves (3 & 4) hidden until bought in Bazaar Shop
    const extra1 = createStoveAndTawa(this.isSoftwareGl);
    extra1.group.scale.setScalar(0.76);
    extra1.group.position.set(-0.18, benchY, 1.04);
    extra1.group.visible = false;
    this.scene.add(extra1.group);
    this.registerClickable(extra1.panGroup, { type: 'station', index: 1 });
    this.extraStoves.push(extra1);

    const extra2 = createStoveAndTawa(this.isSoftwareGl);
    extra2.group.scale.setScalar(0.72);
    extra2.group.position.set(-1.58, benchY, 1.72);
    extra2.group.visible = false;
    this.scene.add(extra2.group);
    this.registerClickable(extra2.panGroup, { type: 'station', index: 2 });
    this.registerAnchor('station_2', -1.58, benchY + 0.3, 1.72);
    this.extraStoves.push(extra2);

    // 3. Ingredient Jars / Bowls arranged neatly in 2 brick-staggered spacious rows clear of stove, board & serving tray
    const ingPositions: { x: number; z: number; row: 1 | 2 }[] = [
      { x: -0.92, z: 1.44, row: 1 }, // chiura (row 1)
      { x: -0.54, z: 1.44, row: 1 }, // choila_meat (row 1)
      { x: -0.16, z: 1.44, row: 1 }, // mustard_achar (row 1)
      { x: -0.73, z: 1.84, row: 2 }, // lentil_batter (row 2)
      { x: -0.35, z: 1.84, row: 2 }, // egg (row 2)
      { x: 0.03, z: 1.84, row: 2 },  // aalu_tama_mix (row 2)
      { x: 0.41, z: 1.84, row: 2 },  // tama_masala (row 2)
      { x: 0.22, z: 1.44, row: 1 },  // yomari_dough (row 1, unlocks Lv2)
      { x: 0.60, z: 1.44, row: 1 },  // rice_batter (row 1, unlocks Lv3)
      { x: 0.79, z: 1.84, row: 2 },  // kataro_curd (row 2, unlocks Lv4)
      { x: 0.98, z: 1.44, row: 1 },  // salicha_cup (row 1, unlocks Lv5)
      { x: 1.17, z: 1.84, row: 2 },  // aila_pour (row 2, unlocks Lv5)
    ];

    INGREDIENTS.forEach((ing, idx) => {
      const slot = ingPositions[idx] ?? {
        x: -0.92 + (idx % 6) * 0.38,
        z: 1.84,
        row: 2 as const,
      };
      const prop = createIngredientProp(
        ing.id,
        ing.nepaliName,
        ing.color,
        ing.bowlColor,
        this.maxAniso
      );
      prop.position.set(slot.x, benchY, slot.z);
      addTouchHitbox(prop, 0.17, 0.2, 0.08);
      this.enableShadows(prop);
      this.scene.add(prop);
      this.ingredientProps.set(ing.id, prop);
      this.registerClickable(prop, { type: 'ingredient', id: ing.id });
      // Anchor Row 1 labels cleanly above bowls, Row 2 labels cleanly below bowls
      if (slot.row === 1) {
        this.registerAnchor(`ing_${ing.id}`, slot.x, benchY + 0.19, slot.z - 0.07);
      } else {
        this.registerAnchor(`ing_${ing.id}`, slot.x, benchY + 0.01, slot.z + 0.13);
      }
    });

    // Red Nepal Gas LPG Cylinder on raised alcove stand beside stove + orange LPG supply hose
    const cylStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.195, 0.52, 20),
      new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.78 })
    );
    cylStand.position.set(-2.08, 0.26, 1.24);
    this.enableShadows(cylStand);
    this.scene.add(cylStand);

    const cylinder = createGasCylinderMesh(this.maxAniso);
    cylinder.position.set(-2.08, 0.52, 1.24);
    this.enableShadows(cylinder);
    this.scene.add(cylinder);

    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.01, 1.038, 1.24),
      new THREE.Vector3(-1.88, 0.965, 1.18),
      new THREE.Vector3(-1.74, 0.916, 1.13),
      new THREE.Vector3(-1.62, 0.925, 1.16),
    ]);
    const gasHose = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 20, 0.0085, 8, false),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.08 })
    );
    this.enableShadows(gasHose);
    this.scene.add(gasHose);

    // 4. Right-Center Ready Serving Plate / Tray
    this.trayGroup = createServingTray(this.maxAniso);
    this.trayGroup.position.set(1.82, benchY, 1.76);
    const trayHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.50), hitMat);
    trayHitbox.position.y = 0.06;
    this.trayGroup.add(trayHitbox);
    this.enableShadows(this.trayGroup);
    this.scene.add(this.trayGroup);
    this.registerClickable(this.trayGroup, { type: 'tray_serve' });
    this.registerAnchor('tray', 1.82, benchY + 0.16, 1.46);
    this.registerAnchor('tray_plate', 1.82, benchY + 0.08, 1.76);

    // 5. Right Side: Wooden Galla, Red Khata Book, Vintage Radio, Dustbin, Washing Bucket (neatly spaced)
    this.gallaRig = createGallaBox();
    this.gallaRig.group.position.set(0.48, benchY, 1.04);
    addTouchHitbox(this.gallaRig.group, 0.24, 0.2, 0.09);
    this.enableShadows(this.gallaRig.group);
    this.scene.add(this.gallaRig.group);
    this.registerClickable(this.gallaRig.group, { type: 'galla' });
    this.registerAnchor('galla', 0.48, benchY + 0.02, 1.20);

    const khata = createKhataBook(this.maxAniso);
    khata.position.set(1.06, benchY, 1.04);
    khata.rotation.y = -0.15;
    addTouchHitbox(khata, 0.2, 0.14, 0.05);
    this.enableShadows(khata);
    this.scene.add(khata);
    this.registerClickable(khata, { type: 'khata' });
    this.registerAnchor('khata', 1.06, benchY + 0.02, 1.20);

    const radio = createVintageRadio();
    radio.position.set(1.66, benchY, 1.04);
    radio.rotation.y = -0.25;
    radio.traverse((child) => {
      if (
        child instanceof THREE.Mesh &&
        child.material instanceof THREE.MeshStandardMaterial &&
        child.material.emissive.getHex() === 0xfde68a
      ) {
        this.radioDialMat = child.material;
      }
    });
    addTouchHitbox(radio, 0.22, 0.24, 0.1);
    this.enableShadows(radio);
    this.scene.add(radio);
    this.registerClickable(radio, { type: 'radio' });
    this.registerAnchor('radio', 1.66, benchY + 0.02, 1.20);

    const dustbin = createDustbin();
    dustbin.position.set(2.34, benchY, 1.08);
    addTouchHitbox(dustbin, 0.2, 0.26, 0.11);
    this.enableShadows(dustbin);
    this.scene.add(dustbin);
    this.registerClickable(dustbin, { type: 'dustbin' });
    this.registerAnchor('dustbin', 2.34, benchY + 0.02, 1.22);

    const bucket = createWashingBucket();
    bucket.position.set(2.36, benchY, 1.48);
    addTouchHitbox(bucket, 0.2, 0.24, 0.1);
    this.enableShadows(bucket);
    this.scene.add(bucket);
    this.registerClickable(bucket, { type: 'bucket' });
    this.registerAnchor('bucket', 2.36, benchY + 0.02, 1.60);

    // 6. Rising cooking steam wisps above main gas stove
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    for (let s = 0; s < 4; s++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), steamMat);
      puff.position.set(-1.46 + (s - 1.5) * 0.035, benchY + 0.26 + s * 0.08, 1.08);
      puff.visible = false;
      this.scene.add(puff);
      this.steamPuffs.push(puff);
    }
  }

  private buildDecorGroups() {
    // Marigold Garlands
    const marigold = createMarigoldGarlandMesh();
    marigold.visible = false;
    this.scene.add(marigold);
    this.decorGroups.marigold_garland = marigold;

    // Brass Sukunda Oil Lamps on upper counter corners
    const lamps = new THREE.Group();
    const lampL = createSukundaLampMesh();
    lampL.position.set(-1.62, 1.165, 0.56);
    const lampR = createSukundaLampMesh();
    lampR.position.set(1.18, 1.165, 0.56);
    lamps.add(lampL, lampR);
    lamps.visible = false;
    this.scene.add(lamps);
    this.decorGroups.sukunda_lamps = lamps;

    // Tihar Lights & Dhaka Valance
    const tihar = new THREE.Group();
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.16, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 })
    );
    cloth.position.set(0, 2.52, 0.56);
    tihar.add(cloth);
    for (let i = 0; i < 16; i++) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 6, 6),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: i % 2 === 0 ? 0xf59e0b : 0xef4444,
          emissiveIntensity: 2.2,
        })
      );
      bulb.position.set(-2.1 + i * 0.28, 2.42, 0.6);
      tihar.add(bulb);
    }
    tihar.visible = false;
    this.scene.add(tihar);
    this.decorGroups.dhaka_tihar = tihar;

    // Sukul & Falcha Bench outside on sidewalk
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.08, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x7c4627, roughness: 0.8 })
    );
    seat.position.set(-1.3, 0.42, -0.35);
    bench.add(seat);
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.02, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 })
    );
    mat.position.set(-1.3, 0.47, -0.35);
    bench.add(mat);
    bench.visible = false;
    this.scene.add(bench);
    this.decorGroups.sukul_falcha = bench;
  }

  private buildStreetTraffic() {
    // Animated street dog walking along background sidewalk, sitting & barking
    this.dogRig = createStreetDog();
    this.dogRig.group.position.set(this.dogState.x, 0.11, -8.92);
    this.dogRig.group.rotation.y = 0;
    this.dogRig.group.scale.setScalar(1.32);
    this.enableShadows(this.dogRig.group);
    this.registerClickable(this.dogRig.group, { type: 'dog' });
    this.scene.add(this.dogRig.group);

    // Subtle roadside stray dog & alley cat wandering near Khaja Ghar shopfront
    this.strayAnimals = createStrayAnimalsSystem(this.isSoftwareGl);
    this.registerClickable(this.strayAnimals.dogGroup, { type: 'stray_dog' });
    this.registerClickable(this.strayAnimals.catGroup, { type: 'stray_cat' });
    this.scene.add(this.strayAnimals.group);

    // Detailed Scooter, Sajha Bus, Safa Tempo & Motorbike across the wide 4-lane boulevard
    const scooter = createVehicleMesh('scooter', this.maxAniso);
    scooter.position.set(-7.5, 0, -2.45);
    this.enableShadows(scooter);
    this.scene.add(scooter);
    this.trafficPool.push({ group: scooter, x: -7.5, z: -2.45, speed: 2.45 });

    const bus = createVehicleMesh('sajha_bus', this.maxAniso);
    bus.position.set(14.0, 0, -6.45);
    bus.rotation.y = Math.PI;
    this.enableShadows(bus);
    this.scene.add(bus);
    this.trafficPool.push({ group: bus, x: 14.0, z: -6.45, speed: -2.1 });

    const tempo = createVehicleMesh('safa_tempo', this.maxAniso);
    tempo.position.set(-18.0, 0, -3.95);
    this.enableShadows(tempo);
    this.scene.add(tempo);
    this.trafficPool.push({ group: tempo, x: -18.0, z: -3.95, speed: 3.05 });

    const motorbike = createVehicleMesh('motorbike', this.maxAniso);
    motorbike.position.set(5.5, 0, -7.55);
    motorbike.rotation.y = Math.PI;
    this.enableShadows(motorbike);
    this.scene.add(motorbike);
    this.trafficPool.push({ group: motorbike, x: 5.5, z: -7.55, speed: -2.75 });

    const khajaCar = createVehicleMesh('car', this.maxAniso);
    khajaCar.position.set(-28.5, 0, -3.45);
    this.enableShadows(khajaCar);
    this.scene.add(khajaCar);
    this.trafficPool.push({ group: khajaCar, x: -28.5, z: -3.45, speed: 3.45 });

    // Background sidewalk pedestrians strolling past the opposite shops
    const walkerSpecs: {
      archetype: CustomerArchetypeId;
      x: number;
      z: number;
      speed: number;
      scale: number;
      phase: number;
    }[] = [
      { archetype: 'college_didi', x: -3.2, z: -9.32, speed: 1.08, scale: 0.96, phase: 0.4 },
      { archetype: 'sarangi_artist', x: 1.8, z: -9.78, speed: -0.98, scale: 1.0, phase: 1.9 },
      { archetype: 'doctor_didi', x: -10.4, z: -9.36, speed: 1.24, scale: 0.98, phase: 3.1 },
      { archetype: 'mountain_trekker', x: 7.8, z: -9.82, speed: -1.14, scale: 0.97, phase: 4.5 },
      { archetype: 'festive_aama', x: 13.6, z: -9.38, speed: -0.92, scale: 0.97, phase: 2.3 },
    ];

    for (const spec of walkerSpecs) {
      const rig = createCustomerMesh(spec.archetype, this.maxAniso);
      rig.group.position.set(spec.x, 0.11, spec.z);
      rig.group.rotation.y = spec.speed >= 0 ? Math.PI / 2 : -Math.PI / 2;
      rig.group.scale.setScalar(spec.scale);
      this.enableShadows(rig.group);
      this.scene.add(rig.group);
      this.pedestrianPool.push({
        rig,
        x: spec.x,
        z: spec.z,
        speed: spec.speed,
        stridePhase: spec.phase,
      });
    }

    // Initialize Vice-City Protagonist & Street Sandbox (vehicle hijack, driving, brawling)
    this.streetSandbox = new StreetSandbox(
      this.scene,
      this.trafficPool,
      this.pedestrianPool,
      this.maxAniso,
      this.isSoftwareGl,
      {
        onCashEarned: (amount, reason) => {
          this.onStreetCashEarned?.(amount, reason);
        },
        onHudUpdate: (snap) => {
          this.onStreetHudUpdate?.(snap);
        },
      }
    );

    for (const entry of this.streetSandbox.getVehicleClickEntries()) {
      this.registerClickable(entry.group, {
        type: 'street_vehicle',
        vehicleId: entry.vehicleId,
      });
    }
    this.streetSandbox.applyPerformanceSettings(
      this.activeCrowdDensity,
      this.steeringSensitivity
    );
  }

  public triggerStirBurst(stationIndex = 0) {
    if (stationIndex >= 0 && stationIndex < this.stirBurstTimers.length) {
      this.stirBurstTimers[stationIndex] = 0.55;
    }
  }

  public syncState(data: EngineSceneSync) {
    this.latestSync = data;
    if (data.weather) {
      this.targetWeather = data.weather;
    }
    if (!this.sceneBuilt) {
      this.pendingSync = data;
      return;
    }

    if (this.radioDialMat) {
      this.radioDialMat.emissiveIntensity = data.radioOn === false ? 0.06 : 0.75;
    }

    // 1. Update Stove Flame, Bhadha Position & Extra Stoves
    this.stoveRig.flameRing.visible = data.flameOn;
    this.stoveRig.knob.rotation.z = data.flameOn ? Math.PI / 3 : 0;

    if (this.panOnStove !== data.panOnStove) {
      this.panOnStove = data.panOnStove;
      const panAction: ClickAction = data.panOnStove
        ? { type: 'station', index: 0 }
        : { type: 'place_pan' };
      this.stoveRig.panGroup.userData.clickAction = panAction;
      this.stoveRig.panGroup.traverse((child) => {
        child.userData.clickAction = panAction;
      });
    }

    this.stoveRig.oilRing.visible = data.flameOn && data.panOnStove;
    if (this.extraStoves[0]) {
      this.extraStoves[0].oilRing.visible =
        this.extraStoves[0].group.visible && data.flameOn;
    }
    if (this.extraStoves[1]) {
      this.extraStoves[1].oilRing.visible =
        this.extraStoves[1].group.visible && data.flameOn;
    }

    // Update visible unlocked ingredients
    INGREDIENTS.forEach((ing) => {
      const prop = this.ingredientProps.get(ing.id);
      if (prop) {
        prop.visible =
          !ing.unlockWithDish || data.unlockedDishes.includes(ing.unlockWithDish);
      }
    });

    // Update extra stoves visibility
    const has3rd = data.ownedEquipment.includes('extra_stove_3');
    const has4th = data.ownedEquipment.includes('extra_stove_4');
    if (this.boardStackGroup) {
      this.boardStackGroup.visible = !has3rd;
    }
    if (this.extraStoves[0]) {
      this.extraStoves[0].group.visible = has3rd;
      this.extraStoves[0].flameRing.visible = has3rd && data.flameOn;
      this.extraStoves[0].knob.rotation.z = data.flameOn ? Math.PI / 3 : 0;
    }
    if (this.extraStoves[1]) {
      this.extraStoves[1].group.visible = has4th;
      this.extraStoves[1].flameRing.visible = has4th && data.flameOn;
      this.extraStoves[1].knob.rotation.z = data.flameOn ? Math.PI / 3 : 0;
    }

    // 2. Update Chalkboard Menu Texture if dishes or prices changed
    const menuKey = `${data.unlockedDishes.join(',')}_${data.priceMultiplier}_${data.drinkBonusRs}`;
    if (menuKey !== this.lastMenuKey) {
      this.lastMenuKey = menuKey;
      const oldTex = this.menuBoardTex;
      this.menuBoardTex = makeMenuBoardTexture(
        data.unlockedDishes,
        data.priceMultiplier,
        data.drinkBonusRs,
        this.maxAniso
      );
      (this.menuBoardMesh.material as THREE.MeshBasicMaterial).map = this.menuBoardTex;
      (this.menuBoardMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
      oldTex?.dispose();
    }

    // 3. Update 3D Shop Decorations visibility
    const decorKey = data.ownedDecor.join(',');
    if (decorKey !== this.lastDecorKey) {
      this.lastDecorKey = decorKey;
      (Object.keys(this.decorGroups) as DecorId[]).forEach((dId) => {
        const g = this.decorGroups[dId];
        if (g) g.visible = data.ownedDecor.includes(dId);
      });
    }

    // 4. Update Station Pan & Prep Board Visual Contents
    const st0 = data.stations[0];
    if (st0) {
      this.syncPanContents(this.stoveRig.contentsGroup, st0.targetDishId, st0.addedIngredients);
    }
    const st1 = data.stations[1];
    if (st1) {
      if (has3rd && this.extraStoves[0]) {
        this.syncPanContents(this.extraStoves[0].contentsGroup, st1.targetDishId, st1.addedIngredients);
      } else if (this.boardContentsGroup) {
        this.syncPanContents(this.boardContentsGroup, st1.targetDishId, st1.addedIngredients);
      }
    }
    const st2 = data.stations[2];
    if (st2 && has4th && this.extraStoves[1]) {
      this.syncPanContents(this.extraStoves[1].contentsGroup, st2.targetDishId, st2.addedIngredients);
    }

    // 5. Update Ready Serving Tray 3D Dishes
    const trayIds = new Set(data.readyTray.map((p) => p.id));
    for (const [plateId, mesh] of this.readyPlateMeshes.entries()) {
      if (!trayIds.has(plateId)) {
        this.unregisterClickable(mesh);
        this.trayGroup.remove(mesh);
        this.readyPlateMeshes.delete(plateId);
      }
    }
    const totalPlates = data.readyTray.length;
    data.readyTray.forEach((plate, idx) => {
      let mesh = this.readyPlateMeshes.get(plate.id);
      if (!mesh) {
        mesh = createDishMesh(plate.dishId, this.maxAniso);
        this.registerClickable(mesh, { type: 'ready_plate', plateId: plate.id });
        this.trayGroup.add(mesh);
        this.readyPlateMeshes.set(plate.id, mesh);
      }
      mesh.scale.setScalar(0.72);
      let xOffset = 0;
      let zOffset = 0;
      if (totalPlates === 1) {
        xOffset = 0;
        zOffset = 0;
      } else if (totalPlates === 2) {
        xOffset = idx === 0 ? -0.28 : 0.28;
        zOffset = 0;
      } else if (totalPlates === 3) {
        xOffset = (idx - 1) * 0.30;
        zOffset = 0;
      } else {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        const rowLen = Math.min(3, totalPlates - row * 3);
        xOffset =
          rowLen === 3 ? (col - 1) * 0.30 : rowLen === 2 ? (col === 0 ? -0.26 : 0.26) : 0;
        zOffset = row === 0 ? -0.125 : 0.125;
      }
      mesh.position.set(xOffset, 0.028, zOffset);
    });

    // 6. Update Galla Drawer open state if anyone is paying
    const anyPaying = data.customers.some((c) => c.phase === 'paying');
    this.gallaRig.drawer.position.z = anyPaying ? 0.19 : 0.13;

    // 7. Sync 3D Walking & Counter Customers
    const activeIds = new Set(data.customers.map((c) => c.instanceId));
    for (const [id, entry] of this.customerRigs.entries()) {
      if (!activeIds.has(id)) {
        this.unregisterClickable(entry.rig.group);
        while (entry.cashGroup.children.length > 0) {
          const noteChild = entry.cashGroup.children[0];
          this.unregisterClickable(noteChild);
          entry.cashGroup.remove(noteChild);
        }
        this.scene.remove(entry.rig.group);
        this.scene.remove(entry.counterDishGroup);
        this.scene.remove(entry.cashGroup);
        this.scene.remove(entry.counterAnchor);
        this.scene.remove(entry.cashAnchor);
        this.customerRigs.delete(id);
      }
    }

    const slotWorldX =
      data.maxCustomers >= 4
        ? [-1.50, -0.50, 0.50, 1.50]
        : data.maxCustomers === 3
          ? [-1.28, 0.0, 1.28]
          : data.maxCustomers === 2
            ? [-0.72, 0.72]
            : [0.0];

    for (const c of data.customers) {
      let entry = this.customerRigs.get(c.instanceId);
      if (!entry) {
        const initialMood = this.computeCustomerMood(c);
        const rig = createCustomerMesh(
          c.archetypeId,
          this.maxAniso,
          this.getCustomerFaceTexture(c.archetypeId, initialMood)
        );
        this.enableShadows(rig.group);

        this.registerClickable(rig.group, { type: 'customer', customerId: c.instanceId });
        this.scene.add(rig.group);

        const counterDishGroup = new THREE.Group();
        const cashGroup = new THREE.Group();
        const counterAnchor = new THREE.Object3D();
        const cashAnchor = new THREE.Object3D();
        this.scene.add(counterDishGroup);
        this.scene.add(cashGroup);
        this.scene.add(counterAnchor);
        this.scene.add(cashAnchor);

        entry = {
          rig,
          phase: c.phase,
          lastMood: initialMood,
          counterDishGroup,
          cashGroup,
          counterAnchor,
          cashAnchor,
          lastPaidCount: -1,
          lastServedCount: -1,
        };
        this.customerRigs.set(c.instanceId, entry);
      }

      entry.phase = c.phase;
      const currentMood = this.computeCustomerMood(c);
      if (currentMood !== entry.lastMood) {
        entry.lastMood = currentMood;
        entry.rig.skullMat.map = this.getCustomerFaceTexture(c.archetypeId, currentMood);
        entry.rig.skullMat.needsUpdate = true;
      }

      const targetX = slotWorldX[c.slotIndex] ?? 0;
      entry.counterAnchor.position.set(targetX, 1.34, 0.36);
      entry.cashAnchor.position.set(targetX, 1.24, 0.72);
      const roadX = c.walkX * 4.5;
      const posX =
        c.phase === 'walking_in'
          ? THREE.MathUtils.lerp(roadX, targetX, c.approach)
          : c.phase === 'walking_out'
          ? roadX
          : targetX;
      const posZ =
        c.phase === 'walking_in' || c.phase === 'walking_out'
          ? THREE.MathUtils.lerp(-2.1, -0.05, c.approach)
          : -0.05;

      entry.rig.group.position.set(posX, 0, posZ);

      // Face shopkeeper (+Z) when standing at counter, or direction of travel when walking
      if (c.phase === 'walking_in') {
        entry.rig.group.rotation.y = Math.atan2(targetX - roadX, 2.05) * (1 - c.approach);
      } else if (c.phase === 'walking_out') {
        entry.rig.group.rotation.y = targetX <= 0 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        entry.rig.group.rotation.y = 0;
      }

      // Walking limb swing
      const isWalking = c.phase === 'walking_in' || c.phase === 'walking_out';
      const swing = isWalking ? Math.sin(c.stridePhase) * 0.55 : 0;
      entry.rig.leftLeg.rotation.x = swing;
      entry.rig.rightLeg.rotation.x = -swing;
      entry.rig.leftArm.rotation.x = -swing * 0.7;
      entry.rig.rightArm.rotation.x = swing * 0.7;

      // Show served 3D dishes cleanly spaced in front of the customer on the upper counter
      const servedOrders = c.orders.filter((o) => o.served);
      const servedCount = servedOrders.length;
      if (servedCount !== entry.lastServedCount) {
        entry.lastServedCount = servedCount;
        while (entry.counterDishGroup.children.length > 0) {
          entry.counterDishGroup.remove(entry.counterDishGroup.children[0]);
        }
        servedOrders.forEach((o, i) => {
          const dish3d = createDishMesh(o.dishId, this.maxAniso);
          dish3d.scale.setScalar(0.86);
          const xPos = targetX + (i - (servedOrders.length - 1) / 2) * 0.26;
          dish3d.position.set(xPos, 1.168, 0.54);
          entry!.counterDishGroup.add(dish3d);
        });
      }

      // Show 3D Nepali Rupee Banknotes on upper counter when paying!
      const paidCount = c.phase === 'paying' ? c.paidNotes.length : 0;
      if (paidCount !== entry.lastPaidCount) {
        entry.lastPaidCount = paidCount;
        while (entry.cashGroup.children.length > 0) {
          const noteChild = entry.cashGroup.children[0];
          this.unregisterClickable(noteChild);
          entry.cashGroup.remove(noteChild);
        }
        if (c.phase === 'paying') {
          c.paidNotes.forEach((val, idx) => {
            const note = createBanknoteMesh(val, this.maxAniso);
            note.position.set(
              targetX + (idx - 0.5) * 0.08,
              1.17 + idx * 0.01,
              0.72
            );
            note.rotation.y = (idx - 1) * 0.12;
            this.registerClickable(note, { type: 'customer', customerId: c.instanceId });
            entry!.cashGroup.add(note);
          });
        }
      }
    }
  }

  private getCustomerFaceTexture(
    archetypeId: CustomerArchetypeId,
    mood: PatienceMood
  ): THREE.CanvasTexture {
    const key = `${archetypeId}::${mood}`;
    let tex = this.customerFaceTextures.get(key);
    if (!tex) {
      const cfg = getCustomerFaceConfig(archetypeId);
      tex = makeFaceTexture(
        cfg.skinHex,
        {
          browHex: cfg.browHex,
          mustache: cfg.mustache,
          tika: cfg.tika,
          stubble: cfg.stubble,
          wrinkles: cfg.wrinkles,
          mood,
        },
        this.maxAniso
      );
      this.customerFaceTextures.set(key, tex);
    }
    return tex;
  }

  private computeCustomerMood(c: EngineSceneSync['customers'][number]): PatienceMood {
    if (c.phase === 'walking_out') {
      return c.patienceLeft <= 0 ? 'angry' : 'happy';
    }
    if (c.phase === 'walking_in') {
      return 'happy';
    }
    const ratio = c.maxPatience > 0 ? c.patienceLeft / c.maxPatience : 1;
    if (ratio > 0.6) return 'happy';
    if (ratio > 0.35) return 'calm';
    if (ratio > 0.16) return 'worried';
    return 'angry';
  }

  private getPanFoodTex(key: string): THREE.CanvasTexture {
    let tex = this.panFoodTextures.get(key);
    if (!tex) {
      if (key === 'bump_bara') tex = makeFoodBumpTexture('bara', this.maxAniso);
      else if (key === 'bump_choila') tex = makeFoodBumpTexture('choila', this.maxAniso);
      else if (key === 'bump_chiura') tex = makeFoodBumpTexture('chiura', this.maxAniso);
      else if (key === 'choila') tex = makeFoodTexture('choila', this.maxAniso);
      else if (key === 'bara') tex = makeFoodTexture('bara', this.maxAniso);
      else if (key === 'chatamari') tex = makeFoodTexture('chatamari', this.maxAniso);
      else if (key === 'aalu_tama') tex = makeFoodTexture('aalu_tama', this.maxAniso);
      else if (key === 'dhau') tex = makeFoodTexture('dhau', this.maxAniso);
      else tex = makeFoodTexture('chiura', this.maxAniso);
      this.panFoodTextures.set(key, tex);
    }
    return tex;
  }

  private syncPanContents(
    contentsGroup: THREE.Group,
    dishId: DishId | null,
    addedIngredients: IngredientId[]
  ) {
    const targetCount = dishId ? addedIngredients.length : 0;
    if (contentsGroup.userData.count === targetCount && contentsGroup.userData.dishId === dishId) {
      return;
    }
    contentsGroup.userData.count = targetCount;
    contentsGroup.userData.dishId = dishId;

    while (contentsGroup.children.length > 0) {
      contentsGroup.remove(contentsGroup.children[0]);
    }

    addedIngredients.forEach((ingId, idx) => {
      const def = INGREDIENTS.find((i) => i.id === ingId);
      const color = def ? def.color : '#f59e0b';

      if (ingId === 'egg') {
        const white = new THREE.Mesh(
          new THREE.CylinderGeometry(0.064, 0.068, 0.009, 16),
          new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.55 })
        );
        white.position.y = 0.022;
        contentsGroup.add(white);
        const yolk = new THREE.Mesh(
          new THREE.SphereGeometry(0.024, 12, 10),
          new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.12, clearcoat: 0.95 })
        );
        yolk.scale.set(1, 0.65, 1);
        yolk.position.y = 0.03;
        contentsGroup.add(yolk);
      } else if (ingId === 'lentil_batter' || ingId === 'rice_batter') {
        const isLentil = ingId === 'lentil_batter';
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.112, 0.116, 0.015, 22),
          new THREE.MeshPhysicalMaterial({
            map: this.getPanFoodTex(isLentil ? 'bara' : 'chatamari'),
            bumpMap: this.getPanFoodTex('bump_bara'),
            bumpScale: 0.003,
            roughness: 0.45,
            clearcoat: 0.25,
          })
        );
        disc.position.y = 0.012;
        contentsGroup.add(disc);
      } else if (ingId === 'choila_meat' || ingId === 'aalu_tama_mix') {
        const meatMat = new THREE.MeshPhysicalMaterial({
          map: this.getPanFoodTex(ingId === 'choila_meat' ? 'choila' : 'aalu_tama'),
          bumpMap: this.getPanFoodTex('bump_choila'),
          bumpScale: 0.003,
          roughness: 0.32,
          clearcoat: 0.6,
        });
        for (let k = 0; k < 5; k++) {
          const piece = new THREE.Mesh(new THREE.DodecahedronGeometry(0.022, 1), meatMat);
          piece.scale.set(1.2, 0.72, 0.92);
          const a = (k * Math.PI * 2) / 5 + idx * 0.4;
          piece.position.set(Math.cos(a) * 0.045, 0.018 + idx * 0.01, Math.sin(a) * 0.045);
          contentsGroup.add(piece);
        }
      } else if (ingId === 'chiura') {
        const chiura = new THREE.Mesh(
          new THREE.SphereGeometry(0.072, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
          new THREE.MeshStandardMaterial({
            map: this.getPanFoodTex('chiura'),
            bumpMap: this.getPanFoodTex('bump_chiura'),
            bumpScale: 0.0035,
            roughness: 0.84,
          })
        );
        chiura.position.y = 0.008 + idx * 0.01;
        contentsGroup.add(chiura);
      } else {
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.115 - idx * 0.012, 0.115 - idx * 0.012, 0.016, 18),
          new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.35 })
        );
        mesh.position.y = 0.008 + idx * 0.012;
        contentsGroup.add(mesh);
      }
    });
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;

    const isVisibleInScene = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (!cur.visible) return false;
        if (cur === this.scene) return true;
        cur = cur.parent;
      }
      return false;
    };

    const pickActionAt = (clientX: number, clientY: number): ClickAction | null => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      if (this.isCssRotatedPortrait()) {
        const lx = clientY - rect.top;
        const ly = rect.right - clientX;
        this.pointer.x = (lx / Math.max(1, rect.height)) * 2 - 1;
        this.pointer.y = -(ly / Math.max(1, rect.width)) * 2 + 1;
      } else {
        this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      }

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickables, true);
      const validHit = hits.find(
        (h) => h.object.userData.clickAction && isVisibleInScene(h.object)
      );
      return validHit ? (validHit.object.userData.clickAction as ClickAction) : null;
    };

    const activePointers = new Set<number>();
    const pointerCoords = new Map<number, { x: number; y: number }>();
    let downPointerId: number | null = null;
    let downX = 0;
    let downY = 0;
    let dragged = false;
    let wasMultiTouch = false;

    const handlePointerDown = (e: PointerEvent) => {
      activePointers.add(e.pointerId);
      pointerCoords.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size > 1) {
        wasMultiTouch = true;
        dragged = true;
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) {
        return;
      }
      downPointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      dragged = false;
      wasMultiTouch = false;

      // Immediately preview the touched dish/ingredient name on touch start
      const preview = pickActionAt(e.clientX, e.clientY);
      if (preview) {
        this.onTouchPreview?.(preview);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const prev = pointerCoords.get(e.pointerId);
      if (e.pointerId === downPointerId && !dragged) {
        const dx = e.clientX - downX;
        const dy = e.clientY - downY;
        if (dx * dx + dy * dy > 64) {
          dragged = true;
        }
      }

      if (this.streetSandbox?.getMode() === 'street' && activePointers.has(e.pointerId)) {
        if (pointerCoords.size === 1 && prev && dragged) {
          const dx = this.isCssRotatedPortrait() ? e.clientY - prev.y : e.clientX - prev.x;
          const dy = this.isCssRotatedPortrait() ? -(e.clientX - prev.x) : e.clientY - prev.y;
          this.streetSandbox.orbitCamera(-dx * 0.006, dy * 0.005);
        }
      } else if (this.isCssRotatedPortrait() && activePointers.has(e.pointerId)) {
        if (pointerCoords.size === 2) {
          const otherEntry = Array.from(pointerCoords.entries()).find(
            ([id]) => id !== e.pointerId
          );
          if (prev && otherEntry) {
            const [, other] = otherEntry;
            const prevDist = Math.hypot(prev.x - other.x, prev.y - other.y);
            const currDist = Math.hypot(e.clientX - other.x, e.clientY - other.y);
            if (prevDist > 2 && currDist > 2) {
              this.hasUserMovedCamera = true;
              this.zoomCamera(prevDist / currDist);
            }
          }
        } else if (pointerCoords.size === 1 && prev && dragged) {
          this.hasUserMovedCamera = true;
          const dlx = e.clientY - prev.y;
          const dly = -(e.clientX - prev.x);
          const rotScale = 0.8 * ((2 * Math.PI) / Math.max(200, this.container.clientHeight));
          _vec3.copy(this.camera.position).sub(this.controls.target);
          _spherical.setFromVector3(_vec3);
          _spherical.theta -= dlx * rotScale;
          _spherical.phi = THREE.MathUtils.clamp(
            _spherical.phi - dly * rotScale,
            this.controls.minPolarAngle,
            this.controls.maxPolarAngle
          );
          _vec3.setFromSpherical(_spherical);
          this.camera.position.copy(this.controls.target).add(_vec3);
          this.camera.lookAt(this.controls.target);
        }
      }

      if (pointerCoords.has(e.pointerId)) {
        pointerCoords.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        const hovered = pickActionAt(e.clientX, e.clientY);
        this.onTouchPreview?.(hovered);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (
        e.pointerId === downPointerId &&
        !dragged &&
        !wasMultiTouch &&
        (e.pointerType !== 'mouse' || e.button === 0)
      ) {
        const action = pickActionAt(e.clientX, e.clientY);
        if (action) {
          if (action.type === 'street_vehicle') {
            if (this.streetSandbox?.getMode() === 'street') {
              this.streetSandbox.hijackVehicleById(action.vehicleId);
            }
          } else {
            this.onTouchPreview?.(action);
            this.onAction(action);
          }
        }
      }
      activePointers.delete(e.pointerId);
      pointerCoords.delete(e.pointerId);
      if (e.pointerId === downPointerId) {
        downPointerId = null;
      }
      if (activePointers.size === 0) {
        dragged = false;
        wasMultiTouch = false;
      }
    };

    const handlePointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      pointerCoords.delete(e.pointerId);
      if (e.pointerId === downPointerId) {
        downPointerId = null;
      }
      if (activePointers.size === 0) {
        dragged = false;
        wasMultiTouch = false;
      }
    };

    const handleResize = () => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.renderer.setPixelRatio(this.getEffectivePixelRatio());
      this.applyResponsiveCamera(w, h, !this.hasUserMovedCamera);
      this.renderer.setSize(w, h, true);
      this.projEmitAccum = 1;
      this.lastProjKeysLen = -1;
    };

    const handleControlStart = () => {
      this.hasUserMovedCamera = true;
    };
    this.controls.addEventListener('start', handleControlStart);

    const settleTimers: number[] = [];
    const handleOrientationResize = () => {
      handleResize();
      settleTimers.push(window.setTimeout(handleResize, 150));
      settleTimers.push(window.setTimeout(handleResize, 360));
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            handleResize();
          })
        : null;
    resizeObserver?.observe(this.container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    };

    const handleContextRestored = () => {
      if (this.sceneBuilt && !this.disposed) {
        this.startLoop();
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerCancel);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.screen?.orientation?.addEventListener?.('change', handleOrientationResize);

    this.cleanupListeners = () => {
      this.controls.removeEventListener('start', handleControlStart);
      resizeObserver?.disconnect();
      settleTimers.forEach((id) => window.clearTimeout(id));
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerCancel);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.screen?.orientation?.removeEventListener?.('change', handleOrientationResize);
    };
  }

  private cleanupListeners = () => {};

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

      const inStreetMode = this.streetSandbox?.getMode() === 'street';
      if (!inStreetMode) {
        // Update smooth 360° orbit & zoom controls in Shop mode
        this.controls.update();
      }

      // Update Vice-City Protagonist, traffic vehicles, vehicle hijack/driving & street brawl NPCs
      if (this.streetSandbox) {
        let custCount = 0;
        for (const entry of this.customerRigs.values()) {
          if (custCount >= this.shopCustomerCoords.length) {
            this.shopCustomerCoords.push({
              x: entry.rig.group.position.x,
              z: entry.rig.group.position.z,
            });
          } else {
            this.shopCustomerCoords[custCount].x = entry.rig.group.position.x;
            this.shopCustomerCoords[custCount].z = entry.rig.group.position.z;
          }
          custCount += 1;
        }
        this.streetSandbox.setShopCustomerPositions(this.shopCustomerCoords, custCount);
        this.streetSandbox.update(dt, this.camera, this.controls.target);
      }

      if (this.dogRig) {
        this.updateDogBehavior(dt);
      }

      // Flame pulse, sizzling oil ring, spatula stirring + cooking steam wisps
      if (this.stoveRig.flameRing.visible) {
        const s = 1 + Math.sin(this.elapsed * 22) * 0.06;
        this.stoveRig.flameRing.scale.set(s, s, 1);
      }

      const isCookingMain = Boolean(
        this.latestSync?.flameOn &&
          this.latestSync?.panOnStove &&
          (this.latestSync?.stations[0]?.cooking ||
            this.latestSync?.stations[0]?.addedIngredients.length)
      );

      for (let idx = 0; idx < this.stirBurstTimers.length; idx++) {
        if (this.stirBurstTimers[idx] > 0) {
          this.stirBurstTimers[idx] = Math.max(0, this.stirBurstTimers[idx] - dt);
        }
      }

      // Main pan spatula stirring motion + sizzling oil pulse
      if (this.stoveRig.oilRing.visible) {
        const oilScale = 0.94 + Math.sin(this.elapsed * 14) * 0.06;
        this.stoveRig.oilRing.scale.set(oilScale, oilScale, 1);
      }
      if (isCookingMain || this.stirBurstTimers[0] > 0) {
        const speed = this.stirBurstTimers[0] > 0 ? 18 : 7.5;
        const phase = this.elapsed * speed;
        this.stoveRig.spatulaGroup.position.set(
          0.02 + Math.cos(phase) * 0.048,
          0.072 + Math.abs(Math.sin(phase)) * 0.008,
          Math.sin(phase) * 0.048
        );
        this.stoveRig.spatulaGroup.rotation.set(
          0.18 + Math.sin(phase) * 0.14,
          0.35 + phase * 0.15,
          -0.46 + Math.cos(phase) * 0.14
        );
      } else {
        this.stoveRig.spatulaGroup.position.set(0.095, 0.068, 0.055);
        this.stoveRig.spatulaGroup.rotation.set(0.2, 0.35, -0.52);
      }

      // Extra stove spatula motion when cooking
      [1, 2].forEach((slotIdx) => {
        const rig = this.extraStoves[slotIdx - 1];
        if (!rig || !rig.group.visible) return;
        const active =
          Boolean(this.latestSync?.flameOn && this.latestSync?.stations[slotIdx]?.cooking) ||
          this.stirBurstTimers[slotIdx] > 0;
        if (active) {
          const speed = this.stirBurstTimers[slotIdx] > 0 ? 18 : 7.5;
          const phase = this.elapsed * speed + slotIdx;
          rig.spatulaGroup.position.set(
            0.02 + Math.cos(phase) * 0.048,
            0.072,
            Math.sin(phase) * 0.048
          );
          rig.spatulaGroup.rotation.set(0.18, 0.35, -0.46 + Math.cos(phase) * 0.14);
        } else {
          rig.spatulaGroup.position.set(0.095, 0.068, 0.055);
          rig.spatulaGroup.rotation.set(0.2, 0.35, -0.52);
        }
      });

      this.steamPuffs.forEach((puff, idx) => {
        puff.visible = isCookingMain;
        if (isCookingMain) {
          const cycle = (this.elapsed * 0.65 + idx * 0.25) % 1;
          puff.position.y = 1.12 + cycle * 0.36;
          puff.position.x = -1.46 + Math.sin(this.elapsed * 2.2 + idx) * 0.04;
          puff.position.z = 1.08;
          const sc = 0.65 + cycle * 1.1;
          puff.scale.setScalar(sc);
        }
      });

      // Update shopfront stray dog & cat with customer & cooking awareness
      if (this.strayAnimals) {
        this.strayCustomerSnapshots.length = 0;
        for (const [custId, entry] of this.customerRigs.entries()) {
          this.strayCustomerSnapshots.push({
            instanceId: custId,
            x: entry.rig.group.position.x,
            z: entry.rig.group.position.z,
            phase: entry.phase,
          });
        }
        this.lastStrayUpdate = this.strayAnimals.update(
          this.elapsed,
          dt,
          this.rainIntensity,
          isCookingMain,
          this.strayCustomerSnapshots
        );
      }

      // Expressive 3D facial attitude, head tilt & impatient posture matching each customer's mood
      let cIdx = 0;
      for (const [custId, entry] of this.customerRigs.entries()) {
        const standingAtCounter = entry.phase === 'ordering' || entry.phase === 'paying';
        if (entry.lastMood === 'angry') {
          entry.rig.head.rotation.y = Math.sin(this.elapsed * 5.8 + cIdx * 1.4) * 0.14;
          entry.rig.head.rotation.x = 0.08 + Math.sin(this.elapsed * 7.5 + cIdx) * 0.03;
          entry.rig.head.rotation.z = Math.sin(this.elapsed * 4.5 + cIdx) * 0.05;
          if (standingAtCounter) {
            entry.rig.leftArm.rotation.x = -0.34 + Math.sin(this.elapsed * 8.2 + cIdx) * 0.09;
            entry.rig.rightArm.rotation.x = -0.28 - Math.sin(this.elapsed * 8.2 + cIdx) * 0.09;
            entry.rig.group.position.y = Math.abs(Math.sin(this.elapsed * 6.5 + cIdx)) * 0.013;
          }
        } else if (entry.lastMood === 'worried') {
          entry.rig.head.rotation.y = Math.sin(this.elapsed * 2.7 + cIdx * 1.6) * 0.16;
          entry.rig.head.rotation.x = 0.04 + Math.sin(this.elapsed * 2.2 + cIdx) * 0.025;
          entry.rig.head.rotation.z = Math.sin(this.elapsed * 3.1 + cIdx) * 0.06;
          if (standingAtCounter) {
            entry.rig.leftArm.rotation.x = -0.14 + Math.sin(this.elapsed * 3.8 + cIdx) * 0.05;
            entry.rig.rightArm.rotation.x = -0.12 - Math.sin(this.elapsed * 3.8 + cIdx) * 0.05;
            entry.rig.group.position.y = 0;
          }
        } else if (entry.lastMood === 'calm') {
          entry.rig.head.rotation.y = Math.sin(this.elapsed * 1.2 + cIdx * 1.7) * 0.09;
          entry.rig.head.rotation.x = Math.sin(this.elapsed * 1.5 + cIdx) * 0.02;
          entry.rig.head.rotation.z = Math.sin(this.elapsed * 0.9 + cIdx) * 0.025;
          if (standingAtCounter) {
            entry.rig.leftArm.rotation.x = 0;
            entry.rig.rightArm.rotation.x = 0;
            entry.rig.group.position.y = 0;
          }
        } else {
          // Happy cheerful nod & relaxed friendly stance
          entry.rig.head.rotation.y = Math.sin(this.elapsed * 1.4 + cIdx * 1.7) * 0.08;
          entry.rig.head.rotation.x = -0.02 + Math.sin(this.elapsed * 2.4 + cIdx) * 0.035;
          entry.rig.head.rotation.z = Math.sin(this.elapsed * 1.1 + cIdx) * 0.035;
          if (standingAtCounter) {
            entry.rig.leftArm.rotation.x = -0.06;
            entry.rig.rightArm.rotation.x = -0.06;
            entry.rig.group.position.y = Math.max(0, Math.sin(this.elapsed * 3.2 + cIdx)) * 0.005;
          }
        }
        // Subtle affectionate downward glance when stray dog or cat visits customer's feet
        if (
          standingAtCounter &&
          (custId === this.lastStrayUpdate?.dogInteractingCustomerId ||
            custId === this.lastStrayUpdate?.catInteractingCustomerId)
        ) {
          entry.rig.head.rotation.x += 0.24;
        }
        cIdx++;
      }

      // Smoothly lift & place Bhadha (pan) onto gas stove when clicked
      const targetPanT = this.panOnStove ? 1 : 0;
      if (Math.abs(this.panMoveProgress - targetPanT) > 0.001) {
        const step = dt * 3.2;
        if (this.panMoveProgress < targetPanT) {
          this.panMoveProgress = Math.min(1, this.panMoveProgress + step);
        } else {
          this.panMoveProgress = Math.max(0, this.panMoveProgress - step);
        }
        const t = this.panMoveProgress;
        const smooth = t * t * (3 - 2 * t);
        const arcY = Math.sin(smooth * Math.PI) * 0.16;
        this.stoveRig.panGroup.position.set(
          THREE.MathUtils.lerp(0.62, 0, smooth),
          THREE.MathUtils.lerp(0.014, 0.128, smooth) + arcY,
          0
        );
      }

      // Smoothly update dynamic weather lighting, clouds, rain particles & twinkling Khaja Ghar / side shop jili mili lights
      this.updateWeatherSystem(dt);
      this.khajaHouse?.update(this.elapsed, dt, this.rainIntensity, this.camera.position);
      this.sideShops?.update(this.elapsed, dt, this.rainIntensity);
      this.distantLandscape?.update(this.elapsed, dt, this.rainIntensity);

      // Gentle breeze sway for tree canopies and blooming flowers around the shop
      const windBoost = 1 + this.rainIntensity * 0.9 + this.cloudIntensity * 0.35;
      for (let i = 0; i < this.foliageSwayItems.length; i++) {
        const item = this.foliageSwayItems[i];
        item.obj.rotation.z =
          Math.sin(this.elapsed * 1.45 + item.phase) * item.amp * windBoost;
        item.obj.rotation.x =
          Math.cos(this.elapsed * 1.15 + item.phase * 1.3) * item.amp * 0.65 * windBoost;
      }

      this.updateShadowFocus(inStreetMode);
      this.renderer.render(this.scene, this.camera);

      // In Street mode, skip all shop DOM anchor projections completely so React does zero projection churn
      if (inStreetMode) {
        this.projEmitAccum = 0.05;
        this.onFrameUpdate(dt, null);
      } else {
        this.projEmitAccum += dt;
        if (this.projEmitAccum >= 0.04) {
          this.projEmitAccum = 0;
          const w = this.container.clientWidth;
          const h = this.container.clientHeight;
          let projDirty = false;
          let count = 0;

          const isProjectedVisible = () =>
            _vec3.z >= -1 &&
            _vec3.z < 1 &&
            Math.abs(_vec3.x) <= 1.25 &&
            Math.abs(_vec3.y) <= 1.25;

          const recordAnchor = (id: string, px: number, py: number, vis: boolean) => {
            count += 1;
            const prev = this.projectedCache[id];
            if (
              !prev ||
              prev.visible !== vis ||
              (vis && (Math.abs(prev.x - px) >= 0.75 || Math.abs(prev.y - py) >= 0.75))
            ) {
              projDirty = true;
              this.projectedCache[id] = { id, x: px, y: py, visible: vis };
            }
          };

          for (const [id, obj] of this.labelAnchors.entries()) {
            obj.getWorldPosition(_vec3);
            _vec3.project(this.camera);
            recordAnchor(id, ((_vec3.x + 1) / 2) * w, (-(_vec3.y - 1) / 2) * h, isProjectedVisible());
          }

          for (const [custId, entry] of this.customerRigs.entries()) {
            entry.rig.anchor.getWorldPosition(_vec3);
            _vec3.project(this.camera);
            recordAnchor(
              `cust_${custId}`,
              ((_vec3.x + 1) / 2) * w,
              (-(_vec3.y - 1) / 2) * h,
              isProjectedVisible()
            );

            entry.counterAnchor.getWorldPosition(_vec3);
            _vec3.project(this.camera);
            recordAnchor(
              `cust_counter_${custId}`,
              ((_vec3.x + 1) / 2) * w,
              (-(_vec3.y - 1) / 2) * h,
              isProjectedVisible()
            );

            entry.cashAnchor.getWorldPosition(_vec3);
            _vec3.project(this.camera);
            recordAnchor(
              `cust_cash_${custId}`,
              ((_vec3.x + 1) / 2) * w,
              (-(_vec3.y - 1) / 2) * h,
              isProjectedVisible()
            );
          }

          if (this.dogRig) {
            this.dogRig.anchor.getWorldPosition(_vec3);
            _vec3.project(this.camera);
            recordAnchor(
              'dog_bark',
              ((_vec3.x + 1) / 2) * w,
              (-(_vec3.y - 1) / 2) * h,
              this.dogState.barkTimer > 0 && isProjectedVisible()
            );
          }

          if (this.strayAnimals) {
            this.strayAnimals.dogAnchor.getWorldPosition(_vec3);
            _vec3.project(this.camera);
            const dogVis = Boolean(this.lastStrayUpdate?.dogBubbleActive) && isProjectedVisible();
            const dogX = ((_vec3.x + 1) / 2) * w;
            const dogY = (-(_vec3.y - 1) / 2) * h;
            recordAnchor('stray_dog_paw', dogX, dogY, dogVis && this.lastStrayUpdate?.dogBubbleKind === 'paw');
            recordAnchor('stray_dog_heart', dogX, dogY, dogVis && this.lastStrayUpdate?.dogBubbleKind === 'heart');

            this.strayAnimals.catAnchor.getWorldPosition(_vec3);
            _vec3.project(this.camera);
            const catVis = Boolean(this.lastStrayUpdate?.catBubbleActive) && isProjectedVisible();
            const catX = ((_vec3.x + 1) / 2) * w;
            const catY = (-(_vec3.y - 1) / 2) * h;
            recordAnchor('stray_cat_cat', catX, catY, catVis && this.lastStrayUpdate?.catBubbleKind === 'cat');
            recordAnchor('stray_cat_heart', catX, catY, catVis && this.lastStrayUpdate?.catBubbleKind === 'heart');
          }

          if (count !== this.lastProjKeysLen) {
            this.lastProjKeysLen = count;
            projDirty = true;
          }

          this.onFrameUpdate(dt, projDirty ? { ...this.projectedCache } : null);
        } else {
          this.onFrameUpdate(dt, null);
        }
      }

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

  private buildWeatherSystem() {
    // 1. Composite 3D drifting sky clouds above the Kathmandu skyline
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });

    const cloudConfigs = [
      { x: -20, y: 8.4, z: -26, scale: 1.55, speed: 0.45, phase: 0.2 },
      { x: -6.2, y: 10.2, z: -38, scale: 1.95, speed: 0.34, phase: 1.6 },
      { x: 7.5, y: 9.1, z: -28, scale: 1.45, speed: 0.48, phase: 3.1 },
      { x: 18.5, y: 11.4, z: -44, scale: 2.15, speed: 0.3, phase: 4.4 },
      { x: -24, y: 9.8, z: -34, scale: 1.75, speed: 0.38, phase: 5.2 },
    ];

    const puffGeo = new THREE.DodecahedronGeometry(0.95, 1);
    cloudConfigs.forEach((cfg) => {
      const group = new THREE.Group();
      const puffs: [number, number, number, number][] = [
        [-0.95, -0.08, 0.05, 0.72],
        [-0.25, 0.22, -0.1, 0.96],
        [0.45, 0.12, 0.08, 0.84],
        [1.08, -0.1, -0.05, 0.66],
      ];
      puffs.forEach(([px, py, pz, ps]) => {
        const mesh = new THREE.Mesh(puffGeo, this.cloudMat);
        mesh.position.set(px, py, pz);
        mesh.scale.set(ps * 1.25, ps * 0.72, ps * 0.85);
        group.add(mesh);
      });
      group.position.set(cfg.x, cfg.y, cfg.z);
      group.scale.setScalar(cfg.scale);
      this.scene.add(group);
      this.cloudClusters.push({ group, speed: cfg.speed, baseY: cfg.y, phase: cfg.phase });
    });

    // 2. Instanced outdoor rain streaks covering the entire outdoor world (road, trees, river, hills, sides) while keeping indoor shop roof dry
    const rainGeo = new THREE.BoxGeometry(0.011, 0.48, 0.011);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, this.rainMat, RAIN_DROP_COUNT);
    this.rainMesh.count = this.rainActiveCount;
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;

    const sampleRainPoint = (): [number, number] => {
      let rx = (Math.random() - 0.5) * 76;
      let rz = -42 + Math.random() * 58; // z in [-42, +16]
      // Keep inside of the Khaja Ghar house sheltered under its roof
      if (Math.abs(rx) < 3.3 && rz > -0.45 && rz < 2.95) {
        rz = Math.random() > 0.35 ? -0.6 - Math.random() * 14 : 3.2 + Math.random() * 8;
        if (Math.random() > 0.5) {
          rx = (Math.random() > 0.5 ? 1 : -1) * (3.4 + Math.random() * 24);
        }
      }
      return [rx, rz];
    };

    for (let i = 0; i < RAIN_DROP_COUNT; i++) {
      const [rx, rz] = sampleRainPoint();
      const ry = Math.random() * 14.0;
      const speed = 15.0 + Math.random() * 6.0;
      this.rainData[i * 4] = rx;
      this.rainData[i * 4 + 1] = ry;
      this.rainData[i * 4 + 2] = rz;
      this.rainData[i * 4 + 3] = speed;

      _weatherDummy.position.set(rx, ry, rz);
      _weatherDummy.rotation.set(0, 0, -0.11);
      _weatherDummy.scale.setScalar(1);
      _weatherDummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, _weatherDummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rainMesh);

    // 2b. Valley-wide monsoon rain sheet curtains (makes distant river, temples, jungle & mountains visibly rain-drenched)
    this.farRainTex = makeRainCurtainTexture(this.maxAniso);
    this.farRainMat = new THREE.MeshBasicMaterial({
      map: this.farRainTex,
      color: 0xdbeafe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.farRainGroup = new THREE.Group();
    this.farRainGroup.visible = false;
    const curtainSpecs: [number, number, number, number, number, number][] = [
      [0, 10, -24, 96, 26, 0],
      [0, 14, -48, 150, 34, 0],
      [0, 18, -76, 210, 44, 0],
      [-36, 10, -10, 72, 24, Math.PI / 2],
      [36, 10, -10, 72, 24, Math.PI / 2],
    ];
    curtainSpecs.forEach(([cx, cy, cz, cw, ch, rotY]) => {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), this.farRainMat!);
      sheet.position.set(cx, cy, cz);
      sheet.rotation.y = rotY;
      this.farRainGroup!.add(sheet);
    });
    this.scene.add(this.farRainGroup);

    // 3. Instanced rain splash rings across wide road, sidewalks, side yards & river
    const splashGeo = new THREE.RingGeometry(0.035, 0.068, 12);
    splashGeo.rotateX(-Math.PI / 2);
    this.splashMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.splashMesh = new THREE.InstancedMesh(splashGeo, this.splashMat, RAIN_SPLASH_COUNT);
    this.splashMesh.count = this.splashActiveCount;
    this.splashMesh.frustumCulled = false;
    this.splashMesh.visible = false;

    for (let i = 0; i < RAIN_SPLASH_COUNT; i++) {
      let sx = (Math.random() - 0.5) * 44;
      let sz = -10.5 + Math.random() * 14.5;
      let sy = 0.012;
      if (i % 4 === 0) {
        // River surface raindrop ripples
        sx = (Math.random() - 0.5) * 34;
        sz = -18.4 + Math.sin(sx * 0.082) * 2.25 + (Math.random() - 0.5) * 4.5;
        sy = -0.3;
      } else if (Math.abs(sx) < 3.2 && sz > 0.1) {
        sz = -1.5 - Math.random() * 7.2;
      }
      this.splashData[i * 4] = sx;
      this.splashData[i * 4 + 1] = sz;
      this.splashData[i * 4 + 2] = Math.random();
      this.splashData[i * 4 + 3] = sy;
    }
    this.scene.add(this.splashMesh);
  }

  private updateWeatherSystem(dt: number) {
    const smooth = 1 - Math.exp(-2.1 * dt);

    const targetCloud =
      this.targetWeather === 'rainy' ? 1.0 : this.targetWeather === 'cloudy' ? 0.8 : 0.2;
    const targetRain = this.targetWeather === 'rainy' ? 1.0 : 0.0;
    this.cloudIntensity += (targetCloud - this.cloudIntensity) * smooth;
    this.rainIntensity += (targetRain - this.rainIntensity) * smooth;

    if (this.targetWeather === 'sunny') {
      _targetSkyTint.setHex(0xffffff);
      _targetFogColor.setHex(0xd8cfc4);
      _targetSunColor.setHex(0xffedd5);
      _targetHemiSky.setHex(0xdbeafe);
      _targetHemiGround.setHex(0x573b29);
      _targetCloudColor.setHex(0xffffff);
    } else if (this.targetWeather === 'cloudy') {
      _targetSkyTint.setHex(0xa8b8c8);
      _targetFogColor.setHex(0x9fb0c2);
      _targetSunColor.setHex(0xe2e8f0);
      _targetHemiSky.setHex(0xb8c7d8);
      _targetHemiGround.setHex(0x4b382c);
      _targetCloudColor.setHex(0xd4dce6);
    } else {
      _targetSkyTint.setHex(0x64748b);
      _targetFogColor.setHex(0x647589);
      _targetSunColor.setHex(0x94a3b8);
      _targetHemiSky.setHex(0x7c8ea3);
      _targetHemiGround.setHex(0x362a24);
      _targetCloudColor.setHex(0x6e7d8f);
    }

    const targetSunIntensity =
      this.targetWeather === 'sunny' ? 1.85 : this.targetWeather === 'cloudy' ? 1.05 : 0.58;
    const targetHemiIntensity =
      this.targetWeather === 'sunny' ? 0.85 : this.targetWeather === 'cloudy' ? 0.78 : 0.62;
    const targetShopFillIntensity =
      this.targetWeather === 'sunny' ? 1.9 : this.targetWeather === 'cloudy' ? 2.35 : 3.05;
    const targetRoadRoughness = this.targetWeather === 'rainy' ? 0.24 : 0.9;
    const targetPavementRoughness = this.targetWeather === 'rainy' ? 0.34 : 0.88;

    this.skyDomeMat.color.lerp(_targetSkyTint, smooth);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_targetFogColor, smooth);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.lerp(_targetFogColor, smooth);
      const fogScale =
        this.drawDistanceLevel === 'near'
          ? 0.48
          : this.drawDistanceLevel === 'medium'
            ? 0.74
            : 1.0;
      const targetNear =
        (this.targetWeather === 'rainy' ? 24 : this.targetWeather === 'cloudy' ? 38 : 58) *
        fogScale;
      const targetFar =
        (this.targetWeather === 'rainy' ? 130 : this.targetWeather === 'cloudy' ? 195 : 265) *
        fogScale;
      this.scene.fog.near += (targetNear - this.scene.fog.near) * smooth;
      this.scene.fog.far += (targetFar - this.scene.fog.far) * smooth;
    }

    this.sunLight.color.lerp(_targetSunColor, smooth);
    this.sunLight.intensity += (targetSunIntensity - this.sunLight.intensity) * smooth;
    this.hemiLight.color.lerp(_targetHemiSky, smooth);
    this.hemiLight.groundColor.lerp(_targetHemiGround, smooth);
    this.hemiLight.intensity += (targetHemiIntensity - this.hemiLight.intensity) * smooth;
    this.shopFillLight.intensity += (targetShopFillIntensity - this.shopFillLight.intensity) * smooth;

    this.roadMat.roughness += (targetRoadRoughness - this.roadMat.roughness) * smooth;
    this.pavementMat.roughness += (targetPavementRoughness - this.pavementMat.roughness) * smooth;

    // Update drifting clouds
    this.cloudMat.color.lerp(_targetCloudColor, smooth);
    this.cloudMat.opacity = 0.22 + this.cloudIntensity * 0.68;
    const cloudSpeedScale = this.targetWeather === 'rainy' ? 1.55 : this.targetWeather === 'cloudy' ? 1.15 : 0.7;
    for (const c of this.cloudClusters) {
      c.group.position.x += c.speed * cloudSpeedScale * dt;
      if (c.group.position.x > 28) c.group.position.x = -28;
      c.group.position.y = c.baseY + Math.sin(this.elapsed * 0.35 + c.phase) * 0.14;
      const s = 0.85 + this.cloudIntensity * 0.48;
      c.group.scale.set(s * 1.3, s * 0.85, s);
    }

    // Update falling rain streaks, distant monsoon curtains & ground/river splashes everywhere outdoors
    const showRain = this.rainIntensity > 0.03;
    this.rainMesh.visible = showRain;
    this.splashMesh.visible = showRain;
    if (this.farRainGroup) {
      this.farRainGroup.visible = showRain;
    }

    if (showRain) {
      this.rainMat.opacity = this.rainIntensity * 0.5;
      this.splashMat.opacity = this.rainIntensity * 0.42;
      if (this.farRainMat && this.farRainTex) {
        this.farRainMat.opacity = this.rainIntensity * 0.34;
        this.farRainTex.offset.y = (this.farRainTex.offset.y + dt * 1.65) % 1;
        this.farRainTex.offset.x = (this.farRainTex.offset.x + dt * 0.14) % 1;
      }

      for (let i = 0; i < this.rainActiveCount; i++) {
        const idx = i * 4;
        let rx = this.rainData[idx] + dt * 1.3;
        let ry = this.rainData[idx + 1] - this.rainData[idx + 3] * dt;
        let rz = this.rainData[idx + 2];
        if (ry < -0.4) {
          ry = 12.5 + Math.random() * 2.5;
          rx = (Math.random() - 0.5) * 76;
          rz = -42 + Math.random() * 58;
          if (Math.abs(rx) < 3.3 && rz > -0.45 && rz < 2.95) {
            rz = -0.6 - Math.random() * 14;
          }
          this.rainData[idx + 2] = rz;
        }
        this.rainData[idx] = rx;
        this.rainData[idx + 1] = ry;

        _weatherDummy.position.set(rx, ry, rz);
        _weatherDummy.rotation.set(0, 0, -0.11);
        _weatherDummy.scale.set(1, 0.9 + this.rainIntensity * 0.45, 1);
        _weatherDummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _weatherDummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.splashActiveCount; i++) {
        const idx = i * 4;
        let phase = this.splashData[idx + 2] + dt * 2.1;
        if (phase >= 1) {
          phase = 0;
          let sx = (Math.random() - 0.5) * 44;
          let sz = -10.5 + Math.random() * 14.5;
          let sy = 0.012;
          if (i % 4 === 0) {
            sx = (Math.random() - 0.5) * 34;
            sz = -18.4 + Math.sin(sx * 0.082) * 2.25 + (Math.random() - 0.5) * 4.5;
            sy = -0.3;
          } else if (Math.abs(sx) < 3.2 && sz > 0.1) {
            sz = -1.5 - Math.random() * 7.2;
          }
          this.splashData[idx] = sx;
          this.splashData[idx + 1] = sz;
          this.splashData[idx + 3] = sy;
        }
        this.splashData[idx + 2] = phase;
        const scale = (0.45 + phase * 1.9) * (this.splashData[idx + 3] < -0.1 ? 1.4 : 1.0);
        _weatherDummy.position.set(
          this.splashData[idx],
          this.splashData[idx + 3],
          this.splashData[idx + 1]
        );
        _weatherDummy.rotation.set(0, 0, 0);
        _weatherDummy.scale.set(scale, 1, scale);
        _weatherDummy.updateMatrix();
        this.splashMesh.setMatrixAt(i, _weatherDummy.matrix);
      }
      this.splashMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public triggerDogBark(fromUserClick = true) {
    this.dogState.barkTimer = 1.25;
    if (fromUserClick) {
      nepaliAudio.playDogBark(true);
    } else {
      nepaliAudio.playDogBark(false);
    }
  }

  public triggerStrayDog(fromUserClick = true, playSound = true) {
    this.strayAnimals?.triggerDogInteraction(fromUserClick, playSound);
  }

  public triggerStrayCat(fromUserClick = true, playSound = true) {
    this.strayAnimals?.triggerCatInteraction(fromUserClick, playSound);
  }

  private updateDogBehavior(dt: number) {
    const ds = this.dogState;
    ds.stateTimer -= dt;
    ds.nextAutoBarkIn -= dt;
    if (ds.barkTimer > 0) {
      ds.barkTimer = Math.max(0, ds.barkTimer - dt);
    }

    if (ds.nextAutoBarkIn <= 0) {
      ds.nextAutoBarkIn = 8.5 + Math.random() * 4.5;
      this.triggerDogBark(false);
    }

    let desiredRotY = -Math.PI * 0.42;

    if (ds.mode === 'walking') {
      ds.sitProgress = THREE.MathUtils.damp(ds.sitProgress, 0, 6.5, dt);
      const dx = ds.targetX - ds.x;
      desiredRotY = dx >= 0 ? 0.06 : Math.PI - 0.06;

      if (Math.abs(dx) > 0.08 && ds.stateTimer > 0) {
        const moveStep = Math.min(Math.abs(dx), 0.62 * dt * (1 - ds.sitProgress * 0.8));
        ds.x += Math.sign(dx) * moveStep;
        ds.walkPhase += dt * 9.5;
      } else {
        ds.mode = 'sitting';
        ds.stateTimer = 3.8 + Math.random() * 1.4;
        if (ds.barkTimer <= 0) {
          this.triggerDogBark(false);
          ds.nextAutoBarkIn = 8.5 + Math.random() * 4.5;
        }
      }
    } else {
      ds.sitProgress = THREE.MathUtils.damp(ds.sitProgress, 1, 5.5, dt);
      desiredRotY = -Math.PI * 0.42;
      if (ds.stateTimer <= 0) {
        ds.mode = 'walking';
        ds.stateTimer = 6.8;
        ds.targetX =
          ds.x > 0
            ? -2.2 + Math.random() * 0.9
            : 1.15 + Math.random() * 1.1;
      }
    }

    // Smooth shortest-angle turn
    const curRot = this.dogRig.group.rotation.y;
    const angleDiff = Math.atan2(Math.sin(desiredRotY - curRot), Math.cos(desiredRotY - curRot));
    this.dogRig.group.rotation.y = curRot + angleDiff * Math.min(1, dt * 5.2);
    this.dogRig.group.position.x = ds.x;

    // Interpolate body & 4 legs cleanly between trotting and sitting
    const s = ds.sitProgress;
    const trotSwing = Math.sin(ds.walkPhase) * 0.48 * (1 - s);
    const trotBob = Math.abs(Math.sin(ds.walkPhase)) * 0.012 * (1 - s);

    this.dogRig.bodyPivot.position.y = THREE.MathUtils.lerp(0.21 + trotBob, 0.175, s);
    this.dogRig.bodyPivot.rotation.z = THREE.MathUtils.lerp(
      Math.sin(ds.walkPhase * 2) * 0.025,
      0.54,
      s
    );

    this.dogRig.frontLeftLeg.rotation.z = THREE.MathUtils.lerp(trotSwing, -0.58, s);
    this.dogRig.frontRightLeg.rotation.z = THREE.MathUtils.lerp(-trotSwing, -0.56, s);
    this.dogRig.backLeftLeg.rotation.z = THREE.MathUtils.lerp(-trotSwing, 0.84, s);
    this.dogRig.backRightLeg.rotation.z = THREE.MathUtils.lerp(trotSwing, 0.84, s);

    // Tail wag (faster when barking!)
    const wagSpeed = ds.barkTimer > 0 ? 15 : 8.5;
    this.dogRig.tail.rotation.y = Math.sin(this.elapsed * wagSpeed) * 0.48;
    this.dogRig.tail.rotation.z = THREE.MathUtils.lerp(0.08, -0.22, s);

    // Bark jaw snap + head perk
    let barkWave = 0;
    if (ds.barkTimer > 0) {
      const barkElapsed = 1.25 - ds.barkTimer;
      const snap1 = barkElapsed < 0.18 ? Math.sin((barkElapsed / 0.18) * Math.PI) : 0;
      const snap2 =
        barkElapsed >= 0.19 && barkElapsed < 0.37
          ? Math.sin(((barkElapsed - 0.19) / 0.18) * Math.PI)
          : 0;
      barkWave = Math.max(snap1, snap2);
    }

    this.dogRig.jaw.rotation.z = -0.54 * barkWave;
    this.dogRig.head.rotation.z =
      THREE.MathUtils.lerp(0, -0.48, s) + 0.2 * barkWave + Math.sin(this.elapsed * 1.8) * 0.035;
    this.dogRig.head.rotation.y =
      ds.barkTimer > 0 ? Math.sin(this.elapsed * 4.5) * 0.08 : Math.sin(this.elapsed * 1.1) * 0.11;
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    this.controls.dispose();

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

    this.customerFaceTextures.forEach((t) => t.dispose());
    this.customerFaceTextures.clear();
    this.panFoodTextures.forEach((t) => t.dispose());
    this.panFoodTextures.clear();
    this.menuBoardTex?.dispose();
    this.farRainTex?.dispose();
    this.khajaHouse?.dispose();
    this.sideShops?.dispose();
    this.strayAnimals?.dispose();
    this.streetSandbox?.dispose();
    this.distantLandscape?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
