// Threat → music-state mapping (Badass Pass, Phase 3). Pure: the music engine
// in src/lib/music.ts consumes this and never decides state itself.

export type MusicState = 'explore' | 'combat' | 'boss';

/**
 * One threat signal, one music state. A living boss dominates; otherwise any
 * aggro flips to combat; otherwise the world stays exploratory.
 */
export function musicState(bossAlive: boolean, anyAggro: boolean): MusicState {
  if (bossAlive) return 'boss';
  if (anyAggro) return 'combat';
  return 'explore';
}
