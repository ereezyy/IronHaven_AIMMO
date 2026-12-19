import { Box3, Ray, Vector3 } from 'three';
import {
  buildingColliderSpecs,
  safehouseColliderSpec,
  vehicleColliderSpecs,
} from './physicsColliders';
import type { Weapon } from '../components/WeaponSystem';

const walls = [
  ...buildingColliderSpecs(),
  safehouseColliderSpec(),
  ...vehicleColliderSpecs(),
].map((spec) =>
  new Box3().setFromCenterAndSize(
    new Vector3(...spec.position),
    new Vector3(...spec.halfExtents).multiplyScalar(2)
  )
);
const ray = new Ray();
const contact = new Vector3();

export function clearance(from: Vector3, direction: Vector3, limit: number) {
  ray.set(from, direction);
  for (const wall of walls) {
    if (ray.intersectBox(wall, contact))
      limit = Math.min(limit, from.distanceTo(contact));
  }
  return limit;
}

// Collect candidates across layers before applying any damage. One trigger
// pull can only damage the closest unobstructed target in the reticle.
export class Shot {
  private distance = Infinity;
  private impact?: () => void;
  private head = false;
  private hit?: Vector3;
  constructor(
    private origin: Vector3,
    private aim: Vector3,
    private range: number
  ) {}
  offer(
    x: number,
    y: number,
    z: number,
    radius: number,
    hit: () => void,
    headshot = false
  ) {
    const offset = new Vector3(x, y, z).sub(this.origin);
    const depth = offset.dot(this.aim);
    const length = offset.length();
    if (depth <= 0 || depth >= this.distance || length > this.range + radius)
      return;
    const miss = offset.clone().addScaledVector(this.aim, -depth);
    // Vertical tolerance covers the torso. Slight angular assistance at distance.
    miss.y *= 0.65;
    if (miss.length() > radius + depth * 0.014) return;
    if (clearance(this.origin, offset.normalize(), length) < length) return;
    this.distance = depth;
    this.impact = hit;
    this.head = headshot;
    this.hit = new Vector3(x, y, z);
  }
  resolve() {
    if (!this.impact) return false;
    this.impact();
    this.impact = undefined;
    return true;
  }
  get headshot() {
    return this.head;
  }
  /** World-space point the shot struck, when it landed. */
  get impactPoint() {
    return this.hit;
  }
}

export type Attack = (damage: number, shot: Shot) => void;

export class Magazines {
  private rounds = new Map<string, number>();
  reloading = '';
  count(w: Weapon) {
    return this.rounds.get(w.id) ?? w.ammo;
  }
  fire(w: Weapon) {
    if (w.weaponType === 'melee') return true;
    if (this.reloading || !this.count(w)) return false;
    this.rounds.set(w.id, this.count(w) - 1);
    return true;
  }
  begin(w: Weapon) {
    if (this.reloading || this.count(w) >= w.maxAmmo) return false;
    this.reloading = w.id;
    return true;
  }
  finish(w: Weapon) {
    if (this.reloading === w.id) this.rounds.set(w.id, w.maxAmmo);
    this.reloading = '';
  }
}
