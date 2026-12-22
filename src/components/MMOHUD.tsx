import React, { useEffect, useRef } from 'react';
import type { Vector3 } from 'three';
import {
  CITY_BUILDINGS,
  CITY_STREET_LIGHTS,
  CITY_RADIUS,
} from '../game/cityLayout';

export interface HudObjective {
  id: string;
  label: string;
  done: boolean;
}

interface MMOHUDProps {
  /** When true, hide on-demand panels (map / audio). At-rest chrome stays. */
  compact?: boolean;
  /** Toggle district map (Key M map panel — separate from mute). */
  showMap?: boolean;
  muted: boolean;
  scoreOn: boolean;
  toggleAudio: () => void;
  toggleScore: () => void;
  health: number;
  stamina: number;
  mana: number;
  level: number;
  experience: number;
  maxExperience: number;
  money: number;
  reputation: number;
  wanted: number;
  /** District heat 0–5 (Badass Pass). Shown only when > 0. */
  heat?: number;
  kills: number;
  weaponName?: string;
  weaponDamage?: number;
  /** Ammo in mag / max, or null for melee/consumable. */
  ammoLabel?: string | null;
  objectives?: HudObjective[];
  playerPosRef?: React.MutableRefObject<Vector3>;
  playerRotRef?: React.MutableRefObject<number>;
  otherPlayers?: { id: string; position: [number, number, number] }[];
  /** When set, stamina bar is polled from this ref each animation frame. */
  staminaRef?: React.MutableRefObject<number>;
  /** Live NPC positions for minimap blips. */
  npcBlipsRef?: React.MutableRefObject<
    { x: number; z: number; hostile: boolean }[]
  >;
}

const MINIMAP_SIZE = 188; // canvas px
const MINIMAP_RANGE = 65; // world units from centre to map edge

// Live top-down district map, redrawn per frame from refs (no React
// re-render). North-up with a rotating player arrow — the standard modern
// MMO minimap idiom.
const Minimap: React.FC<{
  playerPosRef?: React.MutableRefObject<Vector3>;
  playerRotRef?: React.MutableRefObject<number>;
  otherPlayers: { id: string; position: [number, number, number] }[];
  npcBlipsRef?: React.MutableRefObject<
    { x: number; z: number; hostile: boolean }[]
  >;
}> = ({ playerPosRef, playerRotRef, otherPlayers, npcBlipsRef }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const othersRef = useRef(otherPlayers);
  othersRef.current = otherPlayers;

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;

      const px = playerPosRef?.current.x ?? 0;
      const pz = playerPosRef?.current.z ?? 0;
      const rot = playerRotRef?.current ?? 0;
      const half = MINIMAP_SIZE / 2;
      const scale = half / MINIMAP_RANGE;
      const toX = (wx: number) => half + (wx - px) * scale;
      const toY = (wz: number) => half + (wz - pz) * scale;

      ctx.fillStyle = '#0b0b0e';
      ctx.fillRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);

      // District boundary.
      ctx.strokeStyle = '#26282e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), CITY_RADIUS * scale, 0, Math.PI * 2);
      ctx.stroke();

      // Buildings as footprints; neon ones carry their sign colour.
      for (const b of CITY_BUILDINGS) {
        const x = toX(b.position[0]);
        const y = toY(b.position[2]);
        if (x < -8 || x > MINIMAP_SIZE + 8 || y < -8 || y > MINIMAP_SIZE + 8)
          continue;
        const w = Math.max(2, b.size[0] * scale);
        const h = Math.max(2, b.size[2] * scale);
        ctx.fillStyle = b.hasNeon ? '#2c2f36' : '#22252a';
        ctx.fillRect(x - w / 2, y - h / 2, w, h);
        if (b.hasNeon) {
          ctx.fillStyle = b.neonColor;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(x - w / 2, y - h / 2, w, 1.5);
          ctx.globalAlpha = 1;
        }
      }

      // Street lights as faint amber points.
      ctx.fillStyle = '#8a6f42';
      for (const l of CITY_STREET_LIGHTS) {
        const x = toX(l.position[0]);
        const y = toY(l.position[2]);
        if (x < 0 || x > MINIMAP_SIZE || y < 0 || y > MINIMAP_SIZE) continue;
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }

      // NPCs — red when hostile, dim otherwise.
      const blips = npcBlipsRef?.current;
      if (blips) {
        for (const b of blips) {
          const x = toX(b.x);
          const y = toY(b.z);
          if (x < 0 || x > MINIMAP_SIZE || y < 0 || y > MINIMAP_SIZE) continue;
          ctx.fillStyle = b.hostile ? '#c03a30' : '#5a5d62';
          ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
        }
      }

      // Other players.
      for (const p of othersRef.current) {
        const x = toX(p.position[0]);
        const y = toY(p.position[2]);
        if (x < 0 || x > MINIMAP_SIZE || y < 0 || y > MINIMAP_SIZE) continue;
        ctx.fillStyle = '#e5e5e8';
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player arrow at centre, rotated to heading (three.js +Y rotation is
      // CCW from above; canvas rotation is CW, hence the negation).
      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(-rot);
      ctx.fillStyle = '#c03a30';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // North marker.
      ctx.fillStyle = '#5a5d62';
      ctx.font = '9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('N', half, 10);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [playerPosRef, playerRotRef]);

  return (
    <canvas
      ref={canvasRef}
      width={MINIMAP_SIZE}
      height={MINIMAP_SIZE}
      className="block border border-[#1a1c1f]"
    />
  );
};

// Inline SVG icon sprites — one path library, tinted via currentColor so
// they inherit each stat's accent. Zero image requests.
const ICON_PATHS: Record<string, string> = {
  health:
    'M8 1.5c-2-2-6-1-6 2.2C2 6.5 8 11 8 11s6-4.5 6-7.3c0-3.2-4-4.2-6-2.2z',
  stamina: 'M9 1 3 9h4l-1 6 6-8H8l1-6z',
  mana: 'M8 1C8 1 3 7 3 10a5 5 0 0 0 10 0C13 7 8 1 8 1z',
  cash: 'M1 4h14v8H1V4zm7 1.5A2.5 2.5 0 1 0 8 10.5 2.5 2.5 0 0 0 8 5.5z',
  rep: 'M8 1l2 4.3 4.7.5-3.5 3.2 1 4.6L8 11.2 3.8 13.6l1-4.6L1.3 5.8 6 5.3 8 1z',
  kills:
    'M8 2a4 4 0 0 0-4 4c0 2 1.5 3.4 1.5 3.4V12h5V9.4S12 8 12 6a4 4 0 0 0-4-4zM6 13h4v1.5H6z',
  wanted: 'M8 1 1 14h14L8 1zm-.8 5h1.6v4H7.2V6zm0 5h1.6v1.5H7.2V11z',
  fist: 'M3 8V5.5A1.5 1.5 0 0 1 6 5V4a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 .5V8c0 3-1.5 5-4.5 5S3 11 3 8z',
  talk: 'M2 3h12v8H9l-3 3v-3H2V3z',
  sprint:
    'M10 2a1.6 1.6 0 1 1 0 3.2A1.6 1.6 0 0 1 10 2zM6 6l3 1 1 3 3 4h-2l-2.6-3L7 12l-1 3H4l1.5-4.5L4 9l-2 1V7.5L6 6z',
  map: 'M1 3l4.5-1.5L10 3l5-1.5v11L10.5 14 6 12.5 1 14V3zm5 0v9m4-8v9',
};

const Icon: React.FC<{ name: string; size?: number; className?: string }> = ({
  name,
  size = 12,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    className={className}
    fill="currentColor"
    stroke="none"
    aria-hidden
  >
    <path d={ICON_PATHS[name] ?? ''} />
  </svg>
);

/** Spire bearing compass — map centre is the Spire at (0,0). */
const SpireCompass: React.FC<{
  playerPosRef?: React.MutableRefObject<Vector3>;
  playerRotRef?: React.MutableRefObject<number>;
}> = ({ playerPosRef, playerRotRef }) => {
  const needle = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!needle.current) return;
      const px = playerPosRef?.current.x ?? 0;
      const pz = playerPosRef?.current.z ?? 0;
      const facing = playerRotRef?.current ?? 0;
      // Bearing from player to Spire (origin), relative to facing.
      const toSpire = Math.atan2(-px, -pz);
      const rel = ((toSpire - facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      needle.current.style.transform = `rotate(${(rel * 180) / Math.PI}deg)`;
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [playerPosRef, playerRotRef]);

  return (
    <div
      className="pointer-events-none flex flex-col items-center"
      aria-label="Spire compass"
    >
      <div
        className="relative h-9 w-9 rounded-full border border-[#2a2d33] bg-black/55"
        style={{ boxShadow: '0 0 12px #c03a3044' }}
      >
        <div
          ref={needle}
          className="absolute inset-0 flex items-start justify-center pt-1"
          style={{ transformOrigin: '50% 50%' }}
        >
          <div
            className="h-2.5 w-1.5"
            style={{
              clipPath: 'polygon(50% 0, 100% 100%, 0 100%)',
              background: '#c03a30',
            }}
          />
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-1 w-1 rounded-full bg-neutral-400" />
        </div>
      </div>
      <div className="mt-1 text-[9px] tracking-[0.35em] uppercase text-neutral-500">
        spire
      </div>
    </div>
  );
};

const MMOHUD: React.FC<MMOHUDProps> = ({
  compact,
  showMap = false,
  muted,
  scoreOn,
  toggleAudio,
  toggleScore,
  health,
  stamina,
  mana: _mana,
  level: _level,
  experience: _experience,
  maxExperience: _maxExperience,
  money,
  reputation,
  wanted: _wanted,
  heat = 0,
  kills,
  weaponName,
  weaponDamage: _weaponDamage,
  ammoLabel,
  objectives,
  playerPosRef,
  playerRotRef,
  otherPlayers = [],
  staminaRef,
  npcBlipsRef,
}) => {
  const PANEL = 'border border-[#222428] bg-black/55 backdrop-blur-sm';
  const LABEL = 'text-[10px] tracking-[0.3em] uppercase text-neutral-500';
  const staminaBarRef = useRef<HTMLDivElement>(null);
  const healthBarRef = useRef<HTMLDivElement>(null);

  // Poll stamina from the player controller without React re-renders.
  useEffect(() => {
    if (!staminaRef) return;
    let raf = 0;
    let last = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const v = Math.max(0, Math.min(100, staminaRef.current));
      if (last === v) return;
      last = v;
      if (staminaBarRef.current) {
        staminaBarRef.current.style.width = `${v}%`;
      }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [staminaRef]);

  useEffect(() => {
    if (healthBarRef.current) {
      healthBarRef.current.style.width = `${Math.max(0, Math.min(100, health))}%`;
    }
  }, [health]);

  const streetObjectives =
    objectives ??
    ([
      {
        id: 'rep',
        label: `Make a name (rep ${Math.min(reputation, 50)}/50)`,
        done: reputation >= 50,
      },
      {
        id: 'kills',
        label: `Thin the ranks (${Math.min(kills, 10)}/10 kills)`,
        done: kills >= 10,
      },
      {
        id: 'cash',
        label: `Stack paper ($${Math.min(money, 5000)}/5000)`,
        done: money >= 5000,
      },
    ] satisfies HudObjective[]);

  const activeObjective = streetObjectives.find((o) => !o.done);

  // Badass Pass Phase 1 — at rest: HP/stamina, weapon/ammo, one objective, compass.
  return (
    <div className="pointer-events-none font-mono">
      {/* Top-left: one objective line */}
      <div className="absolute top-4 left-4 z-[20] max-w-[min(320px,70vw)]">
        {activeObjective && (
          <div className={`${PANEL} px-3 py-2`}>
            <div className={LABEL}>objective</div>
            <div className="mt-1 text-[12px] text-neutral-200 tracking-wide">
              {activeObjective.label}
            </div>
          </div>
        )}
        {heat > 0 && (
          <div
            className={`${PANEL} mt-2 inline-flex items-center gap-2 px-3 py-1.5`}
          >
            <span className={LABEL}>heat</span>
            <span className="flex gap-1" aria-label={`Heat ${heat}`}>
              {Array.from({ length: 5 }, (_, i) => (
                <span
                  key={i}
                  className="h-2 w-2 rounded-full"
                  style={{
                    background: i < heat ? '#c03a30' : '#1f1f22',
                    boxShadow: i < heat ? '0 0 6px #c03a30aa' : undefined,
                  }}
                />
              ))}
            </span>
          </div>
        )}
      </div>

      {/* Top-centre: Spire compass */}
      <div className="absolute top-4 left-1/2 z-[20] -translate-x-1/2">
        <SpireCompass playerPosRef={playerPosRef} playerRotRef={playerRotRef} />
      </div>

      {/* Bottom-left: grouped vitals */}
      <div className="absolute bottom-6 left-4 z-[20] w-[220px]">
        <div className={`${PANEL} space-y-2 px-3 py-2.5`}>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-neutral-500">
                <Icon name="health" size={11} />
                <span className={LABEL}>hp</span>
              </span>
              <span className="text-[10px] text-neutral-400">
                {Math.round(health)}
              </span>
            </div>
            <div className="h-[3px] w-full bg-[#1f1f22]">
              <div
                ref={healthBarRef}
                className="h-full"
                style={{
                  width: `${Math.max(0, Math.min(100, health))}%`,
                  background: '#c03a30',
                }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-neutral-500">
                <Icon name="stamina" size={11} />
                <span className={LABEL}>stamina</span>
              </span>
            </div>
            <div className="h-[3px] w-full bg-[#1f1f22]">
              <div
                ref={staminaBarRef}
                className="h-full"
                style={{
                  width: `${Math.max(0, Math.min(100, stamina))}%`,
                  background: '#cfcfd2',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-right: weapon + ammo */}
      <div className="absolute bottom-6 right-4 z-[20] min-w-[160px]">
        <div className={`${PANEL} px-3 py-2.5`}>
          <div className="flex items-center justify-between gap-4 text-[12px]">
            <span className="flex items-center gap-1.5 text-neutral-500">
              <Icon name="fist" size={11} />
              <span className={LABEL}>armed</span>
            </span>
            <span className="text-neutral-100">{weaponName ?? '—'}</span>
          </div>
          {ammoLabel != null && (
            <div className="mt-1 text-right font-mono text-[13px] tracking-wider text-neutral-300">
              {ammoLabel}
            </div>
          )}
        </div>
      </div>

      {/* On-demand: audio + map (hidden while aiming / looking) */}
      {!compact && (
        <div className="pointer-events-auto absolute top-4 right-4 z-[25] space-y-2">
          <div className="flex justify-end gap-2 text-[10px] uppercase tracking-wider text-white">
            <button
              type="button"
              className="border border-neutral-700 bg-black/80 px-2 py-1"
              onClick={toggleAudio}
              aria-pressed={!muted}
            >
              {muted ? 'Muted' : 'Audio'} [M]
            </button>
            <button
              type="button"
              className="border border-neutral-700 bg-black/80 px-2 py-1"
              onClick={toggleScore}
              aria-pressed={scoreOn}
            >
              Score {scoreOn ? 'on' : 'off'}
            </button>
          </div>
          {showMap && (
            <div className={`${PANEL} p-3`}>
              <div className={`${LABEL} mb-2`}>district map</div>
              <Minimap
                playerPosRef={playerPosRef}
                playerRotRef={playerRotRef}
                otherPlayers={otherPlayers}
                npcBlipsRef={npcBlipsRef}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MMOHUD;
