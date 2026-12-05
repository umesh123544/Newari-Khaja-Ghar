import * as THREE from 'three';
import { DISHES, getDishEffectivePrice, type DishId } from '../game/data';
import type { RupeeDenomination } from '../components/NepaliNote';

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

export function makeWoodTexture(
  baseHex = '#9c663b',
  grainHex = '#7c4d29',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeWoodBumpTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBrushedMetalBumpTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(88);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const v = Math.floor(110 + rand() * 36);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHammeredMetalBumpTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 8, 4, 0.58)');
  grad.addColorStop(0.5, 'rgba(12, 8, 4, 0.28)');
  grad.addColorStop(1, 'rgba(12, 8, 4, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function makeSkyDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(12);

  // Warm Kathmandu afternoon sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 340);
  skyGrad.addColorStop(0, '#2e6da4');
  skyGrad.addColorStop(0.45, '#73a9d6');
  skyGrad.addColorStop(0.78, '#c9dfed');
  skyGrad.addColorStop(1, '#f7e1c2');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft sunlit clouds
  for (let i = 0; i < 24; i++) {
    const cx = rand() * 1024;
    const cy = 65 + rand() * 140;
    const rx = 50 + rand() * 90;
    const ry = 14 + rand() * 20;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, 'rgba(255,252,245,0.45)');
    g.addColorStop(1, 'rgba(255,252,245,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant misty Himalayan snow peaks & Kathmandu valley hills on horizon
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, 310);
  for (let x = 0; x <= 1024; x += 32) {
    const h = 258 + Math.sin(x * 0.015) * 26 + Math.cos(x * 0.04) * 14;
    ctx.lineTo(x, h);
  }
  ctx.lineTo(1024, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(100, 116, 139, 0.42)';
  ctx.beginPath();
  ctx.moveTo(0, 330);
  for (let x = 0; x <= 1024; x += 24) {
    const h = 285 + Math.sin(x * 0.01 + 1.2) * 18 + Math.cos(x * 0.025) * 10;
    ctx.lineTo(x, h);
  }
  ctx.lineTo(1024, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeFoodTexture(
  kind: 'chiura' | 'choila' | 'bara' | 'chatamari' | 'aalu_tama' | 'dhau',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(kind.length * 91 + 7);

  if (kind === 'chiura') {
    ctx.fillStyle = '#efe3c6';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1200; i++) {
      ctx.save();
      ctx.translate(rand() * 256, rand() * 256);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = rand() > 0.35 ? '#faf3e1' : '#d6c198';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5 + rand() * 4, 2 + rand() * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'choila') {
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      const r = rand();
      ctx.fillStyle = r < 0.25 ? '#1c0f0a' : r < 0.7 ? '#b91c1c' : r < 0.88 ? '#ea580c' : '#15803d';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 2 + rand() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'bara') {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      const r = rand();
      ctx.fillStyle = r < 0.25 ? '#451a03' : r < 0.7 ? '#d97706' : '#fef3c7';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 1.5 + rand() * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'chatamari') {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = rand() > 0.3 ? 'rgba(180,83,9,0.22)' : 'rgba(120,53,15,0.35)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 1.2 + rand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'aalu_tama') {
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = rand() > 0.4 ? 'rgba(251,191,36,0.45)' : 'rgba(127,29,29,0.35)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 2 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 3 + rand() * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeTerracottaTexture(baseHex = '#9a3412', maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(55);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,180,0.08)' : 'rgba(30,10,4,0.12)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeFabricTexture(baseHex: string, maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeGarmentTexture(
  baseHex: string,
  style: 'formal' | 'kurta' | 'puffer' | 'wool' | 'denim' | 'leather',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(baseHex.charCodeAt(1) * 41 + style.length);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (style === 'formal') {
    // Crisp oxford cotton weave + subtle vertical pinstripes
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x, 0, 1, 256);
    }
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = 'rgba(0,0,0,0.035)';
      ctx.fillRect(0, y, 256, 1);
    }
  } else if (style === 'kurta') {
    // Festive Nepali embroidered floral border & golden zari trim along bottom
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(0, y, 256, 1);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 214, 256, 6);
    ctx.fillRect(0, 242, 256, 4);
    for (let x = 12; x < 256; x += 24) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(x, 230, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(x, 230, 2.2, 0, Math.PI * 2);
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
    // Herringbone woven wool for Askot / Bhoto waistcoats
    for (let y = 0; y < 256; y += 6) {
      for (let x = 0; x < 256; x += 12) {
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 6, y + 4);
        ctx.lineTo(x + 12, y);
        ctx.stroke();
      }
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

  const tex = new THREE.CanvasTexture(canvas);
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
): THREE.CanvasTexture {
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeFaceTexture(
  skinHex: string,
  opts: {
    browHex?: string;
    mustache?: boolean;
    tika?: boolean;
    stubble?: boolean;
    wrinkles?: boolean;
  } = {},
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 512, 256);

  // Face center is mapped at UV u = 0.5 (x = 256) on Three.js SphereGeometry with rotation.y = -Math.PI/2
  const cx = 256;

  // Natural cheek warmth & eye-socket ambient shadow
  [-36, 36].forEach((ox) => {
    const cheek = ctx.createRadialGradient(cx + ox, 152, 2, cx + ox, 152, 24);
    cheek.addColorStop(0, 'rgba(195, 92, 68, 0.22)');
    cheek.addColorStop(1, 'rgba(195, 92, 68, 0)');
    ctx.fillStyle = cheek;
    ctx.beginPath();
    ctx.arc(cx + ox, 152, 24, 0, Math.PI * 2);
    ctx.fill();

    const socket = ctx.createRadialGradient(cx + ox * 0.78, 122, 3, cx + ox * 0.78, 122, 18);
    socket.addColorStop(0, 'rgba(80, 42, 24, 0.22)');
    socket.addColorStop(1, 'rgba(80, 42, 24, 0)');
    ctx.fillStyle = socket;
    ctx.beginPath();
    ctx.arc(cx + ox * 0.78, 122, 18, 0, Math.PI * 2);
    ctx.fill();
  });

  // Natural eyes (warm off-white sclera, dark brown iris, catchlight glint, upper lash line)
  [-27, 27].forEach((ex) => {
    ctx.fillStyle = '#f8f5f0';
    ctx.beginPath();
    ctx.ellipse(cx + ex, 124, 11, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2b170c';
    ctx.beginPath();
    ctx.arc(cx + ex, 124, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(cx + ex, 124, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(cx + ex + 1.8, 122.2, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid crease
    ctx.strokeStyle = 'rgba(65, 32, 16, 0.75)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx + ex, 123, 12, 6.8, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Natural curved eyebrow
    ctx.strokeStyle = opts.browHex ?? '#1c1917';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + ex - 12, 110);
    ctx.quadraticCurveTo(cx + ex, 104, cx + ex + 12, 109);
    ctx.stroke();
  });

  // Subtle nose bridge highlight & nostril shadow
  ctx.fillStyle = 'rgba(255,235,215,0.18)';
  ctx.fillRect(cx - 3, 124, 6, 24);
  ctx.fillStyle = 'rgba(85,40,22,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - 5, 152, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 5, 152, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural warm lips
  ctx.fillStyle = 'rgba(145, 65, 55, 0.72)';
  ctx.beginPath();
  ctx.moveTo(cx - 17, 174);
  ctx.quadraticCurveTo(cx, 181, cx + 17, 174);
  ctx.quadraticCurveTo(cx, 169, cx - 17, 174);
  ctx.fill();

  ctx.strokeStyle = 'rgba(85, 32, 24, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 16, 174);
  ctx.quadraticCurveTo(cx, 178, cx + 16, 174);
  ctx.stroke();

  if (opts.mustache) {
    ctx.fillStyle = opts.browHex ?? '#1c1917';
    ctx.beginPath();
    ctx.moveTo(cx - 24, 167);
    ctx.quadraticCurveTo(cx, 157, cx + 24, 167);
    ctx.quadraticCurveTo(cx + 12, 171, cx, 165);
    ctx.quadraticCurveTo(cx - 12, 171, cx - 24, 167);
    ctx.fill();
  }

  if (opts.stubble) {
    ctx.fillStyle = 'rgba(28, 25, 23, 0.1)';
    ctx.beginPath();
    ctx.ellipse(cx, 186, 36, 22, 0, 0, Math.PI);
    ctx.fill();
  }

  if (opts.wrinkles) {
    ctx.strokeStyle = 'rgba(90, 48, 28, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 20, 92);
    ctx.quadraticCurveTo(cx, 90, cx + 20, 92);
    ctx.moveTo(cx - 16, 85);
    ctx.quadraticCurveTo(cx, 83, cx + 16, 85);
    ctx.stroke();
  }

  if (opts.tika) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, 102, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBrickWallTexture(
  brickHex = '#9a3412',
  mortarHex = '#c7b8a1',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeNewariWindowTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeStonePavementTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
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
): THREE.CanvasTexture {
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeMenuBoardTexture(
  unlockedDishes: DishId[],
  priceMultiplier: number,
  drinkBonusRs: number,
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#1b241e';
  ctx.fillRect(18, 18, 476, 476);

  // Ornamental top plate & lotus divider instead of words
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(256, 60, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(256, 60, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(253,230,138,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 98);
  ctx.lineTo(466, 98);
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
  };

  const visible = DISHES.filter((d) => unlockedDishes.includes(d.id));
  visible.forEach((dish, idx) => {
    const y = 136 + idx * 45;
    const price = getDishEffectivePrice(dish, priceMultiplier, drinkBonusRs);
    const swatch = dishSwatches[dish.id];

    // Visual plate icon + dotted chalk leader + price digits (no words)
    ctx.fillStyle = swatch.plate;
    ctx.beginPath();
    ctx.arc(74, y - 4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = swatch.accent;
    ctx.beginPath();
    ctx.arc(74, y - 4, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(250, 245, 237, 0.25)';
    ctx.setLineDash([4, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(106, y - 4);
    ctx.lineTo(360, y - 4);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`${price}`, 464, y + 4);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeSignTexture(
  _text: string,
  bgHex: string,
  fgHex: string,
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  // Decorative Newari stepped border & brass diamond motif (zero text)
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 92);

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeJarLabelTexture(
  _title: string,
  bgHex: string,
  fgHex = '#1c1512',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);

  // Decorative diamond crest + horizontal ledger lines (no text)
  ctx.fillStyle = fgHex;
  ctx.beginPath();
  ctx.moveTo(128, 30);
  ctx.lineTo(156, 64);
  ctx.lineTo(128, 98);
  ctx.lineTo(100, 64);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeQRTexture(maxAniso = 4): THREE.CanvasTexture {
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBanknoteTexture(
  value: RupeeDenomination,
  maxAniso = 4
): THREE.CanvasTexture {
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeRoadTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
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
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeGasCylinderLabelTexture(maxAniso = 4): THREE.CanvasTexture {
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeDesignedPlateTexture(
  variant: 'brass_thal' | 'ceramic_mandala' | 'tapari_leaf',
  maxAniso = 4
): THREE.CanvasTexture {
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export type PatienceMood = 'happy' | 'calm' | 'worried' | 'angry';

export function makePatienceEmojiTexture(
  mood: PatienceMood,
  maxAniso = 4
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palette: Record<
    PatienceMood,
    { emoji: string; fill: string; ring: string; glow: string }
  > = {
    happy: {
      emoji: '😊',
      fill: 'rgba(236, 253, 245, 0.96)',
      ring: '#10b981',
      glow: 'rgba(16, 185, 129, 0.34)',
    },
    calm: {
      emoji: '🙂',
      fill: 'rgba(254, 252, 232, 0.96)',
      ring: '#eab308',
      glow: 'rgba(234, 179, 8, 0.34)',
    },
    worried: {
      emoji: '😟',
      fill: 'rgba(255, 247, 237, 0.96)',
      ring: '#f97316',
      glow: 'rgba(249, 115, 22, 0.42)',
    },
    angry: {
      emoji: '😠',
      fill: 'rgba(254, 242, 242, 0.98)',
      ring: '#ef4444',
      glow: 'rgba(239, 68, 68, 0.5)',
    },
  };

  const style = palette[mood];
  const cx = size / 2;
  const cy = size / 2;

  // Soft outer halo for contrast against sky or dark shop timber
  const halo = ctx.createRadialGradient(cx, cy, 32, cx, cy, 62);
  halo.addColorStop(0, style.glow);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fill();

  // Crisp circular badge with subtle pointer notch at bottom
  ctx.fillStyle = style.fill;
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 43, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = style.ring;
  ctx.stroke();

  // Emoji glyph centered inside badge
  ctx.font = '56px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(style.emoji, cx, cy + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}


