import * as THREE from 'three';
import { DISHES, getDishEffectivePrice, type DishId } from '../game/data';
import type { RupeeDenomination } from '../components/NepaliNote';

export function makeWoodTexture(
  baseHex = '#9c663b',
  grainHex = '#7c4d29',
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Horizontal planks & wood grain lines
  ctx.strokeStyle = grainHex;
  for (let y = 0; y < canvas.height; y += 32) {
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();

    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.22;
    for (let g = 4; g < 28; g += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y + g);
      ctx.bezierCurveTo(
        160,
        y + g + Math.sin(y + g) * 3,
        340,
        y + g - Math.cos(y + g) * 3,
        canvas.width,
        y + g
      );
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeCalendarTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#faf5ed';
  ctx.fillRect(0, 0, 256, 320);

  // Red Nepali calendar header
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 256, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('मंसिर २०८३', 128, 42);

  // Days grid
  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 17px monospace';
  const rows = [
    ['१', '२', '३', '४', '५', '६', '७'],
    ['८', '९', '१०', '११', '१२', '१३', '१४'],
    ['१५', '१६', '१७', '१८', '१९', '२०', '२१'],
    ['२२', '२३', '२४', '२५', '२६', '२७', '२८'],
    ['२९', '३०', '', '', '', '', ''],
  ];

  rows.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (!cell) return;
      ctx.fillStyle = c === 6 ? '#dc2626' : '#292524';
      ctx.fillText(cell, 24 + c * 34, 108 + r * 42);
    });
  });

  // Red circle highlight on today
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(24 + 1 * 34, 108 + 1 * 42 - 6, 15, 0, Math.PI * 2);
  ctx.stroke();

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

  // Dark slate chalkboard with wood frame
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#1b241e';
  ctx.fillRect(18, 18, 476, 476);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('मूल्य सूची · MENU', 256, 74);

  ctx.strokeStyle = 'rgba(253,230,138,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 94);
  ctx.lineTo(466, 94);
  ctx.stroke();

  const visible = DISHES.filter((d) => unlockedDishes.includes(d.id));
  visible.forEach((dish, idx) => {
    const y = 142 + idx * 45;
    const price = getDishEffectivePrice(dish, priceMultiplier, drinkBonusRs);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#faf5ed';
    ctx.font = '600 24px sans-serif';
    ctx.fillText(dish.romanName, 44, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`Rs ${price}`, 468, y);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeSignTexture(
  text: string,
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
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function makeJarLabelTexture(
  title: string,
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

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 128, 66);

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
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN & PAY', 128, 32);

  // Deterministic pseudo-QR matrix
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

  ctx.fillStyle = '#16a34a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('नेवारी खाजा घर', 128, 286);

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

  const map: Record<RupeeDenomination, { bg: string; border: string; label: string }> = {
    5: { bg: '#f3e5d8', border: '#9a3412', label: 'रु. ५' },
    10: { bg: '#efe1d1', border: '#78350f', label: 'रु. १०' },
    20: { bg: '#fde6d2', border: '#c2410c', label: 'रु. २०' },
    50: { bg: '#e2e8f0', border: '#1e40af', label: 'रु. ५०' },
    100: { bg: '#dcfce7', border: '#166534', label: 'रु. १००' },
    500: { bg: '#fef3c7', border: '#92400e', label: 'रु. ५००' },
    1000: { bg: '#fce7f3', border: '#9d174d', label: 'रु. १०००' },
  };
  const cfg = map[value];

  ctx.fillStyle = cfg.bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = cfg.border;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = cfg.border;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('नेपाल राष्ट्र बैंक', 18, 34);

  ctx.font = 'bold 40px monospace';
  ctx.fillText(`Rs. ${value}`, 18, 92);

  ctx.textAlign = 'right';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(cfg.label, 236, 88);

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

  ctx.fillStyle = '#3f3f46';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  }

  // White dashed center road stripes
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

export function makeDhakaTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 128, 64);

  const colors = ['#facc15', '#f8fafc', '#15803d', '#0f172a'];
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = colors[(x / 16) % colors.length];
    ctx.beginPath();
    ctx.moveTo(x + 8, 6);
    ctx.lineTo(x + 15, 32);
    ctx.lineTo(x + 8, 58);
    ctx.lineTo(x + 1, 32);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

