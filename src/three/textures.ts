import * as THREE from 'three';
import { DISHES, getDishEffectivePrice, type DishId, type RupeeDenomination } from '../game/data';

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

const proceduralCanvasCache = new Map<string, HTMLCanvasElement>();

function getOrDrawCanvas(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void
): HTMLCanvasElement {
  const cached = proceduralCanvasCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, canvas);
  proceduralCanvasCache.set(key, canvas);
  return canvas;
}

const canvasPixelCache = new WeakMap<
  HTMLCanvasElement,
  { data: Uint8Array; width: number; height: number }
>();

/**
 * Extracts CPU RGBA8 pixel bytes (pre-flipped vertically) into a DataTexture configured
 * to upload via mutable texImage2D(RGBA8) + GLSL sRGBTransferEOTF when sRGB is requested.
 * This completely avoids Android Chrome/ANGLE HTMLCanvasElement SharedImage upload failures
 * and WebGL2 texStorage2D(SRGB8_ALPHA8)/generateMipmap driver bugs that render textures #000000 black.
 */
export function createSafeCanvasTexture(
  canvas: HTMLCanvasElement,
  sourceTex?: THREE.Texture
): THREE.DataTexture {
  let cached = canvasPixelCache.get(canvas);
  if (!cached) {
    const width = Math.max(1, canvas.width);
    const height = Math.max(1, canvas.height);
    const ctx = canvas.getContext('2d');
    const flipped = new Uint8Array(width * height * 4);
    if (ctx) {
      const raw = ctx.getImageData(0, 0, width, height).data;
      const rowBytes = width * 4;
      for (let y = 0; y < height; y++) {
        const srcStart = y * rowBytes;
        const dstStart = (height - 1 - y) * rowBytes;
        flipped.set(raw.subarray(srcStart, srcStart + rowBytes), dstStart);
      }
    }
    cached = { data: flipped, width, height };
    canvasPixelCache.set(canvas, cached);
  }

  const tex = new THREE.DataTexture(
    cached.data,
    cached.width,
    cached.height,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  tex.flipY = false;
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.unpackAlignment = 4;

  if (sourceTex) {
    tex.colorSpace = sourceTex.colorSpace;
    tex.wrapS = sourceTex.wrapS;
    tex.wrapT = sourceTex.wrapT;
    tex.repeat.copy(sourceTex.repeat);
    tex.offset.copy(sourceTex.offset);
    tex.center.copy(sourceTex.center);
    tex.rotation = sourceTex.rotation;
    tex.anisotropy = sourceTex.anisotropy;
  }

  const compatTex = tex as unknown as { isVideoTexture: boolean; update: () => void };
  compatTex.isVideoTexture = true;
  compatTex.update = () => {};
  tex.needsUpdate = true;
  return tex;
}

const TEXTURE_MATERIAL_SLOTS = [
  'map',
  'emissiveMap',
  'bumpMap',
  'roughnessMap',
  'metalnessMap',
  'normalMap',
  'alphaMap',
] as const;

export function sanitizeSceneCanvasTextures(root: THREE.Object3D): void {
  const converted = new Map<THREE.Texture, THREE.DataTexture>();
  root.traverse((obj) => {
    const matOrList = (obj as { material?: THREE.Material | THREE.Material[] }).material;
    if (!matOrList) return;
    const materials = Array.isArray(matOrList) ? matOrList : [matOrList];
    for (const mat of materials) {
      const record = mat as unknown as Record<string, unknown>;
      let touched = false;
      for (const slot of TEXTURE_MATERIAL_SLOTS) {
        const current = record[slot];
        if (!(current instanceof THREE.Texture)) continue;
        const img = current.image as unknown;
        if (
          typeof HTMLCanvasElement !== 'undefined' &&
          img instanceof HTMLCanvasElement
        ) {
          let safeTex = converted.get(current);
          if (!safeTex) {
            safeTex = createSafeCanvasTexture(img, current);
            converted.set(current, safeTex);
            current.dispose();
          }
          record[slot] = safeTex;
          touched = true;
        }
      }
      if (touched) {
        mat.needsUpdate = true;
      }
    }
  });
}

export function makeWoodTexture(
  baseHex = '#9c663b',
  grainHex = '#7c4d29',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(`wood:${baseHex}:${grainHex}`, 512, 512, (ctx) => {
    const rand = seededRand(42);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

  // Subtle multi-plank tone variation, fine fiber streaks & natural patina
  for (let p = 0; p < 8; p++) {
    const y = p * 64;
    const toneShift = (rand() - 0.5) * 18;
    ctx.fillStyle =
      toneShift > 0
        ? `rgba(255,235,210,${toneShift / 255})`
        : `rgba(30,15,5,${-toneShift / 255})`;
    ctx.fillRect(0, y, 512, 64);

    // Dark plank bevel groove
    ctx.fillStyle = 'rgba(28, 14, 6, 0.55)';
    ctx.fillRect(0, y, 512, 3);
    ctx.fillStyle = 'rgba(255, 220, 180, 0.12)';
    ctx.fillRect(0, y + 3, 512, 2);

    ctx.strokeStyle = grainHex;
    for (let g = 5; g < 60; g += 3) {
      ctx.globalAlpha = 0.12 + rand() * 0.22;
      ctx.lineWidth = 0.8 + rand() * 1.4;
      const w1 = (rand() - 0.5) * 6;
      const w2 = (rand() - 0.5) * 6;
      ctx.beginPath();
      ctx.moveTo(0, y + g);
      ctx.bezierCurveTo(170, y + g + w1, 340, y + g + w2, 512, y + g);
      ctx.stroke();
    }

    // Natural wood knot
    if (p % 2 === 0) {
      const kx = 60 + rand() * 390;
      const ky = y + 20 + rand() * 24;
      ctx.globalAlpha = 0.26;
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.ellipse(kx, ky, r * 6, r * 2.4, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Micro surface pores/dust patina
  ctx.globalAlpha = 1;
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(25,12,4,0.06)' : 'rgba(255,240,220,0.04)';
    ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 4, 1);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeWoodBumpTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('woodBump', 512, 512, (ctx) => {
    const rand = seededRand(101);

    ctx.fillStyle = '#848484';
    ctx.fillRect(0, 0, 512, 512);

    for (let p = 0; p < 8; p++) {
      const y = p * 64;
      ctx.fillStyle = '#242424';
      ctx.fillRect(0, y, 512, 3);
      ctx.strokeStyle = '#606060';
      for (let g = 5; g < 60; g += 3) {
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + g);
        ctx.bezierCurveTo(
          170,
          y + g + (rand() - 0.5) * 5,
          340,
          y + g + (rand() - 0.5) * 5,
          512,
          y + g
        );
        ctx.stroke();
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBrushedMetalBumpTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('brushedMetalBump', 256, 256, (ctx) => {
    const rand = seededRand(88);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y++) {
      const v = Math.floor(110 + rand() * 36);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 256, 1);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHammeredMetalBumpTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('hammeredMetalBump', 256, 256, (ctx) => {
    const rand = seededRand(77);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 280; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 5 + rand() * 7;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, '#555555');
      grad.addColorStop(0.7, '#999999');
      grad.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeContactShadowTexture(): THREE.Texture {
  const canvas = getOrDrawCanvas('contactShadow', 128, 128, (ctx) => {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(12, 8, 4, 0.58)');
    grad.addColorStop(0.5, 'rgba(12, 8, 4, 0.28)');
    grad.addColorStop(1, 'rgba(12, 8, 4, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  });
  return createSafeCanvasTexture(canvas);
}

export function makeSkyDomeTexture(): THREE.Texture {
  const canvas = getOrDrawCanvas('skyDomeGolden', 1024, 512, (ctx) => {
    const rand = seededRand(12);

    // Rich golden-hour Kathmandu Valley sky matching the home artwork
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 360);
    skyGrad.addColorStop(0, '#1b497d');
    skyGrad.addColorStop(0.32, '#3c77af');
    skyGrad.addColorStop(0.62, '#92b9cf');
    skyGrad.addColorStop(0.84, '#f0be7a');
    skyGrad.addColorStop(1, '#fae1b4');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Warm golden-hour sun bloom near the eastern-northern valley horizon
    const sunHalo = ctx.createRadialGradient(780, 270, 14, 780, 270, 270);
    sunHalo.addColorStop(0, 'rgba(255, 250, 224, 0.92)');
    sunHalo.addColorStop(0.24, 'rgba(253, 212, 134, 0.58)');
    sunHalo.addColorStop(0.6, 'rgba(245, 166, 78, 0.24)');
    sunHalo.addColorStop(1, 'rgba(245, 166, 78, 0)');
    ctx.fillStyle = sunHalo;
    ctx.fillRect(460, 0, 564, 512);

    // Sunlit golden-cream wispy clouds
    for (let i = 0; i < 28; i++) {
      const cx = rand() * 1024;
      const cy = 62 + rand() * 145;
      const rx = 56 + rand() * 98;
      const ry = 13 + rand() * 20;
      const isWarm = cy > 130 || cx > 540;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      g.addColorStop(
        0,
        isWarm ? 'rgba(255, 240, 206, 0.56)' : 'rgba(255, 250, 242, 0.44)'
      );
      g.addColorStop(1, 'rgba(255, 244, 220, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant warm alpenglow Himalayan snow silhouettes & Kathmandu foothills
    ctx.fillStyle = 'rgba(254, 241, 220, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, 314);
    for (let x = 0; x <= 1024; x += 28) {
      const h = 256 + Math.sin(x * 0.015) * 26 + Math.cos(x * 0.04) * 14;
      ctx.lineTo(x, h);
    }
    ctx.lineTo(1024, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(128, 108, 92, 0.44)';
    ctx.beginPath();
    ctx.moveTo(0, 334);
    for (let x = 0; x <= 1024; x += 24) {
      const h = 286 + Math.sin(x * 0.01 + 1.2) * 18 + Math.cos(x * 0.025) * 10;
      ctx.lineTo(x, h);
    }
    ctx.lineTo(1024, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeFoodTexture(
  kind: 'chiura' | 'choila' | 'bara' | 'chatamari' | 'aalu_tama' | 'dhau',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(`food:${kind}`, 512, 512, (ctx) => {
    const rand = seededRand(kind.length * 91 + 7);

  if (kind === 'chiura') {
    const base = ctx.createRadialGradient(256, 256, 20, 256, 256, 280);
    base.addColorStop(0, '#f8eed6');
    base.addColorStop(1, '#dfc89b');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2400; i++) {
      ctx.save();
      ctx.translate(rand() * 512, rand() * 512);
      ctx.rotate(rand() * Math.PI);
      const tone = rand();
      ctx.fillStyle =
        tone > 0.62 ? '#fffaf0' : tone > 0.25 ? '#efe2c1' : '#d2b886';
      const w = 7 + rand() * 6;
      const h = 2.6 + rand() * 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 96, 52, 0.22)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
  } else if (kind === 'choila') {
    const base = ctx.createRadialGradient(256, 256, 20, 256, 256, 280);
    base.addColorStop(0, '#7c1a13');
    base.addColorStop(1, '#4c0d09');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    // Marinated meat fiber + char spots + oil sheen + herbs/ginger
    for (let i = 0; i < 1200; i++) {
      const r = rand();
      const x = rand() * 512;
      const y = rand() * 512;
      ctx.fillStyle =
        r < 0.22
          ? '#1a0a06'
          : r < 0.62
            ? '#991b1b'
            : r < 0.82
              ? '#c2410c'
              : r < 0.92
                ? '#f59e0b'
                : '#15803d';
      ctx.beginPath();
      if (r >= 0.92) {
        // Fresh coriander / green chili fleck
        ctx.ellipse(x, y, 5, 2.2, rand() * Math.PI, 0, Math.PI * 2);
      } else {
        ctx.arc(x, y, 2 + rand() * 5.5, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    // Warm chili oil highlights
    for (let i = 0; i < 120; i++) {
      const gx = rand() * 512;
      const gy = rand() * 512;
      const g = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, 8);
      g.addColorStop(0, 'rgba(255, 215, 140, 0.32)');
      g.addColorStop(1, 'rgba(255, 215, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'bara') {
    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
    grad.addColorStop(0, '#d98a1f');
    grad.addColorStop(0.7, '#b45d0e');
    grad.addColorStop(0.95, '#78350f');
    grad.addColorStop(1, '#582409');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    // Porous lentil batter bubbles, crispy golden blisters & black urad dal flecks
    for (let i = 0; i < 1500; i++) {
      const r = rand();
      const x = rand() * 512;
      const y = rand() * 512;
      ctx.fillStyle =
        r < 0.18
          ? 'rgba(52, 20, 4, 0.68)'
          : r < 0.62
            ? 'rgba(245, 158, 11, 0.42)'
            : r < 0.88
              ? 'rgba(254, 240, 138, 0.35)'
              : 'rgba(120, 53, 15, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'chatamari') {
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    grad.addColorStop(0, '#fffbef');
    grad.addColorStop(0.75, '#fef0c7');
    grad.addColorStop(0.96, '#d97706');
    grad.addColorStop(1, '#92400e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle =
        rand() > 0.35 ? 'rgba(180,83,9,0.18)' : 'rgba(120,53,15,0.28)';
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 512, 1.2 + rand() * 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'aalu_tama') {
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    grad.addColorStop(0, '#d95314');
    grad.addColorStop(1, '#9a3412');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 650; i++) {
      const r = rand();
      ctx.fillStyle =
        r > 0.48
          ? 'rgba(251,191,36,0.48)'
          : r > 0.18
            ? 'rgba(127,29,29,0.38)'
            : 'rgba(22, 163, 74, 0.32)';
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 512, 2 + rand() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Floating glistening mustard-oil rings on hot broth
    for (let i = 0; i < 45; i++) {
      const ox = rand() * 512;
      const oy = rand() * 512;
      const rad = 5 + rand() * 14;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.52)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Rich Bhaktapur Juju Dhau with golden cream skin ripples, saffron strands & cardamom
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    grad.addColorStop(0, '#fffdf5');
    grad.addColorStop(0.8, '#fef6df');
    grad.addColorStop(1, '#f3dfb4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = 'rgba(217, 119, 6, 0.13)';
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 512, 4 + rand() * 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine crimson saffron threads & crushed pistachio flecks
    for (let i = 0; i < 28; i++) {
      const sx = 90 + rand() * 332;
      const sy = 90 + rand() * 332;
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 6, sy - 4, sx + 11, sy + 2);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(90 + rand() * 332, 90 + rand() * 332, 2 + rand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeFoodBumpTexture(
  kind: 'chiura' | 'choila' | 'bara' | 'chatamari' | 'dhau',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(`foodBump:${kind}`, 256, 256, (ctx) => {
    const rand = seededRand(kind.length * 131 + 19);

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    const count = kind === 'chiura' ? 950 : kind === 'dhau' ? 140 : 650;
    for (let i = 0; i < count; i++) {
      const v = rand() > 0.45 ? 165 + Math.floor(rand() * 70) : 55 + Math.floor(rand() * 60);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      if (kind === 'chiura') {
        ctx.ellipse(rand() * 256, rand() * 256, 4 + rand() * 3, 2, rand() * Math.PI, 0, Math.PI * 2);
      } else {
        ctx.arc(rand() * 256, rand() * 256, 1.5 + rand() * 4.5, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeTreeBarkTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('treeBark', 256, 512, (ctx) => {
    const rand = seededRand(404);

  ctx.fillStyle = '#4e3524';
  ctx.fillRect(0, 0, 256, 512);

  // Vertical fibrous bark ridges & warm umber/mossy variations
  for (let x = 0; x < 256; x += 4) {
    const tone = rand();
    ctx.fillStyle =
      tone > 0.65
        ? 'rgba(110, 79, 52, 0.45)'
        : tone > 0.3
          ? 'rgba(42, 26, 16, 0.55)'
          : 'rgba(84, 98, 56, 0.22)';
    ctx.fillRect(x, 0, 2 + rand() * 4, 512);
  }
  for (let i = 0; i < 380; i++) {
    const bx = rand() * 256;
    const by = rand() * 512;
    ctx.strokeStyle = rand() > 0.4 ? 'rgba(26, 15, 8, 0.7)' : 'rgba(145, 112, 82, 0.35)';
    ctx.lineWidth = 1 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.bezierCurveTo(
      bx + (rand() - 0.5) * 10,
      by + 25,
      bx + (rand() - 0.5) * 10,
      by + 55,
      bx + (rand() - 0.5) * 8,
      by + 75
    );
    ctx.stroke();
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeTreeBarkBumpTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('treeBarkBump', 256, 512, (ctx) => {
    const rand = seededRand(405);

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 420; i++) {
      const v = rand() > 0.5 ? 190 : 40;
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1.2 + rand() * 2.5;
      const bx = rand() * 256;
      const by = rand() * 512;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + (rand() - 0.5) * 8, by + 40 + rand() * 50);
      ctx.stroke();
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeLeafCanopyTexture(
  baseHex = '#2f6b2f',
  highlightHex = '#65a30d',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(`leafCanopy:${baseHex}:${highlightHex}`, 256, 256, (ctx) => {
    const rand = seededRand(baseHex.charCodeAt(1) * 53 + 9);

    ctx.fillStyle = '#1b401b';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 720; i++) {
      ctx.save();
      ctx.translate(rand() * 256, rand() * 256);
      ctx.rotate(rand() * Math.PI * 2);
      const t = rand();
      ctx.fillStyle = t > 0.65 ? highlightHex : t > 0.25 ? baseHex : '#1e4d23';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9 + rand() * 7, 4.5 + rand() * 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 45, 16, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeTerracottaTexture(baseHex = '#9a3412', maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas(`terracotta:${baseHex}`, 256, 256, (ctx) => {
    const rand = seededRand(55);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,180,0.08)' : 'rgba(30,10,4,0.12)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  });
  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeFabricTexture(baseHex: string, maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas(`fabric:${baseHex}`, 128, 128, (ctx) => {
    const rand = seededRand(baseHex.length * 31);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    // Subtle woven linen/cotton crosshatch
    for (let y = 0; y < 128; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(0, y, 128, 1);
    }
    for (let x = 0; x < 128; x += 2) {
      ctx.fillStyle = x % 4 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x, 0, 1, 128);
    }
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(rand() * 128, rand() * 128, 2, 2);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeGarmentTexture(
  baseHex: string,
  style: 'formal' | 'kurta' | 'puffer' | 'wool' | 'denim' | 'leather' | 'cotton',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(`garment:${baseHex}:${style}`, 256, 256, (ctx) => {
    const rand = seededRand(baseHex.charCodeAt(1) * 41 + style.length);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    if (style === 'cotton') {
      // Authentic handloom Nepali cotton weave + clear vertical cloth drape folds
      for (let x = 0; x < 256; x += 2) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(60,48,36,0.045)';
        ctx.fillRect(x, 0, 1, 256);
      }
      for (let y = 0; y < 256; y += 2) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(60,48,36,0.05)';
        ctx.fillRect(0, y, 256, 1);
      }
      // Natural vertical cloth drape ripples & fold shadows
      for (let fx = 18; fx < 256; fx += 40) {
        const foldGrad = ctx.createLinearGradient(fx - 16, 0, fx + 16, 0);
        foldGrad.addColorStop(0, 'rgba(0,0,0,0)');
        foldGrad.addColorStop(0.45, 'rgba(65,52,38,0.11)');
        foldGrad.addColorStop(0.68, 'rgba(255,255,255,0.075)');
        foldGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = foldGrad;
        ctx.fillRect(fx - 16, 0, 32, 256);
      }
      // Fine double-stitched hem line near bottom edge
      ctx.strokeStyle = 'rgba(60,48,36,0.14)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 244);
      ctx.lineTo(256, 244);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (style === 'formal') {
      // Crisp oxford cotton weave + subtle vertical pinstripes
      for (let x = 0; x < 256; x += 8) {
        ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.045)';
        ctx.fillRect(x, 0, 1, 256);
      }
      for (let y = 0; y < 256; y += 2) {
        ctx.fillStyle = 'rgba(0,0,0,0.032)';
        ctx.fillRect(0, y, 256, 1);
      }
    } else if (style === 'kurta') {
      // Handloom textured cotton weave with refined metallic zari hem trim
      for (let x = 0; x < 256; x += 3) {
        ctx.fillStyle = 'rgba(0,0,0,0.025)';
        ctx.fillRect(x, 0, 1, 256);
      }
      for (let y = 0; y < 256; y += 3) {
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(0, y, 256, 1);
      }
      ctx.fillStyle = 'rgba(217, 159, 44, 0.72)';
      ctx.fillRect(0, 232, 256, 3);
      ctx.fillRect(0, 245, 256, 2);
      for (let x = 10; x < 256; x += 16) {
        ctx.fillStyle = 'rgba(245, 198, 92, 0.75)';
        ctx.beginPath();
        ctx.arc(x, 239, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'puffer') {
      // Horizontal quilted jacket baffle stitching + light sheen
      for (let y = 32; y < 256; y += 42) {
        const g = ctx.createLinearGradient(0, y - 20, 0, y + 20);
        g.addColorStop(0, 'rgba(255,255,255,0.12)');
        g.addColorStop(0.5, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.28)');
        ctx.fillStyle = g;
        ctx.fillRect(0, y - 20, 256, 40);

        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
    } else if (style === 'wool') {
      // Tailored woven wool twill + subtle slub grain for Nepali Istakot / Topi
      for (let y = 0; y < 256; y += 5) {
        for (let x = 0; x < 256; x += 10) {
          ctx.strokeStyle = 'rgba(255,255,255,0.065)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 5, y + 3.5);
          ctx.lineTo(x + 10, y);
          ctx.stroke();
        }
      }
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(rand() * 256, rand() * 256, 2, 1.5);
      }
    } else if (style === 'denim') {
      // Diagonal denim twill + subtle seam fade
      for (let y = -256; y < 512; y += 4) {
        ctx.strokeStyle = y % 8 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.1)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y + 256);
        ctx.stroke();
      }
    } else {
      // Grained riding leather
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeLicensePlateTexture(
  plateText = '75 1234',
  bgHex = '#b91c1c',
  fgHex = '#ffffff',
  maxAniso = 4
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 118);

  const digits = plateText.replace(/[^\d]/g, '') || '1234';
  ctx.fillStyle = fgHex;
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(digits.slice(-4), 128, 66);

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

let cachedSkinBumpTex: THREE.DataTexture | null = null;

export function makeSkinBumpTexture(): THREE.DataTexture {
  if (cachedSkinBumpTex) return cachedSkinBumpTex;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const rand = seededRand(8191);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const pore =
        Math.sin(x * 0.65 + y * 0.25) * 14 +
        Math.cos(y * 0.72 - x * 0.18) * 14 +
        (rand() - 0.5) * 44;
      const v = Math.max(0, Math.min(255, Math.round(134 + pore)));
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  const compatTex = tex as unknown as { isVideoTexture: boolean; update: () => void };
  compatTex.isVideoTexture = true;
  compatTex.update = () => {};
  tex.needsUpdate = true;
  cachedSkinBumpTex = tex;
  return tex;
}

export function makeFaceTexture(
  skinHex: string,
  opts: {
    browHex?: string;
    mustache?: boolean;
    tika?: boolean;
    tikaStyle?: 'dot' | 'tilak';
    stubble?: boolean;
    wrinkles?: boolean;
    mood?: PatienceMood;
  } = {},
  maxAniso = 4
): THREE.Texture {
  const mood: PatienceMood = opts.mood ?? 'happy';
  const tikaStyle = opts.tikaStyle ?? 'tilak';
  const faceKey = `face:${skinHex}:${opts.browHex ?? ''}:${opts.mustache ? 1 : 0}:${opts.tika ? tikaStyle : 0}:${opts.stubble ? 1 : 0}:${opts.wrinkles ? 1 : 0}:${mood}`;
  const canvas = getOrDrawCanvas(faceKey, 1024, 512, (ctx) => {
    const rand = seededRand(skinHex.charCodeAt(1) * 29 + 11);

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle subsurface skin warmth & pore micro-texture across whole head
  for (let i = 0; i < 3600; i++) {
    const px = rand() * 1024;
    const py = rand() * 512;
    const r = 0.8 + rand() * 1.6;
    ctx.fillStyle =
      rand() > 0.48
        ? 'rgba(255, 232, 214, 0.036)'
        : rand() > 0.25
        ? 'rgba(115, 48, 22, 0.032)'
        : 'rgba(185, 76, 52, 0.025)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw in 512x256 UV coordinate space scaled x2 onto 1024x512 for pinpoint UV alignment
  ctx.save();
  ctx.scale(2, 2);

  // Face center is mapped at UV u = 0.5 (x = 256) on Three.js SphereGeometry with rotation.y = -Math.PI/2
  const cx = 256;

  // Forehead specular highlight, temple contour AO, neck & jawline depth
  const foreheadGlow = ctx.createRadialGradient(cx, 86, 4, cx, 86, 56);
  foreheadGlow.addColorStop(
    0,
    mood === 'angry' ? 'rgba(218, 68, 48, 0.22)' : 'rgba(255, 240, 224, 0.22)'
  );
  foreheadGlow.addColorStop(0.55, 'rgba(255, 236, 215, 0.08)');
  foreheadGlow.addColorStop(1, 'rgba(255, 240, 224, 0)');
  ctx.fillStyle = foreheadGlow;
  ctx.beginPath();
  ctx.arc(cx, 86, 56, 0, Math.PI * 2);
  ctx.fill();

  [-56, 56].forEach((tx) => {
    const templeAo = ctx.createRadialGradient(cx + tx, 118, 4, cx + tx, 118, 34);
    templeAo.addColorStop(0, 'rgba(72, 32, 16, 0.16)');
    templeAo.addColorStop(1, 'rgba(72, 32, 16, 0)');
    ctx.fillStyle = templeAo;
    ctx.beginPath();
    ctx.arc(cx + tx, 118, 34, 0, Math.PI * 2);
    ctx.fill();
  });

  const jawShadow = ctx.createRadialGradient(cx, 206, 16, cx, 206, 72);
  jawShadow.addColorStop(0, 'rgba(56, 24, 10, 0.24)');
  jawShadow.addColorStop(1, 'rgba(56, 24, 10, 0)');
  ctx.fillStyle = jawShadow;
  ctx.beginPath();
  ctx.arc(cx, 206, 72, 0, Math.PI * 2);
  ctx.fill();

  // Chin highlight cushion
  const chinGlow = ctx.createRadialGradient(cx, 193, 1, cx, 193, 12);
  chinGlow.addColorStop(0, 'rgba(255, 238, 220, 0.18)');
  chinGlow.addColorStop(1, 'rgba(255, 238, 220, 0)');
  ctx.fillStyle = chinGlow;
  ctx.beginPath();
  ctx.arc(cx, 193, 12, 0, Math.PI * 2);
  ctx.fill();

  // Cheekbone blush + realistic zygomatic highlight + under-eye tear-trough & orbital AO
  const cheekAlpha =
    mood === 'angry' ? 0.36 : mood === 'happy' ? 0.32 : mood === 'calm' ? 0.28 : 0.16;
  const cheekColor =
    mood === 'angry' ? `rgba(218, 48, 38, ${cheekAlpha})` : `rgba(224, 86, 62, ${cheekAlpha})`;

  [-35, 35].forEach((ox) => {
    const cheek = ctx.createRadialGradient(cx + ox, 151, 3, cx + ox, 151, 29);
    cheek.addColorStop(0, cheekColor);
    cheek.addColorStop(0.55, `rgba(220, 82, 58, ${cheekAlpha * 0.45})`);
    cheek.addColorStop(1, 'rgba(220, 82, 58, 0)');
    ctx.fillStyle = cheek;
    ctx.beginPath();
    ctx.arc(cx + ox, 151, 29, 0, Math.PI * 2);
    ctx.fill();

    // Soft cheekbone upper highlight
    const malar = ctx.createRadialGradient(cx + ox * 0.96, 140, 1, cx + ox * 0.96, 140, 14);
    malar.addColorStop(0, 'rgba(255, 238, 224, 0.16)');
    malar.addColorStop(1, 'rgba(255, 238, 224, 0)');
    ctx.fillStyle = malar;
    ctx.beginPath();
    ctx.arc(cx + ox * 0.96, 140, 14, 0, Math.PI * 2);
    ctx.fill();

    // Eye-socket orbital shadow
    const socket = ctx.createRadialGradient(cx + ox * 0.75, 123, 3, cx + ox * 0.75, 123, 20);
    socket.addColorStop(0, mood === 'angry' ? 'rgba(58, 22, 11, 0.36)' : 'rgba(68, 34, 18, 0.24)');
    socket.addColorStop(1, 'rgba(68, 34, 18, 0)');
    ctx.fillStyle = socket;
    ctx.beginPath();
    ctx.arc(cx + ox * 0.75, 123, 20, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft nasolabial folds framing nose-to-mouth
  [-1, 1].forEach((side) => {
    ctx.strokeStyle =
      mood === 'happy' ? 'rgba(92, 42, 20, 0.22)' : 'rgba(84, 38, 18, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + side * 12, 149);
    ctx.quadraticCurveTo(cx + side * 24, 161, cx + side * 25, 177);
    ctx.stroke();
  });

  // Photorealistic multi-layered human eyes + tear ducts + radial iris + hair-stroke brows
  [-25.5, 25.5].forEach((ex) => {
    const sideSign = ex < 0 ? -1 : 1;
    const eyeRy = mood === 'worried' ? 6.8 : mood === 'angry' ? 5.1 : 6.4;

    // Pinkish inner tear-duct caruncle
    const innerCornerX = cx + ex - sideSign * 10.6;
    ctx.fillStyle = 'rgba(205, 108, 96, 0.72)';
    ctx.beginPath();
    ctx.ellipse(innerCornerX, 124.5, 2.3, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Almond-shaped sclera with subtle edge shadow (not stark white cutout)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx + ex - 11.4, 124.4);
    ctx.quadraticCurveTo(cx + ex, 124 - eyeRy * 1.48, cx + ex + 11.4, 124.4);
    ctx.quadraticCurveTo(cx + ex, 124 + eyeRy * 1.42, cx + ex - 11.4, 124.4);
    ctx.closePath();

    const scleraGrad = ctx.createRadialGradient(cx + ex, 124, 2, cx + ex, 124, 12);
    scleraGrad.addColorStop(0, '#fcfaf7');
    scleraGrad.addColorStop(0.75, '#f2ece4');
    scleraGrad.addColorStop(1, '#d8c9bc');
    ctx.fillStyle = scleraGrad;
    ctx.fill();
    ctx.clip();

    // Upper eyelid ambient cast shadow on top of eyeball
    ctx.fillStyle = 'rgba(58, 28, 16, 0.18)';
    ctx.fillRect(cx + ex - 12, 116.5, 24, 4.2);

    // Rich radial-fibred Nepali dark hazel-brown iris + limbal ring
    const pupilShiftY = mood === 'angry' ? 0.65 : mood === 'worried' ? -0.35 : 0;
    const irisY = 124.1 + pupilShiftY;
    const irisGrad = ctx.createRadialGradient(cx + ex, irisY, 1.2, cx + ex, irisY, 5.6);
    irisGrad.addColorStop(0, '#5a3219');
    irisGrad.addColorStop(0.55, '#3b2010');
    irisGrad.addColorStop(0.88, '#221006');
    irisGrad.addColorStop(1, '#120803');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx + ex, irisY, 5.55, 0, Math.PI * 2);
    ctx.fill();

    // Subtle radial iris crypt lines
    ctx.strokeStyle = 'rgba(180, 115, 65, 0.34)';
    ctx.lineWidth = 0.45;
    for (let f = 0; f < 14; f++) {
      const ang = (f * Math.PI * 2) / 14 + 0.15;
      ctx.beginPath();
      ctx.moveTo(cx + ex + Math.cos(ang) * 2.1, irisY + Math.sin(ang) * 2.1);
      ctx.lineTo(cx + ex + Math.cos(ang) * 4.5, irisY + Math.sin(ang) * 4.5);
      ctx.stroke();
    }

    // Crisp pupil + double natural corneal catchlights
    ctx.fillStyle = '#070709';
    ctx.beginPath();
    ctx.arc(cx + ex, irisY, 2.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.beginPath();
    ctx.arc(cx + ex + 1.55, irisY - 1.65, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 232, 0.55)';
    ctx.beginPath();
    ctx.arc(cx + ex - 1.35, irisY + 1.45, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (mood === 'angry') {
      // Stern lowered inner-slanted upper eyelid hood
      ctx.fillStyle = skinHex;
      ctx.beginPath();
      ctx.moveTo(cx + ex - 12, 116.5);
      ctx.lineTo(cx + ex + 12, 116.5);
      if (sideSign < 0) {
        ctx.lineTo(cx + ex + 12, 123.5);
        ctx.lineTo(cx + ex - 12, 119.5);
      } else {
        ctx.lineTo(cx + ex + 12, 119.5);
        ctx.lineTo(cx + ex - 12, 123.5);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(22, 10, 5, 0.94)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (sideSign < 0) {
        ctx.moveTo(cx + ex - 11.5, 119.5);
        ctx.lineTo(cx + ex + 11.5, 123.5);
      } else {
        ctx.moveTo(cx + ex - 11.5, 123.5);
        ctx.lineTo(cx + ex + 11.5, 119.5);
      }
      ctx.stroke();
    } else {
      // Upper lash line + fine individual lash ticks + upper eyelid crease
      ctx.strokeStyle = 'rgba(28, 13, 6, 0.9)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx + ex - 11.2, 124.2);
      ctx.quadraticCurveTo(cx + ex, 123.4 - eyeRy * 1.45, cx + ex + 11.2, 124.2);
      ctx.stroke();

      // Delicate upper eyelash fibers along outer half
      ctx.lineWidth = 0.7;
      for (let l = -4; l <= 4; l++) {
        const lx = cx + ex + l * 2.1;
        const t = Math.abs(l) / 5;
        const ly = 123.5 - eyeRy * (1.28 - t * 0.55);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + sideSign * 0.9, ly - 1.8);
        ctx.stroke();
      }

      // Soft lower lid margin + eyelid fold
      ctx.strokeStyle = 'rgba(92, 46, 26, 0.36)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(cx + ex - 9.5, 124.8);
      ctx.quadraticCurveTo(cx + ex, 124.6 + eyeRy * 1.32, cx + ex + 9.5, 124.8);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(82, 42, 22, 0.45)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.ellipse(cx + ex, 119.0, 11.0, 4.2, 0, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    if (mood === 'happy') {
      // Warm cheerful lower-lid smiling crease + subtle crow's-feet
      ctx.strokeStyle = 'rgba(116, 52, 28, 0.42)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(cx + ex, 128.4, 9.2, 3.0, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    // Layered natural eyebrow with hair-strokes (preserving clear mood silhouette)
    const browColor = opts.browHex ?? '#1c1917';
    let bStartY = 108.5;
    let bMidY = 101.8;
    let bEndY = 108.5;
    let browThick = 3.8;
    if (mood === 'calm') {
      bStartY = 110;
      bMidY = 104.5;
      bEndY = 109.5;
    } else if (mood === 'worried') {
      browThick = 4.2;
      if (sideSign < 0) {
        bStartY = 113.5;
        bMidY = 107.2;
        bEndY = 102.5;
      } else {
        bStartY = 102.5;
        bMidY = 107.2;
        bEndY = 113.5;
      }
    } else if (mood === 'angry') {
      browThick = 4.8;
      if (sideSign < 0) {
        bStartY = 103.5;
        bMidY = 108;
        bEndY = 115;
      } else {
        bStartY = 115;
        bMidY = 108;
        bEndY = 103.5;
      }
    }

    ctx.strokeStyle = browColor;
    ctx.globalAlpha = 0.52;
    ctx.lineCap = 'round';
    ctx.lineWidth = browThick;
    ctx.beginPath();
    ctx.moveTo(cx + ex - 12, bStartY);
    ctx.quadraticCurveTo(cx + ex, bMidY, cx + ex + 12, bEndY);
    ctx.stroke();

    // Individual directional eyebrow hairs layered on top
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 1.1;
    for (let h = 0; h <= 16; h++) {
      const t = h / 16;
      const omt = 1 - t;
      const bx = cx + ex - 12.2 + t * 24.4;
      const by = omt * omt * bStartY + 2 * omt * t * bMidY + t * t * bEndY;
      ctx.beginPath();
      ctx.moveTo(bx - 0.8, by + 1.5);
      ctx.lineTo(bx + 1.4, by - 1.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });

  if (mood === 'angry') {
    ctx.strokeStyle = 'rgba(72, 24, 12, 0.58)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(cx - 5.8, 105);
    ctx.lineTo(cx - 4.2, 116);
    ctx.moveTo(cx + 5.8, 105);
    ctx.lineTo(cx + 4.2, 116);
    ctx.stroke();
  } else if (mood === 'worried') {
    ctx.strokeStyle = 'rgba(85, 44, 24, 0.34)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - 18, 94);
    ctx.quadraticCurveTo(cx, 91, cx + 18, 94);
    ctx.stroke();

    ctx.fillStyle = 'rgba(186, 230, 253, 0.88)';
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.72)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(cx + 46, 93);
    ctx.quadraticCurveTo(cx + 51, 101, cx + 46, 105);
    ctx.quadraticCurveTo(cx + 41, 101, cx + 46, 93);
    ctx.fill();
    ctx.stroke();
  }

  // Sculpted Nose bridge gradient, nasal tip highlight, nostril alar creases & philtrum
  const noseGlow = ctx.createLinearGradient(cx, 124, cx, 151);
  noseGlow.addColorStop(0, 'rgba(255, 240, 224, 0.24)');
  noseGlow.addColorStop(0.75, 'rgba(255, 236, 214, 0.3)');
  noseGlow.addColorStop(1, 'rgba(255, 236, 214, 0.08)');
  ctx.fillStyle = noseGlow;
  ctx.beginPath();
  ctx.ellipse(cx, 137, 3.2, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();

  [-1, 1].forEach((side) => {
    // Nose bridge side shading + alar wing crease
    ctx.strokeStyle = 'rgba(78, 34, 16, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + side * 4.5, 127);
    ctx.quadraticCurveTo(cx + side * 6.0, 143, cx + side * 9.0, 149);
    ctx.quadraticCurveTo(cx + side * 8.2, 154, cx + side * 4.8, 153);
    ctx.stroke();

    // Nostril depth
    ctx.fillStyle = 'rgba(62, 24, 12, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx + side * 4.9, 152.2, 3.0, 1.75, side * 0.22, 0, Math.PI * 2);
    ctx.fill();
  });

  // Philtrum groove & cupid's bow shadow
  const philtrumGrad = ctx.createLinearGradient(cx - 3.5, 155, cx + 3.5, 155);
  philtrumGrad.addColorStop(0, 'rgba(82, 36, 16, 0)');
  philtrumGrad.addColorStop(0.5, 'rgba(82, 36, 16, 0.16)');
  philtrumGrad.addColorStop(1, 'rgba(82, 36, 16, 0)');
  ctx.fillStyle = philtrumGrad;
  ctx.fillRect(cx - 3.5, 155, 7, 14);

  // Expressive sculpted lips & teeth (clearly readable per mood)
  if (mood === 'happy') {
    // Upper cupid's bow lip + open smiling teeth + glossy lower lip
    ctx.fillStyle = 'rgba(136, 48, 44, 0.9)';
    ctx.beginPath();
    ctx.moveTo(cx - 22, 172);
    ctx.quadraticCurveTo(cx - 7, 166.5, cx, 169.5);
    ctx.quadraticCurveTo(cx + 7, 166.5, cx + 22, 172);
    ctx.quadraticCurveTo(cx + 15, 188, cx, 188);
    ctx.quadraticCurveTo(cx - 15, 188, cx - 22, 172);
    ctx.fill();

    // Natural ivory teeth with subtle tooth dividers
    ctx.fillStyle = '#fbf4ea';
    ctx.beginPath();
    ctx.moveTo(cx - 17, 173.4);
    ctx.quadraticCurveTo(cx, 175.4, cx + 17, 173.4);
    ctx.quadraticCurveTo(cx + 11, 182.2, cx, 182.2);
    ctx.quadraticCurveTo(cx - 11, 182.2, cx - 17, 173.4);
    ctx.fill();

    ctx.strokeStyle = 'rgba(160, 140, 125, 0.35)';
    ctx.lineWidth = 0.65;
    for (let t = -2; t <= 2; t++) {
      ctx.beginPath();
      ctx.moveTo(cx + t * 5.2, 174);
      ctx.lineTo(cx + t * 5.0, 181);
      ctx.stroke();
    }

    // Lower lip moist highlight
    ctx.fillStyle = 'rgba(255, 226, 222, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, 184.6, 8.5, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(90, 26, 20, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 172);
    ctx.quadraticCurveTo(cx, 189.2, cx + 22, 172);
    ctx.stroke();
  } else if (mood === 'calm') {
    ctx.fillStyle = 'rgba(140, 58, 52, 0.86)';
    ctx.beginPath();
    ctx.moveTo(cx - 18.5, 173.2);
    ctx.quadraticCurveTo(cx - 6, 168.4, cx, 171.2);
    ctx.quadraticCurveTo(cx + 6, 168.4, cx + 18.5, 173.2);
    ctx.quadraticCurveTo(cx, 184.2, cx - 18.5, 173.2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 224, 218, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, 177.2, 7.5, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(84, 30, 22, 0.78)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(cx - 18.5, 173.2);
    ctx.quadraticCurveTo(cx, 180.8, cx + 18.5, 173.2);
    ctx.stroke();
  } else if (mood === 'worried') {
    ctx.fillStyle = 'rgba(128, 50, 44, 0.82)';
    ctx.beginPath();
    ctx.ellipse(cx, 177.5, 13.8, 5.2, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(cx, 176.5, cx - 13.8, 177.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(65, 22, 16, 0.88)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 16, 181);
    ctx.quadraticCurveTo(cx - 6, 172, cx, 173);
    ctx.quadraticCurveTo(cx + 6, 172, cx + 16, 181);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(98, 28, 24, 0.88)';
    ctx.beginPath();
    ctx.moveTo(cx - 19, 183.5);
    ctx.quadraticCurveTo(cx, 168.5, cx + 19, 183.5);
    ctx.quadraticCurveTo(cx, 174.5, cx - 19, 183.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(54, 14, 10, 0.94)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 19, 183.5);
    ctx.quadraticCurveTo(cx, 168.5, cx + 19, 183.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(72, 28, 14, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 9, 187);
    ctx.quadraticCurveTo(cx, 184.5, cx + 9, 187);
    ctx.stroke();
  }

  if (opts.mustache) {
    const mCol = opts.browHex ?? '#1c1917';
    ctx.fillStyle = mCol;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(cx - 24, 166.5);
    ctx.quadraticCurveTo(cx, 155, cx + 24, 166.5);
    ctx.quadraticCurveTo(cx + 12, 169, cx, 163.5);
    ctx.quadraticCurveTo(cx - 12, 169, cx - 24, 166.5);
    ctx.fill();

    // Fine mustache hair strokes for natural texture
    ctx.strokeStyle = mCol;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 0.95;
    for (let mh = -18; mh <= 18; mh += 1.6) {
      const sign = mh < 0 ? -1 : 1;
      const topY = 159.8 + Math.abs(mh) * 0.16;
      ctx.beginPath();
      ctx.moveTo(cx + mh, topY);
      ctx.lineTo(cx + mh + sign * 2.4, topY + 5.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  if (opts.stubble) {
    // Organic individual jawline stubble hairs instead of flat grey smudge
    ctx.fillStyle = 'rgba(28, 22, 18, 0.34)';
    for (let s = 0; s < 320; s++) {
      const ang = rand() * Math.PI;
      const rad = 14 + rand() * 24;
      const sx = cx + Math.cos(ang) * rad * 1.12;
      const sy = 179 + Math.sin(ang) * rad * 0.72;
      if (sy > 176 && Math.abs(sx - cx) < 35) {
        ctx.fillRect(sx, sy, 0.9, 1.3);
      }
    }
  }

  if (opts.wrinkles) {
    ctx.strokeStyle = 'rgba(85, 44, 24, 0.32)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(cx - 21, 92);
    ctx.quadraticCurveTo(cx, 90, cx + 21, 92);
    ctx.moveTo(cx - 17, 85);
    ctx.quadraticCurveTo(cx, 83, cx + 17, 85);
    // Subtle smile lines & eye-corner crow's feet
    [-1, 1].forEach((side) => {
      ctx.moveTo(cx + side * 37, 122);
      ctx.lineTo(cx + side * 43, 120);
      ctx.moveTo(cx + side * 37, 125.5);
      ctx.lineTo(cx + side * 43, 127.5);
    });
    ctx.stroke();
  }

  if (opts.tika) {
    if (tikaStyle === 'tilak') {
      // Crisp vertical elongated red Nepali tilak/tika centered on the forehead
      const tilakGrad = ctx.createLinearGradient(cx, 91, cx, 110);
      tilakGrad.addColorStop(0, '#b91c1c');
      tilakGrad.addColorStop(0.45, '#ef4444');
      tilakGrad.addColorStop(1, '#dc2626');
      ctx.fillStyle = tilakGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 3.6, 92.5);
      ctx.lineTo(cx + 3.6, 92.5);
      ctx.quadraticCurveTo(cx + 3.4, 102, cx, 109.5);
      ctx.quadraticCurveTo(cx - 3.4, 102, cx - 3.6, 92.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(127, 29, 29, 0.65)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = 'rgba(254, 226, 226, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 0.8, 97.5, 1.0, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Classic round sindoor tika with subtle highlight
      const tikaGrad = ctx.createRadialGradient(cx, 102, 0.5, cx, 102, 4.8);
      tikaGrad.addColorStop(0, '#ef4444');
      tikaGrad.addColorStop(0.7, '#dc2626');
      tikaGrad.addColorStop(1, '#991b1b');
      ctx.fillStyle = tikaGrad;
      ctx.beginPath();
      ctx.arc(cx, 102, 4.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.beginPath();
      ctx.arc(cx - 1.1, 100.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBrickWallTexture(
  brickHex = '#9a3412',
  mortarHex = '#c7b8a1',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(`brick:${brickHex}:${mortarHex}`, 256, 256, (ctx) => {
    const rand = seededRand(brickHex.charCodeAt(1) * 19);

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);

  const rows = 12;
  const cols = 6;
  const rh = 256 / rows;
  const cw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = (rand() - 0.5) * 0.25;
      ctx.fillStyle = brickHex;
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
      ctx.fillStyle = shade > 0 ? `rgba(255,215,175,${shade})` : `rgba(20,8,4,${-shade})`;
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }

  // Subtle street-level aging & clay texture noise
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(20,10,5,0.08)' : 'rgba(255,230,200,0.05)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeNewariWindowTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('newariWindow', 256, 256, (ctx) => {
    ctx.fillStyle = '#3b1d0f';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#6b3a1e';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 236);

    const glassGrad = ctx.createLinearGradient(0, 24, 256, 232);
    glassGrad.addColorStop(0, '#1e293b');
    glassGrad.addColorStop(0.55, '#334155');
    glassGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(26, 26, 204, 204);

    ctx.strokeStyle = '#4a2511';
    ctx.lineWidth = 7;
    for (let i = 1; i < 4; i++) {
      const p = 26 + (204 / 4) * i;
      ctx.beginPath();
      ctx.moveTo(p, 26);
      ctx.lineTo(p, 230);
      ctx.moveTo(26, p);
      ctx.lineTo(230, p);
      ctx.stroke();
    }

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#6b3a1e';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = 26 + c * 51;
        const y = 26 + r * 51;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 25);
        ctx.lineTo(x + 25, y + 8);
        ctx.lineTo(x + 43, y + 25);
        ctx.lineTo(x + 25, y + 43);
        ctx.closePath();
        ctx.stroke();
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeStonePavementTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('stonePavement', 512, 256, (ctx) => {
    const rand = seededRand(212);

    ctx.fillStyle = '#57534e';
    ctx.fillRect(0, 0, 512, 256);

    const w = 64;
    const h = 42.6;
    for (let r = 0; r < 6; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 9; c++) {
        const v = 128 + Math.floor((rand() - 0.5) * 28);
        ctx.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 4})`;
        ctx.fillRect(c * w + off + 2, r * h + 2, w - 4, h - 4);
      }
    }

    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(rand() * 512, rand() * 256, 2, 2);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeCalendarTexture(
  maxAniso = 4,
  now: Date = new Date()
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#faf5ed';
  ctx.fillRect(0, 0, 256, 320);

  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 256, 62);

  // Decorative Newari sun-moon crest + numeric month/year (no letters)
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(44, 31, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${year} · ${String(month + 1).padStart(2, '0')}`, 142, 40);

  // Decorative weekday indicator dots (no letters)
  for (let col = 0; col < 7; col++) {
    ctx.fillStyle = col === 6 ? '#dc2626' : '#a8a29e';
    ctx.beginPath();
    ctx.arc(26 + col * 34, 82, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  ctx.font = 'bold 16px monospace';
  for (let d = 1; d <= daysInMonth; d++) {
    const idx = firstDay + (d - 1);
    const row = Math.floor(idx / 7);
    const col = idx % 7;
    const x = 26 + col * 34;
    const y = 114 + row * 38;

    ctx.fillStyle = d === today ? '#b91c1c' : col === 6 ? '#dc2626' : '#292524';
    ctx.fillText(String(d), x, y);

    if (d === today) {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - 5, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeMenuBoardTexture(
  unlockedDishes: DishId[],
  priceMultiplier: number,
  drinkBonusRs: number,
  maxAniso = 4
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Carved wooden frame & matte chalkboard slate
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, 768, 768);
  ctx.fillStyle = '#17211b';
  ctx.fillRect(24, 24, 720, 720);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 704, 704);

  // Header title on chalkboard
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 34px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('नेवारी खाजा मेनु · MENU', 384, 82);

  // Subtle decorative chalk divider
  ctx.strokeStyle = 'rgba(253,230,138,0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 108);
  ctx.lineTo(712, 108);
  ctx.stroke();

  const dishSwatches: Record<DishId, { plate: string; accent: string }> = {
    chiura_choila: { plate: '#65a30d', accent: '#b91c1c' },
    bara: { plate: '#d97706', accent: '#fef08a' },
    aalu_tama: { plate: '#9a3412', accent: '#facc15' },
    yomari: { plate: '#65a30d', accent: '#fffbeb' },
    chatamari: { plate: '#e7e5e4', accent: '#ea580c' },
    juju_dhau: { plate: '#c2410c', accent: '#fffbeb' },
    thwon_aila: { plate: '#f59e0b', accent: '#f5f5f4' },
    samay_baji: { plate: '#fbbf24', accent: '#991b1b' },
    bhutan: { plate: '#e7e5e4', accent: '#7f1d1d' },
    kwati: { plate: '#7c2d12', accent: '#65a30d' },
    kachela: { plate: '#65a30d', accent: '#dc2626' },
    sel_roti: { plate: '#f59e0b', accent: '#ea580c' },
    chyang_baji: { plate: '#fffbeb', accent: '#f59e0b' },
    sanya_khuna: { plate: '#9a3412', accent: '#fde047' },
    khaja_platter: { plate: '#65a30d', accent: '#d97706' },
    bhoj_thali: { plate: '#fbbf24', accent: '#c2410c' },
  };

  const visible = DISHES.filter((d) => unlockedDishes.includes(d.id));
  const twoCols = visible.length > 8;
  const rowStep = twoCols ? 68 : Math.min(68, Math.floor(575 / Math.max(1, visible.length)));

  visible.forEach((dish, idx) => {
    const col = twoCols && idx >= 8 ? 1 : 0;
    const row = twoCols ? idx % 8 : idx;
    const y = 160 + row * rowStep;
    const xIcon = twoCols ? (col === 0 ? 64 : 408) : 76;
    const xText = twoCols ? (col === 0 ? 90 : 434) : 112;
    const xPrice = twoCols ? (col === 0 ? 364 : 714) : 708;
    const price = getDishEffectivePrice(dish, priceMultiplier, drinkBonusRs);
    const swatch = dishSwatches[dish.id];

    // Dish icon swatch
    ctx.fillStyle = swatch.plate;
    ctx.beginPath();
    ctx.arc(xIcon, y - 6, twoCols ? 13 : 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = swatch.accent;
    ctx.beginPath();
    ctx.arc(xIcon, y - 6, twoCols ? 6 : 7, 0, Math.PI * 2);
    ctx.fill();

    // Dish Name (Roman + subtle Nepali in 1-col mode)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#faf5ed';
    ctx.font = twoCols
      ? 'bold 21px "Plus Jakarta Sans", sans-serif'
      : 'bold 27px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(dish.romanName, xText, y + 2, twoCols ? 196 : 330);

    if (!twoCols) {
      ctx.fillStyle = 'rgba(253, 230, 138, 0.8)';
      ctx.font = '600 18px "Noto Sans Devanagari", sans-serif';
      ctx.fillText(dish.nepaliName, xText, y + 24, 240);
    }

    // Subtle dotted chalk line from name to price in 1-col mode
    if (!twoCols) {
      ctx.strokeStyle = 'rgba(250, 245, 237, 0.22)';
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(455, y - 4);
      ctx.lineTo(598, y - 4);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Price
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.font = twoCols ? 'bold 21px monospace' : 'bold 27px monospace';
    ctx.fillText(twoCols ? `${price}` : `Rs.${price}`, xPrice, y + 3);
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeSignTexture(
  text: string,
  bgHex: string,
  fgHex: string,
  maxAniso = 4
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  // Decorative Newari stepped border & shop signboard text
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 92);

  if (text && text.trim().length > 0) {
    ctx.fillStyle = fgHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(text, 256, 66, 444);
  } else {
    ctx.fillStyle = fgHex;
    [128, 256, 384].forEach((cx, i) => {
      const r = i === 1 ? 26 : 14;
      ctx.beginPath();
      ctx.moveTo(cx, 64 - r);
      ctx.lineTo(cx + r, 64);
      ctx.lineTo(cx, 64 + r);
      ctx.lineTo(cx - r, 64);
      ctx.closePath();
      ctx.fill();
    });
  }

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeJarLabelTexture(
  title: string,
  bgHex: string,
  fgHex = '#1c1512',
  maxAniso = 4
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 228, 100);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 128, 66, 212);

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeQRTexture(maxAniso = 4): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 320);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 48);
  // White coin emblem on top red bar (no text)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(128, 24, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#18181b';
  const startX = 40;
  const startY = 72;
  const cell = 11;
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 16; c++) {
      const corner =
        (r < 4 && c < 4) || (r < 4 && c > 11) || (r > 11 && c < 4);
      const fill = corner || ((r * 7 + c * 13) % 3 === 0);
      if (fill) {
        ctx.fillRect(startX + c * cell, startY + r * cell, cell - 1, cell - 1);
      }
    }
  }

  // Green verification badge at bottom (no text)
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(128, 282, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(120, 282);
  ctx.lineTo(126, 288);
  ctx.lineTo(137, 275);
  ctx.stroke();

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBanknoteTexture(
  value: RupeeDenomination,
  maxAniso = 4
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const map: Record<RupeeDenomination, { bg: string; border: string }> = {
    5: { bg: '#f3e5d8', border: '#9a3412' },
    10: { bg: '#efe1d1', border: '#78350f' },
    20: { bg: '#fde6d2', border: '#c2410c' },
    50: { bg: '#e2e8f0', border: '#1e40af' },
    100: { bg: '#dcfce7', border: '#166534' },
    500: { bg: '#fef3c7', border: '#92400e' },
    1000: { bg: '#fce7f3', border: '#9d174d' },
  };
  const cfg = map[value];

  ctx.fillStyle = cfg.bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = cfg.border;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  // Security oval seal + pure numeric denomination (no words)
  ctx.fillStyle = cfg.border;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.ellipse(54, 64, 24, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = cfg.border;
  ctx.font = 'bold 52px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(value), 148, 66);

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeRoadTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('roadAsphalt', 512, 256, (ctx) => {
    const rand = seededRand(33);

    ctx.fillStyle = '#33343a';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle asphalt aggregate texture & worn tire lanes
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    ctx.fillRect(0, 48, 512, 34);
    ctx.fillRect(0, 174, 512, 34);

    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(rand() * 512, rand() * 256, 2, 2);
    }

    ctx.fillStyle = 'rgba(250,204,21,0.5)';
    ctx.fillRect(0, 8, 512, 4);
    ctx.fillRect(0, 244, 512, 4);

    ctx.fillStyle = '#e5e7eb';
    for (let x = 20; x < 512; x += 110) {
      ctx.fillRect(x, 122, 62, 10);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeDhakaTexture(
  maxAniso = 4,
  repeatX = 2,
  repeatY = 1
): THREE.Texture {
  const canvas = getOrDrawCanvas('dhakaPattern', 512, 256, (ctx) => {
    // Rich crimson-maroon woven cotton base
    ctx.fillStyle = '#8b141a';
    ctx.fillRect(0, 0, 512, 256);

  // Subtle horizontal & vertical handloom cotton thread slub texture
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(69, 10, 10, 0.24)' : 'rgba(254, 226, 226, 0.06)';
    ctx.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x, 0, 1, 256);
  }

  // Top & Bottom traditional woven Patti border bands
  const drawBorderBand = (yTop: number) => {
    ctx.fillStyle = '#2b060a';
    ctx.fillRect(0, yTop, 512, 30);

    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, yTop + 4, 512, 3);
    ctx.fillRect(0, yTop + 23, 512, 3);

    // Fine ivory & green micro-sawtooth teeth along border
    for (let x = 0; x < 512; x += 16) {
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(x, yTop + 15);
      ctx.lineTo(x + 8, yTop + 8);
      ctx.lineTo(x + 16, yTop + 15);
      ctx.lineTo(x + 8, yTop + 22);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#15803d';
      ctx.fillRect(x + 6, yTop + 13, 4, 4);
    }
  };

  drawBorderBand(0);
  drawBorderBand(226);

  // 8 intricate Palpali Dhaka stepped geometric medallions across 512px (64px per motif)
  const accentColors = ['#eab308', '#15803d', '#fef3c7', '#0284c7'];
  const cellW = 64;
  const cy = 128;

  for (let i = 0; i < 8; i++) {
    const cx = i * cellW + cellW / 2;
    const primary = accentColors[i % accentColors.length];
    const secondary = accentColors[(i + 2) % accentColors.length];

    // Subtle diagonal X-lattice threads connecting neighboring motifs
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 32, 38);
    ctx.lineTo(cx + 32, 218);
    ctx.moveTo(cx + 32, 38);
    ctx.lineTo(cx - 32, 218);
    ctx.stroke();

    // Outer charcoal outline diamond
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 76);
    ctx.lineTo(cx + 28, cy);
    ctx.lineTo(cx, cy + 76);
    ctx.lineTo(cx - 28, cy);
    ctx.closePath();
    ctx.fill();

    // Ivory stepped frame diamond
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 68);
    ctx.lineTo(cx + 24, cy);
    ctx.lineTo(cx, cy + 68);
    ctx.lineTo(cx - 24, cy);
    ctx.closePath();
    ctx.fill();

    // Vibrant colored middle diamond
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 52);
    ctx.lineTo(cx + 18, cy);
    ctx.lineTo(cx, cy + 52);
    ctx.lineTo(cx - 18, cy);
    ctx.closePath();
    ctx.fill();

    // Inner dark & secondary accent core
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx + 10, cy);
    ctx.lineTo(cx, cy + 30);
    ctx.lineTo(cx - 10, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx, cy + 16);
    ctx.lineTo(cx - 5, cy);
    ctx.closePath();
    ctx.fill();

    // Small crisp gold/white side chevrons between medallions
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - 30, cy - 3, 5, 6);
    ctx.fillRect(cx + 25, cy - 3, 5, 6);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeGasCylinderLabelTexture(maxAniso = 4): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 512, 128);

  // Cream/white commercial LPG identification band with dual flame emblems (no text)
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(0, 20, 512, 88);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 20, 512, 7);
  ctx.fillRect(0, 101, 512, 7);

  for (let i = 0; i < 4; i++) {
    const ox = i * 128 + 64;
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(ox, 64, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(ox, 45);
    ctx.quadraticCurveTo(ox + 15, 62, ox, 79);
    ctx.quadraticCurveTo(ox - 15, 62, ox, 45);
    ctx.fill();
  }

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeDesignedPlateTexture(
  variant: 'brass_thal' | 'ceramic_mandala' | 'tapari_leaf',
  maxAniso = 4
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;
  const cy = 256;
  const rand = seededRand(variant.length * 73 + 19);

  if (variant === 'brass_thal') {
    const bgGrad = ctx.createRadialGradient(cx - 24, cy - 24, 18, cx, cy, 256);
    bgGrad.addColorStop(0, '#fde68a');
    bgGrad.addColorStop(0.55, '#d97706');
    bgGrad.addColorStop(0.84, '#b45309');
    bgGrad.addColorStop(0.95, '#f59e0b');
    bgGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle concentric lathe-turned metal sheen rings
    for (let r = 24; r < 252; r += 5) {
      ctx.strokeStyle = r % 10 === 0 ? 'rgba(255,248,220,0.16)' : 'rgba(69,26,3,0.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer beaded rim
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const bx = cx + Math.cos(a) * 242;
      const by = cy + Math.sin(a) * 242;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Engraved lotus-petal Newari border ring (r = 186..230)
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 184, 0, Math.PI * 2);
    ctx.stroke();

    const petalCount = 20;
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      ctx.fillStyle = i % 2 === 0 ? '#991b1b' : '#14532d';
      ctx.beginPath();
      ctx.moveTo(0, -186);
      ctx.quadraticCurveTo(16, -206, 0, -228);
      ctx.quadraticCurveTo(-16, -206, 0, -186);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -206, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Inner double filigree band & central 8-petal Ashtamangala mandala
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 174, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 94, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.quadraticCurveTo(22, -52, 0, -86);
      ctx.quadraticCurveTo(-22, -52, 0, -18);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (variant === 'ceramic_mandala') {
    const bgGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 256);
    bgGrad.addColorStop(0, '#fffdf7');
    bgGrad.addColorStop(0.7, '#fef8eb');
    bgGrad.addColorStop(0.88, '#f5ebd6');
    bgGrad.addColorStop(1, '#e7d7b8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Outer scalloped cobalt & gold trim
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 248, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 236, 0, Math.PI * 2);
    ctx.stroke();

    // Ornate Newari floral-vine & diamond lattice border (r = 174..232)
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.arc(cx, cy, 174, 0, Math.PI * 2, true);
    ctx.fill();

    const motifs = 16;
    for (let i = 0; i < motifs; i++) {
      const a = (i / motifs) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      // Leaf vine arcs
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-22, -203);
      ctx.quadraticCurveTo(0, -186, 22, -203);
      ctx.stroke();

      // Crimson & cobalt lotus medallion
      ctx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(0, -182);
      ctx.quadraticCurveTo(13, -202, 0, -224);
      ctx.quadraticCurveTo(-13, -202, 0, -182);
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -203, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Gold diamond separator
      ctx.fillStyle = '#b45309';
      ctx.save();
      ctx.translate(21, -203);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();

      ctx.restore();
    }

    // Inner border rings
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 174, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 166, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle delicate lotus rosette in plate center
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(30, 58, 138, 0.35)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.quadraticCurveTo(14, -46, 0, -76);
      ctx.quadraticCurveTo(-14, -46, 0, -16);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Stitched Sal-leaf Tapari (टपरी)
    ctx.fillStyle = '#365314';
    ctx.fillRect(0, 0, 512, 512);

    const leafCount = 8;
    const leafColors = ['#4d7c0f', '#3f6212', '#5b8c15', '#446d0d'];
    for (let i = 0; i < leafCount; i++) {
      const a = (i / leafCount) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      // Broad Sal leaf silhouette
      ctx.fillStyle = leafColors[i % leafColors.length];
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.bezierCurveTo(78, -68, 92, -182, 0, -244);
      ctx.bezierCurveTo(-92, -182, -78, -68, 0, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Central leaf midrib & natural curved veins
      ctx.strokeStyle = '#a3e635';
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -236);
      ctx.stroke();

      ctx.lineWidth = 1.4;
      for (let v = 48; v <= 204; v += 24) {
        const span = Math.sin(((v - 20) / 220) * Math.PI) * 56;
        ctx.beginPath();
        ctx.moveTo(0, -v);
        ctx.quadraticCurveTo(span * 0.5, -v - 8, span, -v - 18);
        ctx.moveTo(0, -v);
        ctx.quadraticCurveTo(-span * 0.5, -v - 8, -span, -v - 18);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // Center Sal leaf base disc
    ctx.fillStyle = '#4d7c0f';
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Subtle organic leaf speckles
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(190,242,100,0.08)' : 'rgba(20,40,5,0.12)';
      ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    }

    // Authentic golden bamboo "sinka" stitch pins joining adjacent leaves
    for (let i = 0; i < leafCount; i++) {
      const seamAngle = ((i + 0.5) / leafCount) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(seamAngle);

      for (const rPin of [158, 194]) {
        ctx.fillStyle = '#d9b978';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-13, -rPin - 2.5, 26, 5, 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export type PatienceMood = 'happy' | 'calm' | 'worried' | 'angry';

export function makeRiverWaterTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('riverWater', 512, 512, (ctx) => {
    const rand = seededRand(812);

  // Rich Himalayan glacial river gradient across channel width (V)
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#3a7d7b');
  grad.addColorStop(0.14, '#1b6b78');
  grad.addColorStop(0.5, '#135769');
  grad.addColorStop(0.86, '#1b6b78');
  grad.addColorStop(1.0, '#3a7d7b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Flowing river current ribbons & sunlit shimmer streaks along U (X)
  for (let i = 0; i < 160; i++) {
    const y = 18 + rand() * 476;
    const x = rand() * 512;
    const len = 45 + rand() * 140;
    const bright = rand() > 0.45;
    ctx.strokeStyle = bright
      ? `rgba(186, 230, 253, ${0.08 + rand() * 0.16})`
      : `rgba(12, 62, 78, ${0.14 + rand() * 0.18})`;
    ctx.lineWidth = 1.2 + rand() * 2.8;
    const wave = (rand() - 0.5) * 14;
    for (const wrapX of [x - 512, x, x + 512]) {
      ctx.beginPath();
      ctx.moveTo(wrapX, y);
      ctx.bezierCurveTo(wrapX + len * 0.35, y + wave, wrapX + len * 0.7, y - wave, wrapX + len, y);
      ctx.stroke();
    }
  }

  // Bank foam & aerated white-water wisps near top & bottom river edges
  for (let i = 0; i < 90; i++) {
    const nearTop = rand() > 0.5;
    const y = nearTop ? 8 + rand() * 44 : 460 + rand() * 44;
    const x = rand() * 512;
    const w = 18 + rand() * 46;
    ctx.fillStyle = `rgba(240, 249, 255, ${0.12 + rand() * 0.22})`;
    for (const wrapX of [x - 512, x, x + 512]) {
      ctx.beginPath();
      ctx.ellipse(wrapX, y, w * 0.5, 2.2 + rand() * 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeRiverBumpTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('riverBump', 512, 512, (ctx) => {
    const rand = seededRand(919);

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 320; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const rx = 18 + rand() * 46;
      const ry = 3 + rand() * 7;
      const lum = Math.floor(85 + rand() * 145);
      ctx.fillStyle = `rgba(${lum}, ${lum}, ${lum}, 0.24)`;
      for (const wrapX of [x - 512, x, x + 512]) {
        for (const wrapY of [y - 512, y, y + 512]) {
          ctx.beginPath();
          ctx.ellipse(wrapX, wrapY, rx, ry, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHillTerrainTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('hillTerrain', 512, 512, (ctx) => {
    const rand = seededRand(531);

    ctx.fillStyle = '#3b6431';
    ctx.fillRect(0, 0, 512, 512);

    // Terraced Nepali hillside bands + mossy grass & rich mountain soil patches
    for (let i = 0; i < 420; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 10 + rand() * 34;
      const tone = rand();
      ctx.fillStyle =
        tone < 0.35
          ? 'rgba(42, 82, 36, 0.24)'
          : tone < 0.72
            ? 'rgba(79, 118, 49, 0.20)'
            : 'rgba(92, 74, 48, 0.16)';
      for (const wrapX of [x - 512, x, x + 512]) {
        for (const wrapY of [y - 512, y, y + 512]) {
          ctx.beginPath();
          ctx.ellipse(wrapX, wrapY, r * 1.4, r * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Fine grass & terrace contour grain
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(134,179,78,0.09)' : 'rgba(22,42,18,0.11)';
      ctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 7, 1.5);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHimalayanRockTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('himalayanRock', 512, 512, (ctx) => {
    const rand = seededRand(743);

    ctx.fillStyle = '#d4dde8';
    ctx.fillRect(0, 0, 512, 512);

    // Diagonal granite strata & alpine ice-ridge crevices (neutral high-key so vertexColors tint naturally)
    for (let i = 0; i < 420; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const len = 24 + rand() * 64;
      const shade = rand() > 0.45 ? 'rgba(255,255,255,0.22)' : 'rgba(95,112,135,0.22)';
      ctx.strokeStyle = shade;
      ctx.lineWidth = 1.5 + rand() * 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.3) * len, y + len * 0.85);
      ctx.stroke();
    }

    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(70,84,104,0.12)';
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2 + rand() * 4);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeStupaEyesTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('stupaEyes', 256, 128, (ctx) => {

  // Gilded Harmika gold background with crimson/azure border
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 116, 256, 12);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 12, 256, 6);
  ctx.fillRect(0, 110, 256, 6);

  // Pair of serene Wisdom Eyes + Third Eye + Nepali '१' unity nose symbol
  for (const ex of [72, 184]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, 58, 32, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(ex, 58, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex, 58, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping brow line
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ex - 36, 44);
    ctx.quadraticCurveTo(ex, 30, ex + 36, 44);
    ctx.stroke();
  }

  // Third eye urna
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(128, 36, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Curly Nepali '१' nose symbol
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(128, 74, 8, Math.PI * 0.2, Math.PI * 1.9);
  ctx.quadraticCurveTo(126, 94, 134, 102);
    ctx.stroke();
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBotanicalLeafSprigTexture(
  variant: 'peepal' | 'blossom' = 'peepal',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(`botanicalSprig:${variant}`, 512, 512, (ctx) => {
    const rand = seededRand(variant === 'peepal' ? 1181 : 1297);

  ctx.clearRect(0, 0, 512, 512);

  // Draw organic woody central twig + 5 lateral twigs
  const drawTwig = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    ctx.strokeStyle = '#4a321e';
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5 + (rand() - 0.5) * 26, (y1 + y2) * 0.5, x2, y2);
    ctx.stroke();
  };

  drawTwig(256, 495, 252, 85, 8);
  const subBranches: [number, number, number, number][] = [
    [255, 390, 120, 290],
    [255, 360, 392, 260],
    [254, 275, 108, 172],
    [254, 245, 404, 148],
    [253, 175, 165, 86],
    [253, 155, 345, 76],
  ];
  subBranches.forEach(([x1, y1, x2, y2]) => drawTwig(x1, y1, x2, y2, 4.5));

  // Helper to draw a realistic heart-shaped Peepal leaf (with pointed drip-tip) or lance leaf
  const drawLeaf = (
    cx: number,
    cy: number,
    angle: number,
    len: number,
    wid: number,
    fillHex: string,
    veinHex: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Stem petiole
    ctx.strokeStyle = '#4d6b22';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -4);
    ctx.stroke();

    // Leaf blade gradient
    const g = ctx.createLinearGradient(-wid, 0, wid, -len);
    g.addColorStop(0, fillHex);
    g.addColorStop(1, variant === 'peepal' ? '#65a30d' : '#4d7c0f');
    ctx.fillStyle = g;
    ctx.beginPath();
    if (variant === 'peepal') {
      // Classic Nepali Peepal cordate base + long acuminate drip tip
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-wid * 1.15, -len * 0.08, -wid, -len * 0.58, -wid * 0.14, -len * 0.84);
      ctx.lineTo(0, -len * 1.08);
      ctx.lineTo(wid * 0.14, -len * 0.84);
      ctx.bezierCurveTo(wid, -len * 0.58, wid * 1.15, -len * 0.08, 0, 0);
    } else {
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-wid * 0.9, -len * 0.25, -wid * 0.78, -len * 0.72, 0, -len);
      ctx.bezierCurveTo(wid * 0.78, -len * 0.72, wid * 0.9, -len * 0.25, 0, 0);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(20, 40, 12, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Crisp central midrib & delicate lateral leaf veins
    ctx.strokeStyle = veinHex;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -len * 0.88);
    for (let v = 1; v <= 4; v++) {
      const vy = -len * (v * 0.18);
      const vw = wid * (0.58 - v * 0.1);
      ctx.moveTo(0, vy);
      ctx.lineTo(-vw, vy - len * 0.12);
      ctx.moveTo(0, vy);
      ctx.lineTo(vw, vy - len * 0.12);
    }
    ctx.stroke();

    ctx.restore();
  };

  const greens =
    variant === 'peepal'
      ? ['#2d6a2e', '#367c2b', '#418932', '#265826', '#4c9436']
      : ['#245628', '#2e6830', '#387536', '#1e4a22'];

  // Layer 42 lush overlapping individual leaves clustered naturally along the twigs
  for (let i = 0; i < 44; i++) {
    const t = i / 44;
    const baseBranch = subBranches[i % subBranches.length];
    const along = 0.25 + rand() * 0.85;
    const lx =
      THREE.MathUtils.lerp(baseBranch[0], baseBranch[2], along) + (rand() - 0.5) * 68;
    const ly =
      THREE.MathUtils.lerp(baseBranch[1], baseBranch[3], along) + (rand() - 0.5) * 62;
    const angle = Math.atan2(baseBranch[3] - baseBranch[1], baseBranch[2] - baseBranch[0]) +
      Math.PI / 2 +
      (rand() - 0.5) * 1.45;
    const len = 54 + rand() * 34;
    const wid = 26 + rand() * 14;
    const hex = greens[Math.floor(t * greens.length + rand() * 2) % greens.length];
    drawLeaf(lx, ly, angle, len, wid, hex, 'rgba(190, 242, 100, 0.45)');
  }

  // Crown apex leaf cluster
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 1.4 - Math.PI * 0.7;
    drawLeaf(
      252 + (rand() - 0.5) * 56,
      105 + (rand() - 0.5) * 42,
      a,
      58 + rand() * 26,
      28 + rand() * 10,
      greens[i % greens.length],
      'rgba(217, 249, 157, 0.52)'
      );
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHimalayanBumpTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('himalayanBump', 512, 512, (ctx) => {
    const rand = seededRand(8821);

    ctx.fillStyle = '#7e7e7e';
    ctx.fillRect(0, 0, 512, 512);

    // Steep vertical glacier couloir channels & serrated granite crags
    for (let i = 0; i < 360; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const len = 28 + rand() * 88;
      const lum = rand() > 0.46 ? 225 : 38;
      ctx.strokeStyle = `rgba(${lum}, ${lum}, ${lum}, ${0.14 + rand() * 0.22})`;
      ctx.lineWidth = 1.4 + rand() * 3.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 28, y + len);
      ctx.stroke();
    }

    // Diagonal stratified sedimentary rock ledges & wind-blown snow sastrugi
    for (let i = 0; i < 240; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const len = 20 + rand() * 56;
      const lum = rand() > 0.5 ? 205 : 52;
      ctx.strokeStyle = `rgba(${lum}, ${lum}, ${lum}, 0.16)`;
      ctx.lineWidth = 1.2 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rand() - 0.35) * len * 0.45);
      ctx.stroke();
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeJhingatiRoofTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('jhingatiRoof', 512, 512, (ctx) => {
    const rand = seededRand(3309);

    ctx.fillStyle = '#4e2010';
    ctx.fillRect(0, 0, 512, 512);

    const rows = 16;
    const cols = 18;
    const rowH = 512 / rows;
    const colW = 512 / cols;

    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      for (let c = 0; c < cols; c++) {
        const x = c * colW;
        const tone = Math.floor(rand() * 24 - 12);
        ctx.fillStyle = `rgb(${84 + tone}, ${34 + Math.floor(tone * 0.5)}, ${20 + Math.floor(tone * 0.3)})`;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, colW - 2, rowH - 2, [2, 2, 8, 8]);
        ctx.fill();

        // Highlight rib along tile crest
        ctx.fillStyle = 'rgba(255, 200, 165, 0.12)';
        ctx.fillRect(x + 3, y + 2, colW * 0.3, rowH - 6);
        // Dark shadow under overlapping shingle
        ctx.fillStyle = 'rgba(18, 6, 3, 0.42)';
        ctx.fillRect(x, y + rowH - 3, colW, 3);
      }
    }

    // Subtle green temple-roof moss & weathered rain patina
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rand() > 0.3 ? 'rgba(65, 92, 42, 0.14)' : 'rgba(22, 10, 6, 0.14)';
      ctx.fillRect(rand() * 512, rand() * 512, 4 + rand() * 8, 3 + rand() * 6);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeMandirWallTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('mandirWall', 512, 512, (ctx) => {
    const rand = seededRand(6113);

    ctx.fillStyle = '#923015';
    ctx.fillRect(0, 0, 512, 512);

    // Fine glazed Nepali Dachi Appa brick masonry
    const rows = 20;
    const cols = 10;
    const rh = 512 / rows;
    const cw = 512 / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + offset;
        const by = r * rh;
        const shift = Math.floor(rand() * 24 - 12);
        ctx.fillStyle = `rgb(${152 + shift}, ${48 + Math.floor(shift * 0.4)}, ${24 + Math.floor(shift * 0.25)})`;
        ctx.fillRect(bx + 1.5, by + 1.5, cw - 3, rh - 3);
        ctx.fillStyle = 'rgba(255,215,180,0.08)';
        ctx.fillRect(bx + 2, by + 2, cw - 4, 2);
      }
    }

    // Decorative dark carved timber cornice band & brick frieze
    ctx.fillStyle = '#3b1d0f';
    ctx.fillRect(0, 76, 512, 34);
    ctx.fillStyle = '#d97706';
    for (let x = 16; x < 512; x += 32) {
      ctx.beginPath();
      ctx.arc(x, 93, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twin carved Newari Ankhijhya lattice windows on upper facade
    for (const wx of [118, 394]) {
      ctx.fillStyle = '#2d150a';
      ctx.fillRect(wx - 46, 150, 92, 118);
      ctx.strokeStyle = '#5c2d16';
      ctx.lineWidth = 4;
      ctx.strokeRect(wx - 42, 154, 84, 110);
      ctx.fillStyle = '#1a0b05';
      ctx.fillRect(wx - 30, 168, 60, 82);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      for (let gx = -20; gx <= 20; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(wx + gx, 168);
        ctx.lineTo(wx + gx, 250);
        ctx.stroke();
      }
      for (let gy = 178; gy <= 240; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(wx - 30, gy);
        ctx.lineTo(wx + 30, gy);
        ctx.stroke();
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeCarvedStoneTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('carvedStone', 512, 512, (ctx) => {
    const rand = seededRand(4471);

    ctx.fillStyle = '#9c9284';
    ctx.fillRect(0, 0, 512, 512);

    // Chiselled Patan sandstone ashlar stone blocks + decorative frieze carvings
    const rows = 12;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const cols = r % 3 === 0 ? 12 : 8;
      const cw = 512 / cols;
      const shiftX = (r % 2) * (cw * 0.45);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + shiftX;
        const y = r * rh;
        const tone = Math.floor(rand() * 22 - 11);
        ctx.fillStyle = `rgb(${156 + tone}, ${146 + tone}, ${132 + tone})`;
        ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
        ctx.fillStyle = 'rgba(255,250,240,0.14)';
        ctx.fillRect(x + 2, y + 2, cw - 4, 3);
        ctx.fillStyle = 'rgba(35,30,25,0.28)';
        ctx.fillRect(x, y + rh - 2, cw, 2);

        // Lotus carving notch every 3rd row
        if (r % 3 === 0) {
          ctx.strokeStyle = 'rgba(72,62,52,0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x + cw * 0.5, y + rh * 0.55, Math.min(cw, rh) * 0.24, 0, Math.PI);
          ctx.stroke();
        }
      }
    }

    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(30,28,22,0.08)';
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeRainCurtainTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('rainCurtain', 256, 256, (ctx) => {
    const rand = seededRand(9042);

    ctx.clearRect(0, 0, 256, 256);

    for (let i = 0; i < 160; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const len = 18 + rand() * 34;
      const alpha = 0.09 + rand() * 0.19;
      ctx.strokeStyle = `rgba(219, 234, 254, ${alpha})`;
      ctx.lineWidth = 0.9 + rand() * 1.1;
      for (const wy of [y - 256, y, y + 256]) {
        for (const wx of [x - 256, x, x + 256]) {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx - len * 0.1, wy + len);
          ctx.stroke();
        }
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeGlowingNewariWindowTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('glowingNewariWindow', 256, 256, (ctx) => {
    // Rich carved dark Sal wood outer frame
    ctx.fillStyle = '#33170b';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#6b381d';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 240);

    // Warm candle/lamp-lit interior golden glow gradient
    const glow = ctx.createRadialGradient(128, 138, 12, 128, 132, 132);
    glow.addColorStop(0, '#fff7cc');
    glow.addColorStop(0.45, '#fbbf24');
    glow.addColorStop(0.82, '#d97706');
    glow.addColorStop(1, '#78350f');
    ctx.fillStyle = glow;
    ctx.fillRect(24, 24, 208, 208);

    // Carved wooden Ankhijhya muntins & lattice grid over the warm glow
    ctx.strokeStyle = '#3b1b0c';
    ctx.lineWidth = 7;
    for (let i = 1; i < 4; i++) {
      const p = 24 + (208 / 4) * i;
      ctx.beginPath();
      ctx.moveTo(p, 24);
      ctx.lineTo(p, 232);
      ctx.moveTo(24, p);
      ctx.lineTo(232, p);
      ctx.stroke();
    }

    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#4a2210';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = 24 + c * 52;
        const y = 24 + r * 52;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 26);
        ctx.lineTo(x + 26, y + 8);
        ctx.lineTo(x + 44, y + 26);
        ctx.lineTo(x + 26, y + 44);
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Brass corner lotus studs on frame
    ctx.fillStyle = '#eab308';
    [18, 238].forEach((sx) => {
      [18, 238].forEach((sy) => {
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHeritageKhajaSignTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('heritageKhajaSign', 1024, 256, (ctx) => {

  // Deep royal crimson lacquer backdrop with subtle dark wood vignette
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#5a1111');
  bg.addColorStop(0.5, '#7f1d1d');
  bg.addColorStop(1, '#450a0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Carved dark teak outer frame & double brass/gold borders
  ctx.strokeStyle = '#2e1509';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 1006, 238);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 976, 208);

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, 956, 188);

  // Ornate brass corner & flanking mandala medallions
  const drawRosette = (cx: number, cy: number, r: number) => {
    ctx.fillStyle = '#fbbf24';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.cos(a) * r * 0.55,
        cy + Math.sin(a) * r * 0.55,
        r * 0.36,
        r * 0.18,
        a,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  };

  drawRosette(102, 128, 38);
  drawRosette(922, 128, 38);

  // Crisp gold Devanagari title & warm cream subtitle
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 74px "Noto Sans Devanagari", "Mukta", sans-serif';
  ctx.fillText('नेवारी खाजा घर', 512, 106);

  ctx.shadowBlur = 4;
  ctx.fillStyle = '#fed7aa';
  ctx.font = '600 30px "Noto Sans Devanagari", "Mukta", sans-serif';
  ctx.fillText('✦ ताजा परिकार • प्रामाणिक स्वाद ✦', 512, 178);
    ctx.shadowColor = 'transparent';
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeSideShopSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex = '#fbbf24',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(
    `sideShopSign:${title}:${subtitle}:${bgHex}:${accentHex}`,
    768,
    192,
    (ctx) => {

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 768, 192);

  // Dark carved wood border & gilded inner trim
  ctx.strokeStyle = '#2a1308';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 754, 178);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 728, 152);

  // Brass corner diamonds
  ctx.fillStyle = accentHex;
  [
    [54, 96],
    [714, 96],
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 18);
    ctx.lineTo(cx + 18, cy);
    ctx.lineTo(cx, cy + 18);
    ctx.lineTo(cx - 18, cy);
    ctx.closePath();
    ctx.fill();
  });

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.68)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  ctx.fillStyle = '#fef9c3';
  ctx.font = 'bold 52px "Noto Sans Devanagari", "Mukta", sans-serif';
  ctx.fillText(title, 384, 78);

  ctx.shadowBlur = 3;
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 24px "Noto Sans Devanagari", "Mukta", sans-serif';
  ctx.fillText(subtitle, 384, 136);
    ctx.shadowColor = 'transparent';
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeNepaliBanknoteTexture(
  denomination: 1000 | 500 = 1000,
  maxAniso = 4
): THREE.Texture {
  const isThousand = denomination === 1000;
  const canvas = getOrDrawCanvas(`nepaliNote:${denomination}`, 512, 256, (ctx) => {
    const baseBg = isThousand ? '#f3e8ff' : '#fef3c7';
    const ink = isThousand ? '#6b21a8' : '#78350f';
    const accent = isThousand ? '#be185d' : '#b45309';

    ctx.fillStyle = baseBg;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle guilloche security wave pattern
    ctx.strokeStyle = isThousand ? 'rgba(126, 34, 206, 0.14)' : 'rgba(180, 83, 9, 0.14)';
    ctx.lineWidth = 1.5;
    for (let y = 18; y < 240; y += 14) {
      ctx.beginPath();
      for (let x = 14; x <= 498; x += 12) {
        const wy = y + Math.sin(x * 0.045 + y * 0.1) * 4;
        if (x === 14) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Ornate banknote security borders
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(20, 20, 472, 216);

    // Watermark medallion on left & Himalayan crest silhouette
    ctx.fillStyle = isThousand ? 'rgba(147, 51, 234, 0.14)' : 'rgba(217, 119, 6, 0.16)';
    ctx.beginPath();
    ctx.arc(106, 134, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isThousand ? 'rgba(107, 33, 168, 0.25)' : 'rgba(146, 64, 14, 0.25)';
    ctx.beginPath();
    ctx.moveTo(165, 195);
    ctx.lineTo(222, 112);
    ctx.lineTo(268, 152);
    ctx.lineTo(318, 96);
    ctx.lineTo(382, 195);
    ctx.closePath();
    ctx.fill();

    // Vertical metallic security thread
    ctx.fillStyle = 'rgba(217, 119, 6, 0.65)';
    ctx.fillRect(356, 20, 8, 216);

    // Corner denomination badges
    ctx.fillStyle = ink;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`रु ${denomination}`, 30, 28);

    ctx.textAlign = 'right';
    ctx.fillText(`${denomination}`, 482, 28);

    ctx.textBaseline = 'bottom';
    ctx.fillText(`Rs ${denomination}`, 482, 228);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = 'bold 20px "Noto Sans Devanagari", sans-serif';
    ctx.fillText('नेपाल राष्ट्र बैंक · NEPAL BANK', 258, 52);

    ctx.fillStyle = ink;
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(`रु ${denomination}`, 248, 136);

    // Center currency strap mark when bundled
    ctx.fillStyle = 'rgba(220, 38, 38, 0.18)';
    ctx.fillRect(216, 12, 80, 232);
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBanknoteStrapSideTexture(
  paperHex = '#f5f0e6',
  strapHex = '#b91c1c',
  maxAniso = 4
): THREE.Texture {
  const canvas = getOrDrawCanvas(`noteStackSide:${paperHex}:${strapHex}`, 256, 128, (ctx) => {
    ctx.fillStyle = paperHex;
    ctx.fillRect(0, 0, 256, 128);

    // Crisp individual stacked paper bill edges
    for (let y = 0; y < 128; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(60, 45, 30, 0.24)' : 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(0, y, 256, 1.5);
    }

    // Tight red/gold currency wrapper band around middle
    ctx.fillStyle = strapHex;
    ctx.fillRect(88, 0, 80, 128);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.strokeRect(91, 2, 74, 124);

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('रु 100K', 128, 64);
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeMoneySackTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('moneySackWeave', 256, 256, (ctx) => {
    const rand = seededRand(9281);
    ctx.fillStyle = '#b79563';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(72, 48, 22, 0.15)' : 'rgba(255, 240, 210, 0.1)';
      ctx.fillRect(0, y, 256, 2);
    }
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? 'rgba(72, 48, 22, 0.12)' : 'rgba(255, 240, 210, 0.08)';
      ctx.fillRect(x, 0, 2, 256);
    }
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(55, 36, 14, 0.12)' : 'rgba(255, 244, 220, 0.1)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }

    // Printed green & gold Rupee emblem on front & back of sack
    for (const cx of [64, 192]) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(cx, 138, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 34px "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('रु', cx, 138);
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeVaultSteelTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('vaultSteel', 512, 512, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.5, '#64748b');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Armored steel panel seams
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Heavy steel rivets around each panel
    for (let py = 0; py < 512; py += 128) {
      for (let px = 0; px < 512; px += 128) {
        const pts = [
          [px + 14, py + 14],
          [px + 114, py + 14],
          [px + 14, py + 114],
          [px + 114, py + 114],
          [px + 64, py + 14],
          [px + 64, py + 114],
        ];
        for (const [rx, ry] of pts) {
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBankMarbleFloorTexture(maxAniso = 4): THREE.Texture {
  const canvas = getOrDrawCanvas('bankMarbleFloor', 512, 512, (ctx) => {
    const rand = seededRand(5523);
    const tile = 128;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const dark = (r + c) % 2 === 1;
        ctx.fillStyle = dark ? '#d6cfc2' : '#f5f1e8';
        ctx.fillRect(c * tile, r * tile, tile, tile);

        // Delicate marble mineral veins
        ctx.strokeStyle = dark ? 'rgba(120, 108, 92, 0.24)' : 'rgba(168, 152, 128, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const sx = c * tile + rand() * 30;
        const sy = r * tile + rand() * 40;
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(
          sx + 40,
          sy + 18,
          sx + 70,
          sy + 68,
          c * tile + tile - 8,
          r * tile + tile - 12
        );
        ctx.stroke();

        ctx.strokeStyle = 'rgba(148, 134, 114, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(c * tile, r * tile, tile, tile);
      }
    }
  });

  const tex = createSafeCanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAniso;
  return tex;
}







