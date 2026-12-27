import React, { useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Spire from './Spire';
import { buildingSilhouette } from '../game/buildingSilhouette';

interface InstantActionProps {
  onEnterDistrict: () => void;
  continueCallsign?: string | null;
  onContinue?: () => void;
  onNewRunner?: () => void;
}

// Deterministic pseudo-random so the city is identical on every load.
function rand(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100_000) / 100_000;
  };
}

function Skyline() {
  const buildings = useMemo(() => {
    const r = rand(2087);
    const arr: Array<{
      pos: [number, number, number];
      size: [number, number, number];
      neon: boolean;
      neonColor: string;
    }> = [];
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2;
      const d = 18 + r() * 70;
      // Keep the Spire plaza clear.
      if (d < 22) continue;
      const w = 2 + r() * 4;
      const h = 6 + r() * 38;
      arr.push({
        pos: [Math.cos(a) * d, h / 2, Math.sin(a) * d],
        size: [w, h, w],
        neon: r() > 0.62,
        neonColor: r() > 0.5 ? '#3ad6ff' : '#ffb066',
      });
    }
    return arr;
  }, []);

  return (
    <group>
      {buildings.map((b, i) => {
        const pieces = buildingSilhouette(b.size, `ia_${i}`);
        return (
          <group key={i} position={b.pos}>
            {pieces.map((p, j) => {
              if (p.role === 'window') {
                return (
                  <mesh key={j} position={p.position}>
                    <boxGeometry args={p.size} />
                    <meshStandardMaterial
                      color="#050810"
                      emissive="#1a4060"
                      emissiveIntensity={0.65}
                      toneMapped={false}
                    />
                  </mesh>
                );
              }
              return (
                <mesh key={j} position={p.position} castShadow receiveShadow>
                  <boxGeometry args={p.size} />
                  <meshStandardMaterial
                    color={
                      p.role === 'cap' || p.role === 'ledge'
                        ? '#1c1e22'
                        : '#15171a'
                    }
                    roughness={0.85}
                    metalness={0.2}
                  />
                </mesh>
              );
            })}
            {b.neon && (
              <mesh position={[0, b.size[1] * 0.15, b.size[2] / 2 + 0.05]}>
                <planeGeometry args={[b.size[0] * 0.55, 0.55]} />
                <meshBasicMaterial color={b.neonColor} toneMapped={false} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

function GroundGrid() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#0a0a0c" roughness={1} />
      </mesh>
      <gridHelper
        args={[400, 80, '#1d1f23', '#141518']}
        position={[0, 0.01, 0]}
      />
    </>
  );
}

function SlowOrbit() {
  useFrame((s) => {
    const t = s.clock.elapsedTime * 0.05;
    // Closer orbit so Spire cyan bands + neon skyline punch before ENTER.
    s.camera.position.set(Math.sin(t) * 58, 28, Math.cos(t) * 58);
    s.camera.lookAt(0, 36, 0);
  });
  return null;
}

const PANEL = 'border border-[#222428] bg-black/55 backdrop-blur-sm';
const LABEL = 'text-[10px] tracking-[0.32em] uppercase text-neutral-500';

const InstantAction: React.FC<InstantActionProps> = ({
  onEnterDistrict,
  continueCallsign,
  onContinue,
  onNewRunner,
}) => {
  const [hover, setHover] = useState<string | null>(null);

  return (
    <div
      className="relative w-full h-screen overflow-hidden"
      style={{
        background: '#0b0b0c',
        color: '#e6e6e6',
        fontFamily: '"Inter Tight", Inter, system-ui, sans-serif',
      }}
    >
      {/* Static Spire plate under the live canvas — survives WebGL context loss. */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'url(/assets/ironhaven_city_intro.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: 'brightness(0.62) saturate(0.9)',
        }}
        aria-hidden
      />
      <Canvas
        shadows
        camera={{ position: [60, 28, 60], fov: 42 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        {/* No opaque clear — CSS Spire plate shows through if WebGL drops. */}
        {/* Fog starts past the Spire so the tower + neon bands read on first paint. */}
        <fog attach="fog" args={['#07070a', 90, 240]} />
        <ambientLight intensity={0.22} />
        <directionalLight
          position={[40, 60, 20]}
          intensity={0.55}
          color="#ffb066"
          castShadow
          shadow-mapSize={[2048, 2048]}
        />
        <directionalLight
          position={[-30, 30, -40]}
          intensity={0.35}
          color="#c03a30"
        />
        <pointLight
          position={[0, 80, 0]}
          intensity={28}
          distance={160}
          color="#3ad6ff"
        />
        <SlowOrbit />
        <GroundGrid />
        <Skyline />
        {/* Same Spire the district uses — first landmark before ENTER. */}
        <group scale={0.55}>
          <Spire />
        </group>
      </Canvas>

      {/* Top status rail — atmosphere only, no fake region/ping claims */}
      <div className="absolute inset-x-0 top-0 flex items-baseline justify-between px-10 pt-6 font-mono text-[11px] tracking-[0.32em] uppercase pointer-events-none">
        <span className="text-neutral-500">ironhaven · district menu</span>
        <span className="text-neutral-500">
          browser build · <span className="text-neutral-200">local sim</span>
        </span>
      </div>

      {/* Post-cinematic location sting */}
      <div
        className="pointer-events-none absolute inset-x-0 top-[16%] flex flex-col items-center font-mono"
        style={{ animation: 'menuLocIn 1.2s ease both' }}
      >
        <div
          className="text-[10px] tracking-[0.45em] uppercase mb-2"
          style={{ color: '#c03a30' }}
        >
          under the spire
        </div>
        <div
          className="text-[22px] md:text-[28px] tracking-[0.32em] uppercase text-neutral-200"
          style={{ fontFamily: '"Inter Tight", Inter, system-ui, sans-serif' }}
        >
          District 01
        </div>
        <div
          className="mt-3 h-[1px] w-20"
          style={{
            background:
              'linear-gradient(90deg, transparent, #c03a30, transparent)',
          }}
        />
      </div>
      <style>{`
        @keyframes menuLocIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Left wordmark */}
      <div className="absolute left-10 bottom-32 max-w-[640px]">
        <div
          className="text-[11px] tracking-[0.4em] uppercase mb-4"
          style={{ color: '#8a3b34' }}
        >
          district 01 · north spine
        </div>
        <h1
          className="font-bold leading-[0.85] tracking-[-0.04em]"
          style={{ fontSize: 'clamp(64px, 9vw, 144px)' }}
        >
          A city that
          <br />
          plays <span style={{ color: '#c03a30' }}>back</span>.
        </h1>
        <p className="mt-5 max-w-[440px] text-[15px] leading-relaxed text-neutral-400 font-mono">
          One shared district. Enter to create or continue your runner.
        </p>
      </div>

      {/* Action menu */}
      <div className="absolute right-10 bottom-10 w-[320px]">
        <div className={`${LABEL} mb-3`}>00 — enter</div>
        <div className="divide-y divide-[#1a1c1f]">
          {continueCallsign && onContinue && (
            <button
              onClick={onContinue}
              onMouseEnter={() => setHover('cont')}
              onMouseLeave={() => setHover(null)}
              className={`${PANEL} w-full text-left px-5 py-4 flex items-center justify-between transition-colors`}
              style={{
                borderColor: hover === 'cont' ? '#c9a15a' : '#222428',
              }}
            >
              <span>
                <span className="block text-[15px] tracking-tight">
                  Continue as {continueCallsign}
                </span>
                <span className="block mt-1 text-[10px] tracking-[0.28em] uppercase text-neutral-500 font-mono">
                  saved loadout · skip creator
                </span>
              </span>
              <span style={{ color: hover === 'cont' ? '#c9a15a' : '#5a5d62' }}>
                →
              </span>
            </button>
          )}
          {(
            [
              {
                id: 'enter',
                label: 'Enter District 01',
                sub: 'Spawn Sanctum · same live sim',
                on: onEnterDistrict,
              },
              ...(onNewRunner
                ? [
                    {
                      id: 'new',
                      label: 'New runner',
                      sub: 'Character creator',
                      on: onNewRunner,
                    },
                  ]
                : []),
            ] as const
          ).map((opt, i) => (
            <button
              key={opt.id}
              onClick={opt.on}
              onMouseEnter={() => setHover(opt.id)}
              onMouseLeave={() => setHover(null)}
              className={`${PANEL} w-full text-left px-5 py-4 flex items-center justify-between transition-colors`}
              style={{
                borderColor: hover === opt.id ? '#c03a30' : '#222428',
                marginTop: i === 0 ? 0 : -1,
              }}
            >
              <span>
                <span className="block text-[15px] tracking-tight">
                  {opt.label}
                </span>
                <span className="block mt-1 text-[10px] tracking-[0.28em] uppercase text-neutral-500 font-mono">
                  {opt.sub}
                </span>
              </span>
              <span
                className="font-mono text-[14px]"
                style={{ color: hover === opt.id ? '#c03a30' : '#5a5d62' }}
              >
                →
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Corner ticks */}
      <div className="pointer-events-none absolute inset-0">
        {[
          'top-6 left-6 border-t border-l',
          'top-6 right-6 border-t border-r',
          'bottom-6 left-6 border-b border-l',
          'bottom-6 right-6 border-b border-r',
        ].map((c) => (
          <div
            key={c}
            className={`absolute w-6 h-6 ${c}`}
            style={{ borderColor: '#3a3a3e' }}
          />
        ))}
      </div>
    </div>
  );
};

export default InstantAction;
