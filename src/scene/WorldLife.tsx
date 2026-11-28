import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Hex } from '../engine/types';

interface SeagullFlightConfig {
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  altitude: number;
  speed: number;
  phase: number;
  flapSpeed: number;
  flapOffset: number;
  scale: number;
  clockwise: boolean;
}

const SEAGULL_CONFIGS: SeagullFlightConfig[] = [
  {
    centerX: 0.4,
    centerZ: -0.2,
    radiusX: 4.1,
    radiusZ: 3.4,
    altitude: 2.35,
    speed: 0.24,
    phase: 0.0,
    flapSpeed: 6.2,
    flapOffset: 0.0,
    scale: 1.05,
    clockwise: true,
  },
  {
    centerX: 0.1,
    centerZ: 0.3,
    radiusX: 4.4,
    radiusZ: 3.7,
    altitude: 2.55,
    speed: 0.24,
    phase: 0.45,
    flapSpeed: 6.4,
    flapOffset: 1.3,
    scale: 0.96,
    clockwise: true,
  },
  {
    centerX: -2.2,
    centerZ: -1.8,
    radiusX: 2.6,
    radiusZ: 2.2,
    altitude: 1.95,
    speed: 0.32,
    phase: 1.8,
    flapSpeed: 6.8,
    flapOffset: 2.4,
    scale: 0.92,
    clockwise: false,
  },
  {
    centerX: -2.0,
    centerZ: -1.5,
    radiusX: 2.9,
    radiusZ: 2.4,
    altitude: 2.15,
    speed: 0.32,
    phase: 2.25,
    flapSpeed: 6.7,
    flapOffset: 0.7,
    scale: 0.88,
    clockwise: false,
  },
  {
    centerX: 2.7,
    centerZ: 1.6,
    radiusX: 2.8,
    radiusZ: 2.5,
    altitude: 1.85,
    speed: 0.28,
    phase: 3.5,
    flapSpeed: 6.0,
    flapOffset: 1.9,
    scale: 1.0,
    clockwise: true,
  },
  {
    centerX: 2.5,
    centerZ: 1.8,
    radiusX: 3.1,
    radiusZ: 2.7,
    altitude: 2.05,
    speed: 0.28,
    phase: 3.9,
    flapSpeed: 6.3,
    flapOffset: 3.1,
    scale: 0.9,
    clockwise: true,
  },
  {
    centerX: -0.6,
    centerZ: 3.1,
    radiusX: 3.2,
    radiusZ: 2.1,
    altitude: 1.78,
    speed: 0.3,
    phase: 4.9,
    flapSpeed: 6.6,
    flapOffset: 4.2,
    scale: 0.94,
    clockwise: false,
  },
  {
    centerX: 0.8,
    centerZ: -2.9,
    radiusX: 3.4,
    radiusZ: 2.2,
    altitude: 2.22,
    speed: 0.26,
    phase: 5.7,
    flapSpeed: 5.9,
    flapOffset: 5.1,
    scale: 1.02,
    clockwise: true,
  },
  {
    centerX: -3.8,
    centerZ: 1.4,
    radiusX: 2.2,
    radiusZ: 2.4,
    altitude: 2.1,
    speed: 0.34,
    phase: 1.1,
    flapSpeed: 6.9,
    flapOffset: 2.8,
    scale: 0.86,
    clockwise: true,
  },
  {
    centerX: 3.8,
    centerZ: -1.7,
    radiusX: 2.3,
    radiusZ: 2.1,
    altitude: 2.4,
    speed: 0.31,
    phase: 2.7,
    flapSpeed: 6.5,
    flapOffset: 0.9,
    scale: 0.95,
    clockwise: false,
  },
];

interface ButterflyConfig {
  x: number;
  z: number;
  radius: number;
  speed: number;
  phase: number;
  color: string;
}

interface WorldLifeAssets {
  bodyGeo: THREE.CapsuleGeometry;
  headGeo: THREE.SphereGeometry;
  beakGeo: THREE.ConeGeometry;
  tailGeo: THREE.ConeGeometry;
  innerWingGeo: THREE.BoxGeometry;
  outerWingGeo: THREE.BoxGeometry;
  whiteMat: THREE.MeshStandardMaterial;
  wingTipMat: THREE.MeshStandardMaterial;
  beakMat: THREE.MeshStandardMaterial;
  butterflyWingGeo: THREE.PlaneGeometry;
  butterflyMats: THREE.MeshBasicMaterial[];
}

function createWorldLifeAssets(): WorldLifeAssets {
  const bodyGeo = new THREE.CapsuleGeometry(0.022, 0.085, 4, 8);
  bodyGeo.rotateX(Math.PI / 2);

  const headGeo = new THREE.SphereGeometry(0.02, 7, 6);
  const beakGeo = new THREE.ConeGeometry(0.008, 0.032, 5);
  beakGeo.rotateX(Math.PI / 2);

  const tailGeo = new THREE.ConeGeometry(0.026, 0.05, 4);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.scale(1.4, 0.28, 1.0);

  // Wing panels anchored near shoulder/elbow so local Z rotation flaps naturally
  const innerWingGeo = new THREE.BoxGeometry(0.11, 0.007, 0.048);
  const outerWingGeo = new THREE.BoxGeometry(0.105, 0.006, 0.034);

  const butterflyWingGeo = new THREE.PlaneGeometry(0.028, 0.024);

  return {
    bodyGeo,
    headGeo,
    beakGeo,
    tailGeo,
    innerWingGeo,
    outerWingGeo,
    whiteMat: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.72,
      metalness: 0.02,
    }),
    wingTipMat: new THREE.MeshStandardMaterial({
      color: '#64748b',
      roughness: 0.78,
    }),
    beakMat: new THREE.MeshStandardMaterial({
      color: '#f59f00',
      roughness: 0.6,
    }),
    butterflyWingGeo,
    butterflyMats: [
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        side: THREE.DoubleSide,
      }),
      new THREE.MeshBasicMaterial({
        color: '#f8fafc',
        side: THREE.DoubleSide,
      }),
      new THREE.MeshBasicMaterial({
        color: '#fdba74',
        side: THREE.DoubleSide,
      }),
    ],
  };
}

/**
 * Living animated aerial & meadow life across the Catan island:
 * - Soaring articulated seagulls circling over the island and coastal waters
 * - Delicate fluttering butterflies dancing over sunny pastures & wheat fields
 */
export const WorldLife: React.FC<{ hexes: Hex[] }> = React.memo(({ hexes }) => {
  const assets = useMemo(() => createWorldLifeAssets(), []);

  const gullGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const leftInnerRefs = useRef<Array<THREE.Group | null>>([]);
  const leftOuterRefs = useRef<Array<THREE.Group | null>>([]);
  const rightInnerRefs = useRef<Array<THREE.Group | null>>([]);
  const rightOuterRefs = useRef<Array<THREE.Group | null>>([]);

  const butterflyRefs = useRef<Array<THREE.Group | null>>([]);
  const butterflyLeftRefs = useRef<Array<THREE.Mesh | null>>([]);
  const butterflyRightRefs = useRef<Array<THREE.Mesh | null>>([]);

  const butterflies = useMemo<ButterflyConfig[]>(() => {
    const out: ButterflyConfig[] = [];
    const colors = ['#fef08a', '#f8fafc', '#fdba74'];
    hexes.forEach((h, idx) => {
      if (h.terrain !== 'sheep' && h.terrain !== 'wheat') return;
      for (let k = 0; k < 2; k++) {
        const ang = (idx * 1.7 + k * 2.9) % (Math.PI * 2);
        out.push({
          x: h.x + Math.cos(ang) * 0.36,
          z: h.z + Math.sin(ang) * 0.36,
          radius: 0.12 + ((idx + k) % 3) * 0.04,
          speed: 1.15 + ((idx * 3 + k) % 4) * 0.22,
          phase: idx * 1.3 + k * 2.1,
          color: colors[(idx + k) % colors.length],
        });
      }
    });
    return out;
  }, [hexes]);

  useEffect(() => {
    return () => {
      assets.bodyGeo.dispose();
      assets.headGeo.dispose();
      assets.beakGeo.dispose();
      assets.tailGeo.dispose();
      assets.innerWingGeo.dispose();
      assets.outerWingGeo.dispose();
      assets.whiteMat.dispose();
      assets.wingTipMat.dispose();
      assets.beakMat.dispose();
      assets.butterflyWingGeo.dispose();
      assets.butterflyMats.forEach((m) => m.dispose());
    };
  }, [assets]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Update soaring seagulls
    for (let i = 0; i < SEAGULL_CONFIGS.length; i++) {
      const cfg = SEAGULL_CONFIGS[i];
      const grp = gullGroupRefs.current[i];
      if (!grp) continue;

      const dir = cfg.clockwise ? 1 : -1;
      const theta = cfg.phase + t * cfg.speed * dir;
      const x =
        cfg.centerX +
        Math.cos(theta) * cfg.radiusX +
        Math.sin(theta * 2) * 0.22;
      const z =
        cfg.centerZ +
        Math.sin(theta) * cfg.radiusZ +
        Math.cos(theta * 2) * 0.16;

      // Velocity tangent for heading & climb/dive pitch
      const dx =
        (-Math.sin(theta) * cfg.radiusX + Math.cos(theta * 2) * 0.44) *
        cfg.speed *
        dir;
      const dz =
        (Math.cos(theta) * cfg.radiusZ - Math.sin(theta * 2) * 0.32) *
        cfg.speed *
        dir;

      const soarWave = Math.sin(t * 0.75 + cfg.phase * 1.7);
      const y = cfg.altitude + soarWave * 0.16;
      const dy = Math.cos(t * 0.75 + cfg.phase * 1.7) * 0.12;

      grp.position.set(x, y, z);
      grp.rotation.y = Math.atan2(dx, dz);
      grp.rotation.x = -dy * 0.35;
      grp.rotation.z = (cfg.clockwise ? 0.24 : -0.24) + soarWave * 0.08;

      // Alternate between active wing-flapping and graceful thermal gliding
      const glideCycle = Math.sin(t * 0.45 + cfg.phase * 2.1);
      const flapEnvelope = THREE.MathUtils.smoothstep(glideCycle, -0.35, 0.35);
      const flapAngle =
        Math.sin(t * cfg.flapSpeed + cfg.flapOffset) *
          (0.14 + 0.48 * flapEnvelope) +
        0.08 * (1 - flapEnvelope);
      const outerLag =
        Math.sin(t * cfg.flapSpeed + cfg.flapOffset - 0.55) *
        (0.08 + 0.42 * flapEnvelope);

      const li = leftInnerRefs.current[i];
      const lo = leftOuterRefs.current[i];
      const ri = rightInnerRefs.current[i];
      const ro = rightOuterRefs.current[i];

      if (li) li.rotation.z = -flapAngle;
      if (lo) lo.rotation.z = -outerLag * 0.75;
      if (ri) ri.rotation.z = flapAngle;
      if (ro) ro.rotation.z = outerLag * 0.75;
    }

    // Update fluttering meadow & wheat butterflies
    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i];
      const grp = butterflyRefs.current[i];
      if (!grp) continue;

      const a = b.phase + t * b.speed;
      const bx = b.x + Math.cos(a) * b.radius;
      const bz = b.z + Math.sin(a * 1.3) * b.radius;
      const by = 0.42 + Math.sin(t * 3.1 + b.phase) * 0.06;

      grp.position.set(bx, by, bz);
      grp.rotation.y = Math.atan2(
        -Math.sin(a) * b.radius * b.speed,
        Math.cos(a * 1.3) * b.radius * b.speed * 1.3
      );

      const wingFlap = 0.25 + Math.abs(Math.sin(t * 14 + b.phase)) * 1.05;
      const lw = butterflyLeftRefs.current[i];
      const rw = butterflyRightRefs.current[i];
      if (lw) lw.rotation.z = wingFlap;
      if (rw) rw.rotation.z = -wingFlap;
    }
  });

  return (
    <group>
      {/* Soaring coastal seagulls */}
      {SEAGULL_CONFIGS.map((cfg, idx) => (
        <group
          key={`gull_${idx}`}
          ref={(el) => {
            gullGroupRefs.current[idx] = el;
          }}
          scale={cfg.scale}
        >
          {/* Streamlined white body, head, orange beak, fanned tail */}
          <mesh
            geometry={assets.bodyGeo}
            material={assets.whiteMat}
            castShadow
          />
          <mesh
            geometry={assets.headGeo}
            material={assets.whiteMat}
            position={[0, 0.008, 0.056]}
          />
          <mesh
            geometry={assets.beakGeo}
            material={assets.beakMat}
            position={[0, 0.005, 0.084]}
          />
          <mesh
            geometry={assets.tailGeo}
            material={assets.whiteMat}
            position={[0, 0.003, -0.066]}
          />

          {/* Left articulated wing */}
          <group
            ref={(el) => {
              leftInnerRefs.current[idx] = el;
            }}
            position={[-0.016, 0.008, 0.012]}
          >
            <mesh
              geometry={assets.innerWingGeo}
              material={assets.whiteMat}
              position={[-0.055, 0, 0]}
              rotation={[0, -0.14, 0]}
              castShadow
            />
            <group
              ref={(el) => {
                leftOuterRefs.current[idx] = el;
              }}
              position={[-0.106, 0, -0.012]}
            >
              <mesh
                geometry={assets.outerWingGeo}
                material={assets.wingTipMat}
                position={[-0.052, 0, -0.006]}
                rotation={[0, 0.22, 0]}
                castShadow
              />
            </group>
          </group>

          {/* Right articulated wing */}
          <group
            ref={(el) => {
              rightInnerRefs.current[idx] = el;
            }}
            position={[0.016, 0.008, 0.012]}
          >
            <mesh
              geometry={assets.innerWingGeo}
              material={assets.whiteMat}
              position={[0.055, 0, 0]}
              rotation={[0, 0.14, 0]}
              castShadow
            />
            <group
              ref={(el) => {
                rightOuterRefs.current[idx] = el;
              }}
              position={[0.106, 0, -0.012]}
            >
              <mesh
                geometry={assets.outerWingGeo}
                material={assets.wingTipMat}
                position={[0.052, 0, -0.006]}
                rotation={[0, -0.22, 0]}
                castShadow
              />
            </group>
          </group>
        </group>
      ))}

      {/* Subtle sunlit meadow & wheat butterflies */}
      {butterflies.map((_, idx) => {
        const mat = assets.butterflyMats[idx % assets.butterflyMats.length];
        return (
          <group
            key={`bf_${idx}`}
            ref={(el) => {
              butterflyRefs.current[idx] = el;
            }}
          >
            <mesh
              ref={(el) => {
                butterflyLeftRefs.current[idx] = el;
              }}
              geometry={assets.butterflyWingGeo}
              material={mat}
              position={[-0.014, 0, 0]}
              rotation={[-Math.PI / 2, 0, 0.4]}
            />
            <mesh
              ref={(el) => {
                butterflyRightRefs.current[idx] = el;
              }}
              geometry={assets.butterflyWingGeo}
              material={mat}
              position={[0.014, 0, 0]}
              rotation={[-Math.PI / 2, 0, -0.4]}
            />
          </group>
        );
      })}
    </group>
  );
});

WorldLife.displayName = 'WorldLife';
export default WorldLife;
