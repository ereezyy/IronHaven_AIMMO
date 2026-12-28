import { describe, it, expect } from 'vitest';
import {
  kickFraction,
  fireFov,
  scorchAlpha,
  recoilFor,
  recoilOffset,
  hitstopScale,
  tracerAlpha,
  damageAlpha,
  damageRise,
  triggerHitstop,
  frameTimeScale,
  triggerSlowmo,
  HITSTOP_MS,
  HITSTOP_TIME_SCALE,
  TRACER_MS,
  DAMAGE_NUMBER_MS,
  DAMAGE_NUMBER_FADE_MS,
  DAMAGE_NUMBER_RISE,
  MUZZLE_FLASH_MS,
  IMPACT_DECAL_FADE_MS,
} from './feedback';

const DEG = Math.PI / 180;

describe('recoilFor', () => {
  it('pistol recoils 1.75deg pitch, 0.35deg roll, 120ms recover', () => {
    const r = recoilFor('pistol');
    expect(r.pitch).toBeCloseTo(1.75 * DEG, 6);
    expect(r.roll).toBeCloseTo(0.35 * DEG, 6);
    expect(r.recoverMs).toBe(120);
  });

  it('rifle recoils 1.0deg pitch, 0.28deg roll, 95ms recover', () => {
    const r = recoilFor('rifle');
    expect(r.pitch).toBeCloseTo(1.0 * DEG, 6);
    expect(r.roll).toBeCloseTo(0.28 * DEG, 6);
    expect(r.recoverMs).toBe(95);
  });

  it('falls back to pistol recoil for unknown weapons', () => {
    const r = recoilFor('mystery');
    expect(r.pitch).toBeCloseTo(1.75 * DEG, 6);
  });
});

describe('hitstopScale', () => {
  it('drops to 0.08 inside the 45ms window then restores', () => {
    expect(hitstopScale(0)).toBe(HITSTOP_TIME_SCALE);
    expect(hitstopScale(HITSTOP_MS - 1)).toBe(HITSTOP_TIME_SCALE);
    expect(hitstopScale(HITSTOP_MS)).toBe(1);
    expect(hitstopScale(1000)).toBe(1);
  });
});

describe('recoilOffset', () => {
  it('starts at full kick and decays to zero by recoverMs', () => {
    const r = recoilFor('pistol');
    expect(recoilOffset(r, 0).pitch).toBeCloseTo(r.pitch, 6);
    expect(recoilOffset(r, r.recoverMs / 2).pitch).toBeCloseTo(
      r.pitch * 0.5,
      6
    );
    expect(recoilOffset(r, r.recoverMs).pitch).toBeCloseTo(0, 6);
    expect(recoilOffset(r, r.recoverMs).roll).toBeCloseTo(0, 6);
  });
});

describe('tracerAlpha', () => {
  it('fades 0.9 -> 0 over the tracer lifetime', () => {
    expect(tracerAlpha(0)).toBeCloseTo(0.9, 6);
    expect(tracerAlpha(TRACER_MS)).toBeCloseTo(0, 6);
  });
});

describe('timing constants', () => {
  it('muzzle flash and impact decal lifetimes match the spec', () => {
    expect(MUZZLE_FLASH_MS).toBe(75);
    expect(IMPACT_DECAL_FADE_MS).toBe(20_000);
  });
});

describe('damage numbers', () => {
  it('rises 0.8m over the full lifetime', () => {
    expect(damageRise(0)).toBeCloseTo(0, 6);
    expect(damageRise(DAMAGE_NUMBER_MS / 2)).toBeCloseTo(
      DAMAGE_NUMBER_RISE * 0.5,
      6
    );
    expect(damageRise(DAMAGE_NUMBER_MS)).toBeCloseTo(DAMAGE_NUMBER_RISE, 6);
  });

  it('stays opaque until the last 200ms, then fades to zero', () => {
    expect(damageAlpha(0)).toBeCloseTo(1, 6);
    expect(
      damageAlpha(DAMAGE_NUMBER_MS - DAMAGE_NUMBER_FADE_MS - 1)
    ).toBeCloseTo(1, 6);
    expect(damageAlpha(DAMAGE_NUMBER_MS)).toBeCloseTo(0, 6);
  });
});

describe('hitstop', () => {
  it('drops the frame time-scale to 0.08 for HITSTOP_MS then restores', () => {
    const t0 = 1000;
    triggerHitstop(t0);
    expect(frameTimeScale(t0)).toBe(HITSTOP_TIME_SCALE);
    expect(frameTimeScale(t0 + HITSTOP_MS - 1)).toBe(HITSTOP_TIME_SCALE);
    expect(frameTimeScale(t0 + HITSTOP_MS)).toBe(1);
    expect(frameTimeScale(t0 + 1000)).toBe(1);
  });

  it('slow-mo holds a custom time-scale for a custom window', () => {
    const t0 = 5000;
    triggerSlowmo(400, 0.25, t0);
    expect(frameTimeScale(t0)).toBeCloseTo(0.25, 6);
    expect(frameTimeScale(t0 + 399)).toBeCloseTo(0.25, 6);
    expect(frameTimeScale(t0 + 400)).toBe(1);
  });
});

describe('shot feedback envelopes', () => {
  it('rejects mixed clock timestamps and idle recoil', () => {
    expect(kickFraction(500 - 1700000000000, 90)).toBe(0);
    expect(kickFraction(0, 0)).toBe(0);
    expect(kickFraction(0, 90)).toBe(1);
    expect(kickFraction(35, 70)).toBeCloseTo(0.5);
    expect(kickFraction(90, 90)).toBe(0);
  });

  it('returns to the sprint baseline without accumulating FOV', () => {
    expect(fireFov(0)).toBeCloseTo(2.2);
    expect(fireFov(30)).toBeCloseTo(1.1);
    expect(fireFov(60)).toBe(0);
    expect(fireFov(200)).toBe(0);
  });

  it('holds a scorch for twenty seconds before fading', () => {
    expect(scorchAlpha(20000)).toBeCloseTo(0.82);
    expect(scorchAlpha(20500)).toBeCloseTo(0.41);
    expect(scorchAlpha(21000)).toBe(0);
  });
});
