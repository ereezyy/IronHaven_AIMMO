// Pure combat-feedback timing and tuning (Badass Pass, Phase 2 — gun feel).
// No three.js, no React: the pooled render layer in CombatFeedback.tsx
// consumes these, and vitest locks the numbers in.

export interface RecoilSpec {
  /** Camera pitch kick in radians. */
  pitch: number;
  /** Camera roll kick in radians. */
  roll: number;
  /** Time for the kick to fully recover, in milliseconds. */
  recoverMs: number;
}

const DEG = Math.PI / 180;

const RECOIL: Record<string, RecoilSpec> = {
  pistol: { pitch: 1.75 * DEG, roll: 0.35 * DEG, recoverMs: 120 },
  rifle: { pitch: 1.0 * DEG, roll: 0.28 * DEG, recoverMs: 95 },
};

const DEFAULT_RECOIL = RECOIL.pistol;

/** Per-weapon recoil; unknown weapons fall back to the pistol feel. */
export function recoilFor(weaponType: string): RecoilSpec {
  return RECOIL[weaponType] ?? DEFAULT_RECOIL;
}

/** Hitstop: local time-scale drops to this for a kill-only pause. */
export const HITSTOP_TIME_SCALE = 0.08;
/** Long enough to read as a confirm without feeling laggy. */
export const HITSTOP_MS = 90;

/** Time-scale for the hitstop window (1 = real time outside the window). */
export function hitstopScale(elapsedMs: number): number {
  return elapsedMs < HITSTOP_MS ? HITSTOP_TIME_SCALE : 1;
}

let hitstopUntil = 0;

/** Freeze the world for one hitstop window (kill only). */
export function triggerHitstop(now = performance.now()): void {
  hitstopUntil = now + HITSTOP_MS;
}

let slowmoUntil = 0;
let slowmoScale = 1;

/** Longer, milder slow-mo (boss death), holding a custom scale for `ms`. */
export function triggerSlowmo(
  ms: number,
  scale: number,
  now = performance.now()
): void {
  slowmoUntil = now + ms;
  slowmoScale = scale;
}

/** Multiplier for frame deltas: hitstop → slow-mo → real time. */
export function frameTimeScale(now = performance.now()): number {
  if (now < hitstopUntil) return HITSTOP_TIME_SCALE;
  if (now < slowmoUntil) return slowmoScale;
  return 1;
}

/** Remaining camera kick at `elapsedMs` since the shot. */
export function recoilOffset(
  spec: RecoilSpec,
  elapsedMs: number
): { pitch: number; roll: number } {
  const t = kickFraction(elapsedMs, spec.recoverMs);
  return { pitch: spec.pitch * t, roll: spec.roll * t };
}

/** Tracer lifetime and starting alpha (fades to 0 over the lifetime). */
export const TRACER_MS = 75;
export const TRACER_ALPHA = 0.9;

export function tracerAlpha(elapsedMs: number): number {
  return TRACER_ALPHA * Math.max(0, 1 - elapsedMs / TRACER_MS);
}

/** Floating damage numbers: rise 0.8 m over 0.6 s, fade in the last 0.2 s. */
export const DAMAGE_NUMBER_MS = 600;
export const DAMAGE_NUMBER_FADE_MS = 200;
export const DAMAGE_NUMBER_RISE = 0.8;

export function damageRise(elapsedMs: number): number {
  return DAMAGE_NUMBER_RISE * Math.min(1, elapsedMs / DAMAGE_NUMBER_MS);
}

export function damageAlpha(elapsedMs: number): number {
  const t = elapsedMs / DAMAGE_NUMBER_MS;
  const fadeStart = 1 - DAMAGE_NUMBER_FADE_MS / DAMAGE_NUMBER_MS;
  if (t < fadeStart) return 1;
  return Math.max(
    0,
    1 - (t - fadeStart) / (DAMAGE_NUMBER_FADE_MS / DAMAGE_NUMBER_MS)
  );
}

/** Muzzle flash sprite + point-light decay, milliseconds. */
export const MUZZLE_FLASH_MS = 75;
export const MUZZLE_LIGHT_DECAY_MS = 110;

/** Hitmarker tick duration; headshots use the same window, different colour. */
export const HITMARKER_MS = 120;

/** Impact spark + scorch-decal lifetimes. */
export const IMPACT_SPARK_MS = 150;
export const IMPACT_DECAL_FADE_MS = 20_000;

export function kickFraction(elapsedMs: number, durationMs: number): number {
  if (elapsedMs < 0 || durationMs <= 0) return 0;
  return Math.max(0, 1 - elapsedMs / durationMs);
}

export function fireFov(elapsedMs: number): number {
  return 2.2 * kickFraction(elapsedMs, 60);
}

export function scorchAlpha(ageMs: number): number {
  return 0.82 * kickFraction(Math.max(0, ageMs - IMPACT_DECAL_FADE_MS), 1000);
}
