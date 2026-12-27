// Pure data for the Rapier physics world (Stage C). No three/rapier imports
// so it stays unit-testable in node without wasm or a WebGL context.
//
// Conventions (must match MMOPlayer + cityLayout):
// - Ground surface is y=0; the player's kinematic body center rides at y=1.
// - CITY_BUILDINGS.position is the box CENTER (y = height/2), size is FULL
//   extents; Rapier cuboids want HALF extents.

import { CITY_BUILDINGS, CITY_RADIUS, CITY_VEHICLES } from './cityLayout';
import { SAFEHOUSE } from './safehouse';

export interface CuboidSpec {
  /** World-space center of the cuboid. */
  position: [number, number, number];
  /** Rapier half-extents (hx, hy, hz). */
  halfExtents: [number, number, number];
}

/**
 * Player capsule: total height 2 (= 2*halfHeight + 2*radius), so with the
 * body center at y=1 the capsule bottom touches the ground at y=0 — the
 * same "feet 1 unit below center" convention the old manual loop used.
 */
export const PLAYER_CAPSULE = {
  radius: 0.5,
  halfHeight: 0.5,
  /** Spawn height of the body center (feet on the ground). */
  centerY: 1,
} as const;

/** Character-controller tuning shared by gameplay and tests. */
export const CHARACTER_CONTROLLER = {
  /** Gap Rapier keeps between the capsule and the world (~4cm). */
  offset: 0.04,
  /** Climb curbs / low stairs without popping onto waist-high ledges. */
  autostepMaxHeight: 0.4,
  autostepMinWidth: 0.15,
  /** Enough downhill stickiness for curbs without over-snapping off drops. */
  snapToGroundDistance: 0.25,
  /** Max walkable slope (radians). */
  maxSlopeClimbAngle: (55 * Math.PI) / 180,
} as const;

/** Shared on-foot locomotion tuning for MMOPlayer. */
export const PLAYER_MOTION = {
  walkSpeed: 6,
  sprintSpeed: 10,
  crouchSpeed: 2,
  dodgeSpeed: 18,
  dodgeDuration: 0.25,
  slideDuration: 0.45,
  dodgeCooldown: 0.8,
  acceleration: 50,
  /** Grounded stop / reverse — faster than accel so tap-strafe isn't ice. */
  brakeAcceleration: 140,
  jumpForce: 10,
  gravity: -25,
  groundedBias: -1.25,
  gamepadDeadzone: 0.18,
  staminaDrainPerSecond: 30,
  staminaRecoverPerSecond: 20,
} as const;

/** Static ground slab: top face exactly at y=0, wide enough for the r=100 world. */
export function groundColliderSpec(): CuboidSpec {
  const half = CITY_RADIUS + 50;
  return { position: [0, -1, 0], halfExtents: [half, 1, half] };
}

/** One fixed cuboid per city building, derived from the shared layout data. */
export function buildingColliderSpecs(): CuboidSpec[] {
  return CITY_BUILDINGS.map((b) => ({
    position: [b.position[0], b.position[1], b.position[2]],
    halfExtents: [b.size[0] / 2, b.size[1] / 2, b.size[2] / 2],
  }));
}

const buildingAabbs = CITY_BUILDINGS.map((b) => ({
  minX: b.position[0] - b.size[0] / 2,
  maxX: b.position[0] + b.size[0] / 2,
  minZ: b.position[2] - b.size[2] / 2,
  maxZ: b.position[2] + b.size[2] / 2,
}));

/** Parked-car collider half-extents (width X, height, length Z). */
export const VEHICLE_HALF_EXTENTS: [number, number, number] = [0.9, 0.75, 1.5];

/** One fixed cuboid per parked car. */
export function vehicleColliderSpecs(): CuboidSpec[] {
  return CITY_VEHICLES.map((v) => ({
    position: [v.position[0], VEHICLE_HALF_EXTENTS[1], v.position[2]],
    halfExtents: VEHICLE_HALF_EXTENTS,
  }));
}

const solidAabbs = [
  ...buildingAabbs,
  ...CITY_VEHICLES.map((v) => ({
    minX: v.position[0] - VEHICLE_HALF_EXTENTS[0],
    maxX: v.position[0] + VEHICLE_HALF_EXTENTS[0],
    minZ: v.position[2] - VEHICLE_HALF_EXTENTS[2],
    maxZ: v.position[2] + VEHICLE_HALF_EXTENTS[2],
  })),
];

/** True when a world-space (x, z) point is inside a building or parked car. */
export function buildingBlocked(x: number, z: number): boolean {
  for (const b of solidAabbs) {
    if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return true;
  }
  return false;
}

function segmentHitsBox(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-9) {
    if (x1 <= minX || x1 >= maxX) return false;
  } else {
    let t1 = (minX - x1) / dx;
    let t2 = (maxX - x1) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dz) < 1e-9) {
    if (z1 <= minZ || z1 >= maxZ) return false;
  } else {
    let t1 = (minZ - z1) / dz;
    let t2 = (maxZ - z1) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  return true;
}

/** True when the 2D segment (x1,z1)→(x2,z2) passes through a building/car. */
export function lineOfSightBlocked(
  x1: number,
  z1: number,
  x2: number,
  z2: number
): boolean {
  for (const b of solidAabbs) {
    if (segmentHitsBox(x1, z1, x2, z2, b.minX, b.minZ, b.maxX, b.maxZ))
      return true;
  }
  return false;
}

/** Safehouse shell (must match the SafehouseLayer mesh: 5 × 3.2 × 4 box). */
export function safehouseColliderSpec(): CuboidSpec {
  const [x, , z] = SAFEHOUSE.position;
  return { position: [x, 1.6, z], halfExtents: [2.5, 1.6, 2] };
}
