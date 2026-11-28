import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BuildTarget,
  Edge,
  Hex,
  PLAYER_HEX_COLORS,
  Player,
  PlayerColor,
  Vertex,
} from '../engine/types';

interface PieceMaterials {
  main: Record<PlayerColor, THREE.MeshStandardMaterial>;
  accent: Record<PlayerColor, THREE.MeshStandardMaterial>;
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  woodTrim: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  smoke: THREE.MeshStandardMaterial;
  // Robber
  robberObsidian: THREE.MeshStandardMaterial;
  robberCloak: THREE.MeshStandardMaterial;
  robberMantle: THREE.MeshStandardMaterial;
  robberFaceVoid: THREE.MeshStandardMaterial;
  robberEye: THREE.MeshStandardMaterial;
  robberSack: THREE.MeshStandardMaterial;
  robberAura: THREE.MeshBasicMaterial;
  // Interactive build indicators
  affordBase: THREE.MeshBasicMaterial;
  affordHover: THREE.MeshBasicMaterial;
  mutedBase: THREE.MeshBasicMaterial;
  mutedHover: THREE.MeshBasicMaterial;
  cityAffordBase: THREE.MeshBasicMaterial;
  cityAffordHover: THREE.MeshBasicMaterial;
  cityMutedBase: THREE.MeshBasicMaterial;
  cityMutedHover: THREE.MeshBasicMaterial;
  // 3D Ghost preview
  ghostMain: THREE.MeshStandardMaterial;
  ghostAccent: THREE.MeshStandardMaterial;
}

interface PieceGeometries {
  // Road
  roadCurb: THREE.BoxGeometry;
  roadEdgeRail: THREE.BoxGeometry;
  roadBase: THREE.BoxGeometry;
  roadCobble: THREE.BoxGeometry;
  roadPillar: THREE.BoxGeometry;
  roadPillarCap: THREE.BoxGeometry;
  // Settlement
  settlementPlinth: THREE.BoxGeometry;
  settlementStep: THREE.BoxGeometry;
  settlementCurbPost: THREE.BoxGeometry;
  settlementBody: THREE.BoxGeometry;
  settlementTimberPost: THREE.BoxGeometry;
  settlementTimberBeam: THREE.BoxGeometry;
  settlementTimberMid: THREE.BoxGeometry;
  settlementRoof: THREE.ExtrudeGeometry;
  settlementRidge: THREE.BoxGeometry;
  settlementDormerBox: THREE.BoxGeometry;
  settlementDormerRoof: THREE.ExtrudeGeometry;
  settlementDormerWindow: THREE.BoxGeometry;
  settlementChimney: THREE.BoxGeometry;
  settlementChimneyCap: THREE.BoxGeometry;
  settlementDoor: THREE.BoxGeometry;
  settlementDoorArch: THREE.CylinderGeometry;
  settlementDoorFrame: THREE.BoxGeometry;
  settlementWindowSide: THREE.BoxGeometry;
  settlementWindowFront: THREE.BoxGeometry;
  settlementBannerPole: THREE.CylinderGeometry;
  settlementBannerBar: THREE.CylinderGeometry;
  settlementBanner: THREE.ExtrudeGeometry;
  settlementBannerFinial: THREE.SphereGeometry;
  smokePuff: THREE.SphereGeometry;
  // City
  cityPlinth1: THREE.BoxGeometry;
  cityPlinth2: THREE.BoxGeometry;
  cityKeep: THREE.BoxGeometry;
  cityKeepTrim: THREE.BoxGeometry;
  cityMerlon: THREE.BoxGeometry;
  cityGatehouse: THREE.BoxGeometry;
  cityGateStep: THREE.BoxGeometry;
  cityGateDoor: THREE.BoxGeometry;
  cityGateArch: THREE.CylinderGeometry;
  cityWindow: THREE.BoxGeometry;
  cityTurret: THREE.CylinderGeometry;
  cityTurretCollar: THREE.CylinderGeometry;
  cityTurretDome: THREE.LatheGeometry;
  cityTurretFinial: THREE.ConeGeometry;
  cityTurretSlit: THREE.BoxGeometry;
  citySpire: THREE.CylinderGeometry;
  citySpireCollar: THREE.CylinderGeometry;
  cityLantern: THREE.CylinderGeometry;
  cityLanternWindow: THREE.BoxGeometry;
  cityRoyalDome: THREE.LatheGeometry;
  cityGoldOrb: THREE.SphereGeometry;
  cityGoldFinial: THREE.ConeGeometry;
  cityChimney: THREE.BoxGeometry;
  cityChimneyCap: THREE.BoxGeometry;
  cityFlagPole: THREE.CylinderGeometry;
  cityFlag: THREE.ExtrudeGeometry;
  // Robber
  robberPedestalLower: THREE.CylinderGeometry;
  robberPedestalUpper: THREE.CylinderGeometry;
  robberRockShard: THREE.DodecahedronGeometry;
  robberAuraRing: THREE.RingGeometry;
  robberCloakSkirt: THREE.CylinderGeometry;
  robberCloakBody: THREE.CylinderGeometry;
  robberBelt: THREE.CylinderGeometry;
  robberBuckle: THREE.BoxGeometry;
  robberMantle: THREE.CylinderGeometry;
  robberHoodCowl: THREE.TorusGeometry;
  robberFaceVoid: THREE.SphereGeometry;
  robberHoodCone: THREE.ConeGeometry;
  robberHoodBrow: THREE.SphereGeometry;
  robberEye: THREE.SphereGeometry;
  robberSack: THREE.SphereGeometry;
  robberSackNeck: THREE.CylinderGeometry;
  robberStaff: THREE.CylinderGeometry;
  robberStaffCrook: THREE.CylinderGeometry;
  // Interactive beacons
  vertexBeacon: THREE.CylinderGeometry;
  vertexRing: THREE.RingGeometry;
  cityBeacon: THREE.OctahedronGeometry;
  edgeBeacon: THREE.BoxGeometry;
}

function createGabledRoofGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.148, 0);
  shape.lineTo(0.148, 0);
  shape.lineTo(0, 0.132);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.248,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.124);
  geo.computeVertexNormals();
  return geo;
}

function createDormerRoofGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.042, 0);
  shape.lineTo(0.042, 0);
  shape.lineTo(0, 0.036);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.076,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.038);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createBannerGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.022, 0.048);
  shape.lineTo(0.022, 0.048);
  shape.lineTo(0.022, -0.048);
  shape.lineTo(0, -0.03);
  shape.lineTo(-0.022, -0.048);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.004);
  geo.computeVertexNormals();
  return geo;
}

function createPennantGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.026);
  shape.lineTo(0.11, 0.012);
  shape.lineTo(0.086, 0);
  shape.lineTo(0.11, -0.012);
  shape.lineTo(0, -0.026);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.006,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.003);
  geo.computeVertexNormals();
  return geo;
}

function createBellDomeGeo(
  radius: number,
  height: number,
  segments: number
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(radius * 0.96, 0),
    new THREE.Vector2(radius * 1.04, height * 0.2),
    new THREE.Vector2(radius * 0.88, height * 0.45),
    new THREE.Vector2(radius * 0.52, height * 0.72),
    new THREE.Vector2(radius * 0.18, height * 0.9),
    new THREE.Vector2(0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function createTatteredCloakGeo(): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(0.088, 0.165, 0.24, 24, 3, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < -0.09) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const tatter =
        Math.sin(angle * 7) * 0.018 + Math.cos(angle * 11) * 0.012;
      pos.setY(i, y + tatter);
      // Slight radial ripple on bottom hem
      const radialScale = 1 + Math.sin(angle * 6) * 0.06;
      pos.setX(i, x * radialScale);
      pos.setZ(i, z * radialScale);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createPieceGeometries(): PieceGeometries {
  return {
    // Road
    roadCurb: new THREE.BoxGeometry(0.66, 0.036, 0.176),
    roadEdgeRail: new THREE.BoxGeometry(0.63, 0.044, 0.022),
    roadBase: new THREE.BoxGeometry(0.61, 0.042, 0.122),
    roadCobble: new THREE.BoxGeometry(0.074, 0.022, 0.088),
    roadPillar: new THREE.BoxGeometry(0.036, 0.068, 0.036),
    roadPillarCap: new THREE.BoxGeometry(0.044, 0.016, 0.044),

    // Settlement
    settlementPlinth: new THREE.BoxGeometry(0.26, 0.036, 0.24),
    settlementStep: new THREE.BoxGeometry(0.11, 0.02, 0.05),
    settlementCurbPost: new THREE.BoxGeometry(0.026, 0.046, 0.026),
    settlementBody: new THREE.BoxGeometry(0.208, 0.136, 0.186),
    settlementTimberPost: new THREE.BoxGeometry(0.024, 0.138, 0.024),
    settlementTimberBeam: new THREE.BoxGeometry(0.216, 0.02, 0.194),
    settlementTimberMid: new THREE.BoxGeometry(0.214, 0.014, 0.192),
    settlementRoof: createGabledRoofGeo(),
    settlementRidge: new THREE.BoxGeometry(0.026, 0.022, 0.256),
    settlementDormerBox: new THREE.BoxGeometry(0.076, 0.058, 0.068),
    settlementDormerRoof: createDormerRoofGeo(),
    settlementDormerWindow: new THREE.BoxGeometry(0.01, 0.03, 0.032),
    settlementChimney: new THREE.BoxGeometry(0.044, 0.11, 0.044),
    settlementChimneyCap: new THREE.BoxGeometry(0.056, 0.016, 0.056),
    settlementDoor: new THREE.BoxGeometry(0.044, 0.062, 0.012),
    settlementDoorArch: new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12),
    settlementDoorFrame: new THREE.BoxGeometry(0.06, 0.088, 0.008),
    settlementWindowSide: new THREE.BoxGeometry(0.008, 0.044, 0.05),
    settlementWindowFront: new THREE.BoxGeometry(0.04, 0.042, 0.008),
    settlementBannerPole: new THREE.CylinderGeometry(0.006, 0.007, 0.18, 6),
    settlementBannerBar: new THREE.CylinderGeometry(0.005, 0.005, 0.054, 6),
    settlementBanner: createBannerGeo(),
    settlementBannerFinial: new THREE.SphereGeometry(0.011, 8, 6),
    smokePuff: new THREE.SphereGeometry(0.018, 8, 6),

    // City
    cityPlinth1: new THREE.BoxGeometry(0.36, 0.036, 0.34),
    cityPlinth2: new THREE.BoxGeometry(0.32, 0.032, 0.3),
    cityKeep: new THREE.BoxGeometry(0.275, 0.165, 0.255),
    cityKeepTrim: new THREE.BoxGeometry(0.284, 0.018, 0.264),
    cityMerlon: new THREE.BoxGeometry(0.038, 0.032, 0.034),
    cityGatehouse: new THREE.BoxGeometry(0.112, 0.132, 0.032),
    cityGateStep: new THREE.BoxGeometry(0.12, 0.018, 0.046),
    cityGateDoor: new THREE.BoxGeometry(0.068, 0.084, 0.016),
    cityGateArch: new THREE.CylinderGeometry(0.034, 0.034, 0.016, 12),
    cityWindow: new THREE.BoxGeometry(0.008, 0.052, 0.032),
    cityTurret: new THREE.CylinderGeometry(0.052, 0.062, 0.25, 10),
    cityTurretCollar: new THREE.CylinderGeometry(0.064, 0.058, 0.024, 10),
    cityTurretDome: createBellDomeGeo(0.066, 0.105, 12),
    cityTurretFinial: new THREE.ConeGeometry(0.012, 0.034, 8),
    cityTurretSlit: new THREE.BoxGeometry(0.012, 0.042, 0.014),
    citySpire: new THREE.CylinderGeometry(0.076, 0.088, 0.26, 8),
    citySpireCollar: new THREE.CylinderGeometry(0.088, 0.08, 0.026, 8),
    cityLantern: new THREE.CylinderGeometry(0.068, 0.072, 0.075, 8),
    cityLanternWindow: new THREE.BoxGeometry(0.014, 0.042, 0.018),
    cityRoyalDome: createBellDomeGeo(0.088, 0.148, 14),
    cityGoldOrb: new THREE.SphereGeometry(0.018, 10, 8),
    cityGoldFinial: new THREE.ConeGeometry(0.013, 0.052, 8),
    cityChimney: new THREE.BoxGeometry(0.04, 0.105, 0.04),
    cityChimneyCap: new THREE.BoxGeometry(0.052, 0.015, 0.052),
    cityFlagPole: new THREE.CylinderGeometry(0.006, 0.007, 0.14, 6),
    cityFlag: createPennantGeo(),

    // Robber
    robberPedestalLower: new THREE.CylinderGeometry(0.145, 0.175, 0.072, 12),
    robberPedestalUpper: new THREE.CylinderGeometry(0.118, 0.142, 0.034, 10),
    robberRockShard: new THREE.DodecahedronGeometry(0.036, 0),
    robberAuraRing: new THREE.RingGeometry(0.165, 0.24, 28),
    robberCloakSkirt: createTatteredCloakGeo(),
    robberCloakBody: new THREE.CylinderGeometry(0.072, 0.095, 0.14, 14),
    robberBelt: new THREE.CylinderGeometry(0.086, 0.088, 0.024, 14),
    robberBuckle: new THREE.BoxGeometry(0.024, 0.026, 0.014),
    robberMantle: new THREE.CylinderGeometry(0.068, 0.125, 0.095, 14, 1, true),
    robberHoodCowl: new THREE.TorusGeometry(0.074, 0.028, 8, 16),
    robberFaceVoid: new THREE.SphereGeometry(0.062, 12, 10),
    robberHoodCone: new THREE.ConeGeometry(0.102, 0.165, 14),
    robberHoodBrow: new THREE.SphereGeometry(0.086, 12, 10),
    robberEye: new THREE.SphereGeometry(0.011, 8, 8),
    robberSack: new THREE.SphereGeometry(0.072, 12, 10),
    robberSackNeck: new THREE.CylinderGeometry(0.018, 0.032, 0.035, 8),
    robberStaff: new THREE.CylinderGeometry(0.011, 0.014, 0.44, 8),
    robberStaffCrook: new THREE.CylinderGeometry(0.011, 0.011, 0.075, 8),

    // Beacons
    vertexBeacon: new THREE.CylinderGeometry(0.12, 0.145, 0.075, 16),
    vertexRing: new THREE.RingGeometry(0.155, 0.225, 24),
    cityBeacon: new THREE.OctahedronGeometry(0.105, 0),
    edgeBeacon: new THREE.BoxGeometry(0.56, 0.075, 0.15),
  };
}

function createPieceMaterials(): PieceMaterials {
  const colors: PlayerColor[] = ['red', 'blue', 'white', 'orange'];
  const main = {} as Record<PlayerColor, THREE.MeshStandardMaterial>;
  const accent = {} as Record<PlayerColor, THREE.MeshStandardMaterial>;

  for (const c of colors) {
    const baseColor = new THREE.Color(PLAYER_HEX_COLORS[c]);
    const roofColor =
      c === 'white'
        ? new THREE.Color('#334155')
        : baseColor.clone().multiplyScalar(0.62);
    main[c] = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: c === 'white' ? 0.38 : 0.44,
      metalness: 0.08,
    });
    accent[c] = new THREE.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.52,
      metalness: 0.08,
    });
  }

  return {
    main,
    accent,
    stone: new THREE.MeshStandardMaterial({
      color: '#9c968b',
      roughness: 0.88,
    }),
    stoneDark: new THREE.MeshStandardMaterial({
      color: '#686259',
      roughness: 0.9,
    }),
    woodTrim: new THREE.MeshStandardMaterial({
      color: '#4f2d15',
      roughness: 0.86,
    }),
    door: new THREE.MeshStandardMaterial({
      color: '#3b200e',
      roughness: 0.84,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: '#f5c451',
      emissive: '#784e00',
      emissiveIntensity: 0.15,
      roughness: 0.28,
      metalness: 0.82,
    }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: '#ffe082',
      emissive: '#ff9e1b',
      emissiveIntensity: 0.92,
      roughness: 0.25,
    }),
    smoke: new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.5,
      roughness: 0.95,
      depthWrite: false,
    }),
    robberObsidian: new THREE.MeshStandardMaterial({
      color: '#1b1d24',
      roughness: 0.42,
      metalness: 0.28,
    }),
    robberCloak: new THREE.MeshStandardMaterial({
      color: '#1e2028',
      roughness: 0.82,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
    robberMantle: new THREE.MeshStandardMaterial({
      color: '#333845',
      roughness: 0.76,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    robberFaceVoid: new THREE.MeshStandardMaterial({
      color: '#07080b',
      roughness: 0.95,
    }),
    robberEye: new THREE.MeshStandardMaterial({
      color: '#ff5533',
      emissive: '#ff2a00',
      emissiveIntensity: 1.75,
      roughness: 0.2,
    }),
    robberSack: new THREE.MeshStandardMaterial({
      color: '#96744c',
      roughness: 0.88,
    }),
    robberAura: new THREE.MeshBasicMaterial({
      color: '#b91c1c',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    affordBase: new THREE.MeshBasicMaterial({
      color: '#ffd43b',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
    affordHover: new THREE.MeshBasicMaterial({
      color: '#51cf66',
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    }),
    mutedBase: new THREE.MeshBasicMaterial({
      color: '#e9d8a6',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    }),
    mutedHover: new THREE.MeshBasicMaterial({
      color: '#fcc419',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
    cityAffordBase: new THREE.MeshBasicMaterial({
      color: '#51cf66',
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    }),
    cityAffordHover: new THREE.MeshBasicMaterial({
      color: '#ffd43b',
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    }),
    cityMutedBase: new THREE.MeshBasicMaterial({
      color: '#94d2bd',
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
    }),
    cityMutedHover: new THREE.MeshBasicMaterial({
      color: '#74c0fc',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
    ghostMain: new THREE.MeshStandardMaterial({
      color: '#69db7c',
      emissive: '#2b8a3e',
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.68,
      roughness: 0.35,
    }),
    ghostAccent: new THREE.MeshStandardMaterial({
      color: '#ffd43b',
      emissive: '#e67700',
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.74,
      roughness: 0.35,
    }),
  };
}

interface ChimneySmokeProps {
  x: number;
  baseY: number;
  z: number;
  phaseOffset: number;
  geo: THREE.SphereGeometry;
  mat: THREE.MeshStandardMaterial;
}

const ChimneySmoke: React.FC<ChimneySmokeProps> = React.memo(
  ({ x, baseY, z, phaseOffset, geo, mat }) => {
    const puff0Ref = useRef<THREE.Mesh>(null);
    const puff1Ref = useRef<THREE.Mesh>(null);
    const puff2Ref = useRef<THREE.Mesh>(null);

    useFrame(({ clock }) => {
      const t = clock.getElapsedTime() * 0.42 + phaseOffset;
      const refs = [puff0Ref.current, puff1Ref.current, puff2Ref.current];
      for (let i = 0; i < 3; i++) {
        const mesh = refs[i];
        if (!mesh) continue;
        const cycle = (t + i / 3) % 1;
        mesh.position.set(
          x + Math.sin(cycle * Math.PI * 2 + i) * 0.018 + cycle * 0.028,
          baseY + cycle * 0.16,
          z + Math.cos(cycle * Math.PI * 2) * 0.012 - cycle * 0.015
        );
        const s = 0.55 + Math.sin(cycle * Math.PI) * 0.85;
        mesh.scale.setScalar(Math.max(0.15, s));
      }
    });

    return (
      <>
        <mesh ref={puff0Ref} geometry={geo} material={mat} />
        <mesh ref={puff1Ref} geometry={geo} material={mat} />
        <mesh ref={puff2Ref} geometry={geo} material={mat} />
      </>
    );
  }
);
ChimneySmoke.displayName = 'ChimneySmoke';

interface SettlementMeshProps {
  x: number;
  z: number;
  mainMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  geos: PieceGeometries;
  mats: PieceMaterials;
  isGhost?: boolean;
}

const SettlementMesh: React.FC<SettlementMeshProps> = React.memo(
  ({ x, z, mainMat, accentMat, geos, mats, isGhost = false }) => {
    const phaseOffset = useMemo(() => (Math.abs(x * 3.7 + z * 5.3) % 1) * 3, [x, z]);

    return (
      <group position={[x, 0.2, z]}>
        {/* Carved stone foundation courtyard + doorstep */}
        <mesh
          geometry={geos.settlementPlinth}
          material={isGhost ? mainMat : mats.stone}
          position={[0, 0.016, 0]}
          castShadow={!isGhost}
          receiveShadow={!isGhost}
        />
        <mesh
          geometry={geos.settlementStep}
          material={isGhost ? mainMat : mats.stoneDark}
          position={[0.03, 0.008, 0.13]}
          receiveShadow={!isGhost}
        />
        {!isGhost &&
          [
            [-0.118, -0.106],
            [0.118, -0.106],
            [0.118, 0.106],
          ].map(([cx, cz], idx) => (
            <mesh
              key={`curb_${idx}`}
              geometry={geos.settlementCurbPost}
              material={mats.stoneDark}
              position={[cx, 0.022, cz]}
              castShadow
            />
          ))}

        {/* Cottage walls in vivid player color */}
        <mesh
          geometry={geos.settlementBody}
          material={mainMat}
          position={[0, 0.102, 0]}
          castShadow={!isGhost}
          receiveShadow={!isGhost}
        />

        {/* Half-timbered framing */}
        {!isGhost && (
          <>
            {[
              [-0.096, -0.086],
              [0.096, -0.086],
              [-0.096, 0.086],
              [0.096, 0.086],
            ].map(([tx, tz], i) => (
              <mesh
                key={i}
                geometry={geos.settlementTimberPost}
                material={mats.woodTrim}
                position={[tx, 0.102, tz]}
                castShadow
              />
            ))}
            <mesh
              geometry={geos.settlementTimberBeam}
              material={mats.woodTrim}
              position={[0, 0.162, 0]}
            />
            <mesh
              geometry={geos.settlementTimberMid}
              material={mats.woodTrim}
              position={[0, 0.094, 0]}
            />
          </>
        )}

        {/* Steeply pitched overhanging roof + ridge */}
        <mesh
          geometry={geos.settlementRoof}
          material={accentMat}
          position={[0, 0.168, 0]}
          castShadow={!isGhost}
          receiveShadow={!isGhost}
        />
        <mesh
          geometry={geos.settlementRidge}
          material={isGhost ? accentMat : mats.woodTrim}
          position={[0, 0.298, 0]}
          castShadow={!isGhost}
        />

        {/* Dormer accent on left roof slope */}
        <mesh
          geometry={geos.settlementDormerBox}
          material={mainMat}
          position={[-0.072, 0.214, 0.01]}
          castShadow={!isGhost}
        />
        <mesh
          geometry={geos.settlementDormerRoof}
          material={accentMat}
          position={[-0.072, 0.242, 0.01]}
          castShadow={!isGhost}
        />
        {!isGhost && (
          <mesh
            geometry={geos.settlementDormerWindow}
            material={mats.windowGlow}
            position={[-0.111, 0.214, 0.01]}
          />
        )}

        {/* Stone chimney + cap + animated smoke puffs */}
        <mesh
          geometry={geos.settlementChimney}
          material={isGhost ? accentMat : mats.stoneDark}
          position={[0.064, 0.274, -0.055]}
          castShadow={!isGhost}
        />
        <mesh
          geometry={geos.settlementChimneyCap}
          material={isGhost ? accentMat : mats.stone}
          position={[0.064, 0.334, -0.055]}
          castShadow={!isGhost}
        />
        {!isGhost && (
          <ChimneySmoke
            x={0.064}
            baseY={0.352}
            z={-0.055}
            phaseOffset={phaseOffset}
            geo={geos.smokePuff}
            mat={mats.smoke}
          />
        )}

        {/* Player-colored heraldic banner on courtyard corner */}
        <mesh
          geometry={geos.settlementBannerPole}
          material={isGhost ? accentMat : mats.woodTrim}
          position={[-0.118, 0.122, 0.11]}
          castShadow={!isGhost}
        />
        <mesh
          geometry={geos.settlementBannerBar}
          material={isGhost ? accentMat : mats.woodTrim}
          position={[-0.118, 0.2, 0.11]}
          rotation={[0, 0, Math.PI / 2]}
        />
        <mesh
          geometry={geos.settlementBanner}
          material={mainMat}
          position={[-0.118, 0.15, 0.114]}
          castShadow={!isGhost}
        />
        {!isGhost && (
          <mesh
            geometry={geos.settlementBannerFinial}
            material={mats.gold}
            position={[-0.118, 0.216, 0.11]}
          />
        )}

        {/* Arched oak door & warm glowing amber windows */}
        {!isGhost && (
          <>
            <mesh
              geometry={geos.settlementDoorFrame}
              material={mats.stoneDark}
              position={[0.032, 0.078, 0.094]}
            />
            <mesh
              geometry={geos.settlementDoor}
              material={mats.door}
              position={[0.032, 0.065, 0.097]}
            />
            <mesh
              geometry={geos.settlementDoorArch}
              material={mats.door}
              position={[0.032, 0.096, 0.097]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <mesh
              geometry={geos.settlementWindowFront}
              material={mats.windowGlow}
              position={[-0.052, 0.118, 0.096]}
            />
            <mesh
              geometry={geos.settlementWindowSide}
              material={mats.windowGlow}
              position={[0.106, 0.118, 0]}
            />
            <mesh
              geometry={geos.settlementWindowSide}
              material={mats.windowGlow}
              position={[-0.106, 0.118, 0]}
            />
          </>
        )}
      </group>
    );
  }
);
SettlementMesh.displayName = 'SettlementMesh';

interface CityMeshProps {
  x: number;
  z: number;
  mainMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  geos: PieceGeometries;
  mats: PieceMaterials;
  isGhost?: boolean;
}

const CityMesh: React.FC<CityMeshProps> = React.memo(
  ({ x, z, mainMat, accentMat, geos, mats, isGhost = false }) => {
    const flagGroupRef = useRef<THREE.Group>(null);
    const phaseOffset = useMemo(() => (Math.abs(x * 4.1 + z * 2.9) % 1) * 4, [x, z]);

    useFrame(({ clock }) => {
      const grp = flagGroupRef.current;
      if (!grp || isGhost) return;
      const t = clock.getElapsedTime() + phaseOffset;
      grp.rotation.y = Math.sin(t * 4.2) * 0.28 + Math.sin(t * 7.8) * 0.09;
      grp.scale.x = 1 + Math.sin(t * 6.5) * 0.08;
    });

    const turretOffsets: Array<[number, number]> = [
      [-0.134, -0.124],
      [0.134, -0.124],
      [-0.134, 0.124],
      [0.134, 0.124],
    ];
    const merlonPositions: Array<[number, number]> = [
      [-0.072, -0.12],
      [0, -0.12],
      [0.072, -0.12],
      [-0.072, 0.12],
      [0.072, 0.12],
      [-0.13, -0.056],
      [-0.13, 0],
      [-0.13, 0.056],
      [0.13, -0.056],
      [0.13, 0],
      [0.13, 0.056],
    ];

    return (
      <group position={[x, 0.2, z]}>
        {/* Tiered stone bastion plinth */}
        <mesh
          geometry={geos.cityPlinth1}
          material={isGhost ? mainMat : mats.stone}
          position={[0, 0.016, 0]}
          castShadow={!isGhost}
          receiveShadow={!isGhost}
        />
        <mesh
          geometry={geos.cityPlinth2}
          material={isGhost ? mainMat : mats.stoneDark}
          position={[0, 0.048, 0]}
          castShadow={!isGhost}
          receiveShadow={!isGhost}
        />

        {/* Curtain walls */}
        <mesh
          geometry={geos.cityKeep}
          material={mainMat}
          position={[0, 0.146, 0]}
          castShadow={!isGhost}
          receiveShadow={!isGhost}
        />
        <mesh
          geometry={geos.cityKeepTrim}
          material={isGhost ? accentMat : mats.stone}
          position={[0, 0.228, 0]}
        />

        {/* Crenellated battlements / merlons */}
        {merlonPositions.map(([mx, mz], idx) => (
          <mesh
            key={`merlon_${idx}`}
            geometry={geos.cityMerlon}
            material={isGhost ? accentMat : mats.stone}
            position={[mx, 0.252, mz]}
            castShadow={!isGhost}
          />
        ))}

        {/* 4 Sculpted Corner Turrets with stone corbel collars & bell domes */}
        {turretOffsets.map(([tx, tz], i) => (
          <group key={i} position={[tx, 0, tz]}>
            <mesh
              geometry={geos.cityTurret}
              material={mainMat}
              position={[0, 0.17, 0]}
              castShadow={!isGhost}
            />
            <mesh
              geometry={geos.cityTurretCollar}
              material={isGhost ? mainMat : mats.stone}
              position={[0, 0.298, 0]}
            />
            <mesh
              geometry={geos.cityTurretDome}
              material={accentMat}
              position={[0, 0.308, 0]}
              castShadow={!isGhost}
            />
            <mesh
              geometry={geos.cityTurretFinial}
              material={isGhost ? accentMat : mats.gold}
              position={[0, 0.422, 0]}
            />
            {!isGhost && (
              <mesh
                geometry={geos.cityTurretSlit}
                material={mats.windowGlow}
                position={[0, 0.22, tz > 0 ? 0.056 : -0.056]}
              />
            )}
          </group>
        ))}

        {/* Towering central royal keep, lantern belfry, bell dome & golden finial */}
        <mesh
          geometry={geos.citySpire}
          material={mainMat}
          position={[0, 0.29, 0]}
          castShadow={!isGhost}
        />
        <mesh
          geometry={geos.citySpireCollar}
          material={isGhost ? mainMat : mats.stone}
          position={[0, 0.425, 0]}
        />
        <mesh
          geometry={geos.cityLantern}
          material={mainMat}
          position={[0, 0.472, 0]}
          castShadow={!isGhost}
        />
        {!isGhost &&
          [
            [0, 0.071, 0],
            [0, -0.071, 0],
            [0.071, 0, Math.PI / 2],
            [-0.071, 0, Math.PI / 2],
          ].map(([lx, lz, rotY], idx) => (
            <mesh
              key={`belfry_${idx}`}
              geometry={geos.cityLanternWindow}
              material={mats.windowGlow}
              position={[lx, 0.472, lz]}
              rotation={[0, rotY, 0]}
            />
          ))}
        <mesh
          geometry={geos.cityRoyalDome}
          material={accentMat}
          position={[0, 0.508, 0]}
          castShadow={!isGhost}
        />
        <mesh
          geometry={geos.cityGoldOrb}
          material={isGhost ? accentMat : mats.gold}
          position={[0, 0.662, 0]}
        />
        <mesh
          geometry={geos.cityGoldFinial}
          material={isGhost ? accentMat : mats.gold}
          position={[0, 0.695, 0]}
        />

        {/* Fluttering pennant flag atop front-right turret mast */}
        <group position={[0.134, 0.435, 0.124]}>
          <mesh
            geometry={geos.cityFlagPole}
            material={isGhost ? accentMat : mats.woodTrim}
            position={[0, 0.06, 0]}
          />
          <group ref={flagGroupRef} position={[0, 0.104, 0]}>
            <mesh
              geometry={geos.cityFlag}
              material={mainMat}
              castShadow={!isGhost}
            />
          </group>
        </group>

        {/* Castle chimney & gentle smoke wisp */}
        <mesh
          geometry={geos.cityChimney}
          material={isGhost ? accentMat : mats.stoneDark}
          position={[-0.088, 0.255, -0.078]}
          castShadow={!isGhost}
        />
        <mesh
          geometry={geos.cityChimneyCap}
          material={isGhost ? accentMat : mats.stone}
          position={[-0.088, 0.312, -0.078]}
        />
        {!isGhost && (
          <ChimneySmoke
            x={-0.088}
            baseY={0.33}
            z={-0.078}
            phaseOffset={phaseOffset + 1.2}
            geo={geos.smokePuff}
            mat={mats.smoke}
          />
        )}

        {/* Arched gatehouse & warm glowing castle windows */}
        {!isGhost && (
          <>
            <mesh
              geometry={geos.cityGatehouse}
              material={mats.stone}
              position={[0, 0.128, 0.132]}
              castShadow
            />
            <mesh
              geometry={geos.cityGateStep}
              material={mats.stoneDark}
              position={[0, 0.072, 0.155]}
            />
            <mesh
              geometry={geos.cityGateDoor}
              material={mats.door}
              position={[0, 0.106, 0.144]}
            />
            <mesh
              geometry={geos.cityGateArch}
              material={mats.door}
              position={[0, 0.148, 0.144]}
              rotation={[Math.PI / 2, 0, 0]}
            />
            <mesh
              geometry={geos.cityWindow}
              material={mats.windowGlow}
              position={[0.14, 0.16, 0]}
            />
            <mesh
              geometry={geos.cityWindow}
              material={mats.windowGlow}
              position={[-0.14, 0.16, 0]}
            />
          </>
        )}
      </group>
    );
  }
);
CityMesh.displayName = 'CityMesh';

interface RoadMeshProps {
  edge: Edge;
  mainMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  geos: PieceGeometries;
  mats: PieceMaterials;
  isGhost?: boolean;
}

const RoadMesh: React.FC<RoadMeshProps> = React.memo(
  ({ edge, mainMat, accentMat, geos, mats, isGhost = false }) => (
    <group position={[edge.x, 0.2, edge.z]} rotation={[0, edge.angle, 0]}>
      {/* Stone curb foundation sitting flush at y = 0.20 */}
      <mesh
        geometry={geos.roadCurb}
        material={isGhost ? mainMat : mats.stone}
        position={[0, 0.016, 0]}
        castShadow={!isGhost}
        receiveShadow={!isGhost}
      />
      {/* Carved stone side edging rails */}
      {!isGhost && (
        <>
          <mesh
            geometry={geos.roadEdgeRail}
            material={mats.stoneDark}
            position={[0, 0.028, 0.072]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.roadEdgeRail}
            material={mats.stoneDark}
            position={[0, 0.028, -0.072]}
            castShadow
            receiveShadow
          />
        </>
      )}
      {/* Vivid player-colored paved roadbed */}
      <mesh
        geometry={geos.roadBase}
        material={mainMat}
        position={[0, 0.038, 0]}
        castShadow={!isGhost}
        receiveShadow={!isGhost}
      />
      {/* Carved cobblestone segments */}
      {[-0.225, -0.135, -0.045, 0.045, 0.135, 0.225].map((cx, idx) => (
        <mesh
          key={idx}
          geometry={geos.roadCobble}
          material={accentMat}
          position={[cx, 0.062, idx % 2 === 0 ? 0.008 : -0.008]}
          castShadow={!isGhost}
        />
      ))}
      {/* Carved stone end pillars with player-colored caps */}
      {!isGhost &&
        [
          [-0.295, -0.072],
          [-0.295, 0.072],
          [0.295, -0.072],
          [0.295, 0.072],
        ].map(([bx, bz], idx) => (
          <group key={`pillar_${idx}`} position={[bx, 0, bz]}>
            <mesh
              geometry={geos.roadPillar}
              material={mats.stone}
              position={[0, 0.032, 0]}
              castShadow
            />
            <mesh
              geometry={geos.roadPillarCap}
              material={mainMat}
              position={[0, 0.07, 0]}
              castShadow
            />
          </group>
        ))}
    </group>
  )
);
RoadMesh.displayName = 'RoadMesh';

interface RobberMeshProps {
  robberHex: Hex | undefined;
  geos: PieceGeometries;
  mats: PieceMaterials;
}

const RobberMesh: React.FC<RobberMeshProps> = React.memo(
  ({ robberHex, geos, mats }) => {
    const groupRef = useRef<THREE.Group>(null);
    const bodyRef = useRef<THREE.Group>(null);
    const auraRef = useRef<THREE.Mesh>(null);
    const initializedRef = useRef(false);
    const fromPosRef = useRef(new THREE.Vector3());
    const toPosRef = useRef(new THREE.Vector3());
    const hopProgressRef = useRef(1);
    const isHoppingRef = useRef(false);

    const targetPos = useMemo(() => {
      if (!robberHex) return new THREE.Vector3(0, 0.21, 0);
      if (robberHex.numberToken === null) {
        // Desert: open flat center sand clear of the oasis pool, palms, dunes & cacti
        return new THREE.Vector3(
          robberHex.x - 0.06,
          0.208,
          robberHex.z + 0.04
        );
      }
      // Numbered hexes: open clearing beside the number token, clear of crags, kilns, windmills & front plaque
      let offsetX = 0.28;
      let offsetZ = 0.16;
      let baseY = 0.224;
      if (robberHex.terrain === 'ore') {
        offsetX = 0.26;
        offsetZ = 0.2;
        baseY = 0.232;
      } else if (robberHex.terrain === 'brick') {
        offsetX = -0.27;
        offsetZ = 0.06;
        baseY = 0.234;
      } else if (robberHex.terrain === 'wheat') {
        offsetX = -0.28;
        offsetZ = 0.16;
        baseY = 0.222;
      }
      return new THREE.Vector3(
        robberHex.x + offsetX,
        baseY,
        robberHex.z + offsetZ
      );
    }, [robberHex]);

    useEffect(() => {
      if (!initializedRef.current) {
        toPosRef.current.copy(targetPos);
        fromPosRef.current.copy(targetPos);
        if (groupRef.current) {
          groupRef.current.position.copy(targetPos);
        }
        initializedRef.current = true;
        return;
      }
      if (!toPosRef.current.equals(targetPos)) {
        if (groupRef.current) {
          fromPosRef.current.copy(groupRef.current.position);
          fromPosRef.current.y = targetPos.y;
        } else {
          fromPosRef.current.copy(toPosRef.current);
        }
        toPosRef.current.copy(targetPos);
        hopProgressRef.current = 0;
        isHoppingRef.current = true;
      }
    }, [targetPos]);

    useFrame(({ clock }, delta) => {
      const grp = groupRef.current;
      const body = bodyRef.current;
      const aura = auraRef.current;
      const elapsed = clock.getElapsedTime();

      if (grp) {
        if (!initializedRef.current) {
          grp.position.copy(targetPos);
          toPosRef.current.copy(targetPos);
          fromPosRef.current.copy(targetPos);
          initializedRef.current = true;
        } else if (isHoppingRef.current) {
          hopProgressRef.current = Math.min(
            1,
            hopProgressRef.current + delta * 1.85
          );
          const raw = hopProgressRef.current;
          const eased = raw * raw * (3 - 2 * raw);
          const arcY = Math.sin(eased * Math.PI) * 0.56;

          grp.position.set(
            THREE.MathUtils.lerp(
              fromPosRef.current.x,
              toPosRef.current.x,
              eased
            ),
            THREE.MathUtils.lerp(
              fromPosRef.current.y,
              toPosRef.current.y,
              eased
            ) + arcY,
            THREE.MathUtils.lerp(
              fromPosRef.current.z,
              toPosRef.current.z,
              eased
            )
          );

          if (body) {
            body.rotation.x = Math.sin(eased * Math.PI * 2) * 0.14;
            const dx = toPosRef.current.x - fromPosRef.current.x;
            const dz = toPosRef.current.z - fromPosRef.current.z;
            if (Math.hypot(dx, dz) > 0.01) {
              body.rotation.y = Math.atan2(dx, dz);
            }
          }

          if (raw >= 1) {
            isHoppingRef.current = false;
            grp.position.copy(toPosRef.current);
            if (body) body.rotation.x = 0;
          }
        } else {
          grp.position.copy(toPosRef.current);
          if (body) {
            body.position.y = Math.sin(elapsed * 2.4) * 0.008;
            body.rotation.z = Math.sin(elapsed * 1.55) * 0.028;
            body.rotation.y = Math.sin(elapsed * 0.85) * 0.14;
            body.rotation.x = 0;
          }
        }
      }

      if (aura) {
        const pulse = 1 + Math.sin(elapsed * 3.4) * 0.09;
        aura.scale.set(pulse, pulse, 1);
        mats.robberAura.opacity = 0.34 + Math.sin(elapsed * 3.4) * 0.14;
      }
    });

    const obsidianShards: Array<[number, number, number, number]> = [
      [0.135, 0.02, 0.04, 0.4],
      [-0.125, 0.02, 0.07, 1.1],
      [0.05, 0.02, -0.135, 2.2],
      [-0.08, 0.02, -0.115, 0.8],
    ];

    return (
      <group ref={groupRef}>
        {/* Pulsing dark-crimson ground aura ring */}
        <mesh
          ref={auraRef}
          geometry={geos.robberAuraRing}
          material={mats.robberAura}
          position={[0, 0.012, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />

        {/* Rocky obsidian circular pedestal */}
        <mesh
          geometry={geos.robberPedestalLower}
          material={mats.robberObsidian}
          position={[0, -0.008, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.robberPedestalUpper}
          material={mats.robberObsidian}
          position={[0, 0.036, 0]}
          castShadow
          receiveShadow
        />
        {obsidianShards.map(([sx, sy, sz, rot], idx) => (
          <mesh
            key={`shard_${idx}`}
            geometry={geos.robberRockShard}
            material={mats.robberObsidian}
            position={[sx, sy, sz]}
            rotation={[rot, rot * 1.3, 0]}
            scale={[0.8, 1.1, 0.7]}
            castShadow
          />
        ))}

        {/* Animated bandit figure */}
        <group ref={bodyRef}>
          {/* Flared tattered dark cloak skirt */}
          <mesh
            geometry={geos.robberCloakSkirt}
            material={mats.robberCloak}
            position={[0, 0.17, 0]}
            castShadow
          />
          {/* Torso & belted waist */}
          <mesh
            geometry={geos.robberCloakBody}
            material={mats.robberCloak}
            position={[0, 0.31, 0]}
            castShadow
          />
          <mesh
            geometry={geos.robberBelt}
            material={mats.woodTrim}
            position={[0, 0.255, 0]}
          />
          <mesh
            geometry={geos.robberBuckle}
            material={mats.gold}
            position={[0, 0.255, 0.086]}
          />

          {/* Draped shoulder mantle */}
          <mesh
            geometry={geos.robberMantle}
            material={mats.robberMantle}
            position={[0, 0.375, 0]}
            scale={[1.08, 1, 1.02]}
            castShadow
          />

          {/* Hood cowl collar, shadowed face void, pointed hood & glowing eyes */}
          <mesh
            geometry={geos.robberHoodCowl}
            material={mats.robberMantle}
            position={[0, 0.425, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          />
          <mesh
            geometry={geos.robberFaceVoid}
            material={mats.robberFaceVoid}
            position={[0, 0.468, 0.014]}
          />
          <mesh
            geometry={geos.robberHoodBrow}
            material={mats.robberCloak}
            position={[0, 0.49, -0.015]}
            scale={[1.06, 0.96, 1.18]}
            castShadow
          />
          <mesh
            geometry={geos.robberHoodCone}
            material={mats.robberCloak}
            position={[0, 0.565, -0.036]}
            rotation={[-0.28, 0, 0]}
            castShadow
          />
          {/* Two eerie subtle glowing eyes */}
          <mesh
            geometry={geos.robberEye}
            material={mats.robberEye}
            position={[-0.022, 0.468, 0.066]}
          />
          <mesh
            geometry={geos.robberEye}
            material={mats.robberEye}
            position={[0.022, 0.468, 0.066]}
          />

          {/* Bulging burlap loot sack slung over left shoulder */}
          <group position={[-0.1, 0.34, -0.045]} rotation={[0.22, 0, 0.36]}>
            <mesh
              geometry={geos.robberSack}
              material={mats.robberSack}
              scale={[1, 1.22, 0.92]}
              castShadow
            />
            <mesh
              geometry={geos.robberSackNeck}
              material={mats.robberSack}
              position={[0, 0.088, 0]}
            />
            <mesh
              geometry={geos.robberBelt}
              material={mats.woodTrim}
              position={[0, 0.075, 0]}
              scale={[0.3, 0.5, 0.3]}
            />
          </group>

          {/* Crooked wooden bandit staff on right side */}
          <group position={[0.125, 0.255, 0.045]} rotation={[0.06, 0, -0.08]}>
            <mesh
              geometry={geos.robberStaff}
              material={mats.woodTrim}
              castShadow
            />
            <mesh
              geometry={geos.robberStaffCrook}
              material={mats.woodTrim}
              position={[0.014, 0.235, 0.012]}
              rotation={[0.35, 0, -0.45]}
              castShadow
            />
          </group>
        </group>
      </group>
    );
  }
);
RobberMesh.displayName = 'RobberMesh';

interface VertexIndicatorProps {
  vertex: Vertex;
  isCityUpgrade: boolean;
  isAffordable: boolean;
  isSelected: boolean;
  geos: PieceGeometries;
  mats: PieceMaterials;
  onClick: (vertexId: string) => void;
}

const VertexIndicator: React.FC<VertexIndicatorProps> = React.memo(
  ({
    vertex,
    isCityUpgrade,
    isAffordable,
    isSelected,
    geos,
    mats,
    onClick,
  }) => {
    const [hovered, setHovered] = useState(false);
    const ringRef = useRef<THREE.Mesh>(null);
    const crownRef = useRef<THREE.Mesh>(null);

    useEffect(() => {
      return () => {
        if (hovered) document.body.style.cursor = 'auto';
      };
    }, [hovered]);

    useFrame(({ clock }) => {
      const t = clock.getElapsedTime();
      const ring = ringRef.current;
      if (ring) {
        const amp = isAffordable ? 0.14 : 0.06;
        const s = 1 + Math.sin(t * 5.0) * amp;
        ring.scale.set(s, s, 1);
      }
      const crown = crownRef.current;
      if (crown) {
        crown.rotation.y = t * 1.8;
        crown.position.y = Math.sin(t * 4.0) * 0.025;
      }
    });

    if (isSelected) return null;

    const mat = isCityUpgrade
      ? isAffordable
        ? hovered
          ? mats.cityAffordHover
          : mats.cityAffordBase
        : hovered
          ? mats.cityMutedHover
          : mats.cityMutedBase
      : isAffordable
        ? hovered
          ? mats.affordHover
          : mats.affordBase
        : hovered
          ? mats.mutedHover
          : mats.mutedBase;

    const handleOver = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHovered(true);
      document.body.style.cursor = 'pointer';
    };

    const handleOut = () => {
      setHovered(false);
      document.body.style.cursor = 'auto';
    };

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      setHovered(false);
      document.body.style.cursor = 'auto';
      onClick(vertex.id);
    };

    return (
      <group position={[vertex.x, isCityUpgrade ? 0.62 : 0.25, vertex.z]}>
        {isCityUpgrade ? (
          <mesh
            ref={crownRef}
            geometry={geos.cityBeacon}
            material={mat}
            scale={hovered ? 1.28 : isAffordable ? 1.0 : 0.85}
            onPointerOver={handleOver}
            onPointerOut={handleOut}
            onClick={handleClick}
          />
        ) : (
          <mesh
            geometry={geos.vertexBeacon}
            material={mat}
            scale={hovered ? 1.25 : isAffordable ? 1.0 : 0.82}
            onPointerOver={handleOver}
            onPointerOut={handleOut}
            onClick={handleClick}
          />
        )}
        <mesh
          ref={ringRef}
          geometry={geos.vertexRing}
          material={mat}
          position={[0, isCityUpgrade ? -0.395 : -0.028, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
          onClick={handleClick}
        />
      </group>
    );
  }
);
VertexIndicator.displayName = 'VertexIndicator';

interface EdgeIndicatorProps {
  edge: Edge;
  isAffordable: boolean;
  isSelected: boolean;
  geos: PieceGeometries;
  mats: PieceMaterials;
  onClick: (edgeId: string) => void;
}

const EdgeIndicator: React.FC<EdgeIndicatorProps> = React.memo(
  ({ edge, isAffordable, isSelected, geos, mats, onClick }) => {
    const [hovered, setHovered] = useState(false);
    const meshRef = useRef<THREE.Mesh>(null);

    useEffect(() => {
      return () => {
        if (hovered) document.body.style.cursor = 'auto';
      };
    }, [hovered]);

    useFrame(({ clock }) => {
      const mesh = meshRef.current;
      if (!mesh) return;
      const amp = isAffordable ? 0.08 : 0.03;
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 5.0) * amp;
      const s = hovered ? 1.18 : isAffordable ? pulse : pulse * 0.85;
      mesh.scale.set(1, s, s);
    });

    if (isSelected) return null;

    const mat = isAffordable
      ? hovered
        ? mats.affordHover
        : mats.affordBase
      : hovered
        ? mats.mutedHover
        : mats.mutedBase;

    const handleOver = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHovered(true);
      document.body.style.cursor = 'pointer';
    };

    const handleOut = () => {
      setHovered(false);
      document.body.style.cursor = 'auto';
    };

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      setHovered(false);
      document.body.style.cursor = 'auto';
      onClick(edge.id);
    };

    return (
      <mesh
        ref={meshRef}
        geometry={geos.edgeBeacon}
        material={mat}
        position={[edge.x, 0.24, edge.z]}
        rotation={[0, edge.angle, 0]}
        onPointerOver={handleOver}
        onPointerOut={handleOut}
        onClick={handleClick}
      />
    );
  }
);
EdgeIndicator.displayName = 'EdgeIndicator';

interface GhostPreviewProps {
  target: BuildTarget;
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  geos: PieceGeometries;
  mats: PieceMaterials;
}

const GhostPreview: React.FC<GhostPreviewProps> = React.memo(
  ({ target, vertices, edges, geos, mats }) => {
    useFrame(({ clock }) => {
      const t = clock.getElapsedTime();
      const pulse = 0.55 + Math.sin(t * 4.5) * 0.16;
      mats.ghostMain.opacity = pulse;
      mats.ghostAccent.opacity = Math.min(0.85, pulse + 0.08);
    });

    if (target.kind === 'road') {
      const edge = edges[target.id];
      if (!edge) return null;
      return (
        <group position={[0, 0.02, 0]}>
          <RoadMesh
            edge={edge}
            mainMat={mats.ghostMain}
            accentMat={mats.ghostAccent}
            geos={geos}
            mats={mats}
            isGhost
          />
        </group>
      );
    }

    const vertex = vertices[target.id];
    if (!vertex) return null;

    if (target.kind === 'settlement') {
      return (
        <group position={[0, 0.02, 0]}>
          <SettlementMesh
            x={vertex.x}
            z={vertex.z}
            mainMat={mats.ghostMain}
            accentMat={mats.ghostAccent}
            geos={geos}
            mats={mats}
            isGhost
          />
        </group>
      );
    }

    return (
      <group position={[0, 0.02, 0]}>
        <CityMesh
          x={vertex.x}
          z={vertex.z}
          mainMat={mats.ghostMain}
          accentMat={mats.ghostAccent}
          geos={geos}
          mats={mats}
          isGhost
        />
      </group>
    );
  }
);
GhostPreview.displayName = 'GhostPreview';

export interface BoardPiecesProps {
  players: Player[];
  hexes: Hex[];
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  robberHexId: string;
  legalSettlementVertexIds: string[];
  legalCityVertexIds: string[];
  legalEdgeIds: string[];
  canAffordRoad: boolean;
  canAffordSettlement: boolean;
  canAffordCity: boolean;
  selectedBuildTarget: BuildTarget | null;
  onSelectSettlementVertex: (vertexId: string) => void;
  onSelectCityVertex: (vertexId: string) => void;
  onSelectEdge: (edgeId: string) => void;
}

export const BoardPieces: React.FC<BoardPiecesProps> = React.memo(
  ({
    players,
    hexes,
    vertices,
    edges,
    robberHexId,
    legalSettlementVertexIds,
    legalCityVertexIds,
    legalEdgeIds,
    canAffordRoad,
    canAffordSettlement,
    canAffordCity,
    selectedBuildTarget,
    onSelectSettlementVertex,
    onSelectCityVertex,
    onSelectEdge,
  }) => {
    const geos = useMemo(() => createPieceGeometries(), []);
    const mats = useMemo(() => createPieceMaterials(), []);

    useEffect(() => {
      return () => {
        Object.values(geos).forEach((g: THREE.BufferGeometry) => g.dispose());
        Object.values(mats.main).forEach((m) => m.dispose());
        Object.values(mats.accent).forEach((m) => m.dispose());
        mats.stone.dispose();
        mats.stoneDark.dispose();
        mats.woodTrim.dispose();
        mats.door.dispose();
        mats.gold.dispose();
        mats.windowGlow.dispose();
        mats.smoke.dispose();
        mats.robberObsidian.dispose();
        mats.robberCloak.dispose();
        mats.robberMantle.dispose();
        mats.robberFaceVoid.dispose();
        mats.robberEye.dispose();
        mats.robberSack.dispose();
        mats.robberAura.dispose();
        mats.affordBase.dispose();
        mats.affordHover.dispose();
        mats.mutedBase.dispose();
        mats.mutedHover.dispose();
        mats.cityAffordBase.dispose();
        mats.cityAffordHover.dispose();
        mats.cityMutedBase.dispose();
        mats.cityMutedHover.dispose();
        mats.ghostMain.dispose();
        mats.ghostAccent.dispose();
      };
    }, [geos, mats]);

    const playerColorById = useMemo(() => {
      const map = new Map<number, PlayerColor>();
      for (const p of players) map.set(p.id, p.color);
      return map;
    }, [players]);

    const builtVertices = useMemo(
      () => Object.values(vertices).filter((v) => v.building !== null),
      [vertices]
    );

    const builtEdges = useMemo(
      () => Object.values(edges).filter((e) => e.road !== null),
      [edges]
    );

    const robberHex = useMemo(
      () => hexes.find((h) => h.id === robberHexId),
      [hexes, robberHexId]
    );

    return (
      <group>
        {/* Placed Roads */}
        {builtEdges.map((edge) => {
          const color = playerColorById.get(edge.road!.playerId) ?? 'red';
          return (
            <RoadMesh
              key={edge.id}
              edge={edge}
              mainMat={mats.main[color]}
              accentMat={mats.accent[color]}
              geos={geos}
              mats={mats}
            />
          );
        })}

        {/* Placed Settlements & Cities */}
        {builtVertices.map((vertex) => {
          const building = vertex.building!;
          const color = playerColorById.get(building.playerId) ?? 'red';
          if (
            selectedBuildTarget?.kind === 'city' &&
            selectedBuildTarget.id === vertex.id
          ) {
            return null;
          }
          if (building.type === 'city') {
            return (
              <CityMesh
                key={vertex.id}
                x={vertex.x}
                z={vertex.z}
                mainMat={mats.main[color]}
                accentMat={mats.accent[color]}
                geos={geos}
                mats={mats}
              />
            );
          }
          return (
            <SettlementMesh
              key={vertex.id}
              x={vertex.x}
              z={vertex.z}
              mainMat={mats.main[color]}
              accentMat={mats.accent[color]}
              geos={geos}
              mats={mats}
            />
          );
        })}

        {/* Animated Cloaked Robber */}
        <RobberMesh robberHex={robberHex} geos={geos} mats={mats} />

        {/* Interactive Legal Empty Settlement Vertex Indicators */}
        {legalSettlementVertexIds.map((vId) => {
          const v = vertices[vId];
          if (!v) return null;
          return (
            <VertexIndicator
              key={`ind_settle_${vId}`}
              vertex={v}
              isCityUpgrade={false}
              isAffordable={canAffordSettlement}
              isSelected={
                selectedBuildTarget?.kind === 'settlement' &&
                selectedBuildTarget.id === vId
              }
              geos={geos}
              mats={mats}
              onClick={onSelectSettlementVertex}
            />
          );
        })}

        {/* Interactive Upgradeable Settlement -> City Indicators */}
        {legalCityVertexIds.map((vId) => {
          const v = vertices[vId];
          if (!v) return null;
          return (
            <VertexIndicator
              key={`ind_city_${vId}`}
              vertex={v}
              isCityUpgrade
              isAffordable={canAffordCity}
              isSelected={
                selectedBuildTarget?.kind === 'city' &&
                selectedBuildTarget.id === vId
              }
              geos={geos}
              mats={mats}
              onClick={onSelectCityVertex}
            />
          );
        })}

        {/* Interactive Legal Edge Indicators */}
        {legalEdgeIds.map((eId) => {
          const e = edges[eId];
          if (!e) return null;
          return (
            <EdgeIndicator
              key={`ind_road_${eId}`}
              edge={e}
              isAffordable={canAffordRoad}
              isSelected={
                selectedBuildTarget?.kind === 'road' &&
                selectedBuildTarget.id === eId
              }
              geos={geos}
              mats={mats}
              onClick={onSelectEdge}
            />
          );
        })}

        {/* Glowing Translucent 3D Ghost Preview */}
        {selectedBuildTarget && (
          <GhostPreview
            target={selectedBuildTarget}
            vertices={vertices}
            edges={edges}
            geos={geos}
            mats={mats}
          />
        )}
      </group>
    );
  }
);

BoardPieces.displayName = 'BoardPieces';
export default BoardPieces;
