// Pure soldier locomotion clip selection — keeps CharacterModel thresholds
// aligned with PLAYER_MOTION so walk never plays the Run clip.

import { PLAYER_MOTION } from './physicsColliders';

export type LocoClip = 'Idle' | 'Walk' | 'Run';

/** Enter Walk from Idle once speed clears this (m/s). */
export const LOCO_WALK_ENTER = 0.55;
/** Drop back to Idle below this (hysteresis). */
export const LOCO_IDLE_ENTER = 0.35;
/**
 * Enter Run above the walk/sprint midpoint so normal walk (6) stays Walk
 * and sprint (10) stays Run.
 */
export const LOCO_RUN_ENTER =
  (PLAYER_MOTION.walkSpeed + PLAYER_MOTION.sprintSpeed) / 2;
/** Exit Run below walk + slack so releasing sprint returns to Walk cleanly. */
export const LOCO_RUN_EXIT = PLAYER_MOTION.walkSpeed + 0.5;

/** Pick Idle/Walk/Run with hysteresis to avoid chatter at thresholds. */
export function locomotionClip(speed: number, current: LocoClip): LocoClip {
  const s = Math.max(0, speed);
  if (current === 'Idle') {
    if (s >= LOCO_RUN_ENTER) return 'Run';
    if (s >= LOCO_WALK_ENTER) return 'Walk';
    return 'Idle';
  }
  if (current === 'Walk') {
    if (s >= LOCO_RUN_ENTER) return 'Run';
    if (s < LOCO_IDLE_ENTER) return 'Idle';
    return 'Walk';
  }
  // Run
  if (s < LOCO_IDLE_ENTER) return 'Idle';
  if (s < LOCO_RUN_EXIT) return 'Walk';
  return 'Run';
}

/** Playback rate so foot cadence tracks ground speed. */
export function locomotionTimeScale(clip: LocoClip, speed: number): number {
  if (clip === 'Walk') {
    return Math.min(
      1.35,
      Math.max(0.75, speed / Math.max(0.1, PLAYER_MOTION.walkSpeed))
    );
  }
  if (clip === 'Run') {
    return Math.min(
      1.35,
      Math.max(0.75, speed / Math.max(0.1, PLAYER_MOTION.sprintSpeed))
    );
  }
  return 1;
}
