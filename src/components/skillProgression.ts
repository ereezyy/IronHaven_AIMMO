export const UPGRADE_STEP = 5;
export const MAX_SKILL_LEVEL = 50;

// Escalating, tiered pricing: each tier costs meaningfully more than the last,
// so accumulated investment compounds and walking away from a near-maxed skill
// stings — loss aversion that keeps players grinding the loop.
export const skillCost = (level: number) =>
  Math.round(40 * Math.pow(level / 10, 1.6));

// Skills start at 10 and step by 5 to a cap of 50 → tiers I..IX.
export const skillTier = (level: number) =>
  Math.floor((level - 10) / UPGRADE_STEP) + 1;
