import { PLAYER_MOTION as motion } from './physicsColliders';

// Follow a target speed directly. Applying drag to acceleration used to
// cancel all horizontal movement on frames taking 200ms or longer.
export function runSpeed(held: boolean, stamina: number) {
  if (!held) return motion.walkSpeed;
  // Exhaustion eases into a sustainable run until Shift is released.
  return motion.sprintSpeed * (0.85 + 0.15 * Math.min(1, stamina / 15));
}

/**
 * Approach a target axis speed. Speeding up uses `acceleration`; slowing,
 * stopping, or reversing uses `brakeAcceleration` so grounded stops feel
 * planted instead of ice-skating.
 */
export function approachSpeed(current: number, target: number, dt: number) {
  const slowing =
    Math.abs(target) < Math.abs(current) - 1e-6 || current * target < 0;
  const rate = slowing ? motion.brakeAcceleration : motion.acceleration;
  const step = rate * dt;
  return current + Math.max(-step, Math.min(step, target - current));
}

export const COYOTE_TIME = 0.15;
export const JUMP_BUFFER_TIME = 0.15;

/**
 * A jump fires when a request is still fresh (buffer window) AND the player
 * is grounded or still within coyote time after walking off a ledge. This
 * makes jump feel forgiving instead of eating inputs.
 */
export function canJump(
  buffered: boolean,
  bufferAge: number,
  grounded: boolean,
  airTime: number
): boolean {
  if (!buffered || bufferAge > JUMP_BUFFER_TIME) return false;
  return grounded || airTime <= COYOTE_TIME;
}
