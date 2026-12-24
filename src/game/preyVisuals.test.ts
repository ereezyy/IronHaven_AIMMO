import { describe, expect, it } from 'vitest';
import { PREY } from './hunting';
import { clipName, PREY_VISUALS } from './preyVisuals';

describe('preyVisuals', () => {
  it('maps every PreyId', () => {
    for (const id of Object.keys(PREY) as (keyof typeof PREY)[]) {
      expect(PREY_VISUALS[id]).toBeTruthy();
    }
  });

  it('gives drone_pest a procedural (null url) mesh', () => {
    expect(PREY_VISUALS.drone_pest.url).toBeNull();
  });

  it('builds AnimalArmature clip paths', () => {
    expect(clipName(PREY_VISUALS.chrome_hound, 'run')).toBe(
      'AnimalArmature|Gallop'
    );
    expect(clipName(PREY_VISUALS.neon_stag, 'attack')).toBe(
      'AnimalArmature|Attack_Headbutt'
    );
  });
});
