import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Harbor, HarborType, SeaHex, Vertex } from '../engine/types';
import {
  createHarborBadgeTexture,
  createPointyHexShape,
  createWaterTexture,
} from './textures';

function createSeaHexGeo(): THREE.ExtrudeGeometry {
  const shape = createPointyHexShape(0.985);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / 2.0 + 0.5, pos.getZ(i) / 2.0 + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Create a curved billowing mainsail geometry. */
function createBillowingSailGeo(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(0.18, 0.24, 6, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // -0.09..0.09
    const y = pos.getY(i); // -0.12..0.12
    // Taper top width to form a gaff/triangular silhouette + billow belly in Z
    const yNorm = (y + 0.12) / 0.24; // 0 bottom .. 1 top
    const taper = 1 - yNorm * 0.62;
    const xShifted = (x + 0.09) * taper;
    const xNorm = xShifted / (0.18 * taper || 1);
    const belly = Math.sin(xNorm * Math.PI) * Math.sin(yNorm * Math.PI) * 0.042;
    pos.setXYZ(i, xShifted, y + 0.12, belly);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const HARBOR_FLAG_COLORS: Record<HarborType, string> = {
  generic: '#f59f00',
  wood: '#2f9e44',
  brick: '#d9480f',
  sheep: '#82c91e',
  wheat: '#fab005',
  ore: '#868e96',
};

interface SeaRingProps {
  seaHexes: SeaHex[];
  harbors: Harbor[];
  vertices: Record<string, Vertex>;
}

export const SeaRing: React.FC<SeaRingProps> = React.memo(
  ({ seaHexes, harbors, vertices }) => {
    const seaRefs = useRef<Array<THREE.Mesh | null>>([]);
    const boatRefs = useRef<Array<THREE.Group | null>>([]);

    const shared = useMemo(() => {
      const seaGeo = createSeaHexGeo();
      const waterTex = createWaterTexture();
      const seaMat = new THREE.MeshStandardMaterial({
        map: waterTex,
        roughness: 0.36,
        metalness: 0.08,
      });

      const pierPlankGeo = new THREE.BoxGeometry(0.45, 0.028, 0.092);
      const pierCrossGeo = new THREE.BoxGeometry(0.04, 0.018, 0.115);
      const pierPostGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.14, 7);
      const pierMat = new THREE.MeshStandardMaterial({
        color: '#8b5a2b',
        roughness: 0.9,
      });
      const pierDarkMat = new THREE.MeshStandardMaterial({
        color: '#6b421c',
        roughness: 0.92,
      });

      // Detailed sailboat geometry
      const hullGeo = new THREE.CylinderGeometry(0.12, 0.072, 0.27, 10);
      hullGeo.rotateZ(Math.PI / 2);
      hullGeo.scale(1.18, 0.54, 0.76);
      const gunwaleGeo = new THREE.BoxGeometry(0.24, 0.022, 0.13);
      const deckGeo = new THREE.BoxGeometry(0.21, 0.018, 0.108);
      const cabinGeo = new THREE.BoxGeometry(0.072, 0.036, 0.064);
      const mastGeo = new THREE.CylinderGeometry(0.01, 0.015, 0.33, 7);
      const boomGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6);
      boomGeo.rotateZ(Math.PI / 2);
      const sailGeo = createBillowingSailGeo();

      const jibShape = new THREE.Shape();
      jibShape.moveTo(0, 0);
      jibShape.lineTo(-0.1, 0.02);
      jibShape.lineTo(0, 0.22);
      jibShape.closePath();
      const jibGeo = new THREE.ShapeGeometry(jibShape);

      const flagShape = new THREE.Shape();
      flagShape.moveTo(0, 0);
      flagShape.lineTo(-0.075, 0.018);
      flagShape.lineTo(0, 0.036);
      flagShape.closePath();
      const flagGeo = new THREE.ShapeGeometry(flagShape);

      const hullMat = new THREE.MeshStandardMaterial({
        color: '#6e3f1c',
        roughness: 0.82,
      });
      const deckMat = new THREE.MeshStandardMaterial({
        color: '#c48f56',
        roughness: 0.86,
      });
      const cabinMat = new THREE.MeshStandardMaterial({
        color: '#e6c596',
        roughness: 0.82,
      });
      const sailMat = new THREE.MeshStandardMaterial({
        color: '#fffdf7',
        roughness: 0.62,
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
            roughness: 0.65,
            side: THREE.DoubleSide,
          })
        );
      });

      return {
        seaGeo,
        waterTex,
        seaMat,
        pierPlankGeo,
        pierCrossGeo,
        pierPostGeo,
        pierMat,
        pierDarkMat,
        hullGeo,
        gunwaleGeo,
        deckGeo,
        cabinGeo,
        mastGeo,
        boomGeo,
        sailGeo,
        jibGeo,
        flagGeo,
        hullMat,
        deckMat,
        cabinMat,
        sailMat,
        badgeMats,
        flagMats,
      };
    }, []);

    useEffect(() => {
      return () => {
        shared.seaGeo.dispose();
        shared.waterTex.dispose();
        shared.seaMat.dispose();
        shared.pierPlankGeo.dispose();
        shared.pierCrossGeo.dispose();
        shared.pierPostGeo.dispose();
        shared.pierMat.dispose();
        shared.pierDarkMat.dispose();
        shared.hullGeo.dispose();
        shared.gunwaleGeo.dispose();
        shared.deckGeo.dispose();
        shared.cabinGeo.dispose();
        shared.mastGeo.dispose();
        shared.boomGeo.dispose();
        shared.sailGeo.dispose();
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
      seaRefs.current.forEach((mesh, idx) => {
        if (!mesh) return;
        const h = seaHexes[idx];
        if (!h) return;
        mesh.position.y =
          -0.05 + Math.sin(t * 1.4 + h.q * 0.8 + h.r * 1.2) * 0.008;
      });
      boatRefs.current.forEach((grp, idx) => {
        if (!grp) return;
        grp.position.y = 0.108 + Math.sin(t * 2.1 + idx * 1.3) * 0.012;
        grp.rotation.z = Math.sin(t * 1.7 + idx * 0.9) * 0.055;
        grp.rotation.x = Math.cos(t * 1.5 + idx * 1.1) * 0.035;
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
              lengthScale: Math.max(0.65, (dist * 0.68) / 0.45),
              post1X: harbor.x + dx * 0.4,
              post1Z: harbor.z + dz * 0.4,
              post2X: harbor.x + dx * 0.82,
              post2Z: harbor.z + dz * 0.82,
            };
          });
        return { harbor, legs };
      });
    }, [harbors, vertices]);

    return (
      <group>
        {/* 18 Stylized Water Hexes */}
        {seaHexes.map((sea, idx) => (
          <mesh
            key={sea.id}
            ref={(el) => {
              seaRefs.current[idx] = el;
            }}
            geometry={shared.seaGeo}
            material={shared.seaMat}
            position={[sea.x, -0.05, sea.z]}
            receiveShadow
          />
        ))}

        {/* 9 Harbors: Wooden Docks + Detailed Sailboats + Hebrew Badges */}
        {harborPiers.map(({ harbor, legs }, idx) => {
          const badgeMat = shared.badgeMats.get(
            `${harbor.type}_${harbor.ratio}`
          );
          const flagMat = shared.flagMats.get(harbor.type) ?? shared.hullMat;

          return (
            <group key={harbor.id}>
              {/* Wooden docks with cross-planks & pilings */}
              {legs.map((leg, legIdx) => (
                <group key={legIdx}>
                  <group
                    position={[leg.x, 0.118, leg.z]}
                    rotation={[0, leg.angle, 0]}
                    scale={[leg.lengthScale, 1, 1]}
                  >
                    <mesh
                      geometry={shared.pierPlankGeo}
                      material={shared.pierMat}
                      castShadow
                      receiveShadow
                    />
                    {[-0.14, -0.045, 0.045, 0.14].map((px, pIdx) => (
                      <mesh
                        key={pIdx}
                        geometry={shared.pierCrossGeo}
                        material={shared.pierDarkMat}
                        position={[px, 0.016, 0]}
                        castShadow
                      />
                    ))}
                  </group>
                  <mesh
                    geometry={shared.pierPostGeo}
                    material={shared.pierDarkMat}
                    position={[leg.post1X, 0.085, leg.post1Z]}
                    castShadow
                  />
                  <mesh
                    geometry={shared.pierPostGeo}
                    material={shared.pierDarkMat}
                    position={[leg.post2X, 0.085, leg.post2Z]}
                    castShadow
                  />
                </group>
              ))}

              {/* Animated Detailed 3D Sailboat */}
              <group
                position={[harbor.x, 0.108, harbor.z]}
                rotation={[0, harbor.angle + 0.35, 0]}
                ref={(el) => {
                  boatRefs.current[idx] = el;
                }}
              >
                <mesh
                  geometry={shared.hullGeo}
                  material={shared.hullMat}
                  castShadow
                />
                <mesh
                  geometry={shared.gunwaleGeo}
                  material={shared.pierDarkMat}
                  position={[0, 0.025, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.deckGeo}
                  material={shared.deckMat}
                  position={[0, 0.036, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.cabinGeo}
                  material={shared.cabinMat}
                  position={[-0.045, 0.056, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.mastGeo}
                  material={shared.pierMat}
                  position={[0.01, 0.19, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.boomGeo}
                  material={shared.pierMat}
                  position={[0.09, 0.085, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.sailGeo}
                  material={shared.sailMat}
                  position={[0.012, 0.09, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.jibGeo}
                  material={shared.sailMat}
                  position={[-0.005, 0.095, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.flagGeo}
                  material={flagMat}
                  position={[0.01, 0.32, 0]}
                />
              </group>

              {/* Crisp Hebrew Harbor Trade Ratio Badge */}
              {badgeMat && (
                <sprite
                  position={[harbor.x, 0.62, harbor.z]}
                  scale={[0.54, 0.54, 1]}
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
