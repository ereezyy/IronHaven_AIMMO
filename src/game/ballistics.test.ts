import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Magazines, Shot } from './ballistics';
import { weapons } from '../components/WeaponSystem';
import { safehouseColliderSpec } from './physicsColliders';

it('spends a separate magazine per gun, blocks dry fire and waits for reload', () => {
  const [fists, pistol, rifle] = weapons;
  const bag = new Magazines();
  expect(bag.begin(pistol)).toBe(false);
  for (let i = 0; i < pistol.maxAmmo; i++) expect(bag.fire(pistol)).toBe(true);
  expect(bag.fire(pistol)).toBe(false);
  expect(bag.fire(fists)).toBe(true);
  expect(bag.count(rifle)).toBe(rifle.maxAmmo);
  expect(bag.begin(pistol)).toBe(true);
  expect(bag.begin(pistol)).toBe(false);
  expect(bag.fire(pistol)).toBe(false);
  bag.finish(pistol);
  expect(bag.count(pistol)).toBe(pistol.maxAmmo);
  expect(bag.fire(pistol)).toBe(true);
});

it('only hits the nearest aimed target across combat layers', () => {
  const hits: string[] = [];
  const shot = new Shot(new Vector3(0, 1, 0), new Vector3(0, 0, -1), 18);
  shot.offer(0, 1, 1, 0.6, () => hits.push('behind'));
  shot.offer(3, 1, -1, 0.6, () => hits.push('side'));
  shot.offer(0, 1, -4, 0.6, () => hits.push('far'));
  shot.offer(0, 1, -2, 0.6, () => hits.push('near'));
  expect(shot.resolve()).toBe(true);
  expect(shot.resolve()).toBe(false);
  expect(hits).toEqual(['near']);
});

it('stops at walls and rejects shots outside weapon range or pitch', () => {
  const [x, y, z] = safehouseColliderSpec().position;
  const shot = new Shot(new Vector3(x, y, z + 4), new Vector3(0, 0, -1), 12);
  shot.offer(x, y, z - 4, 0.6, () => {
    throw Error('wall');
  });
  expect(shot.resolve()).toBe(false);
  const short = new Shot(new Vector3(0, 1, 0), new Vector3(0, 0, -1), 3);
  short.offer(0, 1, -5, 0.6, () => {
    throw Error('range');
  });
  short.offer(0, 3, -1, 0.6, () => {
    throw Error('pitch');
  });
  expect(short.resolve()).toBe(false);
});

it('flags a headshot when the head sphere wins', () => {
  const shot = new Shot(new Vector3(0, 1.7, 0), new Vector3(0, 0, -1), 18);
  shot.offer(0, 1.7, -4, 0.24, () => {}, true);
  shot.offer(0, 1.15, -4, 0.62, () => {});
  expect(shot.resolve()).toBe(true);
  expect(shot.headshot).toBe(true);
});

it('flags a body shot when aiming at the torso', () => {
  const shot = new Shot(new Vector3(0, 1.15, 0), new Vector3(0, 0, -1), 18);
  shot.offer(0, 1.7, -4, 0.24, () => {}, true);
  shot.offer(0, 1.15, -4, 0.62, () => {});
  expect(shot.resolve()).toBe(true);
  expect(shot.headshot).toBe(false);
});
