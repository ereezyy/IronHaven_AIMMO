// Pure prey → Quaternius CC0 GLB mapping (no THREE).

import type { PreyId } from './hunting';

export interface PreyVisual {
  /** Public URL under /models/prey, or null for procedural mesh. */
  url: string | null;
  /** Extra uniform scale on top of PREY.scale. */
  modelScale: number;
  /** Y lift so feet sit on asphalt (model origin varies). */
  yOffset: number;
  /** Clip name suffixes after `AnimalArmature|`. */
  clips: {
    idle: string;
    walk: string;
    run: string;
    attack: string;
    death: string;
    hit?: string;
  };
}

const DOG_CLIPS: PreyVisual['clips'] = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Gallop',
  attack: 'Attack',
  death: 'Death',
  hit: 'Idle_HitReact_Left',
};

const HOOVED_CLIPS: PreyVisual['clips'] = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Gallop',
  attack: 'Attack_Headbutt',
  death: 'Death',
  hit: 'Idle_HitReact_Left',
};

export const PREY_VISUALS: Record<PreyId, PreyVisual> = {
  street_rat: {
    url: '/models/prey/Fox.glb',
    modelScale: 0.55,
    yOffset: 0,
    clips: DOG_CLIPS,
  },
  chrome_hound: {
    url: '/models/prey/Wolf.glb',
    modelScale: 0.85,
    yOffset: 0,
    clips: DOG_CLIPS,
  },
  neon_stag: {
    url: '/models/prey/Stag.glb',
    modelScale: 0.7,
    yOffset: 0,
    clips: HOOVED_CLIPS,
  },
  void_boar: {
    url: '/models/prey/Bull.glb',
    modelScale: 0.75,
    yOffset: 0,
    clips: HOOVED_CLIPS,
  },
  // Flying chrome pest — keep procedural so we don't stretch a mammal.
  drone_pest: {
    url: null,
    modelScale: 1,
    yOffset: 0.9,
    clips: DOG_CLIPS,
  },
};

export function clipName(
  visual: PreyVisual,
  key: keyof PreyVisual['clips']
): string {
  const suffix = visual.clips[key];
  if (!suffix) return `AnimalArmature|${visual.clips.idle}`;
  return `AnimalArmature|${suffix}`;
}
