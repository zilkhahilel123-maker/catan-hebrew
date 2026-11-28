import * as THREE from 'three';
import { HarborType, ResourceType, TerrainType } from '../engine/types';

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Deterministic pseudo-random helper for consistent procedural textures. */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Draw a rounded rectangle path on a 2D canvas context. */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** Warm rustic wooden tabletop plank texture matching the stylized Catan table. */
export function createWoodTableTexture(): THREE.CanvasTexture {
  const canvas = createCanvas(1024, 1024);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(42);

  // Base warm oak gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 1024, 1024);
  baseGrad.addColorStop(0, '#a36234');
  baseGrad.addColorStop(0.5, '#8f5228');
  baseGrad.addColorStop(1, '#7c441f');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Horizontal wood planks
  const plankCount = 8;
  const plankHeight = 1024 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankHeight;
    const toneShift = (rand() - 0.5) * 18;
    ctx.fillStyle = `rgba(${148 + toneShift}, ${84 + toneShift * 0.6}, ${39 + toneShift * 0.3}, 0.28)`;
    ctx.fillRect(0, y0, 1024, plankHeight);

    // Fine wood grain fibers
    for (let g = 0; g < 60; g++) {
      const gy = y0 + rand() * plankHeight;
      const alpha = 0.04 + rand() * 0.08;
      ctx.strokeStyle =
        rand() > 0.45
          ? `rgba(55, 25, 8, ${alpha})`
          : `rgba(210, 145, 85, ${alpha * 0.7})`;
      ctx.lineWidth = 1 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      const waveAmp = 2 + rand() * 5;
      const waveFreq = 0.005 + rand() * 0.01;
      for (let x = 0; x <= 1024; x += 32) {
        ctx.lineTo(x, gy + Math.sin(x * waveFreq + g) * waveAmp);
      }
      ctx.stroke();
    }

    // Subtle knot
    if (rand() > 0.45) {
      const kx = 120 + rand() * 784;
      const ky = y0 + 25 + rand() * (plankHeight - 50);
      for (let r = 18; r > 2; r -= 4) {
        ctx.strokeStyle = `rgba(60, 28, 10, ${0.14 - r * 0.005})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(kx, ky, r * 1.9, r * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Plank seam
    ctx.fillStyle = 'rgba(46, 22, 8, 0.38)';
    ctx.fillRect(0, y0, 1024, 2.5);
    ctx.fillStyle = 'rgba(215, 155, 95, 0.12)';
    ctx.fillRect(0, y0 + 2.5, 1024, 1.5);
  }

  // Soft outer vignette
  const rad = ctx.createRadialGradient(512, 512, 260, 512, 512, 720);
  rad.addColorStop(0, 'rgba(0,0,0,0)');
  rad.addColorStop(1, 'rgba(25, 10, 2, 0.35)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Subtle stylized ripple water texture for sea hexes. */
export function createWaterTexture(): THREE.CanvasTexture {
  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(101);

  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 320);
  grad.addColorStop(0, '#32a8eb');
  grad.addColorStop(0.65, '#1d8cd4');
  grad.addColorStop(1, '#126cae');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft painterly wave highlights
  for (let i = 0; i < 48; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 26 + rand() * 54;
    ctx.strokeStyle = `rgba(215, 246, 255, ${0.14 + rand() * 0.15})`;
    ctx.lineWidth = 2 + rand() * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y);
    ctx.quadraticCurveTo(x, y - 5 - rand() * 6, x + w * 0.5, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Stylized painterly top-cap texture per Catan biome. */
export function createTerrainTexture(terrain: TerrainType): THREE.CanvasTexture {
  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(terrain.charCodeAt(0) * 97 + terrain.length * 13);

  const palette: Record<TerrainType, [string, string, string]> = {
    wood: ['#35702b', '#24521e', '#4b8a3a'],
    brick: ['#c85f33', '#9e411d', '#df7c4a'],
    sheep: ['#86c23f', '#6aa829', '#a5dc58'],
    wheat: ['#ebb932', '#cf981d', '#f7d55a'],
    ore: ['#777d87', '#5a6069', '#9aa0a8'],
    desert: ['#e4c587', '#cfa760', '#f1d8a2'],
  };

  const [mid, dark, light] = palette[terrain];
  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 310);
  grad.addColorStop(0, light);
  grad.addColorStop(0.65, mid);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  if (terrain === 'wheat') {
    // Golden crop furrow rows
    for (let y = 12; y < 512; y += 18) {
      ctx.strokeStyle = 'rgba(176, 118, 14, 0.30)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y + 8);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 234, 130, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y + 6);
      ctx.lineTo(512, y + 14);
      ctx.stroke();
    }
  } else if (terrain === 'desert') {
    // Wind-swept dune ripples
    for (let i = 0; i < 20; i++) {
      const y = 24 + i * 25;
      ctx.strokeStyle = 'rgba(184, 138, 68, 0.26)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y - 16, 340, y + 16, 512, y - 4);
      ctx.stroke();
    }
  } else if (terrain === 'brick') {
    // Terraced clay strata
    for (let i = 0; i < 16; i++) {
      const x = 60 + rand() * 392;
      const y = 60 + rand() * 392;
      const rx = 28 + rand() * 48;
      const ry = 14 + rand() * 24;
      ctx.strokeStyle = 'rgba(120, 42, 16, 0.24)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (terrain === 'ore') {
    // Rocky slate fractures
    for (let i = 0; i < 36; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      ctx.strokeStyle =
        rand() > 0.5 ? 'rgba(38, 42, 48, 0.28)' : 'rgba(220, 226, 234, 0.16)';
      ctx.lineWidth = 2 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 80, y + (rand() - 0.5) * 80);
      ctx.stroke();
    }
  } else {
    // Organic painterly dapples for forest moss / pasture clover
    for (let i = 0; i < 110; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 7 + rand() * 22;
      ctx.fillStyle =
        rand() > 0.45
          ? 'rgba(255, 255, 255, 0.08)'
          : 'rgba(18, 35, 12, 0.10)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Circular parchment number token texture with probability dots underneath. */
export function createNumberTokenTexture(num: number): THREE.CanvasTexture {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;
  const isHot = num === 6 || num === 8;
  const pips = 6 - Math.abs(7 - num);

  // Parchment disk
  const grad = ctx.createRadialGradient(118, 110, 15, 128, 128, 124);
  grad.addColorStop(0, '#fcf3db');
  grad.addColorStop(0.75, '#efe0b8');
  grad.addColorStop(1, '#d7be88');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  // Inner subtle ring
  ctx.strokeStyle = isHot ? 'rgba(195, 42, 42, 0.45)' : 'rgba(92, 67, 38, 0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 110, 0, Math.PI * 2);
  ctx.stroke();

  // Outer rim
  ctx.strokeStyle = '#6f502b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.stroke();

  // Number text
  ctx.fillStyle = isHot ? '#c92a2a' : '#2b2118';
  ctx.font = '900 102px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 128, 114);

  // Probability dots
  const dotRadius = 7.5;
  const spacing = 22;
  const startX = 128 - ((pips - 1) * spacing) / 2;
  ctx.fillStyle = isHot ? '#c92a2a' : '#3a2c1e';
  for (let i = 0; i < pips; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * spacing, 184, dotRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const TERRAIN_PLAQUE_CONFIG: Record<
  TerrainType,
  { label: string; badgeBg: string; borderColor: string; dotColor: string }
> = {
  wood: {
    label: 'יער · עץ',
    badgeBg: '#1c3b1a',
    borderColor: '#74c668',
    dotColor: '#51cf66',
  },
  brick: {
    label: 'גבעות · לבנים',
    badgeBg: '#4c1d10',
    borderColor: '#f08c55',
    dotColor: '#ff7b47',
  },
  sheep: {
    label: 'מרעה · כבשים',
    badgeBg: '#274414',
    borderColor: '#b4e356',
    dotColor: '#a9e34b',
  },
  wheat: {
    label: 'שדות · חיטה',
    badgeBg: '#4e3508',
    borderColor: '#ffd43b',
    dotColor: '#fcc419',
  },
  ore: {
    label: 'הרים · מחצב',
    badgeBg: '#252b34',
    borderColor: '#adb5bd',
    dotColor: '#ced4da',
  },
  desert: {
    label: 'מדבר',
    badgeBg: '#4a3517',
    borderColor: '#e6c27a',
    dotColor: '#ffd891',
  },
};

/** Crisp Hebrew terrain/resource nameplate plaque for each hex's front edge. */
export function createTerrainNameplateTexture(
  terrain: TerrainType
): THREE.CanvasTexture {
  const canvas = createCanvas(512, 128);
  const ctx = canvas.getContext('2d')!;
  const cfg = TERRAIN_PLAQUE_CONFIG[terrain];

  ctx.clearRect(0, 0, 512, 128);

  // Outer drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  drawRoundedRect(ctx, 14, 16, 484, 102, 26);
  ctx.fill();

  // Plaque body gradient
  const grad = ctx.createLinearGradient(0, 10, 0, 112);
  grad.addColorStop(0, cfg.badgeBg);
  grad.addColorStop(1, '#16110d');
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, 12, 10, 488, 102, 26);
  ctx.fill();

  // Warm gold/terrain-accented border
  ctx.strokeStyle = cfg.borderColor;
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, 15, 13, 482, 96, 24);
  ctx.stroke();

  // Subtle inner highlight line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 21, 19, 470, 84, 20);
  ctx.stroke();

  // Small colored resource gem dots flanking text
  ctx.fillStyle = cfg.dotColor;
  ctx.beginPath();
  ctx.arc(54, 61, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(458, 61, 11, 0, Math.PI * 2);
  ctx.fill();

  // Hebrew label
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 50px "Segoe UI", "Arial", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillText(cfg.label, 256, 65);
  ctx.fillStyle = '#fff9ec';
  ctx.fillText(cfg.label, 256, 61);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const HARBOR_COLOR_MAP: Record<
  HarborType,
  { bg: string; accent: string; ribbonBg: string; emoji: string; labelHe: string }
> = {
  generic: {
    bg: '#f7ebd0',
    accent: '#5a4024',
    ribbonBg: '#3a2716',
    emoji: '⚓',
    labelHe: 'נמל',
  },
  wood: {
    bg: '#e2f5dc',
    accent: '#236822',
    ribbonBg: '#1c441c',
    emoji: '🌲',
    labelHe: 'עץ',
  },
  brick: {
    bg: '#fce2d5',
    accent: '#b4421a',
    ribbonBg: '#5c210e',
    emoji: '🧱',
    labelHe: 'לבנים',
  },
  sheep: {
    bg: '#eefad8',
    accent: '#52871a',
    ribbonBg: '#2e4a12',
    emoji: '🐑',
    labelHe: 'כבשים',
  },
  wheat: {
    bg: '#fdf2c8',
    accent: '#b07b0c',
    ribbonBg: '#573b06',
    emoji: '🌾',
    labelHe: 'חיטה',
  },
  ore: {
    bg: '#e7eaee',
    accent: '#46505c',
    ribbonBg: '#272e38',
    emoji: '⛰️',
    labelHe: 'מחצב',
  },
};

/** Draw custom crisp vector artwork for each harbor type (zero emoji dependency). */
function drawHarborVectorIcon(
  ctx: CanvasRenderingContext2D,
  type: HarborType,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  if (type === 'generic') {
    // Nautical anchor
    ctx.strokeStyle = '#334155';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    // Top ring
    ctx.beginPath();
    ctx.arc(0, -34, 11, 0, Math.PI * 2);
    ctx.stroke();
    // Vertical shank
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(0, 32);
    ctx.stroke();
    // Crossbar
    ctx.beginPath();
    ctx.moveTo(-22, -10);
    ctx.lineTo(22, -10);
    ctx.stroke();
    // Curved flukes
    ctx.beginPath();
    ctx.arc(0, 6, 30, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    // Arrowheads
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-34, 18);
    ctx.lineTo(-22, 12);
    ctx.lineTo(-24, 28);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(34, 18);
    ctx.lineTo(22, 12);
    ctx.lineTo(24, 28);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'wood') {
    // Multi-tier evergreen pine
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(-8, 16, 16, 22);

    const tiers = [
      { yTop: -12, yBot: 22, halfW: 34, color: '#1f5e24' },
      { yTop: -28, yBot: 4, halfW: 27, color: '#2b7a30' },
      { yTop: -44, yBot: -14, halfW: 19, color: '#38963d' },
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.moveTo(0, t.yTop);
      ctx.lineTo(t.halfW, t.yBot);
      ctx.lineTo(-t.halfW, t.yBot);
      ctx.closePath();
      ctx.fill();
    }
  } else if (type === 'brick') {
    // Stacked terracotta brick wall
    const brickW = 28;
    const brickH = 15;
    const rows = [
      { y: -26, xs: [-29, 1] },
      { y: -8, xs: [-42, -14, 14] },
      { y: 10, xs: [-29, 1] },
    ];
    for (const row of rows) {
      for (const x of row.xs) {
        ctx.fillStyle = '#c84b22';
        drawRoundedRect(ctx, x, row.y, brickW - 2, brickH, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 220, 190, 0.32)';
        ctx.fillRect(x + 2, row.y + 2, brickW - 6, 4);
      }
    }
  } else if (type === 'sheep') {
    // Cute fluffy sheep with dark face & legs
    ctx.fillStyle = '#3b332d';
    ctx.fillRect(-20, 14, 7, 18);
    ctx.fillRect(-6, 14, 7, 18);
    ctx.fillRect(10, 14, 7, 18);

    // Wool puffs
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    const puffs: Array<[number, number, number]> = [
      [-16, -2, 16],
      [0, -10, 18],
      [14, 0, 15],
      [-6, 6, 16],
      [8, 7, 15],
    ];
    for (const [px, py, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Head
    ctx.fillStyle = '#3b332d';
    ctx.beginPath();
    ctx.ellipse(25, -4, 13, 10, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // Ear
    ctx.beginPath();
    ctx.ellipse(17, -14, 5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
    // Eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(29, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'wheat') {
    // Golden wheat sheaf (3 stalks)
    const stalks = [
      { angle: -0.32, x: -4 },
      { angle: 0, x: 0 },
      { angle: 0.32, x: 4 },
    ];
    for (const s of stalks) {
      ctx.save();
      ctx.translate(s.x, 26);
      ctx.rotate(s.angle);
      ctx.strokeStyle = '#b87d10';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -64);
      ctx.stroke();
      // Grains
      for (let g = -24; g >= -58; g -= 11) {
        ctx.fillStyle = '#f5b820';
        ctx.beginPath();
        ctx.ellipse(-6, g, 5.5, 3.2, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(6, g, 5.5, 3.2, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // Tie ribbon
    ctx.fillStyle = '#a84418';
    drawRoundedRect(ctx, -12, 12, 24, 8, 3);
    ctx.fill();
  } else if (type === 'ore') {
    // Mountain peaks with snow caps + glint crystal
    ctx.fillStyle = '#5c6470';
    ctx.beginPath();
    ctx.moveTo(-42, 24);
    ctx.lineTo(-10, -34);
    ctx.lineTo(20, 24);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7b8491';
    ctx.beginPath();
    ctx.moveTo(-10, 24);
    ctx.lineTo(18, -24);
    ctx.lineTo(44, 24);
    ctx.closePath();
    ctx.fill();

    // Snow cap on main peak
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-10, -34);
    ctx.lineTo(-21, -13);
    ctx.lineTo(-13, -10);
    ctx.lineTo(-7, -16);
    ctx.lineTo(1, -12);
    ctx.closePath();
    ctx.fill();

    // Ore glint gem
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(18, -2);
    ctx.lineTo(27, 10);
    ctx.lineTo(18, 22);
    ctx.lineTo(9, 10);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/** Crisp harbor badge sign texture with custom vector icon and explicit Hebrew label. */
export function createHarborBadgeTexture(
  type: HarborType,
  ratio: 2 | 3
): THREE.CanvasTexture {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;
  const style = HARBOR_COLOR_MAP[type];

  ctx.clearRect(0, 0, 256, 256);

  // Circular badge with warm wooden rim
  ctx.fillStyle = '#5a361a';
  ctx.beginPath();
  ctx.arc(128, 118, 110, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = style.bg;
  ctx.beginPath();
  ctx.arc(128, 118, 98, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = style.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 118, 88, 0, Math.PI * 2);
  ctx.stroke();

  // Custom vector icon
  drawHarborVectorIcon(ctx, type, 128, 96);

  // Explicit Hebrew bottom ribbon (`2:1 עץ`, `3:1 נמל`, etc.)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  drawRoundedRect(ctx, 16, 178, 224, 62, 20);
  ctx.fill();

  ctx.fillStyle = style.ribbonBg;
  drawRoundedRect(ctx, 14, 174, 228, 62, 20);
  ctx.fill();

  ctx.strokeStyle = '#f1c96c';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 16, 176, 224, 58, 18);
  ctx.stroke();

  const label = `${ratio}:1 ${style.labelHe}`;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 40px "Segoe UI", "Arial", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillText(label, 128, 208);
  ctx.fillStyle = '#fff9eb';
  ctx.fillText(label, 128, 205);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Ivory die face texture for pip counts 1..6. */
export function createDiceFaceTexture(
  pips: 1 | 2 | 3 | 4 | 5 | 6
): THREE.CanvasTexture {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;

  // Warm ivory gradient
  const grad = ctx.createRadialGradient(110, 100, 10, 128, 128, 180);
  grad.addColorStop(0, '#fffdf5');
  grad.addColorStop(1, '#eadbb9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle recessed border
  ctx.strokeStyle = '#bfa677';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);

  const pipPositions: Record<number, Array<[number, number]>> = {
    1: [[128, 128]],
    2: [
      [72, 72],
      [184, 184],
    ],
    3: [
      [72, 72],
      [128, 128],
      [184, 184],
    ],
    4: [
      [72, 72],
      [184, 72],
      [72, 184],
      [184, 184],
    ],
    5: [
      [72, 72],
      [184, 72],
      [128, 128],
      [72, 184],
      [184, 184],
    ],
    6: [
      [72, 66],
      [184, 66],
      [72, 128],
      [184, 128],
      [72, 190],
      [184, 190],
    ],
  };

  ctx.fillStyle = pips === 1 ? '#c92a2a' : '#2a2018';
  const radius = pips === 1 ? 26 : 20;
  for (const [px, py] of pipPositions[pips]) {
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Shared pointy-top hex Shape in XY plane (rotate X -90deg to lie in XZ). */
export function createPointyHexShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180;
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export function getResourceEmoji(resource: ResourceType): string {
  return HARBOR_COLOR_MAP[resource].emoji;
}
