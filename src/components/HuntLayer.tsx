import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  createPreyHerd,
  tickPrey,
  damagePrey,
  PREY,
  type PreyEvent,
} from '../game/hunting';
import { PREY_VISUALS } from '../game/preyVisuals';
import { isSafeZoneAt, isSpawnProtected } from '../game/zones';
import { useGameStore } from '../store/gameState';
import { gameAudio } from '../lib/gameAudio';
import { triggerHitstop } from '../game/feedback';
import { pushMoney } from './CombatFeedback';
import { pushLoot } from './LootBeacons';
import PreyModel, { type PreyAnimState } from './PreyModel';

export type HuntAttackFn = import('../game/ballistics').Attack;

interface HuntLayerProps {
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  huntAttackApi: React.MutableRefObject<HuntAttackFn | null>;
  /** DEV QA: living prey roster rewritten each frame. */
  rosterRef?: React.MutableRefObject<
    {
      id: string;
      defId: string;
      mood: string;
      health: number;
      x: number;
      z: number;
    }[]
  >;
}

const HuntLayer: React.FC<HuntLayerProps> = ({
  playerPosRef,
  huntAttackApi,
  rosterRef,
}) => {
  const herd = useMemo(() => createPreyHerd(20), []);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const prevPos = useRef(herd.map((p) => ({ x: p.x, z: p.z })));
  const animStates = useRef(
    herd.map(
      (): PreyAnimState => ({
        mood: 'wander',
        moving: false,
        hitFlash: 0,
      })
    )
  );
  // Stable per-slot refs so PreyModel can read without React re-renders.
  const animRefs = useRef(
    herd.map((_, i) => ({
      current: animStates.current[i],
    }))
  );
  const registerHuntKill = useGameStore((s) => s.registerHuntKill);

  useFrame((_, delta) => {
    const p = playerPosRef.current;
    const alive = useGameStore.getState().playerStats.health > 0;
    const dt = Math.min(delta, 0.05);
    const now = Date.now();
    const events: PreyEvent[] = [];

    for (let i = 0; i < herd.length; i++) {
      const prey = herd[i];
      tickPrey(prey, { x: p.x, z: p.z, alive }, dt, now, events);
      const g = groups.current[i];
      const def = PREY[prey.defId];
      const dx = prey.x - prevPos.current[i].x;
      const dz = prey.z - prevPos.current[i].z;
      const moved = dx * dx + dz * dz > 0.0004;
      prevPos.current[i].x = prey.x;
      prevPos.current[i].z = prey.z;

      const st = animStates.current[i];
      st.mood = prey.mood;
      st.moving = moved && prey.mood !== 'dead';
      st.hitFlash = prey.hitFlash;
      animRefs.current[i].current = st;

      if (g) {
        const y =
          prey.mood === 'dead' ? 0.05 : PREY_VISUALS[prey.defId].url ? 0 : 0.45;
        g.position.set(prey.x, y, prey.z);
        g.rotation.y = prey.rotation;
        g.scale.setScalar(prey.mood === 'dead' ? def.scale * 0.95 : def.scale);
        g.visible = prey.mood !== 'dead' || now < prey.respawnAt - 40000;
      }
    }

    if (rosterRef) {
      rosterRef.current = herd.map((prey) => ({
        id: prey.id,
        defId: prey.defId,
        mood: prey.mood,
        health: prey.health,
        x: prey.x,
        z: prey.z,
      }));
    }

    if (events.length === 0) return;
    let dmg = 0;
    for (const e of events) {
      if (e.kind === 'damage_player') dmg += e.amount || 0;
      if (e.kind === 'prey_kill') {
        const s = useGameStore.getState();
        s.updateStats({
          money: s.playerStats.money + (e.money || 0),
        });
        s.gainXp('hunt', e.xp);
        registerHuntKill();
        triggerHitstop();
        pushLoot(e.x ?? 0, 1.1, e.z ?? 0);
        if ((e.money || 0) > 0)
          pushMoney(e.x ?? 0, 1.7, e.z ?? 0, e.money || 0);
        gameAudio.play('kill', 0.35);
        gameAudio.play('cash', 0.28);
        s.addAction(`hunt_${e.preyId}`);
      }
    }
    if (dmg > 0 && !isSafeZoneAt(p.x, p.z) && !isSpawnProtected()) {
      const s = useGameStore.getState();
      s.updateStats({
        health: Math.max(0, s.playerStats.health - dmg),
      });
      gameAudio.play('hit', 0.3);
    }
  });

  React.useEffect(() => {
    huntAttackApi.current = (damage, shot) => {
      for (const best of herd) {
        if (best.mood === 'dead') continue;
        const visual = PREY_VISUALS[best.defId];
        const aimY = visual.url ? 0.7 : 0.95;
        shot.offer(best.x, aimY, best.z, 0.75, () => {
          const events: PreyEvent[] = [];
          const now = Date.now();
          damagePrey(best, damage, now, events);

          for (const e of events) {
            if (e.kind === 'prey_kill') {
              const s = useGameStore.getState();
              s.updateStats({ money: s.playerStats.money + (e.money || 0) });
              s.gainXp('hunt', e.xp);
              registerHuntKill();
              triggerHitstop();
              pushLoot(best.x, 1.1, best.z);
              if ((e.money || 0) > 0)
                pushMoney(best.x, 1.7, best.z, e.money || 0);
              gameAudio.play('kill', 0.4);
              gameAudio.play('cash', 0.28);
            }
          }
        });
      }
    };
    return () => {
      huntAttackApi.current = null;
    };
  }, [herd, huntAttackApi, playerPosRef, registerHuntKill]);

  return (
    <group>
      {herd.map((prey, i) => {
        const def = PREY[prey.defId];
        return (
          <group
            key={prey.id}
            ref={(el) => {
              groups.current[i] = el;
            }}
            position={[prey.x, 0.45, prey.z]}
          >
            <PreyModel
              preyId={prey.defId}
              tint={def.color}
              scale={1}
              stateRef={animRefs.current[i]}
            />
            {prey.mood !== 'dead' && prey.health < def.maxHealth && (
              <Html center position={[0, 1.4, 0]} distanceFactor={12}>
                <div
                  style={{
                    width: 48,
                    height: 3,
                    background: '#111',
                    border: '1px solid #333',
                  }}
                >
                  <div
                    style={{
                      width: `${(prey.health / def.maxHealth) * 100}%`,
                      height: '100%',
                      background: '#c9a15a',
                    }}
                  />
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};

export default HuntLayer;
