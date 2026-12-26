import { describe, expect, it } from 'vitest';
import { pitchToward, yawToward } from './devQa';

describe('devQa aim helpers', () => {
  it('faces due -Z (north) with yaw 0', () => {
    expect(yawToward(0, 0, 0, -10)).toBeCloseTo(0, 5);
  });

  it('faces due +X (east) with yaw -π/2', () => {
    expect(yawToward(0, 0, 10, 0)).toBeCloseTo(-Math.PI / 2, 5);
  });

  it('faces due -X (west) with yaw +π/2', () => {
    expect(yawToward(0, 0, -10, 0)).toBeCloseTo(Math.PI / 2, 5);
  });

  it('clamps pitch to mouse-look limits', () => {
    expect(pitchToward(1, 100, 1)).toBeLessThanOrEqual(0.38);
    expect(pitchToward(1, -100, 1)).toBeGreaterThanOrEqual(-0.75);
  });

  it('levels pitch when target is at eye height', () => {
    expect(pitchToward(1.64, 1.64, 5)).toBeCloseTo(0, 5);
  });
});
