import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { SkeletonUtils } from 'three-stdlib';
import * as THREE from 'three';
import type { NpcMood, NpcType } from '../game/npc';
import { npcClip, NPC_VISUALS } from '../game/npcVisuals';

export interface NpcAnimState {
  mood: NpcMood;
  moving: boolean;
  hitFlash: number;
}

interface NpcModelProps {
  type: NpcType;
  tint: string;
  stateRef: React.MutableRefObject<NpcAnimState>;
}

const NpcModel: React.FC<NpcModelProps> = ({ type, tint, stateRef }) => {
  const visual = NPC_VISUALS[type];
  const { scene, animations } = useGLTF(visual.url);
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const group = useRef<THREE.Group>(null);
  const { actions, mixer } = useAnimations(animations, group);
  const current = useRef('');
  const tinted = useRef(false);

  useEffect(() => {
    if (tinted.current) return;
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
        // Soft multiply toward the type tint without wiping texture albedo.
        std.color = std.color.clone().lerp(new THREE.Color(tint), 0.35);
        std.emissive = new THREE.Color(tint);
        std.emissiveIntensity =
          type === 'boss' || type === 'hitman' ? 0.28 : 0.12;
        std.metalness = Math.max(std.metalness ?? 0, 0.2);
        std.needsUpdate = true;
      }
    });
    tinted.current = true;
  }, [clone, tint, type]);

  useEffect(() => {
    const idle = actions[npcClip(visual, 'idle')];
    idle?.reset().fadeIn(0.2).play();
    current.current = npcClip(visual, 'idle');
    return () => {
      mixer.stopAllAction();
    };
  }, [actions, mixer, visual]);

  useFrame(() => {
    const st = stateRef.current;
    let next = npcClip(visual, 'idle');
    if (st.mood === 'dead') next = npcClip(visual, 'death');
    else if (st.mood === 'hostile' && !st.moving)
      next = npcClip(visual, 'attack');
    else if (st.mood === 'hostile' || st.mood === 'fleeing')
      next = npcClip(visual, st.moving ? 'run' : 'idle');
    else if (st.moving) next = npcClip(visual, 'walk');

    if (st.hitFlash > 0.55 && st.mood !== 'dead' && visual.clips.hit) {
      next = npcClip(visual, 'hit');
    }

    if (next === current.current) return;
    const from = actions[current.current];
    const to = actions[next];
    if (!to) return;
    from?.fadeOut(0.15);
    to.reset().fadeIn(0.15).play();
    if (st.mood === 'dead') {
      to.setLoop(THREE.LoopOnce, 1);
      to.clampWhenFinished = true;
    } else {
      to.setLoop(THREE.LoopRepeat, Infinity);
    }
    current.current = next;
  });

  return (
    <group
      ref={group}
      scale={visual.modelScale}
      position={[0, visual.yOffset, 0]}
      rotation={[0, Math.PI, 0]}
    >
      <primitive object={clone} />
    </group>
  );
};

useGLTF.preload('/models/npc/Character.glb');
useGLTF.preload('/models/npc/Enemy_2Legs.glb');
useGLTF.preload('/models/npc/Enemy_Large.glb');

export default NpcModel;
