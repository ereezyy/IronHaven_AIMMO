import { describe, expect, it } from 'vitest';
import { buildingSilhouette } from './buildingSilhouette';

describe('buildingSilhouette', () => {
  it('keeps every piece inside the AABB footprint (except antenna height)', () => {
    const size: [number, number, number] = [8, 30, 8];
    const pieces = buildingSilhouette(size, 'tower_test');
    const [w, h, d] = size;
    for (const p of pieces) {
      if (p.role === 'antenna') continue;
      expect(Math.abs(p.position[0]) + p.size[0] / 2).toBeLessThanOrEqual(
        w / 2 + 0.15
      );
      expect(Math.abs(p.position[2]) + p.size[2] / 2).toBeLessThanOrEqual(
        d / 2 + 0.2
      );
      expect(p.position[1] - p.size[1] / 2).toBeGreaterThanOrEqual(
        -h / 2 - 0.05
      );
      expect(p.position[1] + p.size[1] / 2).toBeLessThanOrEqual(h / 2 + 0.2);
    }
  });

  it('is deterministic for a given id', () => {
    const a = buildingSilhouette([6, 20, 6], 'b_12');
    const b = buildingSilhouette([6, 20, 6], 'b_12');
    expect(a).toEqual(b);
  });

  it('emits shaft, setback, and cap', () => {
    const roles = new Set(
      buildingSilhouette([10, 28, 10], 'mid').map((p) => p.role)
    );
    expect(roles.has('shaft')).toBe(true);
    expect(roles.has('setback')).toBe(true);
    expect(roles.has('cap')).toBe(true);
  });
});
