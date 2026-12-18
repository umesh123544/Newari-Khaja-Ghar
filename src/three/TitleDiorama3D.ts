import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createStrayCat,
  createStreetDog,
  createVehicleMesh,
  type CatRig,
  type DogRig,
} from './models';
import {
  makeBrickWallTexture,
  makeNewariWindowTexture,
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
  createSideHeritageShops,
  type SideHeritageShopsHandle,
} from './khajaGharHouse';
import {
  createHeroHomeHouse,
  type HeroHomeHouseHandle,
} from './heroHomeHouse';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  isMobileOrCompactDevice,
  resolveEffectiveGraphics,
  type FpsLimit,
  type GraphicsSettings,
} from '../game/settings';
import { createSafeWebGLRenderer } from './webglSafe';

const _emberDummy = new THREE.Object3D();
const EMBER_COUNT = 38;

export class TitleDiorama3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;

  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private lastTime = performance.now();
  private elapsed = 0;

  private baseCamY = 2.45;
  private baseCamZ = -4.25;
  private pointerX = 0;
  private pointerY = 0;

  private dogRig!: DogRig;
  private catRig!: CatRig;
  private vehicles: { group: THREE.Group; x: number; speed: number }[] = [];
  private emberMesh!: THREE.InstancedMesh;
  private emberData = new Float32Array(EMBER_COUNT * 4);
  private disposableTextures: THREE.Texture[] = [];
  private distantLandscape: DistantLandscapeHandle | null = null;
  private heroHouse: HeroHomeHouseHandle | null = null;
  private sideShops: SideHeritageShopsHandle | null = null;

  private cleanupListeners = () => {};
  private skyDome!: THREE.Mesh;
  private sunLight: THREE.DirectionalLight | null = null;
  private targetFps: FpsLimit = 60;
  private resolutionScale = 1.0;
  private lastLoopRenderAt = 0;
  private isCompactDevice = false;

  constructor(container: HTMLElement, initialGraphics?: GraphicsSettings) {
    this.container = container;
    this.isCompactDevice = isMobileOrCompactDevice();
    const initialResolved = resolveEffectiveGraphics(
      initialGraphics ?? DEFAULT_GRAPHICS_SETTINGS
    );

    const { renderer, isSoftwareGl } = createSafeWebGLRenderer(
      !this.isCompactDevice && initialResolved.tier !== 'low'
    );
    this.isSoftwareGl = isSoftwareGl;
    this.renderer = renderer;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, this.isCompactDevice ? 0.95 : 1.3)
    );
    const lowResource =
      this.isSoftwareGl || this.isCompactDevice || initialResolved.tier === 'low';
    this.renderer.shadowMap.enabled = !lowResource && initialResolved.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.setSize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight),
      false
    );
    this.maxAniso = lowResource
      ? 1
      : Math.min(2, this.renderer.capabilities.getMaxAnisotropy());
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a1b16);
    this.scene.fog = new THREE.Fog(0x2a1b16, 36, 210);

    // Golden-hour Kathmandu skyline dome
    const skyTex = makeSkyDomeTexture();
    this.disposableTextures.push(skyTex);
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(
        1,
        this.isCompactDevice ? 18 : 32,
        this.isCompactDevice ? 12 : 18
      ),
      new THREE.MeshBasicMaterial({
        map: skyTex,
        color: 0xd9a074,
        side: THREE.BackSide,
        fog: false,
      })
    );
    this.skyDome.scale.setScalar(240);
    this.skyDome.rotation.y = Math.PI / 2;
    this.scene.add(this.skyDome);

    if (!this.isSoftwareGl && initialResolved.tier === 'high') {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
    }

    this.camera = new THREE.PerspectiveCamera(
      48,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      320
    );
    this.applyResponsiveCamera(container.clientWidth, container.clientHeight);

    this.setupLighting();
    this.buildStage(lowResource);
    this.distantLandscape = buildDistantNepalLandscape(this.maxAniso, lowResource);
    this.scene.add(this.distantLandscape.group);
    this.buildStreetLife();
    this.buildEmbers();
    sanitizeSceneCanvasTextures(this.scene);

    if (!this.isSoftwareGl && !this.isCompactDevice) {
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
    const cap = this.isCompactDevice ? 0.92 : 1.3;
    return Math.max(0.55, Math.min(window.devicePixelRatio || 1, cap) * this.resolutionScale);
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
    if (this.skyDome) {
      this.skyDome.scale.setScalar(farDist * 0.84);
    }
    if (Math.abs(this.camera.far - farDist) > 1) {
      this.camera.far = farDist;
      this.camera.updateProjectionMatrix();
    }
    if (this.scene.fog instanceof THREE.Fog) {
      const fogScale =
        resolved.drawDistance === 'near' ? 0.58 : resolved.drawDistance === 'medium' ? 0.8 : 1.0;
      this.scene.fog.near = 36 * fogScale;
      this.scene.fog.far = 210 * fogScale;
    }
  }

  private applyResponsiveCamera(width: number, height: number) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const aspect = w / h;
    const isShortLandscape = aspect > 1.35 && h < 560;

    const fov = aspect < 1.0 ? 58 : isShortLandscape ? 50 : 46;
    const extraBack = Math.min(2.2, Math.max(0, 1.35 - aspect) * 2.1);
    this.baseCamY = 2.45 + extraBack * 0.25;
    this.baseCamZ = -7.6 - extraBack;

    this.camera.fov = fov;
    this.camera.aspect = aspect;
    this.camera.position.set(0, this.baseCamY, this.baseCamZ);
    this.camera.lookAt(0, 1.85, 2.2);
    this.camera.updateProjectionMatrix();
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xfde68a, 0x3b2216, 0.78);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffcf96, 1.72);
    sun.position.set(-7.5, 9.5, -8.5);
    sun.castShadow = !this.isSoftwareGl && !this.isCompactDevice;
    if (sun.castShadow) {
      sun.shadow.mapSize.set(512, 512);
      sun.shadow.camera.left = -10;
      sun.shadow.camera.right = 10;
      sun.shadow.camera.top = 10;
      sun.shadow.camera.bottom = -10;
      sun.shadow.bias = -0.0004;
    }
    this.sunLight = sun;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rim.position.set(6.0, 5.0, 8.0);
    this.scene.add(rim);

    const porchGlow = new THREE.PointLight(0xffb454, 2.2, 9.5);
    porchGlow.position.set(-1.6, 2.45, -0.45);
    this.scene.add(porchGlow);
  }

  private buildStage(lowResource = false) {
    // Ground pavement, Kathmandu Durbar Marg asphalt road, and Hero's 4-room house
    this.heroHouse = createHeroHomeHouse(this.maxAniso, lowResource);
    this.scene.add(this.heroHouse.group);
    this.sideShops = createSideHeritageShops(this.maxAniso, lowResource);
    this.scene.add(this.sideShops.group);

    const pavementTex = makeStonePavementTexture(this.maxAniso);
    pavementTex.repeat.set(16, 2);
    this.disposableTextures.push(pavementTex);
    const pavementMat = new THREE.MeshStandardMaterial({ map: pavementTex, roughness: 0.88 });

    const nearSidewalk = new THREE.Mesh(new THREE.BoxGeometry(50, 0.1, 2.3), pavementMat);
    nearSidewalk.position.set(0, -0.05, -0.42);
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

    const farSidewalk = new THREE.Mesh(new THREE.BoxGeometry(48, 0.14, 2.2), pavementMat);
    farSidewalk.position.set(0, 0.04, -9.8);
    this.scene.add(farSidewalk);

    // Opposite Kathmandu city storefronts
    const winTex = makeNewariWindowTexture(this.maxAniso);
    this.disposableTextures.push(winTex);
    const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 });

    const shops = [
      { x: -12.0, w: 4.2, h: 4.2, brick: '#b45309', sign: 'नेपाल डेरी', bg: '#1d4ed8', fg: '#ffffff' },
      { x: -7.0, w: 4.4, h: 4.5, brick: '#9a3412', sign: 'सगरमाथा ट्रेडर्स', bg: '#f59e0b', fg: '#1c1512' },
      { x: 7.0, w: 4.4, h: 4.3, brick: '#7c2d12', sign: 'किराना स्टोर', bg: '#15803d', fg: '#fef08a' },
      { x: 12.0, w: 4.2, h: 4.4, brick: '#881337', sign: 'सिटी फार्मेसी', bg: '#b91c1c', fg: '#ffffff' },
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
    // Parked Hero Motorbike & Red Sedan outside Hero Home
    const heroBike = createVehicleMesh('motorbike', this.maxAniso);
    heroBike.position.set(-3.35, 0.02, -0.58);
    heroBike.rotation.y = 0.28;
    this.scene.add(heroBike);

    const heroCar = createVehicleMesh('car', this.maxAniso);
    heroCar.position.set(2.35, 0.02, -0.78);
    heroCar.rotation.y = Math.PI + 0.14;
    this.scene.add(heroCar);

    // Street dog & alley cat near the front porch
    this.dogRig = createStreetDog();
    this.dogRig.group.position.set(-1.1, 0.02, -0.35);
    this.dogRig.group.rotation.y = -2.4;
    this.dogRig.group.scale.setScalar(1.22);
    this.scene.add(this.dogRig.group);

    this.catRig = createStrayCat();
    this.catRig.group.position.set(0.65, 0.01, -0.25);
    this.catRig.group.rotation.y = 2.6;
    this.catRig.group.scale.setScalar(1.1);
    this.catRig.bodyPivot.position.y = 0.115;
    this.catRig.bodyPivot.rotation.z = 0.25;
    this.catRig.frontLeftLeg.rotation.z = -0.42;
    this.catRig.frontRightLeg.rotation.z = -0.4;
    this.catRig.backLeftLeg.rotation.z = 0.72;
    this.catRig.backRightLeg.rotation.z = 0.72;
    this.scene.add(this.catRig.group);

    // Live passing Kathmandu City vehicles
    const scooter = createVehicleMesh('scooter', this.maxAniso);
    scooter.position.set(-6.0, 0, -2.5);
    this.scene.add(scooter);
    this.vehicles.push({ group: scooter, x: -6.0, speed: 2.3 });

    const bus = createVehicleMesh('sajha_bus', this.maxAniso);
    bus.position.set(9.0, 0, -6.5);
    bus.rotation.y = Math.PI;
    this.scene.add(bus);
    this.vehicles.push({ group: bus, x: 9.0, speed: -1.8 });
  }

  private buildEmbers() {
    const geo = new THREE.SphereGeometry(0.018, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    this.emberMesh = new THREE.InstancedMesh(geo, mat, EMBER_COUNT);
    this.emberMesh.frustumCulled = false;

    for (let i = 0; i < EMBER_COUNT; i++) {
      this.emberData[i * 4] = (Math.random() - 0.5) * 8.5;
      this.emberData[i * 4 + 1] = 0.8 + Math.random() * 2.8;
      this.emberData[i * 4 + 2] = -3.8 + Math.random() * 4.2;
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
      this.renderer.setSize(w, h, false);
    };

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    ro?.observe(this.container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    };

    const handleContextRestored = () => {
      this.contextLost = false;
      if (!this.disposed) {
        this.startLoop();
      }
    };

    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    this.cleanupListeners = () => {
      ro?.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }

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
        this.frameId = window.setTimeout(cb, 80);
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

      // Gentle cinematic orbital sweep framing Hero Home & Kathmandu City avenue
      const orbitX = Math.sin(this.elapsed * 0.28) * 1.15 - this.pointerX * 0.55;
      const orbitY =
        this.baseCamY + Math.sin(this.elapsed * 0.42) * 0.12 + this.pointerY * 0.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, orbitX, 4.0, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, orbitY, 4.0, dt);
      this.camera.position.z = this.baseCamZ;
      this.camera.lookAt(0, 1.85, 2.2);

      if (this.dogRig) {
        this.dogRig.tail.rotation.y = Math.sin(this.elapsed * 10.5) * 0.48;
        this.dogRig.head.rotation.y = Math.sin(this.elapsed * 1.4) * 0.15;
      }
      if (this.catRig) {
        this.catRig.tail.rotation.y = Math.sin(this.elapsed * 2.8) * 0.34;
        this.catRig.tailTip.rotation.y = Math.cos(this.elapsed * 3.5) * 0.42;
        this.catRig.head.rotation.y = Math.sin(this.elapsed * 1.1) * 0.14;
      }

      for (const v of this.vehicles) {
        v.x += v.speed * dt;
        if (v.speed > 0 && v.x > 34) v.x = -34;
        if (v.speed < 0 && v.x < -34) v.x = 34;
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

      for (let i = 0; i < EMBER_COUNT; i++) {
        const idx = i * 4;
        let ey = this.emberData[idx + 1] + dt * 0.26;
        if (ey > 3.6) ey = 0.7;
        this.emberData[idx + 1] = ey;
        const ex =
          this.emberData[idx] + Math.sin(this.elapsed * 1.1 + this.emberData[idx + 3]) * 0.14;
        const ez = this.emberData[idx + 2];
        const pulse = 0.65 + Math.sin(this.elapsed * 3.2 + this.emberData[idx + 3]) * 0.35;
        _emberDummy.position.set(ex, ey, ez);
        _emberDummy.scale.setScalar(pulse);
        _emberDummy.updateMatrix();
        this.emberMesh.setMatrixAt(i, _emberDummy.matrix);
      }
      this.emberMesh.instanceMatrix.needsUpdate = true;

      this.heroHouse?.update(this.elapsed, dt, 0.2, false);
      this.sideShops?.update(this.elapsed, dt, 0.2);
      this.distantLandscape?.update(this.elapsed, dt, 0);
      this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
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
    this.disposableTextures.forEach((t) => t.dispose());
    this.heroHouse?.dispose();
    this.sideShops?.dispose();
    this.distantLandscape?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
