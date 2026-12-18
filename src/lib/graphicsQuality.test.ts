import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  degradeGfxTier,
  getGfxSettings,
  readGfxTier,
  writeGfxTier,
} from './graphicsQuality';

const KEY = 'ironhaven_gfx_tier';

const hasStorage =
  typeof localStorage !== 'undefined' &&
  typeof localStorage.setItem === 'function' &&
  typeof localStorage.getItem === 'function' &&
  typeof localStorage.removeItem === 'function';

describe('graphicsQuality', () => {
  beforeEach(() => {
    if (hasStorage) localStorage.removeItem(KEY);
  });
  afterEach(() => {
    if (hasStorage) localStorage.removeItem(KEY);
  });

  it('defaults to performance (light post, no SMAA)', () => {
    const s = getGfxSettings(readGfxTier());
    expect(s.tier).toBe('performance');
    expect(s.ssao).toBe(false);
    expect(s.normalPass).toBe(false);
    expect(s.smaa).toBe(false);
    expect(s.noise).toBe(false);
    expect(s.bloom).toBe(true);
    expect(s.dpr).toEqual([1, 1]);
  });

  it('degrades toward safe and persists', () => {
    if (!hasStorage) return;
    writeGfxTier('cinematic');
    expect(degradeGfxTier()).toBe('balanced');
    expect(readGfxTier()).toBe('balanced');
    expect(degradeGfxTier()).toBe('performance');
    expect(degradeGfxTier()).toBe('safe');
    expect(degradeGfxTier()).toBe('safe');
  });

  it('safe tier disables post entirely', () => {
    const s = getGfxSettings('safe');
    expect(s.postEnabled).toBe(false);
  });
});
