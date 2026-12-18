import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_MOUSE_SENSITIVITY,
  clampMouseSensitivity,
  readMouseSensitivity,
  writeMouseSensitivity,
} from './mouseSettings';

const KEY = 'ironhaven_mouse_sensitivity';
const hasStorage =
  typeof localStorage !== 'undefined' &&
  typeof localStorage.setItem === 'function';

describe('mouseSettings', () => {
  afterEach(() => {
    if (hasStorage) localStorage.removeItem(KEY);
  });

  it('defaults to 1.0', () => {
    expect(DEFAULT_MOUSE_SENSITIVITY).toBe(1.0);
    expect(readMouseSensitivity()).toBe(1.0);
  });

  it('clamps to [0.2, 2.0]', () => {
    expect(clampMouseSensitivity(5)).toBe(2.0);
    expect(clampMouseSensitivity(0.01)).toBe(0.2);
    expect(clampMouseSensitivity(1.3)).toBe(1.3);
  });

  it('round-trips a valid value through localStorage', () => {
    if (!hasStorage) return;
    expect(writeMouseSensitivity(1.5)).toBe(1.5);
    expect(readMouseSensitivity()).toBe(1.5);
  });
});
