import { describe, it, expect } from 'vitest';
import {
  createBossRuntime,
  engagedBoss,
  tickBoss,
  WORLD_BOSSES,
  type BossEvent,
} from './bosses';

const DT = 1 / 60;

function run(
  bossIndex: number,
  ticks: number,
  move?: (events: BossEvent[]) => { x: number; z: number }
) {
  const boss = createBossRuntime(WORLD_BOSSES[bossIndex]);
  const events: BossEvent[] = [];
  const now = 1_000_000;
  let player = { x: boss.def.x, z: boss.def.z, alive: true };
  for (let i = 0; i < ticks; i++) {
    if (move) player = { ...move(events), alive: true };
    tickBoss(boss, player, DT, now + i * DT * 1000, events);
  }
  return { boss, events };
}

describe('tickBoss attack cycle', () => {
  it('completes telegraph -> strike against a stationary player', () => {
    for (let b = 0; b < WORLD_BOSSES.length; b++) {
      const { events } = run(b, 300);
      const telegraphs = events.filter((e) => e.kind === 'telegraph').length;
      const damages = events.filter((e) => e.kind === 'damage_player').length;
      // Before the fix the enrage overwrote 'windup' every tick, so the
      // 650 ms telegraph never resolved and damages stayed at zero.
      expect(telegraphs).toBeGreaterThan(0);
      expect(damages).toBeGreaterThan(0);
    }
  });

  it('cancels a windup when the player leaves aggro range (dodge)', () => {
    const { events } = run(0, 300, (ev) => {
      if (ev.some((e) => e.kind === 'telegraph')) {
        return {
          x: WORLD_BOSSES[0].x + WORLD_BOSSES[0].aggroRange + 5,
          z: WORLD_BOSSES[0].z,
        };
      }
      return { x: WORLD_BOSSES[0].x, z: WORLD_BOSSES[0].z };
    });
    expect(events.filter((e) => e.kind === 'telegraph').length).toBeGreaterThan(
      0
    );
    expect(events.filter((e) => e.kind === 'damage_player').length).toBe(0);
  });

  it('never telegraphs a player outside aggro range', () => {
    const { events } = run(0, 300, () => ({
      x: WORLD_BOSSES[0].x + WORLD_BOSSES[0].aggroRange + 40,
      z: WORLD_BOSSES[0].z,
    }));
    expect(events).toHaveLength(0);
  });
});

describe('engagedBoss', () => {
  it('ignores idle arena anchors', () => {
    const idle = createBossRuntime(WORLD_BOSSES[0]);
    expect(engagedBoss([idle])).toBeUndefined();
  });

  it('returns the boss currently targeting the player', () => {
    const idle = createBossRuntime(WORLD_BOSSES[0]);
    const hot = createBossRuntime(WORLD_BOSSES[1]);
    hot.targetPlayer = true;
    hot.mood = 'enraged';
    expect(engagedBoss([idle, hot])?.def.id).toBe(hot.def.id);
  });

  it('excludes dead bosses even if targetPlayer is stale', () => {
    const dead = createBossRuntime(WORLD_BOSSES[0]);
    dead.targetPlayer = true;
    dead.mood = 'dead';
    expect(engagedBoss([dead])).toBeUndefined();
  });
});
