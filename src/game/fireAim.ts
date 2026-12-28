import { Euler, Quaternion } from 'three';

// Each bone extends along +Y. The grip rotates the barrel from +Z into +Y.
// Bend the elbow below the sightline, then align the hand with camera -Z.
const forward = (bend: number) =>
  new Quaternion().setFromEuler(
    new Euler(Math.PI / 2 + bend, Math.PI, 0, 'YXZ')
  );

export const FIRE_AIM = [
  {
    bone: 'mixamorig:RightShoulder',
    offset: new Quaternion().setFromEuler(new Euler(0, 0, -Math.PI / 2)),
  },
  { bone: 'mixamorig:RightArm', offset: forward(0.58) },
  { bone: 'mixamorig:RightForeArm', offset: forward(-0.42) },
  { bone: 'mixamorig:RightHand', offset: forward(0) },
];

/**
 * Keep the gun up through most of the 1→0 fire decay, then drop it.
 * sqrt holds ~0.7 strength at fire=0.5; cubic flinch would already be 0.125.
 */
export function aimStrength(fire: number): number {
  const f = Math.min(1, Math.max(0, fire));
  return Math.sqrt(f);
}

/** Extra kick on the arm at the instant of the shot (dies faster than hold). */
export function recoilKick(fire: number): number {
  const f = Math.min(1, Math.max(0, fire));
  return f * f;
}

/** Hold hipfire pose longer so the gun doesn't drop like a toy after one shot. */
export const FIRE_AIM_DECAY_PER_SEC = 1.0;
