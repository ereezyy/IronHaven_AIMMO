import { describe, it, expect } from 'vitest';
import {
  recoilFor,
  recoilOffset,
  hitstopScale,
  tracerAlpha,
  HITSTOP_MS,
  HITSTOP_TIME_SCALE,
  TRACER_MS,
  MUZZLE_FLASH_MS,
  IMPACT_DECAL_FADE_MS,
} from './feedback';

const DEG = Math.PI / 180;

describe('recoilFor', () => {
  it('pistol recoils 0.9deg pitch, 0.25deg roll, 90ms recover', () => {
    const r = recoilFor('pistol');
    expect(r.pitch).toBeCloseTo(0.9 * DEG, 6);
    expect(r.roll).toBeCloseTo(0.25 * DEG, 6);
    expect(r.recoverMs).toBe(90);
  });

  it('rifle recoils 0.55deg pitch, 0.2deg roll, 70ms recover', () => {
    const r = recoilFor('rifle');
    expect(r.pitch).toBeCloseTo(0.55 * DEG, 6);
    expect(r.roll).toBeCloseTo(0.2 * DEG, 6);
    expect(r.recoverMs).toBe(70);
  });

  it('falls back to pistol recoil for unknown weapons', () => {
    const r = recoilFor('mystery');
    expect(r.pitch).toBeCloseTo(0.9 * DEG, 6);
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
    expect(MUZZLE_FLASH_MS).toBe(50);
    expect(IMPACT_DECAL_FADE_MS).toBe(20_000);
  });
});
