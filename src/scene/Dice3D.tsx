import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DiceRollState } from '../engine/types';
import { createDiceFaceTexture } from './textures';

interface Dice3DProps {
  dice: DiceRollState | null;
}

/** Euler rotation that places a given pip count face (1..6) facing +Y (up). */
function getFaceUpRotation(value: number): [number, number, number] {
  // BoxGeometry face material order: [+X:3, -X:4, +Y:1, -Y:6, +Z:2, -Z:5]
  switch (value) {
    case 1:
      return [0, 0, 0];
    case 2:
      return [-Math.PI / 2, 0, 0];
    case 3:
      return [0, 0, Math.PI / 2];
    case 4:
      return [0, 0, -Math.PI / 2];
    case 5:
      return [Math.PI / 2, 0, 0];
    case 6:
    default:
      return [Math.PI, 0, 0];
  }
}

export const Dice3D: React.FC<Dice3DProps> = React.memo(({ dice }) => {
  const die1Ref = useRef<THREE.Mesh>(null);
  const die2Ref = useRef<THREE.Mesh>(null);
  const spinStartRef = useRef<number>(0);
  const prevRollCountRef = useRef<number>(0);

  const { geometry, materials } = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    // Order: +X(3), -X(4), +Y(1), -Y(6), +Z(2), -Z(5)
    const faceOrder: Array<1 | 2 | 3 | 4 | 5 | 6> = [3, 4, 1, 6, 2, 5];
    const mats = faceOrder.map(
      (pips) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(pips),
          roughness: 0.45,
          metalness: 0.05,
        })
    );
    return { geometry: geo, materials: mats };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      materials.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    };
  }, [geometry, materials]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (!dice) return;

    if (dice.rollCount !== prevRollCountRef.current) {
      prevRollCountRef.current = dice.rollCount;
      spinStartRef.current = t;
    }

    const d1Mesh = die1Ref.current;
    const d2Mesh = die2Ref.current;
    if (!d1Mesh || !d2Mesh) return;

    if (dice.rolling) {
      const elapsed = t - spinStartRef.current;
      const bounce = Math.abs(Math.sin(elapsed * 12)) * 0.48;

      d1Mesh.position.y = 0.12 + bounce;
      d1Mesh.rotation.set(
        elapsed * 15.5,
        elapsed * 11.2,
        elapsed * 8.4
      );

      d2Mesh.position.y = 0.12 + Math.abs(Math.sin(elapsed * 12 + 0.7)) * 0.48;
      d2Mesh.rotation.set(
        elapsed * 13.8,
        elapsed * 14.1,
        elapsed * 9.7
      );
    } else {
      const [rx1, ry1, rz1] = getFaceUpRotation(dice.d1);
      const [rx2, ry2, rz2] = getFaceUpRotation(dice.d2);

      d1Mesh.position.y = THREE.MathUtils.lerp(d1Mesh.position.y, 0.12, 0.3);
      d1Mesh.rotation.set(rx1, ry1, rz1);

      d2Mesh.position.y = THREE.MathUtils.lerp(d2Mesh.position.y, 0.12, 0.3);
      d2Mesh.rotation.set(rx2, ry2, rz2);
    }
  });

  if (!dice) return null;

  return (
    <group position={[0, 0, 5.85]}>
      {/* Die 1 */}
      <group position={[-0.36, 0, 0.08]} rotation={[0, 0.24, 0]}>
        <mesh
          ref={die1Ref}
          geometry={geometry}
          material={materials}
          position={[0, 0.12, 0]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Die 2 */}
      <group position={[0.36, 0, -0.06]} rotation={[0, -0.32, 0]}>
        <mesh
          ref={die2Ref}
          geometry={geometry}
          material={materials}
          position={[0, 0.12, 0]}
          castShadow
          receiveShadow
        />
      </group>
    </group>
  );
});

Dice3D.displayName = 'Dice3D';
export default Dice3D;
