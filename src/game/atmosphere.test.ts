import { describe, it, expect } from 'vitest';
import { fogColorForZone } from './atmosphere';

describe('fogColorForZone', () => {
  it('returns the cool blue-black spawn tint', () => {
    expect(fogColorForZone('safe_spawn')).toEqual([0.04, 0.03, 0.07]);
  });

  it('tints Dead Circuit amber and Blood Grid red', () => {
    const spawn = fogColorForZone('safe_spawn');
    const circuit = fogColorForZone('pve_north');
    const grid = fogColorForZone('pvp_arena');
    expect(circuit[0]).toBeGreaterThan(spawn[0]);
    expect(grid[0]).toBeGreaterThan(spawn[0]);
  });

  it('tints the Crater violet', () => {
    const spawn = fogColorForZone('safe_spawn');
    expect(fogColorForZone('boss_crater')[2]).toBeGreaterThan(spawn[2]);
  });

  it('falls back to the open-street tint for unknown zones', () => {
    expect(fogColorForZone('unknown')).toEqual(fogColorForZone('open'));
  });
});
