import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CustomerArchetypeId, WeatherType } from '../game/data';
import {
  createBloomingFlowerBed,
  createCustomerMesh,
  createRealisticTree,
  createRectangularJhingatiRoof,
  createStreetDog,
  createVehicleMesh,
  type CustomerRig,
  type DogRig,
} from './models';
import {
  makeBrickWallTexture,
  makeDhakaTexture,
  makeNewariWindowTexture,
  makeRainCurtainTexture,
  makeRoadTexture,
  makeSignTexture,
  makeSkyDomeTexture,
  makeStonePavementTexture,
  sanitizeSceneCanvasTextures,
} from './textures';
import {
  buildDistantNepalLandscape,
  type DistantLandscapeHandle,
} from './distantLandscape';
import {
  createHeroHomeHouse,
  type HeroHomeHouseHandle,
} from './heroHomeHouse';
import {
  createSideHeritageShops,
  type SideHeritageShopsHandle,
} from './khajaGharHouse';
import {
  createStrayAnimalsSystem,
  type StrayAnimalsHandle,
  type StrayCustomerSnapshot,
} from './strayAnimals';
import {
  GTA_CHEAT_CODES,
  StreetSandbox,
  type CheatCodeEntry,
  type CheatCodeResult,
  type HeroWeaponId,
  type StreetHudSnapshot,
  type WeaponShopItemId,
} from './streetSandbox';
export { GTA_CHEAT_CODES };
export type { CheatCodeEntry, CheatCodeResult, HeroWeaponId, WeaponShopItemId } from './streetSandbox';
import type {
  LocalPlayerBroadcastState,
  MultiplayerWeaponId,
  RemotePlayerSnapshot,
} from '../multiplayer/types';
import { nepaliAudio } from '../audio/nepaliAudio';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  isMobileOrCompactDevice,
  resolveEffectiveGraphics,
  type CrowdDensityLevel,
  type DrawDistanceLevel,
  type FpsLimit,
  type GraphicsPreset,
  type GraphicsSettings,
} from '../game/settings';
import { createSafeWebGLRenderer } from './webglSafe';

export type { StreetHudSnapshot };

export type ClickAction =
  | { type: 'dog' }
  | { type: 'stray_dog' }
  | { type: 'stray_cat' }
  | { type: 'street_vehicle'; vehicleId: string };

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
  private orbitTarget = new THREE.Vector3(-1.9, 1.25, 2.3);
  private isSoftwareGl: boolean;
  private maxAniso: number;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private clickables: THREE.Object3D[] = [];

  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private lastTime = performance.now();
  private elapsed = 0;

  // Callbacks
  private onAction: (action: ClickAction) => void;
  private onFrameUpdate: (dt: number) => void;
  private onStreetHudUpdate?: (snap: StreetHudSnapshot) => void;
  private onStreetCashEarned?: (amount: number, reason: string) => void;
  private onLoadProgress?: (progress: number, label: string, ready: boolean) => void;
  private onFatalError?: (message: string) => void;
  private onRemotePlayerAttack?: (
    targetId: string,
    weapon: MultiplayerWeaponId,
    damage: number,
    headshot: boolean
  ) => void;
  private pendingRemotePlayers: RemotePlayerSnapshot[] | null = null;
  private streetSandbox: StreetSandbox | null = null;
  private contextLostRecoveryTimer: number | null = null;
  private fatalReported = false;

  // Scene build & shadow state
  private sceneBuilt = false;
  private sunLightTarget = new THREE.Object3D();
  private lastShadowFocusX = Number.NaN;
  private lastShadowFocusZ = Number.NaN;

  // Environment, House & Animals
  private distantLandscape: DistantLandscapeHandle | null = null;
  private heroHouse: HeroHomeHouseHandle | null = null;
  private sideShops: SideHeritageShopsHandle | null = null;
  private foliageSwayItems: { obj: THREE.Object3D; phase: number; amp: number }[] = [];
  private dogRig!: DogRig;
  private strayAnimals: StrayAnimalsHandle | null = null;
  private readonly strayEmptySnapshots: StrayCustomerSnapshot[] = [];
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

  // Dynamic 3D weather system state & scene refs
  private targetWeather: WeatherType = 'sunny';
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private homeFillLight!: THREE.PointLight;
  private skyDome!: THREE.Mesh;
  private skyDomeMat!: THREE.MeshBasicMaterial;
  private roadMat!: THREE.MeshStandardMaterial;
  private pavementMat!: THREE.MeshStandardMaterial;
  private cloudMat!: THREE.MeshStandardMaterial;
  private cloudClusters: { group: THREE.Group; speed: number; baseY: number; phase: number }[] = [];
  private rainMesh!: THREE.InstancedMesh;
  private rainMat!: THREE.MeshBasicMaterial;
  private rainData = new Float32Array(RAIN_DROP_COUNT * 4);
  private splashMesh!: THREE.InstancedMesh;
  private splashMat!: THREE.MeshBasicMaterial;
  private splashData = new Float32Array(RAIN_SPLASH_COUNT * 4);
  private farRainGroup: THREE.Group | null = null;
  private farRainMat: THREE.MeshBasicMaterial | null = null;
  private farRainTex: THREE.Texture | null = null;
  private rainIntensity = 0;
  private cloudIntensity = 0;

  // Mobile performance & steering controls
  private isCompactDevice = false;
  private cssRotatedPortrait = false;
  private nearCentralHomeNow = true;
  private activeGraphicsTier: Exclude<GraphicsPreset, 'auto'> = 'medium';
  private targetFps: FpsLimit = 60;
  private resolutionScale = 1.0;
  private drawDistanceLevel: DrawDistanceLevel = 'far';
  private shadowsWanted = true;
  private activeCrowdDensity: CrowdDensityLevel = 'high';
  private steeringSensitivity = 1.0;
  private lastLoopRenderAt = 0;
  private smoothedDt = 0;
  private shadowFrameCounter = 0;
  private rainActiveCount = RAIN_DROP_COUNT;
  private splashActiveCount = RAIN_SPLASH_COUNT;

  constructor(
    container: HTMLElement,
    onAction: (action: ClickAction) => void,
    onFrameUpdate: (dt: number) => void,
    onStreetHudUpdate?: (snap: StreetHudSnapshot) => void,
    onStreetCashEarned?: (amount: number, reason: string) => void,
    onLoadProgress?: (progress: number, label: string, ready: boolean) => void,
    initialGraphics?: GraphicsSettings,
    initialSensitivity = 1.0,
    onFatalError?: (message: string) => void
  ) {
    this.container = container;
    this.onAction = onAction;
    this.onFrameUpdate = onFrameUpdate;
    this.onStreetHudUpdate = onStreetHudUpdate;
    this.onStreetCashEarned = onStreetCashEarned;
    this.onLoadProgress = onLoadProgress;
    this.onFatalError = onFatalError;

    const initialResolved = resolveEffectiveGraphics(
      initialGraphics ?? DEFAULT_GRAPHICS_SETTINGS
    );
    this.activeGraphicsTier = initialResolved.tier;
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

    this.refreshViewportFlags();
    const preferAntialias = !this.isCompactDevice && this.activeGraphicsTier !== 'low';
    const { renderer, isSoftwareGl } = createSafeWebGLRenderer(preferAntialias);
    this.isSoftwareGl = isSoftwareGl;
    this.renderer = renderer;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());
    const initialShadowsOn = !this.isLowResourceMode() && this.shadowsWanted;
    this.renderer.shadowMap.enabled = initialShadowsOn;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = initialShadowsOn;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.setSize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight),
      false
    );
    this.maxAniso = this.isLowResourceMode()
      ? 1
      : Math.min(2, this.renderer.capabilities.getMaxAnisotropy());

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xedd0ab);
    this.scene.fog = new THREE.Fog(0xedd0ab, 160, 780);

    const initialFar =
      this.drawDistanceLevel === 'near'
        ? 260
        : this.drawDistanceLevel === 'medium'
          ? 480
          : 840;

    // Panoramic Kathmandu Sky & Himalayan Horizon Dome (scaled inside camera.far)
    const skyTex = makeSkyDomeTexture();
    this.skyDomeMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      color: 0xffffff,
      side: THREE.BackSide,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(
        1,
        this.isCompactDevice ? 18 : 32,
        this.isCompactDevice ? 12 : 18
      ),
      this.skyDomeMat
    );
    this.skyDome.scale.setScalar(initialFar * 0.86);
    this.skyDome.rotation.y = Math.PI / 2;
    this.scene.add(this.skyDome);

    this.ensureEnvironmentMap(!this.isSoftwareGl && this.activeGraphicsTier === 'high');

    this.camera = new THREE.PerspectiveCamera(
      56,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      initialFar
    );
    this.camera.position.set(-1.9, 2.8, 0.2);
    this.camera.lookAt(this.orbitTarget);

    this.applyResponsiveCamera(container.clientWidth, container.clientHeight);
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

  private isLowResourceMode(): boolean {
    return this.isSoftwareGl || this.isCompactDevice || this.activeGraphicsTier === 'low';
  }

  private reportFatalError(msg: string) {
    if (this.disposed || this.fatalReported) return;
    this.fatalReported = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.onFatalError?.(msg);
  }

  private async initSceneAsync() {
    try {
      const lowResource = this.isLowResourceMode();
      this.onLoadProgress?.(14, 'काठमाडौँ आकाश र प्रकाश तयार हुँदैछ...', false);
      await this.yieldFrame();
      if (this.disposed || this.contextLost) return;

      this.buildCityAndHome();
      this.onLoadProgress?.(42, 'काठमाडौँ सिटी र हिरोको घर बन्दैछ...', false);
      await this.yieldFrame();
      if (this.disposed || this.contextLost) return;

      this.distantLandscape = buildDistantNepalLandscape(this.maxAniso, lowResource);
      this.scene.add(this.distantLandscape.group);
      this.onLoadProgress?.(66, 'हिमाल, नदी र पहाडी बाटो बन्दैछ...', false);
      await this.yieldFrame();
      if (this.disposed || this.contextLost) return;

      this.buildStreetTraffic();
      this.buildWeatherSystem();
      this.onLoadProgress?.(84, 'सडक, पुल, पुलिस र गाडीहरू लोड हुँदैछन्...', false);
      await this.yieldFrame();
      if (this.disposed || this.contextLost) return;

      this.sceneBuilt = true;
      this.onLoadProgress?.(93, 'GPU शेडर र ग्राफिक्स स्मूथ हुँदैछ...', false);
      await this.yieldFrame();
      if (this.disposed || this.contextLost) return;

      sanitizeSceneCanvasTextures(this.scene);
      await this.warmUpGraphics();
      if (this.disposed || this.contextLost) return;

      this.onLoadProgress?.(100, 'तयार भयो!', true);
      this.startLoop();
    } catch (err) {
      console.warn('3D scene async init failed:', err);
      this.reportFatalError(
        'मोबाइल वा ब्राउजरमा 3D सहर लोड हुन सकेन। कृपया पुन: प्रयास गर्नुहोस्।'
      );
    }
  }

  private async warmUpGraphics() {
    this.rainMesh.visible = true;
    this.rainMat.opacity = 0.25;
    this.splashMesh.visible = true;
    this.splashMat.opacity = 0.25;
    if (this.farRainGroup && this.farRainMat) {
      this.farRainGroup.visible = true;
      this.farRainMat.opacity = 0.2;
    }
    this.streetSandbox?.setWarmupVisibility(true);

    try {
      const asyncCompiler = (
        this.renderer as unknown as {
          compileAsync?: (scene: THREE.Scene, camera: THREE.Camera) => Promise<unknown>;
        }
      ).compileAsync;
      if (this.disposed || this.contextLost) return;

      if (!this.isSoftwareGl && !this.isCompactDevice && typeof asyncCompiler === 'function') {
        await asyncCompiler.call(this.renderer, this.scene, this.camera).catch(() => {});
      } else {
        this.renderer.compile(this.scene, this.camera);
      }
      if (this.disposed || this.contextLost) return;

      if (!this.isSoftwareGl) {
        const savedPos = this.camera.position.clone();
        const savedQuat = this.camera.quaternion.clone();

        this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
        this.renderer.render(this.scene, this.camera);
        await this.yieldFrame();
        if (this.disposed || this.contextLost) return;

        // Skip multi-angle distant buffer uploads on compact/low mobile GPUs to prevent context loss spikes
        if (!this.isCompactDevice && this.activeGraphicsTier !== 'low') {
          this.camera.position.set(0, 7.2, -16);
          this.camera.lookAt(0, 2.2, -72);
          this.camera.updateMatrixWorld();
          this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
          this.renderer.render(this.scene, this.camera);
          await this.yieldFrame();
          if (this.disposed || this.contextLost) return;

          this.camera.position.set(4, 6.8, 30);
          this.camera.lookAt(0, 1.5, 82);
          this.camera.updateMatrixWorld();
          this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
          this.renderer.render(this.scene, this.camera);
          await this.yieldFrame();
          if (this.disposed || this.contextLost) return;

          this.camera.position.set(118, 9.5, 18);
          this.camera.lookAt(143, 1.5, 18);
          this.camera.updateMatrixWorld();
          this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
          this.renderer.render(this.scene, this.camera);
          await this.yieldFrame();
          if (this.disposed || this.contextLost) return;
        }

        this.camera.position.copy(savedPos);
        this.camera.quaternion.copy(savedQuat);
        this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
      }
    } finally {
      this.rainMesh.visible = false;
      this.rainMat.opacity = 0;
      this.splashMesh.visible = false;
      this.splashMat.opacity = 0;
      if (this.farRainGroup && this.farRainMat) {
        this.farRainGroup.visible = false;
        this.farRainMat.opacity = 0;
      }
      this.streetSandbox?.setWarmupVisibility(false);
      this.elapsed = 0;
    }
  }

  private refreshViewportFlags() {
    this.isCompactDevice = isMobileOrCompactDevice();
    this.cssRotatedPortrait =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 900px) and (orientation: portrait)').matches;
  }

  private isCssRotatedPortrait(): boolean {
    return this.cssRotatedPortrait;
  }

  private applyResponsiveCamera(width: number, height: number) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const aspect = w / h;
    const isShortLandscape = aspect > 1.3 && h < 580;
    const fov = aspect < 1 ? 66 : isShortLandscape ? 58 : 55;
    this.camera.fov = fov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public setWeather(weather: WeatherType) {
    this.targetWeather = weather;
    nepaliAudio.setRainAmbiance(weather === 'rainy');
  }

  public resetCamera() {
    this.streetSandbox?.zoomStreetCamera(1);
  }

  public zoomCamera(scale: number) {
    this.streetSandbox?.zoomStreetCamera(scale);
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

  public triggerHomeInteraction() {
    this.streetSandbox?.triggerHomeInteraction();
  }

  public triggerBankLoot() {
    this.streetSandbox?.triggerBankLoot();
  }

  public teleportHome() {
    this.streetSandbox?.teleportHome();
  }

  public selectWeapon(weapon: HeroWeaponId): boolean {
    return this.streetSandbox ? this.streetSandbox.selectWeapon(weapon) : false;
  }

  public purchaseShopItem(item: WeaponShopItemId): boolean {
    return this.streetSandbox ? this.streetSandbox.purchaseShopItem(item) : false;
  }

  public cycleWeapon(dir: 1 | -1 = 1) {
    this.streetSandbox?.cycleWeapon(dir);
  }

  public applyCheatCode(code: string): CheatCodeResult {
    if (!this.streetSandbox) {
      return { applied: false, code, message: 'City engine not ready.' };
    }
    return this.streetSandbox.applyCheatCode(code);
  }

  public getStreetSnapshot(): StreetHudSnapshot | null {
    return this.streetSandbox ? this.streetSandbox.getSnapshot() : null;
  }

  public resetStreetSandbox() {
    this.streetSandbox?.resetForNewGame();
  }

  public setRemotePlayerAttackHandler(
    handler?: (
      targetId: string,
      weapon: MultiplayerWeaponId,
      damage: number,
      headshot: boolean
    ) => void
  ) {
    this.onRemotePlayerAttack = handler;
  }

  public setRemotePlayers(players: RemotePlayerSnapshot[]) {
    this.pendingRemotePlayers = players;
    this.streetSandbox?.setRemotePlayers(players);
  }

  public getLocalBroadcastState(cash: number): LocalPlayerBroadcastState | null {
    return this.streetSandbox ? this.streetSandbox.getLocalBroadcastState(cash) : null;
  }

  public applyRemotePlayerDamage(damage: number, attackerName: string, headshot: boolean) {
    this.streetSandbox?.applyRemoteDamage(damage, attackerName, headshot);
  }

  private ensureEnvironmentMap(enable: boolean) {
    if (!enable) {
      this.scene.environment = null;
      return;
    }
    if (!this.envRenderTarget) {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      pmremGenerator.dispose();
    }
    this.scene.environment = this.envRenderTarget.texture;
  }

  private getEffectivePixelRatio(): number {
    if (this.isSoftwareGl) {
      return Math.max(0.58, Math.min(0.95, this.resolutionScale));
    }
    const dprCap = this.isCompactDevice ? 0.92 : 1.15;
    return Math.max(0.55, Math.min(window.devicePixelRatio || 1, dprCap) * this.resolutionScale);
  }

  public applyPerformanceSettings(
    graphics: GraphicsSettings,
    steeringSensitivity = this.steeringSensitivity
  ) {
    if (this.disposed) return;
    const resolved = resolveEffectiveGraphics(graphics);
    this.activeGraphicsTier = resolved.tier;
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

    this.ensureEnvironmentMap(!this.isSoftwareGl && resolved.tier === 'high');

    const shadowsOn = !this.isSoftwareGl && this.shadowsWanted;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = shadowsOn;
    if (this.sunLight) {
      this.sunLight.castShadow = shadowsOn;
      if (shadowsOn) {
        this.sunLight.shadow.needsUpdate = true;
      }
    }
    if (this.rimLight) {
      this.rimLight.intensity = this.scene.environment ? 0.48 : 0.62;
    }

    const farDist =
      this.drawDistanceLevel === 'near'
        ? 260
        : this.drawDistanceLevel === 'medium'
          ? 480
          : 840;
    if (this.skyDome) {
      this.skyDome.scale.setScalar(farDist * 0.86);
    }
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
      this.steeringSensitivity,
      this.drawDistanceLevel
    );
  }

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(
      0xfff1d6,
      0x7d4c2d,
      this.scene.environment ? 0.94 : 1.16
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdca8, 2.08);
    this.sunLight.position.set(9.5, 8.8, -5.2);
    this.sunLightTarget.position.set(0, 0, 0);
    this.scene.add(this.sunLightTarget);
    this.sunLight.target = this.sunLightTarget;
    this.sunLight.castShadow = !this.isSoftwareGl && this.shadowsWanted;
    this.sunLight.shadow.mapSize.set(768, 768);
    this.sunLight.shadow.camera.left = -14;
    this.sunLight.shadow.camera.right = 14;
    this.sunLight.shadow.camera.top = 14;
    this.sunLight.shadow.camera.bottom = -14;
    this.sunLight.shadow.camera.far = 40;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.018;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(
      0xbcd3f5,
      this.scene.environment ? 0.48 : 0.62
    );
    this.rimLight.position.set(-6.5, 4.8, 5.5);
    this.scene.add(this.rimLight);

    // Warm interior home glow centered in the 4-room house
    this.homeFillLight = new THREE.PointLight(0xffc978, 1.8, 11.5);
    this.homeFillLight.position.set(0, 2.65, 4.65);
    this.scene.add(this.homeFillLight);
  }

  private updateShadowFocus(): boolean {
    if (!this.sunLight.castShadow || !this.streetSandbox) return false;
    const focus = this.streetSandbox.getFocusCoords();
    const tx = Math.round(focus.x / 2) * 2;
    const ty = Math.round(focus.y / 2) * 2;
    const tz = Math.round(focus.z / 2) * 2;
    if (
      tx === this.lastShadowFocusX &&
      tz === this.lastShadowFocusZ &&
      Math.abs(ty - this.sunLightTarget.position.y) < 1.5
    ) {
      return false;
    }
    this.lastShadowFocusX = tx;
    this.lastShadowFocusZ = tz;
    this.sunLightTarget.position.set(tx, ty, tz);
    this.sunLight.position.set(tx + 9.5, ty + 8.8, tz - 5.2);
    return true;
  }

  private enableShadows(obj: THREE.Object3D) {
    if (this.isLowResourceMode()) return;
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh && !child.userData?.noShadow) {
        const mat = child.material;
        if (mat instanceof THREE.MeshBasicMaterial) return;
        const isTransparent = !Array.isArray(mat) && Boolean(mat?.transparent);
        child.castShadow = !isTransparent;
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

  private buildCityAndHome() {
    // 1. Courtyard & Valley ground pad around home & neighborhood
    const courtyardGround = new THREE.Mesh(
      new THREE.PlaneGeometry(132, 62.5),
      new THREE.MeshStandardMaterial({ color: 0x4b433b, roughness: 0.94 })
    );
    courtyardGround.rotation.x = -Math.PI / 2;
    courtyardGround.position.set(0, -0.095, 17.75);
    this.scene.add(courtyardGround);

    // 2. Hero's Walkable 4-Room Home (Hall, Kitchen, Bedroom, Bathroom) + Side Heritage Shops
    const lowResource = this.isLowResourceMode();
    this.heroHouse = createHeroHomeHouse(this.maxAniso, lowResource);
    this.scene.add(this.heroHouse.group);
    this.sideShops = createSideHeritageShops(this.maxAniso, lowResource);
    this.scene.add(this.sideShops.group);

    // 3. Kathmandu Stone-Paved Sidewalks & Wide Boulevard Road
    const pavementTex = makeStonePavementTexture(this.maxAniso);
    pavementTex.repeat.set(1, 1);
    this.pavementMat = new THREE.MeshStandardMaterial({
      map: pavementTex,
      roughness: 0.88,
    });
    const addSidewalkSpan = (
      xStart: number,
      xEnd: number,
      y: number,
      h: number,
      z: number,
      d: number
    ) => {
      const len = xEnd - xStart;
      const geo = new THREE.BoxGeometry(len, h, d);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, uv.getX(i) * (len / 3.2));
      }
      const mesh = new THREE.Mesh(geo, this.pavementMat);
      mesh.position.set((xStart + xEnd) * 0.5, y, z);
      mesh.receiveShadow = !lowResource;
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
    this.roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.9,
      metalness: 0.08,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(107, 7.2), this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.02, -5.1);
    road.receiveShadow = !lowResource;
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

    // 4. Opposite Kathmandu Brick Buildings with Carved Ankhijhya Windows & Sloped Roofs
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
        sign: 'चिया पसल',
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

    const oppWoodMat = new THREE.MeshStandardMaterial({ color: 0x45200e, roughness: 0.66 });
    const oppDhakaMat = new THREE.MeshStandardMaterial({
      map: makeDhakaTexture(this.maxAniso),
      roughness: 0.84,
    });
    const oppMarigoldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.22,
      roughness: 0.7,
    });

    buildings.forEach((b, idx) => {
      const brickTex = makeBrickWallTexture(b.brickHex, '#c7b8a1', this.maxAniso);
      brickTex.repeat.set(2, 2);
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, 2.5),
        new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.86 })
      );
      bldg.position.set(b.x, b.h / 2, -12.0);
      this.scene.add(bldg);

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

      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.55, 1.75, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.45 })
      );
      shutter.position.set(b.x, 0.92, -10.72);
      this.scene.add(shutter);

      [-1.15, 1.15].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.78, 0.08), winMat);
        win.position.set(b.x + wx, 2.82, -10.72);
        this.scene.add(win);
      });

      // Carved Newari Timber Balcony + Draped Woven Dhaka Tapestry matching Home Artwork
      const bDeck = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.56, 0.09, 0.58), oppWoodMat);
      bDeck.position.set(b.x, 2.38, -10.48);
      this.scene.add(bDeck);
      const bRail = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.56, 0.08, 0.08), oppWoodMat);
      bRail.position.set(b.x, 2.95, -10.22);
      this.scene.add(bRail);
      for (let rx = -b.w * 0.24; rx <= b.w * 0.24; rx += 0.26) {
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.56, 6), oppWoodMat);
        bal.position.set(b.x + rx, 2.66, -10.22);
        this.scene.add(bal);
      }
      const rugDrape = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.04), oppDhakaMat);
      rugDrape.position.set(b.x + (idx % 2 === 0 ? -0.25 : 0.25), 2.7, -10.17);
      this.scene.add(rugDrape);

      // Terracotta Marigold Garland accent along balcony corner
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), oppMarigoldMat);
      bloom.position.set(b.x + (idx % 2 === 0 ? 0.65 : -0.65), 2.52, -10.35);
      this.scene.add(bloom);

      const signTex = makeSignTexture(b.sign, b.signBg, b.signFg, this.maxAniso);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(b.w * 0.72, 0.52),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(b.x, 2.12, -10.7);
      this.scene.add(sign);
    });

    // 5. Iconic Kathmandu Roadside Electric Utility Poles, Streetlamps & Overhead Prayer Flags
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      roughness: 0.75,
      metalness: 0.35,
    });
    const poleXs = [-40.5, -26.5, -5.2, 5.2, 26.5, 40.5];
    poleXs.forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 10), poleMat);
      pole.position.set(px, 2.5, -9.1);
      this.scene.add(pole);

      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), poleMat);
      crossArm.position.set(px, 4.65, -9.1);
      this.scene.add(crossArm);
    });

    // Golden-Hour Heritage Streetlamps lining the boulevard sidewalk
    const lampMetalMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.5, metalness: 0.7 });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });
    [-16.2, -7.2, 7.2, 16.2, 33.5, -33.5].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 3.65, 8), lampMetalMat);
      post.position.set(lx, 1.82, -8.98);
      this.scene.add(post);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.42), lampMetalMat);
      neck.position.set(lx, 3.62, -8.8);
      this.scene.add(neck);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lampGlowMat);
      globe.position.set(lx, 3.52, -8.62);
      this.scene.add(globe);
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

    // Colorful Street-Spanning Nepali Prayer Flags (Lungta) between Opposite Buildings & Road
    const streetFlagMats = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xeab308].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, side: THREE.DoubleSide })
    );
    const streetFlagGeo = new THREE.PlaneGeometry(0.28, 0.34);
    const streetSwags: [THREE.Vector3, THREE.Vector3, number][] = [
      [new THREE.Vector3(-11.0, 4.05, -10.7), new THREE.Vector3(-1.8, 4.05, -10.7), 16],
      [new THREE.Vector3(1.8, 4.05, -10.7), new THREE.Vector3(11.0, 4.05, -10.7), 16],
      [new THREE.Vector3(-5.2, 4.5, -9.1), new THREE.Vector3(5.2, 4.5, -9.1), 18],
    ];
    streetSwags.forEach(([sPt, ePt, count], sIdx) => {
      const mid = new THREE.Vector3().addVectors(sPt, ePt).multiplyScalar(0.5);
      mid.y -= 0.42;
      const c = new THREE.QuadraticBezierCurve3(sPt, mid, ePt);
      this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.01, 4, false), wireMat));
      for (let i = 1; i <= count; i++) {
        const pt = c.getPoint(i / (count + 1));
        const fl = new THREE.Mesh(streetFlagGeo, streetFlagMats[(i + sIdx) % streetFlagMats.length]);
        fl.position.set(pt.x, pt.y - 0.17, pt.z);
        this.scene.add(fl);
      }
    });

    // 6. Realistic 3D Trees & Blooming Flower Beds positioned cleanly clear of every house, shop, and road
    const treeSpecs: {
      x: number;
      y: number;
      z: number;
      scale: number;
      variant: 'peepal' | 'blossom';
      withPlanter: boolean;
      rotY: number;
    }[] = [
      { x: -26.8, y: 0, z: -0.35, scale: 0.94, variant: 'peepal', withPlanter: true, rotY: 0.4 },
      { x: 26.8, y: 0, z: -0.35, scale: 0.96, variant: 'blossom', withPlanter: true, rotY: 2.1 },
      { x: -17.4, y: -0.09, z: 6.2, scale: 0.95, variant: 'blossom', withPlanter: false, rotY: 1.2 },
      { x: 17.4, y: -0.09, z: 6.2, scale: 0.95, variant: 'peepal', withPlanter: false, rotY: 3.6 },
      { x: -22.0, y: 0.11, z: -9.85, scale: 1.02, variant: 'peepal', withPlanter: true, rotY: 0.9 },
      { x: 22.0, y: 0.11, z: -9.85, scale: 1.04, variant: 'blossom', withPlanter: true, rotY: 2.8 },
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

    // Repositioned flower beds cleanly clear of Hero Home walls (x in [-4..4], z in [0.65..8.65]) & doorway (-2.65..-1.15)
    const flowerSpecs: {
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      style: 'marigold' | 'mixed';
    }[] = [
      { x: -3.45, y: 0, z: 0.15, rotY: 0.18, scale: 0.98, style: 'marigold' },
      { x: 3.45, y: 0, z: 0.15, rotY: -0.18, scale: 0.98, style: 'marigold' },
      { x: -4.55, y: 0, z: 0.55, rotY: 0.55, scale: 0.95, style: 'mixed' },
      { x: 4.55, y: 0, z: 0.55, rotY: -0.55, scale: 0.95, style: 'mixed' },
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

  private buildStreetTraffic() {
    this.dogRig = createStreetDog();
    this.dogRig.group.position.set(this.dogState.x, 0.11, -8.92);
    this.dogRig.group.rotation.y = 0;
    this.dogRig.group.scale.setScalar(1.32);
    this.enableShadows(this.dogRig.group);
    this.registerClickable(this.dogRig.group, { type: 'dog' });
    this.scene.add(this.dogRig.group);

    this.strayAnimals = createStrayAnimalsSystem(this.isLowResourceMode());
    this.registerClickable(this.strayAnimals.dogGroup, { type: 'stray_dog' });
    this.registerClickable(this.strayAnimals.catGroup, { type: 'stray_cat' });
    this.scene.add(this.strayAnimals.group);

    const scooter = createVehicleMesh('scooter', this.maxAniso);
    scooter.position.set(-7.5, 0, -3.75);
    this.enableShadows(scooter);
    this.scene.add(scooter);
    this.trafficPool.push({ group: scooter, x: -7.5, z: -3.75, speed: 2.45 });

    const bus = createVehicleMesh('sajha_bus', this.maxAniso);
    bus.position.set(14.0, 0, -6.65);
    bus.rotation.y = Math.PI;
    this.enableShadows(bus);
    this.scene.add(bus);
    this.trafficPool.push({ group: bus, x: 14.0, z: -6.65, speed: -2.1 });

    const tempo = createVehicleMesh('safa_tempo', this.maxAniso);
    tempo.position.set(-18.0, 0, -3.95);
    this.enableShadows(tempo);
    this.scene.add(tempo);
    this.trafficPool.push({ group: tempo, x: -18.0, z: -3.95, speed: 3.05 });

    const motorbike = createVehicleMesh('motorbike', this.maxAniso);
    motorbike.position.set(5.5, 0, -7.95);
    motorbike.rotation.y = Math.PI;
    this.enableShadows(motorbike);
    this.scene.add(motorbike);
    this.trafficPool.push({ group: motorbike, x: 5.5, z: -7.95, speed: -2.75 });

    const cityCar = createVehicleMesh('car', this.maxAniso);
    cityCar.position.set(-28.5, 0, -4.05);
    this.enableShadows(cityCar);
    this.scene.add(cityCar);
    this.trafficPool.push({ group: cityCar, x: -28.5, z: -4.05, speed: 3.45 });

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

    this.streetSandbox = new StreetSandbox(
      this.scene,
      this.trafficPool,
      this.pedestrianPool,
      this.maxAniso,
      this.isLowResourceMode(),
      {
        onCashEarned: (amount, reason) => {
          this.onStreetCashEarned?.(amount, reason);
        },
        onHudUpdate: (snap) => {
          this.onStreetHudUpdate?.(snap);
        },
        onRemotePlayerAttack: (targetId, weapon, damage, headshot) => {
          this.onRemotePlayerAttack?.(targetId, weapon, damage, headshot);
        },
      }
    );

    if (this.pendingRemotePlayers) {
      this.streetSandbox.setRemotePlayers(this.pendingRemotePlayers);
    }

    for (const entry of this.streetSandbox.getVehicleClickEntries()) {
      this.registerClickable(entry.group, {
        type: 'street_vehicle',
        vehicleId: entry.vehicleId,
      });
    }
    this.streetSandbox.applyPerformanceSettings(
      this.activeCrowdDensity,
      this.steeringSensitivity,
      this.drawDistanceLevel
    );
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

      if (this.streetSandbox && activePointers.has(e.pointerId)) {
        if (pointerCoords.size === 2 && prev) {
          let other: { x: number; y: number } | undefined;
          for (const [id, coord] of pointerCoords) {
            if (id !== e.pointerId) {
              other = coord;
              break;
            }
          }
          if (other) {
            const prevDist = Math.hypot(prev.x - other.x, prev.y - other.y);
            const currDist = Math.hypot(e.clientX - other.x, e.clientY - other.y);
            if (prevDist > 2 && currDist > 2) {
              this.streetSandbox.zoomStreetCamera(prevDist / currDist);
            }
          }
        } else if (pointerCoords.size === 1 && prev && dragged) {
          const dx = this.isCssRotatedPortrait() ? e.clientY - prev.y : e.clientX - prev.x;
          const dy = this.isCssRotatedPortrait() ? -(e.clientX - prev.x) : e.clientY - prev.y;
          this.streetSandbox.orbitCamera(-dx * 0.006, dy * 0.005);
        }
      }

      if (pointerCoords.has(e.pointerId)) {
        pointerCoords.set(e.pointerId, { x: e.clientX, y: e.clientY });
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
            this.streetSandbox?.hijackVehicleById(action.vehicleId);
          } else {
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

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 0.91;
      this.streetSandbox?.zoomStreetCamera(factor);
    };

    const handleResize = () => {
      if (this.disposed) return;
      this.refreshViewportFlags();
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.renderer.setPixelRatio(this.getEffectivePixelRatio());
      this.applyResponsiveCamera(w, h);
      this.renderer.setSize(w, h, false);
    };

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
      this.contextLost = true;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      if (this.contextLostRecoveryTimer !== null) {
        window.clearTimeout(this.contextLostRecoveryTimer);
      }
      this.contextLostRecoveryTimer = window.setTimeout(() => {
        this.contextLostRecoveryTimer = null;
        if (!this.disposed && this.contextLost) {
          this.reportFatalError(
            'मोबाइल ग्राफिक्स (WebGL) अस्थायी रूपमा बन्द भयो। कृपया "Retry" थिचेर पुन: सुरु गर्नुहोस्।'
          );
        }
      }, 1800);
    };

    const handleContextRestored = () => {
      this.contextLost = false;
      if (this.contextLostRecoveryTimer !== null) {
        window.clearTimeout(this.contextLostRecoveryTimer);
        this.contextLostRecoveryTimer = null;
      }
      if (this.disposed) return;
      if (this.sceneBuilt) {
        this.onLoadProgress?.(100, 'तयार भयो!', true);
        this.startLoop();
      } else {
        this.reportFatalError(
          'मोबाइल ग्राफिक्स रिसेट भयो। कृपया "Retry" थिचेर पुन: सुरु गर्नुहोस्।'
        );
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerCancel);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.screen?.orientation?.addEventListener?.('change', handleOrientationResize);

    this.cleanupListeners = () => {
      resizeObserver?.disconnect();
      settleTimers.forEach((id) => window.clearTimeout(id));
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerCancel);
      canvas.removeEventListener('wheel', handleWheel);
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
    if (this.disposed || this.contextLost) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function' || gl.isContextLost?.()) {
      this.frameId = window.setTimeout(cb, Math.max(32, Math.round(1000 / this.targetFps)));
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || this.contextLost) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 20);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    if (this.disposed || this.contextLost) return;
    this.lastTime = performance.now();

    const tick = () => {
      if (this.disposed || this.contextLost) return;

      const now = performance.now();
      if (!this.isSoftwareGl && this.targetFps < 60 && this.lastLoopRenderAt > 0) {
        const interval = 1000 / this.targetFps;
        if (now - this.lastLoopRenderAt < interval - 1.5) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
        this.lastLoopRenderAt = Math.min(now, this.lastLoopRenderAt + interval);
      } else {
        this.lastLoopRenderAt = now;
      }
      const rawDt = Math.max(0.001, Math.min((now - this.lastTime) / 1000, 0.05));
      this.lastTime = now;
      const dt = this.smoothedDt > 0 ? this.smoothedDt * 0.35 + rawDt * 0.65 : rawDt;
      this.smoothedDt = dt;
      this.elapsed += dt;

      try {
        if (this.streetSandbox) {
          this.streetSandbox.update(dt, this.camera, this.orbitTarget);
        }

        const heroCoords = this.streetSandbox?.getHeroCoords();
        const focusCoords = this.streetSandbox?.getFocusCoords();
        const fx = focusCoords?.x ?? heroCoords?.x ?? 0;
        const fz = focusCoords?.z ?? heroCoords?.z ?? 0;
        const nearCentralHome = Math.abs(fx) < 52 && Math.abs(fz - 4) < 52;
        this.nearCentralHomeNow = nearCentralHome;

        if (nearCentralHome) {
          if (this.dogRig) {
            this.updateDogBehavior(dt);
          }

          if (this.strayAnimals) {
            this.strayAnimals.update(
              this.elapsed,
              dt,
              this.rainIntensity,
              false,
              this.strayEmptySnapshots
            );
          }

          const heroInside = this.streetSandbox?.isHeroInsideHome() ?? false;
          this.heroHouse?.update(
            this.elapsed,
            dt,
            this.rainIntensity,
            heroInside,
            heroCoords?.x,
            heroCoords?.z
          );
          this.sideShops?.update(this.elapsed, dt, this.rainIntensity);

          const windBoost = 1 + this.rainIntensity * 0.9 + this.cloudIntensity * 0.35;
          for (let i = 0; i < this.foliageSwayItems.length; i++) {
            const item = this.foliageSwayItems[i];
            item.obj.rotation.z =
              Math.sin(this.elapsed * 1.45 + item.phase) * item.amp * windBoost;
            item.obj.rotation.x =
              Math.cos(this.elapsed * 1.15 + item.phase * 1.3) * item.amp * 0.65 * windBoost;
          }
        }

        this.updateWeatherSystem(dt);
        this.distantLandscape?.update(this.elapsed, dt, this.rainIntensity, fx, fz);

        this.shadowFrameCounter = (this.shadowFrameCounter + 1) & 1023;
        const shadowMoved = this.updateShadowFocus();
        const shadowMask =
          this.isCompactDevice || this.activeGraphicsTier === 'low' ? 3 : 1;
        if (
          this.renderer.shadowMap.enabled &&
          (shadowMoved || (this.shadowFrameCounter & shadowMask) === 0)
        ) {
          this.renderer.shadowMap.needsUpdate = true;
        }
        this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
        this.renderer.render(this.scene, this.camera);
        this.onFrameUpdate(dt);
      } catch (err) {
        console.warn('3D render tick failed:', err);
        this.reportFatalError(
          'मोबाइल 3D ग्राफिक्स रेन्डर गर्दा समस्या आयो। कृपया पुन: प्रयास गर्नुहोस्।'
        );
        return;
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
      let rz = -42 + Math.random() * 58;
      // Keep interior of Hero's 4-room house sheltered under its roof
      if (Math.abs(rx) < 4.15 && rz > 0.55 && rz < 8.75) {
        rz = Math.random() > 0.35 ? 0.3 - Math.random() * 14 : 8.95 + Math.random() * 6;
        if (Math.random() > 0.5) {
          rx = (Math.random() > 0.5 ? 1 : -1) * (4.35 + Math.random() * 24);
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
        sx = (Math.random() - 0.5) * 34;
        sz = -18.4 + Math.sin(sx * 0.082) * 2.25 + (Math.random() - 0.5) * 4.5;
        sy = -0.3;
      } else if (Math.abs(sx) < 4.15 && sz > 0.55) {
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
      _targetFogColor.setHex(0xedd0ab);
      _targetSunColor.setHex(0xffdca8);
      _targetHemiSky.setHex(0xfff1d6);
      _targetHemiGround.setHex(0x7d4c2d);
      _targetCloudColor.setHex(0xfff4e0);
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
      this.targetWeather === 'sunny' ? 2.08 : this.targetWeather === 'cloudy' ? 1.05 : 0.58;
    const envBoost = this.scene.environment ? 0 : 0.22;
    const targetHemiIntensity =
      (this.targetWeather === 'sunny' ? 0.94 : this.targetWeather === 'cloudy' ? 0.78 : 0.62) +
      envBoost;
    const targetHomeFillIntensity =
      this.targetWeather === 'sunny' ? 1.75 : this.targetWeather === 'cloudy' ? 2.2 : 2.85;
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
            ? 0.72
            : 1.0;
      const targetNear =
        (this.targetWeather === 'rainy' ? 42 : this.targetWeather === 'cloudy' ? 88 : 165) *
        fogScale;
      const targetFar =
        (this.targetWeather === 'rainy' ? 280 : this.targetWeather === 'cloudy' ? 460 : 780) *
        fogScale;
      this.scene.fog.near += (targetNear - this.scene.fog.near) * smooth;
      this.scene.fog.far += (targetFar - this.scene.fog.far) * smooth;
    }

    this.sunLight.color.lerp(_targetSunColor, smooth);
    this.sunLight.intensity += (targetSunIntensity - this.sunLight.intensity) * smooth;
    this.hemiLight.color.lerp(_targetHemiSky, smooth);
    this.hemiLight.groundColor.lerp(_targetHemiGround, smooth);
    this.hemiLight.intensity += (targetHemiIntensity - this.hemiLight.intensity) * smooth;
    const desiredHomeFill = this.nearCentralHomeNow ? targetHomeFillIntensity : 0;
    this.homeFillLight.intensity += (desiredHomeFill - this.homeFillLight.intensity) * smooth;

    this.roadMat.roughness += (targetRoadRoughness - this.roadMat.roughness) * smooth;
    this.pavementMat.roughness += (targetPavementRoughness - this.pavementMat.roughness) * smooth;

    this.cloudMat.color.lerp(_targetCloudColor, smooth);
    this.cloudMat.opacity = 0.22 + this.cloudIntensity * 0.68;
    const cloudSpeedScale =
      this.targetWeather === 'rainy' ? 1.55 : this.targetWeather === 'cloudy' ? 1.15 : 0.7;
    for (const c of this.cloudClusters) {
      c.group.position.x += c.speed * cloudSpeedScale * dt;
      if (c.group.position.x > 28) c.group.position.x = -28;
      c.group.position.y = c.baseY + Math.sin(this.elapsed * 0.35 + c.phase) * 0.14;
      const s = 0.85 + this.cloudIntensity * 0.48;
      c.group.scale.set(s * 1.3, s * 0.85, s);
    }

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
          if (Math.abs(rx) < 4.15 && rz > 0.55 && rz < 8.75) {
            rz = 0.3 - Math.random() * 14;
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
          } else if (Math.abs(sx) < 4.15 && sz > 0.55) {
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
    const snap = this.streetSandbox?.getSnapshot();
    const nearHome =
      !snap || Math.hypot(snap.radar.heroX, snap.radar.heroZ) < 24;
    if (fromUserClick || nearHome) {
      nepaliAudio.playDogBark(fromUserClick);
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

    const curRot = this.dogRig.group.rotation.y;
    const angleDiff = Math.atan2(Math.sin(desiredRotY - curRot), Math.cos(desiredRotY - curRot));
    this.dogRig.group.rotation.y = curRot + angleDiff * Math.min(1, dt * 5.2);
    this.dogRig.group.position.x = ds.x;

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

    const wagSpeed = ds.barkTimer > 0 ? 15 : 8.5;
    this.dogRig.tail.rotation.y = Math.sin(this.elapsed * wagSpeed) * 0.48;
    this.dogRig.tail.rotation.z = THREE.MathUtils.lerp(0.08, -0.22, s);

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
    if (this.contextLostRecoveryTimer !== null) {
      window.clearTimeout(this.contextLostRecoveryTimer);
      this.contextLostRecoveryTimer = null;
    }
    nepaliAudio.setRainAmbiance(false);
    nepaliAudio.setOutdoorSkyBirds(false);
    nepaliAudio.updateRiverAmbience(999, false);
    nepaliAudio.updateVehicleEngine(null, 0, false, false, 0);
    nepaliAudio.setPoliceChopperAudio(false, 1);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        if (!obj.geometry?.userData?.shared) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (!m?.userData?.shared) m.dispose();
          });
        } else if (!obj.material?.userData?.shared) {
          obj.material.dispose();
        }
      }
    });

    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.skyDomeMat?.map?.dispose();
    this.farRainTex?.dispose();
    this.heroHouse?.dispose();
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
