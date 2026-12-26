import { describe, expect, it } from 'vitest';
import { npcClip, NPC_VISUALS } from './npcVisuals';

describe('npcVisuals', () => {
  it('maps every street NPC type to a GLB', () => {
    for (const id of Object.keys(NPC_VISUALS)) {
      expect(NPC_VISUALS[id as keyof typeof NPC_VISUALS].url).toMatch(/\.glb$/);
    }
  });

  it('builds CharacterArmature clip paths', () => {
    expect(npcClip(NPC_VISUALS.civilian, 'idle')).toBe(
      'CharacterArmature|Idle_Neutral'
    );
    expect(npcClip(NPC_VISUALS.gangster, 'run')).toBe('CharacterArmature|Run');
  });
});
