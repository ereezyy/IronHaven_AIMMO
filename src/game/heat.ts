// District heat (Badass Pass, Phase 5). Pure — the HUD pips, patrol density
// and siren all derive from this single source of truth.

export const MAX_HEAT = 5;
export const HEAT_DECAY_SECONDS = 30;

/** Add heat, clamped to the 0..MAX_HEAT band. */
export function addHeat(heat: number, amount: number): number {
  return Math.min(MAX_HEAT, heat + amount);
}

/** Lose one pip per full HEAT_DECAY_SECONDS spent out of combat. */
export function decayHeat(heat: number, secondsOutOfCombat: number): number {
  const steps = Math.floor(secondsOutOfCombat / HEAT_DECAY_SECONDS);
  return Math.max(0, heat - steps);
}
