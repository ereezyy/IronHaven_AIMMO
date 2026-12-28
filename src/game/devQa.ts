// DEV-only headless QA bridge. Production builds never install window.__ihQa.
// Pure helpers stay testable; the install path wires live refs from MMOGame.

import { Vector3 } from 'three';
import { clearance } from './ballistics';
import { zoneAt } from './zones';
import { setQaLookArmed } from './mouseLook';
import { useGameStore } from '../store/gameState';

/** Unit offsets tried when standing off a target (south-first). */
const STAND_DIRS: [number, number][] = [
  [0, 1],
  [0.35, 1],
  [-0.35, 1],
  [1, 0.2],
  [-1, 0.2],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
];

function clearStand(
  tx: number,
  tz: number,
  standoff: number
): { x: number; z: number } | null {
  const from = new Vector3();
  const dir = new Vector3();
  for (const [ox, oz] of STAND_DIRS) {
    const len = Math.hypot(ox, oz) || 1;
    const x = tx + (ox / len) * standoff;
    const z = tz + (oz / len) * standoff;
    from.set(x, 1.5, z);
    dir.set(tx - x, 0, tz - z);
    const dist = dir.length();
    if (dist < 0.2) continue;
    dir.multiplyScalar(1 / dist);
    if (clearance(from, dir, dist + 0.4) >= dist - 0.15) return { x, z };
  }
  return null;
}

export interface QaNpcSnap {
  id: string;
  name: string;
  type: string;
  mood: string;
  health: number;
  maxHealth: number;
  x: number;
  z: number;
}

export interface QaPreySnap {
  id: string;
  defId: string;
  mood: string;
  health: number;
  x: number;
  z: number;
}

export interface QaSnapshot {
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  zone: { id: string; label: string; kind: string };
  health: number;
  money: number;
  kills: number;
  huntKills: number;
  npcs: QaNpcSnap[];
  prey: QaPreySnap[];
}

export interface QaHooks {
  getPlayer: () => {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
  };
  listNpcs: () => QaNpcSnap[];
  listPrey: () => QaPreySnap[];
  setLook: (yaw: number, pitch?: number) => void;
  warp: (x: number, y: number, z: number) => void;
  fire: () => void;
  respawn: () => void;
}

export interface IhQa {
  snapshot: () => QaSnapshot;
  /** Face the nearest living NPC. Returns false when none are available. */
  aimNearest: (opts?: {
    maxDist?: number;
    types?: string[];
    outsideSafe?: boolean;
  }) => boolean;
  /** Warp ~standoff meters from the nearest (or filtered) NPC and face it. */
  warpNear: (opts?: {
    maxDist?: number;
    types?: string[];
    standoff?: number;
    outsideSafe?: boolean;
  }) => boolean;
  /** Warp near the nearest living hunt prey. */
  warpNearPrey: (opts?: { standoff?: number; defIds?: string[] }) => boolean;
  /** Absolute teleport for zone setup (DEV QA). */
  warpTo: (x: number, y: number, z: number) => void;
  fire: () => void;
  /** Same path as the WASTED overlay button. */
  respawn: () => void;
}

/** Yaw that aims the camera forward vector at (tx, tz) from (px, pz). */
export function yawToward(
  px: number,
  pz: number,
  tx: number,
  tz: number
): number {
  const dx = tx - px;
  const dz = tz - pz;
  return Math.atan2(-dx, -dz);
}

/** Pitch (radians) toward a world-space height, clamped like mouse look. */
export function pitchToward(
  eyeY: number,
  targetY: number,
  dist: number
): number {
  if (dist < 0.05) return 0;
  const raw = Math.asin(Math.max(-1, Math.min(1, (targetY - eyeY) / dist)));
  // Match LOOK_PITCH_* in mouseSettings (roofs / Spire aimable).
  return Math.max(-1.15, Math.min(0.95, raw));
}

function rankedNpcs(
  npcs: QaNpcSnap[],
  px: number,
  pz: number,
  opts?: { maxDist?: number; types?: string[]; outsideSafe?: boolean }
): QaNpcSnap[] {
  const max = opts?.maxDist ?? 200;
  const maxSq = max * max;
  const types = opts?.types;
  const out: { n: QaNpcSnap; d: number }[] = [];
  for (const n of npcs) {
    if (n.mood === 'dead' || n.health <= 0) continue;
    if (types && types.length && !types.includes(n.type)) continue;
    if (opts?.outsideSafe && zoneAt(n.x, n.z).kind === 'safe') continue;
    const dx = n.x - px;
    const dz = n.z - pz;
    const d = dx * dx + dz * dz;
    if (d > maxSq) continue;
    out.push({ n, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.map((e) => e.n);
}

function pickNpc(
  npcs: QaNpcSnap[],
  px: number,
  pz: number,
  opts?: { maxDist?: number; types?: string[]; outsideSafe?: boolean }
): QaNpcSnap | null {
  return rankedNpcs(npcs, px, pz, opts)[0] ?? null;
}

export function buildIhQa(hooks: QaHooks): IhQa {
  const snapshot = (): QaSnapshot => {
    const p = hooks.getPlayer();
    const st = useGameStore.getState();
    const zone = zoneAt(p.x, p.z);
    return {
      player: p,
      zone: { id: zone.id, label: zone.label, kind: zone.kind },
      health: st.playerStats.health,
      money: st.playerStats.money,
      kills: st.sessionStats.totalKills,
      huntKills: st.sessionStats.huntKills,
      npcs: hooks.listNpcs(),
      prey: hooks.listPrey(),
    };
  };

  const aimNearest: IhQa['aimNearest'] = (opts) => {
    const p = hooks.getPlayer();
    const target = pickNpc(hooks.listNpcs(), p.x, p.z, opts);
    if (!target) return false;
    const dist = Math.hypot(target.x - p.x, target.z - p.z);
    const yaw = yawToward(p.x, p.z, target.x, target.z);
    const pitch = pitchToward(p.y + 0.64, 1.15, Math.max(dist, 0.5));
    hooks.setLook(yaw, pitch);
    return true;
  };

  const warpNear: IhQa['warpNear'] = (opts) => {
    const p = hooks.getPlayer();
    const standoff = opts?.standoff ?? 4.5;
    // Prefer a stand point with clear ballistics LOS; try the next NPC if none.
    for (const target of rankedNpcs(hooks.listNpcs(), p.x, p.z, opts)) {
      const stand = clearStand(target.x, target.z, standoff);
      if (!stand) continue;
      hooks.warp(stand.x, 1, stand.z);
      const yaw = yawToward(stand.x, stand.z, target.x, target.z);
      const pitch = pitchToward(1.64, 1.15, standoff);
      hooks.setLook(yaw, pitch);
      return true;
    }
    return false;
  };

  const warpNearPrey: IhQa['warpNearPrey'] = (opts) => {
    const p = hooks.getPlayer();
    const standoff = opts?.standoff ?? 4.2;
    const wanted = opts?.defIds;
    const list = hooks
      .listPrey()
      .filter((pr) => pr.mood !== 'dead' && pr.health > 0)
      .filter((pr) => !wanted?.length || wanted.includes(pr.defId))
      .map((pr) => ({
        pr,
        d: (pr.x - p.x) ** 2 + (pr.z - p.z) ** 2,
      }))
      .sort((a, b) => a.d - b.d);
    for (const { pr } of list) {
      const stand = clearStand(pr.x, pr.z, standoff);
      if (!stand) continue;
      hooks.warp(stand.x, 1, stand.z);
      const yaw = yawToward(stand.x, stand.z, pr.x, pr.z);
      const pitch = pitchToward(1.64, 0.7, standoff);
      hooks.setLook(yaw, pitch);
      return true;
    }
    return false;
  };

  return {
    snapshot,
    aimNearest,
    warpNear,
    warpNearPrey,
    warpTo: (x, y, z) => hooks.warp(x, y, z),
    fire: () => {
      setQaLookArmed(true);
      try {
        hooks.fire();
      } finally {
        setQaLookArmed(false);
      }
    },
    respawn: () => hooks.respawn(),
  };
}

declare global {
  interface Window {
    __ihQa?: IhQa;
  }
}

export function installDevQa(hooks: QaHooks): () => void {
  if (!import.meta.env.DEV) return () => {};
  window.__ihQa = buildIhQa(hooks);
  return () => {
    if (window.__ihQa) delete window.__ihQa;
  };
}
