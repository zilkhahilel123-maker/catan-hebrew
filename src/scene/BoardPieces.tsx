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
  windowGlow: THREE.MeshStandardMaterial;
  robber: THREE.MeshStandardMaterial;
  robberHighlight: THREE.MeshStandardMaterial;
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
  roadBase: THREE.BoxGeometry;
  roadCobble: THREE.BoxGeometry;
  roadBollard: THREE.CylinderGeometry;
  // Settlement
  settlementPlinth: THREE.BoxGeometry;
  settlementBody: THREE.BoxGeometry;
  settlementTimberPost: THREE.BoxGeometry;
  settlementTimberBeam: THREE.BoxGeometry;
  settlementRoof: THREE.ExtrudeGeometry;
  settlementRidge: THREE.BoxGeometry;
  settlementChimney: THREE.BoxGeometry;
  settlementDoor: THREE.BoxGeometry;
  settlementWindowSide: THREE.BoxGeometry;
  settlementWindowFront: THREE.BoxGeometry;
  // City
  cityPlinth1: THREE.BoxGeometry;
  cityPlinth2: THREE.BoxGeometry;
  cityKeep: THREE.BoxGeometry;
  cityMerlon: THREE.BoxGeometry;
  cityGateFrame: THREE.BoxGeometry;
  cityGateDoor: THREE.BoxGeometry;
  cityWindow: THREE.BoxGeometry;
  cityTurret: THREE.CylinderGeometry;
  cityTurretCollar: THREE.CylinderGeometry;
  cityTurretCap: THREE.ConeGeometry;
  citySpire: THREE.CylinderGeometry;
  citySpireCap: THREE.ConeGeometry;
  cityFlagPole: THREE.CylinderGeometry;
  cityFlag: THREE.BoxGeometry;
  // Robber
  robberBase: THREE.CylinderGeometry;
  robberCloak: THREE.CylinderGeometry;
  robberShoulder: THREE.SphereGeometry;
  robberHead: THREE.SphereGeometry;
  // Interactive beacons
  vertexBeacon: THREE.CylinderGeometry;
  vertexRing: THREE.RingGeometry;
  cityBeacon: THREE.OctahedronGeometry;
  edgeBeacon: THREE.BoxGeometry;
}

function createGabledRoofGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Overhanging eaves wider than 0.21 cottage body
  shape.moveTo(-0.145, 0);
  shape.lineTo(0.145, 0);
  shape.lineTo(0, 0.115);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.245,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.1225);
  geo.computeVertexNormals();
  return geo;
}

function createPieceGeometries(): PieceGeometries {
  return {
    // Road
    roadCurb: new THREE.BoxGeometry(0.66, 0.036, 0.168),
    roadBase: new THREE.BoxGeometry(0.62, 0.04, 0.118),
    roadCobble: new THREE.BoxGeometry(0.082, 0.022, 0.092),
    roadBollard: new THREE.CylinderGeometry(0.014, 0.016, 0.076, 6),

    // Settlement
    settlementPlinth: new THREE.BoxGeometry(0.245, 0.036, 0.225),
    settlementBody: new THREE.BoxGeometry(0.21, 0.135, 0.19),
    settlementTimberPost: new THREE.BoxGeometry(0.024, 0.138, 0.024),
    settlementTimberBeam: new THREE.BoxGeometry(0.218, 0.02, 0.198),
    settlementRoof: createGabledRoofGeo(),
    settlementRidge: new THREE.BoxGeometry(0.026, 0.022, 0.252),
    settlementChimney: new THREE.BoxGeometry(0.042, 0.085, 0.042),
    settlementDoor: new THREE.BoxGeometry(0.046, 0.078, 0.012),
    settlementWindowSide: new THREE.BoxGeometry(0.008, 0.046, 0.054),
    settlementWindowFront: new THREE.BoxGeometry(0.042, 0.044, 0.008),

    // City
    cityPlinth1: new THREE.BoxGeometry(0.35, 0.036, 0.33),
    cityPlinth2: new THREE.BoxGeometry(0.31, 0.028, 0.29),
    cityKeep: new THREE.BoxGeometry(0.275, 0.175, 0.255),
    cityMerlon: new THREE.BoxGeometry(0.042, 0.034, 0.036),
    cityGateFrame: new THREE.BoxGeometry(0.102, 0.12, 0.012),
    cityGateDoor: new THREE.BoxGeometry(0.076, 0.102, 0.016),
    cityWindow: new THREE.BoxGeometry(0.008, 0.052, 0.034),
    cityTurret: new THREE.CylinderGeometry(0.052, 0.06, 0.26, 8),
    cityTurretCollar: new THREE.CylinderGeometry(0.062, 0.058, 0.025, 8),
    cityTurretCap: new THREE.ConeGeometry(0.068, 0.095, 8),
    citySpire: new THREE.CylinderGeometry(0.072, 0.084, 0.33, 8),
    citySpireCap: new THREE.ConeGeometry(0.092, 0.125, 8),
    cityFlagPole: new THREE.CylinderGeometry(0.007, 0.007, 0.11, 5),
    cityFlag: new THREE.BoxGeometry(0.085, 0.042, 0.008),

    // Robber
    robberBase: new THREE.CylinderGeometry(0.13, 0.155, 0.055, 16),
    robberCloak: new THREE.CylinderGeometry(0.085, 0.132, 0.3, 14),
    robberShoulder: new THREE.SphereGeometry(0.105, 12, 10),
    robberHead: new THREE.SphereGeometry(0.082, 12, 10),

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
        ? new THREE.Color('#64748b')
        : baseColor.clone().multiplyScalar(0.7);
    main[c] = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.48,
      metalness: 0.08,
    });
    accent[c] = new THREE.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.56,
      metalness: 0.06,
    });
  }

  return {
    main,
    accent,
    stone: new THREE.MeshStandardMaterial({
      color: '#9a958b',
      roughness: 0.9,
    }),
    stoneDark: new THREE.MeshStandardMaterial({
      color: '#6d675f',
      roughness: 0.92,
    }),
    woodTrim: new THREE.MeshStandardMaterial({
      color: '#523018',
      roughness: 0.88,
    }),
    door: new THREE.MeshStandardMaterial({
      color: '#3c210f',
      roughness: 0.86,
    }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: '#ffe082',
      emissive: '#ff9e1b',
      emissiveIntensity: 0.88,
      roughness: 0.3,
    }),
    robber: new THREE.MeshStandardMaterial({
      color: '#2c2f36',
      roughness: 0.68,
      metalness: 0.12,
    }),
    robberHighlight: new THREE.MeshStandardMaterial({
      color: '#434852',
      roughness: 0.55,
      metalness: 0.15,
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
  ({ x, z, mainMat, accentMat, geos, mats, isGhost = false }) => (
    <group position={[x, 0.19, z]}>
      {/* Stone foundation plinth */}
      <mesh
        geometry={geos.settlementPlinth}
        material={isGhost ? mainMat : mats.stone}
        position={[0, 0.018, 0]}
        castShadow={!isGhost}
        receiveShadow={!isGhost}
      />
      {/* Cottage walls */}
      <mesh
        geometry={geos.settlementBody}
        material={mainMat}
        position={[0, 0.102, 0]}
        castShadow={!isGhost}
        receiveShadow={!isGhost}
      />
      {/* Timber framing corner posts + top beam */}
      {!isGhost && (
        <>
          {[
            [-0.098, -0.088],
            [0.098, -0.088],
            [-0.098, 0.088],
            [0.098, 0.088],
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
        </>
      )}
      {/* Overhanging pitched roof */}
      <mesh
        geometry={geos.settlementRoof}
        material={accentMat}
        position={[0, 0.168, 0]}
        castShadow={!isGhost}
        receiveShadow={!isGhost}
      />
      {/* Ridge beam */}
      <mesh
        geometry={geos.settlementRidge}
        material={isGhost ? accentMat : mats.woodTrim}
        position={[0, 0.28, 0]}
        castShadow={!isGhost}
      />
      {/* Chimney */}
      <mesh
        geometry={geos.settlementChimney}
        material={isGhost ? accentMat : mats.stoneDark}
        position={[0.062, 0.255, -0.055]}
        castShadow={!isGhost}
      />
      {/* Front wooden door + warm glowing amber windows */}
      {!isGhost && (
        <>
          <mesh
            geometry={geos.settlementDoor}
            material={mats.door}
            position={[0.032, 0.074, 0.097]}
          />
          <mesh
            geometry={geos.settlementWindowFront}
            material={mats.windowGlow}
            position={[-0.052, 0.11, 0.097]}
          />
          <mesh
            geometry={geos.settlementWindowSide}
            material={mats.windowGlow}
            position={[0.107, 0.11, 0]}
          />
          <mesh
            geometry={geos.settlementWindowSide}
            material={mats.windowGlow}
            position={[-0.107, 0.11, 0]}
          />
        </>
      )}
    </group>
  )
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
    const turretOffsets: Array<[number, number]> = [
      [-0.132, -0.122],
      [0.132, -0.122],
      [-0.132, 0.122],
      [0.132, 0.122],
    ];
    const merlonPositions: Array<[number, number]> = [
      [-0.06, -0.116],
      [0.06, -0.116],
      [-0.06, 0.116],
      [0.06, 0.116],
      [-0.126, -0.05],
      [-0.126, 0.05],
      [0.126, -0.05],
      [0.126, 0.05],
    ];

    return (
      <group position={[x, 0.19, z]}>
        {/* Stepped stone bastion plinth */}
        <mesh
          geometry={geos.cityPlinth1}
          material={isGhost ? mainMat : mats.stone}
          position={[0, 0.018, 0]}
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

        {/* Keep walls */}
        <mesh
          geometry={geos.cityKeep}
          material={mainMat}
          position={[0, 0.148, 0]}
          castShadow={!isGhost}
          receiveShadow={!isGhost}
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

        {/* 4 Corner Turrets with stone collars & conical roofs */}
        {turretOffsets.map(([tx, tz], i) => (
          <group key={i} position={[tx, 0, tz]}>
            <mesh
              geometry={geos.cityTurret}
              material={mainMat}
              position={[0, 0.165, 0]}
              castShadow={!isGhost}
            />
            <mesh
              geometry={geos.cityTurretCollar}
              material={isGhost ? mainMat : mats.stone}
              position={[0, 0.292, 0]}
            />
            <mesh
              geometry={geos.cityTurretCap}
              material={accentMat}
              position={[0, 0.348, 0]}
              castShadow={!isGhost}
            />
          </group>
        ))}

        {/* Tall central citadel spire + pennant flag */}
        <mesh
          geometry={geos.citySpire}
          material={mainMat}
          position={[0, 0.22, 0]}
          castShadow={!isGhost}
        />
        <mesh
          geometry={geos.citySpireCap}
          material={accentMat}
          position={[0, 0.44, 0]}
          castShadow={!isGhost}
        />
        <mesh
          geometry={geos.cityFlagPole}
          material={isGhost ? accentMat : mats.woodTrim}
          position={[0, 0.54, 0]}
        />
        <mesh
          geometry={geos.cityFlag}
          material={mainMat}
          position={[0.042, 0.57, 0]}
        />

        {/* Arched gatehouse & warm glowing castle windows */}
        {!isGhost && (
          <>
            <mesh
              geometry={geos.cityGateFrame}
              material={mats.stone}
              position={[0, 0.112, 0.128]}
            />
            <mesh
              geometry={geos.cityGateDoor}
              material={mats.door}
              position={[0, 0.104, 0.132]}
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
    <group position={[edge.x, 0.195, edge.z]} rotation={[0, edge.angle, 0]}>
      {/* Stone curb bed */}
      <mesh
        geometry={geos.roadCurb}
        material={isGhost ? mainMat : mats.stone}
        position={[0, 0.018, 0]}
        castShadow={!isGhost}
        receiveShadow={!isGhost}
      />
      {/* Player-colored roadbed */}
      <mesh
        geometry={geos.roadBase}
        material={mainMat}
        position={[0, 0.044, 0]}
        castShadow={!isGhost}
        receiveShadow={!isGhost}
      />
      {/* Raised cobble / plank segments */}
      {[-0.22, -0.11, 0, 0.11, 0.22].map((cx, idx) => (
        <mesh
          key={idx}
          geometry={geos.roadCobble}
          material={accentMat}
          position={[cx, 0.07, 0]}
          castShadow={!isGhost}
        />
      ))}
      {/* Wooden end bollards */}
      {!isGhost &&
        [
          [-0.295, -0.068],
          [-0.295, 0.068],
          [0.295, -0.068],
          [0.295, 0.068],
        ].map(([bx, bz], idx) => (
          <mesh
            key={`bol_${idx}`}
            geometry={geos.roadBollard}
            material={mats.woodTrim}
            position={[bx, 0.042, bz]}
            castShadow
          />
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
    const initializedRef = useRef(false);

    const targetPos = useMemo(() => {
      if (!robberHex) return new THREE.Vector3(0, 0.22, 0);
      const offsetX = robberHex.numberToken !== null ? 0.28 : 0;
      const offsetZ = robberHex.numberToken !== null ? -0.24 : 0;
      return new THREE.Vector3(
        robberHex.x + offsetX,
        0.215,
        robberHex.z + offsetZ
      );
    }, [robberHex]);

    useFrame((_, delta) => {
      const grp = groupRef.current;
      if (!grp) return;
      if (!initializedRef.current) {
        grp.position.copy(targetPos);
        initializedRef.current = true;
        return;
      }
      const alpha = 1 - Math.exp(-9 * delta);
      grp.position.lerp(targetPos, alpha);
    });

    return (
      <group ref={groupRef}>
        <mesh
          geometry={geos.robberBase}
          material={mats.robber}
          position={[0, 0.028, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.robberCloak}
          material={mats.robber}
          position={[0, 0.2, 0]}
          castShadow
        />
        <mesh
          geometry={geos.robberShoulder}
          material={mats.robberHighlight}
          position={[0, 0.34, 0]}
          scale={[1.05, 0.72, 1.05]}
          castShadow
        />
        <mesh
          geometry={geos.robberHead}
          material={mats.robber}
          position={[0, 0.43, 0]}
          castShadow
        />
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
      <group position={[vertex.x, isCityUpgrade ? 0.59 : 0.245, vertex.z]}>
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
          position={[0, isCityUpgrade ? -0.37 : -0.025, 0]}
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
        position={[edge.x, 0.235, edge.z]}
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
        <group position={[0, 0.025, 0]}>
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
        <group position={[0, 0.025, 0]}>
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
      <group position={[0, 0.025, 0]}>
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
        mats.windowGlow.dispose();
        mats.robber.dispose();
        mats.robberHighlight.dispose();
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
          // Hide existing settlement mesh if it's currently being previewed as a City ghost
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

        {/* Animated Robber */}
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
