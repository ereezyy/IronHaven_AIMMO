import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// The Spire — a 220 m emissive tower at the map centre, visible above every
// roofline, with a slow rotating red beacon. The first thing you see on spawn.
const Spire: React.FC = () => {
  const beacon = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (beacon.current) beacon.current.rotation.y += delta * 0.5;
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Tapered tower body */}
      <mesh position={[0, 110, 0]}>
        <cylinderGeometry args={[6, 16, 220, 10]} />
        <meshStandardMaterial
          color="#0b0d12"
          emissive="#1a2a3a"
          emissiveIntensity={0.55}
          roughness={0.6}
          metalness={0.4}
        />
      </mesh>

      {/* Emissive banding so it reads at night */}
      {[40, 90, 140, 190].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[7.2, 7.2, 3, 10]} />
          <meshBasicMaterial color="#3ad6ff" toneMapped={false} />
        </mesh>
      ))}

      {/* Rotating red beacon */}
      <group ref={beacon} position={[0, 220, 0]}>
        <mesh position={[2.2, 0, 0]}>
          <sphereGeometry args={[1.6, 16, 16]} />
          <meshBasicMaterial color="#ff2d2d" toneMapped={false} />
        </mesh>
        <pointLight color="#ff2d2d" intensity={60} distance={260} decay={1.4} />
      </group>
    </group>
  );
};

export default Spire;
