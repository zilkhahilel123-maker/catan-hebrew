import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { Hex, TerrainType } from '../engine/types';
import {
  createNumberTokenTexture,
  createPointyHexShape,
  createTerrainNameplateTexture,
  createTerrainTexture,
} from './textures';

/** Build an extruded pointy-top hex lying in XZ with normalized [0..1] top UVs. */
function createNormalizedHexGeo(
  radius: number,
  depth: number,
  bevelSize: number
): THREE.ExtrudeGeometry {
  const shape = createPointyHexShape(radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = (radius + bevelSize) * 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, x / span + 0.5, z / span + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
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

/** Keep procedural props clear of the center number token and the front Hebrew nameplate. */
function isClearOfPlaqueAndToken(x: number, z: number): boolean {
  if (Math.hypot(x, z) < 0.35) return false;
  if (z > 0.38 && Math.abs(x) < 0.44) return false;
  return true;
}

interface SharedHexAssets {
  baseSandGeo: THREE.ExtrudeGeometry;
  capGeo: THREE.ExtrudeGeometry;
  sandMat: THREE.MeshStandardMaterial;
  terrainMats: Record<TerrainType, THREE.MeshStandardMaterial>;
  plaqueGeo: THREE.PlaneGeometry;
  plaqueBackGeo: THREE.BoxGeometry;
  plaqueBackMat: THREE.MeshStandardMaterial;
  plaqueMats: Record<TerrainType, THREE.MeshBasicMaterial>;
  tokenBodyGeo: THREE.CylinderGeometry;
  tokenFaceGeo: THREE.CircleGeometry;
  tokenBodyMat: THREE.MeshStandardMaterial;
  highlightRingGeo: THREE.RingGeometry;
  // Wood biome
  trunkGeo: THREE.CylinderGeometry;
  pineLowGeo: THREE.ConeGeometry;
  pineMidGeo: THREE.ConeGeometry;
  pineTopGeo: THREE.ConeGeometry;
  stumpGeo: THREE.CylinderGeometry;
  stumpTopGeo: THREE.CylinderGeometry;
  logGeo: THREE.CylinderGeometry;
  trunkMat: THREE.MeshStandardMaterial;
  cutWoodMat: THREE.MeshStandardMaterial;
  pineMats: THREE.MeshStandardMaterial[];
  // Brick biome
  terraceLowGeo: THREE.CylinderGeometry;
  terraceTopGeo: THREE.CylinderGeometry;
  brickBlockGeo: THREE.BoxGeometry;
  clayMat: THREE.MeshStandardMaterial;
  clayDarkMat: THREE.MeshStandardMaterial;
  clayRedMat: THREE.MeshStandardMaterial;
  // Sheep biome
  sheepBodyGeo: THREE.SphereGeometry;
  sheepPuffGeo: THREE.SphereGeometry;
  sheepHeadGeo: THREE.SphereGeometry;
  sheepLegGeo: THREE.CylinderGeometry;
  fencePostGeo: THREE.CylinderGeometry;
  fenceRailGeo: THREE.BoxGeometry;
  tuftGeo: THREE.ConeGeometry;
  sheepWoolMat: THREE.MeshStandardMaterial;
  sheepFaceMat: THREE.MeshStandardMaterial;
  fenceMat: THREE.MeshStandardMaterial;
  tuftMat: THREE.MeshStandardMaterial;
  // Wheat biome
  wheatPatchGeo: THREE.CylinderGeometry;
  wheatStalkGeo: THREE.ConeGeometry;
  windmillBaseGeo: THREE.CylinderGeometry;
  windmillRoofGeo: THREE.ConeGeometry;
  windmillBladeGeo: THREE.BoxGeometry;
  wheatMat: THREE.MeshStandardMaterial;
  wheatDeepMat: THREE.MeshStandardMaterial;
  windmillWoodMat: THREE.MeshStandardMaterial;
  windmillRoofMat: THREE.MeshStandardMaterial;
  windmillSailMat: THREE.MeshStandardMaterial;
  // Ore biome
  mountainGeo: THREE.ConeGeometry;
  snowCapGeo: THREE.ConeGeometry;
  oreVeinGeo: THREE.OctahedronGeometry;
  rockMat: THREE.MeshStandardMaterial;
  rockDarkMat: THREE.MeshStandardMaterial;
  snowMat: THREE.MeshStandardMaterial;
  oreGlintMat: THREE.MeshStandardMaterial;
  // Desert biome
  duneGeo: THREE.SphereGeometry;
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
  for (const t of terrains) {
    terrainMats[t] = new THREE.MeshStandardMaterial({
      map: createTerrainTexture(t),
      roughness: 0.88,
      metalness: 0.04,
    });
    plaqueMats[t] = new THREE.MeshBasicMaterial({
      map: createTerrainNameplateTexture(t),
      transparent: true,
      alphaTest: 0.08,
    });
  }

  return {
    baseSandGeo: createNormalizedHexGeo(0.955, 0.14, 0.028),
    capGeo: createNormalizedHexGeo(0.865, 0.045, 0.015),
    sandMat: new THREE.MeshStandardMaterial({
      color: '#e6ca8d',
      roughness: 0.9,
      metalness: 0.02,
    }),
    terrainMats,
    plaqueGeo: new THREE.PlaneGeometry(0.76, 0.19),
    plaqueBackGeo: new THREE.BoxGeometry(0.77, 0.195, 0.02),
    plaqueBackMat: new THREE.MeshStandardMaterial({
      color: '#342010',
      roughness: 0.85,
    }),
    plaqueMats,
    tokenBodyGeo: new THREE.CylinderGeometry(0.235, 0.245, 0.04, 28),
    tokenFaceGeo: new THREE.CircleGeometry(0.232, 28),
    tokenBodyMat: new THREE.MeshStandardMaterial({
      color: '#cfa96e',
      roughness: 0.75,
    }),
    highlightRingGeo: new THREE.RingGeometry(0.255, 0.33, 32),

    // Wood
    trunkGeo: new THREE.CylinderGeometry(0.02, 0.03, 0.14, 6),
    pineLowGeo: new THREE.ConeGeometry(0.11, 0.17, 7),
    pineMidGeo: new THREE.ConeGeometry(0.086, 0.15, 7),
    pineTopGeo: new THREE.ConeGeometry(0.058, 0.12, 7),
    stumpGeo: new THREE.CylinderGeometry(0.036, 0.044, 0.055, 8),
    stumpTopGeo: new THREE.CylinderGeometry(0.033, 0.033, 0.008, 8),
    logGeo: new THREE.CylinderGeometry(0.02, 0.02, 0.15, 7),
    trunkMat: new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 }),
    cutWoodMat: new THREE.MeshStandardMaterial({ color: '#dfb882', roughness: 0.85 }),
    pineMats: [
      new THREE.MeshStandardMaterial({ color: '#215826', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: '#2e7030', roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: '#1a471f', roughness: 0.85 }),
    ],

    // Brick
    terraceLowGeo: new THREE.CylinderGeometry(0.17, 0.22, 0.075, 7),
    terraceTopGeo: new THREE.CylinderGeometry(0.11, 0.155, 0.065, 7),
    brickBlockGeo: new THREE.BoxGeometry(0.075, 0.036, 0.044),
    clayMat: new THREE.MeshStandardMaterial({
      color: '#c75a2e',
      roughness: 0.88,
      flatShading: true,
    }),
    clayDarkMat: new THREE.MeshStandardMaterial({
      color: '#9e3e1b',
      roughness: 0.9,
      flatShading: true,
    }),
    clayRedMat: new THREE.MeshStandardMaterial({
      color: '#d44924',
      roughness: 0.82,
    }),

    // Sheep
    sheepBodyGeo: new THREE.SphereGeometry(0.058, 8, 6),
    sheepPuffGeo: new THREE.SphereGeometry(0.04, 7, 5),
    sheepHeadGeo: new THREE.SphereGeometry(0.028, 7, 5),
    sheepLegGeo: new THREE.CylinderGeometry(0.008, 0.008, 0.038, 5),
    fencePostGeo: new THREE.CylinderGeometry(0.012, 0.014, 0.09, 6),
    fenceRailGeo: new THREE.BoxGeometry(0.24, 0.014, 0.014),
    tuftGeo: new THREE.ConeGeometry(0.022, 0.065, 5),
    sheepWoolMat: new THREE.MeshStandardMaterial({ color: '#f8f9fa', roughness: 0.92 }),
    sheepFaceMat: new THREE.MeshStandardMaterial({ color: '#3b332d', roughness: 0.85 }),
    fenceMat: new THREE.MeshStandardMaterial({ color: '#7a4d28', roughness: 0.9 }),
    tuftMat: new THREE.MeshStandardMaterial({ color: '#4d9226', roughness: 0.88 }),

    // Wheat
    wheatPatchGeo: new THREE.CylinderGeometry(0.105, 0.125, 0.035, 7),
    wheatStalkGeo: new THREE.ConeGeometry(0.038, 0.135, 6),
    windmillBaseGeo: new THREE.CylinderGeometry(0.055, 0.078, 0.19, 8),
    windmillRoofGeo: new THREE.ConeGeometry(0.068, 0.075, 8),
    windmillBladeGeo: new THREE.BoxGeometry(0.028, 0.19, 0.008),
    wheatMat: new THREE.MeshStandardMaterial({ color: '#f2c632', roughness: 0.84 }),
    wheatDeepMat: new THREE.MeshStandardMaterial({ color: '#d49a16', roughness: 0.88 }),
    windmillWoodMat: new THREE.MeshStandardMaterial({ color: '#9c6635', roughness: 0.85 }),
    windmillRoofMat: new THREE.MeshStandardMaterial({ color: '#a83c24', roughness: 0.8 }),
    windmillSailMat: new THREE.MeshStandardMaterial({ color: '#fcf4df', roughness: 0.72 }),

    // Ore
    mountainGeo: new THREE.ConeGeometry(0.22, 0.43, 6),
    snowCapGeo: new THREE.ConeGeometry(0.095, 0.175, 6),
    oreVeinGeo: new THREE.OctahedronGeometry(0.038, 0),
    rockMat: new THREE.MeshStandardMaterial({
      color: '#737984',
      roughness: 0.86,
      flatShading: true,
    }),
    rockDarkMat: new THREE.MeshStandardMaterial({
      color: '#585d66',
      roughness: 0.9,
      flatShading: true,
    }),
    snowMat: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.7,
      flatShading: true,
    }),
    oreGlintMat: new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#1e40af',
      emissiveIntensity: 0.25,
      metalness: 0.82,
      roughness: 0.2,
      flatShading: true,
    }),

    // Desert
    duneGeo: new THREE.SphereGeometry(0.18, 10, 8),
    cactusBodyGeo: new THREE.CylinderGeometry(0.03, 0.034, 0.21, 7),
    cactusTipGeo: new THREE.SphereGeometry(0.03, 7, 6),
    cactusArmGeo: new THREE.CylinderGeometry(0.018, 0.02, 0.085, 6),
    desertStoneGeo: new THREE.DodecahedronGeometry(0.045, 0),
    cactusMat: new THREE.MeshStandardMaterial({ color: '#398640', roughness: 0.84 }),
    duneMat: new THREE.MeshStandardMaterial({
      color: '#dbb66c',
      roughness: 0.95,
      flatShading: true,
    }),
    stoneMat: new THREE.MeshStandardMaterial({
      color: '#9e8b70',
      roughness: 0.92,
      flatShading: true,
    }),
  };
}

interface HexBiomeProps {
  hex: Hex;
  assets: SharedHexAssets;
}

const HexBiomeProps: React.FC<HexBiomeProps> = React.memo(({ hex, assets }) => {
  const placements = useMemo(() => {
    const rng = hexSeedRng(hex.id + hex.terrain);
    const desiredCount =
      hex.terrain === 'wood'
        ? 11
        : hex.terrain === 'wheat'
          ? 7
          : hex.terrain === 'sheep'
            ? 5
            : hex.terrain === 'brick'
              ? 4
              : hex.terrain === 'ore'
                ? 4
                : 3;

    const items: Array<{
      x: number;
      z: number;
      rot: number;
      scale: number;
      variant: number;
    }> = [];

    let attempts = 0;
    while (items.length < desiredCount && attempts < 60) {
      attempts++;
      const i = items.length;
      const baseAng = (i / desiredCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
      const dist =
        hex.terrain === 'ore'
          ? 0.44 + rng() * 0.14
          : hex.terrain === 'desert'
            ? 0.36 + rng() * 0.22
            : 0.40 + rng() * 0.26;
      const x = Math.cos(baseAng) * dist;
      const z = Math.sin(baseAng) * dist;
      if (!isClearOfPlaqueAndToken(x, z)) continue;

      items.push({
        x,
        z,
        rot: rng() * Math.PI * 2,
        scale: 0.84 + rng() * 0.34,
        variant: Math.floor(rng() * 3),
      });
    }
    return items;
  }, [hex.id, hex.terrain]);

  const yBase = 0.2;

  if (hex.terrain === 'wood') {
    return (
      <group position={[0, yBase, 0]}>
        {placements.map((p, idx) => (
          <group
            key={idx}
            position={[p.x, 0, p.z]}
            rotation={[0, p.rot, 0]}
            scale={p.scale}
          >
            <mesh
              geometry={assets.trunkGeo}
              material={assets.trunkMat}
              position={[0, 0.06, 0]}
              castShadow
            />
            <mesh
              geometry={assets.pineLowGeo}
              material={assets.pineMats[p.variant]}
              position={[0, 0.165, 0]}
              castShadow
            />
            <mesh
              geometry={assets.pineMidGeo}
              material={assets.pineMats[(p.variant + 1) % 3]}
              position={[0, 0.26, 0]}
              castShadow
            />
            <mesh
              geometry={assets.pineTopGeo}
              material={assets.pineMats[p.variant]}
              position={[0, 0.345, 0]}
              castShadow
            />
          </group>
        ))}

        {/* Cut timber log stack + tree stumps */}
        <group position={[-0.45, 0, 0.24]} rotation={[0, 0.45, 0]}>
          <mesh
            geometry={assets.logGeo}
            material={assets.trunkMat}
            position={[0, 0.02, -0.022]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          />
          <mesh
            geometry={assets.logGeo}
            material={assets.trunkMat}
            position={[0, 0.02, 0.022]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          />
          <mesh
            geometry={assets.logGeo}
            material={assets.trunkMat}
            position={[0, 0.054, 0]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          />
        </group>

        <group position={[0.48, 0, 0.2]}>
          <mesh
            geometry={assets.stumpGeo}
            material={assets.trunkMat}
            position={[0, 0.027, 0]}
            castShadow
          />
          <mesh
            geometry={assets.stumpTopGeo}
            material={assets.cutWoodMat}
            position={[0, 0.056, 0]}
          />
        </group>
      </group>
    );
  }

  if (hex.terrain === 'brick') {
    const brickStacks: Array<[number, number, number]> = [
      [-0.45, 0.22, 0.35],
      [0.46, 0.18, -0.45],
      [0.05, -0.52, 0.15],
    ];
    return (
      <group position={[0, yBase, 0]}>
        {/* Sculpted terraced terracotta quarry ridges */}
        {placements.map((p, idx) => (
          <group
            key={idx}
            position={[p.x, 0, p.z]}
            rotation={[0, p.rot, 0]}
            scale={p.scale}
          >
            <mesh
              geometry={assets.terraceLowGeo}
              material={idx % 2 === 0 ? assets.clayMat : assets.clayDarkMat}
              scale={[1.15, 1, 0.92]}
              position={[0, 0.036, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={assets.terraceTopGeo}
              material={idx % 2 === 0 ? assets.clayDarkMat : assets.clayMat}
              scale={[1.1, 1, 0.9]}
              position={[0.02, 0.095, -0.01]}
              castShadow
              receiveShadow
            />
          </group>
        ))}

        {/* Neat stacked red brick piles */}
        {brickStacks.map(([bx, bz, rot], sIdx) => (
          <group key={`stack_${sIdx}`} position={[bx, 0, bz]} rotation={[0, rot, 0]}>
            <mesh
              geometry={assets.brickBlockGeo}
              material={assets.clayRedMat}
              position={[-0.042, 0.018, 0]}
              castShadow
            />
            <mesh
              geometry={assets.brickBlockGeo}
              material={assets.clayRedMat}
              position={[0.042, 0.018, 0]}
              castShadow
            />
            <mesh
              geometry={assets.brickBlockGeo}
              material={assets.clayDarkMat}
              position={[0, 0.054, 0]}
              castShadow
            />
          </group>
        ))}
      </group>
    );
  }

  if (hex.terrain === 'sheep') {
    const tufts: Array<[number, number]> = [
      [-0.5, -0.15],
      [0.48, -0.1],
      [-0.25, -0.52],
      [0.32, 0.25],
      [-0.48, 0.26],
    ];
    return (
      <group position={[0, yBase, 0]}>
        {/* Fluffy multi-puff white sheep with dark heads & legs */}
        {placements.map((p, idx) => (
          <group
            key={idx}
            position={[p.x, 0, p.z]}
            rotation={[0, p.rot, 0]}
            scale={p.scale}
          >
            <mesh
              geometry={assets.sheepBodyGeo}
              material={assets.sheepWoolMat}
              scale={[1.22, 0.95, 0.95]}
              position={[0, 0.068, 0]}
              castShadow
            />
            <mesh
              geometry={assets.sheepPuffGeo}
              material={assets.sheepWoolMat}
              position={[-0.036, 0.074, 0.016]}
              castShadow
            />
            <mesh
              geometry={assets.sheepPuffGeo}
              material={assets.sheepWoolMat}
              position={[0.02, 0.082, -0.018]}
              castShadow
            />
            <mesh
              geometry={assets.sheepHeadGeo}
              material={assets.sheepFaceMat}
              position={[0.068, 0.08, 0]}
              castShadow
            />
            {[
              [-0.03, -0.025],
              [0.03, -0.025],
              [-0.03, 0.025],
              [0.03, 0.025],
            ].map(([lx, lz], legIdx) => (
              <mesh
                key={legIdx}
                geometry={assets.sheepLegGeo}
                material={assets.sheepFaceMat}
                position={[lx, 0.019, lz]}
              />
            ))}
          </group>
        ))}

        {/* Rustic wooden pasture fences */}
        {[
          { pos: [-0.52, 0, -0.22] as [number, number, number], rotY: 1.05 },
          { pos: [0.52, 0, -0.22] as [number, number, number], rotY: -1.05 },
        ].map((f, fIdx) => (
          <group key={`fence_${fIdx}`} position={f.pos} rotation={[0, f.rotY, 0]}>
            <mesh
              geometry={assets.fencePostGeo}
              material={assets.fenceMat}
              position={[-0.1, 0.045, 0]}
              castShadow
            />
            <mesh
              geometry={assets.fencePostGeo}
              material={assets.fenceMat}
              position={[0.1, 0.045, 0]}
              castShadow
            />
            <mesh
              geometry={assets.fenceRailGeo}
              material={assets.fenceMat}
              position={[0, 0.036, 0]}
              castShadow
            />
            <mesh
              geometry={assets.fenceRailGeo}
              material={assets.fenceMat}
              position={[0, 0.068, 0]}
              castShadow
            />
          </group>
        ))}

        {/* Grass tufts */}
        {tufts.map(([tx, tz], tIdx) => (
          <mesh
            key={`tuft_${tIdx}`}
            geometry={assets.tuftGeo}
            material={assets.tuftMat}
            position={[tx, 0.03, tz]}
          />
        ))}
      </group>
    );
  }

  if (hex.terrain === 'wheat') {
    return (
      <group position={[0, yBase, 0]}>
        {placements.map((p, idx) => (
          <group
            key={idx}
            position={[p.x, 0, p.z]}
            rotation={[0, p.rot, 0]}
            scale={p.scale}
          >
            <mesh
              geometry={assets.wheatPatchGeo}
              material={assets.wheatDeepMat}
              position={[0, 0.015, 0]}
              receiveShadow
            />
            <mesh
              geometry={assets.wheatStalkGeo}
              material={assets.wheatMat}
              position={[-0.045, 0.08, -0.02]}
              rotation={[0.08, 0, 0.1]}
              castShadow
            />
            <mesh
              geometry={assets.wheatStalkGeo}
              material={assets.wheatMat}
              position={[0.045, 0.08, 0.02]}
              rotation={[-0.08, 0, -0.1]}
              castShadow
            />
            <mesh
              geometry={assets.wheatStalkGeo}
              material={assets.wheatDeepMat}
              position={[0, 0.088, 0.03]}
              castShadow
            />
          </group>
        ))}

        {/* Miniature wooden windmill accent */}
        <group position={[-0.44, 0, -0.3]} rotation={[0, 0.5, 0]}>
          <mesh
            geometry={assets.windmillBaseGeo}
            material={assets.windmillWoodMat}
            position={[0, 0.095, 0]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={assets.windmillRoofGeo}
            material={assets.windmillRoofMat}
            position={[0, 0.225, 0]}
            castShadow
          />
          <group position={[0, 0.15, 0.068]} rotation={[0, 0, Math.PI / 4]}>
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
  }

  if (hex.terrain === 'ore') {
    return (
      <group position={[0, yBase, 0]}>
        {placements.map((p, idx) => (
          <group
            key={idx}
            position={[p.x, 0, p.z]}
            rotation={[0, p.rot, 0]}
            scale={p.scale * (idx === 0 ? 1.18 : 0.88)}
          >
            <mesh
              geometry={assets.mountainGeo}
              material={idx % 2 === 0 ? assets.rockMat : assets.rockDarkMat}
              position={[0, 0.21, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={assets.snowCapGeo}
              material={assets.snowMat}
              position={[0, 0.345, 0]}
              castShadow
            />
            {/* Glinting metallic ore vein clusters */}
            <mesh
              geometry={assets.oreVeinGeo}
              material={assets.oreGlintMat}
              position={[0.11, 0.11, 0.06]}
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
        ))}
      </group>
    );
  }

  // Desert: sculpted sand dunes + detailed saguaro cacti + desert stones
  return (
    <group position={[0, yBase, 0]}>
      {placements.slice(0, 3).map((p, idx) => (
        <mesh
          key={`dune_${idx}`}
          geometry={assets.duneGeo}
          material={assets.duneMat}
          position={[p.x, 0.015, p.z]}
          scale={[1.45, 0.28, 0.85]}
          rotation={[0, p.rot, 0]}
          receiveShadow
        />
      ))}

      {/* Detailed saguaro cactus #1 */}
      <group position={[-0.4, 0, 0.15]} rotation={[0, 0.4, 0]}>
        <mesh
          geometry={assets.cactusBodyGeo}
          material={assets.cactusMat}
          position={[0, 0.105, 0]}
          castShadow
        />
        <mesh
          geometry={assets.cactusTipGeo}
          material={assets.cactusMat}
          position={[0, 0.21, 0]}
        />
        <mesh
          geometry={assets.cactusArmGeo}
          material={assets.cactusMat}
          position={[0.044, 0.125, 0]}
          rotation={[0, 0, -0.55]}
          castShadow
        />
        <mesh
          geometry={assets.cactusArmGeo}
          material={assets.cactusMat}
          position={[-0.042, 0.095, 0]}
          rotation={[0, 0, 0.6]}
          castShadow
        />
      </group>

      {/* Detailed saguaro cactus #2 */}
      <group position={[0.43, 0, -0.25]} scale={0.82} rotation={[0, -0.7, 0]}>
        <mesh
          geometry={assets.cactusBodyGeo}
          material={assets.cactusMat}
          position={[0, 0.105, 0]}
          castShadow
        />
        <mesh
          geometry={assets.cactusTipGeo}
          material={assets.cactusMat}
          position={[0, 0.21, 0]}
        />
        <mesh
          geometry={assets.cactusArmGeo}
          material={assets.cactusMat}
          position={[0.042, 0.115, 0]}
          rotation={[0, 0, -0.5]}
          castShadow
        />
      </group>

      {/* Weathered desert stones */}
      {[
        [0.44, 0.24, 1.0],
        [-0.48, -0.26, 0.8],
        [0.06, -0.54, 1.15],
        [-0.14, -0.44, 0.7],
      ].map(([sx, sz, sc], idx) => (
        <mesh
          key={`stone_${idx}`}
          geometry={assets.desertStoneGeo}
          material={assets.stoneMat}
          position={[sx, 0.02, sz]}
          scale={[sc, sc * 0.7, sc]}
          rotation={[0.3 * idx, 0.7 * idx, 0]}
          castShadow
        />
      ))}
    </group>
  );
});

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
        assets.baseSandGeo.dispose();
        assets.capGeo.dispose();
        assets.sandMat.dispose();
        Object.values(assets.terrainMats).forEach((m) => {
          m.map?.dispose();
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
        assets.pineMats.forEach((m) => m.dispose());
        assets.terraceLowGeo.dispose();
        assets.terraceTopGeo.dispose();
        assets.brickBlockGeo.dispose();
        assets.clayMat.dispose();
        assets.clayDarkMat.dispose();
        assets.clayRedMat.dispose();
        assets.sheepBodyGeo.dispose();
        assets.sheepPuffGeo.dispose();
        assets.sheepHeadGeo.dispose();
        assets.sheepLegGeo.dispose();
        assets.fencePostGeo.dispose();
        assets.fenceRailGeo.dispose();
        assets.tuftGeo.dispose();
        assets.sheepWoolMat.dispose();
        assets.sheepFaceMat.dispose();
        assets.fenceMat.dispose();
        assets.tuftMat.dispose();
        assets.wheatPatchGeo.dispose();
        assets.wheatStalkGeo.dispose();
        assets.windmillBaseGeo.dispose();
        assets.windmillRoofGeo.dispose();
        assets.windmillBladeGeo.dispose();
        assets.wheatMat.dispose();
        assets.wheatDeepMat.dispose();
        assets.windmillWoodMat.dispose();
        assets.windmillRoofMat.dispose();
        assets.windmillSailMat.dispose();
        assets.mountainGeo.dispose();
        assets.snowCapGeo.dispose();
        assets.oreVeinGeo.dispose();
        assets.rockMat.dispose();
        assets.rockDarkMat.dispose();
        assets.snowMat.dispose();
        assets.oreGlintMat.dispose();
        assets.duneGeo.dispose();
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
        {/* Sandy coastal rim base */}
        <mesh
          geometry={assets.baseSandGeo}
          material={assets.sandMat}
          position={[0, 0.0, 0]}
          castShadow
          receiveShadow
        />

        {/* Inner stylized terrain cap */}
        <mesh
          geometry={assets.capGeo}
          material={assets.terrainMats[hex.terrain]}
          position={[0, 0.145, 0]}
          receiveShadow
        />

        {/* Procedural 3D biome details */}
        <HexBiomeProps hex={hex} assets={assets} />

        {/* Crisp Hebrew terrain/resource nameplate plaque on the front edge */}
        <group position={[0, 0.255, 0.56]} rotation={[-Math.PI / 3.3, 0, 0]}>
          <mesh
            geometry={assets.plaqueBackGeo}
            material={assets.plaqueBackMat}
            castShadow
          />
          <mesh
            geometry={assets.plaqueGeo}
            material={assets.plaqueMats[hex.terrain]}
            position={[0, 0, 0.012]}
          />
        </group>

        {/* Circular parchment number token */}
        {hex.numberToken !== null && tokenMat && (
          <group position={[0, 0.215, 0]}>
            <mesh
              geometry={assets.tokenBodyGeo}
              material={assets.tokenBodyMat}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={assets.tokenFaceGeo}
              material={tokenMat}
              position={[0, 0.022, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
            />
            {isRolled && (
              <mesh
                ref={pulseRef}
                geometry={assets.highlightRingGeo}
                position={[0, 0.015, 0]}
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
            <ringGeometry args={[0.44, 0.72, 6]} />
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
