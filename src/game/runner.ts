import { PLAYER_MOTION as motion } from './physicsColliders';

// Follow a target speed directly. Applying drag to acceleration used to
// cancel all horizontal movement on frames taking 200ms or longer.
export function runSpeed(held: boolean, stamina: number) {
  if (!held) return motion.walkSpeed;
  // Exhaustion eases into a sustainable run until Shift is released.
  return motion.sprintSpeed * (0.85 + 0.15 * Math.min(1, stamina / 15));
}

export function approachSpeed(current: number, target: number, dt: number) {
  const step = motion.acceleration * dt;
  return current + Math.max(-step, Math.min(step, target - current));
}
