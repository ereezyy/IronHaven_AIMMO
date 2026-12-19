import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { zoneAt } from '../game/zones';
import { fogColorForZone } from '../game/atmosphere';

// Lerps the scene fog colour toward the current zone tint over ~2 s.
const FogByZone: React.FC<{
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
}> = ({ playerPosRef }) => {
  const scene = useThree((s) => s.scene);
  const current = useRef(new THREE.Color(...fogColorForZone('safe_spawn')));
  const target = useRef(new THREE.Color());

  useFrame((_, delta) => {
    const p = playerPosRef.current;
    const [r, g, b] = fogColorForZone(zoneAt(p.x, p.z).id);
    target.current.set(r, g, b);
    current.current.lerp(target.current, Math.min(1, delta * 0.5));
    const fog = scene.fog as THREE.FogExp2 | null;
    if (fog) fog.color.copy(current.current);
  });

  return null;
};

export default FogByZone;
