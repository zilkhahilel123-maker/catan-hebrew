import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { HEX_SIZE, Hex, TerrainType } from '../engine/types';
import {
  createNumberTokenTexture,
  createOasisWaterBumpTexture,
  createOasisWaterTexture,
  createStoneBorderBumpTexture,
  createStoneBorderTexture,
  createTerrainBumpTexture,
  createTerrainNameplateTexture,
  createTerrainTexture,
} from './textures';

const SQRT3_2 = Math.sqrt(3) / 2;
const HEX_BASE_Y = 0.2;
const DESERT_OASIS_POS: [number, number] = [0.36, -0.24];

const HEX_CORNERS: ReadonlyArray<[number, number]> = Array.from(
  { length: 6 },
  (_, i) => {
    const a = ((60 * i - 30) * Math.PI) / 180;
    return [HEX_SIZE * Math.cos(a), HEX_SIZE * Math.sin(a)];
  }
);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Deterministic per-hex PRNG so procedural props never flicker on re-render. */
function hexSeedRng(id: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashIdToFloat(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** Exact pointy-top hexagonal infinity-norm radius (0 at center, 1 on perimeter). */
function hexNormalizedRadius(x: number, z: number): number {
  const d0 = Math.abs(x);
  const d1 = Math.abs(0.5 * x + SQRT3_2 * z);
  const d2 = Math.abs(0.5 * x - SQRT3_2 * z);
  return Math.max(d0, d1, d2) / (HEX_SIZE * SQRT3_2);
}

/** Minimum Euclidean distance from (x, z) to any of the 6 hex corners. */
function minCornerDistance(x: number, z: number): number {
  let minD = Infinity;
  for (let i = 0; i < 6; i++) {
    const dx = x - HEX_CORNERS[i][0];
    const dz = z - HEX_CORNERS[i][1];
    const d = Math.hypot(dx, dz);
    if (d < minD) minD = d;
  }
  return minD;
}

/** Keep procedural props clear of the center number token and sleek front Hebrew plaque. */
function isClearOfPlaqueAndToken(
  x: number,
  z: number,
  tokenClearRadius = 0.305
): boolean {
  if (Math.hypot(x, z) < tokenClearRadius) return false;
  if (z > 0.48 && z < 0.86 && Math.abs(x) < 0.35) return false;
  return true;
}

/**
 * Exact shared relief height function used by both the 3D terrain mesh and all grounded props/sheep.
 * Guarantees outer rim (rHex >= 0.87) & all 6 vertices sit cleanly at y = 0.200.
 */
function getHexReliefY(
  terrain: TerrainType,
  seedPhase: number,
  x: number,
  z: number
): number {
  const rHex = hexNormalizedRadius(x, z);
  const rCenter = Math.hypot(x, z);
  const cDist = minCornerDistance(x, z);

  // Outer perimeter + vertex courtyard guard -> exact 0.200 at rim & vertices
  const rimMask =
    smoothstep(0.87, 0.70, rHex) * smoothstep(0.20, 0.34, cDist);
  if (rimMask <= 0.0001) return HEX_BASE_Y;

  // Center token pad guard -> level pad under the circular token
  const tokenMask = smoothstep(0.23, 0.35, rCenter);

  // Compact front plaque pad guard
  const plaqueInfluence =
    smoothstep(0.34, 0.22, Math.abs(x)) *
    smoothstep(0.48, 0.58, z) *
    smoothstep(0.84, 0.72, z);
  const plaqueMask = 1 - 0.88 * plaqueInfluence;

  const mask = rimMask * tokenMask * plaqueMask;
  if (mask <= 0.0001) return HEX_BASE_Y;

  const p = seedPhase * Math.PI * 2;
  const waveA =
    Math.sin(x * 3.4 + p) * Math.cos(z * 3.1 - p * 0.7) * 0.5 + 0.5;
  const waveB =
    Math.sin((x + z) * 4.8 - p * 1.3) * Math.cos((x - z) * 4.2 + p) * 0.5 +
    0.5;

  let delta = 0;
  if (terrain === 'wood') {
    delta = (0.016 + 0.052 * (waveA * 0.65 + waveB * 0.35)) * mask;
  } else if (terrain === 'sheep') {
    delta = (0.014 + 0.054 * (waveA * 0.7 + waveB * 0.3)) * mask;
  } else if (terrain === 'wheat') {
    const furrow = Math.sin(z * 16 + x * 4 + p) * 0.005;
    delta = (0.012 + 0.036 * waveA + furrow) * mask;
  } else if (terrain === 'brick') {
    const raw = Math.max(0, Math.min(0.99, waveA * 0.65 + waveB * 0.35));
    const stepped =
      (Math.floor(raw * 3.4) + smoothstep(0.62, 0.96, (raw * 3.4) % 1)) / 3.4;
    delta = (0.02 + 0.105 * stepped) * mask;
  } else if (terrain === 'ore') {
    // Keep front approach lower so the number token & plaque stay clearly readable
    const frontClear =
      1 -
      0.62 *
        smoothstep(0.38, 0.12, Math.abs(x)) *
        smoothstep(0.05, 0.34, z);
    const ridge = 1 - Math.abs(waveA * 2 - 1) * 0.6;
    delta = (0.024 + 0.135 * (ridge * 0.65 + waveB * 0.35)) * mask * frontClear;
  } else {
    // Desert dunes + carved oasis basin at DESERT_OASIS_POS
    const dune =
      0.5 + 0.5 * Math.sin(z * 5.2 + Math.sin(x * 3.2 + p) * 1.4 + p * 0.5);
    const dOasis = Math.hypot(
      x - DESERT_OASIS_POS[0],
      z - DESERT_OASIS_POS[1]
    );
    const oasisDip = -0.052 * smoothstep(0.22, 0.06, dOasis);
    delta = (0.01 + 0.048 * dune + oasisDip) * mask;
  }

  return HEX_BASE_Y + delta;
}

/**
 * Build the flat weathered stone hex perimeter rim (rHex = 0.86..1.00 at exact y = 0.200)
 * plus a solid bevelled island side skirt dropping down to y = -0.06.
 */
function createHexBorderGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rings: Array<{ scale: number; y: number }> = [
    { scale: 0.855, y: HEX_BASE_Y - 0.002 },
    { scale: 0.885, y: HEX_BASE_Y },
    { scale: 0.995, y: HEX_BASE_Y },
    { scale: 1.0, y: HEX_BASE_Y - 0.008 },
    { scale: 1.022, y: -0.065 },
  ];

  // Emit 6 * rings.length vertices per ring (6 vertices per ring)
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const { scale, y } = rings[rIdx];
    for (let c = 0; c < 6; c++) {
      const x = HEX_CORNERS[c][0] * scale;
      const z = HEX_CORNERS[c][1] * scale;
      positions.push(x, y, z);
      uvs.push(x * 0.8 + 0.5, z * 0.8 + 0.5);
    }
  }

  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const rowA = rIdx * 6;
    const rowB = (rIdx + 1) * 6;
    for (let c = 0; c < 6; c++) {
      const next = (c + 1) % 6;
      const a0 = rowA + c;
      const a1 = rowA + next;
      const b0 = rowB + c;
      const b1 = rowB + next;
      indices.push(a0, a1, b0);
      indices.push(a1, b1, b0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a subdivided radial triangular 3D relief cap for a single hex (rHex = 0..0.895).
 * Vertex colors blend subtle elevation/moisture shading with the biome albedo map.
 */
function createHexReliefGeometry(
  terrain: TerrainType,
  seedPhase: number
): THREE.BufferGeometry {
  const N = 12;
  const maxScale = 0.895;

  const positions: number[] = [0, getHexReliefY(terrain, seedPhase, 0, 0), 0];
  const uvs: number[] = [0.5, 0.5];
  const colors: number[] = [1, 1, 1];
  const indices: number[] = [];

  const ringStartIndex: number[] = [0];
  const scratchColor = new THREE.Color();

  for (let ring = 1; ring <= N; ring++) {
    ringStartIndex.push(positions.length / 3);
    const scale = (ring / N) * maxScale;

    for (let sec = 0; sec < 6; sec++) {
      const [x0, z0] = HEX_CORNERS[sec];
      const [x1, z1] = HEX_CORNERS[(sec + 1) % 6];

      for (let step = 0; step < ring; step++) {
        const t = step / ring;
        const x = (x0 + (x1 - x0) * t) * scale;
        const z = (z0 + (z1 - z0) * t) * scale;
        const y = getHexReliefY(terrain, seedPhase, x, z);

        positions.push(x, y, z);
        uvs.push(x * 0.52 + 0.5, z * 0.52 + 0.5);

        // Elevation & oasis-basin vertex tinting
        const delta = y - HEX_BASE_Y;
        if (terrain === 'desert') {
          const dOasis = Math.hypot(
            x - DESERT_OASIS_POS[0],
            z - DESERT_OASIS_POS[1]
          );
          if (dOasis < 0.24) {
            const lush = smoothstep(0.24, 0.13, dOasis);
            scratchColor.setRGB(
              0.96 - lush * 0.34,
              0.94 - lush * 0.16,
              0.88 - lush * 0.38
            );
          } else {
            const crest = 0.92 + Math.min(0.14, delta * 1.8);
            scratchColor.setRGB(crest, crest * 0.98, crest * 0.92);
          }
        } else if (terrain === 'ore') {
          const frost = 0.86 + Math.min(0.28, delta * 1.9);
          scratchColor.setRGB(frost * 0.96, frost * 0.98, frost * 1.02);
        } else if (terrain === 'brick') {
          const ridge = 0.88 + Math.min(0.24, delta * 1.8);
          scratchColor.setRGB(ridge * 1.04, ridge * 0.94, ridge * 0.88);
        } else if (terrain === 'wood') {
          const moss = 0.86 + Math.min(0.22, delta * 2.2);
          scratchColor.setRGB(moss * 0.94, moss * 1.02, moss * 0.92);
        } else {
          const shade = 0.9 + Math.min(0.2, delta * 2.0);
          scratchColor.setRGB(shade, shade * 1.02, shade * 0.96);
        }
        colors.push(scratchColor.r, scratchColor.g, scratchColor.b);
      }
    }
  }

  // Ring 0 -> Ring 1 fan
  for (let sec = 0; sec < 6; sec++) {
    const v1 = 1 + sec;
    const v2 = 1 + ((sec + 1) % 6);
    indices.push(0, v2, v1);
  }

  // Concentric rings 1..N-1 -> ring+1
  for (let ring = 1; ring < N; ring++) {
    const innerStart = ringStartIndex[ring];
    const outerStart = ringStartIndex[ring + 1];
    const innerCount = 6 * ring;
    const outerCount = 6 * (ring + 1);

    for (let sec = 0; sec < 6; sec++) {
      for (let step = 0; step < ring; step++) {
        const iA = innerStart + ((sec * ring + step) % innerCount);
        const iB = innerStart + ((sec * ring + step + 1) % innerCount);
        const oA = outerStart + ((sec * (ring + 1) + step) % outerCount);
        const oB = outerStart + ((sec * (ring + 1) + step + 1) % outerCount);
        const oC = outerStart + ((sec * (ring + 1) + step + 2) % outerCount);

        indices.push(iA, oB, oA);
        indices.push(iA, iB, oB);
        if (step === ring - 1) {
          indices.push(iB, oC, oB);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Create a rugged faceted alpine mountain crag geometry with sharp ridges. */
function createJaggedCragGeo(
  radius: number,
  height: number,
  seed: number
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 9, 4);
  const pos = geo.attributes.position;
  const rng = hexSeedRng(`crag_${seed}`);
  const ridgeAngles = [rng() * Math.PI * 2, rng() * Math.PI * 2];

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const yNorm = (y + height * 0.5) / height; // 0 bottom .. 1 apex
    const ang = Math.atan2(z, x);

    if (yNorm > 0.03 && yNorm < 0.98) {
      const ridgeBoost =
        1 +
        0.24 * Math.cos((ang - ridgeAngles[0]) * 3) +
        0.16 * Math.sin((ang - ridgeAngles[1]) * 5);
      const jitter = 0.88 + rng() * 0.24;
      x *= ridgeBoost * jitter;
      z *= ridgeBoost * jitter;
      y += (rng() - 0.5) * height * 0.05;
    } else if (yNorm >= 0.98) {
      x += (rng() - 0.5) * radius * 0.14;
      z += (rng() - 0.5) * radius * 0.14;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

interface SharedHexAssets {
  borderGeo: THREE.BufferGeometry;
  borderMat: THREE.MeshStandardMaterial;
  terrainMats: Record<TerrainType, THREE.MeshStandardMaterial>;
  plaqueGeo: THREE.PlaneGeometry;
  plaqueBackGeo: THREE.BoxGeometry;
  plaqueBackMat: THREE.MeshStandardMaterial;
  plaqueMats: Record<TerrainType, THREE.MeshBasicMaterial>;
  tokenBodyGeo: THREE.CylinderGeometry;
  tokenFaceGeo: THREE.CircleGeometry;
  tokenBodyMat: THREE.MeshStandardMaterial;
  highlightRingGeo: THREE.RingGeometry;
  // Wood biome (Instanced pine forest + logs/stumps)
  trunkGeo: THREE.CylinderGeometry;
  pineLowGeo: THREE.ConeGeometry;
  pineMidGeo: THREE.ConeGeometry;
  pineTopGeo: THREE.ConeGeometry;
  stumpGeo: THREE.CylinderGeometry;
  stumpTopGeo: THREE.CylinderGeometry;
  logGeo: THREE.CylinderGeometry;
  trunkMat: THREE.MeshStandardMaterial;
  cutWoodMat: THREE.MeshStandardMaterial;
  pineCanopyMat: THREE.MeshStandardMaterial;
  // Brick biome (terraced clay mesas, boulders, brick stacks, kiln)
  terraceLowGeo: THREE.CylinderGeometry;
  terraceMidGeo: THREE.CylinderGeometry;
  terraceTopGeo: THREE.CylinderGeometry;
  clayBoulderGeo: THREE.DodecahedronGeometry;
  brickBlockGeo: THREE.BoxGeometry;
  kilnDomeGeo: THREE.SphereGeometry;
  clayMat: THREE.MeshStandardMaterial;
  clayDarkMat: THREE.MeshStandardMaterial;
  clayHighlightMat: THREE.MeshStandardMaterial;
  clayRedMat: THREE.MeshStandardMaterial;
  kilnGlowMat: THREE.MeshBasicMaterial;
  // Sheep biome (paddock fences, stone walls, wildflowers, animated sheep)
  sheepBodyGeo: THREE.SphereGeometry;
  sheepPuffGeo: THREE.SphereGeometry;
  sheepHeadGeo: THREE.SphereGeometry;
  sheepEarGeo: THREE.SphereGeometry;
  sheepLegGeo: THREE.CylinderGeometry;
  fencePostGeo: THREE.CylinderGeometry;
  fenceRailGeo: THREE.BoxGeometry;
  wallStoneGeo: THREE.DodecahedronGeometry;
  tuftGeo: THREE.ConeGeometry;
  flowerGeo: THREE.SphereGeometry;
  sheepWoolMat: THREE.MeshStandardMaterial;
  sheepFaceMat: THREE.MeshStandardMaterial;
  fenceMat: THREE.MeshStandardMaterial;
  stoneWallMat: THREE.MeshStandardMaterial;
  tuftMat: THREE.MeshStandardMaterial;
  flowerMats: THREE.MeshStandardMaterial[];
  // Wheat biome (instanced dense golden wheat + hay bales + windmill)
  wheatStemGeo: THREE.CylinderGeometry;
  wheatHeadGeo: THREE.ConeGeometry;
  hayBaleGeo: THREE.CylinderGeometry;
  windmillPlinthGeo: THREE.CylinderGeometry;
  windmillBaseGeo: THREE.CylinderGeometry;
  windmillRoofGeo: THREE.ConeGeometry;
  windmillBladeGeo: THREE.BoxGeometry;
  windmillHubGeo: THREE.CylinderGeometry;
  wheatStemMat: THREE.MeshStandardMaterial;
  wheatHeadMat: THREE.MeshStandardMaterial;
  hayBaleMat: THREE.MeshStandardMaterial;
  windmillStoneMat: THREE.MeshStandardMaterial;
  windmillWoodMat: THREE.MeshStandardMaterial;
  windmillRoofMat: THREE.MeshStandardMaterial;
  windmillSailMat: THREE.MeshStandardMaterial;
  // Ore biome (jagged multi-crag alpine peaks + snow caps + ore crystals + foothills pines)
  cragMainGeo: THREE.BufferGeometry;
  cragSideGeo: THREE.BufferGeometry;
  snowCapMainGeo: THREE.BufferGeometry;
  snowCapSideGeo: THREE.BufferGeometry;
  oreVeinGeo: THREE.OctahedronGeometry;
  rockMat: THREE.MeshStandardMaterial;
  rockDarkMat: THREE.MeshStandardMaterial;
  snowMat: THREE.MeshStandardMaterial;
  oreGlintMat: THREE.MeshStandardMaterial;
  foothillPineMat: THREE.MeshStandardMaterial;
  // Desert biome (sand dunes, oasis water & palms, reeds, cacti, sandstone rocks)
  duneGeo: THREE.SphereGeometry;
  oasisWaterGeo: THREE.CircleGeometry;
  oasisWaterMat: THREE.MeshStandardMaterial;
  palmTrunkSegGeo: THREE.CylinderGeometry;
  palmFrondGeo: THREE.ConeGeometry;
  palmMat: THREE.MeshStandardMaterial;
  reedGeo: THREE.CylinderGeometry;
  cactusBodyGeo: THREE.CylinderGeometry;
  cactusTipGeo: THREE.SphereGeometry;
  cactusArmGeo: THREE.CylinderGeometry;
  desertStoneGeo: THREE.DodecahedronGeometry;
  cactusMat: THREE.MeshStandardMaterial;
  duneMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
}

function createSharedHexAssets(): SharedHexAssets {
  const terrains: TerrainType[] = [
    'wood',
    'brick',
    'sheep',
    'wheat',
    'ore',
    'desert',
  ];

  const terrainMats = {} as Record<TerrainType, THREE.MeshStandardMaterial>;
  const plaqueMats = {} as Record<TerrainType, THREE.MeshBasicMaterial>;

  const bumpScaleByTerrain: Record<TerrainType, number> = {
    wood: 0.025,
    brick: 0.036,
    sheep: 0.018,
    wheat: 0.026,
    ore: 0.042,
    desert: 0.024,
  };
  const roughnessByTerrain: Record<TerrainType, number> = {
    wood: 0.9,
    brick: 0.88,
    sheep: 0.86,
    wheat: 0.84,
    ore: 0.84,
    desert: 0.92,
  };

  for (const t of terrains) {
    terrainMats[t] = new THREE.MeshStandardMaterial({
      map: createTerrainTexture(t),
      bumpMap: createTerrainBumpTexture(t),
      bumpScale: bumpScaleByTerrain[t],
      roughness: roughnessByTerrain[t],
      metalness: t === 'ore' ? 0.08 : 0.02,
      vertexColors: true,
    });
    plaqueMats[t] = new THREE.MeshBasicMaterial({
      map: createTerrainNameplateTexture(t),
      transparent: true,
      alphaTest: 0.08,
    });
  }

  const oasisTex = createOasisWaterTexture();
  const oasisBump = createOasisWaterBumpTexture();

  return {
    borderGeo: createHexBorderGeometry(),
    borderMat: new THREE.MeshStandardMaterial({
      map: createStoneBorderTexture(),
      bumpMap: createStoneBorderBumpTexture(),
      bumpScale: 0.022,
      roughness: 0.92,
      metalness: 0.02,
    }),
    terrainMats,
    plaqueGeo: new THREE.PlaneGeometry(0.54, 0.135),
    plaqueBackGeo: new THREE.BoxGeometry(0.552, 0.144, 0.016),
    plaqueBackMat: new THREE.MeshStandardMaterial({
      color: '#2c1b0e',
      roughness: 0.84,
    }),
    plaqueMats,
    tokenBodyGeo: new THREE.CylinderGeometry(0.21, 0.22, 0.034, 28),
    tokenFaceGeo: new THREE.CircleGeometry(0.208, 28),
    tokenBodyMat: new THREE.MeshStandardMaterial({
      color: '#c9a469',
      roughness: 0.72,
    }),
    highlightRingGeo: new THREE.RingGeometry(0.23, 0.295, 32),

    // Wood
    trunkGeo: new THREE.CylinderGeometry(0.014, 0.022, 0.1, 6),
    pineLowGeo: new THREE.ConeGeometry(0.082, 0.13, 7),
    pineMidGeo: new THREE.ConeGeometry(0.064, 0.115, 7),
    pineTopGeo: new THREE.ConeGeometry(0.044, 0.095, 7),
    stumpGeo: new THREE.CylinderGeometry(0.03, 0.036, 0.046, 8),
    stumpTopGeo: new THREE.CylinderGeometry(0.028, 0.028, 0.007, 8),
    logGeo: new THREE.CylinderGeometry(0.017, 0.017, 0.135, 7),
    trunkMat: new THREE.MeshStandardMaterial({ color: '#59361e', roughness: 0.9 }),
    cutWoodMat: new THREE.MeshStandardMaterial({ color: '#dfc08d', roughness: 0.84 }),
    pineCanopyMat: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.86,
      flatShading: true,
    }),

    // Brick
    terraceLowGeo: new THREE.CylinderGeometry(0.15, 0.21, 0.075, 7),
    terraceMidGeo: new THREE.CylinderGeometry(0.115, 0.155, 0.06, 7),
    terraceTopGeo: new THREE.CylinderGeometry(0.072, 0.105, 0.055, 7),
    clayBoulderGeo: new THREE.DodecahedronGeometry(0.036, 0),
    brickBlockGeo: new THREE.BoxGeometry(0.064, 0.03, 0.038),
    kilnDomeGeo: new THREE.SphereGeometry(0.068, 9, 7, 0, Math.PI * 2, 0, Math.PI / 2),
    clayMat: new THREE.MeshStandardMaterial({
      color: '#c4582c',
      roughness: 0.88,
      flatShading: true,
    }),
    clayDarkMat: new THREE.MeshStandardMaterial({
      color: '#943718',
      roughness: 0.9,
      flatShading: true,
    }),
    clayHighlightMat: new THREE.MeshStandardMaterial({
      color: '#dc7944',
      roughness: 0.86,
      flatShading: true,
    }),
    clayRedMat: new THREE.MeshStandardMaterial({
      color: '#d94824',
      roughness: 0.82,
    }),
    kilnGlowMat: new THREE.MeshBasicMaterial({ color: '#ff922b' }),

    // Sheep
    sheepBodyGeo: new THREE.SphereGeometry(0.044, 8, 6),
    sheepPuffGeo: new THREE.SphereGeometry(0.031, 7, 5),
    sheepHeadGeo: new THREE.SphereGeometry(0.022, 7, 5),
    sheepEarGeo: new THREE.SphereGeometry(0.009, 5, 4),
    sheepLegGeo: new THREE.CylinderGeometry(0.006, 0.006, 0.03, 5),
    fencePostGeo: new THREE.CylinderGeometry(0.01, 0.012, 0.078, 6),
    fenceRailGeo: new THREE.BoxGeometry(0.22, 0.012, 0.012),
    wallStoneGeo: new THREE.DodecahedronGeometry(0.028, 0),
    tuftGeo: new THREE.ConeGeometry(0.018, 0.055, 5),
    flowerGeo: new THREE.SphereGeometry(0.01, 5, 4),
    sheepWoolMat: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.92 }),
    sheepFaceMat: new THREE.MeshStandardMaterial({ color: '#362f29', roughness: 0.85 }),
    fenceMat: new THREE.MeshStandardMaterial({ color: '#784b26', roughness: 0.9 }),
    stoneWallMat: new THREE.MeshStandardMaterial({
      color: '#8e8679',
      roughness: 0.92,
      flatShading: true,
    }),
    tuftMat: new THREE.MeshStandardMaterial({ color: '#4c9424', roughness: 0.88 }),
    flowerMats: [
      new THREE.MeshStandardMaterial({ color: '#fff9db', roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: '#ffe066', roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: '#e599f7', roughness: 0.8 }),
    ],

    // Wheat
    wheatStemGeo: new THREE.CylinderGeometry(0.004, 0.005, 0.085, 5),
    wheatHeadGeo: new THREE.ConeGeometry(0.014, 0.042, 5),
    hayBaleGeo: new THREE.CylinderGeometry(0.032, 0.032, 0.068, 10),
    windmillPlinthGeo: new THREE.CylinderGeometry(0.072, 0.084, 0.03, 8),
    windmillBaseGeo: new THREE.CylinderGeometry(0.048, 0.07, 0.185, 8),
    windmillRoofGeo: new THREE.ConeGeometry(0.062, 0.072, 8),
    windmillBladeGeo: new THREE.BoxGeometry(0.024, 0.175, 0.007),
    windmillHubGeo: new THREE.CylinderGeometry(0.013, 0.013, 0.024, 8),
    wheatStemMat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 }),
    wheatHeadMat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 }),
    hayBaleMat: new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.9 }),
    windmillStoneMat: new THREE.MeshStandardMaterial({
      color: '#868075',
      roughness: 0.9,
      flatShading: true,
    }),
    windmillWoodMat: new THREE.MeshStandardMaterial({ color: '#8f582c', roughness: 0.86 }),
    windmillRoofMat: new THREE.MeshStandardMaterial({ color: '#a83820', roughness: 0.8 }),
    windmillSailMat: new THREE.MeshStandardMaterial({ color: '#fcf4df', roughness: 0.72 }),

    // Ore
    cragMainGeo: createJaggedCragGeo(0.23, 0.48, 11),
    cragSideGeo: createJaggedCragGeo(0.16, 0.34, 29),
    snowCapMainGeo: createJaggedCragGeo(0.11, 0.21, 11),
    snowCapSideGeo: createJaggedCragGeo(0.078, 0.15, 29),
    oreVeinGeo: new THREE.OctahedronGeometry(0.034, 0),
    rockMat: new THREE.MeshStandardMaterial({
      color: '#6e7580',
      roughness: 0.86,
      flatShading: true,
    }),
    rockDarkMat: new THREE.MeshStandardMaterial({
      color: '#4e545d',
      roughness: 0.9,
      flatShading: true,
    }),
    snowMat: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.68,
      flatShading: true,
    }),
    oreGlintMat: new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#1d4ed8',
      emissiveIntensity: 0.28,
      metalness: 0.86,
      roughness: 0.18,
      flatShading: true,
    }),
    foothillPineMat: new THREE.MeshStandardMaterial({
      color: '#225225',
      roughness: 0.88,
      flatShading: true,
    }),

    // Desert
    duneGeo: new THREE.SphereGeometry(0.15, 10, 8),
    oasisWaterGeo: new THREE.CircleGeometry(0.165, 24),
    oasisWaterMat: new THREE.MeshStandardMaterial({
      map: oasisTex,
      bumpMap: oasisBump,
      bumpScale: 0.012,
      roughness: 0.16,
      metalness: 0.18,
      transparent: true,
      opacity: 0.92,
    }),
    palmTrunkSegGeo: new THREE.CylinderGeometry(0.011, 0.015, 0.072, 6),
    palmFrondGeo: new THREE.ConeGeometry(0.026, 0.11, 5),
    palmMat: new THREE.MeshStandardMaterial({ color: '#3b8c32', roughness: 0.82 }),
    reedGeo: new THREE.CylinderGeometry(0.004, 0.005, 0.068, 5),
    cactusBodyGeo: new THREE.CylinderGeometry(0.024, 0.028, 0.18, 7),
    cactusTipGeo: new THREE.SphereGeometry(0.024, 7, 6),
    cactusArmGeo: new THREE.CylinderGeometry(0.015, 0.017, 0.072, 6),
    desertStoneGeo: new THREE.DodecahedronGeometry(0.038, 0),
    cactusMat: new THREE.MeshStandardMaterial({ color: '#398640', roughness: 0.84 }),
    duneMat: new THREE.MeshStandardMaterial({
      color: '#dbb66c',
      roughness: 0.94,
      flatShading: true,
    }),
    stoneMat: new THREE.MeshStandardMaterial({
      color: '#a38a6b',
      roughness: 0.92,
      flatShading: true,
    }),
  };
}

// ---------- Forest Biome: 32 Instanced Swaying Pine Trees + Timber Logs ----------

interface TreeInstanceDef {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  phase: number;
  color: THREE.Color;
}

const ForestBiomeProps: React.FC<{
  hex: Hex;
  seedPhase: number;
  assets: SharedHexAssets;
}> = React.memo(({ hex, seedPhase, assets }) => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const lowRef = useRef<THREE.InstancedMesh>(null);
  const midRef = useRef<THREE.InstancedMesh>(null);
  const topRef = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo<TreeInstanceDef[]>(() => {
    const rng = hexSeedRng(`${hex.id}_wood`);
    const palette = [
      new THREE.Color('#18421d'),
      new THREE.Color('#235c26'),
      new THREE.Color('#347830'),
      new THREE.Color('#2a6627'),
      new THREE.Color('#1d4f20'),
    ];
    const list: TreeInstanceDef[] = [];
    const targetCount = 32;
    let attempts = 0;

    while (list.length < targetCount && attempts < 260) {
      attempts++;
      const angle = rng() * Math.PI * 2;
      const rad = 0.31 + Math.sqrt(rng()) * 0.45;
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      if (hexNormalizedRadius(x, z) > 0.77) continue;
      if (minCornerDistance(x, z) < 0.25) continue;
      if (!isClearOfPlaqueAndToken(x, z, 0.295)) continue;

      let tooClose = false;
      for (let i = 0; i < list.length; i++) {
        if (Math.hypot(x - list[i].x, z - list[i].z) < 0.115) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      list.push({
        x,
        y: getHexReliefY('wood', seedPhase, x, z) - 0.008,
        z,
        scale: 0.72 + rng() * 0.56,
        rotY: rng() * Math.PI * 2,
        phase: rng() * Math.PI * 2,
        color: palette[Math.floor(rng() * palette.length)],
      });
    }
    return list;
  }, [hex.id, seedPhase]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Initialize static trunks, lower tiers, and instance colors
  useEffect(() => {
    const tMesh = trunkRef.current;
    const lMesh = lowRef.current;
    const mMesh = midRef.current;
    const pMesh = topRef.current;
    if (!tMesh || !lMesh || !mMesh || !pMesh) return;

    trees.forEach((t, i) => {
      dummy.position.set(t.x, t.y + 0.048 * t.scale, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      tMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + 0.125 * t.scale, t.z);
      dummy.updateMatrix();
      lMesh.setMatrixAt(i, dummy.matrix);
      lMesh.setColorAt(i, t.color);

      dummy.position.set(t.x, t.y + 0.195 * t.scale, t.z);
      dummy.updateMatrix();
      mMesh.setMatrixAt(i, dummy.matrix);
      mMesh.setColorAt(i, t.color);

      dummy.position.set(t.x, t.y + 0.258 * t.scale, t.z);
      dummy.updateMatrix();
      pMesh.setMatrixAt(i, dummy.matrix);
      pMesh.setColorAt(i, t.color);
    });

    tMesh.instanceMatrix.needsUpdate = true;
    lMesh.instanceMatrix.needsUpdate = true;
    mMesh.instanceMatrix.needsUpdate = true;
    pMesh.instanceMatrix.needsUpdate = true;
    if (lMesh.instanceColor) lMesh.instanceColor.needsUpdate = true;
    if (mMesh.instanceColor) mMesh.instanceColor.needsUpdate = true;
    if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
  }, [trees, dummy]);

  // Subtle forest canopy wind sway
  useFrame(({ clock }) => {
    const mMesh = midRef.current;
    const pMesh = topRef.current;
    if (!mMesh || !pMesh) return;
    const time = clock.getElapsedTime();

    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const swayX = Math.sin(time * 1.45 + t.x * 2.8 + t.phase) * 0.035;
      const swayZ = Math.cos(time * 1.2 + t.z * 2.6 + t.phase) * 0.03;

      dummy.position.set(t.x, t.y + 0.195 * t.scale, t.z);
      dummy.rotation.set(swayX, t.rotY, swayZ);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      mMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        t.x + swayZ * 0.03,
        t.y + 0.258 * t.scale,
        t.z + swayX * 0.03
      );
      dummy.rotation.set(swayX * 1.45, t.rotY, swayZ * 1.45);
      dummy.updateMatrix();
      pMesh.setMatrixAt(i, dummy.matrix);
    }
    mMesh.instanceMatrix.needsUpdate = true;
    pMesh.instanceMatrix.needsUpdate = true;
  });

  const logY = getHexReliefY('wood', seedPhase, -0.44, 0.26);
  const stumpY = getHexReliefY('wood', seedPhase, 0.45, 0.22);

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[assets.trunkGeo, assets.trunkMat, trees.length]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={lowRef}
        args={[assets.pineLowGeo, assets.pineCanopyMat, trees.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={midRef}
        args={[assets.pineMidGeo, assets.pineCanopyMat, trees.length]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={topRef}
        args={[assets.pineTopGeo, assets.pineCanopyMat, trees.length]}
        frustumCulled={false}
        castShadow
      />

      {/* Cut timber log stack */}
      <group position={[-0.44, logY, 0.26]} rotation={[0, 0.45, 0]}>
        <mesh
          geometry={assets.logGeo}
          material={assets.trunkMat}
          position={[0, 0.017, -0.019]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        />
        <mesh
          geometry={assets.logGeo}
          material={assets.trunkMat}
          position={[0, 0.017, 0.019]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        />
        <mesh
          geometry={assets.logGeo}
          material={assets.trunkMat}
          position={[0, 0.046, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        />
      </group>

      {/* Freshly cut tree stump */}
      <group position={[0.45, stumpY, 0.22]}>
        <mesh
          geometry={assets.stumpGeo}
          material={assets.trunkMat}
          position={[0, 0.023, 0]}
          castShadow
        />
        <mesh
          geometry={assets.stumpTopGeo}
          material={assets.cutWoodMat}
          position={[0, 0.047, 0]}
        />
      </group>
    </group>
  );
});
ForestBiomeProps.displayName = 'ForestBiomeProps';

// ---------- Wheat Biome: Dense Wind-Waving Wheat Field + Hay Bales + Windmill ----------

interface WheatStalkDef {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  color: THREE.Color;
}

const WheatBiomeProps: React.FC<{
  hex: Hex;
  seedPhase: number;
  assets: SharedHexAssets;
}> = React.memo(({ hex, seedPhase, assets }) => {
  const stemRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const windmillBladesRef = useRef<THREE.Group>(null);

  const stalks = useMemo<WheatStalkDef[]>(() => {
    const rng = hexSeedRng(`${hex.id}_wheat`);
    const palette = [
      new THREE.Color('#eab308'),
      new THREE.Color('#f5c83c'),
      new THREE.Color('#d99b16'),
      new THREE.Color('#f7d863'),
    ];
    const list: WheatStalkDef[] = [];
    const windmillPos: [number, number] = [-0.43, -0.28];

    for (let gx = -0.74; gx <= 0.74; gx += 0.088) {
      for (let gz = -0.74; gz <= 0.74; gz += 0.088) {
        const x = gx + (rng() - 0.5) * 0.048;
        const z = gz + (rng() - 0.5) * 0.048;
        if (hexNormalizedRadius(x, z) > 0.77) continue;
        if (minCornerDistance(x, z) < 0.25) continue;
        if (!isClearOfPlaqueAndToken(x, z, 0.295)) continue;
        if (Math.hypot(x - windmillPos[0], z - windmillPos[1]) < 0.16) continue;
        if (Math.hypot(x - 0.44, z - 0.18) < 0.12) continue; // hay bales

        list.push({
          x,
          y: getHexReliefY('wheat', seedPhase, x, z) - 0.004,
          z,
          scale: 0.78 + rng() * 0.44,
          rotY: rng() * Math.PI * 2,
          color: palette[Math.floor(rng() * palette.length)],
        });
      }
    }
    return list;
  }, [hex.id, seedPhase]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const sMesh = stemRef.current;
    const hMesh = headRef.current;
    if (!sMesh || !hMesh) return;

    stalks.forEach((s, i) => {
      dummy.position.set(s.x, s.y + 0.042 * s.scale, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      sMesh.setMatrixAt(i, dummy.matrix);
      sMesh.setColorAt(i, s.color);

      dummy.position.set(s.x, s.y + 0.095 * s.scale, s.z);
      dummy.updateMatrix();
      hMesh.setMatrixAt(i, dummy.matrix);
      hMesh.setColorAt(i, s.color);
    });

    sMesh.instanceMatrix.needsUpdate = true;
    hMesh.instanceMatrix.needsUpdate = true;
    if (sMesh.instanceColor) sMesh.instanceColor.needsUpdate = true;
    if (hMesh.instanceColor) hMesh.instanceColor.needsUpdate = true;
  }, [stalks, dummy]);

  // Rolling golden wind wave + spinning windmill blades
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (windmillBladesRef.current) {
      windmillBladesRef.current.rotation.z = t * 1.15 + seedPhase * 3;
    }

    const sMesh = stemRef.current;
    const hMesh = headRef.current;
    if (!sMesh || !hMesh) return;

    for (let i = 0; i < stalks.length; i++) {
      const s = stalks[i];
      const gust = Math.sin(t * 2.25 + s.x * 4.5 + s.z * 3.1 + seedPhase * 4);
      const tiltX = gust * 0.16;
      const tiltZ = gust * 0.09;

      dummy.position.set(s.x, s.y + 0.042 * s.scale, s.z);
      dummy.rotation.set(tiltX, s.rotY, tiltZ);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      sMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        s.x - tiltZ * 0.05 * s.scale,
        s.y + 0.094 * s.scale,
        s.z + tiltX * 0.05 * s.scale
      );
      dummy.rotation.set(tiltX * 1.25, s.rotY, tiltZ * 1.25);
      dummy.updateMatrix();
      hMesh.setMatrixAt(i, dummy.matrix);
    }
    sMesh.instanceMatrix.needsUpdate = true;
    hMesh.instanceMatrix.needsUpdate = true;
  });

  const windmillY = getHexReliefY('wheat', seedPhase, -0.43, -0.28);
  const hayY = getHexReliefY('wheat', seedPhase, 0.44, 0.18);

  return (
    <group>
      <instancedMesh
        ref={stemRef}
        args={[assets.wheatStemGeo, assets.wheatStemMat, stalks.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={headRef}
        args={[assets.wheatHeadGeo, assets.wheatHeadMat, stalks.length]}
        frustumCulled={false}
        castShadow
      />

      {/* Hay bales */}
      <group position={[0.44, hayY, 0.18]} rotation={[0, 0.55, 0]}>
        <mesh
          geometry={assets.hayBaleGeo}
          material={assets.hayBaleMat}
          position={[-0.036, 0.032, 0]}
          rotation={[0, 0.15, Math.PI / 2]}
          castShadow
        />
        <mesh
          geometry={assets.hayBaleGeo}
          material={assets.hayBaleMat}
          position={[0.04, 0.032, 0.025]}
          rotation={[0, -0.25, Math.PI / 2]}
          castShadow
        />
      </group>

      {/* Miniature wooden windmill with rotating sails */}
      <group position={[-0.43, windmillY, -0.28]} rotation={[0, 0.52, 0]}>
        <mesh
          geometry={assets.windmillPlinthGeo}
          material={assets.windmillStoneMat}
          position={[0, 0.014, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={assets.windmillBaseGeo}
          material={assets.windmillWoodMat}
          position={[0, 0.112, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={assets.windmillRoofGeo}
          material={assets.windmillRoofMat}
          position={[0, 0.236, 0]}
          castShadow
        />
        <mesh
          geometry={assets.windmillHubGeo}
          material={assets.windmillWoodMat}
          position={[0, 0.165, 0.056]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <group ref={windmillBladesRef} position={[0, 0.165, 0.066]}>
          <mesh
            geometry={assets.windmillBladeGeo}
            material={assets.windmillSailMat}
            castShadow
          />
          <mesh
            geometry={assets.windmillBladeGeo}
            material={assets.windmillSailMat}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          />
        </group>
      </group>
    </group>
  );
});
WheatBiomeProps.displayName = 'WheatBiomeProps';

// ---------- Sheep Pasture Biome: Fences, Stone Walls, Wildflowers, 7 Walking & Grazing Sheep ----------

interface SheepPathDef {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  scale: number;
  grazeOffset: number;
}

const SheepBiomeProps: React.FC<{
  hex: Hex;
  seedPhase: number;
  assets: SharedHexAssets;
}> = React.memo(({ hex, seedPhase, assets }) => {
  const sheepGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const sheepHeadRefs = useRef<Array<THREE.Group | null>>([]);
  const sheepBodyRefs = useRef<Array<THREE.Group | null>>([]);

  const { sheepPaths, tufts, flowers } = useMemo(() => {
    const rng = hexSeedRng(`${hex.id}_sheep`);
    const paths: SheepPathDef[] = [];
    const baseCenters: Array<[number, number]> = [
      [-0.44, 0.12],
      [0.44, 0.14],
      [-0.28, -0.45],
      [0.3, -0.42],
      [0.02, -0.52],
      [-0.48, -0.22],
      [0.48, -0.2],
    ];

    for (let i = 0; i < baseCenters.length; i++) {
      const [bx, bz] = baseCenters[i];
      paths.push({
        cx: bx + (rng() - 0.5) * 0.05,
        cz: bz + (rng() - 0.5) * 0.05,
        rx: 0.065 + rng() * 0.045,
        rz: 0.055 + rng() * 0.045,
        speed: (0.42 + rng() * 0.25) * (rng() > 0.5 ? 1 : -1),
        phase: rng() * Math.PI * 2,
        scale: 0.88 + rng() * 0.26,
        grazeOffset: rng() * Math.PI * 2,
      });
    }

    const tuftPts: Array<[number, number, number]> = [];
    for (let i = 0; i < 8; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 0.36 + rng() * 0.3;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      if (!isClearOfPlaqueAndToken(tx, tz) || minCornerDistance(tx, tz) < 0.25)
        continue;
      tuftPts.push([tx, getHexReliefY('sheep', seedPhase, tx, tz), tz]);
    }

    const flowerPts: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 14; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = 0.34 + rng() * 0.34;
      const fx = Math.cos(ang) * dist;
      const fz = Math.sin(ang) * dist;
      if (!isClearOfPlaqueAndToken(fx, fz) || minCornerDistance(fx, fz) < 0.25)
        continue;
      flowerPts.push([
        fx,
        getHexReliefY('sheep', seedPhase, fx, fz) + 0.012,
        fz,
        Math.floor(rng() * 3),
      ]);
    }

    return { sheepPaths: paths, tufts: tuftPts, flowers: flowerPts };
  }, [hex.id, seedPhase]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < sheepPaths.length; i++) {
      const s = sheepPaths[i];
      const grp = sheepGroupRefs.current[i];
      if (!grp) continue;

      // Smooth periodic pause for grazing
      const grazeWave = Math.sin(t * 0.55 + s.grazeOffset);
      const isGrazing = grazeWave > 0.42;
      const effectiveTime =
        t -
        0.35 *
          Math.max(0, Math.sin(t * 0.55 + s.grazeOffset) - 0.42);
      const theta = s.phase + effectiveTime * s.speed;

      let sx = s.cx + Math.cos(theta) * s.rx;
      let sz = s.cz + Math.sin(theta) * s.rz;

      // Clamp softly clear of center token and outer edge
      const rc = Math.hypot(sx, sz);
      if (rc < 0.33 && rc > 0.001) {
        sx = (sx / rc) * 0.33;
        sz = (sz / rc) * 0.33;
      }

      const dx = -Math.sin(theta) * s.rx * s.speed;
      const dz = Math.cos(theta) * s.rz * s.speed;

      const groundY = getHexReliefY('sheep', seedPhase, sx, sz);
      const walkBounce = isGrazing ? 0 : Math.abs(Math.sin(t * 9.5 + s.phase)) * 0.008;

      grp.position.set(sx, groundY + walkBounce, sz);
      grp.rotation.y = Math.atan2(-dz, dx);

      const head = sheepHeadRefs.current[i];
      if (head) {
        const targetPitch = isGrazing
          ? -0.52 - Math.sin(t * 8 + s.phase) * 0.09
          : 0.05 * Math.sin(t * 2 + s.phase);
        head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, targetPitch, 0.12);
      }

      const body = sheepBodyRefs.current[i];
      if (body) {
        body.rotation.x = isGrazing ? 0 : Math.sin(t * 9.5 + s.phase) * 0.06;
      }
    }
  });

  const fenceConfigs = [
    { pos: [-0.56, -0.04] as [number, number], rotY: 1.52 },
    { pos: [0.56, -0.04] as [number, number], rotY: -1.52 },
  ];

  const stoneWallPts = [-0.14, -0.07, 0, 0.07, 0.14];
  const wallBaseZ = -0.64;

  return (
    <group>
      {/* Animated walking & grazing sheep */}
      {sheepPaths.map((s, idx) => (
        <group
          key={`sheep_${idx}`}
          ref={(el) => {
            sheepGroupRefs.current[idx] = el;
          }}
          position={[s.cx, HEX_BASE_Y, s.cz]}
          scale={s.scale}
        >
          <group
            ref={(el) => {
              sheepBodyRefs.current[idx] = el;
            }}
          >
            <mesh
              geometry={assets.sheepBodyGeo}
              material={assets.sheepWoolMat}
              scale={[1.22, 0.96, 0.94]}
              position={[0, 0.052, 0]}
              castShadow
            />
            <mesh
              geometry={assets.sheepPuffGeo}
              material={assets.sheepWoolMat}
              position={[-0.026, 0.056, 0.012]}
              castShadow
            />
            <mesh
              geometry={assets.sheepPuffGeo}
              material={assets.sheepWoolMat}
              position={[0.016, 0.062, -0.014]}
              castShadow
            />
            {[
              [-0.022, -0.018],
              [0.022, -0.018],
              [-0.022, 0.018],
              [0.022, 0.018],
            ].map(([lx, lz], legIdx) => (
              <mesh
                key={legIdx}
                geometry={assets.sheepLegGeo}
                material={assets.sheepFaceMat}
                position={[lx, 0.015, lz]}
              />
            ))}
          </group>

          {/* Articulated grazing head */}
          <group
            ref={(el) => {
              sheepHeadRefs.current[idx] = el;
            }}
            position={[0.044, 0.062, 0]}
          >
            <mesh
              geometry={assets.sheepHeadGeo}
              material={assets.sheepFaceMat}
              position={[0.012, 0, 0]}
              castShadow
            />
            <mesh
              geometry={assets.sheepEarGeo}
              material={assets.sheepFaceMat}
              position={[0.004, 0.008, -0.018]}
            />
            <mesh
              geometry={assets.sheepEarGeo}
              material={assets.sheepFaceMat}
              position={[0.004, 0.008, 0.018]}
            />
          </group>
        </group>
      ))}

      {/* Rustic wooden paddock fences */}
      {fenceConfigs.map((f, fIdx) => {
        const fy = getHexReliefY('sheep', seedPhase, f.pos[0], f.pos[1]);
        return (
          <group
            key={`fence_${fIdx}`}
            position={[f.pos[0], fy, f.pos[1]]}
            rotation={[0, f.rotY, 0]}
          >
            <mesh
              geometry={assets.fencePostGeo}
              material={assets.fenceMat}
              position={[-0.095, 0.038, 0]}
              castShadow
            />
            <mesh
              geometry={assets.fencePostGeo}
              material={assets.fenceMat}
              position={[0.095, 0.038, 0]}
              castShadow
            />
            <mesh
              geometry={assets.fenceRailGeo}
              material={assets.fenceMat}
              position={[0, 0.03, 0]}
              castShadow
            />
            <mesh
              geometry={assets.fenceRailGeo}
              material={assets.fenceMat}
              position={[0, 0.058, 0]}
              castShadow
            />
          </group>
        );
      })}

      {/* Low dry-stone pasture wall */}
      <group>
        {stoneWallPts.map((wx, wIdx) => {
          const wy = getHexReliefY('sheep', seedPhase, wx, wallBaseZ);
          return (
            <mesh
              key={`wall_${wIdx}`}
              geometry={assets.wallStoneGeo}
              material={assets.stoneWallMat}
              position={[wx, wy + 0.015, wallBaseZ]}
              scale={[1.25, 0.75, 0.95]}
              rotation={[0.2 * wIdx, 0.6 * wIdx, 0]}
              castShadow
            />
          );
        })}
      </group>

      {/* Grass tufts & wildflowers */}
      {tufts.map(([tx, ty, tz], idx) => (
        <mesh
          key={`tuft_${idx}`}
          geometry={assets.tuftGeo}
          material={assets.tuftMat}
          position={[tx, ty + 0.024, tz]}
        />
      ))}
      {flowers.map(([fx, fy, fz, mIdx], idx) => (
        <mesh
          key={`fl_${idx}`}
          geometry={assets.flowerGeo}
          material={assets.flowerMats[mIdx]}
          position={[fx, fy, fz]}
        />
      ))}
    </group>
  );
});
SheepBiomeProps.displayName = 'SheepBiomeProps';

// ---------- Desert Biome: Dunes, Shimmering Oasis Pool, Palm Trees, Reeds, Cacti ----------

const DesertBiomeProps: React.FC<{
  hex: Hex;
  seedPhase: number;
  assets: SharedHexAssets;
}> = React.memo(({ seedPhase, assets }) => {
  const waterMat = useMemo(() => assets.oasisWaterMat.clone(), [assets]);
  const waterRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    return () => {
      waterMat.dispose();
    };
  }, [waterMat]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (waterMat.map) {
      waterMat.map.offset.x = Math.sin(t * 0.45) * 0.03;
      waterMat.map.offset.y = Math.cos(t * 0.35) * 0.03;
    }
    if (waterMat.bumpMap) {
      waterMat.bumpMap.offset.x = t * 0.04;
      waterMat.bumpMap.offset.y = Math.sin(t * 0.6) * 0.02;
    }
    if (waterRef.current) {
      waterRef.current.position.y = HEX_BASE_Y - 0.014 + Math.sin(t * 1.8) * 0.0018;
    }
  });

  const [ox, oz] = DESERT_OASIS_POS;
  const palms: Array<{ x: number; z: number; rotY: number; scale: number }> = [
    { x: ox - 0.16, z: oz - 0.08, rotY: 0.4, scale: 1.05 },
    { x: ox + 0.14, z: oz - 0.12, rotY: -0.9, scale: 0.92 },
    { x: ox + 0.15, z: oz + 0.11, rotY: 2.2, scale: 0.85 },
  ];

  const reeds: Array<[number, number]> = [
    [ox - 0.15, oz + 0.08],
    [ox - 0.11, oz + 0.14],
    [ox + 0.06, oz + 0.16],
    [ox + 0.17, oz - 0.02],
  ];

  const duneSpots: Array<[number, number, number]> = [
    [-0.42, -0.25, 0.3],
    [-0.14, -0.52, -0.5],
    [0.05, 0.42, 0.8],
  ];

  const c1Y = getHexReliefY('desert', seedPhase, -0.42, 0.18);
  const c2Y = getHexReliefY('desert', seedPhase, -0.05, -0.48);

  return (
    <group>
      {/* Wind-sculpted sand dunes */}
      {duneSpots.map(([dx, dz, rot], idx) => (
        <mesh
          key={`dune_${idx}`}
          geometry={assets.duneGeo}
          material={assets.duneMat}
          position={[dx, getHexReliefY('desert', seedPhase, dx, dz) - 0.01, dz]}
          scale={[1.45, 0.24, 0.85]}
          rotation={[0, rot, 0]}
          receiveShadow
        />
      ))}

      {/* Shimmering blue desert oasis pool */}
      <mesh
        ref={waterRef}
        geometry={assets.oasisWaterGeo}
        material={waterMat}
        position={[ox, HEX_BASE_Y - 0.014, oz]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      />

      {/* Miniature curved palm trees ringing the oasis */}
      {palms.map((p, idx) => {
        const py = getHexReliefY('desert', seedPhase, p.x, p.z);
        return (
          <group
            key={`palm_${idx}`}
            position={[p.x, py, p.z]}
            rotation={[0, p.rotY, 0]}
            scale={p.scale}
          >
            <mesh
              geometry={assets.palmTrunkSegGeo}
              material={assets.trunkMat}
              position={[0.004, 0.032, 0]}
              rotation={[0, 0, -0.14]}
              castShadow
            />
            <mesh
              geometry={assets.palmTrunkSegGeo}
              material={assets.trunkMat}
              position={[0.015, 0.095, 0]}
              rotation={[0, 0, -0.26]}
              castShadow
            />
            <group position={[0.025, 0.132, 0]}>
              {[0, 1, 2, 3, 4].map((fIdx) => (
                <group key={fIdx} rotation={[0, (fIdx * Math.PI * 2) / 5, 0]}>
                  <mesh
                    geometry={assets.palmFrondGeo}
                    material={assets.palmMat}
                    position={[0.044, -0.008, 0]}
                    rotation={[0, 0, -1.25]}
                    scale={[1.0, 1.0, 0.36]}
                    castShadow
                  />
                </group>
              ))}
            </group>
          </group>
        );
      })}

      {/* Oasis reeds */}
      {reeds.map(([rx, rz], idx) => (
        <mesh
          key={`reed_${idx}`}
          geometry={assets.reedGeo}
          material={assets.tuftMat}
          position={[rx, getHexReliefY('desert', seedPhase, rx, rz) + 0.025, rz]}
          rotation={[0.12 * (idx % 2 === 0 ? 1 : -1), idx, 0.08]}
        />
      ))}

      {/* Saguaro cactus #1 */}
      <group position={[-0.42, c1Y, 0.18]} rotation={[0, 0.4, 0]}>
        <mesh
          geometry={assets.cactusBodyGeo}
          material={assets.cactusMat}
          position={[0, 0.09, 0]}
          castShadow
        />
        <mesh
          geometry={assets.cactusTipGeo}
          material={assets.cactusMat}
          position={[0, 0.18, 0]}
        />
        <mesh
          geometry={assets.cactusArmGeo}
          material={assets.cactusMat}
          position={[0.038, 0.105, 0]}
          rotation={[0, 0, -0.55]}
          castShadow
        />
        <mesh
          geometry={assets.cactusArmGeo}
          material={assets.cactusMat}
          position={[-0.036, 0.08, 0]}
          rotation={[0, 0, 0.6]}
          castShadow
        />
      </group>

      {/* Saguaro cactus #2 */}
      <group position={[-0.05, c2Y, -0.48]} scale={0.82} rotation={[0, -0.7, 0]}>
        <mesh
          geometry={assets.cactusBodyGeo}
          material={assets.cactusMat}
          position={[0, 0.09, 0]}
          castShadow
        />
        <mesh
          geometry={assets.cactusTipGeo}
          material={assets.cactusMat}
          position={[0, 0.18, 0]}
        />
        <mesh
          geometry={assets.cactusArmGeo}
          material={assets.cactusMat}
          position={[0.036, 0.1, 0]}
          rotation={[0, 0, -0.5]}
          castShadow
        />
      </group>

      {/* Weathered sandstone rocks */}
      {[
        [0.44, 0.25, 0.95],
        [-0.48, -0.26, 0.85],
        [-0.24, 0.34, 0.72],
      ].map(([sx, sz, sc], idx) => (
        <mesh
          key={`stone_${idx}`}
          geometry={assets.desertStoneGeo}
          material={assets.stoneMat}
          position={[sx, getHexReliefY('desert', seedPhase, sx, sz) + 0.015, sz]}
          scale={[sc, sc * 0.68, sc]}
          rotation={[0.3 * idx, 0.7 * idx, 0]}
          castShadow
        />
      ))}
    </group>
  );
});
DesertBiomeProps.displayName = 'DesertBiomeProps';

// ---------- Biome Prop Dispatcher ----------

interface HexBiomePropsInput {
  hex: Hex;
  seedPhase: number;
  assets: SharedHexAssets;
}

const HexBiomeProps: React.FC<HexBiomePropsInput> = React.memo(
  ({ hex, seedPhase, assets }) => {
    if (hex.terrain === 'wood') {
      return <ForestBiomeProps hex={hex} seedPhase={seedPhase} assets={assets} />;
    }
    if (hex.terrain === 'wheat') {
      return <WheatBiomeProps hex={hex} seedPhase={seedPhase} assets={assets} />;
    }
    if (hex.terrain === 'sheep') {
      return <SheepBiomeProps hex={hex} seedPhase={seedPhase} assets={assets} />;
    }
    if (hex.terrain === 'desert') {
      return <DesertBiomeProps hex={hex} seedPhase={seedPhase} assets={assets} />;
    }

    if (hex.terrain === 'brick') {
      const canyonMounds = [
        { x: -0.42, z: -0.22, rot: 0.4, scale: 1.02 },
        { x: 0.43, z: -0.2, rot: -0.6, scale: 0.96 },
        { x: 0.02, z: -0.48, rot: 1.1, scale: 1.08 },
        { x: -0.45, z: 0.22, rot: 0.2, scale: 0.84 },
      ];
      const brickStacks: Array<[number, number, number]> = [
        [0.44, 0.2, -0.45],
        [-0.26, 0.42, 0.32],
      ];
      const kilnPos: [number, number] = [0.24, 0.34];
      const kilnY = getHexReliefY('brick', seedPhase, kilnPos[0], kilnPos[1]);

      return (
        <group>
          {canyonMounds.map((m, idx) => {
            const my = getHexReliefY('brick', seedPhase, m.x, m.z);
            return (
              <group
                key={idx}
                position={[m.x, my - 0.015, m.z]}
                rotation={[0, m.rot, 0]}
                scale={m.scale}
              >
                <mesh
                  geometry={assets.terraceLowGeo}
                  material={idx % 2 === 0 ? assets.clayMat : assets.clayDarkMat}
                  scale={[1.15, 1, 0.88]}
                  position={[0, 0.036, 0]}
                  castShadow
                  receiveShadow
                />
                <mesh
                  geometry={assets.terraceMidGeo}
                  material={idx % 2 === 0 ? assets.clayHighlightMat : assets.clayMat}
                  scale={[1.08, 1, 0.86]}
                  position={[0.02, 0.085, -0.01]}
                  castShadow
                  receiveShadow
                />
                <mesh
                  geometry={assets.terraceTopGeo}
                  material={assets.clayDarkMat}
                  scale={[1.0, 1, 0.85]}
                  position={[0.03, 0.128, -0.015]}
                  castShadow
                />
              </group>
            );
          })}

          {/* Dusty red boulders */}
          {[
            [-0.22, -0.34, 1.0],
            [0.24, -0.36, 0.82],
            [-0.52, -0.02, 0.9],
          ].map(([bx, bz, sc], idx) => (
            <mesh
              key={`cb_${idx}`}
              geometry={assets.clayBoulderGeo}
              material={assets.clayDarkMat}
              position={[bx, getHexReliefY('brick', seedPhase, bx, bz) + 0.015, bz]}
              scale={[sc, sc * 0.72, sc]}
              rotation={[0.4 * idx, 0.9 * idx, 0]}
              castShadow
            />
          ))}

          {/* Kiln-fired red brick piles */}
          {brickStacks.map(([bx, bz, rot], sIdx) => {
            const by = getHexReliefY('brick', seedPhase, bx, bz);
            return (
              <group
                key={`stack_${sIdx}`}
                position={[bx, by, bz]}
                rotation={[0, rot, 0]}
              >
                <mesh
                  geometry={assets.brickBlockGeo}
                  material={assets.clayRedMat}
                  position={[-0.036, 0.015, 0]}
                  castShadow
                />
                <mesh
                  geometry={assets.brickBlockGeo}
                  material={assets.clayRedMat}
                  position={[0.036, 0.015, 0]}
                  castShadow
                />
                <mesh
                  geometry={assets.brickBlockGeo}
                  material={assets.clayDarkMat}
                  position={[0, 0.045, 0]}
                  castShadow
                />
              </group>
            );
          })}

          {/* Clay firing kiln dome */}
          <group position={[kilnPos[0], kilnY, kilnPos[1]]} rotation={[0, -0.4, 0]}>
            <mesh
              geometry={assets.kilnDomeGeo}
              material={assets.clayDarkMat}
              castShadow
            />
            <mesh
              geometry={assets.brickBlockGeo}
              material={assets.kilnGlowMat}
              scale={[0.4, 0.7, 0.25]}
              position={[0, 0.012, 0.062]}
            />
          </group>
        </group>
      );
    }

    // Ore: Towering multi-crag jagged alpine massif + snow ridges + ore crystal veins + foothills pines
    const mainCrags = [
      { x: -0.34, z: -0.36, rot: 0.3, scale: 1.12 },
      { x: 0.32, z: -0.34, rot: 1.4, scale: 1.04 },
      { x: -0.44, z: 0.08, rot: 2.3, scale: 0.92 },
    ];
    const sideCrags = [
      { x: 0.02, z: -0.52, rot: 0.8, scale: 1.15 },
      { x: 0.44, z: 0.06, rot: 1.9, scale: 0.95 },
      { x: -0.18, z: -0.46, rot: 2.7, scale: 0.86 },
      { x: 0.22, z: -0.46, rot: 0.2, scale: 0.88 },
    ];
    const foothillPines: Array<[number, number, number]> = [
      [-0.48, 0.26, 0.56],
      [-0.32, 0.38, 0.5],
      [0.44, 0.26, 0.54],
      [0.3, 0.38, 0.48],
      [0.54, -0.12, 0.46],
    ];

    return (
      <group>
        {mainCrags.map((m, idx) => {
          const my = getHexReliefY('ore', seedPhase, m.x, m.z) - 0.025;
          return (
            <group
              key={`mcrag_${idx}`}
              position={[m.x, my, m.z]}
              rotation={[0, m.rot, 0]}
              scale={m.scale}
            >
              <mesh
                geometry={assets.cragMainGeo}
                material={idx % 2 === 0 ? assets.rockMat : assets.rockDarkMat}
                position={[0, 0.23, 0]}
                castShadow
                receiveShadow
              />
              <mesh
                geometry={assets.snowCapMainGeo}
                material={assets.snowMat}
                position={[0, 0.372, 0]}
                castShadow
              />
              <mesh
                geometry={assets.oreVeinGeo}
                material={assets.oreGlintMat}
                position={[0.11, 0.11, 0.07]}
                rotation={[0.4, 0.5, 0.2]}
                castShadow
              />
              <mesh
                geometry={assets.oreVeinGeo}
                material={assets.oreGlintMat}
                position={[-0.09, 0.08, 0.1]}
                scale={0.78}
                rotation={[0.2, 0.9, 0.4]}
                castShadow
              />
            </group>
          );
        })}

        {sideCrags.map((m, idx) => {
          const my = getHexReliefY('ore', seedPhase, m.x, m.z) - 0.02;
          return (
            <group
              key={`scrag_${idx}`}
              position={[m.x, my, m.z]}
              rotation={[0, m.rot, 0]}
              scale={m.scale}
            >
              <mesh
                geometry={assets.cragSideGeo}
                material={idx % 2 === 0 ? assets.rockDarkMat : assets.rockMat}
                position={[0, 0.16, 0]}
                castShadow
                receiveShadow
              />
              <mesh
                geometry={assets.snowCapSideGeo}
                material={assets.snowMat}
                position={[0, 0.262, 0]}
                castShadow
              />
            </group>
          );
        })}

        {/* Miniature foothills evergreen pines */}
        {foothillPines.map(([px, pz, sc], idx) => {
          const py = getHexReliefY('ore', seedPhase, px, pz) - 0.005;
          return (
            <group key={`fp_${idx}`} position={[px, py, pz]} scale={sc}>
              <mesh
                geometry={assets.trunkGeo}
                material={assets.trunkMat}
                position={[0, 0.045, 0]}
              />
              <mesh
                geometry={assets.pineLowGeo}
                material={assets.foothillPineMat}
                position={[0, 0.12, 0]}
                castShadow
              />
              <mesh
                geometry={assets.pineMidGeo}
                material={assets.foothillPineMat}
                position={[0, 0.19, 0]}
                castShadow
              />
              <mesh
                geometry={assets.pineTopGeo}
                material={assets.foothillPineMat}
                position={[0, 0.25, 0]}
                castShadow
              />
            </group>
          );
        })}
      </group>
    );
  }
);

HexBiomeProps.displayName = 'HexBiomeProps';

export interface HexGridProps {
  hexes: Hex[];
  robberHexId: string;
  rolledNumber: number | null;
  legalRobberHexIds: Set<string>;
  onSelectRobberHex: (hexId: string) => void;
  onHoverHex?: (hexId: string | null, leavingHexId?: string) => void;
}

export const HexGrid: React.FC<HexGridProps> = React.memo(
  ({
    hexes,
    robberHexId,
    rolledNumber,
    legalRobberHexIds,
    onSelectRobberHex,
    onHoverHex,
  }) => {
    const assets = useMemo(() => createSharedHexAssets(), []);

    // Cache number token textures for 2..12 (excluding 7)
    const tokenMaterials = useMemo(() => {
      const map = new Map<number, THREE.MeshStandardMaterial>();
      [2, 3, 4, 5, 6, 8, 9, 10, 11, 12].forEach((n) => {
        map.set(
          n,
          new THREE.MeshStandardMaterial({
            map: createNumberTokenTexture(n),
            roughness: 0.72,
          })
        );
      });
      return map;
    }, []);

    useEffect(() => {
      return () => {
        assets.borderGeo.dispose();
        assets.borderMat.map?.dispose();
        assets.borderMat.bumpMap?.dispose();
        assets.borderMat.dispose();
        Object.values(assets.terrainMats).forEach((m) => {
          m.map?.dispose();
          m.bumpMap?.dispose();
          m.dispose();
        });
        assets.plaqueGeo.dispose();
        assets.plaqueBackGeo.dispose();
        assets.plaqueBackMat.dispose();
        Object.values(assets.plaqueMats).forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
        assets.tokenBodyGeo.dispose();
        assets.tokenFaceGeo.dispose();
        assets.tokenBodyMat.dispose();
        assets.highlightRingGeo.dispose();
        assets.trunkGeo.dispose();
        assets.pineLowGeo.dispose();
        assets.pineMidGeo.dispose();
        assets.pineTopGeo.dispose();
        assets.stumpGeo.dispose();
        assets.stumpTopGeo.dispose();
        assets.logGeo.dispose();
        assets.trunkMat.dispose();
        assets.cutWoodMat.dispose();
        assets.pineCanopyMat.dispose();
        assets.terraceLowGeo.dispose();
        assets.terraceMidGeo.dispose();
        assets.terraceTopGeo.dispose();
        assets.clayBoulderGeo.dispose();
        assets.brickBlockGeo.dispose();
        assets.kilnDomeGeo.dispose();
        assets.clayMat.dispose();
        assets.clayDarkMat.dispose();
        assets.clayHighlightMat.dispose();
        assets.clayRedMat.dispose();
        assets.kilnGlowMat.dispose();
        assets.sheepBodyGeo.dispose();
        assets.sheepPuffGeo.dispose();
        assets.sheepHeadGeo.dispose();
        assets.sheepEarGeo.dispose();
        assets.sheepLegGeo.dispose();
        assets.fencePostGeo.dispose();
        assets.fenceRailGeo.dispose();
        assets.wallStoneGeo.dispose();
        assets.tuftGeo.dispose();
        assets.flowerGeo.dispose();
        assets.sheepWoolMat.dispose();
        assets.sheepFaceMat.dispose();
        assets.fenceMat.dispose();
        assets.stoneWallMat.dispose();
        assets.tuftMat.dispose();
        assets.flowerMats.forEach((m) => m.dispose());
        assets.wheatStemGeo.dispose();
        assets.wheatHeadGeo.dispose();
        assets.hayBaleGeo.dispose();
        assets.windmillPlinthGeo.dispose();
        assets.windmillBaseGeo.dispose();
        assets.windmillRoofGeo.dispose();
        assets.windmillBladeGeo.dispose();
        assets.windmillHubGeo.dispose();
        assets.wheatStemMat.dispose();
        assets.wheatHeadMat.dispose();
        assets.hayBaleMat.dispose();
        assets.windmillStoneMat.dispose();
        assets.windmillWoodMat.dispose();
        assets.windmillRoofMat.dispose();
        assets.windmillSailMat.dispose();
        assets.cragMainGeo.dispose();
        assets.cragSideGeo.dispose();
        assets.snowCapMainGeo.dispose();
        assets.snowCapSideGeo.dispose();
        assets.oreVeinGeo.dispose();
        assets.rockMat.dispose();
        assets.rockDarkMat.dispose();
        assets.snowMat.dispose();
        assets.oreGlintMat.dispose();
        assets.foothillPineMat.dispose();
        assets.duneGeo.dispose();
        assets.oasisWaterGeo.dispose();
        assets.oasisWaterMat.map?.dispose();
        assets.oasisWaterMat.bumpMap?.dispose();
        assets.oasisWaterMat.dispose();
        assets.palmTrunkSegGeo.dispose();
        assets.palmFrondGeo.dispose();
        assets.palmMat.dispose();
        assets.reedGeo.dispose();
        assets.cactusBodyGeo.dispose();
        assets.cactusTipGeo.dispose();
        assets.cactusArmGeo.dispose();
        assets.desertStoneGeo.dispose();
        assets.cactusMat.dispose();
        assets.duneMat.dispose();
        assets.stoneMat.dispose();
        tokenMaterials.forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
      };
    }, [assets, tokenMaterials]);

    return (
      <group>
        {hexes.map((hex) => (
          <SingleHexTile
            key={hex.id}
            hex={hex}
            assets={assets}
            tokenMat={
              hex.numberToken !== null
                ? tokenMaterials.get(hex.numberToken) ?? null
                : null
            }
            isRolled={
              rolledNumber !== null &&
              hex.numberToken === rolledNumber &&
              hex.id !== robberHexId
            }
            canPlaceRobber={legalRobberHexIds.has(hex.id)}
            onSelectRobberHex={onSelectRobberHex}
            onHoverHex={onHoverHex}
          />
        ))}
      </group>
    );
  }
);

HexGrid.displayName = 'HexGrid';

interface SingleHexTileProps {
  hex: Hex;
  assets: SharedHexAssets;
  tokenMat: THREE.MeshStandardMaterial | null;
  isRolled: boolean;
  canPlaceRobber: boolean;
  onSelectRobberHex: (hexId: string) => void;
  onHoverHex?: (hexId: string | null, leavingHexId?: string) => void;
}

const SingleHexTile: React.FC<SingleHexTileProps> = React.memo(
  ({
    hex,
    assets,
    tokenMat,
    isRolled,
    canPlaceRobber,
    onSelectRobberHex,
    onHoverHex,
  }) => {
    const [hovered, setHovered] = useState(false);
    const pulseRef = useRef<THREE.Mesh>(null);
    const robberRingRef = useRef<THREE.Mesh>(null);

    const seedPhase = useMemo(() => hashIdToFloat(hex.id), [hex.id]);
    const reliefGeo = useMemo(
      () => createHexReliefGeometry(hex.terrain, seedPhase),
      [hex.terrain, seedPhase]
    );

    useEffect(() => {
      return () => {
        reliefGeo.dispose();
      };
    }, [reliefGeo]);

    useEffect(() => {
      if (!canPlaceRobber && hovered) {
        setHovered(false);
      }
      return () => {
        if (hovered) document.body.style.cursor = 'auto';
      };
    }, [canPlaceRobber, hovered]);

    useFrame(({ clock }) => {
      const t = clock.getElapsedTime();
      if (pulseRef.current) {
        const s = 1 + Math.sin(t * 5) * 0.08;
        pulseRef.current.scale.set(s, s, 1);
      }
      if (robberRingRef.current) {
        const s = 1 + Math.sin(t * 4.5) * 0.05;
        robberRingRef.current.scale.set(s, s, 1);
      }
    });

    const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      onHoverHex?.(hex.id);
      if (canPlaceRobber) {
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }
    };

    const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      onHoverHex?.(null, hex.id);
      if (hovered) {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }
    };

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      if (!canPlaceRobber) return;
      e.stopPropagation();
      setHovered(false);
      document.body.style.cursor = 'auto';
      onSelectRobberHex(hex.id);
    };

    return (
      <group
        position={[hex.x, 0, hex.z]}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        {/* Weathered stone-trimmed outer hex rim & island skirt (top edge strictly at y = 0.200) */}
        <mesh
          geometry={assets.borderGeo}
          material={assets.borderMat}
          castShadow
          receiveShadow
        />

        {/* Subdivided 3D terrain relief cap with PBR map + bumpMap */}
        <mesh
          geometry={reliefGeo}
          material={assets.terrainMats[hex.terrain]}
          castShadow
          receiveShadow
        />

        {/* Procedural & animated 3D biome details */}
        <HexBiomeProps hex={hex} seedPhase={seedPhase} assets={assets} />

        {/* Sleek compact Hebrew terrain nameplate plaque near front edge */}
        <group position={[0, 0.224, 0.675]} rotation={[-Math.PI / 2.5, 0, 0]}>
          <mesh
            geometry={assets.plaqueBackGeo}
            material={assets.plaqueBackMat}
            castShadow
          />
          <mesh
            geometry={assets.plaqueGeo}
            material={assets.plaqueMats[hex.terrain]}
            position={[0, 0, 0.009]}
          />
        </group>

        {/* Circular natural parchment/wood number token */}
        {hex.numberToken !== null && tokenMat && (
          <group position={[0, 0.203, 0]}>
            <mesh
              geometry={assets.tokenBodyGeo}
              material={assets.tokenBodyMat}
              position={[0, 0.017, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={assets.tokenFaceGeo}
              material={tokenMat}
              position={[0, 0.035, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
            />
            {isRolled && (
              <mesh
                ref={pulseRef}
                geometry={assets.highlightRingGeo}
                position={[0, 0.02, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <meshBasicMaterial
                  color="#ffd43b"
                  transparent
                  opacity={0.88}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}
          </group>
        )}

        {/* Interactive Robber Placement Target */}
        {canPlaceRobber && (
          <mesh
            ref={robberRingRef}
            position={[0, 0.228, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.42, 0.68, 6]} />
            <meshBasicMaterial
              color={hovered ? '#ff6b6b' : '#ff922b'}
              transparent
              opacity={hovered ? 0.85 : 0.55}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
      </group>
    );
  }
);

SingleHexTile.displayName = 'SingleHexTile';
export default HexGrid;
