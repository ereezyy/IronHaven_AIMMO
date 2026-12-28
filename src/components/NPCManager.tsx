import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import NpcModel, { type NpcAnimState } from './NpcModel';
import { radialTexture } from './AmbientVFX';
import { pushMoney } from './CombatFeedback';
import { pushLoot } from './LootBeacons';
import { triggerHitstop } from '../game/feedback';
import { gameAudio } from '../lib/gameAudio';
import { useGameStore } from '../store/gameState';
import {
  Npc,
  NpcEvent,
  createNpcs,
  damageNpc,
  explodeNpcs,
  knockbackNpc,
  npcColor,
  tickNpc,
  TALK_RANGE,
} from '../game/npc';
import { isSafeZoneAt, isSpawnProtected } from '../game/zones';
import { EbaifClient } from '../integration/ebaifClient';
import { buildEncounterTelemetry } from '../integration/ebaifBridge';

export type AttackFn = import('../game/ballistics').Attack;
export type ExplosionFn = (
  x: number,
  z: number,
  radius: number,
  damage: number
) => void;

export interface NpcBlip {
  x: number;
  z: number;
  hostile: boolean;
  type: string;
}

interface NPCManagerProps {
  count?: number;
  seed?: number;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  onNearest: (npc: Npc | null) => void;
  attackApi: React.MutableRefObject<AttackFn | null>;
  explosionApi: React.MutableRefObject<ExplosionFn | null>;
  /** Live minimap blips — written every frame, no React re-renders. */
  blipsRef?: React.MutableRefObject<NpcBlip[]>;
  /** Optional EBAIF learning-service bridge. */
  bridge?: EbaifClient;
  /** DEV QA: full living roster snapshot, rewritten every frame. */
  rosterRef?: React.MutableRefObject<
    {
      id: string;
      name: string;
      type: string;
      mood: string;
      health: number;
      maxHealth: number;
      x: number;
      z: number;
    }[]
  >;
}

const NPCManager: React.FC<NPCManagerProps> = ({
  count = 24,
  seed = 1337,
  playerPosRef,
  onNearest,
  attackApi,
  explosionApi,
  blipsRef,
  bridge,
  rosterRef,
}) => {
  const npcs = useMemo(() => createNpcs(count, seed), [count, seed]);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const moodLights = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const fills = useRef<(THREE.Mesh | null)[]>([]);
  const bars = useRef<(THREE.Group | null)[]>([]);
  const lastNearest = useRef<string | null>(null);
  const prevPos = useMemo(() => npcs.map((n) => ({ x: n.x, z: n.z })), [npcs]);
  const lastTelemetryAt = useRef(0);
  const animStates = useRef(
    npcs.map(
      (): NpcAnimState => ({
        mood: 'calm',
        moving: false,
        hitFlash: 0,
      })
    )
  );
  const animRefs = useRef(
    npcs.map((_, i) => ({
      current: animStates.current[i],
    }))
  );

  // Ink-splatter burst pool — a single Points cloud mutated in-place per frame.
  const PARTICLE_COUNT = 300;
  const particlePos = useMemo(() => {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) arr[i * 3 + 1] = -9999; // park off-screen
    return arr;
  }, []);
  const particleVel = useRef(new Float32Array(PARTICLE_COUNT * 3));
  const particleLife = useRef(new Float32Array(PARTICLE_COUNT));
  const particleGeo = useRef<THREE.BufferGeometry>(null);
  const nextParticle = useRef(0);
  // Soft radial sprite so splatter points render as round droplets.
  const splatterTex = useMemo(() => radialTexture('rgba(255,90,70,1)'), []);

  // Escalating feedback: a routine hit pops a small splatter, but a kill erupts
  // — more ink, faster, longer-lived — so finishing a target reads as a
  // distinct, high-impact payoff rather than just another hit.
  const spawnBurst = (
    x: number,
    y: number,
    z: number,
    count = 14,
    speedScale = 1
  ) => {
    const pos = particlePos;
    const vel = particleVel.current;
    const life = particleLife.current;
    for (let k = 0; k < count; k++) {
      const idx = nextParticle.current % PARTICLE_COUNT;
      nextParticle.current++;
      const o = idx * 3;
      pos[o] = x;
      pos[o + 1] = y;
      pos[o + 2] = z;
      const ang = Math.random() * Math.PI * 2;
      const sp = (1.5 + Math.random() * 4.5) * speedScale;
      vel[o] = Math.cos(ang) * sp;
      vel[o + 1] = (2.5 + Math.random() * 4) * speedScale;
      vel[o + 2] = Math.sin(ang) * sp;
      life[idx] = (0.5 + Math.random() * 0.35) * (speedScale > 1 ? 1.3 : 1);
    }
  };

  const applyEvents = (events: NpcEvent[]) => {
    if (events.length === 0) return;
    const s = useGameStore.getState();
    let rep = 0;
    let money = 0;
    let wanted = 0;
    let dmg = 0;
    for (const e of events) {
      if (e.kind === 'damage') {
        dmg += e.amount || 0;
      } else if (e.kind === 'kill' && e.npc) {
        rep += e.rep || 0;
        money += e.money || 0;
        if (e.npc.type === 'police') {
          wanted += 2;
          // Also bumps totalKills + awards npc_kill XP.
          s.incrementPoliceKillCount();
        } else {
          useGameStore.setState((st) => ({
            sessionStats: {
              ...st.sessionStats,
              totalKills: st.sessionStats.totalKills + 1,
            },
          }));
          const xpAmt =
            e.npc.type === 'boss'
              ? 90
              : e.npc.type === 'hitman'
                ? 60
                : e.npc.type === 'gangster'
                  ? 40
                  : 28;
          s.gainXp('npc_kill', xpAmt);
          if (e.npc.type === 'civilian') wanted += 1;
        }
        s.addAction(`killed_${e.npc.type}`);
      }
    }
    // Protected players (safe zone / spawn grace) take no damage even from
    // hits already in flight when they crossed the boundary.
    const p = playerPosRef.current;
    if (isSafeZoneAt(p.x, p.z) || isSpawnProtected()) dmg = 0;
    const ps = useGameStore.getState().playerStats;
    s.updateStats({
      health: Math.max(0, ps.health - dmg),
      reputation: ps.reputation + rep,
      money: ps.money + money,
      wanted: Math.min(5, ps.wanted + wanted),
    });
  };

  useEffect(() => {
    attackApi.current = (damage, shot) => {
      for (const target of npcs) {
        if (target.mood === 'dead') continue;
        const hit = (headshot: boolean) => {
          const events: NpcEvent[] = [];
          damageNpc(target, headshot ? Math.round(damage * 2) : damage, events);
          knockbackNpc(
            target,
            playerPosRef.current.x,
            playerPosRef.current.z,
            0.25
          );
          const killed = events.some((e) => e.kind === 'kill');
          // Kill → big, fast eruption; hit → small splatter.
          if (killed) {
            spawnBurst(target.x, 1.1, target.z, 34, 1.7);
            triggerHitstop();
            pushLoot(target.x, 1.1, target.z);
            const ke = events.find((e) => e.kind === 'kill') as
              | { money?: number }
              | undefined;
            if (ke) {
              pushMoney(target.x, 1.7, target.z, ke.money ?? 0);
              gameAudio.play('cash', 0.2);
            }
          } else
            spawnBurst(
              target.x,
              1.1,
              target.z,
              headshot ? 24 : 14,
              headshot ? 1.3 : 1
            );
          applyEvents(events);
        };
        // Head sphere wins when the reticle is high; torso otherwise.
        shot.offer(target.x, 1.7, target.z, 0.24, () => hit(true), true);
        shot.offer(target.x, 1.15, target.z, 0.62, () => hit(false));
      }
    };
    explosionApi.current = (x, z, radius, damage) => {
      const events: NpcEvent[] = [];
      explodeNpcs(npcs, x, z, radius, damage, events);
      applyEvents(events);
    };
    return () => {
      attackApi.current = null;
      explosionApi.current = null;
    };
  }, [npcs, playerPosRef, attackApi]);

  useFrame((_, delta) => {
    const p = playerPosRef.current;
    const ps = useGameStore.getState().playerStats;
    const st = useGameStore.getState();
    const snap = {
      x: p.x,
      z: p.z,
      wanted: ps.wanted,
      reputation: ps.reputation,
      kills: ps.policeKillCount,
      factionId: st.factionId,
    };
    const dt = Math.min(delta, 0.05);
    const events: NpcEvent[] = [];
    let nearest: Npc | null = null;
    let nearestSq = TALK_RANGE * TALK_RANGE;
    let nearestAny: Npc | null = null;
    let nearestAnySq = Infinity;
    const mod = bridge?.currentModulation;

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      npc.modulation = mod;
      tickNpc(npc, snap, dt, events, npcs);

      const g = groups.current[i];
      const dead = npc.mood === 'dead';
      if (g) {
        g.position.set(npc.x, dead ? 0.3 : 1, npc.z);
        g.rotation.y = npc.rotation;
        // Collapse to a fallen silhouette on death.
        g.rotation.x = dead ? Math.PI / 2 : 0;
      }
      const light = moodLights.current[i];
      if (light) light.color.set(npcColor(npc));

      // Ground speed for the walk/run animation blender.
      const pdx = npc.x - prevPos[i].x;
      const pdz = npc.z - prevPos[i].z;
      prevPos[i].x = npc.x;
      prevPos[i].z = npc.z;
      const instant = dead ? 0 : Math.sqrt(pdx * pdx + pdz * pdz) / dt;
      const st = animStates.current[i];
      st.mood = npc.mood;
      st.moving = !dead && instant > 0.35;
      st.hitFlash = npc.hitFlash;
      animRefs.current[i].current = st;

      const frac = npc.health / npc.maxHealth;
      const bar = bars.current[i];
      const fill = fills.current[i];
      if (bar) bar.visible = npc.mood !== 'dead' && frac < 1;
      if (fill) {
        fill.scale.x = Math.max(0.001, frac);
        fill.position.x = -(1.2 * (1 - frac)) / 2;
      }

      if (npc.mood !== 'dead') {
        const dx = npc.x - p.x;
        const dz = npc.z - p.z;
        const d = dx * dx + dz * dz;
        if (d < nearestAnySq) {
          nearestAnySq = d;
          nearestAny = npc;
        }
        if (d < nearestSq) {
          nearestSq = d;
          nearest = npc;
        }
      }
    }

    applyEvents(events);

    // Throttled encounter telemetry to the EBAIF learning service.
    if (bridge && nearestAny) {
      const now = performance.now();
      if (now - lastTelemetryAt.current > 2000) {
        lastTelemetryAt.current = now;
        bridge.sendTelemetry(buildEncounterTelemetry(nearestAny, snap));
      }
    }

    // Feed the HUD minimap without scheduling React renders.
    if (blipsRef) {
      const blips: NpcBlip[] = [];
      for (const npc of npcs) {
        if (npc.mood === 'dead') continue;
        blips.push({
          x: npc.x,
          z: npc.z,
          hostile: npc.mood === 'hostile',
          type: npc.type,
        });
      }
      blipsRef.current = blips;
    }

    if (rosterRef) {
      rosterRef.current = npcs.map((npc) => ({
        id: npc.id,
        name: npc.name,
        type: npc.type,
        mood: npc.mood,
        health: npc.health,
        maxHealth: npc.maxHealth,
        x: npc.x,
        z: npc.z,
      }));
    }

    // Advance the ink-splatter pool — gravity, integrate, retire expired points.
    const pos = particlePos;
    const vel = particleVel.current;
    const life = particleLife.current;
    for (let k = 0; k < PARTICLE_COUNT; k++) {
      if (life[k] <= 0) continue;
      life[k] -= dt;
      const o = k * 3;
      vel[o + 1] -= 12 * dt;
      pos[o] += vel[o] * dt;
      pos[o + 1] += vel[o + 1] * dt;
      pos[o + 2] += vel[o + 2] * dt;
      if (life[k] <= 0) pos[o + 1] = -9999;
    }
    const geo = particleGeo.current;
    if (geo)
      (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    const nearestId = nearest ? nearest.id : null;
    if (nearestId !== lastNearest.current) {
      lastNearest.current = nearestId;
      onNearest(nearest);
    }
  });

  return (
    <group>
      {npcs.map((npc, i) => (
        <group
          key={npc.id}
          ref={(el) => (groups.current[i] = el)}
          position={[npc.x, 1, npc.z]}
        >
          <group position={[0, -1, 0]}>
            <NpcModel
              type={npc.type}
              tint={
                npc.type === 'police'
                  ? '#7d94b8'
                  : npc.type === 'boss'
                    ? '#a855f7'
                    : npc.type === 'hitman'
                      ? '#c03a30'
                      : npc.type === 'gangster'
                        ? '#8a6a4a'
                        : '#b9a98f'
              }
              stateRef={animRefs.current[i]}
            />
          </group>
          {/* Mood indicator — small marker over the head whose color
              tracks calm/alert/hostile/fleeing/dead state. */}
          <mesh position={[0, 1.15, 0]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshBasicMaterial
              ref={(el) =>
                (moodLights.current[i] = el as THREE.MeshBasicMaterial)
              }
              color={npcColor(npc)}
            />
          </mesh>
          <group
            ref={(el) => (bars.current[i] = el)}
            position={[0, 1.45, 0]}
            visible={false}
          >
            <mesh>
              <planeGeometry args={[1.2, 0.12]} />
              <meshBasicMaterial color="#1a1c1f" />
            </mesh>
            <mesh ref={(el) => (fills.current[i] = el)} position={[0, 0, 0.01]}>
              <planeGeometry args={[1.2, 0.1]} />
              <meshBasicMaterial color="#c03a30" />
            </mesh>
          </group>
        </group>
      ))}

      {/* Ink-splatter burst cloud — ref-driven, shared across all hits. */}
      <points frustumCulled={false}>
        <bufferGeometry ref={particleGeo}>
          <bufferAttribute
            attach="attributes-position"
            count={PARTICLE_COUNT}
            array={particlePos}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          map={splatterTex}
          color="#c03a30"
          size={0.3}
          sizeAttenuation
          transparent
          opacity={0.92}
          depthWrite={false}
        />
      </points>
    </group>
  );
};

export default NPCManager;
