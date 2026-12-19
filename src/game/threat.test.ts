import { describe, it, expect } from 'vitest';
import { musicState, type MusicState } from './threat';

describe('musicState', () => {
  it('boss alive wins over everything', () => {
    expect(musicState(true, true)).toBe('boss');
    expect(musicState(true, false)).toBe('boss');
  });

  it('any aggro selects combat when no boss is alive', () => {
    expect(musicState(false, true)).toBe('combat');
  });

  it('defaults to explore', () => {
    expect(musicState(false, false)).toBe('explore');
  });

  it('covers all three states', () => {
    const seen = new Set<MusicState>();
    seen.add(musicState(true, false));
    seen.add(musicState(false, true));
    seen.add(musicState(false, false));
    expect(seen).toEqual(new Set(['boss', 'combat', 'explore']));
  });
});
