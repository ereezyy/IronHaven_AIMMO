import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { SkeletonUtils } from 'three-stdlib';

// Free CC0/MIT animated robot (three.js "RobotExpressive"): 14 clips including
// Idle / Walking / Running / Jump / Death. Used as decorative mech NPCs.
const URL = '/models/robot_expressive.glb';

const SPOTS: { position: [number, number, number]; rotation: number }[] = [
  { position: [10, 0, 10], rotation: 0.7 },
  { position: [-10, 0, 10], rotation: 2.2 },
  { position: [10, 0, -10], rotation: 4.1 },
];

const Robot: React.FC<{
  position: [number, number, number];
  rotation: number;
}> = ({ position, rotation }) => {
  const { scene, animations } = useGLTF(URL);
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const group = useRef<THREE.Group>(null);
  const { actions } = useAnimations(animations, group);

  useEffect(() => {
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
  }, [clone]);

  useEffect(() => {
    const idle = actions.Idle;
    if (idle) idle.reset().play();
  }, [actions]);

  return (
    <group ref={group} position={position} rotation={[0, rotation, 0]}>
      <primitive object={clone} />
    </group>
  );
};

const RobotProps: React.FC = () => (
  <>
    {SPOTS.map((s, i) => (
      <Robot key={i} position={s.position} rotation={s.rotation} />
    ))}
  </>
);

useGLTF.preload(URL);

export default RobotProps;
