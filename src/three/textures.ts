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
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeFoodBumpTexture(
  kind: 'chiura' | 'choila' | 'bara' | 'chatamari' | 'dhau',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeTreeBarkTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeTreeBarkBumpTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeLeafCanopyTexture(
  baseHex = '#2f6b2f',
  highlightHex = '#65a30d',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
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
    mood?: PatienceMood;
  } = {},
  maxAniso = 4
): THREE.CanvasTexture {
  const mood: PatienceMood = opts.mood ?? 'happy';
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(skinHex.charCodeAt(1) * 29 + 11);

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 512, 256);

  // Soft natural skin pore grain & sub-surface tone variation
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,235,220,0.03)' : 'rgba(90,42,20,0.035)';
    ctx.fillRect(rand() * 512, rand() * 256, 2, 2);
  }

  // Face center is mapped at UV u = 0.5 (x = 256) on Three.js SphereGeometry with rotation.y = -Math.PI/2
  const cx = 256;

  // Forehead highlight, jawline contour shadow, and soft temple shading
  const foreheadGlow = ctx.createRadialGradient(cx, 88, 6, cx, 88, 52);
  foreheadGlow.addColorStop(
    0,
    mood === 'angry' ? 'rgba(220, 75, 55, 0.20)' : 'rgba(255, 240, 224, 0.16)'
  );
  foreheadGlow.addColorStop(1, 'rgba(255, 240, 224, 0)');
  ctx.fillStyle = foreheadGlow;
  ctx.beginPath();
  ctx.arc(cx, 88, 52, 0, Math.PI * 2);
  ctx.fill();

  const jawShadow = ctx.createRadialGradient(cx, 204, 18, cx, 204, 68);
  jawShadow.addColorStop(0, 'rgba(62, 28, 12, 0.18)');
  jawShadow.addColorStop(1, 'rgba(62, 28, 12, 0)');
  ctx.fillStyle = jawShadow;
  ctx.beginPath();
  ctx.arc(cx, 204, 68, 0, Math.PI * 2);
  ctx.fill();

  // Natural cheek warmth & eye-socket ambient occlusion modulated by mood
  const cheekAlpha =
    mood === 'angry' ? 0.36 : mood === 'happy' ? 0.28 : mood === 'calm' ? 0.20 : 0.12;
  const cheekColor =
    mood === 'angry' ? `rgba(218, 46, 38, ${cheekAlpha})` : `rgba(198, 86, 62, ${cheekAlpha})`;

  [-36, 36].forEach((ox) => {
    const cheek = ctx.createRadialGradient(cx + ox, 152, 2, cx + ox, 152, 26);
    cheek.addColorStop(0, cheekColor);
    cheek.addColorStop(1, 'rgba(198, 86, 62, 0)');
    ctx.fillStyle = cheek;
    ctx.beginPath();
    ctx.arc(cx + ox, 152, 26, 0, Math.PI * 2);
    ctx.fill();

    const socket = ctx.createRadialGradient(cx + ox * 0.76, 122, 3, cx + ox * 0.76, 122, 19);
    socket.addColorStop(0, mood === 'angry' ? 'rgba(62, 24, 12, 0.34)' : 'rgba(72, 36, 20, 0.24)');
    socket.addColorStop(1, 'rgba(72, 36, 20, 0)');
    ctx.fillStyle = socket;
    ctx.beginPath();
    ctx.arc(cx + ox * 0.76, 122, 19, 0, Math.PI * 2);
    ctx.fill();
  });

  // Realistic human eyes + expressive eyelids + mood-matched eyebrows
  [-26, 26].forEach((ex) => {
    const sideSign = ex < 0 ? -1 : 1;
    const eyeRy = mood === 'worried' ? 6.6 : mood === 'angry' ? 5.2 : 5.9;

    ctx.fillStyle = '#f6f2eb';
    ctx.beginPath();
    ctx.ellipse(cx + ex, 124, 10.6, eyeRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper sclera shadow under eyelid
    ctx.fillStyle = 'rgba(75, 45, 30, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx + ex, 121.5, 10.2, 2.8, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Deep walnut iris + limbal ring
    const pupilShiftY = mood === 'angry' ? 0.6 : mood === 'worried' ? -0.4 : 0;
    ctx.fillStyle = '#3b2110';
    ctx.beginPath();
    ctx.arc(cx + ex, 124 + pupilShiftY, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a0c05';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(cx + ex, 124 + pupilShiftY, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(cx + ex + 1.8, 122.1 + pupilShiftY, 1.35, 0, Math.PI * 2);
    ctx.fill();

    if (mood === 'angry') {
      // Stern lowered inner-slanted upper eyelid hood
      ctx.fillStyle = skinHex;
      ctx.beginPath();
      ctx.moveTo(cx + ex - 12, 117);
      ctx.lineTo(cx + ex + 12, 117);
      if (sideSign < 0) {
        ctx.lineTo(cx + ex + 12, 123.5);
        ctx.lineTo(cx + ex - 12, 119.5);
      } else {
        ctx.lineTo(cx + ex + 12, 119.5);
        ctx.lineTo(cx + ex - 12, 123.5);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(24, 10, 5, 0.92)';
      ctx.lineWidth = 2.8;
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
      // Upper lash & eyelid crease
      ctx.strokeStyle = 'rgba(35, 16, 8, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx + ex, 123.5, 11.4, eyeRy + 0.6, 0, Math.PI * 1.06, Math.PI * 1.94);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(85, 45, 25, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(cx + ex, 119.2, 11.2, 4.4, 0, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    if (mood === 'happy') {
      // Warm cheerful lower-lid cheek raise curve (smiling eyes!)
      ctx.strokeStyle = 'rgba(120, 54, 30, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx + ex, 128.5, 9.5, 3.2, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    // Expressive Eyebrow matching mood
    ctx.strokeStyle = opts.browHex ?? '#1c1917';
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mood === 'happy') {
      ctx.lineWidth = 4.2;
      ctx.moveTo(cx + ex - 12, 108.5);
      ctx.quadraticCurveTo(cx + ex, 101.5, cx + ex + 12, 108.5);
    } else if (mood === 'calm') {
      ctx.lineWidth = 4.2;
      ctx.moveTo(cx + ex - 12, 110);
      ctx.quadraticCurveTo(cx + ex, 104.5, cx + ex + 12, 109.5);
    } else if (mood === 'worried') {
      ctx.lineWidth = 4.6;
      if (sideSign < 0) {
        // Left brow: outer low, inner raised
        ctx.moveTo(cx + ex - 12, 113.5);
        ctx.quadraticCurveTo(cx + ex, 107.5, cx + ex + 12, 102.5);
      } else {
        // Right brow: inner raised, outer low
        ctx.moveTo(cx + ex - 12, 102.5);
        ctx.quadraticCurveTo(cx + ex, 107.5, cx + ex + 12, 113.5);
      }
    } else {
      // Angry furrowed V-brows
      ctx.lineWidth = 5.2;
      if (sideSign < 0) {
        ctx.moveTo(cx + ex - 13, 103.5);
        ctx.quadraticCurveTo(cx + ex, 108, cx + ex + 13, 115);
      } else {
        ctx.moveTo(cx + ex - 13, 115);
        ctx.quadraticCurveTo(cx + ex, 108, cx + ex + 13, 103.5);
      }
    }
    ctx.stroke();
  });

  if (mood === 'angry') {
    // Vertical angry brow-furrow crease lines between eyes
    ctx.strokeStyle = 'rgba(72, 24, 12, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 6, 105);
    ctx.lineTo(cx - 4.5, 116);
    ctx.moveTo(cx + 6, 105);
    ctx.lineTo(cx + 4.5, 116);
    ctx.stroke();
  } else if (mood === 'worried') {
    // Subtle worried forehead crease + tiny temple sweat bead
    ctx.strokeStyle = 'rgba(85, 44, 24, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 18, 94);
    ctx.quadraticCurveTo(cx, 91, cx + 18, 94);
    ctx.stroke();

    ctx.fillStyle = 'rgba(186, 230, 253, 0.9)';
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + 46, 93);
    ctx.quadraticCurveTo(cx + 51, 101, cx + 46, 105);
    ctx.quadraticCurveTo(cx + 41, 101, cx + 46, 93);
    ctx.fill();
    ctx.stroke();
  }

  // Natural nose bridge highlight, wing contour, nostril shadow & philtrum
  const noseGlow = ctx.createLinearGradient(cx - 4, 124, cx + 4, 150);
  noseGlow.addColorStop(0, 'rgba(255,238,220,0.22)');
  noseGlow.addColorStop(1, 'rgba(255,238,220,0.06)');
  ctx.fillStyle = noseGlow;
  ctx.fillRect(cx - 3, 124, 6, 25);

  ctx.fillStyle = 'rgba(72,32,16,0.34)';
  ctx.beginPath();
  ctx.ellipse(cx - 5.2, 152, 3.4, 2.0, -0.2, 0, Math.PI * 2);
  ctx.ellipse(cx + 5.2, 152, 3.4, 2.0, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(80,38,18,0.14)';
  ctx.fillRect(cx - 2.5, 156, 5, 12);

  // Expressive Mouth & Lips matching mood (clearly legible at shop camera distance)
  if (mood === 'happy') {
    // Wide cheerful open smile with warm ivory teeth gleam
    ctx.fillStyle = 'rgba(138, 52, 46, 0.88)';
    ctx.beginPath();
    ctx.moveTo(cx - 22, 171.5);
    ctx.quadraticCurveTo(cx, 174.5, cx + 22, 171.5);
    ctx.quadraticCurveTo(cx + 15, 187.5, cx, 187.5);
    ctx.quadraticCurveTo(cx - 15, 187.5, cx - 22, 171.5);
    ctx.fill();

    ctx.fillStyle = '#fff9f0';
    ctx.beginPath();
    ctx.moveTo(cx - 17, 173.2);
    ctx.quadraticCurveTo(cx, 175.4, cx + 17, 173.2);
    ctx.quadraticCurveTo(cx + 11, 182.2, cx, 182.2);
    ctx.quadraticCurveTo(cx - 11, 182.2, cx - 17, 173.2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(92, 26, 20, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 171.5);
    ctx.quadraticCurveTo(cx, 189, cx + 22, 171.5);
    ctx.stroke();
  } else if (mood === 'calm') {
    // Gentle friendly closed-lip smile
    ctx.fillStyle = 'rgba(142, 62, 54, 0.8)';
    ctx.beginPath();
    ctx.moveTo(cx - 18, 173);
    ctx.quadraticCurveTo(cx - 6, 169, cx, 172);
    ctx.quadraticCurveTo(cx + 6, 169, cx + 18, 173);
    ctx.quadraticCurveTo(cx, 184, cx - 18, 173);
    ctx.fill();

    ctx.strokeStyle = 'rgba(85, 30, 22, 0.78)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(cx - 18, 173);
    ctx.quadraticCurveTo(cx, 181, cx + 18, 173);
    ctx.stroke();
  } else if (mood === 'worried') {
    // Uneasy downturned worried mouth
    ctx.fillStyle = 'rgba(128, 52, 46, 0.78)';
    ctx.beginPath();
    ctx.ellipse(cx, 177.5, 13.5, 5.2, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(cx, 176.5, cx - 13.5, 177.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(65, 22, 16, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 16, 181);
    ctx.quadraticCurveTo(cx - 6, 172, cx, 173);
    ctx.quadraticCurveTo(cx + 6, 172, cx + 16, 181);
    ctx.stroke();
  } else {
    // Strong stern downward angry frown
    ctx.fillStyle = 'rgba(98, 28, 24, 0.88)';
    ctx.beginPath();
    ctx.moveTo(cx - 19, 183.5);
    ctx.quadraticCurveTo(cx, 168.5, cx + 19, 183.5);
    ctx.quadraticCurveTo(cx, 174.5, cx - 19, 183.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(54, 14, 10, 0.94)';
    ctx.lineWidth = 2.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 19, 183.5);
    ctx.quadraticCurveTo(cx, 168.5, cx + 19, 183.5);
    ctx.stroke();

    // Chin tension shadow under frown
    ctx.strokeStyle = 'rgba(72, 28, 14, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 9, 187);
    ctx.quadraticCurveTo(cx, 184.5, cx + 9, 187);
    ctx.stroke();
  }

  if (opts.mustache) {
    ctx.fillStyle = opts.browHex ?? '#1c1917';
    ctx.beginPath();
    ctx.moveTo(cx - 24, 166);
    ctx.quadraticCurveTo(cx, 155, cx + 24, 166);
    ctx.quadraticCurveTo(cx + 12, 169, cx, 163.5);
    ctx.quadraticCurveTo(cx - 12, 169, cx - 24, 166);
    ctx.fill();
  }

  if (opts.stubble) {
    ctx.fillStyle = 'rgba(28, 25, 23, 0.11)';
    ctx.beginPath();
    ctx.ellipse(cx, 188, 36, 20, 0, 0, Math.PI);
    ctx.fill();
  }

  if (opts.wrinkles) {
    ctx.strokeStyle = 'rgba(85, 44, 24, 0.28)';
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
  visible.forEach((dish, idx) => {
    const col = twoCols && idx >= 8 ? 1 : 0;
    const row = twoCols ? idx % 8 : idx;
    const y = 136 + row * 45;
    const xStart = twoCols ? (col === 0 ? 52 : 284) : 74;
    const xLineEnd = twoCols ? (col === 0 ? 185 : 416) : 360;
    const xPrice = twoCols ? (col === 0 ? 236 : 468) : 464;
    const price = getDishEffectivePrice(dish, priceMultiplier, drinkBonusRs);
    const swatch = dishSwatches[dish.id];

    // Visual plate icon + dotted chalk leader + price digits (no words)
    ctx.fillStyle = swatch.plate;
    ctx.beginPath();
    ctx.arc(xStart, y - 4, twoCols ? 13 : 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = swatch.accent;
    ctx.beginPath();
    ctx.arc(xStart, y - 4, twoCols ? 6 : 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(250, 245, 237, 0.25)';
    ctx.setLineDash([4, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xStart + 24, y - 4);
    ctx.lineTo(xLineEnd, y - 4);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.font = twoCols ? 'bold 22px monospace' : 'bold 26px monospace';
    ctx.fillText(`${price}`, xPrice, y + 4);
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

export function makeRiverWaterTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeRiverBumpTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHillTerrainTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHimalayanRockTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeStupaEyesTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeBotanicalLeafSprigTexture(
  variant: 'peepal' | 'blossom' = 'peepal',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeHimalayanBumpTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeJhingatiRoofTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeMandirWallTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeCarvedStoneTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeRainCurtainTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = maxAniso;
  return tex;
}




