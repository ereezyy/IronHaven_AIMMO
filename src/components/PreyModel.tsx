import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { SkeletonUtils } from 'three-stdlib';
import * as THREE from 'three';
import type { PreyId, PreyMood } from '../game/hunting';
import { clipName, PREY_VISUALS } from '../game/preyVisuals';

export interface PreyAnimState {
  mood: PreyMood;
  moving: boolean;
  hitFlash: number;
}

interface SkinnedPreyProps {
  url: string;
  preyId: PreyId;
  tint: string;
  scale: number;
  yOffset: number;
  stateRef: React.MutableRefObject<PreyAnimState>;
}

const SkinnedPrey: React.FC<SkinnedPreyProps> = ({
  url,
  preyId,
  tint,
  scale,
  yOffset,
  stateRef,
}) => {
  const visual = PREY_VISUALS[preyId];
  const { scene, animations } = useGLTF(url);
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const group = useRef<THREE.Group>(null);
  const { actions, mixer } = useAnimations(animations, group);
  const current = useRef<string>('');
  const tintApplied = useRef(false);

  useEffect(() => {
    if (tintApplied.current) return;
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std || !('color' in std)) continue;
        // Keep albedo; push cyber emissive from the prey tint.
        std.emissive = new THREE.Color(tint);
        std.emissiveIntensity = preyId === 'neon_stag' ? 0.45 : 0.18;
        std.metalness = Math.max(std.metalness ?? 0, 0.25);
        std.roughness = Math.min(std.roughness ?? 1, 0.65);
        std.needsUpdate = true;
      }
    });
    tintApplied.current = true;
  }, [clone, tint, preyId]);

  useEffect(() => {
    const idle = actions[clipName(visual, 'idle')];
    idle?.reset().fadeIn(0.2).play();
    current.current = clipName(visual, 'idle');
    return () => {
      mixer.stopAllAction();
    };
  }, [actions, mixer, visual]);

  useFrame(() => {
    const st = stateRef.current;
    let next = clipName(visual, 'idle');
    if (st.mood === 'dead') next = clipName(visual, 'death');
    else if (st.mood === 'hostile' && !st.moving)
      next = clipName(visual, 'attack');
    else if (st.mood === 'hostile' || st.mood === 'flee')
      next = clipName(visual, st.moving ? 'run' : 'idle');
    else if (st.moving) next = clipName(visual, 'walk');

    if (st.hitFlash > 0.6 && st.mood !== 'dead' && visual.clips.hit) {
      next = clipName(visual, 'hit');
    }

    if (next !== current.current) {
      const from = actions[current.current];
      const to = actions[next];
      if (to) {
        from?.fadeOut(0.15);
        to.reset().fadeIn(0.15).play();
        if (st.mood === 'dead') {
          to.setLoop(THREE.LoopOnce, 1);
          to.clampWhenFinished = true;
        } else {
          to.setLoop(THREE.LoopRepeat, Infinity);
        }
        current.current = next;
      }
    }
  });

  return (
    <group ref={group} scale={scale} position={[0, yOffset, 0]}>
      <primitive object={clone} />
    </group>
  );
};

/** Procedural flying chrome disc for drone_pest. */
const DronePestMesh: React.FC<{ tint: string; hitFlash: number }> = ({
  tint,
  hitFlash,
}) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.y = 0.9 + Math.sin(clock.elapsedTime * 3.2) * 0.12;
    ref.current.rotation.y = clock.elapsedTime * 1.6;
  });
  return (
    <group ref={ref}>
      <mesh castShadow>
        <cylinderGeometry args={[0.45, 0.45, 0.12, 16]} />
        <meshStandardMaterial
          color={tint}
          emissive={tint}
          emissiveIntensity={hitFlash > 0 ? 1.4 : 0.55}
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <sphereGeometry args={[0.18, 12, 10]} />
        <meshStandardMaterial
          color="#3ad6ff"
          emissive="#3ad6ff"
          emissiveIntensity={0.8}
          metalness={0.4}
          roughness={0.3}
        />
      </mesh>
    </group>
  );
};

interface PreyModelProps {
  preyId: PreyId;
  tint: string;
  scale: number;
  stateRef: React.MutableRefObject<PreyAnimState>;
}

const PreyModel: React.FC<PreyModelProps> = ({
  preyId,
  tint,
  scale,
  stateRef,
}) => {
  const visual = PREY_VISUALS[preyId];
  if (!visual.url) {
    return <DronePestMesh tint={tint} hitFlash={stateRef.current.hitFlash} />;
  }
  return (
    <SkinnedPrey
      url={visual.url}
      preyId={preyId}
      tint={tint}
      scale={scale * visual.modelScale}
      yOffset={visual.yOffset}
      stateRef={stateRef}
    />
  );
};

// Preload mammal GLBs used by the herd.
useGLTF.preload('/models/prey/Fox.glb');
useGLTF.preload('/models/prey/Wolf.glb');
useGLTF.preload('/models/prey/Stag.glb');
useGLTF.preload('/models/prey/Bull.glb');

export default PreyModel;
