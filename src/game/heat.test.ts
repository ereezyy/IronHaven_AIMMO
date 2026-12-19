import { describe, it, expect } from 'vitest';
import { addHeat, decayHeat, MAX_HEAT } from './heat';

describe('heat', () => {
  it('clamps at MAX_HEAT', () => {
    expect(addHeat(4, 1)).toBe(5);
    expect(addHeat(5, 3)).toBe(5);
    expect(MAX_HEAT).toBe(5);
  });

  it('decays one pip per full 30s out of combat', () => {
    expect(decayHeat(3, 30)).toBe(2);
    expect(decayHeat(3, 59)).toBe(2);
    expect(decayHeat(3, 60)).toBe(1);
    expect(decayHeat(1, 100)).toBe(0);
    expect(decayHeat(0, 500)).toBe(0);
  });
});
