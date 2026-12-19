import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  MUZZLE_LIGHT_DECAY_MS,
  TRACER_MS,
  tracerAlpha,
} from '../game/feedback';

const TRACER_POOL = 16;
const FLASH_POOL = 4;

interface FireEvent {
  from: THREE.Vector3;
  to: THREE.Vector3;
  atMs: number;
}

// Module-level queue. Events are allocated on fire (not inside the frame loop).
const queue: FireEvent[] = [];

/** Enqueue a tracer + muzzle flash from `from` to `to`. */
export function pushFire(from: THREE.Vector3, to: THREE.Vector3): void {
  queue.push({ from: from.clone(), to: to.clone(), atMs: performance.now() });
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
        line.visible = false;
        return { line, from: new THREE.Vector3(), to: new THREE.Vector3(), atMs: 0, active: false };
      }),
    []
  );
  const flashes = useMemo<Flash[]>(
    () =>
      Array.from({ length: FLASH_POOL }, () => {
        const light = new THREE.PointLight(0xffd7a0, 0, 6, 2);
        light.visible = false;
        return { light, atMs: 0, active: false };
      }),
    []
  );
  const nextTracer = useRef(0);
  const nextFlash = useRef(0);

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
      const pos = t.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      pos.setXYZ(0, ev.from.x, ev.from.y, ev.from.z);
      pos.setXYZ(1, ev.to.x, ev.to.y, ev.to.z);
      pos.needsUpdate = true;

      const f = flashes[nextFlash.current % FLASH_POOL];
      nextFlash.current++;
      f.light.position.copy(ev.from);
      f.light.intensity = 3;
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
        (t.line.material as THREE.LineBasicMaterial).opacity = tracerAlpha(elapsed);
      }
    }
    for (const f of flashes) {
      if (!f.active) continue;
      const elapsed = now - f.atMs;
      if (elapsed >= MUZZLE_LIGHT_DECAY_MS) {
        f.active = false;
        f.light.visible = false;
        f.light.intensity = 0;
      } else {
        f.light.intensity = 3 * (1 - elapsed / MUZZLE_LIGHT_DECAY_MS);
      }
    }
  });

  return (
    <>
      {tracers.map((t, i) => (
        <primitive key={`t-${i}`} object={t.line} />
      ))}
      {flashes.map((f, i) => (
        <primitive key={`f-${i}`} object={f.light} />
      ))}
    </>
  );
};

export default CombatFeedback;
