import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Harbor, HarborType, Hex, SeaHex, Vertex } from '../engine/types';
import { createHarborBadgeTexture } from './textures';

const OCEAN_LEVEL = 0.035;
const OCEAN_RADIUS = 48.0;
const LAND_HEX_COUNT = 19;
const ROCK_CLUSTER_COUNT = 24;

const SUN_DIRECTION = new THREE.Vector3(-0.65, 0.34, -0.68).normalize();

/**
 * Deterministic PRNG for coastal cliffs, sandy coves, and sea stacks.
 */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Analytical ocean wave height in world space — matches the GLSL vertex shader
 * so sailboats bob, roll, and pitch synchronously with the waves beneath them.
 */
export function sampleOceanHeight(x: number, z: number, time: number): number {
  const w1 = Math.sin(x * 0.49 + z * 0.30 - time * 1.15) * 0.030;
  const w2 = Math.sin(-x * 0.54 + z * 0.69 - time * 1.45) * 0.019;
  const w3 = Math.sin(x * 0.46 - z * 1.38 - time * 1.95) * 0.010;
  return OCEAN_LEVEL + w1 + w2 + w3;
}

/**
 * Analytical ocean surface slope (dh/dx, dh/dz) for realistic boat pitching/rolling.
 */
function sampleOceanSlope(
  x: number,
  z: number,
  time: number
): { dx: number; dz: number } {
  const c1 = Math.cos(x * 0.49 + z * 0.30 - time * 1.15) * 0.030;
  const c2 = Math.cos(-x * 0.54 + z * 0.69 - time * 1.45) * 0.019;
  const c3 = Math.cos(x * 0.46 - z * 1.38 - time * 1.95) * 0.010;
  return {
    dx: c1 * 0.49 + c2 * -0.54 + c3 * 0.46,
    dz: c1 * 0.30 + c2 * 0.69 + c3 * -1.38,
  };
}

/**
 * Create a high-density radial polar ocean mesh in XZ with fine resolution
 * around the island coastline and smooth expansion out to the horizon.
 */
function createRadialOceanGeometry(
  maxRadius: number,
  radialRings = 84,
  angularSegments = 128
): THREE.BufferGeometry {
  const vertexCount = 1 + radialRings * angularSegments;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  // Center vertex
  positions[0] = 0;
  positions[1] = 0;
  positions[2] = 0;
  normals[1] = 1;
  uvs[0] = 0.5;
  uvs[1] = 0.5;

  let vIdx = 1;
  for (let rStep = 1; rStep <= radialRings; rStep++) {
    const t = rStep / radialRings;
    // Concentrates vertices near the island (r = 2..10) while reaching maxRadius
    const r = maxRadius * Math.pow(t, 1.85);
    for (let aStep = 0; aStep < angularSegments; aStep++) {
      const theta = (aStep / angularSegments) * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions[vIdx * 3] = x;
      positions[vIdx * 3 + 1] = 0;
      positions[vIdx * 3 + 2] = z;

      normals[vIdx * 3] = 0;
      normals[vIdx * 3 + 1] = 1;
      normals[vIdx * 3 + 2] = 0;

      uvs[vIdx * 2] = x / (maxRadius * 2) + 0.5;
      uvs[vIdx * 2 + 1] = z / (maxRadius * 2) + 0.5;
      vIdx++;
    }
  }

  const indices: number[] = [];
  // Center fan (CCW when viewed from +Y -> normal +Y)
  for (let a = 0; a < angularSegments; a++) {
    const next = (a + 1) % angularSegments;
    indices.push(0, 1 + next, 1 + a);
  }

  // Concentric rings
  for (let rStep = 1; rStep < radialRings; rStep++) {
    const ringStart = 1 + (rStep - 1) * angularSegments;
    const nextRingStart = 1 + rStep * angularSegments;
    for (let a = 0; a < angularSegments; a++) {
      const next = (a + 1) % angularSegments;
      const i0 = ringStart + a;
      const i1 = ringStart + next;
      const i2 = nextRingStart + a;
      const i3 = nextRingStart + next;
      indices.push(i0, i1, i3);
      indices.push(i0, i3, i2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Create curved billowing mainsail geometry. */
function createBillowingSailGeo(
  width: number,
  height: number,
  bellyDepth: number,
  taperRatio: number
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 8, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const yNorm = (y + height * 0.5) / height;
    const taper = 1 - yNorm * taperRatio;
    const xShifted = (x + width * 0.5) * taper;
    const xNorm = xShifted / (width * taper || 1);
    const belly =
      Math.sin(xNorm * Math.PI) * Math.sin(yNorm * Math.PI) * bellyDepth;
    pos.setXYZ(i, xShifted, y + height * 0.5, belly);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted rugged coastal rock crag geometry with flat facets. */
function createJaggedRockGeo(seed: number, radius = 0.2, height = 0.22): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  const rand = seededRandom(seed);
  // Precompute deterministic vertex jitter along radial directions
  const vertexMap = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${x.toFixed(3)}_${y.toFixed(3)}_${z.toFixed(3)}`;
    let jitter = vertexMap.get(key);
    if (jitter === undefined) {
      jitter = 0.78 + rand() * 0.44;
      vertexMap.set(key, jitter);
    }
    const taper = y > 0 ? 1.0 - (y / radius) * 0.28 : 1.12;
    const scaledY = y * (height / radius) * (y > 0 ? 1.08 : 0.72);
    pos.setXYZ(i, x * jitter * taper, scaledY, z * jitter * taper);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uLandHexes[19];

  varying vec3 vWorldPos;
  varying vec3 vWaveNormal;
  varying float vWaveHeight;

  float sdPointyHex(vec2 p, float r) {
    const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
    p = abs(p.yx);
    p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
    p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
    return length(p) * sign(p.y);
  }

  void main() {
    vec4 worldBase = modelMatrix * vec4(position, 1.0);
    vec2 xz = worldBase.xz;

    // Minimum distance to the 19 land hexes for gentle shoreline wave damping
    float minShore = 100.0;
    for (int i = 0; i < 19; i++) {
      minShore = min(minShore, sdPointyHex(xz - uLandHexes[i], 0.88));
    }
    float shoreDamp = mix(0.28, 1.0, smoothstep(-0.05, 0.85, minShore));

    // Fade high-frequency vertex waves smoothly on outer polar rings to prevent aliasing
    float radialDist = length(xz);
    float nearWaveFade = 1.0 - smoothstep(6.5, 16.0, radialDist);
    float farSwellFade = 1.0 - smoothstep(14.0, 34.0, radialDist);

    // Multi-octave non-orthogonal directional wave displacement
    float p1 = xz.x * 0.49 + xz.y * 0.30 - uTime * 1.15;
    float p2 = -xz.x * 0.54 + xz.y * 0.69 - uTime * 1.45;
    float p3 = xz.x * 0.46 - xz.y * 1.38 - uTime * 1.95;
    float p4 = -xz.x * 1.73 - xz.y * 0.89 - uTime * 2.25;
    float p5 = xz.x * 1.29 + xz.y * 2.11 - uTime * 2.65;

    float hLong = (
      sin(p1) * 0.030 +
      sin(p2) * 0.019 +
      sin(p3) * 0.010 * (0.35 + 0.65 * farSwellFade)
    );
    float hShort = (
      sin(p4) * 0.0045 +
      sin(p5) * 0.0028
    ) * nearWaveFade;
    float h = (hLong + hShort) * shoreDamp;

    // Analytical partial derivatives dh/dx and dh/dz (attenuated gently in the far field)
    float normalFade = 0.25 + 0.75 * farSwellFade;
    float dhdx = (
      (cos(p1) * 0.030 * 0.49 +
       cos(p2) * 0.019 * -0.54 +
       cos(p3) * 0.010 * 0.46 * farSwellFade) * normalFade +
      (cos(p4) * 0.0045 * -1.73 +
       cos(p5) * 0.0028 * 1.29) * nearWaveFade
    ) * shoreDamp;

    float dhdz = (
      (cos(p1) * 0.030 * 0.30 +
       cos(p2) * 0.019 * 0.69 +
       cos(p3) * 0.010 * -1.38 * farSwellFade) * normalFade +
      (cos(p4) * 0.0045 * -0.89 +
       cos(p5) * 0.0028 * 2.11) * nearWaveFade
    ) * shoreDamp;

    vec3 displaced = position;
    displaced.y += h;

    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPosition.xyz;
    vWaveNormal = normalize(vec3(-dhdx, 1.0, -dhdz));
    vWaveHeight = h;

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uDeepColor;
  uniform vec3 uMidColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSkyHorizonColor;
  uniform vec3 uSkyZenithColor;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform vec2 uLandHexes[19];
  uniform vec2 uRockClusters[24];

  varying vec3 vWorldPos;
  varying vec3 vWaveNormal;
  varying float vWaveHeight;

  float sdPointyHex(vec2 p, float r) {
    const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
    p = abs(p.yx);
    p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
    p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
    return length(p) * sign(p.y);
  }

  // Precision-safe 2D hash (WebGL1 & WebGL2 compatible, zero periodic grid artifacts)
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // 3-octave domain-rotated FBM for organic lacy seafoam and wave breakup
  float fbm3(vec2 p) {
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.03 + vec2(17.13, 31.71);
      a *= 0.5;
    }
    return v;
  }

  // Organic multi-directional wave height field for ripple normals (zero lattice alignment)
  float waterDetailHeight(vec2 xz, float t, float detailFade) {
    mat2 r1 = mat2(0.866, -0.500, 0.500, 0.866);
    mat2 r2 = mat2(0.342, -0.940, 0.940, 0.342);
    vec2 pA = (r1 * xz) * 0.92 + vec2(t * 0.25, t * 0.12);
    // Subtle phase warp breaks up any residual directional regularity
    vec2 warp = vec2(vnoise(pA * 0.65 + vec2(3.1, 7.4)), vnoise(pA * 0.65 + vec2(11.7, 2.3))) - 0.5;
    vec2 pB = (r2 * xz) * 1.68 + warp * 0.85 + vec2(-t * 0.20, t * 0.28);
    float h = (vnoise(pA + warp * 0.45) - 0.5) * 0.56 + (vnoise(pB) - 0.5) * 0.34;
    vec2 pC = (r1 * (r2 * xz)) * 3.35 + vec2(t * 0.36, -t * 0.30);
    h += (vnoise(pC) - 0.5) * 0.16 * detailFade;
    return h;
  }

  void main() {
    vec2 xz = vWorldPos.xz;
    float camDist = length(cameraPosition - vWorldPos);
    float radialDist = length(xz);

    // Distance attenuation for fine ripples to avoid far-field Moire/aliasing
    float detailFade = 1.0 - smoothstep(10.0, 27.0, camDist);

    // Exact distance to the 19-hex island coastline
    float shoreDist = 100.0;
    for (int i = 0; i < 19; i++) {
      shoreDist = min(shoreDist, sdPointyHex(xz - uLandHexes[i], 0.90));
    }

    // Distance to coastal sea-stack rock clusters
    float rockDist = 100.0;
    for (int i = 0; i < 24; i++) {
      rockDist = min(rockDist, length(xz - uRockClusters[i]));
    }

    // Organic coastline FBM breakup for scalloped surf coves
    float coastFbm = fbm3(xz * 1.45 + vec2(uTime * 0.08, -uTime * 0.06));
    float dShore = shoreDist + (coastFbm - 0.5) * 0.14;

    // Smooth finite-difference micro-ripple normal with distance-filtered step size
    float eps = mix(0.22, 0.07, detailFade);
    float h0 = waterDetailHeight(xz, uTime, detailFade);
    float hx = waterDetailHeight(xz + vec2(eps, 0.0), uTime, detailFade);
    float hz = waterDetailHeight(xz + vec2(0.0, eps), uTime, detailFade);
    float microStrength = mix(0.055, 0.18, detailFade);

    vec3 ripplePerturb = vec3(
      -((hx - h0) / eps) * microStrength,
      0.0,
      -((hz - h0) / eps) * microStrength
    );
    vec3 N = normalize(vWaveNormal + ripplePerturb);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);

    // Depth color gradient: deep maritime blue-teal -> sunlit teal -> luminous shallow turquoise
    float deepMix = smoothstep(3.8, 14.0, radialDist);
    vec3 baseWater = mix(uMidColor, uDeepColor, deepMix);

    float shallowBand = exp(-max(dShore, 0.0) * 1.42);
    float rockShallow = exp(-max(rockDist - 0.14, 0.0) * 3.4) * 0.68;
    float shallowFactor = clamp(shallowBand + rockShallow, 0.0, 1.0);
    vec3 waterColor = mix(baseWater, uShallowColor, shallowFactor * 0.88);

    // Subsurface turquoise scattering when sunlit waves face toward viewer
    float sss = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 3.0) *
                (0.25 + 0.75 * shallowFactor);
    waterColor += vec3(0.06, 0.30, 0.33) * sss;

    // Fresnel sky reflection (warmer golden horizon, richer blue overhead)
    float NdotV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.03 + 0.97 * pow(1.0 - NdotV, 4.2);
    vec3 reflDir = reflect(-V, N);
    float skyGrad = clamp(reflDir.y * 1.8, 0.0, 1.0);
    vec3 skyRefl = mix(uSkyHorizonColor, uSkyZenithColor, skyGrad);
    float sunHalo = pow(clamp(dot(reflDir, L), 0.0, 1.0), 5.5);
    skyRefl += uSunColor * sunHalo * 0.44;
    waterColor = mix(waterColor, skyRefl, fresnel * 0.56);

    // Organic golden-hour sun specular glitter path (softened & distance-attenuated)
    float NdotH = clamp(dot(N, H), 0.0, 1.0);
    float broadSheen = pow(NdotH, 24.0) * 0.40;
    float crispGlint = pow(NdotH, 115.0) * (0.42 + 0.58 * detailFade) * 0.88;
    waterColor += uSunColor * (broadSheen + crispGlint);

    // Animated organic lacy white coastal seafoam / surf around island & sea stacks
    float foamFbm = fbm3(xz * 2.25 + vec2(uTime * 0.16, -uTime * 0.12));
    float lacyFoam = fbm3(xz * 4.9 + vec2(-uTime * 0.22, uTime * 0.19) + foamFbm * 1.1);

    // Inner foam hugging cliffs & sandy coves
    float innerFoam = (1.0 - smoothstep(-0.02, 0.11, dShore)) *
                      smoothstep(0.24, 0.68, lacyFoam + 0.18);

    // Animated pulsing surf wave lines rolling onto the island shore
    float shoreSurfBand = (1.0 - smoothstep(0.0, 0.34, dShore)) * smoothstep(-0.04, 0.04, dShore);
    float surfPulse = sin(dShore * 19.0 - uTime * 2.5 + foamFbm * 4.5) * 0.5 + 0.5;
    float breakingSurf = shoreSurfBand * pow(surfPulse, 1.6) *
                         smoothstep(0.32, 0.72, lacyFoam) * 0.92;

    // Frothy surf rings around jagged sea stacks
    float rockSurfBand = 1.0 - smoothstep(0.06, 0.32, rockDist);
    float rockPulse = sin(rockDist * 22.0 - uTime * 2.8 + foamFbm * 3.8) * 0.5 + 0.5;
    float rockSurf = rockSurfBand * (0.48 + 0.52 * rockPulse) *
                     smoothstep(0.26, 0.70, lacyFoam);

    float totalFoam = clamp(innerFoam + breakingSurf + rockSurf, 0.0, 1.0);
    float sunDiffuse = clamp(dot(N, L) * 0.35 + 0.78, 0.55, 1.12);
    waterColor = mix(waterColor, uFoamColor * sunDiffuse, totalFoam * 0.92);

    // Smooth atmospheric mist fog toward the horizon
    float fogFactor = smoothstep(uFogNear, uFogFar, camDist);
    waterColor = mix(waterColor, uFogColor, fogFactor);

    gl_FragColor = vec4(waterColor, 1.0);
  }
`;

const HARBOR_FLAG_COLORS: Record<HarborType, string> = {
  generic: '#f59f00',
  wood: '#2f9e44',
  brick: '#d9480f',
  sheep: '#82c91e',
  wheat: '#fab005',
  ore: '#868e96',
};

interface CoastRockInstance {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: [number, number, number];
  variant: 0 | 1 | 2;
}

interface SandCoveInstance {
  pos: [number, number, number];
  rotY: number;
  scale: [number, number, number];
}

interface SeaRingProps {
  seaHexes: SeaHex[];
  harbors: Harbor[];
  vertices: Record<string, Vertex>;
  hexes: Hex[];
}

export const SeaRing: React.FC<SeaRingProps> = React.memo(
  ({ seaHexes: _seaHexes, harbors, vertices, hexes }) => {
    const boatRefs = useRef<Array<THREE.Group | null>>([]);
    const flagRefs = useRef<Array<THREE.Mesh | null>>([]);
    const cliffRefs = useRef<Array<THREE.InstancedMesh | null>>([null, null, null]);
    const sandCoveRef = useRef<THREE.InstancedMesh | null>(null);

    // Compute 19 land hex XZ positions for exact shoreline SDF in the ocean shader
    const landHexVec2s = useMemo(() => {
      const arr: THREE.Vector2[] = [];
      for (let i = 0; i < LAND_HEX_COUNT; i++) {
        const h = hexes[i];
        arr.push(
          h ? new THREE.Vector2(h.x, h.z) : new THREE.Vector2(9999, 9999)
        );
      }
      return arr;
    }, [hexes]);

    // Compute coastal cliffs, sandy coves, and jagged sea stacks outside vertices/edges
    const coastGeometryData = useMemo(() => {
      const cliffs: CoastRockInstance[] = [];
      const coves: SandCoveInstance[] = [];
      const seaStackCenters: THREE.Vector2[] = [];

      const rand = seededRandom(7731);

      // Harbor boat exclusion centers so rocks never overlap sailboats or piers
      const harborPoints = harbors.map((h) => ({ x: h.x, z: h.z }));
      const isNearHarborBoat = (x: number, z: number, minDist: number) =>
        harborPoints.some((hp) => Math.hypot(x - hp.x, z - hp.z) < minDist);

      // 1. Coastal edge features (from outer hex edges shared by exactly 1 land hex)
      const edgeMap = new Map<
        string,
        { v1: Vertex; v2: Vertex; hexCenter: { x: number; z: number }; count: number }
      >();

      hexes.forEach((hex) => {
        for (let i = 0; i < hex.vertexIds.length; i++) {
          const vId1 = hex.vertexIds[i];
          const vId2 = hex.vertexIds[(i + 1) % hex.vertexIds.length];
          const v1 = vertices[vId1];
          const v2 = vertices[vId2];
          if (!v1 || !v2) continue;
          const key = vId1 < vId2 ? `${vId1}|${vId2}` : `${vId2}|${vId1}`;
          const existing = edgeMap.get(key);
          if (existing) {
            existing.count += 1;
          } else {
            edgeMap.set(key, {
              v1,
              v2,
              hexCenter: { x: hex.x, z: hex.z },
              count: 1,
            });
          }
        }
      });

      const harborEdgeKeys = new Set<string>();
      harbors.forEach((h) => {
        const [a, b] = h.vertexIds;
        harborEdgeKeys.add(a < b ? `${a}|${b}` : `${b}|${a}`);
      });

      let edgeIdx = 0;
      edgeMap.forEach((entry, key) => {
        if (entry.count !== 1) return;
        edgeIdx++;
        const { v1, v2, hexCenter } = entry;
        const mx = (v1.x + v2.x) * 0.5;
        const mz = (v1.z + v2.z) * 0.5;

        // Outward normal pointing from hex center toward the sea
        let nx = mx - hexCenter.x;
        let nz = mz - hexCenter.z;
        const nLen = Math.hypot(nx, nz) || 1;
        nx /= nLen;
        nz /= nLen;

        // Tangent along the coastal edge
        let tx = v2.x - v1.x;
        let tz = v2.z - v1.z;
        const tLen = Math.hypot(tx, tz) || 1;
        tx /= tLen;
        tz /= tLen;

        const isHarborEdge = harborEdgeKeys.has(key);
        const edgeAngle = Math.atan2(-nz, nx);

        if (isHarborEdge) {
          // Sandy beach cove cradling the harbor pier
          coves.push({
            pos: [mx + nx * 0.16, 0.045, mz + nz * 0.16],
            rotY: edgeAngle,
            scale: [1.18, 0.55, 0.72],
          });
          // Small flanking rocks near the outer shoulders (clear of vertices & pier)
          [-0.28, 0.28].forEach((tOff, sideIdx) => {
            cliffs.push({
              pos: [
                mx + tx * tOff + nx * (0.14 + rand() * 0.08),
                0.06,
                mz + tz * tOff + nz * (0.14 + rand() * 0.08),
              ],
              rot: [rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3],
              scale: [0.65 + rand() * 0.25, 0.45 + rand() * 0.25, 0.65 + rand() * 0.25],
              variant: ((edgeIdx + sideIdx) % 3) as 0 | 1 | 2,
            });
          });
        } else {
          // Sandy shore apron + rugged coastal cliff outcrop
          coves.push({
            pos: [mx + nx * 0.12, 0.04, mz + nz * 0.12],
            rotY: edgeAngle,
            scale: [0.95 + rand() * 0.25, 0.48, 0.62],
          });

          // Cluster 2-3 stepped cliff boulders hugging the outer rim (top below y = 0.18)
          const rockSteps = [-0.22, 0.02, 0.23];
          rockSteps.forEach((tOff, rIdx) => {
            const outDist = 0.11 + rand() * 0.14;
            const rx = mx + tx * tOff + nx * outDist;
            const rz = mz + tz * tOff + nz * outDist;
            const hScale = 0.45 + rand() * 0.38;
            cliffs.push({
              pos: [rx, 0.045 + hScale * 0.05, rz],
              rot: [
                (rand() - 0.5) * 0.35,
                rand() * Math.PI * 2,
                (rand() - 0.5) * 0.35,
              ],
              scale: [0.72 + rand() * 0.42, hScale, 0.72 + rand() * 0.38],
              variant: ((edgeIdx + rIdx) % 3) as 0 | 1 | 2,
            });
          });

          // Occasional dramatic jagged sea stack just offshore (clear of harbors!)
          if (edgeIdx % 2 === 0 || rand() > 0.45) {
            const stackOut = 0.58 + rand() * 0.42;
            const tShift = (rand() - 0.5) * 0.45;
            const sx = mx + tx * tShift + nx * stackOut;
            const sz = mz + tz * tShift + nz * stackOut;
            if (!isNearHarborBoat(sx, sz, 0.92)) {
              const stackScale = 0.82 + rand() * 0.55;
              cliffs.push({
                pos: [sx, 0.03, sz],
                rot: [
                  (rand() - 0.5) * 0.22,
                  rand() * Math.PI * 2,
                  (rand() - 0.5) * 0.22,
                ],
                scale: [stackScale * 0.85, stackScale * 1.35, stackScale * 0.82],
                variant: (edgeIdx % 3) as 0 | 1 | 2,
              });
              if (seaStackCenters.length < ROCK_CLUSTER_COUNT) {
                seaStackCenters.push(new THREE.Vector2(sx, sz));
              }
              // Companion low reef boulder next to sea stack
              if (rand() > 0.35) {
                const bx = sx + tx * (rand() > 0.5 ? 0.22 : -0.22) + nx * 0.12;
                const bz = sz + tz * (rand() > 0.5 ? 0.22 : -0.22) + nz * 0.12;
                if (!isNearHarborBoat(bx, bz, 0.85)) {
                  cliffs.push({
                    pos: [bx, 0.02, bz],
                    rot: [rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3],
                    scale: [0.55, 0.52, 0.58],
                    variant: ((edgeIdx + 1) % 3) as 0 | 1 | 2,
                  });
                }
              }
            }
          }
        }
      });

      // 2. Outer coastal vertex promontory boulders (pushed outward so vertices stay 100% clear)
      Object.values(vertices).forEach((v, idx) => {
        if (v.adjacentHexIds.length >= 3) return;
        const adjHexes = v.adjacentHexIds
          .map((id) => hexes.find((h) => h.id === id))
          .filter((h): h is Hex => Boolean(h));
        if (adjHexes.length === 0) return;
        const avgX = adjHexes.reduce((s, h) => s + h.x, 0) / adjHexes.length;
        const avgZ = adjHexes.reduce((s, h) => s + h.z, 0) / adjHexes.length;
        let dx = v.x - avgX;
        let dz = v.z - avgZ;
        const dLen = Math.hypot(dx, dz) || 1;
        dx /= dLen;
        dz /= dLen;

        const outDist = v.harborId ? 0.22 : 0.16;
        const rx = v.x + dx * outDist;
        const rz = v.z + dz * outDist;
        cliffs.push({
          pos: [rx, 0.045, rz],
          rot: [(rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25],
          scale: [0.68 + rand() * 0.22, 0.46 + rand() * 0.2, 0.65 + rand() * 0.22],
          variant: (idx % 3) as 0 | 1 | 2,
        });
      });

      // Pad rock cluster uniform array to fixed length 24
      while (seaStackCenters.length < ROCK_CLUSTER_COUNT) {
        seaStackCenters.push(new THREE.Vector2(9999, 9999));
      }

      return { cliffs, coves, seaStackCenters };
    }, [hexes, vertices, harbors]);

    const shared = useMemo(() => {
      const oceanGeo = createRadialOceanGeometry(OCEAN_RADIUS, 84, 128);
      const oceanMat = new THREE.ShaderMaterial({
        vertexShader: OCEAN_VERTEX_SHADER,
        fragmentShader: OCEAN_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: SUN_DIRECTION.clone() },
          uSunColor: { value: new THREE.Color('#ffd384') },
          uDeepColor: { value: new THREE.Color('#0a3758') },
          uMidColor: { value: new THREE.Color('#136588') },
          uShallowColor: { value: new THREE.Color('#27bac8') },
          uFoamColor: { value: new THREE.Color('#f7fbfd') },
          uSkyHorizonColor: { value: new THREE.Color('#e7c395') },
          uSkyZenithColor: { value: new THREE.Color('#5a86b3') },
          uFogColor: { value: new THREE.Color('#ddb98d') },
          uFogNear: { value: 23.0 },
          uFogFar: { value: 46.0 },
          uLandHexes: { value: landHexVec2s },
          uRockClusters: { value: coastGeometryData.seaStackCenters },
        },
      });

      // Coastal rock & sand cove assets
      const rockGeos: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry] = [
        createJaggedRockGeo(101, 0.21, 0.23),
        createJaggedRockGeo(202, 0.19, 0.27),
        createJaggedRockGeo(303, 0.22, 0.19),
      ];
      const rockMats: [
        THREE.MeshStandardMaterial,
        THREE.MeshStandardMaterial,
        THREE.MeshStandardMaterial,
      ] = [
        new THREE.MeshStandardMaterial({
          color: '#736c62',
          roughness: 0.92,
          metalness: 0.04,
          flatShading: true,
        }),
        new THREE.MeshStandardMaterial({
          color: '#5c5852',
          roughness: 0.94,
          metalness: 0.05,
          flatShading: true,
        }),
        new THREE.MeshStandardMaterial({
          color: '#887a68',
          roughness: 0.90,
          metalness: 0.03,
          flatShading: true,
        }),
      ];

      const sandCoveGeo = new THREE.CylinderGeometry(0.36, 0.46, 0.10, 9);
      const sandCoveMat = new THREE.MeshStandardMaterial({
        color: '#dfbf82',
        roughness: 0.95,
        metalness: 0.01,
      });

      // Upgraded wooden pier assets
      const pierPlankGeo = new THREE.BoxGeometry(0.46, 0.026, 0.102);
      const pierCrossGeo = new THREE.BoxGeometry(0.038, 0.016, 0.122);
      const pierPostGeo = new THREE.CylinderGeometry(0.02, 0.024, 0.17, 7);
      const pierRailGeo = new THREE.BoxGeometry(0.46, 0.014, 0.014);
      const pierMat = new THREE.MeshStandardMaterial({
        color: '#8b5a2b',
        roughness: 0.88,
      });
      const pierDarkMat = new THREE.MeshStandardMaterial({
        color: '#5c3818',
        roughness: 0.92,
      });

      // Detailed merchant sailboat geometry
      const hullGeo = new THREE.CylinderGeometry(0.125, 0.072, 0.30, 12);
      hullGeo.rotateZ(Math.PI / 2);
      hullGeo.scale(1.25, 0.56, 0.78);
      const keelTrimGeo = new THREE.BoxGeometry(0.34, 0.024, 0.045);
      const gunwaleGeo = new THREE.BoxGeometry(0.28, 0.022, 0.14);
      const deckGeo = new THREE.BoxGeometry(0.24, 0.018, 0.115);
      const cabinGeo = new THREE.BoxGeometry(0.088, 0.042, 0.074);
      const cabinRoofGeo = new THREE.BoxGeometry(0.096, 0.012, 0.084);
      const bowspritGeo = new THREE.CylinderGeometry(0.006, 0.01, 0.14, 6);
      bowspritGeo.rotateZ(Math.PI / 2 - 0.22);
      const mastGeo = new THREE.CylinderGeometry(0.01, 0.015, 0.37, 7);
      const foreMastGeo = new THREE.CylinderGeometry(0.008, 0.011, 0.26, 6);
      const boomGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6);
      boomGeo.rotateZ(Math.PI / 2);
      const yardGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.17, 6);
      yardGeo.rotateZ(Math.PI / 2);

      const mainSailGeo = createBillowingSailGeo(0.20, 0.25, 0.052, 0.58);
      const topSailGeo = createBillowingSailGeo(0.13, 0.12, 0.032, 0.42);

      const jibShape = new THREE.Shape();
      jibShape.moveTo(0, 0);
      jibShape.lineTo(-0.13, 0.015);
      jibShape.lineTo(0, 0.25);
      jibShape.closePath();
      const jibGeo = new THREE.ShapeGeometry(jibShape);

      const flagShape = new THREE.Shape();
      flagShape.moveTo(0, 0);
      flagShape.lineTo(-0.088, 0.02);
      flagShape.lineTo(0, 0.04);
      flagShape.closePath();
      const flagGeo = new THREE.ShapeGeometry(flagShape);

      const hullMat = new THREE.MeshStandardMaterial({
        color: '#6b3b18',
        roughness: 0.78,
      });
      const deckMat = new THREE.MeshStandardMaterial({
        color: '#c89258',
        roughness: 0.84,
      });
      const cabinMat = new THREE.MeshStandardMaterial({
        color: '#ebd0a6',
        roughness: 0.8,
      });
      const sailMat = new THREE.MeshStandardMaterial({
        color: '#fffbf0',
        roughness: 0.6,
        side: THREE.DoubleSide,
      });

      const badgeMats = new Map<string, THREE.SpriteMaterial>();
      const flagMats = new Map<HarborType, THREE.MeshStandardMaterial>();
      (
        ['generic', 'wood', 'brick', 'sheep', 'wheat', 'ore'] as HarborType[]
      ).forEach((type) => {
        const ratio = type === 'generic' ? 3 : 2;
        badgeMats.set(
          `${type}_${ratio}`,
          new THREE.SpriteMaterial({
            map: createHarborBadgeTexture(type, ratio),
            transparent: true,
            depthTest: true,
          })
        );
        flagMats.set(
          type,
          new THREE.MeshStandardMaterial({
            color: HARBOR_FLAG_COLORS[type],
            roughness: 0.58,
            side: THREE.DoubleSide,
          })
        );
      });

      return {
        oceanGeo,
        oceanMat,
        rockGeos,
        rockMats,
        sandCoveGeo,
        sandCoveMat,
        pierPlankGeo,
        pierCrossGeo,
        pierPostGeo,
        pierRailGeo,
        pierMat,
        pierDarkMat,
        hullGeo,
        keelTrimGeo,
        gunwaleGeo,
        deckGeo,
        cabinGeo,
        cabinRoofGeo,
        bowspritGeo,
        mastGeo,
        foreMastGeo,
        boomGeo,
        yardGeo,
        mainSailGeo,
        topSailGeo,
        jibGeo,
        flagGeo,
        hullMat,
        deckMat,
        cabinMat,
        sailMat,
        badgeMats,
        flagMats,
      };
    }, [landHexVec2s, coastGeometryData.seaStackCenters]);

    // Update shader uniforms if board hexes/rocks regenerate
    useEffect(() => {
      shared.oceanMat.uniforms.uLandHexes.value = landHexVec2s;
      shared.oceanMat.uniforms.uRockClusters.value = coastGeometryData.seaStackCenters;
    }, [shared.oceanMat, landHexVec2s, coastGeometryData.seaStackCenters]);

    // Populate coastal cliffs & sandy coves instanced matrices
    useEffect(() => {
      const dummy = new THREE.Object3D();
      const buckets: [CoastRockInstance[], CoastRockInstance[], CoastRockInstance[]] = [
        [],
        [],
        [],
      ];
      coastGeometryData.cliffs.forEach((c) => {
        buckets[c.variant].push(c);
      });

      buckets.forEach((list, variantIdx) => {
        const mesh = cliffRefs.current[variantIdx];
        if (!mesh) return;
        list.forEach((item, i) => {
          dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
          dummy.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
          dummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      });

      if (sandCoveRef.current) {
        coastGeometryData.coves.forEach((cove, i) => {
          dummy.position.set(cove.pos[0], cove.pos[1], cove.pos[2]);
          dummy.rotation.set(0, cove.rotY, 0);
          dummy.scale.set(cove.scale[0], cove.scale[1], cove.scale[2]);
          dummy.updateMatrix();
          sandCoveRef.current!.setMatrixAt(i, dummy.matrix);
        });
        sandCoveRef.current.instanceMatrix.needsUpdate = true;
      }
    }, [coastGeometryData]);

    // Clean disposal of all geometries, materials, shaders, and textures on unmount
    useEffect(() => {
      return () => {
        shared.oceanGeo.dispose();
        shared.oceanMat.dispose();
        shared.rockGeos.forEach((g) => g.dispose());
        shared.rockMats.forEach((m) => m.dispose());
        shared.sandCoveGeo.dispose();
        shared.sandCoveMat.dispose();
        shared.pierPlankGeo.dispose();
        shared.pierCrossGeo.dispose();
        shared.pierPostGeo.dispose();
        shared.pierRailGeo.dispose();
        shared.pierMat.dispose();
        shared.pierDarkMat.dispose();
        shared.hullGeo.dispose();
        shared.keelTrimGeo.dispose();
        shared.gunwaleGeo.dispose();
        shared.deckGeo.dispose();
        shared.cabinGeo.dispose();
        shared.cabinRoofGeo.dispose();
        shared.bowspritGeo.dispose();
        shared.mastGeo.dispose();
        shared.foreMastGeo.dispose();
        shared.boomGeo.dispose();
        shared.yardGeo.dispose();
        shared.mainSailGeo.dispose();
        shared.topSailGeo.dispose();
        shared.jibGeo.dispose();
        shared.flagGeo.dispose();
        shared.hullMat.dispose();
        shared.deckMat.dispose();
        shared.cabinMat.dispose();
        shared.sailMat.dispose();
        shared.badgeMats.forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
        shared.flagMats.forEach((m) => m.dispose());
      };
    }, [shared]);

    useFrame(({ clock }) => {
      const t = clock.getElapsedTime();
      shared.oceanMat.uniforms.uTime.value = t;

      // Synchronize sailboats with local wave height & surface slope
      boatRefs.current.forEach((grp, idx) => {
        const harbor = harbors[idx];
        if (!grp || !harbor) return;
        const waveY = sampleOceanHeight(harbor.x, harbor.z, t);
        const slope = sampleOceanSlope(harbor.x, harbor.z, t);

        grp.position.y = waveY + 0.036;
        const yaw = harbor.angle + 0.35;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        // Project world wave slope into boat's local forward/side axes
        const localPitch = -(slope.dx * cosY - slope.dz * sinY) * 1.15;
        const localRoll = (slope.dx * sinY + slope.dz * cosY) * 1.35;
        grp.rotation.set(
          localRoll + Math.cos(t * 1.6 + idx * 1.1) * 0.025,
          yaw + Math.sin(t * 0.55 + idx) * 0.035,
          localPitch + Math.sin(t * 1.9 + idx * 0.9) * 0.035
        );
      });

      // Gentle wind flutter on masthead pennants
      flagRefs.current.forEach((flag, idx) => {
        if (!flag) return;
        flag.rotation.y = Math.sin(t * 4.5 + idx * 1.7) * 0.24;
      });
    });

    const harborPiers = useMemo(() => {
      return harbors.map((harbor) => {
        const v0 = vertices[harbor.vertexIds[0]];
        const v1 = vertices[harbor.vertexIds[1]];
        const legs = [v0, v1]
          .filter((v): v is Vertex => Boolean(v))
          .map((v) => {
            const dx = v.x - harbor.x;
            const dz = v.z - harbor.z;
            const dist = Math.hypot(dx, dz);
            const ang = Math.atan2(-dz, dx);
            const midX = harbor.x + dx * 0.62;
            const midZ = harbor.z + dz * 0.62;
            return {
              x: midX,
              z: midZ,
              angle: ang,
              lengthScale: Math.max(0.66, (dist * 0.68) / 0.46),
              post1X: harbor.x + dx * 0.38,
              post1Z: harbor.z + dz * 0.38,
              post2X: harbor.x + dx * 0.80,
              post2Z: harbor.z + dz * 0.80,
            };
          });
        return { harbor, legs };
      });
    }, [harbors, vertices]);

    const rockCounts = useMemo(() => {
      const counts = [0, 0, 0];
      coastGeometryData.cliffs.forEach((c) => {
        counts[c.variant]++;
      });
      return counts;
    }, [coastGeometryData.cliffs]);

    return (
      <group>
        {/* Expansive Continuous Animated GLSL Ocean */}
        <mesh
          geometry={shared.oceanGeo}
          material={shared.oceanMat}
          position={[0, OCEAN_LEVEL, 0]}
          raycast={() => null}
        />

        {/* Sandy Shoreline Coves */}
        {coastGeometryData.coves.length > 0 && (
          <instancedMesh
            ref={sandCoveRef}
            args={[
              shared.sandCoveGeo,
              shared.sandCoveMat,
              coastGeometryData.coves.length,
            ]}
            receiveShadow
            raycast={() => null}
          />
        )}

        {/* Rugged Coastal Cliffs & Jagged Sea Stacks */}
        {([0, 1, 2] as const).map(
          (variantIdx) =>
            rockCounts[variantIdx] > 0 && (
              <instancedMesh
                key={`cliff_${variantIdx}`}
                ref={(el) => {
                  cliffRefs.current[variantIdx] = el;
                }}
                args={[
                  shared.rockGeos[variantIdx],
                  shared.rockMats[variantIdx],
                  rockCounts[variantIdx],
                ]}
                castShadow
                receiveShadow
                raycast={() => null}
              />
            )
        )}

        {/* 9 Harbors: Wooden Piers + Merchant Sailboats + Hebrew Badges */}
        {harborPiers.map(({ harbor, legs }, idx) => {
          const badgeMat = shared.badgeMats.get(
            `${harbor.type}_${harbor.ratio}`
          );
          const flagMat = shared.flagMats.get(harbor.type) ?? shared.hullMat;

          return (
            <group key={harbor.id}>
              {/* Wooden docks with cross-planks, side rails & pilings */}
              {legs.map((leg, legIdx) => (
                <group key={legIdx}>
                  <group
                    position={[leg.x, 0.105, leg.z]}
                    rotation={[0, leg.angle, 0]}
                    scale={[leg.lengthScale, 1, 1]}
                  >
                    <mesh
                      geometry={shared.pierPlankGeo}
                      material={shared.pierMat}
                      castShadow
                      receiveShadow
                    />
                    {[-0.16, -0.055, 0.055, 0.16].map((px, pIdx) => (
                      <mesh
                        key={pIdx}
                        geometry={shared.pierCrossGeo}
                        material={shared.pierDarkMat}
                        position={[px, 0.015, 0]}
                        castShadow
                      />
                    ))}
                    <mesh
                      geometry={shared.pierRailGeo}
                      material={shared.pierDarkMat}
                      position={[0, 0.022, 0.048]}
                    />
                    <mesh
                      geometry={shared.pierRailGeo}
                      material={shared.pierDarkMat}
                      position={[0, 0.022, -0.048]}
                    />
                  </group>
                  <mesh
                    geometry={shared.pierPostGeo}
                    material={shared.pierDarkMat}
                    position={[leg.post1X, 0.068, leg.post1Z]}
                    castShadow
                  />
                  <mesh
                    geometry={shared.pierPostGeo}
                    material={shared.pierDarkMat}
                    position={[leg.post2X, 0.068, leg.post2Z]}
                    castShadow
                  />
                </group>
              ))}

              {/* Animated Detailed 3D Merchant Sailboat */}
              <group
                position={[harbor.x, OCEAN_LEVEL + 0.036, harbor.z]}
                rotation={[0, harbor.angle + 0.35, 0]}
                ref={(el) => {
                  boatRefs.current[idx] = el;
                }}
              >
                <mesh
                  geometry={shared.hullGeo}
                  material={shared.hullMat}
                  castShadow
                  receiveShadow
                />
                <mesh
                  geometry={shared.keelTrimGeo}
                  material={shared.pierDarkMat}
                  position={[0, -0.015, 0]}
                />
                <mesh
                  geometry={shared.gunwaleGeo}
                  material={shared.pierDarkMat}
                  position={[0, 0.026, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.deckGeo}
                  material={shared.deckMat}
                  position={[0, 0.038, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.cabinGeo}
                  material={shared.cabinMat}
                  position={[-0.055, 0.062, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.cabinRoofGeo}
                  material={shared.pierDarkMat}
                  position={[-0.055, 0.086, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.bowspritGeo}
                  material={shared.pierMat}
                  position={[0.175, 0.055, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.mastGeo}
                  material={shared.pierMat}
                  position={[0.015, 0.21, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.foreMastGeo}
                  material={shared.pierMat}
                  position={[0.105, 0.155, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.boomGeo}
                  material={shared.pierMat}
                  position={[0.105, 0.095, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.yardGeo}
                  material={shared.pierMat}
                  position={[0.065, 0.28, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.mainSailGeo}
                  material={shared.sailMat}
                  position={[0.016, 0.098, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.topSailGeo}
                  material={shared.sailMat}
                  position={[0.016, 0.265, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.jibGeo}
                  material={shared.sailMat}
                  position={[-0.005, 0.10, 0]}
                  castShadow
                />
                <mesh
                  ref={(el) => {
                    flagRefs.current[idx] = el;
                  }}
                  geometry={shared.flagGeo}
                  material={flagMat}
                  position={[0.015, 0.365, 0]}
                />
              </group>

              {/* Crisp Hebrew Harbor Trade Ratio Badge */}
              {badgeMat && (
                <sprite
                  position={[harbor.x, 0.65, harbor.z]}
                  scale={[0.56, 0.56, 1]}
                  material={badgeMat}
                />
              )}
            </group>
          );
        })}
      </group>
    );
  }
);

SeaRing.displayName = 'SeaRing';
export default SeaRing;
