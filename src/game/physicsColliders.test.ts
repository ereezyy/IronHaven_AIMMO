import { approachSpeed, runSpeed } from './runner';
import { describe, it, expect } from 'vitest';
import {
  PLAYER_CAPSULE,
  CHARACTER_CONTROLLER,
  PLAYER_MOTION,
  groundColliderSpec,
  buildingColliderSpecs,
  buildingBlocked,
  lineOfSightBlocked,
  safehouseColliderSpec,
  vehicleColliderSpecs,
} from './physicsColliders';
import { CITY_BUILDINGS, CITY_RADIUS, CITY_VEHICLES } from './cityLayout';
import { SAFEHOUSE } from './safehouse';
import { zoneAt } from './zones';

describe('PLAYER_CAPSULE', () => {
  it('total capsule height is 2 so feet touch y=0 with center at y=1', () => {
    const total = 2 * PLAYER_CAPSULE.halfHeight + 2 * PLAYER_CAPSULE.radius;
    expect(total).toBe(2);
    expect(PLAYER_CAPSULE.centerY - total / 2).toBe(0);
  });
});

describe('CHARACTER_CONTROLLER', () => {
  it('has sane tuning ranges', () => {
    expect(CHARACTER_CONTROLLER.offset).toBeGreaterThan(0);
    expect(CHARACTER_CONTROLLER.offset).toBeLessThan(0.2);
    expect(CHARACTER_CONTROLLER.autostepMaxHeight).toBeLessThan(
      PLAYER_CAPSULE.centerY
    );
    expect(CHARACTER_CONTROLLER.autostepMinWidth).toBeGreaterThan(0);
    expect(CHARACTER_CONTROLLER.maxSlopeClimbAngle).toBeLessThan(Math.PI / 2);
    expect(CHARACTER_CONTROLLER.snapToGroundDistance).toBeGreaterThan(0);
    expect(CHARACTER_CONTROLLER.snapToGroundDistance).toBeLessThan(0.5);
  });
});

describe('PLAYER_MOTION', () => {
  it('stays in the intended agile-on-foot range', () => {
    expect(PLAYER_MOTION.sprintSpeed).toBeGreaterThan(PLAYER_MOTION.walkSpeed);
    expect(PLAYER_MOTION.acceleration).toBeGreaterThan(0);
    expect(PLAYER_MOTION.brakeAcceleration).toBeGreaterThan(
      PLAYER_MOTION.acceleration
    );
    expect(PLAYER_MOTION.jumpForce).toBeGreaterThan(0);
    expect(PLAYER_MOTION.gravity).toBeLessThan(0);
    expect(PLAYER_MOTION.groundedBias).toBeLessThan(0);
    expect(PLAYER_MOTION.gamepadDeadzone).toBeGreaterThan(0);
    expect(PLAYER_MOTION.staminaRecoverPerSecond).toBeLessThan(
      PLAYER_MOTION.staminaDrainPerSecond
    );
  });

  it.each([5, 15, 30, 60, 144])(
    'reaches sprint and releases to walk at %i FPS',
    (fps) => {
      let speed = 0;
      for (let i = 0; i < fps; i++)
        speed = approachSpeed(speed, runSpeed(true, 100), 1 / fps);
      expect(speed).toBe(PLAYER_MOTION.sprintSpeed);
      expect(runSpeed(true, 0)).toBeGreaterThan(PLAYER_MOTION.walkSpeed);
      for (let i = 0; i < fps; i++)
        speed = approachSpeed(speed, runSpeed(false, 0), 1 / fps);
      expect(speed).toBe(PLAYER_MOTION.walkSpeed);
    }
  );

  it('brakes to a stop faster than it accelerates from rest', () => {
    const dt = 1 / 60;
    let up = 0;
    for (let i = 0; i < 6; i++)
      up = approachSpeed(up, PLAYER_MOTION.walkSpeed, dt);
    let down = PLAYER_MOTION.walkSpeed;
    for (let i = 0; i < 6; i++) down = approachSpeed(down, 0, dt);
    expect(PLAYER_MOTION.walkSpeed - down).toBeGreaterThan(up);
  });

  it('orders speeds crouch < walk < sprint', () => {
    expect(PLAYER_MOTION.crouchSpeed).toBeLessThan(PLAYER_MOTION.walkSpeed);
    expect(PLAYER_MOTION.walkSpeed).toBeLessThan(PLAYER_MOTION.sprintSpeed);
    expect(PLAYER_MOTION.sprintSpeed).toBeGreaterThanOrEqual(10);
  });

  it('dodge dash is a fast short burst', () => {
    expect(PLAYER_MOTION.dodgeSpeed).toBeGreaterThan(PLAYER_MOTION.sprintSpeed);
    expect(PLAYER_MOTION.dodgeDuration).toBeGreaterThan(0);
    expect(PLAYER_MOTION.slideDuration).toBeGreaterThan(
      PLAYER_MOTION.dodgeDuration
    );
    expect(PLAYER_MOTION.dodgeCooldown).toBeGreaterThan(
      PLAYER_MOTION.dodgeDuration
    );
  });
});

describe('groundColliderSpec', () => {
  it('top face sits exactly at y=0 and covers the playable radius', () => {
    const g = groundColliderSpec();
    expect(g.position[1] + g.halfExtents[1]).toBe(0);
    expect(g.halfExtents[0]).toBeGreaterThanOrEqual(CITY_RADIUS);
    expect(g.halfExtents[2]).toBeGreaterThanOrEqual(CITY_RADIUS);
  });
});

describe('buildingColliderSpecs', () => {
  it('produces one cuboid per building', () => {
    expect(buildingColliderSpecs()).toHaveLength(CITY_BUILDINGS.length);
  });

  it('half-extents are exactly half the building size, centered on position', () => {
    const specs = buildingColliderSpecs();
    CITY_BUILDINGS.forEach((b, i) => {
      expect(specs[i].position).toEqual([
        b.position[0],
        b.position[1],
        b.position[2],
      ]);
      expect(specs[i].halfExtents).toEqual([
        b.size[0] / 2,
        b.size[1] / 2,
        b.size[2] / 2,
      ]);
    });
  });

  it('building boxes rest on the ground (bottom at y=0)', () => {
    for (const s of buildingColliderSpecs()) {
      expect(s.position[1] - s.halfExtents[1]).toBeCloseTo(0, 6);
    }
  });

  it('buildingBlocked flags points inside a building, not outside', () => {
    const [b] = buildingColliderSpecs();
    expect(buildingBlocked(b.position[0], b.position[2])).toBe(true);
    expect(
      buildingBlocked(b.position[0] + b.halfExtents[0] + 2, b.position[2])
    ).toBe(false);
  });

  it('lineOfSightBlocked detects a building between two points', () => {
    const [b] = buildingColliderSpecs();
    const cx = b.position[0];
    const cz = b.position[2];
    const hx = b.halfExtents[0];
    // A line straight through the building is blocked.
    expect(lineOfSightBlocked(cx - hx - 5, cz, cx + hx + 5, cz)).toBe(true);
    // The spawn plaza (kept clear of buildings) is open.
    expect(lineOfSightBlocked(0, 0, 5, 5)).toBe(false);
  });

  it('vehicleColliderSpecs blocks movement like the parked cars', () => {
    const cars = vehicleColliderSpecs();
    expect(cars).toHaveLength(CITY_VEHICLES.length);
    const [c] = cars;
    expect(buildingBlocked(c.position[0], c.position[2])).toBe(true);
  });
});

describe('safehouseColliderSpec', () => {
  it('rests on the ground, centered on the safehouse door position', () => {
    const s = safehouseColliderSpec();
    expect(s.position[1] - s.halfExtents[1]).toBeCloseTo(0, 6);
    expect(s.position[0]).toBe(SAFEHOUSE.position[0]);
    expect(s.position[2]).toBe(SAFEHOUSE.position[2]);
  });

  it('safehouse sits inside the spawn sanctum safe zone', () => {
    const [x, , z] = SAFEHOUSE.position;
    expect(zoneAt(x, z).id).toBe('safe_spawn');
  });

  it('does not overlap any city building collider', () => {
    const s = safehouseColliderSpec();
    for (const b of buildingColliderSpecs()) {
      const overlapX =
        Math.abs(s.position[0] - b.position[0]) <
        s.halfExtents[0] + b.halfExtents[0];
      const overlapZ =
        Math.abs(s.position[2] - b.position[2]) <
        s.halfExtents[2] + b.halfExtents[2];
      expect(overlapX && overlapZ).toBe(false);
    }
  });
});
