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

/** Smooth 2D value noise for organic PBR terrain & bump textures. */
function makeValueNoise2D(seed: number): (x: number, y: number) => number {
  const rand = seededRandom(seed);
  const size = 64;
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) {
    grid[i] = rand();
  }
  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % size) + size) % size;
    const x1 = (x0 + 1) % size;
    const y0 = ((yi % size) + size) % size;
    const y1 = (y0 + 1) % size;
    const a = grid[y0 * size + x0];
    const b = grid[y0 * size + x1];
    const c = grid[y1 * size + x0];
    const d = grid[y1 * size + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

function fbm2D(
  noise: (x: number, y: number) => number,
  x: number,
  y: number,
  octaves = 4
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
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

  const baseGrad = ctx.createLinearGradient(0, 0, 1024, 1024);
  baseGrad.addColorStop(0, '#a36234');
  baseGrad.addColorStop(0.5, '#8f5228');
  baseGrad.addColorStop(1, '#7c441f');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  const plankCount = 8;
  const plankHeight = 1024 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankHeight;
    const toneShift = (rand() - 0.5) * 18;
    ctx.fillStyle = `rgba(${148 + toneShift}, ${84 + toneShift * 0.6}, ${39 + toneShift * 0.3}, 0.28)`;
    ctx.fillRect(0, y0, 1024, plankHeight);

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

    ctx.fillStyle = 'rgba(46, 22, 8, 0.38)';
    ctx.fillRect(0, y0, 1024, 2.5);
    ctx.fillStyle = 'rgba(215, 155, 95, 0.12)';
    ctx.fillRect(0, y0 + 2.5, 1024, 1.5);
  }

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

/** Rich photorealistic top-cap albedo texture per Catan biome. */
export function createTerrainTexture(terrain: TerrainType): THREE.CanvasTexture {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const seed = terrain.charCodeAt(0) * 131 + terrain.length * 37;
  const rand = seededRandom(seed);
  const noise = makeValueNoise2D(seed + 19);

  // Per-pixel organic noise base for natural diorama soil/grass/rock variation
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const baseColors: Record<
    TerrainType,
    { low: [number, number, number]; high: [number, number, number] }
  > = {
    wood: { low: [34, 66, 28], high: [74, 114, 48] },
    brick: { low: [134, 52, 23], high: [212, 108, 56] },
    sheep: { low: [76, 134, 34], high: [152, 198, 66] },
    wheat: { low: [168, 114, 20], high: [232, 186, 62] },
    ore: { low: [68, 74, 84], high: [138, 146, 158] },
    desert: { low: [190, 146, 82], high: [236, 206, 146] },
  };

  const { low, high } = baseColors[terrain];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / 48;
      const ny = y / 48;
      let n = fbm2D(noise, nx, ny, 4);

      if (terrain === 'wheat') {
        // Golden plowed crop furrows
        const furrow = 0.5 + 0.5 * Math.sin(y * 0.26 + x * 0.04 + n * 2.2);
        n = n * 0.55 + furrow * 0.45;
      } else if (terrain === 'desert') {
        // Wind-carved S-curve dune ripples
        const ripple =
          0.5 + 0.5 * Math.sin(y * 0.19 + Math.sin(x * 0.032) * 3.4 + n * 1.4);
        n = n * 0.48 + ripple * 0.52;
      } else if (terrain === 'brick') {
        // Terraced sedimentary clay strata
        const strata = Math.floor(n * 5.5) / 5.5;
        n = n * 0.45 + strata * 0.55;
      } else if (terrain === 'ore') {
        // Angular ridged rock noise
        const ridge = 1.0 - Math.abs(n * 2 - 1);
        n = n * 0.4 + ridge * 0.6;
      }

      const grain = (rand() - 0.5) * 0.1;
      const t = Math.max(0, Math.min(1, n + grain));
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(low[0] + (high[0] - low[0]) * t);
      data[idx + 1] = Math.round(low[1] + (high[1] - low[1]) * t);
      data[idx + 2] = Math.round(low[2] + (high[2] - low[2]) * t);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Biome-specific fine micro-details layered over the organic noise base
  if (terrain === 'wood') {
    // Pine needle litter, mossy soil & sunlit forest dapples
    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 14;
      ctx.fillStyle =
        rand() > 0.45
          ? 'rgba(30, 52, 22, 0.22)'
          : rand() > 0.35
            ? 'rgba(116, 152, 62, 0.16)'
            : 'rgba(84, 58, 32, 0.18)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'sheep') {
    // Rich clover tufts and tiny meadow wildflowers
    for (let i = 0; i < 220; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 3 + rand() * 11;
      ctx.fillStyle =
        rand() > 0.4
          ? 'rgba(176, 220, 86, 0.18)'
          : 'rgba(46, 98, 22, 0.18)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 90; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle =
        rand() > 0.45 ? 'rgba(255, 252, 232, 0.65)' : 'rgba(255, 224, 88, 0.65)';
      ctx.beginPath();
      ctx.arc(x, y, 1.3 + rand() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'brick') {
    // Terraced clay fracture rings and dusty red mineral streaks
    for (let i = 0; i < 28; i++) {
      const x = 40 + rand() * (size - 80);
      const y = 40 + rand() * (size - 80);
      const rx = 18 + rand() * 52;
      const ry = 8 + rand() * 22;
      ctx.strokeStyle =
        rand() > 0.45 ? 'rgba(92, 30, 12, 0.26)' : 'rgba(244, 156, 98, 0.20)';
      ctx.lineWidth = 2 + rand() * 2;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (terrain === 'ore') {
    // Craggy slate veins, dark crevices, and subtle alpine lichen
    for (let i = 0; i < 72; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.strokeStyle =
        rand() > 0.42
          ? 'rgba(28, 32, 38, 0.34)'
          : 'rgba(220, 230, 242, 0.22)';
      ctx.lineWidth = 1.4 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const mx = x + (rand() - 0.5) * 44;
      const my = y + (rand() - 0.5) * 44;
      ctx.lineTo(mx, my);
      ctx.lineTo(mx + (rand() - 0.5) * 34, my + (rand() - 0.5) * 34);
      ctx.stroke();
    }
  } else if (terrain === 'wheat') {
    // Crisp golden straw highlights along furrows
    for (let y = 6; y < size; y += 14) {
      ctx.strokeStyle = 'rgba(255, 235, 138, 0.20)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y - 4, 340, y + 6, size, y + 2);
      ctx.stroke();
    }
  } else if (terrain === 'desert') {
    // Subtle sun-bleached sand dune crests
    for (let i = 0; i < 24; i++) {
      const y = 12 + i * 21;
      ctx.strokeStyle = 'rgba(255, 242, 206, 0.24)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(160, y - 14, 350, y + 14, size, y - 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Matching linear PBR bump heightmap texture for each Catan biome. */
export function createTerrainBumpTexture(
  terrain: TerrainType
): THREE.CanvasTexture {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const seed = terrain.charCodeAt(0) * 131 + terrain.length * 37;
  const rand = seededRandom(seed + 77);
  const noise = makeValueNoise2D(seed + 19);

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / 48;
      const ny = y / 48;
      let h = fbm2D(noise, nx, ny, 4);

      if (terrain === 'wheat') {
        const furrow = 0.5 + 0.5 * Math.sin(y * 0.26 + x * 0.04 + h * 2.2);
        h = h * 0.35 + furrow * 0.65;
      } else if (terrain === 'desert') {
        const ripple =
          0.5 + 0.5 * Math.sin(y * 0.19 + Math.sin(x * 0.032) * 3.4 + h * 1.4);
        h = h * 0.3 + ripple * 0.7;
      } else if (terrain === 'brick') {
        const strata = Math.floor(h * 5.5) / 5.5;
        h = h * 0.35 + strata * 0.65;
      } else if (terrain === 'ore') {
        const ridge = 1.0 - Math.abs(h * 2 - 1);
        h = h * 0.3 + ridge * 0.7;
      }

      const micro = (rand() - 0.5) * 0.16;
      const val = Math.round(Math.max(0, Math.min(1, h + micro)) * 255);
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Weathered sandstone/cobble border texture for hex perimeters & cliff skirts. */
export function createStoneBorderTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(811);
  const noise = makeValueNoise2D(823);

  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm2D(noise, x / 28, y / 28, 4);
      const grain = (rand() - 0.5) * 0.14;
      const t = Math.max(0, Math.min(1, n + grain));
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(138 + t * 52);
      data[idx + 1] = Math.round(118 + t * 44);
      data[idx + 2] = Math.round(88 + t * 34);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle weathered stone joint flecks & lichen
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle =
      rand() > 0.35 ? 'rgba(65, 52, 36, 0.16)' : 'rgba(92, 114, 62, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + rand() * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Bump map for weathered sandstone hex borders. */
export function createStoneBorderBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(907);
  const noise = makeValueNoise2D(911);

  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm2D(noise, x / 18, y / 18, 3);
      const v = Math.round(
        Math.max(0, Math.min(1, n + (rand() - 0.5) * 0.2)) * 255
      );
      const idx = (y * size + x) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Shimmering desert oasis turquoise pool texture with caustics. */
export function createOasisWaterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(503);

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, '#0ea5e9');
  grad.addColorStop(0.55, '#22d3ee');
  grad.addColorStop(0.85, '#38bdf8');
  grad.addColorStop(1, '#99f6e4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 36; i++) {
    const x = 32 + rand() * 192;
    const y = 32 + rand() * 192;
    const r = 8 + rand() * 24;
    ctx.strokeStyle = `rgba(240, 253, 255, ${0.14 + rand() * 0.2})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Concentric ripple bump texture for the desert oasis pool. */
export function createOasisWaterBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - 128) / 128;
      const dy = (y - 128) / 128;
      const dist = Math.hypot(dx, dy);
      const wave =
        0.5 +
        0.28 * Math.sin(dist * 26) +
        0.22 * Math.sin(dx * 14 + dy * 11);
      const v = Math.round(Math.max(0, Math.min(1, wave)) * 255);
      const idx = (y * size + x) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Circular parchment/wood number token texture with probability dots underneath. */
export function createNumberTokenTexture(num: number): THREE.CanvasTexture {
  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(num * 313 + 7);
  const isHot = num === 6 || num === 8;
  const pips = 6 - Math.abs(7 - num);

  // Aged ivory-parchment radial gradient
  const grad = ctx.createRadialGradient(114, 106, 14, 128, 128, 124);
  grad.addColorStop(0, '#fdf6e2');
  grad.addColorStop(0.7, '#eedcb3');
  grad.addColorStop(1, '#cfb37c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  // Subtle parchment speckle & aged grain
  for (let i = 0; i < 65; i++) {
    const x = 18 + rand() * 220;
    const y = 18 + rand() * 220;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(130, 96, 48, 0.06)' : 'rgba(255, 250, 235, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + rand() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carved inner ring
  ctx.strokeStyle = isHot ? 'rgba(185, 28, 28, 0.42)' : 'rgba(92, 67, 38, 0.34)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  // Outer carved rim
  ctx.strokeStyle = '#684a26';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.stroke();

  // Number text with crisp engraved shadow
  ctx.font = '900 104px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 250, 235, 0.55)';
  ctx.fillText(String(num), 129, 117);
  ctx.fillStyle = isHot ? '#b91c1c' : '#241a12';
  ctx.fillText(String(num), 128, 114);

  // Probability dots
  const dotRadius = 7.2;
  const spacing = 21;
  const startX = 128 - ((pips - 1) * spacing) / 2;
  ctx.fillStyle = isHot ? '#b91c1c' : '#322519';
  for (let i = 0; i < pips; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * spacing, 185, dotRadius, 0, Math.PI * 2);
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

/** Sleek Hebrew terrain/resource nameplate plaque for each hex's front edge. */
export function createTerrainNameplateTexture(
  terrain: TerrainType
): THREE.CanvasTexture {
  const canvas = createCanvas(512, 128);
  const ctx = canvas.getContext('2d')!;
  const cfg = TERRAIN_PLAQUE_CONFIG[terrain];

  ctx.clearRect(0, 0, 512, 128);

  // Subtle soft drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  drawRoundedRect(ctx, 18, 18, 476, 96, 28);
  ctx.fill();

  // Carved dark wood/biome plaque gradient
  const grad = ctx.createLinearGradient(0, 12, 0, 108);
  grad.addColorStop(0, cfg.badgeBg);
  grad.addColorStop(1, '#140e0a');
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, 16, 12, 480, 96, 28);
  ctx.fill();

  // Antique brass/terrain border
  ctx.strokeStyle = cfg.borderColor;
  ctx.lineWidth = 4.5;
  drawRoundedRect(ctx, 19, 15, 474, 90, 26);
  ctx.stroke();

  // Inner highlight
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.18)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 25, 21, 462, 78, 22);
  ctx.stroke();

  // Resource gem dots flanking text
  ctx.fillStyle = cfg.dotColor;
  ctx.beginPath();
  ctx.arc(54, 60, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(458, 60, 10, 0, Math.PI * 2);
  ctx.fill();

  // Hebrew label
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 50px "Segoe UI", "Arial", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.fillText(cfg.label, 256, 64);
  ctx.fillStyle = '#fff9ec';
  ctx.fillText(cfg.label, 256, 60);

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
    ctx.strokeStyle = '#334155';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, -34, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(0, 32);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, -10);
    ctx.lineTo(22, -10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 6, 30, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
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
    ctx.fillStyle = '#3b332d';
    ctx.fillRect(-20, 14, 7, 18);
    ctx.fillRect(-6, 14, 7, 18);
    ctx.fillRect(10, 14, 7, 18);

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
    ctx.fillStyle = '#3b332d';
    ctx.beginPath();
    ctx.ellipse(25, -4, 13, 10, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(17, -14, 5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(29, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'wheat') {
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
    ctx.fillStyle = '#a84418';
    drawRoundedRect(ctx, -12, 12, 24, 8, 3);
    ctx.fill();
  } else if (type === 'ore') {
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

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-10, -34);
    ctx.lineTo(-21, -13);
    ctx.lineTo(-13, -10);
    ctx.lineTo(-7, -16);
    ctx.lineTo(1, -12);
    ctx.closePath();
    ctx.fill();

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

  drawHarborVectorIcon(ctx, type, 128, 96);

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

  const grad = ctx.createRadialGradient(110, 100, 10, 128, 128, 180);
  grad.addColorStop(0, '#fffdf5');
  grad.addColorStop(1, '#eadbb9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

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
