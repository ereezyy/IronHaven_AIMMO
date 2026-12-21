import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  DAMAGE_NUMBER_MS,
  IMPACT_SPARK_MS,
  MUZZLE_LIGHT_DECAY_MS,
  MUZZLE_FLASH_MS,
  scorchAlpha,
  TRACER_MS,
  damageAlpha,
  damageRise,
  tracerAlpha,
} from '../game/feedback';

let enabled = false;
const TRACER_POOL = 16;
const FLASH_POOL = 4;
const SPARK_POOL = 64;
const SPARKS_PER_IMPACT = 8;
const DAMAGE_POOL = 12;

interface FireEvent {
  from: THREE.Vector3;
  to: THREE.Vector3;
  atMs: number;
}

// Module-level queue. Events are allocated on fire (not inside the frame loop).
const queue: FireEvent[] = [];

/** Enqueue a tracer + muzzle flash from `from` to `to`. */
export function pushFire(from: THREE.Vector3, to: THREE.Vector3): void {
  if (!enabled) return;
  queue.push({ from: from.clone(), to: to.clone(), atMs: performance.now() });
}

interface ImpactEvent {
  point: THREE.Vector3;
  onFlesh: boolean;
  atMs: number;
}

const impactQueue: ImpactEvent[] = [];

/** Enqueue a spark burst (or red flesh puff) at the struck point. */
export function pushImpact(point: THREE.Vector3, onFlesh: boolean): void {
  if (!enabled) return;
  impactQueue.push({
    point: point.clone(),
    onFlesh,
    atMs: performance.now(),
  });
}

interface Tracer {
  line: THREE.Line;
  from: THREE.Vector3;
  to: THREE.Vector3;
  atMs: number;
  active: boolean;
}

interface Flash {
  light: THREE.PointLight;
  star: THREE.Sprite;
  blast: boolean;
  atMs: number;
  active: boolean;
}

interface Spark {
  line: THREE.Line;
  dir: THREE.Vector3;
  atMs: number;
  active: boolean;
}

interface DamageEvent {
  point: THREE.Vector3;
  value: string | number;
  crit: boolean;
  atMs: number;
}

const damageQueue: DamageEvent[] = [];

interface ExplosionEvent {
  point: THREE.Vector3;
  atMs: number;
}

const explosionQueue: ExplosionEvent[] = [];

/** Enqueue a grenade blast (flash + debris) at a world position. */
export function pushExplosion(x: number, y: number, z: number): void {
  if (!enabled) return;
  explosionQueue.push({
    point: new THREE.Vector3(x, y, z),
    atMs: performance.now(),
  });
}

/** Enqueue a floating damage number at the struck point. */
export function pushDamage(
  point: THREE.Vector3,
  value: string | number,
  crit: boolean
): void {
  if (!enabled) return;
  damageQueue.push({
    point: point.clone(),
    value,
    crit,
    atMs: performance.now(),
  });
}

/** Enqueue a gold "+$X" reward number at a world position (kill confirm). */
export function pushMoney(
  x: number,
  y: number,
  z: number,
  amount: number
): void {
  if (!enabled) return;
  damageQueue.push({
    point: new THREE.Vector3(x, y, z),
    value: `+$${amount}`,
    crit: true,
    atMs: performance.now(),
  });
}

interface DamageNum {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  baseY: number;
  crit: boolean;
  atMs: number;
  active: boolean;
}

const CombatFeedback: React.FC = () => {
  const tracers = useMemo<Tracer[]>(
    () =>
      Array.from({ length: TRACER_POOL }, () => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          'position',
          new THREE.BufferAttribute(new Float32Array(6), 3)
        );
        const mat = new THREE.LineBasicMaterial({
          color: 0xffd7a0,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const line = new THREE.Line(geo, mat);
        line.frustumCulled = false;
        line.visible = false;
        return {
          line,
          from: new THREE.Vector3(),
          to: new THREE.Vector3(),
          atMs: 0,
          active: false,
        };
      }),
    []
  );
  const maps = useMemo(() => {
    function paint(flash: boolean) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      glow.addColorStop(0, flash ? '#ffffff' : '#080504');
      glow.addColorStop(0.3, flash ? '#ffbe55' : '#1e0f06');
      glow.addColorStop(1, flash ? '#ff620000' : '#160c0500');
      ctx.fillStyle = glow;
      if (flash) {
        ctx.translate(64, 64);
        for (let i = 0; i < 16; i++) {
          ctx.lineTo(i % 2 ? 15 : 64, 0);
          ctx.rotate(Math.PI / 8);
        }
        ctx.fill();
      } else ctx.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(canvas);
    }
    return { flash: paint(true), scorch: paint(false) };
  }, []);
  const marks = useMemo(
    () =>
      Array.from({ length: 32 }, () => {
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: maps.scorch,
            transparent: true,
            depthWrite: false,
          })
        );
        sprite.scale.setScalar(0.24);
        sprite.visible = false;
        return { sprite, atMs: 0 };
      }),
    [maps]
  );
  const nextMark = useRef(0);
  const flashes = useMemo<Flash[]>(
    () =>
      Array.from({ length: FLASH_POOL }, () => {
        const light = new THREE.PointLight(0xffd7a0, 0, 6, 2);
        light.visible = false;
        const star = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: maps.flash,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        star.scale.setScalar(0.35);
        star.visible = false;
        light.add(star);
        return { light, star, blast: false, atMs: 0, active: false };
      }),
    [maps]
  );
  const sparks = useMemo<Spark[]>(
    () =>
      Array.from({ length: SPARK_POOL }, () => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          'position',
          new THREE.BufferAttribute(new Float32Array(6), 3)
        );
        const mat = new THREE.LineBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const line = new THREE.Line(geo, mat);
        line.frustumCulled = false;
        line.visible = false;
        return { line, dir: new THREE.Vector3(), atMs: 0, active: false };
      }),
    []
  );
  const damages = useMemo<DamageNum[]>(
    () =>
      Array.from({ length: DAMAGE_POOL }, () => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 64;
        const ctx = canvas.getContext('2d')!;
        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        const material = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          depthTest: false,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(material);
        sprite.renderOrder = 999;
        sprite.visible = false;
        return {
          sprite,
          canvas,
          ctx,
          texture,
          baseY: 0,
          crit: false,
          atMs: 0,
          active: false,
        };
      }),
    []
  );
  const nextTracer = useRef(0);
  const nextFlash = useRef(0);
  const nextSpark = useRef(0);
  const nextDamage = useRef(0);

  React.useEffect(() => {
    enabled = true;
    return () => {
      enabled = false;
      queue.length =
        impactQueue.length =
        explosionQueue.length =
        damageQueue.length =
          0;
      for (const { line } of [...tracers, ...sparks]) {
        line.geometry.dispose();
        (line.material as THREE.LineBasicMaterial).dispose();
      }
      for (const { star } of flashes) star.material.dispose();
      for (const { sprite } of marks) sprite.material.dispose();
      for (const d of damages) {
        d.sprite.material.dispose();
        d.texture.dispose();
      }
      maps.flash.dispose();
      maps.scorch.dispose();
    };
  }, [tracers, sparks, flashes, marks, damages, maps]);

  useFrame(() => {
    const now = performance.now();
    let ev: FireEvent | undefined;
    while ((ev = queue.shift())) {
      const t = tracers[nextTracer.current % TRACER_POOL];
      nextTracer.current++;
      t.from.copy(ev.from);
      t.to.copy(ev.to);
      t.atMs = now;
      t.active = true;
      t.line.visible = true;
      const pos = t.line.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      pos.setXYZ(0, ev.from.x, ev.from.y, ev.from.z);
      pos.setXYZ(1, ev.to.x, ev.to.y, ev.to.z);
      pos.needsUpdate = true;

      const f = flashes[nextFlash.current % FLASH_POOL];
      nextFlash.current++;
      f.light.position.copy(ev.from);
      f.blast = false;
      f.star.material.rotation = Math.random() * Math.PI;
      f.light.intensity = 3;
      f.light.visible = true;
      f.atMs = now;
      f.active = true;
    }

    let iv: ImpactEvent | undefined;
    while ((iv = impactQueue.shift())) {
      if (!iv.onFlesh) {
        const mark = marks[nextMark.current++ % marks.length];
        mark.sprite.position.copy(iv.point);
        mark.sprite.visible = true;
        mark.atMs = now;
      }
      const color = iv.onFlesh ? 0xff533b : 0xffffff;
      for (let i = 0; i < SPARKS_PER_IMPACT; i++) {
        const s = sparks[nextSpark.current % SPARK_POOL];
        nextSpark.current++;
        s.dir
          .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
          .normalize()
          .multiplyScalar(0.35);
        s.atMs = now;
        s.active = true;
        s.line.visible = true;
        (s.line.material as THREE.LineBasicMaterial).color.set(color);
        const pos = s.line.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        pos.setXYZ(0, iv.point.x, iv.point.y, iv.point.z);
        pos.setXYZ(
          1,
          iv.point.x + s.dir.x,
          iv.point.y + s.dir.y,
          iv.point.z + s.dir.z
        );
        pos.needsUpdate = true;
      }
    }

    let de: DamageEvent | undefined;
    while ((de = damageQueue.shift())) {
      const d = damages[nextDamage.current % DAMAGE_POOL];
      nextDamage.current++;
      d.ctx.clearRect(0, 0, 128, 64);
      d.ctx.font = 'bold 44px monospace';
      d.ctx.textAlign = 'center';
      d.ctx.textBaseline = 'middle';
      d.ctx.strokeStyle = '#000000';
      d.ctx.lineWidth = 6;
      d.ctx.strokeText(String(de.value), 64, 32);
      d.ctx.fillStyle = de.crit ? '#ffd24a' : '#ffffff';
      d.ctx.fillText(String(de.value), 64, 32);
      d.texture.needsUpdate = true;
      d.baseY = de.point.y + 0.5;
      d.crit = de.crit;
      d.atMs = de.atMs;
      d.active = true;
      d.sprite.visible = true;
      d.sprite.position.set(de.point.x, d.baseY, de.point.z);
      const s = de.crit ? 1.4 : 1;
      d.sprite.scale.set(1.2 * s, 0.6 * s, 1);
    }

    let ex: ExplosionEvent | undefined;
    while ((ex = explosionQueue.shift())) {
      for (let i = 0; i < 16; i++) {
        const s = sparks[nextSpark.current % SPARK_POOL];
        nextSpark.current++;
        s.dir
          .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
          .normalize()
          .multiplyScalar(0.6);
        s.atMs = now;
        s.active = true;
        s.line.visible = true;
        (s.line.material as THREE.LineBasicMaterial).color.set(0xffb066);
        const pos = s.line.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        pos.setXYZ(0, ex.point.x, ex.point.y, ex.point.z);
        pos.setXYZ(
          1,
          ex.point.x + s.dir.x,
          ex.point.y + s.dir.y,
          ex.point.z + s.dir.z
        );
        pos.needsUpdate = true;
      }
      const f = flashes[nextFlash.current % FLASH_POOL];
      nextFlash.current++;
      f.light.position.copy(ex.point);
      f.blast = true;
      f.light.intensity = 8;
      f.light.visible = true;
      f.atMs = now;
      f.active = true;
    }

    for (const t of tracers) {
      if (!t.active) continue;
      const elapsed = now - t.atMs;
      if (elapsed >= TRACER_MS) {
        t.active = false;
        t.line.visible = false;
        (t.line.material as THREE.LineBasicMaterial).opacity = 0;
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity =
          tracerAlpha(elapsed);
      }
    }
    for (const mark of marks) {
      if (!mark.sprite.visible) continue;
      mark.sprite.material.opacity = scorchAlpha(now - mark.atMs);
      mark.sprite.visible = mark.sprite.material.opacity > 0;
    }
    for (const f of flashes) {
      if (!f.active) continue;
      const elapsed = now - f.atMs;
      const duration = f.blast ? 120 : MUZZLE_LIGHT_DECAY_MS;
      f.star.visible = !f.blast && elapsed < MUZZLE_FLASH_MS;
      if (elapsed >= duration) {
        f.active = false;
        f.light.visible = false;
        f.light.intensity = 0;
      } else {
        f.light.intensity = (f.blast ? 8 : 3) * (1 - elapsed / duration);
      }
    }
    for (const s of sparks) {
      if (!s.active) continue;
      const elapsed = now - s.atMs;
      if (elapsed >= IMPACT_SPARK_MS) {
        s.active = false;
        s.line.visible = false;
        (s.line.material as THREE.LineBasicMaterial).opacity = 0;
      } else {
        (s.line.material as THREE.LineBasicMaterial).opacity =
          1 - elapsed / IMPACT_SPARK_MS;
      }
    }
    for (const d of damages) {
      if (!d.active) continue;
      const elapsed = now - d.atMs;
      if (elapsed >= DAMAGE_NUMBER_MS) {
        d.active = false;
        d.sprite.visible = false;
      } else {
        d.sprite.position.y = d.baseY + damageRise(elapsed);
        (d.sprite.material as THREE.SpriteMaterial).opacity =
          damageAlpha(elapsed);
      }
    }
  });

  return (
    <>
      {marks.map((m, i) => (
        <primitive key={i} object={m.sprite} />
      ))}
      {tracers.map((t, i) => (
        <primitive key={`t-${i}`} object={t.line} />
      ))}
      {flashes.map((f, i) => (
        <primitive key={`f-${i}`} object={f.light} />
      ))}
      {sparks.map((s, i) => (
        <primitive key={`s-${i}`} object={s.line} />
      ))}
      {damages.map((d, i) => (
        <primitive key={`d-${i}`} object={d.sprite} />
      ))}
    </>
  );
};

export default CombatFeedback;
