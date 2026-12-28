import { describe, expect, it } from 'vitest';
import { PLAYER_MOTION } from './physicsColliders';
import {
  LOCO_RUN_ENTER,
  LOCO_RUN_EXIT,
  locomotionClip,
  locomotionTimeScale,
} from './locomotion';

describe('locomotionClip', () => {
  it('keeps normal walk on Walk, not Run', () => {
    expect(locomotionClip(PLAYER_MOTION.walkSpeed, 'Idle')).toBe('Walk');
    expect(locomotionClip(PLAYER_MOTION.walkSpeed, 'Walk')).toBe('Walk');
    expect(LOCO_RUN_ENTER).toBeGreaterThan(PLAYER_MOTION.walkSpeed);
  });

  it('selects Run for sprint', () => {
    expect(locomotionClip(PLAYER_MOTION.sprintSpeed, 'Walk')).toBe('Run');
    expect(locomotionClip(PLAYER_MOTION.sprintSpeed, 'Run')).toBe('Run');
  });

  it('idles when nearly stopped', () => {
    expect(locomotionClip(0, 'Walk')).toBe('Idle');
    expect(locomotionClip(0.1, 'Run')).toBe('Idle');
  });

  it('uses hysteresis around the run threshold', () => {
    expect(locomotionClip(LOCO_RUN_EXIT - 0.1, 'Run')).toBe('Walk');
    expect(locomotionClip(LOCO_RUN_ENTER, 'Walk')).toBe('Run');
  });
});

describe('locomotionTimeScale', () => {
  it('is ~1 at nominal walk and sprint speeds', () => {
    expect(locomotionTimeScale('Walk', PLAYER_MOTION.walkSpeed)).toBeCloseTo(
      1,
      5
    );
    expect(locomotionTimeScale('Run', PLAYER_MOTION.sprintSpeed)).toBeCloseTo(
      1,
      5
    );
  });
});
