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
  const pulseRefs = useRef<(THREE.Group | null)[]>([]);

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
    // Per-beacon pulse so multiple drops don't throb in lockstep.
    for (let i = 0; i < beacons.length; i++) {
      const g = pulseRefs.current[i];
      if (!g) continue;
      const phase = now * 0.005 + i * 1.7;
      g.scale.setScalar(0.88 + 0.22 * Math.sin(phase));
    }
  });

  return (
    <group>
      {beacons.map((b, i) => (
        <group
          key={`${b.atMs}-${i}`}
          ref={(el) => {
            pulseRefs.current[i] = el;
          }}
          position={[b.x, b.y, b.z]}
        >
          {/* Ground disc — readable from first-person at 10–15 m. */}
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.55, 16]} />
            <meshBasicMaterial
              color="#c9a15a"
              transparent
              opacity={0.35}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 1.6, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 3.2, 8]} />
            <meshBasicMaterial
              color="#c9a15a"
              transparent
              opacity={0.78}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <pointLight
            color="#c9a15a"
            intensity={1.4}
            distance={8}
            decay={2}
            position={[0, 1.2, 0]}
          />
        </group>
      ))}
    </group>
  );
};

export default LootBeacons;
