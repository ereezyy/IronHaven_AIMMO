import React from 'react';
import * as THREE from 'three';
import { CITY_STREET_LIGHTS } from '../game/cityLayout';

// Wet asphalt: flat additive "puddle" quads that pick up the sign colours,
// plus translucent additive light cones under every street lamp.
const PUDDLES: { x: number; z: number; color: string }[] = [
  { x: 3, z: 5, color: '#3ad6ff' },
  { x: -4, z: 8, color: '#ffb066' },
  { x: 9, z: -6, color: '#ff2d6b' },
  { x: -11, z: -3, color: '#a855f7' },
  { x: 2, z: -13, color: '#3ad6ff' },
  { x: -6, z: 14, color: '#c9a15a' },
  { x: 14, z: 4, color: '#ffb066' },
  { x: -15, z: 6, color: '#ff2d6b' },
  { x: 7, z: 16, color: '#3ad6ff' },
  { x: -3, z: -17, color: '#a855f7' },
  { x: 12, z: -12, color: '#c9a15a' },
  { x: -13, z: -10, color: '#3ad6ff' },
  // Inner plaza wet color for cold spawn.
  { x: 1.5, z: 2.5, color: '#3ad6ff' },
  { x: -2.2, z: -1.8, color: '#ffb066' },
  { x: 4.5, z: -3.5, color: '#ff2d6b' },
  { x: -5.5, z: 4.0, color: '#a855f7' },
];

const StreetAtmosphere: React.FC = () => (
  <>
    {PUDDLES.map((p, i) => (
      <mesh
        key={`puddle-${i}`}
        position={[p.x, 0.02, p.z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[3, 1.5]} />
        <meshBasicMaterial
          color={p.color}
          transparent
          opacity={0.15}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    ))}
    {CITY_STREET_LIGHTS.map((l, i) => (
      <mesh
        key={`cone-${i}`}
        position={[l.position[0], 3, l.position[2]]}
        rotation={[Math.PI, 0, 0]}
      >
        <coneGeometry args={[0.9, 6, 16, 1, true]} />
        <meshBasicMaterial
          color="#ffb066"
          transparent
          opacity={0.05}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    ))}
  </>
);

export default StreetAtmosphere;
