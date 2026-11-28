import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { BUILD_COSTS } from '../engine/types';
import {
  canAfford,
  getLegalCityVertices,
  getLegalRoadEdges,
  getLegalRobberHexes,
  getLegalSettlementVertices,
  useGameStore,
} from '../store/gameStore';
import { BoardPieces } from './BoardPieces';
import { Dice3D } from './Dice3D';
import { HexGrid } from './HexTile';
import { SeaRing } from './SeaRing';
import { WorldLife } from './WorldLife';

const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 10.2, 10.4);
const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0, 0.1, 0.15);
const SKY_SUN_DIR = new THREE.Vector3(-0.65, 0.28, -0.68).normalize();

/** OrbitControls with bounded cinematic limits and smooth camera reset support. */
const CameraRig: React.FC<{ resetToken: number }> = ({ resetToken }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isResettingRef = useRef(false);
  const prevTokenRef = useRef(resetToken);

  useEffect(() => {
    if (resetToken !== prevTokenRef.current) {
      prevTokenRef.current = resetToken;
      isResettingRef.current = true;
    }
  }, [resetToken]);

  useFrame((_, delta) => {
    if (!isResettingRef.current || !controlsRef.current) return;
    const alpha = 1 - Math.exp(-8 * delta);
    camera.position.lerp(DEFAULT_CAMERA_POS, alpha);
    controlsRef.current.target.lerp(DEFAULT_CAMERA_TARGET, alpha);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(DEFAULT_CAMERA_POS) < 0.03 &&
      controlsRef.current.target.distanceTo(DEFAULT_CAMERA_TARGET) < 0.03
    ) {
      camera.position.copy(DEFAULT_CAMERA_POS);
      controlsRef.current.target.copy(DEFAULT_CAMERA_TARGET);
      controlsRef.current.update();
      isResettingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[
        DEFAULT_CAMERA_TARGET.x,
        DEFAULT_CAMERA_TARGET.y,
        DEFAULT_CAMERA_TARGET.z,
      ]}
      enableDamping
      dampingFactor={0.08}
      minDistance={4.8}
      maxDistance={24.0}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2.08}
      enablePan
      panSpeed={0.75}
      onStart={() => {
        isResettingRef.current = false;
      }}
    />
  );
};

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uHorizonColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uZenithColor;
  uniform vec3 uSunGlowColor;

  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.15, 1.0);

    // Smooth horizon-to-zenith golden-hour sky gradient
    float horizonBlend = smoothstep(-0.02, 0.24, h);
    float zenithBlend = smoothstep(0.18, 0.78, h);
    vec3 sky = mix(uHorizonColor, uMidSkyColor, horizonBlend);
    sky = mix(sky, uZenithColor, zenithBlend);

    // Warm golden atmospheric scattering band near the sun azimuth
    float sunAlign = clamp(dot(dir, normalize(uSunDir)), 0.0, 1.0);
    float horizonFactor = 1.0 - smoothstep(0.0, 0.45, max(h, 0.0));
    sky += uSunGlowColor * pow(sunAlign, 3.0) * horizonFactor * 0.42;

    // Soft solar corona and golden sun disc
    float halo = pow(sunAlign, 24.0) * 0.48;
    float disc = smoothstep(0.9965, 0.9992, sunAlign) * 1.4;
    sky += uSunGlowColor * (halo + disc);

    gl_FragColor = vec4(sky, 1.0);
  }
`;

/** Expansive golden-hour sky dome blending seamlessly into the ocean mist horizon. */
const GoldenHourSkyDome: React.FC = React.memo(() => {
  const { geo, mat } = useMemo(() => {
    return {
      geo: new THREE.SphereGeometry(54, 48, 28),
      mat: new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uSunDir: { value: SKY_SUN_DIR.clone() },
          uHorizonColor: { value: new THREE.Color('#ddb98d') },
          uMidSkyColor: { value: new THREE.Color('#9ab2cb') },
          uZenithColor: { value: new THREE.Color('#4d78a8') },
          uSunGlowColor: { value: new THREE.Color('#ffd38a') },
        },
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  return <mesh geometry={geo} material={mat} raycast={() => null} />;
});
GoldenHourSkyDome.displayName = 'GoldenHourSkyDome';

/** Floating weathered wooden dice dock resting on the waves in front of the island. */
const DiceRaft: React.FC = React.memo(() => {
  const { deckGeo, railGeo, deckMat, railMat } = useMemo(() => {
    return {
      deckGeo: new THREE.BoxGeometry(1.42, 0.055, 0.88),
      railGeo: new THREE.BoxGeometry(1.46, 0.028, 0.06),
      deckMat: new THREE.MeshStandardMaterial({
        color: '#8f5d30',
        roughness: 0.88,
      }),
      railMat: new THREE.MeshStandardMaterial({
        color: '#5f3a19',
        roughness: 0.92,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      deckGeo.dispose();
      railGeo.dispose();
      deckMat.dispose();
      railMat.dispose();
    };
  }, [deckGeo, railGeo, deckMat, railMat]);

  return (
    <group position={[0, 0.032, 5.85]}>
      <mesh
        geometry={deckGeo}
        material={deckMat}
        receiveShadow
        castShadow
        raycast={() => null}
      />
      <mesh
        geometry={railGeo}
        material={railMat}
        position={[0, 0.025, 0.41]}
        castShadow
        raycast={() => null}
      />
      <mesh
        geometry={railGeo}
        material={railMat}
        position={[0, 0.025, -0.41]}
        castShadow
        raycast={() => null}
      />
    </group>
  );
});
DiceRaft.displayName = 'DiceRaft';

interface CloudClusterDef {
  basePos: [number, number, number];
  scale: number;
  speed: number;
  phase: number;
  rotY: number;
}

const DISTANT_CLOUD_CLUSTERS: CloudClusterDef[] = [
  { basePos: [-14.5, 3.6, -13.5], scale: 2.3, speed: 0.14, phase: 0.0, rotY: 0.4 },
  { basePos: [2.0, 4.2, -18.5], scale: 2.7, speed: 0.11, phase: 1.4, rotY: -0.2 },
  { basePos: [15.0, 3.8, -12.5], scale: 2.4, speed: 0.13, phase: 2.6, rotY: -0.5 },
  { basePos: [-18.5, 3.1, 2.5], scale: 2.1, speed: 0.16, phase: 3.9, rotY: 1.1 },
  { basePos: [18.5, 3.3, 3.5], scale: 2.2, speed: 0.15, phase: 4.9, rotY: -1.0 },
  { basePos: [-9.5, 3.5, 16.5], scale: 2.0, speed: 0.12, phase: 5.5, rotY: 0.25 },
];

const PUFF_OFFSETS: Array<{ pos: [number, number, number]; r: number }> = [
  { pos: [0, 0, 0], r: 0.62 },
  { pos: [-0.52, -0.09, 0.08], r: 0.45 },
  { pos: [0.50, -0.07, -0.06], r: 0.48 },
  { pos: [0.18, 0.15, 0.24], r: 0.40 },
  { pos: [-0.24, 0.11, -0.22], r: 0.38 },
];

/** Soft golden-hour clouds drifting high around the distant horizon perimeter. */
const DistantClouds: React.FC = React.memo(() => {
  const groupRefs = useRef<Array<THREE.Group | null>>([]);

  const { puffGeo, cloudMat } = useMemo(() => {
    return {
      puffGeo: new THREE.SphereGeometry(1, 12, 10),
      cloudMat: new THREE.MeshStandardMaterial({
        color: '#fff3df',
        emissive: '#f5cfa0',
        emissiveIntensity: 0.16,
        roughness: 0.96,
        metalness: 0.0,
        transparent: true,
        opacity: 0.72,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      puffGeo.dispose();
      cloudMat.dispose();
    };
  }, [puffGeo, cloudMat]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    DISTANT_CLOUD_CLUSTERS.forEach((c, idx) => {
      const grp = groupRefs.current[idx];
      if (!grp) return;
      grp.position.x = c.basePos[0] + Math.sin(t * c.speed + c.phase) * 0.9;
      grp.position.y =
        c.basePos[1] + Math.cos(t * c.speed * 1.3 + c.phase) * 0.12;
    });
  });

  return (
    <group>
      {DISTANT_CLOUD_CLUSTERS.map((c, idx) => (
        <group
          key={idx}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
          position={c.basePos}
          rotation={[0, c.rotY, 0]}
          scale={[c.scale * 1.45, c.scale * 0.48, c.scale * 0.85]}
        >
          {PUFF_OFFSETS.map((p, pIdx) => (
            <mesh
              key={pIdx}
              geometry={puffGeo}
              material={cloudMat}
              position={p.pos}
              scale={p.r}
              raycast={() => null}
            />
          ))}
        </group>
      ))}
    </group>
  );
});
DistantClouds.displayName = 'DistantClouds';

const SceneContent: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const players = useGameStore((s) => s.players);
  const currentPlayerIndex = useGameStore((s) => s.currentPlayerIndex);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const lastSetupSettlementVertexId = useGameStore(
    (s) => s.lastSetupSettlementVertexId
  );
  const hexes = useGameStore((s) => s.hexes);
  const seaHexes = useGameStore((s) => s.seaHexes);
  const vertices = useGameStore((s) => s.vertices);
  const edges = useGameStore((s) => s.edges);
  const harbors = useGameStore((s) => s.harbors);
  const robberHexId = useGameStore((s) => s.robberHexId);
  const dice = useGameStore((s) => s.dice);
  const selectedBuildTarget = useGameStore((s) => s.selectedBuildTarget);
  const activeModal = useGameStore((s) => s.activeModal);
  const cameraResetToken = useGameStore((s) => s.cameraResetToken);

  const placeSetupSettlement = useGameStore((s) => s.placeSetupSettlement);
  const placeSetupRoad = useGameStore((s) => s.placeSetupRoad);
  const buildRoad = useGameStore((s) => s.buildRoad);
  const moveRobber = useGameStore((s) => s.moveRobber);
  const setSelectedBuildTarget = useGameStore((s) => s.setSelectedBuildTarget);
  const setHoveredHexId = useGameStore((s) => s.setHoveredHexId);

  const stateSnapshot = useMemo(
    () => useGameStore.getState(),
    // Re-sync snapshot whenever any topology, piece, player, or turn dependency changes
    [
      phase,
      players,
      currentPlayerIndex,
      lastSetupSettlementVertexId,
      hexes,
      vertices,
      edges,
      robberHexId,
    ]
  );
  const currentPlayer = players[currentPlayerIndex];
  const isHumanTurn =
    phase !== 'MENU' &&
    phase !== 'GAME_OVER' &&
    currentPlayerIndex === localPlayerId &&
    !currentPlayer?.isAI;

  const isBoardInteractive = isHumanTurn && activeModal === 'none';

  const legalRobberHexIds = useMemo(() => {
    if (!isBoardInteractive || phase !== 'MOVE_ROBBER') {
      return new Set<string>();
    }
    return new Set(getLegalRobberHexes(stateSnapshot));
  }, [isBoardInteractive, phase, stateSnapshot]);

  const legalSettlementVertexIds = useMemo(() => {
    if (!isBoardInteractive) return [];
    if (phase === 'SETUP_SETTLEMENT') {
      return getLegalSettlementVertices(stateSnapshot, currentPlayerIndex, true);
    }
    if (phase === 'MAIN_TURN') {
      return getLegalSettlementVertices(
        stateSnapshot,
        currentPlayerIndex,
        false
      );
    }
    return [];
  }, [isBoardInteractive, phase, currentPlayerIndex, stateSnapshot]);

  const legalCityVertexIds = useMemo(() => {
    if (!isBoardInteractive || phase !== 'MAIN_TURN') return [];
    return getLegalCityVertices(stateSnapshot, currentPlayerIndex);
  }, [isBoardInteractive, phase, currentPlayerIndex, stateSnapshot]);

  const legalEdgeIds = useMemo(() => {
    if (!isBoardInteractive) return [];
    if (phase === 'SETUP_ROAD') {
      return getLegalRoadEdges(
        stateSnapshot,
        currentPlayerIndex,
        lastSetupSettlementVertexId
      );
    }
    if (phase === 'ROAD_BUILDING' || phase === 'MAIN_TURN') {
      return getLegalRoadEdges(stateSnapshot, currentPlayerIndex);
    }
    return [];
  }, [
    isBoardInteractive,
    phase,
    currentPlayerIndex,
    lastSetupSettlementVertexId,
    stateSnapshot,
  ]);

  const canAffordRoad =
    phase === 'SETUP_ROAD' ||
    phase === 'ROAD_BUILDING' ||
    (currentPlayer
      ? canAfford(currentPlayer.resources, BUILD_COSTS.road)
      : false);
  const canAffordSettlement =
    phase === 'SETUP_SETTLEMENT' ||
    (currentPlayer
      ? canAfford(currentPlayer.resources, BUILD_COSTS.settlement)
      : false);
  const canAffordCity = currentPlayer
    ? canAfford(currentPlayer.resources, BUILD_COSTS.city)
    : false;

  const handleSelectSettlementVertex = useCallback(
    (vertexId: string) => {
      if (phase === 'SETUP_SETTLEMENT') {
        placeSetupSettlement(vertexId);
      } else if (phase === 'MAIN_TURN') {
        setSelectedBuildTarget({ kind: 'settlement', id: vertexId });
      }
    },
    [phase, placeSetupSettlement, setSelectedBuildTarget]
  );

  const handleSelectCityVertex = useCallback(
    (vertexId: string) => {
      if (phase === 'MAIN_TURN') {
        setSelectedBuildTarget({ kind: 'city', id: vertexId });
      }
    },
    [phase, setSelectedBuildTarget]
  );

  const handleSelectEdge = useCallback(
    (edgeId: string) => {
      if (phase === 'SETUP_ROAD') {
        placeSetupRoad(edgeId);
      } else if (phase === 'ROAD_BUILDING') {
        buildRoad(edgeId);
      } else if (phase === 'MAIN_TURN') {
        setSelectedBuildTarget({ kind: 'road', id: edgeId });
      }
    },
    [phase, placeSetupRoad, buildRoad, setSelectedBuildTarget]
  );

  const handleSelectRobberHex = useCallback(
    (hexId: string) => {
      if (phase === 'MOVE_ROBBER') {
        moveRobber(hexId);
      }
    },
    [phase, moveRobber]
  );

  const handleHoverHex = useCallback(
    (hexId: string | null, leavingHexId?: string) => {
      if (hexId !== null) {
        setHoveredHexId(hexId);
      } else if (
        !leavingHexId ||
        useGameStore.getState().hoveredHexId === leavingHexId
      ) {
        setHoveredHexId(null);
      }
    },
    [setHoveredHexId]
  );

  const rolledNumber = dice && !dice.rolling ? dice.total : null;

  return (
    <>
      <color attach="background" args={['#ddb98d']} />
      <fog attach="fog" args={['#ddb98d', 23, 46]} />

      {/* Golden-hour sunlight & cool atmospheric hemisphere fill */}
      <ambientLight intensity={0.28} color="#fff2df" />
      <hemisphereLight args={['#a4c9ec', '#614d38', 0.68]} />
      <directionalLight
        position={[-9.0, 8.2, -8.5]}
        intensity={2.05}
        color="#ffdba6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={34}
        shadow-camera-left={-8.5}
        shadow-camera-right={8.5}
        shadow-camera-top={8.5}
        shadow-camera-bottom={-8.5}
        shadow-bias={-0.00035}
        shadow-normalBias={0.02}
      />
      <directionalLight
        position={[7.5, 5.8, 8.2]}
        intensity={0.46}
        color="#cfe4ff"
      />

      <CameraRig resetToken={cameraResetToken} />

      <GoldenHourSkyDome />
      <DistantClouds />

      <SeaRing
        seaHexes={seaHexes}
        harbors={harbors}
        vertices={vertices}
        hexes={hexes}
      />
      <WorldLife hexes={hexes} />
      <HexGrid
        hexes={hexes}
        robberHexId={robberHexId}
        rolledNumber={rolledNumber}
        legalRobberHexIds={legalRobberHexIds}
        onSelectRobberHex={handleSelectRobberHex}
        onHoverHex={handleHoverHex}
      />
      <BoardPieces
        players={players}
        hexes={hexes}
        vertices={vertices}
        edges={edges}
        robberHexId={robberHexId}
        legalSettlementVertexIds={legalSettlementVertexIds}
        legalCityVertexIds={legalCityVertexIds}
        legalEdgeIds={legalEdgeIds}
        canAffordRoad={canAffordRoad}
        canAffordSettlement={canAffordSettlement}
        canAffordCity={canAffordCity}
        selectedBuildTarget={
          isBoardInteractive && phase === 'MAIN_TURN' ? selectedBuildTarget : null
        }
        onSelectSettlementVertex={handleSelectSettlementVertex}
        onSelectCityVertex={handleSelectCityVertex}
        onSelectEdge={handleSelectEdge}
      />
      {dice && (
        <>
          <DiceRaft />
          <group position={[0, 0.145, 0]}>
            <Dice3D dice={dice} />
          </group>
        </>
      )}
    </>
  );
};

export const CatanScene: React.FC = () => {
  return (
    <div className="w-full h-full relative select-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [
            DEFAULT_CAMERA_POS.x,
            DEFAULT_CAMERA_POS.y,
            DEFAULT_CAMERA_POS.z,
          ],
          fov: 38,
          near: 0.1,
          far: 120,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
      >
        <SceneContent />
      </Canvas>
    </div>
  );
};

export default CatanScene;
