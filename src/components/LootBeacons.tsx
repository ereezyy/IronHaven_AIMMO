import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Loot beacons — vertical additive gold light columns marking a drop.
interface Beacon {
  x: number;
  y: number;
  z: number;
  atMs: number;
}

let pushFn: ((b: Beacon) => void) | null = null;

/** Enqueue a loot beacon at a world position (kill drop). */
export function pushLoot(x: number, y: number, z: number): void {
  pushFn?.({ x, y, z, atMs: performance.now() });
}

const BEACON_MS = 15_000;

const LootBeacons: React.FC = () => {
  const [beacons, setBeacons] = useState<Beacon[]>([]);
  const group = useRef<THREE.Group>(null);

  useEffect(() => {
    pushFn = (b) => setBeacons((prev) => [...prev.slice(-7), b]);
    return () => {
      pushFn = null;
    };
  }, []);

  useFrame(() => {
    const now = performance.now();
    setBeacons((prev) => {
      const kept = prev.filter((b) => now - b.atMs < BEACON_MS);
      return kept.length === prev.length ? prev : kept;
    });
    if (group.current) {
      group.current.scale.setScalar(0.9 + 0.2 * Math.sin(now * 0.005));
    }
  });

  return (
    <group ref={group}>
      {beacons.map((b, i) => (
        <mesh key={i} position={[b.x, b.y + 1.5, b.z]}>
          <cylinderGeometry args={[0.12, 0.12, 3, 8]} />
          <meshBasicMaterial
            color="#c9a15a"
            transparent
            opacity={0.75}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
};

export default LootBeacons;
