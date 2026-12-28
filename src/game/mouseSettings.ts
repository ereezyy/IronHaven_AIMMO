/** Mouse-look sensitivity, persisted so the choice survives restarts. */

const KEY = 'ironhaven_mouse_sensitivity';
const MIN = 0.2;
const MAX = 2.0;

export const DEFAULT_MOUSE_SENSITIVITY = 1.0;

/** Pitch clamp (radians). Wider than the old ~22° up so roofs/Spire are aimable. */
export const LOOK_PITCH_MIN = -1.15;
export const LOOK_PITCH_MAX = 0.95;

export function clampMouseSensitivity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MOUSE_SENSITIVITY;
  return Math.min(MAX, Math.max(MIN, value));
}

export function readMouseSensitivity(): number {
  if (typeof localStorage === 'undefined') return DEFAULT_MOUSE_SENSITIVITY;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return DEFAULT_MOUSE_SENSITIVITY;
    const n = Number(raw);
    if (Number.isFinite(n)) return clampMouseSensitivity(n);
  } catch {
    // ignore
  }
  return DEFAULT_MOUSE_SENSITIVITY;
}

export function writeMouseSensitivity(value: number): number {
  const clamped = clampMouseSensitivity(value);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(KEY, String(clamped));
    } catch {
      // ignore
    }
  }
  return clamped;
}
