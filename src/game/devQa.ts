// DEV-only headless QA bridge. Production builds never install window.__ihQa.
// Pure helpers stay testable; the install path wires live refs from MMOGame.

import { zoneAt } from './zones';
import { setQaLookArmed } from './mouseLook';
import { useGameStore } from '../store/gameState';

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

export interface QaSnapshot {
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  zone: { id: string; label: string; kind: string };
  health: number;
  money: number;
  kills: number;
  npcs: QaNpcSnap[];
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
  return Math.max(-0.75, Math.min(0.38, raw));
}

function pickNpc(
  npcs: QaNpcSnap[],
  px: number,
  pz: number,
  opts?: { maxDist?: number; types?: string[]; outsideSafe?: boolean }
): QaNpcSnap | null {
  const max = opts?.maxDist ?? 200;
  const maxSq = max * max;
  const types = opts?.types;
  let best: QaNpcSnap | null = null;
  let bestSq = Infinity;
  for (const n of npcs) {
    if (n.mood === 'dead' || n.health <= 0) continue;
    if (types && types.length && !types.includes(n.type)) continue;
    if (opts?.outsideSafe && zoneAt(n.x, n.z).kind === 'safe') continue;
    const dx = n.x - px;
    const dz = n.z - pz;
    const d = dx * dx + dz * dz;
    if (d > maxSq || d >= bestSq) continue;
    bestSq = d;
    best = n;
  }
  return best;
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
      npcs: hooks.listNpcs(),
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
    const target = pickNpc(hooks.listNpcs(), p.x, p.z, opts);
    if (!target) return false;
    const standoff = opts?.standoff ?? 4.5;
    // Stand due +Z (south) of the target so the aim ray is axis-aligned and
    // less likely to clip a building corner between player and NPC.
    const nx = target.x;
    const nz = target.z + standoff;
    hooks.warp(nx, 1, nz);
    const yaw = yawToward(nx, nz, target.x, target.z);
    const pitch = pitchToward(1.64, 1.15, standoff);
    hooks.setLook(yaw, pitch);
    return true;
  };

  return {
    snapshot,
    aimNearest,
    warpNear,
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
