// Pure NPC type → Quaternius cyberpunk GLB mapping (no THREE).

import type { NpcType } from './npc';

export interface NpcVisual {
  url: string;
  /** Extra scale on the skinned mesh. */
  modelScale: number;
  /** Feet offset so the capsule origin matches asphalt. */
  yOffset: number;
  clips: {
    idle: string;
    walk: string;
    run: string;
    attack: string;
    death: string;
    hit?: string;
  };
}

const CIVILIAN_CLIPS: NpcVisual['clips'] = {
  idle: 'Idle_Neutral',
  walk: 'Walk',
  run: 'Run',
  attack: 'Punch_Right',
  death: 'Death',
  hit: 'HitRecieve',
};

const ENEMY_CLIPS: NpcVisual['clips'] = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Run',
  attack: 'Attack',
  death: 'Death',
  hit: 'Idle',
};

export const NPC_VISUALS: Record<NpcType, NpcVisual> = {
  civilian: {
    url: '/models/npc/Character.glb',
    modelScale: 0.95,
    yOffset: 0,
    clips: CIVILIAN_CLIPS,
  },
  dealer: {
    url: '/models/npc/Character.glb',
    modelScale: 0.95,
    yOffset: 0,
    clips: CIVILIAN_CLIPS,
  },
  gangster: {
    url: '/models/npc/Enemy_2Legs.glb',
    modelScale: 0.9,
    yOffset: 0,
    clips: ENEMY_CLIPS,
  },
  police: {
    url: '/models/npc/Character.glb',
    modelScale: 1,
    yOffset: 0,
    clips: {
      ...CIVILIAN_CLIPS,
      idle: 'Idle_Gun_Pointing',
      attack: 'Gun_Shoot',
    },
  },
  hitman: {
    url: '/models/npc/Enemy_Large.glb',
    modelScale: 0.85,
    yOffset: 0,
    clips: ENEMY_CLIPS,
  },
  boss: {
    url: '/models/npc/Enemy_Large.glb',
    modelScale: 1.15,
    yOffset: 0,
    clips: ENEMY_CLIPS,
  },
};

export function npcClip(
  visual: NpcVisual,
  key: keyof NpcVisual['clips']
): string {
  const suffix = visual.clips[key] || visual.clips.idle;
  return `CharacterArmature|${suffix}`;
}
