import { clearance, Magazines, Shot } from '../game/ballistics';
import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  KeyboardControls,
  Environment,
  Sparkles,
  Html,
  Preload,
  useKeyboardControls,
  useProgress,
} from '@react-three/drei';
import {
  EffectComposer,
  Bloom,
  Vignette,
  SMAA,
  SSAO,
  ChromaticAberration,
  Noise,
} from '@react-three/postprocessing';
import { KernelSize, BlendFunction } from 'postprocessing';
import ContextLossGuard from './ContextLossGuard';
import { getGfxSettings, type GfxTier } from '../lib/graphicsQuality';
import {
  AI_PANEL_KEY,
  EMOTES,
  GFX_KEY,
  KEYBOARD_MAP,
  isEmoteDigit,
  isWeaponDigit,
  weaponSlotFromDigit,
} from '../game/inputBindings';
import {
  readMouseSensitivity,
  writeMouseSensitivity,
} from '../game/mouseSettings';
import { resolveBootGfxTier, vfxDensityForTier } from '../lib/playerExperience';
import {
  AudioUnlockBanner,
  ClickToResume,
  DailyBoardSplash,
  DeathLessonList,
  EmoteBubble,
  GraphicsSettingsPanel,
  PassNudgeBanner,
  PersistentControlsStrip,
  SessionRecoveryToast,
  WantedHintBar,
  usePinnedControls,
  useShouldDailySplash,
} from './PlayerExperience';
import { Physics, CuboidCollider } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../store/gameState';
import { persistenceService } from '../lib/persistence';
import { DEATH_LOSS_FRACTION } from './deathPenalty';
import MMOPlayer from './MMOPlayer';
import CharacterModel from './CharacterModel';
import MMOWorld from './MMOWorld';
import CombatFeedback, {
  pushDamage,
  pushExplosion,
  pushFire,
  pushImpact,
} from './CombatFeedback';
import Spire from './Spire';
import FogByZone from './FogByZone';
import NeonSigns from './NeonSigns';
import StreetAtmosphere from './StreetAtmosphere';
import LootBeacons from './LootBeacons';
import AmbientVFX from './AmbientVFX';
import MMOHUD from './MMOHUD';
import MMOChat from './MMOChat';
import NPCManager from './NPCManager';
import { EbaifClient } from '../integration/ebaifClient';
import DialogueOverlay from './DialogueOverlay';
import BlackMarket from './BlackMarket';
import AtmosphereOverlay from './AtmosphereOverlay';
import { Npc } from '../game/npc';
import { DialogueOption } from '../game/dialogue';
import {
  buildingColliderSpecs,
  groundColliderSpec,
  safehouseColliderSpec,
  vehicleColliderSpecs,
} from '../game/physicsColliders';
import { inputGate } from '../game/inputGate';
import { fireFov, kickFraction, recoilFor } from '../game/feedback';
import { musicState } from '../game/threat';
import { addHeat, HEAT_DECAY_SECONDS } from '../game/heat';
import { canLook } from '../game/mouseLook';
import { bindTrigger } from '../game/trigger';
import { installDevQa, type QaNpcSnap, type QaPreySnap } from '../game/devQa';
import { music } from '../lib/music';
import {
  attackCooldownMs,
  buildStreetObjectives,
  scaleDamage,
} from '../game/objectives';
import {
  formatContractPayout,
  newlyCompletedObjectives,
  shouldNudgePass,
} from '../game/demoLoop';
import { applyCrit } from '../game/skills';
import SkillTreePanel from './SkillTreePanel';
import PassPanel from './PassPanel';
import CutscenePlayer from './CutscenePlayer';
import LocationTitle from './LocationTitle';
import MissionBriefing from './MissionBriefing';
import QuestLogPanel from './QuestLogPanel';
import LeaderboardPanel from './LeaderboardPanel';
import WorldEventBanner from './WorldEventBanner';
import ControlsCard from './ControlsCard';
import KillFeed, { type KillFeedEntry } from './KillFeed';
import InteractPrompt from './InteractPrompt';
import GhostLayer from './GhostLayer';
import GuidedTips from './GuidedTips';
import { ACTIVE_ABILITIES } from '../game/skills';
import { COLORS } from '../game/uiTheme';
import {
  loadGuidedTipsState,
  currentTip,
  markTipComplete,
  dismissGuidedTips,
  autoCompleteFromSignals,
  type GuidedTipsState,
  type TipId,
} from '../game/guidedTips';
import { isPassActive as passIsLive } from '../game/subscription';
import {
  DISTRICT_DROP_CUTSCENE,
  FIRST_BLOOD_CUTSCENE,
  BOSS_APPROACH_CUTSCENE,
  PASS_WELCOME_CUTSCENE,
  levelUpCutscene,
  deathCutscene,
  factionJoinCutscene,
  type CutsceneScript,
} from '../game/cutscenes';
import type { FactionId } from '../game/factions';
import {
  hasSeenDistrictDrop,
  markDistrictDropSeen,
  hasSeenControlsCard,
} from '../game/onboarding';
import { tickTerritory } from '../game/territory';
import {
  emptyWorldEventState,
  advance as advanceWorldEvents,
  eventRewardMult,
  type WorldEventState,
  type ActiveWorldEvent,
  WORLD_EVENTS,
} from '../game/worldEvents';
import { STARTER_WEAPON_ID } from './BlackMarket';
import type { AttackFn, ExplosionFn } from './NPCManager';
import { gameAudio } from '../lib/gameAudio';
import {
  aiConfigured,
  aiStreetContract,
  contractProgress,
  type StreetContract,
} from '../lib/npcAi';
import { llmClient } from '../lib/llmClient';
import {
  SUPABASE_CONFIGURED,
  supabase,
  isSupabaseRuntimeOffline,
} from '../lib/supabase';
import AIConfigPanel from './AIConfigPanel';
import { weapons } from './WeaponSystem';
import type { NpcBlip } from './NPCManager';
import EconomyPanel from './EconomyPanel';
import HarvestNodes from './HarvestNodes';
import VehicleLayer, { type VehicleState } from './VehicleLayer';
import type { HarvestNode } from '../game/economy';
import type { VehicleSpawn } from '../game/vehicles';
import {
  sanitizeAvatarWire,
  type AvatarWire,
  type CharacterBuild,
} from '../game/character';
import SocialPanel from './SocialPanel';
import ShopLayer, { ShopUI } from './ShopLayer';
import SafehouseLayer from './SafehouseLayer';
import SafehousePanel from './SafehousePanel';
import { SAFEHOUSE } from '../game/safehouse';
import type { WorldShop } from '../game/shops';
import FishingLayer from './FishingLayer';
import type { FishSpot } from '../game/fishing';
import BossLayer, { type BossAttackFn } from './BossLayer';
import HuntLayer, { type HuntAttackFn } from './HuntLayer';
import {
  zoneAt,
  allowsPvp,
  isSafeZoneAt,
  isSpawnProtected,
  grantSpawnProtection,
  WORLD_ZONES,
} from '../game/zones';
import {
  loadChainIndex,
  chainJobAt,
  advanceChain,
  emptyCounters,
} from '../game/dailyBoard';
import { getFaction } from '../game/factions';
import { levelFromXp } from '../game/progression';
import { WORLD_BOSSES } from '../game/bosses';

interface OtherPlayer {
  id: string;
  username: string;
  position: [number, number, number];
  rotation: number;
  health: number;
  level: number;
  lastSeen: number;
  factionId?: string;
  pvp?: boolean;
  clubTag?: string;
  avatar?: AvatarWire | null;
}

export { DEATH_LOSS_FRACTION };

// Subtle lens fringing, radially modulated so it only shows near the screen
// edges — cinematic without smearing the crosshair area.
const CA_OFFSET = new THREE.Vector2(0.0005, 0.001);

/** Daily board login splash — isolated so hook order stays stable in MMOGame. */
const DailyBoardSplashGate: React.FC<{
  ready: boolean;
  board: {
    dailies: {
      title: string;
      progress: number;
      target: number;
      claimed: boolean;
    }[];
    weekly: {
      title: string;
      progress: number;
      target: number;
      claimed: boolean;
    };
  };
  onOpenLog: () => void;
}> = ({ ready, board, onOpenLog }) => {
  const [open, dismiss] = useShouldDailySplash(ready);
  useEffect(() => {
    inputGate.set('dailyBoard', open);
    return () => inputGate.set('dailyBoard', false);
  }, [open]);
  const jobs = [...(board?.dailies || []), board?.weekly].filter(Boolean);
  return (
    <DailyBoardSplash
      open={open}
      jobs={jobs}
      onOpenLog={() => {
        dismiss();
        onOpenLog();
      }}
      onDismiss={dismiss}
    />
  );
};

// Full-screen loading gate driven by the three.js loader queue (HDRI,
// textures, models). A modern MMO never shows a half-loaded world; this
// fades out once every asset is resident. The failsafe timer guarantees we
// never trap the player on the loader if an asset 404s.
const LoadingScreen: React.FC = () => {
  const { active, progress, item } = useProgress();
  const [gone, setGone] = useState(false);
  const [phase, setPhase] = useState('streaming district assets');
  const done = !active && progress >= 100;

  useEffect(() => {
    const failsafe = setTimeout(() => setGone(true), 12000);
    return () => clearTimeout(failsafe);
  }, []);

  useEffect(() => {
    if (progress < 40) setPhase('loading meshes & textures');
    else if (progress < 75) setPhase('compiling shaders');
    else if (progress < 100) setPhase('warming neon & atmosphere');
    else setPhase('district online');
  }, [progress]);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setGone(true), 750);
    return () => clearTimeout(t);
  }, [done]);

  if (gone) return null;

  const assetHint =
    item && typeof item === 'string'
      ? item.split('/').pop()?.slice(0, 42)
      : null;

  return (
    <div
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#050507] font-mono transition-opacity duration-700 ${
        done ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="text-[12px] tracking-[0.5em] uppercase text-neutral-500">
        entering
      </div>
      <div
        className="mt-3 text-3xl tracking-[0.35em] uppercase"
        style={{ color: '#c03a30' }}
      >
        iron haven
      </div>
      <div className="mt-10 h-[3px] w-64 border border-[#222428] bg-black/60">
        <div
          className="h-full transition-[width] duration-300"
          style={{ width: `${progress}%`, background: '#c03a30' }}
        />
      </div>
      <div className="mt-3 text-[10px] tracking-[0.3em] uppercase text-neutral-600">
        {Math.round(progress)}% · {phase}
      </div>
      {assetHint && (
        <div className="mt-1 text-[9px] tracking-[0.12em] text-neutral-700 max-w-xs truncate">
          {assetHint}
        </div>
      )}
    </div>
  );
};

// Fixed Rapier colliders for the static world: one ground slab plus one
// cuboid per city building. Standalone colliders (no RigidBody parent) are
// fixed, so this is pure setup cost — nothing here ever steps.
const StaticWorldColliders: React.FC = () => {
  const buildings = React.useMemo(() => buildingColliderSpecs(), []);
  const ground = React.useMemo(() => groundColliderSpec(), []);
  const safehouse = React.useMemo(() => safehouseColliderSpec(), []);
  const vehicles = React.useMemo(() => vehicleColliderSpecs(), []);
  return (
    <>
      <CuboidCollider args={ground.halfExtents} position={ground.position} />
      <CuboidCollider
        args={safehouse.halfExtents}
        position={safehouse.position}
      />
      {buildings.map((b, i) => (
        <CuboidCollider
          key={`bcol-${i}`}
          args={b.halfExtents}
          position={b.position}
        />
      ))}
      {vehicles.map((v, i) => (
        <CuboidCollider
          key={`vcol-${i}`}
          args={v.halfExtents}
          position={v.position}
        />
      ))}
    </>
  );
};

const ThirdPersonCamera: React.FC<{
  targetRef: React.MutableRefObject<THREE.Vector3>;
  rotationRef: React.MutableRefObject<number>;
  aiming: React.MutableRefObject<boolean>;
  pitchRef: React.MutableRefObject<number>;
  aimRef: React.MutableRefObject<THREE.Vector3>;
  originRef: React.MutableRefObject<THREE.Vector3>;
  shakeRef: React.MutableRefObject<number>;
  recoilRef: React.MutableRefObject<{
    pitch: number;
    roll: number;
    recoverMs: number;
    startMs: number;
  }>;
  speedRef: React.MutableRefObject<number>;
}> = ({
  targetRef,
  rotationRef,
  aiming,
  pitchRef,
  aimRef,
  originRef,
  shakeRef,
  recoilRef,
  speedRef,
}) => {
  const { camera } = useThree();
  const [, getKeys] = useKeyboardControls();
  const distance = useRef(3.8);
  const boomLen = useRef(3.8);
  const aimLift = useRef(0);
  const offset = useRef(new THREE.Vector3());
  const ideal = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  const fov = useRef(75);
  const crouchHeight = useRef(0.64);
  const shoulderSign = useRef(1);
  const prevShoulder = useRef(false);
  const camReady = useRef(false);

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      distance.current = Math.max(
        2,
        Math.min(15, distance.current + e.deltaY * 0.01)
      );
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  useFrame((_, delta) => {
    const target = targetRef.current;
    const rot = rotationRef.current;
    const crouching = getKeys().crouch;
    const targetHeight = crouching ? 0.3 : 0.64;
    crouchHeight.current +=
      (targetHeight - crouchHeight.current) * Math.min(1, delta * 10);
    const shoulderPressed = getKeys().shoulder;
    if (shoulderPressed && !prevShoulder.current) shoulderSign.current *= -1;
    prevShoulder.current = shoulderPressed;

    const ads = aiming.current;
    const wantBoom = ads ? 1.85 : distance.current;
    boomLen.current += (wantBoom - boomLen.current) * Math.min(1, delta * 14);
    const wantLift = ads ? 0.1 : 0;
    aimLift.current += (wantLift - aimLift.current) * Math.min(1, delta * 12);

    const recoil = recoilRef.current;
    const age = performance.now() - recoil.startMs;
    const kick = kickFraction(age, recoil.recoverMs);
    const pitch = pitchRef.current - 0.045 + recoil.pitch * kick;
    const cos = Math.cos(pitch);
    const aim = aimRef.current.set(
      -Math.sin(rot) * cos,
      Math.sin(pitch),
      -Math.cos(rot) * cos
    );
    const origin = originRef.current.copy(target);
    origin.y += crouchHeight.current + aimLift.current;
    // A shoulder view leaves the reticle clear. Pull the boom in at walls.
    const side = offset.current.set(
      Math.cos(rot) * shoulderSign.current,
      0,
      -Math.sin(rot) * shoulderSign.current
    );
    origin.addScaledVector(
      side,
      Math.max(0, clearance(origin, side, 0.75) - 0.1)
    );
    const back = side.copy(aim).negate();
    const boom = Math.min(
      boomLen.current,
      back.y < 0 ? (origin.y - 0.25) / -back.y : Infinity
    );
    const free = Math.max(0, clearance(origin, back, boom) - 0.12);
    ideal.current.copy(origin).addScaledVector(back, free);

    // Spring follow — hard-snap on first frame, then lerp (faster when clipped).
    if (!camReady.current) {
      camera.position.copy(ideal.current);
      camReady.current = true;
    } else {
      const err = camera.position.distanceTo(ideal.current);
      const follow = err > 1.0 ? 22 : 14;
      camera.position.lerp(ideal.current, Math.min(1, delta * follow));
    }

    // Decaying random camera shake on player damage.
    if (shakeRef.current > 0) {
      shakeRef.current = Math.max(0, shakeRef.current - delta * 2.5);
      const s = shakeRef.current * 0.45;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
      camera.position.z += (Math.random() - 0.5) * s;
    }

    // Translate the shot ray with damage shake so it stays under the sight.
    origin.add(camera.position).sub(ideal.current);
    look.current.copy(camera.position).addScaledVector(aim, 8);
    camera.lookAt(look.current);
    if (kick > 0) camera.rotateZ(recoil.roll * kick);

    // ADS zooms + pulls boom; sprint widens FOV from ground speed.
    const targetFov = ads ? 48 : 75 + Math.min(1, speedRef.current / 10) * 9;
    fov.current += (targetFov - fov.current) * Math.min(1, delta * 12);
    const perspective = camera as THREE.PerspectiveCamera;
    perspective.fov = fov.current + (kick > 0 ? fireFov(age) : 0);
    perspective.updateProjectionMatrix();
  });

  return null;
};

// Remote players arrive as discrete ~80ms position snapshots. Lerping the mesh
// toward each new target every frame smooths that into continuous motion, so a
// populated server reads as a living crowd rather than teleporting markers —
// the social proof that makes the world feel alive to a newcomer.
const RemotePlayer: React.FC<{ player: OtherPlayer }> = ({ player }) => {
  const ref = useRef<THREE.Group>(null);
  const target = useRef(new THREE.Vector3(...player.position));
  const speedRef = useRef(0);

  useEffect(() => {
    target.current.set(
      player.position[0],
      player.position[1],
      player.position[2]
    );
  }, [player.position]);

  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const before = g.position.clone();
    g.position.lerp(target.current, 0.18);
    g.rotation.y += (player.rotation - g.rotation.y) * 0.18;
    // Estimate ground speed from the smoothed motion so the walk/run
    // animation blender tracks what the player is visually doing.
    const moved = g.position.distanceTo(before);
    const instant = delta > 0 ? moved / delta : 0;
    speedRef.current += (instant - speedRef.current) * 0.2;
  });

  const hp = Math.max(0, Math.min(100, player.health));

  return (
    <group ref={ref} position={player.position}>
      {/* MMO nameplate: name, level and health bar floating above the head,
          scaled down with distance like every modern online game. */}
      <Html
        center
        position={[0, 2.9, 0]}
        distanceFactor={12}
        zIndexRange={[20, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <div
          style={{
            whiteSpace: 'nowrap',
            textAlign: 'center',
            fontFamily: 'monospace',
          }}
        >
          <div
            style={{
              color: '#e5e5e8',
              fontSize: 12,
              letterSpacing: '0.12em',
              textShadow: '0 1px 3px rgba(0,0,0,0.9)',
            }}
          >
            {player.clubTag ? `[${player.clubTag}] ` : ''}
            <span
              style={{
                color: player.factionId
                  ? getFaction(player.factionId as FactionId).color
                  : '#e5e5e8',
              }}
            >
              {player.username}
            </span>
            <span style={{ color: '#8a8d93' }}> · </span>
            <span style={{ color: '#c9a15a' }}>lv {player.level}</span>
            {player.pvp ? (
              <span style={{ color: '#c03a30' }}> · PvP</span>
            ) : null}
          </div>
          <div
            style={{
              margin: '3px auto 0',
              width: 72,
              height: 3,
              background: 'rgba(0,0,0,0.65)',
              border: '1px solid #222428',
            }}
          >
            <div
              style={{
                width: `${hp}%`,
                height: '100%',
                background: hp > 35 ? '#3f7d4e' : '#c03a30',
              }}
            />
          </div>
        </div>
      </Html>

      {/* Animated character wearing the synced avatar; the cooler fallback
          tint only covers legacy rows written before avatar sync shipped.
          Yaw arrives as the sender's mouseX — same unflipped convention as
          the local player, so no extra rotation here. */}
      <group position={[0, -1, 0]}>
        {player.avatar ? (
          <CharacterModel
            speedRef={speedRef}
            tint={player.avatar.appearance.tint}
            accent={player.avatar.appearance.accent}
            accent2={player.avatar.appearance.accent2}
            skinTone={player.avatar.appearance.skinTone}
            gear={player.avatar.appearance.gear}
            archetype={player.avatar.archetype}
            bodyScale={player.avatar.appearance.bodyScale}
            parts={player.avatar.parts}
          />
        ) : (
          <CharacterModel speedRef={speedRef} tint="#9fb2c8" />
        )}
      </group>
    </group>
  );
};

interface MMOGameProps {
  initialCallsign?: string;
  initialBuild?: CharacterBuild;
}

const MMOGame: React.FC<MMOGameProps> = ({ initialCallsign, initialBuild }) => {
  const gameStore = useGameStore();
  const [otherPlayers, setOtherPlayers] = useState<OtherPlayer[]>([]);
  const [playerId] = useState(() => `player_${crypto.randomUUID()}`);
  const playerPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1, 0));
  const playerRotRef = useRef(0);
  const aiming = useRef(false);
  const pitchRef = useRef(0);
  const recoilRef = useRef<{
    pitch: number;
    roll: number;
    recoverMs: number;
    startMs: number;
  }>({ pitch: 0, roll: 0, recoverMs: 0, startMs: 0 });
  const aimRef = useRef(new THREE.Vector3(0, 0, -1));
  const originRef = useRef(new THREE.Vector3());
  const lastBroadcast = useRef(0);
  const lastBroadcastPos = useRef(new THREE.Vector3(0, 1, 0));
  const lastCombat = useRef(false);
  const lastStoreSync = useRef(0);
  const lastAttack = useRef(0);
  const shoot = useRef<() => void>(() => {});

  const [nearestNpc, setNearestNpc] = useState<Npc | null>(null);
  const [dialogueNpc, setDialogueNpc] = useState<Npc | null>(null);
  const [marketOpen, setMarketOpen] = useState(false);
  const [economyOpen, setEconomyOpen] = useState(false);
  const [spawnKey, setSpawnKey] = useState(0);
  const nearestRef = useRef<Npc | null>(null);
  const dialogueOpenRef = useRef(false);
  const marketOpenRef = useRef(false);
  const economyOpenRef = useRef(false);
  const attackApi = useRef<AttackFn | null>(null);
  const explosionApi = useRef<ExplosionFn | null>(null);
  const playerFlashApi = useRef<(() => void) | null>(null);
  const playerFireApi = useRef<(() => void) | null>(null);
  const lookApi = useRef<{
    set: (yaw: number, pitch?: number) => void;
    get: () => { yaw: number; pitch: number };
  } | null>(null);
  const warpApi = useRef<((x: number, y: number, z: number) => void) | null>(
    null
  );
  const npcRosterRef = useRef<QaNpcSnap[]>([]);
  const preyRosterRef = useRef<QaPreySnap[]>([]);
  const respawnRef = useRef<() => void>(() => {});
  const cameraShake = useRef(0);
  const playerSpeedRef = useRef(0);
  const prevHealth = useRef(gameStore.playerStats.health);
  const vignetteTimer = useRef<number | null>(null);
  const [hitVignette, setHitVignette] = useState(false);
  const lowHealth =
    gameStore.playerStats.health > 0 && gameStore.playerStats.health <= 30;
  const [bossBar, setBossBar] = useState<{
    name: string;
    health: number;
    maxHealth: number;
  } | null>(null);
  const [bossTitle, setBossTitle] = useState<string | null>(null);
  const bossName = bossBar?.name ?? null;
  const [deathPenalty, setDeathPenalty] = useState(0);
  const deathHandled = useRef(false);
  const isDead = gameStore.playerStats.health <= 0;
  // Ref mirror of isDead so the R3F frame loops read it without re-render.
  const deadRef = useRef(isDead);
  deadRef.current = isDead;
  const staminaRef = useRef(100);
  const [hasTalked, setHasTalked] = useState(false);
  const rewardedObjectives = useRef<Set<string>>(new Set());
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [muted, setMuted] = useState(() => gameAudio.isMuted());
  // Cold-path WOW: score starts on so explore→combat music fires without HUD toggle.
  const [scoreOn, setScoreOn] = useState(true);
  const toggleAudio = useCallback(() => setMuted(gameAudio.toggleMute()), []);
  useEffect(() => {
    music.setMuted(muted || !scoreOn);
    return () => music.setMuted(true);
  }, [muted, scoreOn]);
  // Unlock generative score on first pointer/key so ENTER has a bed.
  useEffect(() => {
    if (!scoreOn || muted) return;
    const unlock = () => {
      void music.unlock();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [scoreOn, muted]);
  const [aiReady, setAiReady] = useState(() => llmClient.isConfigured());
  // EBAIF bridge client — strictly opt-in: only connect when VITE_EBAIF_URL is configured.
  // Without it (the current production default) there is no localhost WebSocket attempt.
  const [ebaifClient] = useState<EbaifClient | null>(() => {
    const url = import.meta.env.VITE_EBAIF_URL;
    if (!url) return null;
    const token = import.meta.env.VITE_EBAIF_TOKEN || 'secret-token';
    return new EbaifClient({ url, token });
  });
  useEffect(() => {
    if (!ebaifClient) return;
    ebaifClient.connect();
    return () => ebaifClient.disconnect();
  }, [ebaifClient]);
  // Adaptive GPU tier — low-end boots on performance; steps down on context loss.
  const [gfxTier, setGfxTier] = useState<GfxTier>(() => resolveBootGfxTier());
  const gfx = getGfxSettings(gfxTier);
  const lightweight = gfxTier === 'safe' || gfxTier === 'performance';
  const onGfxDegrade = useCallback((tier: GfxTier) => setGfxTier(tier), []);
  const [gfxOpen, setGfxOpen] = useState(false);
  const gfxOpenRef = useRef(false);
  const [audioNeedsUnlock, setAudioNeedsUnlock] = useState(true);
  const [lookActive, setLookActive] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [heat, setHeat] = useState(0);
  const heatCombatAt = useRef(Date.now());
  const [chainIndex, setChainIndex] = useState(() => loadChainIndex());
  const [controlsPinned, setControlsPinned] = usePinnedControls();
  const [emoteText, setEmoteText] = useState<string | null>(null);
  const emoteTimer = useRef<number | null>(null);
  const [aiContract, setAiContract] = useState<StreetContract | null>(null);
  /** Contract waiting on accept/decline briefing. */
  const [pendingBrief, setPendingBrief] = useState<StreetContract | null>(null);
  const [aiContractLoading, setAiContractLoading] = useState(false);
  const [talkCount, setTalkCount] = useState(0);
  const [contractToast, setContractToast] = useState<string | null>(null);
  const prevKills = useRef(gameStore.sessionStats.totalKills);
  const prevWanted = useRef(gameStore.playerStats.wanted);
  const npcBlipsRef = useRef<NpcBlip[]>([]);
  const contractPaid = useRef<string | null>(null);
  const [nearestHarvest, setNearestHarvest] = useState<HarvestNode | null>(
    null
  );
  const [nearestVehicle, setNearestVehicle] = useState<VehicleSpawn | null>(
    null
  );
  const nearestHarvestRef = useRef<HarvestNode | null>(null);
  const nearestVehicleRef = useRef<VehicleSpawn | null>(null);
  const harvestApi = useRef<(() => boolean) | null>(null);
  const vehicleEnterApi = useRef<(() => boolean) | null>(null);
  const vehicleExitApi = useRef<(() => void) | null>(null);
  const vehicleState = useRef<VehicleState>({ id: null, driving: false });
  const drivingRef = useRef(false);
  const [isDriving, setIsDriving] = useState(false);
  const gun = gameStore.getCurrentWeapon();
  const slots = React.useMemo(
    () =>
      Array.from(new Set(gameStore.inventory))
        .map((id) => weapons.find((w) => w.id === id))
        .filter((w): w is (typeof weapons)[number] => !!w)
        .slice(0, 4),
    [gameStore.inventory]
  );
  const mags = React.useMemo(() => new Magazines(), [spawnKey]);
  const [, refreshAmmo] = React.useReducer((n: number) => n + 1, 0);
  const reloadTimer = useRef<number>();
  const reticle = useRef<HTMLDivElement>(null);
  const hitmarker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    return () => {
      window.clearTimeout(reloadTimer.current);
      mags.reloading = '';
    };
  }, [mags, gun.id, isDead, isDriving]);
  const equippedParts = React.useMemo(() => {
    const parts = { ...gameStore.character.parts };
    if (['melee', 'throwable', 'consumable'].includes(gun.weaponType))
      delete parts.weapon;
    else if (
      parts.weapon &&
      gun.id === (gameStore.character.startingWeaponId || 'cyber_pistol')
    ) {
      // Preserve the creator's cosmetic choice on the starter.
      return parts;
    } else if (gun.weaponType === 'pistol') parts.weapon = 'weapon_blaster_a';
    else if (gun.weaponType === 'rifle' || gun.weaponType === 'sniper')
      parts.weapon = 'weapon_blaster_e';
    else
      parts.weapon =
        gun.weaponType === 'shotgun' ? 'weapon_blaster_d' : 'weapon_blaster_p';
    return parts;
  }, [
    gameStore.character.parts,
    gameStore.character.startingWeaponId,
    gun.id,
    gun.weaponType,
  ]);

  const [socialOpen, setSocialOpen] = useState(false);
  const socialOpenRef = useRef(false);
  const [nearestShop, setNearestShop] = useState<WorldShop | null>(null);
  const nearestShopRef = useRef<WorldShop | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [nearSafehouse, setNearSafehouse] = useState(false);
  const nearSafehouseRef = useRef(false);
  const [safehouseOpen, setSafehouseOpen] = useState(false);
  const safehouseOpenRef = useRef(false);
  const [nearestFish, setNearestFish] = useState<FishSpot | null>(null);
  const nearestFishRef = useRef<FishSpot | null>(null);
  const castApi = useRef<(() => void) | null>(null);
  const fishingRef = useRef(false);
  const [isFishing, setIsFishing] = useState(false);
  const bossAttackApi = useRef<BossAttackFn | null>(null);
  const bossAliveRef = useRef(false);
  const bossInfoRef = useRef<{
    name: string;
    health: number;
    maxHealth: number;
  } | null>(null);
  const huntAttackApi = useRef<HuntAttackFn | null>(null);
  const pvpChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(
    null
  );
  const [zoneLabel, setZoneLabel] = useState('Open Streets');
  const [levelUpFlash, setLevelUpFlash] = useState<number | null>(null);
  const prevLevel = useRef(gameStore.playerStats.level);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const skillsOpenRef = useRef(false);
  const [passOpen, setPassOpen] = useState(false);
  const passOpenRef = useRef(false);
  const passNudgedRef = useRef(false);
  const [passNudgeOpen, setPassNudgeOpen] = useState(false);
  const [questOpen, setQuestOpen] = useState(false);
  const questOpenRef = useRef(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const leaderboardOpenRef = useRef(false);
  // Dynamic world events (turf war, boss raid, heat wave, gold rush).
  const worldEventRef = useRef<WorldEventState>(emptyWorldEventState());
  const [activeWorldEvent, setActiveWorldEvent] =
    useState<ActiveWorldEvent | null>(null);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [helpDismissed, setHelpDismissed] = useState(false);
  const [tipsState, setTipsState] = useState<GuidedTipsState>(() =>
    loadGuidedTipsState()
  );
  const [tipsReady, setTipsReady] = useState(false);
  const spawnOrigin = useRef(new THREE.Vector3(0, 1, 0));
  const movedFarRef = useRef(false);
  const tookJobRef = useRef(false);
  const openedQuestRef = useRef(false);
  const openedSkillsRef = useRef(false);
  const lastTerritoryTick = useRef(0);
  /** Active full-screen cutscene (null = none). */
  const [activeCutscene, setActiveCutscene] = useState<CutsceneScript | null>(
    null
  );
  const cutsceneRef = useRef(false);
  const districtDropDone = useRef(hasSeenDistrictDrop());
  const firstBloodDone = useRef(false);
  const bossApproachDone = useRef(false);
  const prevPassActive = useRef(false);
  const [zoneSplash, setZoneSplash] = useState<{
    title: string;
    sub: string;
  } | null>(null);
  const lastZoneSplash = useRef('');
  const [abilityFlash, setAbilityFlash] = useState<string | null>(null);
  const [lastCrit, setLastCrit] = useState(false);

  // Unlock procedural audio after the first gesture (autoplay policy).
  useEffect(() => {
    const unlock = () => {
      void gameAudio.unlock().then(() => {
        if (gameAudio.isUnlocked()) setAudioNeedsUnlock(false);
      });
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Adaptive score: poll the threat signal and drive the music state.
  useEffect(() => {
    const id = window.setInterval(() => {
      const aggro = npcBlipsRef.current.some((b) => b.hostile);
      music.setState(musicState(bossAliveRef.current, aggro));
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  // Boss HP bar (top-centre) driven by the live boss state.
  useEffect(() => {
    const id = window.setInterval(() => setBossBar(bossInfoRef.current), 250);
    return () => window.clearInterval(id);
  }, []);

  // Health updates must not cancel the title's dismissal.
  useEffect(() => {
    setBossTitle(bossName);
    if (!bossName) return;
    const t = window.setTimeout(() => setBossTitle(null), 2200);
    return () => window.clearTimeout(t);
  }, [bossName]);

  const clearZoneSplash = useCallback(() => setZoneSplash(null), []);

  // One-shot init guard: the store snapshot changes identity on every set(),
  // so this must never key off `gameStore` or applyCharacter loops (#185).
  const initDoneRef = useRef(false);
  useEffect(() => {
    if (!initDoneRef.current) {
      initDoneRef.current = true;
      // Fresh entry into the world gets the same grace window as a respawn.
      grantSpawnProtection();
      const store = useGameStore.getState();
      if (initialBuild) {
        store.applyCharacter(initialBuild);
      }
      const name =
        initialBuild?.callsign ||
        initialCallsign ||
        (typeof localStorage !== 'undefined'
          ? localStorage.getItem('ironhaven-username') || undefined
          : undefined);
      if (name) store.setUsername(name);
      store.initializePlayer(name || `Runner_${playerId.slice(-4)}`);
    }

    let cancelled = false;
    const toOther = (p: {
      id: string;
      username: string;
      position: [number, number, number];
      rotation: number;
      health: number;
      level: number;
      avatar?: unknown;
    }): OtherPlayer => ({
      id: p.id,
      username: p.username,
      position: p.position,
      rotation: p.rotation,
      health: p.health,
      level: p.level,
      lastSeen: Date.now(),
      avatar: sanitizeAvatarWire(p.avatar),
    });

    // Seed the roster once, then stream live row changes (sub-100ms) instead
    // of polling the table on an interval.
    persistenceService.getNearbyPlayers([0, 1, 0], 200).then((list) => {
      if (cancelled) return;
      setOtherPlayers(
        list.filter((p) => p.id !== playerId).map((p) => toOther(p))
      );
    });

    const unsubscribe = persistenceService.subscribeToNearbyPlayers({
      onUpsert: (p) => {
        if (p.id === playerId) return;
        setOtherPlayers((prev) => {
          const next = toOther(p);
          return prev.some((o) => o.id === p.id)
            ? prev.map((o) => (o.id === p.id ? next : o))
            : [...prev, next];
        });
      },
      onRemove: (id) => {
        setOtherPlayers((prev) => prev.filter((o) => o.id !== id));
      },
    });

    // Expire players who stopped sending updates (closed tab, lost connection).
    const cleanupInterval = setInterval(() => {
      setOtherPlayers((prev) =>
        prev.filter((p) => Date.now() - p.lastSeen < 8000)
      );
    }, 2000);

    return () => {
      cancelled = true;
      unsubscribe();
      clearInterval(cleanupInterval);
    };
  }, [playerId, initialBuild, initialCallsign]);

  const broadcastPosition = (position: THREE.Vector3, rotation: number) => {
    const now = Date.now();
    const sinceLast = now - lastBroadcast.current;
    // Cap the wire rate at ~12.5/s for snappy (<100ms) presence updates...
    if (sinceLast < 80) return;

    // ...but only actually write when something changed: moved a perceptible
    // amount or flipped combat state. A 2s heartbeat keeps last_seen fresh so
    // idle players don't get expired. This cuts redundant DB writes, so real
    // movement propagates with less contention and the world reads as live.
    const inCombat = gameStore.playerStats.wanted > 0;
    const moved = position.distanceToSquared(lastBroadcastPos.current) > 0.0009;
    const combatChanged = inCombat !== lastCombat.current;
    if (!moved && !combatChanged && sinceLast < 2000) return;

    lastBroadcast.current = now;
    lastBroadcastPos.current.copy(position);
    lastCombat.current = inCombat;

    const s = useGameStore.getState();
    persistenceService.updateMultiplayerPlayer({
      id: playerId,
      username: s.username || 'Runner',
      position: [position.x, position.y, position.z],
      rotation,
      velocity: [0, 0, 0],
      health: s.playerStats.health,
      stamina: staminaRef.current,
      level: s.playerStats.level || levelFromXp(s.playerStats.xp || 0).level,
      isInCombat: inCombat,
      // Cosmetic loadout rides on the presence row so remotes render the
      // real character instead of a placeholder.
      avatar: {
        archetype: s.character.archetype,
        appearance: s.character.appearance,
        parts: equippedParts,
      },
    });

    // Zone label + fishing cast progress poll.
    const z = zoneAt(position.x, position.z);
    if (z.label !== zoneLabel) setZoneLabel(z.label);
    if (fishingRef.current !== isFishing) setIsFishing(fishingRef.current);

    // First boss proximity — one-shot cinematic (~22m of a world boss).
    if (
      !bossApproachDone.current &&
      districtDropDone.current &&
      !cutsceneRef.current
    ) {
      for (const b of WORLD_BOSSES) {
        const dx = b.x - position.x;
        const dz = b.z - position.z;
        if (dx * dx + dz * dz < 22 * 22) {
          bossApproachDone.current = true;
          cutsceneRef.current = true;
          setActiveCutscene(BOSS_APPROACH_CUTSCENE);
          if (document.pointerLockElement) document.exitPointerLock();
          break;
        }
      }
    }
  };

  // PvP hit channel — open-world player damage.
  useEffect(() => {
    if (!SUPABASE_CONFIGURED) return;
    const ch = supabase.channel('ironhaven-pvp');
    ch.on('broadcast', { event: 'pvp-hit' }, ({ payload }) => {
      const hit = payload as {
        targetId: string;
        damage: number;
        from: string;
      };
      if (hit.targetId !== playerId && hit.targetId !== gameStore.playerId)
        return;
      // Safe zone / spawn grace also shields against PvP hits.
      const pp = playerPosRef.current;
      if (isSafeZoneAt(pp.x, pp.z) || isSpawnProtected()) return;
      const s = useGameStore.getState();
      s.updateStats({
        health: Math.max(0, s.playerStats.health - (hit.damage || 10)),
      });
      gameAudio.play('hit', 0.45);
      s.addAction(`pvp_hit_by_${hit.from}`);
    }).subscribe();
    pvpChannelRef.current = ch;
    return () => {
      ch.unsubscribe();
      pvpChannelRef.current = null;
    };
  }, [playerId, gameStore.playerId]);

  const respawn = useCallback(() => {
    gameStore.updateStats({ health: 100, wanted: 0 });
    playerPosRef.current.set(0, 1, 0);
    warpApi.current?.(0, 1, 0);
    prevHealth.current = 100;
    setDeathPenalty(0);
    // Clear a lingering KIA letterbox so control returns with the body.
    cutsceneRef.current = false;
    setActiveCutscene(null);
    grantSpawnProtection();
    setSpawnKey((k) => k + 1);
  }, [gameStore]);
  respawnRef.current = respawn;

  // DEV-only headless QA: aim/warp/fire through the live combat path.
  useEffect(() => {
    return installDevQa({
      getPlayer: () => {
        const look = lookApi.current?.get();
        return {
          x: playerPosRef.current.x,
          y: playerPosRef.current.y,
          z: playerPosRef.current.z,
          yaw: look?.yaw ?? playerRotRef.current,
          pitch: look?.pitch ?? pitchRef.current,
        };
      },
      listNpcs: () => npcRosterRef.current.slice(),
      listPrey: () => preyRosterRef.current.slice(),
      setLook: (yaw, pitch) => {
        lookApi.current?.set(yaw, pitch);
        playerRotRef.current = yaw;
        if (pitch != null) pitchRef.current = pitch;
      },
      warp: (x, y, z) => {
        warpApi.current?.(x, y, z);
        playerPosRef.current.set(x, y, z);
      },
      fire: () => shoot.current(),
      respawn: () => respawnRef.current(),
    });
  }, []);

  const handlePlayerUpdate = (position: THREE.Vector3, rotation: number) => {
    playerPosRef.current.copy(position);
    playerRotRef.current = rotation;
    broadcastPosition(position, rotation);

    const now = Date.now();
    if (now - lastStoreSync.current > 500) {
      lastStoreSync.current = now;
      gameStore.setPlayerPosition([position.x, position.y, position.z]);
    }
  };

  const handleNearest = useCallback((npc: Npc | null) => {
    nearestRef.current = npc;
    setNearestNpc(npc);
  }, []);

  const openDialogue = (npc: Npc) => {
    dialogueOpenRef.current = true;
    setDialogueNpc(npc);
    gameAudio.play('talk', 0.2);
    if (document.pointerLockElement) document.exitPointerLock();
  };

  const closeDialogue = () => {
    dialogueOpenRef.current = false;
    setDialogueNpc(null);
  };

  const openMarket = () => {
    marketOpenRef.current = true;
    setMarketOpen(true);
    gameAudio.play('market', 0.2);
    if (document.pointerLockElement) document.exitPointerLock();
  };

  const closeMarket = () => {
    marketOpenRef.current = false;
    setMarketOpen(false);
  };

  const requestAiContract = async () => {
    if (aiContractLoading || pendingBrief || cutsceneRef.current) return;
    setAiContractLoading(true);
    const s = useGameStore.getState();
    const snap = {
      x: playerPosRef.current.x,
      z: playerPosRef.current.z,
      wanted: s.playerStats.wanted,
      reputation: s.playerStats.reputation,
      kills: s.sessionStats.totalKills,
    };
    const contract = await aiStreetContract(
      snap,
      s.playerStats.money,
      talkCount
    );
    contractPaid.current = null;
    setAiContractLoading(false);
    // Dossier first — only goes live on Accept.
    setPendingBrief(contract);
    if (document.pointerLockElement) document.exitPointerLock();
    gameAudio.play('ui', 0.15);
  };

  const acceptBrief = () => {
    if (!pendingBrief) return;
    setAiContract(pendingBrief);
    setPendingBrief(null);
    tookJobRef.current = true;
    gameAudio.play('market', 0.3);
    gameStore.addAction(`contract_accept_${pendingBrief.id}`);
  };

  const completeTip = useCallback((id: TipId) => {
    setTipsState((s) => markTipComplete(s, id));
  }, []);

  const skipTipTour = useCallback(() => {
    setTipsState((s) => dismissGuidedTips(s));
  }, []);

  const declineBrief = () => {
    if (pendingBrief)
      gameStore.addAction(`contract_decline_${pendingBrief.id}`);
    setPendingBrief(null);
    gameAudio.play('ui', 0.1);
  };

  const handleFactionJoined = (id: FactionId) => {
    const script = factionJoinCutscene(id);
    if (!script || cutsceneRef.current) return;
    cutsceneRef.current = true;
    setActiveCutscene(script);
    if (document.pointerLockElement) document.exitPointerLock();
  };

  // Complete Grok/street contracts when mechanical goals are met.
  useEffect(() => {
    if (!aiContract || contractPaid.current === aiContract.id) return;
    const prog = contractProgress(aiContract, {
      kills: gameStore.sessionStats.totalKills,
      money: gameStore.playerStats.money,
      talks: talkCount,
      reputation: gameStore.playerStats.reputation,
      wanted: gameStore.playerStats.wanted,
    });
    if (!prog.done) return;
    contractPaid.current = aiContract.id;
    const reward = aiContract.reward;
    const title = aiContract.title;
    gameStore.updateStats({
      money: gameStore.playerStats.money + reward,
      reputation: gameStore.playerStats.reputation + 5,
    });
    gameStore.gainXp('contract');
    gameStore.addAction(`contract_done_${aiContract.id}`);
    gameAudio.play('market', 0.35);
    setContractToast(`+$${reward} · ${title}`);
    setAiContract(null);
    const t = window.setTimeout(() => setContractToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [
    aiContract,
    talkCount,
    gameStore.sessionStats.totalKills,
    gameStore.playerStats.money,
    gameStore.playerStats.reputation,
    gameStore.playerStats.wanted,
    gameStore,
  ]);

  const handleChoose = (option: DialogueOption) => {
    if (!hasTalked) setHasTalked(true);
    setTalkCount((n) => n + 1);
    gameStore.addAction('talked');
    gameStore.noteBoardEvent('talk');
    gameStore.gainXp('talk');
    const eff = option.effect;
    if (!eff) return;
    const ps = gameStore.playerStats;
    // Block purchases the player can't afford (overlay also greys them out).
    if (eff.money && eff.money < 0 && ps.money + eff.money < 0) return;
    gameStore.updateStats({
      money: Math.max(0, ps.money + (eff.money || 0)),
      reputation: Math.max(0, ps.reputation + (eff.rep || 0)),
      wanted: Math.max(0, Math.min(5, ps.wanted + (eff.wanted || 0))),
      health: Math.max(0, Math.min(100, ps.health + (eff.health || 0))),
    });
  };

  // Drive combat feedback off health changes — flash, shake, and a red vignette.
  useEffect(() => {
    const h = gameStore.playerStats.health;
    const prev = prevHealth.current;
    prevHealth.current = h;
    if (h < prev && h > 0) {
      playerFlashApi.current?.();
      cameraShake.current = Math.min(1, cameraShake.current + 0.7);
      setHitVignette(true);
      gameAudio.play('hit', 0.4);
      if (vignetteTimer.current) window.clearTimeout(vignetteTimer.current);
      vignetteTimer.current = window.setTimeout(
        () => setHitVignette(false),
        240
      );
    }
  }, [gameStore.playerStats.health]);

  // Low-HP heartbeat loop (60 BPM) while hurt but alive.
  useEffect(() => {
    if (!lowHealth) return;
    const id = window.setInterval(() => gameAudio.heartbeat(0.26), 1000);
    return () => window.clearInterval(id);
  }, [lowHealth]);

  // Kill stinger + district heat when session kill count ticks up.
  useEffect(() => {
    const k = gameStore.sessionStats.totalKills;
    if (k > prevKills.current) {
      gameAudio.play('kill', 0.45);
      const zone = zoneAt(playerPosRef.current.x, playerPosRef.current.z);
      if (zone.kind === 'pve' || zone.kind === 'pvp' || zone.kind === 'boss') {
        setHeat((h) => {
          const next = addHeat(h, 1);
          if (next > h) gameAudio.play('heatAlarm', 0.22);
          return next;
        });
        heatCombatAt.current = Date.now();
      }
    }
    prevKills.current = k;
  }, [gameStore.sessionStats.totalKills]);

  // Heat decays one pip per HEAT_DECAY_SECONDS out of combat; safe zone clears.
  useEffect(() => {
    const id = window.setInterval(() => {
      const zone = zoneAt(playerPosRef.current.x, playerPosRef.current.z);
      if (zone.kind === 'safe') {
        setHeat((h) => (h > 0 ? 0 : h));
        return;
      }
      if (Date.now() - heatCombatAt.current < HEAT_DECAY_SECONDS * 1000) return;
      setHeat((h) => {
        if (h <= 0) return 0;
        heatCombatAt.current = Date.now();
        return h - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Heat 3+: street siren sting (patrol pressure cue).
  const prevHeat = useRef(0);
  useEffect(() => {
    if (heat >= 3 && prevHeat.current < 3) gameAudio.play('siren', 0.2);
    prevHeat.current = heat;
  }, [heat]);

  // Level-up cinematic (after district drop).
  useEffect(() => {
    const lv = gameStore.playerStats.level;
    if (lv > prevLevel.current) {
      setLevelUpFlash(lv);
      gameAudio.play('levelUp', 0.32);
      if (districtDropDone.current && !cutsceneRef.current) {
        cutsceneRef.current = true;
        setActiveCutscene(levelUpCutscene(lv));
      }
      const t = window.setTimeout(() => setLevelUpFlash(null), 3500);
      prevLevel.current = lv;
      return () => window.clearTimeout(t);
    }
    prevLevel.current = lv;
  }, [gameStore.playerStats.level]);

  // District drop cinematic once on first enter (skipped if already seen).
  useEffect(() => {
    if (districtDropDone.current) {
      if (!hasSeenControlsCard()) {
        const t = window.setTimeout(() => setControlsOpen(true), 600);
        return () => window.clearTimeout(t);
      }
      // Controls already seen — enable coach after a short beat.
      const t = window.setTimeout(() => setTipsReady(true), 800);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      if (districtDropDone.current) return;
      districtDropDone.current = true;
      markDistrictDropSeen();
      cutsceneRef.current = true;
      setActiveCutscene(DISTRICT_DROP_CUTSCENE);
      if (document.pointerLockElement) document.exitPointerLock();
    }, 900);
    return () => window.clearTimeout(t);
  }, []);

  // Enable guided tips after controls card closes (or if already dismissed).
  useEffect(() => {
    if (controlsOpen) return;
    if (!districtDropDone.current) return;
    if (activeCutscene) return;
    if (hasSeenControlsCard() || tipsReady) {
      const t = window.setTimeout(() => setTipsReady(true), 400);
      return () => window.clearTimeout(t);
    }
  }, [controlsOpen, activeCutscene, tipsReady]);

  // Poll world signals to auto-complete coach tips.
  useEffect(() => {
    if (!tipsReady) return;
    const id = window.setInterval(() => {
      const pos = playerPosRef.current;
      if (!movedFarRef.current) {
        const d = pos.distanceToSquared(spawnOrigin.current);
        if (d > 36) movedFarRef.current = true; // ~6m
      }
      const harvested =
        (useGameStore.getState().boardCounters.harvests || 0) > 0;
      setTipsState((prev) => {
        if (prev.dismissed || prev.finished) return prev;
        const next = autoCompleteFromSignals(prev, {
          pointerLocked: Boolean(document.pointerLockElement),
          movedFar: movedFarRef.current,
          talked: hasTalked || talkCount > 0,
          harvested,
          tookJob: tookJobRef.current || Boolean(aiContract),
          openedQuest: openedQuestRef.current,
          openedSkills: openedSkillsRef.current,
        });
        if (
          next.completed.length === prev.completed.length &&
          next.finished === prev.finished
        ) {
          return prev;
        }
        return next;
      });
    }, 400);
    return () => window.clearInterval(id);
  }, [tipsReady, hasTalked, talkCount, aiContract]);

  const pushFeed = useCallback((text: string, tone?: KillFeedEntry['tone']) => {
    setKillFeed((prev) =>
      [
        ...prev.slice(-12),
        {
          id: crypto.randomUUID(),
          text,
          at: Date.now(),
          tone,
        },
      ].slice(-12)
    );
  }, []);

  // Kill feed when session kills tick.
  useEffect(() => {
    const k = gameStore.sessionStats.totalKills;
    if (k > prevKills.current && k > 0) {
      pushFeed(`+kill · total ${k}`, 'kill');
      // Bonus XP while a world event is live.
      const mult = eventRewardMult(worldEventRef.current, Date.now());
      if (mult > 1) {
        const bonus = Math.round(10 * (mult - 1));
        if (bonus > 0) {
          useGameStore.getState().gainXp('contract', bonus);
          pushFeed(`event bonus · +${bonus} xp (x${mult})`, 'loot');
        }
      }
    }
  }, [gameStore.sessionStats.totalKills, pushFeed]);

  // Auto-claim street chain when cumulative kills clear the active step.
  useEffect(() => {
    const counters = {
      ...emptyCounters(),
      totalKills: gameStore.sessionStats.totalKills,
      huntKills: gameStore.sessionStats.huntKills,
    };
    const result = advanceChain(chainIndex, counters);
    if (!result.claimed) return;
    setChainIndex(result.index);
    const s = useGameStore.getState();
    s.updateStats({ money: s.playerStats.money + result.claimed.rewardMoney });
    s.gainXp('contract', result.claimed.rewardXp);
    pushFeed(
      `chain · ${result.claimed.title} +$${result.claimed.rewardMoney}`,
      'loot'
    );
    gameAudio.play('cash', 0.28);
  }, [gameStore.sessionStats.totalKills, chainIndex, pushFeed]);

  // Territory capture tick ~4Hz
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      if (now - lastTerritoryTick.current < 200) return;
      const dt = Math.min(
        0.5,
        (now - (lastTerritoryTick.current || now - 250)) / 1000
      );
      lastTerritoryTick.current = now;
      const s = useGameStore.getState();
      if (s.playerStats.health <= 0) return;
      const res = tickTerritory(
        s.territory,
        s.factionId,
        playerPosRef.current.x,
        playerPosRef.current.z,
        dt
      );
      if (res.state !== s.territory) s.setTerritory(res.state);
      const zoneFlipped = Boolean(res.event);
      if (res.event) pushFeed(res.event, 'territory');
      if (res.standingDelta) {
        s.adjustFactionStanding(res.standingDelta.id, res.standingDelta.delta);
      }

      // Advance dynamic world-event machine off the same tick.
      const control = res.state.control;
      const counts: Record<string, number> = {};
      let dominant = s.factionId;
      let best = 0;
      for (const owner of Object.values(control)) {
        if (!owner || owner === 'null') continue;
        counts[owner] = (counts[owner] || 0) + 1;
        if (counts[owner] > best) {
          best = counts[owner];
          dominant = owner;
        }
      }
      const trans = advanceWorldEvents(worldEventRef.current, {
        now,
        totalKills: s.sessionStats.totalKills,
        pvpKills: s.sessionStats.pvpKills,
        bossKills: s.sessionStats.bossKills,
        moneyEarned: s.sessionStats.totalMoneyEarned,
        zoneFlipped,
        dominantFaction: dominant,
      });
      if (trans.state !== worldEventRef.current) {
        worldEventRef.current = trans.state;
        setActiveWorldEvent(trans.state.active);
      }
      if (trans.started) {
        pushFeed(
          `${trans.started.title} · ${trans.started.blurb}`,
          trans.started.tone
        );
        gameAudio.play('siren', 0.18);
      }
      if (trans.ended) {
        pushFeed(`${trans.ended.title} ended`, 'system');
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [pushFeed]);

  // Periodic board sync (money earned etc.)
  useEffect(() => {
    const id = window.setInterval(() => {
      useGameStore.getState().noteBoardEvent('money');
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  // First blood one-shot — delay so hitstop / loot / +$ read before letterbox.
  useEffect(() => {
    const k = gameStore.sessionStats.totalKills;
    if (k <= 0 || firstBloodDone.current || !districtDropDone.current) return;
    firstBloodDone.current = true;
    const id = window.setTimeout(() => {
      if (!cutsceneRef.current) {
        cutsceneRef.current = true;
        setActiveCutscene(FIRST_BLOOD_CUTSCENE);
        if (document.pointerLockElement) document.exitPointerLock();
      }
    }, 1100);
    return () => window.clearTimeout(id);
  }, [gameStore.sessionStats.totalKills]);

  // Pass welcome when subscription flips on.
  useEffect(() => {
    const on = passIsLive(gameStore.pass);
    if (on && !prevPassActive.current && districtDropDone.current) {
      if (!cutsceneRef.current) {
        cutsceneRef.current = true;
        setActiveCutscene(PASS_WELCOME_CUTSCENE);
        if (document.pointerLockElement) document.exitPointerLock();
      }
    }
    prevPassActive.current = on;
  }, [gameStore.pass]);

  // Zone enter splash titles (after district drop cinematic).
  useEffect(() => {
    if (!districtDropDone.current) return;
    if (!zoneLabel || zoneLabel === lastZoneSplash.current) return;
    if (cutsceneRef.current) return;
    lastZoneSplash.current = zoneLabel;
    const zone = WORLD_ZONES.find((z) => z.label === zoneLabel);
    setZoneSplash({
      title: zoneLabel,
      sub:
        zone?.tagline ??
        (gameStore.pvpEnabled || zoneLabel.toLowerCase().includes('pvp')
          ? 'open world · pvp live'
          : 'open world · district'),
    });
    gameAudio.play('stinger', 0.28);
  }, [zoneLabel, gameStore.pvpEnabled]);

  // Siren pulse when heat escalates.
  useEffect(() => {
    const w = gameStore.playerStats.wanted;
    if (w > prevWanted.current) gameAudio.play('siren', 0.25);
    prevWanted.current = w;
  }, [gameStore.playerStats.wanted]);

  // Apply the death money-penalty exactly once per death (loss aversion).
  useEffect(() => {
    if (!isDead) {
      deathHandled.current = false;
      return;
    }
    if (deathHandled.current) return;
    deathHandled.current = true;
    gameAudio.play('death', 0.5);
    const s = useGameStore.getState();
    const lost = Math.round(s.playerStats.money * DEATH_LOSS_FRACTION);
    setDeathPenalty(lost);
    if (lost > 0) s.updateStats({ money: s.playerStats.money - lost });
    if (!cutsceneRef.current) {
      cutsceneRef.current = true;
      setActiveCutscene(deathCutscene(lost));
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }, [isDead]);

  // Heat cools off — skill "Ghost Walk" accelerates decay.
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = useGameStore.getState();
      const w = s.playerStats.wanted;
      if (w > 0 && s.playerStats.health > 0) {
        const decay = s.getModifiers().wantedDecay;
        // Base 1 star / 30s; higher decay rolls chance for extra star.
        let drop = 1;
        if (decay > 1.2 && Math.random() < decay - 1) drop = 2;
        s.updateStats({ wanted: Math.max(0, w - drop) });
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  // One-shot cash + kill-feed when a street contract first completes (never during render).
  useEffect(() => {
    const s = useGameStore.getState();
    const hasWeapon =
      s.currentWeaponId !== STARTER_WEAPON_ID || s.inventory.length > 0;
    const street = buildStreetObjectives({
      talked: hasTalked,
      kills: s.sessionStats.totalKills,
      money: s.playerStats.money,
      reputation: s.playerStats.reputation,
      hasWeapon,
      combatSkill: s.playerStats.skills.combat,
      wanted: s.playerStats.wanted,
      factionJoined: s.factionId !== 'null',
    });
    const newlyDone = newlyCompletedObjectives(
      street,
      rewardedObjectives.current
    );
    if (newlyDone.length === 0) return;
    let bonus = 0;
    for (const o of newlyDone) {
      rewardedObjectives.current.add(o.id);
      bonus += o.reward;
      s.addAction(`contract_${o.id}`);
      pushFeed(formatContractPayout(o.label, o.reward), 'loot');
      gameAudio.play('market', 0.25);
    }
    if (bonus > 0) {
      s.updateStats({ money: s.playerStats.money + bonus });
    }
  }, [
    hasTalked,
    gameStore.sessionStats.totalKills,
    gameStore.playerStats.money,
    gameStore.playerStats.reputation,
    gameStore.playerStats.skills.combat,
    gameStore.currentWeaponId,
    gameStore.inventory,
    pushFeed,
  ]);

  // Soft Pass CTA once talk + kill are done and Pass is inactive (session ref only).
  useEffect(() => {
    if (
      !shouldNudgePass({
        talkedDone: hasTalked,
        killDone: gameStore.sessionStats.totalKills >= 1,
        passActive: passIsLive(gameStore.pass),
        alreadyNudged: passNudgedRef.current,
      })
    ) {
      return;
    }
    passNudgedRef.current = true;
    setPassNudgeOpen(true);
  }, [hasTalked, gameStore.sessionStats.totalKills, gameStore.pass]);

  // Closing a panel by mouse must restore aim without another keypress.
  // ControlsCard is informational only — it must not freeze WASD on first drop.
  const blocked = Boolean(
    dialogueNpc ||
    marketOpen ||
    economyOpen ||
    socialOpen ||
    skillsOpen ||
    passOpen ||
    questOpen ||
    leaderboardOpen ||
    activeCutscene ||
    pendingBrief ||
    shopOpen ||
    safehouseOpen ||
    gfxOpen ||
    aiPanelOpen ||
    isDead
  );
  React.useLayoutEffect(() => {
    inputGate.set('panels', blocked || isDriving);
    return () => inputGate.set('panels', false);
  }, [blocked, isDriving]);

  useEffect(() => {
    if (blocked || isDriving || !lookActive) return;
    const stop = bindTrigger(
      () => shoot.current(),
      gun.weaponType === 'rifle' ? attackCooldownMs(gun.fireRate) : 0
    );
    const startAim = (event: MouseEvent) => {
      if (
        event.button === 2 &&
        canLook(event.target) &&
        !inputGate.blocked &&
        !['melee', 'throwable', 'consumable'].includes(gun.weaponType)
      ) {
        aiming.current = true;
        if (reticle.current) reticle.current.style.transform = 'scale(0.7)';
      }
    };
    const reset = () => {
      aiming.current = false;
      if (reticle.current) reticle.current.style.transform = '';
    };
    const up = (event: MouseEvent) => {
      if (event.button === 2) reset();
    };
    const context = (event: MouseEvent) => {
      if (canLook(event.target)) event.preventDefault();
    };
    window.addEventListener('mousedown', startAim);
    window.addEventListener('mouseup', up);
    window.addEventListener('blur', reset);
    document.addEventListener('pointerlockchange', reset);
    window.addEventListener('contextmenu', context);
    return () => {
      stop();
      reset();
      window.removeEventListener('mousedown', startAim);
      window.removeEventListener('mouseup', up);
      window.removeEventListener('blur', reset);
      document.removeEventListener('pointerlockchange', reset);
      window.removeEventListener('contextmenu', context);
    };
  }, [blocked, isDriving, lookActive, gun.id, gun.weaponType, gun.fireRate]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      // Graphics settings (always available, even when other panels open — toggle)
      if (e.code === GFX_KEY && !e.repeat) {
        setGfxOpen((v) => {
          const next = !v;
          gfxOpenRef.current = next;
          if (next && document.pointerLockElement) document.exitPointerLock();
          return next;
        });
        gameAudio.play('ui', 0.12);
        return;
      }

      // Shift+1–4 emotes (plain 1–4 is weapon loadout)
      if (!blocked && !e.repeat && isEmoteDigit(e)) {
        const text = EMOTES[e.code];
        if (text) {
          setEmoteText(text);
          pushFeed(
            `${useGameStore.getState().username || 'Runner'}: ${text}`,
            'system'
          );
          gameAudio.play('talk', 0.15);
          if (emoteTimer.current) window.clearTimeout(emoteTimer.current);
          emoteTimer.current = window.setTimeout(
            () => setEmoteText(null),
            2800
          );
        }
        return;
      }

      if (e.code === 'KeyL') {
        setQuestOpen((v) => {
          const next = !v;
          questOpenRef.current = next;
          if (next) openedQuestRef.current = true;
          if (!v && document.pointerLockElement) document.exitPointerLock();
          return next;
        });
        gameAudio.play('ui', 0.12);
        return;
      }

      if (e.code === 'KeyK') {
        setSkillsOpen((v) => {
          const next = !v;
          skillsOpenRef.current = next;
          if (next) openedSkillsRef.current = true;
          if (!v && document.pointerLockElement) document.exitPointerLock();
          return next;
        });
        gameAudio.play('ui', 0.15);
        return;
      }

      // Seasonal leaderboard
      if (e.code === 'KeyY') {
        setLeaderboardOpen((v) => {
          leaderboardOpenRef.current = !v;
          if (!v && document.pointerLockElement) document.exitPointerLock();
          return !v;
        });
        gameAudio.play('ui', 0.14);
        return;
      }

      // Iron Haven Pass ($1.99/wk)
      if (e.code === 'KeyO') {
        setPassOpen((v) => {
          const next = !v;
          passOpenRef.current = next;
          if (next) setPassNudgeOpen(false);
          if (!v && document.pointerLockElement) document.exitPointerLock();
          return next;
        });
        gameAudio.play('ui', 0.15);
        return;
      }

      // Ability hotbar 5–8
      if (
        !blocked &&
        (e.code === 'Digit5' ||
          e.code === 'Digit6' ||
          e.code === 'Digit7' ||
          e.code === 'Digit8')
      ) {
        const slot = parseInt(e.code.replace('Digit', ''), 10) - 5;
        const id = useGameStore.getState().abilityBar[slot];
        if (id) {
          const res = useGameStore.getState().castAbility(id);
          if (res.ok) {
            gameAudio.play('market', 0.25);
            setAbilityFlash(ACTIVE_ABILITIES[id].name);
            window.setTimeout(() => setAbilityFlash(null), 1200);
          } else {
            gameAudio.play('ui', 0.08);
          }
        }
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        setEconomyOpen((v) => {
          economyOpenRef.current = !v;
          if (!v && document.pointerLockElement) document.exitPointerLock();
          return !v;
        });
        gameAudio.play('ui', 0.12);
        return;
      }
      if (e.code === 'KeyB' && !dialogueOpenRef.current) {
        if (marketOpenRef.current) closeMarket();
        else openMarket();
      } else if (e.code === AI_PANEL_KEY && !e.repeat) {
        setAiPanelOpen((v) => !v);
        if (document.pointerLockElement) document.exitPointerLock();
      } else if (e.code === 'KeyU') {
        setSocialOpen((v) => {
          socialOpenRef.current = !v;
          if (!v && document.pointerLockElement) document.exitPointerLock();
          return !v;
        });
      } else if (e.code === 'KeyP' && !e.ctrlKey) {
        const s = useGameStore.getState();
        s.setPvpEnabled(!s.pvpEnabled);
        gameAudio.play('siren', 0.12);
      } else if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey) {
        if (!e.repeat) toggleAudio();
      } else if (e.code === 'KeyN' && !e.ctrlKey && !e.metaKey) {
        if (!e.repeat) setShowMap((v) => !v);
      } else if (e.code === 'KeyJ') {
        void requestAiContract();
      } else if (
        e.code === 'KeyR' &&
        !blocked &&
        !isDead &&
        !drivingRef.current &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        const weapon = useGameStore.getState().getCurrentWeapon();
        if (mags.begin(weapon)) {
          gameAudio.play('reload');
          refreshAmmo();
          reloadTimer.current = window.setTimeout(() => {
            mags.finish(weapon);
            refreshAmmo();
            gameAudio.play('reloadFinish', 0.2);
          }, weapon.reloadTime * 1000);
        }
      } else if (e.code === 'KeyV' && !blocked) {
        harvestApi.current?.();
      } else if (e.code === 'KeyX' && !blocked) {
        castApi.current?.();
      } else if (e.code === 'KeyH' && !blocked) {
        if (useGameStore.getState().useStim()) gameAudio.play('talk', 0.2);
      } else if (e.code === 'KeyF' && !blocked) {
        if (drivingRef.current) vehicleExitApi.current?.();
        else vehicleEnterApi.current?.();
      } else if (e.code === 'BracketLeft' && !blocked) {
        writeMouseSensitivity(readMouseSensitivity() - 0.1);
        gameAudio.play('ui', 0.15);
      } else if (e.code === 'BracketRight' && !blocked) {
        writeMouseSensitivity(readMouseSensitivity() + 0.1);
        gameAudio.play('ui', 0.15);
      } else if (e.code === 'KeyE' && !blocked) {
        if (nearestRef.current) openDialogue(nearestRef.current);
        else if (nearestShopRef.current) {
          setShopOpen(true);
          if (document.pointerLockElement) document.exitPointerLock();
          gameAudio.play('market', 0.15);
        } else if (nearSafehouseRef.current) {
          safehouseOpenRef.current = true;
          setSafehouseOpen(true);
          if (document.pointerLockElement) document.exitPointerLock();
          gameAudio.play('ui', 0.15);
        }
      } else if (e.code === 'Escape' && dialogueOpenRef.current) {
        closeDialogue();
      } else if (e.code === 'Escape' && marketOpenRef.current) {
        closeMarket();
      } else if (e.code === 'Escape' && shopOpen) {
        setShopOpen(false);
      } else if (e.code === 'Escape' && safehouseOpenRef.current) {
        safehouseOpenRef.current = false;
        setSafehouseOpen(false);
      } else if (e.code === 'Escape' && economyOpenRef.current) {
        economyOpenRef.current = false;
        setEconomyOpen(false);
      } else if (e.code === 'Escape' && socialOpenRef.current) {
        socialOpenRef.current = false;
        setSocialOpen(false);
      } else if (e.code === 'Escape' && skillsOpenRef.current) {
        skillsOpenRef.current = false;
        setSkillsOpen(false);
      } else if (e.code === 'Escape' && passOpenRef.current) {
        passOpenRef.current = false;
        setPassOpen(false);
      } else if (e.code === 'Escape' && questOpenRef.current) {
        questOpenRef.current = false;
        setQuestOpen(false);
      } else if (e.code === 'Escape' && leaderboardOpenRef.current) {
        leaderboardOpenRef.current = false;
        setLeaderboardOpen(false);
      } else if (e.code === 'Escape' && gfxOpenRef.current) {
        gfxOpenRef.current = false;
        setGfxOpen(false);
      } else if (e.code === 'Escape' && controlsOpen) {
        setControlsOpen(false);
      } else if (e.code === 'Escape' && aiPanelOpen) {
        setAiPanelOpen(false);
      } else if (
        isDead &&
        !activeCutscene &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        respawn();
      } else if (!blocked && isWeaponDigit(e)) {
        const slot = weaponSlotFromDigit(e.code);
        if (slot != null) {
          const s = useGameStore.getState();
          const pick = slots[slot]?.id;
          if (pick) {
            s.setCurrentWeaponId(pick);
            gameAudio.play('ui', 0.12);
          }
        }
      }
    };

    shoot.current = () => {
      if (inputGate.blocked) return;
      if (!canLook()) return;
      if (useGameStore.getState().playerStats.health <= 0) return;
      const st = useGameStore.getState();
      const weapon = st.getCurrentWeapon();
      if (weapon.weaponType === 'consumable') {
        // One inventory transaction: the hotbar stim and H use the same vial.
        if (st.useStim()) gameAudio.play('ui', 0.2);
        return;
      }
      const combat = st.playerStats.skills.combat;
      const now = Date.now();
      if (now - lastAttack.current < attackCooldownMs(weapon.fireRate)) return;
      if (!mags.fire(weapon)) return;
      refreshAmmo();
      lastAttack.current = now;
      if (gfxTier !== 'safe' && weapon.weaponType !== 'melee') {
        recoilRef.current = {
          ...recoilFor(weapon.weaponType),
          startMs: performance.now(),
        };
      }
      if (weapon.weaponType === 'throwable') {
        const from = originRef.current;
        const wall = clearance(from, aimRef.current, weapon.range);
        const blast = new THREE.Vector3()
          .copy(from)
          .addScaledVector(aimRef.current, wall);
        pushExplosion(blast.x, blast.y, blast.z);
        explosionApi.current?.(blast.x, blast.z, 6, weapon.damage);
        gameAudio.shotWeapon(weapon.weaponType, 0.32);
        return;
      }
      const shot = new Shot(originRef.current, aimRef.current, weapon.range);

      // High-end damage pipeline: weapon → combat skill → passives → buffs → crit
      const mods = st.getModifiers();
      let base = scaleDamage(weapon.damage, combat);
      if (now < st.buffs.damageUntil)
        base = Math.round(base * st.buffs.damageMult);
      const nextHit = st.consumeNextHitMult();
      base = Math.round(base * nextHit);
      const { damage: rolled, crit } = applyCrit(base, mods);
      setLastCrit(crit);
      if (crit) window.setTimeout(() => setLastCrit(false), 400);

      const dmg = rolled;
      playerFireApi.current?.();
      attackApi.current?.(dmg, shot);

      // Boss / hunt with specialized multipliers
      const bossDmg = Math.round(
        dmg *
          mods.bossDamage *
          (now < st.buffs.pvpBossUntil ? st.buffs.pvpBossMult : 1)
      );
      bossAttackApi.current?.(bossDmg, shot);
      huntAttackApi.current?.(Math.round(dmg * mods.huntDamage), shot);
      if (weapon.weaponType !== 'melee') {
        gameAudio.shotWeapon(weapon.weaponType, 0.32);
        gameAudio.play('shell', 0.1);
      }

      // Open-world PvP
      const pos = playerPosRef.current;
      const zone = zoneAt(pos.x, pos.z);
      if (allowsPvp(zone, st.pvpEnabled)) {
        const channel = pvpChannelRef.current;
        if (channel)
          for (const best of otherPlayers) {
            if (best.health <= 0) continue;
            if (zone.kind === 'pve' && !best.pvp && !st.pvpEnabled) continue;
            shot.offer(
              best.position[0],
              best.position[1] + 0.15,
              best.position[2],
              0.62,
              () => {
                const pvpDmg = Math.round(
                  dmg *
                    mods.pvpDamage *
                    (now < st.buffs.pvpBossUntil ? st.buffs.pvpBossMult : 1)
                );
                channel.send({
                  type: 'broadcast',
                  event: 'pvp-hit',
                  payload: {
                    targetId: best.id,
                    damage: pvpDmg,
                    from: st.username,
                  },
                });
                setOtherPlayers((prev) =>
                  prev.map((o) =>
                    o.id === best.id
                      ? { ...o, health: Math.max(0, o.health - pvpDmg) }
                      : o
                  )
                );
                if (best.health - pvpDmg <= 0) {
                  st.registerPvpKill();
                  st.updateStats({
                    money: st.playerStats.money + 150,
                    reputation: st.playerStats.reputation + 3,
                  });
                  gameAudio.play('kill', 0.4);
                }
              }
            );
          }
      }
      const landed = shot.resolve();
      const headshot = landed && shot.headshot;
      if (weapon.weaponType !== 'melee') {
        const from = originRef.current;
        // Render from the right hand, while ballistics follow the centered sight.
        const yaw = playerRotRef.current;
        const muzzle = playerPosRef.current.clone();
        muzzle.y = from.y - 0.32;
        muzzle.x += 0.29 * Math.cos(yaw);
        muzzle.z -= 0.29 * Math.sin(yaw);
        muzzle.addScaledVector(aimRef.current, 0.62);
        if (shot.impactPoint) {
          pushFire(muzzle, shot.impactPoint);
          pushImpact(shot.impactPoint, true);
          pushDamage(
            shot.impactPoint,
            headshot ? Math.round(dmg * 2) : dmg,
            crit
          );
        } else {
          const wall = clearance(from, aimRef.current, weapon.range);
          const end = new THREE.Vector3()
            .copy(from)
            .addScaledVector(aimRef.current, wall);
          pushFire(muzzle, end);
          if (wall < weapon.range) pushImpact(end, false);
        }
      }
      if (headshot) gameAudio.play('headshot', 0.5);
      else if (landed) gameAudio.play('hit', crit ? 0.35 : 0.22);

      reticle.current?.animate(
        [
          {
            transform: headshot ? 'scale(2.1)' : 'scale(1.7)',
            color: headshot ? '#ffd24a' : landed ? '#ff533b' : '#ffd595',
          },
          { transform: 'scale(1)', color: '#fff' },
        ],
        { duration: headshot ? 260 : 220 }
      );
      if (landed) {
        // Hard confirm: scale kick + linger — gold on headshot.
        hitmarker.current?.animate(
          [
            {
              opacity: 1,
              transform: 'scale(1.55)',
              color: headshot ? '#ffd24a' : '#ffffff',
            },
            {
              opacity: 0,
              transform: 'scale(1)',
              color: headshot ? '#ffd24a' : '#ffffff',
            },
          ],
          {
            duration: headshot ? 200 : 160,
            easing: 'cubic-bezier(0.2,0.9,0.2,1)',
          }
        );
      }
    };

    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('keydown', handleKey);
      shoot.current = () => {};
    };
    // Every piece of state the handlers read must be a dep — otherwise the
    // listeners keep a stale snapshot (e.g. controlsOpen stuck true blocked
    // firing forever after the controls card closed).
  }, [
    gfxTier,
    blocked,
    toggleAudio,
    mags,
    slots,
    aiPanelOpen,
    shopOpen,
    otherPlayers,
    controlsOpen,
    pendingBrief,
    isDead,
    activeCutscene,
  ]);

  return (
    <div className="w-full h-screen bg-black relative">
      <KeyboardControls map={KEYBOARD_MAP}>
        <Canvas
          shadows={!lightweight}
          dpr={gfx.dpr}
          camera={{ position: [0, 5, 10], fov: 75 }}
          gl={{
            // MSAA off: SMAA in the post chain handles edges for a fraction
            // of the cost and works with the offscreen composer buffers.
            antialias: false,
            powerPreference: 'high-performance',
            alpha: false,
          }}
          onCreated={({ gl }) => {
            // Filmic tone mapping + a touch of exposure so bloom highlights
            // roll off cinematically instead of clipping to flat white.
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.15;
          }}
        >
          <color attach="background" args={['#07070a']} />
          {/* Exponential fog reads denser near the horizon than linear fog,
              giving the neon haze a proper Blade Runner falloff. */}
          <fogExp2 attach="fog" args={['#0a0812', 0.014]} />

          <ambientLight intensity={0.18} color="#3a3550" />
          <directionalLight
            position={[50, 60, 25]}
            intensity={0.6}
            color="#cccfd4"
            castShadow={!lightweight}
            shadow-mapSize-width={gfx.shadowMapSize}
            shadow-mapSize-height={gfx.shadowMapSize}
            shadow-camera-far={100}
            shadow-camera-left={-50}
            shadow-camera-right={50}
            shadow-camera-top={50}
            shadow-camera-bottom={-50}
          />
          <directionalLight
            position={[-30, 30, -40]}
            intensity={0.18}
            color="#c03a30"
          />

          <Suspense fallback={null}>
            {/* Real image-based lighting from a CC0 night HDRI (Poly Haven),
                served locally from /public so there's no runtime CDN call.
                Lights ambient + metallic reflections; the neon colour pop
                comes from the emissive signs, point lights and bloom. */}
            <Environment
              files="/hdri/night_1k.hdr"
              resolution={256}
              background={false}
            />

            {/* Floating embers / ash — count scales with graphics tier. */}
            <Sparkles
              count={Math.max(12, Math.round(120 * vfxDensityForTier(gfxTier)))}
              scale={[140, 24, 140]}
              position={[0, 10, 0]}
              size={3}
              speed={0.28}
              opacity={0.5}
              color="#ffb066"
            />

            <Spire />
            <FogByZone playerPosRef={playerPosRef} />
            <NeonSigns />
            {gfxTier !== 'safe' && <StreetAtmosphere />}
            <LootBeacons />

            <MMOWorld light={lightweight} />

            {/* Sprite atmosphere: rain, steam vents, crowd silhouettes,
                patrol drones. */}
            {gfxTier !== 'safe' && <AmbientVFX playerPosRef={playerPosRef} />}
            {gfxTier !== 'safe' && <CombatFeedback />}

            {/* Rapier world: kinematic player capsule vs fixed ground +
                building cuboids. timeStep="vary" keeps physics in lockstep
                with useFrame so onUpdate/broadcast cadence is unchanged. */}
            <Physics timeStep="vary" gravity={[0, -25, 0]} colliders={false}>
              <StaticWorldColliders />
              <MMOPlayer
                key={spawnKey}
                aiming={aiming}
                pitchRef={pitchRef}
                playerId={playerId}
                onLook={setLookActive}
                onUpdate={handlePlayerUpdate}
                flashApi={playerFlashApi}
                fireApi={playerFireApi}
                lookApi={lookApi}
                warpApi={warpApi}
                staminaRef={staminaRef}
                speedOutRef={playerSpeedRef}
                tint={gameStore.character.appearance.tint}
                accent={gameStore.character.appearance.accent}
                accent2={gameStore.character.appearance.accent2}
                skinTone={gameStore.character.appearance.skinTone}
                gear={gameStore.character.appearance.gear}
                archetype={gameStore.character.archetype}
                bodyScale={gameStore.character.appearance.bodyScale}
                parts={equippedParts}
                drivingRef={drivingRef}
                externalPosRef={playerPosRef}
                deadRef={deadRef}
              />
            </Physics>

            <NPCManager
              playerPosRef={playerPosRef}
              onNearest={handleNearest}
              attackApi={attackApi}
              explosionApi={explosionApi}
              blipsRef={npcBlipsRef}
              bridge={ebaifClient ?? undefined}
              rosterRef={npcRosterRef}
            />

            <HarvestNodes
              playerPosRef={playerPosRef}
              nearestRef={nearestHarvestRef}
              onNearest={setNearestHarvest}
              harvestApi={harvestApi}
            />

            <VehicleLayer
              playerPosRef={playerPosRef}
              playerRotRef={playerRotRef}
              vehicleState={vehicleState}
              nearestVehicleRef={nearestVehicleRef}
              onNearest={setNearestVehicle}
              enterApi={vehicleEnterApi}
              exitApi={vehicleExitApi}
              drivingRef={drivingRef}
              onDriverUpdate={handlePlayerUpdate}
              onDrivingChange={setIsDriving}
            />

            <ShopLayer
              playerPosRef={playerPosRef}
              nearestRef={nearestShopRef}
              onNearest={setNearestShop}
            />

            <SafehouseLayer
              playerPosRef={playerPosRef}
              nearRef={nearSafehouseRef}
              onNear={setNearSafehouse}
            />

            <FishingLayer
              playerPosRef={playerPosRef}
              nearestRef={nearestFishRef}
              onNearest={setNearestFish}
              castApi={castApi}
              fishingRef={fishingRef}
            />

            <BossLayer
              playerPosRef={playerPosRef}
              bossAttackApi={bossAttackApi}
              bossAliveRef={bossAliveRef}
              bossInfoRef={bossInfoRef}
            />

            <HuntLayer
              playerPosRef={playerPosRef}
              huntAttackApi={huntAttackApi}
              rosterRef={preyRosterRef}
            />

            {otherPlayers.map((player) => (
              <RemotePlayer key={player.id} player={player} />
            ))}

            {otherPlayers.length === 0 && <GhostLayer />}

            <ThirdPersonCamera
              targetRef={playerPosRef}
              rotationRef={playerRotRef}
              aiming={aiming}
              pitchRef={pitchRef}
              aimRef={aimRef}
              originRef={originRef}
              shakeRef={cameraShake}
              recoilRef={recoilRef}
              speedRef={playerSpeedRef}
            />

            {/* Compile every shader / upload every texture during the load
                gate instead of hitching on first sight. */}
            {!lightweight && <Preload all />}
          </Suspense>

          {/* Post stack is tiered (balanced by default — no SSAO). Each
              WebGL context loss steps the tier down and remounts the composer
              so a TDR doesn't leave a black canvas forever. */}
          {gfx.postEnabled && (
            <ContextLossGuard onDegrade={onGfxDegrade}>
              <EffectComposer
                multisampling={0}
                enableNormalPass={gfx.normalPass}
              >
                {gfx.ssao ? (
                  <SSAO
                    blendFunction={BlendFunction.MULTIPLY}
                    samples={8}
                    radius={0.08}
                    intensity={14}
                    luminanceInfluence={0.55}
                    worldDistanceThreshold={24}
                    worldDistanceFalloff={4}
                    worldProximityThreshold={0.4}
                    worldProximityFalloff={0.2}
                  />
                ) : (
                  <></>
                )}
                {gfx.bloom ? (
                  <Bloom
                    intensity={gfx.tier === 'performance' ? 0.55 : 0.85}
                    luminanceThreshold={0.25}
                    luminanceSmoothing={0.9}
                    mipmapBlur={gfx.tier !== 'performance'}
                    radius={gfx.tier === 'performance' ? 0.45 : 0.65}
                    kernelSize={
                      gfx.bloomKernel === 'large'
                        ? KernelSize.LARGE
                        : gfx.bloomKernel === 'medium'
                          ? KernelSize.MEDIUM
                          : KernelSize.SMALL
                    }
                  />
                ) : (
                  <></>
                )}
                {gfx.chromatic ? (
                  <ChromaticAberration
                    offset={CA_OFFSET}
                    radialModulation
                    modulationOffset={0.5}
                  />
                ) : (
                  <></>
                )}
                {gfx.noise ? (
                  <Noise premultiply blendFunction={BlendFunction.SCREEN} />
                ) : (
                  <></>
                )}
                {gfx.vignette ? (
                  <Vignette offset={0.3} darkness={0.75} eskil={false} />
                ) : (
                  <></>
                )}
                {gfx.smaa ? <SMAA /> : <></>}
              </EffectComposer>
            </ContextLossGuard>
          )}
          {/* Still listen for context loss when post is fully off (safe tier)
              so further losses get breadcrumbed / logged. */}
          {!gfx.postEnabled && (
            <ContextLossGuard onDegrade={onGfxDegrade}>{null}</ContextLossGuard>
          )}
        </Canvas>
      </KeyboardControls>

      <LoadingScreen />
      {!isDead && !isDriving && !controlsOpen && !activeCutscene && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-white">
          <div ref={reticle} data-reticle className="text-cyan-200">
            <svg
              width="38"
              height="38"
              viewBox="0 0 38 38"
              fill="none"
              strokeLinecap="round"
            >
              <path
                d="M3 19h9m14 0h9M19 3v9m0 14v9"
                stroke="black"
                strokeWidth="5"
              />
              <path
                d="M3 19h9m14 0h9M19 3v9m0 14v9"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <circle
                cx="19"
                cy="19"
                r="2.6"
                stroke="black"
                strokeWidth="1.5"
                fill="white"
              />
            </svg>
          </div>
          <div
            ref={hitmarker}
            className="absolute opacity-0 drop-shadow-[0_0_6px_rgba(255,80,60,0.85)]"
          >
            <svg
              width="36"
              height="36"
              viewBox="0 0 36 36"
              stroke="currentColor"
              strokeWidth="2.75"
              strokeLinecap="square"
            >
              <path d="M7 7l6 6M29 7l-6 6M7 29l6-6M29 29l-6-6" />
            </svg>
          </div>
          {/* Ammo lives in the dignity HUD (bottom-right). */}
        </div>
      )}

      <AtmosphereOverlay />

      {/* One connection chip — never ONLINE and OFFLINE·GHOSTS together */}
      {!lookActive && (
        <div className="absolute top-16 left-1/2 z-20 -translate-x-1/2 font-mono">
          <div className="border border-[#222428] bg-black/70 px-3 py-1 text-[10px] uppercase tracking-[0.22em] text-neutral-400">
            {SUPABASE_CONFIGURED && !isSupabaseRuntimeOffline()
              ? `${otherPlayers.length + 1} online`
              : 'offline · ghosts'}
          </div>
        </div>
      )}

      <MMOHUD
        compact
        showMap={showMap}
        muted={muted}
        toggleAudio={toggleAudio}
        scoreOn={scoreOn}
        toggleScore={() => {
          if (!scoreOn) void music.unlock();
          setScoreOn(!scoreOn);
        }}
        health={gameStore.playerStats.health}
        stamina={staminaRef.current}
        mana={100}
        level={
          gameStore.playerStats.level ||
          levelFromXp(gameStore.playerStats.xp || 0).level
        }
        experience={levelFromXp(gameStore.playerStats.xp || 0).xpIntoLevel}
        maxExperience={levelFromXp(gameStore.playerStats.xp || 0).xpForLevel}
        money={gameStore.playerStats.money}
        reputation={gameStore.playerStats.reputation}
        wanted={gameStore.playerStats.wanted}
        heat={heat}
        kills={gameStore.sessionStats.totalKills}
        weaponName={gameStore.getCurrentWeapon().name}
        ammoLabel={
          gun.maxAmmo > 0 && gun.weaponType !== 'consumable'
            ? mags.reloading === gun.id
              ? 'RELOADING'
              : mags.count(gun)
                ? `${mags.count(gun)} / ${gun.maxAmmo}`
                : 'R · RELOAD'
            : null
        }
        weaponDamage={scaleDamage(
          gameStore.getCurrentWeapon().damage,
          gameStore.playerStats.skills.combat
        )}
        objectives={[
          ...(chainJobAt(chainIndex, {
            ...emptyCounters(),
            totalKills: gameStore.sessionStats.totalKills,
          })
            ? [
                {
                  id: 'street-chain',
                  label: (() => {
                    const job = chainJobAt(chainIndex, {
                      ...emptyCounters(),
                      totalKills: gameStore.sessionStats.totalKills,
                    });
                    return job
                      ? `${job.title} (${job.progress}/${job.target})`
                      : 'Street chain';
                  })(),
                  done: false,
                },
              ]
            : []),
          ...buildStreetObjectives({
            talked: hasTalked,
            kills: gameStore.sessionStats.totalKills,
            money: gameStore.playerStats.money,
            reputation: gameStore.playerStats.reputation,
            hasWeapon:
              gameStore.currentWeaponId !== STARTER_WEAPON_ID ||
              gameStore.inventory.length > 0,
            combatSkill: gameStore.playerStats.skills.combat,
            wanted: gameStore.playerStats.wanted,
            factionJoined: gameStore.factionId !== 'null',
          }),
          ...(aiContract
            ? [
                (() => {
                  const p = contractProgress(aiContract, {
                    kills: gameStore.sessionStats.totalKills,
                    money: gameStore.playerStats.money,
                    talks: talkCount,
                    reputation: gameStore.playerStats.reputation,
                    wanted: gameStore.playerStats.wanted,
                  });
                  const tally =
                    aiContract.goal.kind === 'clear_heat'
                      ? p.done
                        ? 'clear'
                        : `heat ${p.current}`
                      : `${p.current}/${p.target}`;
                  return {
                    id: aiContract.id,
                    label: `${aiContract.title}: ${p.label} (${tally}) · $${aiContract.reward}`,
                    done: p.done,
                  };
                })(),
              ]
            : []),
        ]}
        playerPosRef={playerPosRef}
        playerRotRef={playerRotRef}
        otherPlayers={otherPlayers}
        staminaRef={staminaRef}
        npcBlipsRef={npcBlipsRef}
      />

      <MMOChat
        username={gameStore.username}
        playerId={gameStore.playerId || playerId}
        playerPosRef={playerPosRef}
        nearbyPlayers={otherPlayers.map((p) => ({
          id: p.id,
          username: p.username,
          position: p.position,
        }))}
      />

      {/* Single prompt stack — clears hotbar / chat collision. */}
      {!dialogueNpc &&
        !shopOpen &&
        !safehouseOpen &&
        !marketOpen &&
        !isDead &&
        !activeCutscene &&
        !controlsOpen && (
          <InteractPrompt
            items={[
              ...(isDriving
                ? [
                    {
                      id: 'drive',
                      keyLabel: 'f',
                      text: 'exit vehicle',
                    },
                  ]
                : []),
              ...(!isDriving && nearestNpc
                ? [
                    {
                      id: 'npc',
                      keyLabel: 'e',
                      text: `talk · ${nearestNpc.name}`,
                    },
                  ]
                : []),
              ...(!isDriving && nearestShop
                ? [
                    {
                      id: 'shop',
                      keyLabel: 'e',
                      text: `shop · ${nearestShop.name}`,
                    },
                  ]
                : []),
              ...(!isDriving && !nearestNpc && !nearestShop && nearSafehouse
                ? [
                    {
                      id: 'safehouse',
                      keyLabel: 'e',
                      text: `enter · ${SAFEHOUSE.name}`,
                    },
                  ]
                : []),
              ...(!isDriving && nearestHarvest
                ? [
                    {
                      id: 'harvest',
                      keyLabel: 'v',
                      text: `harvest · ${nearestHarvest.label}`,
                    },
                  ]
                : []),
              ...(!isDriving && nearestVehicle
                ? [
                    {
                      id: 'vehicle',
                      keyLabel: 'f',
                      text: `enter · ${nearestVehicle.label}`,
                    },
                  ]
                : []),
              ...(!isDriving && nearestFish
                ? [
                    {
                      id: 'fish',
                      keyLabel: 'c',
                      text: isFishing
                        ? 'fishing…'
                        : `cast · ${nearestFish.label}`,
                    },
                  ]
                : []),
            ].slice(0, 3)}
          />
        )}

      {dialogueNpc && (
        <DialogueOverlay
          npc={dialogueNpc}
          stats={{
            x: playerPosRef.current.x,
            z: playerPosRef.current.z,
            wanted: gameStore.playerStats.wanted,
            reputation: gameStore.playerStats.reputation,
            kills: gameStore.playerStats.policeKillCount,
            factionId: gameStore.factionId,
          }}
          money={gameStore.playerStats.money}
          onChoose={handleChoose}
          onClose={closeDialogue}
        />
      )}

      {marketOpen && !isDead && <BlackMarket onClose={closeMarket} />}

      {economyOpen && !isDead && (
        <EconomyPanel
          onClose={() => {
            economyOpenRef.current = false;
            setEconomyOpen(false);
          }}
        />
      )}

      {socialOpen && (
        <SocialPanel
          onClose={() => {
            socialOpenRef.current = false;
            setSocialOpen(false);
          }}
          onFactionJoined={handleFactionJoined}
        />
      )}

      {questOpen && (
        <QuestLogPanel
          activeContract={aiContract}
          talkCount={talkCount}
          onClose={() => {
            questOpenRef.current = false;
            setQuestOpen(false);
          }}
        />
      )}

      {controlsOpen && (
        <ControlsCard
          onClose={() => {
            setControlsOpen(false);
            setTipsReady(true);
            // The card blocks input — restart the grace clock so the player
            // gets the full protection window once they can actually move.
            grantSpawnProtection();
          }}
        />
      )}

      {(() => {
        const tip = currentTip(tipsState);
        if (!tip || !tipsReady) return null;
        const hideCoach =
          lookActive ||
          Boolean(activeCutscene) ||
          controlsOpen ||
          skillsOpen ||
          passOpen ||
          questOpen ||
          leaderboardOpen ||
          socialOpen ||
          economyOpen ||
          marketOpen ||
          shopOpen ||
          safehouseOpen ||
          Boolean(dialogueNpc) ||
          Boolean(pendingBrief) ||
          isDead;
        return (
          <GuidedTips
            tip={tip}
            state={tipsState}
            onComplete={completeTip}
            onSkipTour={skipTipTour}
            hidden={hideCoach}
          />
        );
      })()}

      <KillFeed entries={killFeed} />

      <SessionRecoveryToast />
      {/* ActiveObjectiveBar retired: MMOHUD already owns the single at-rest objective line. */}
      <WantedHintBar wanted={gameStore.playerStats.wanted} />
      <ClickToResume
        visible={
          !lookActive &&
          !isDead &&
          !activeCutscene &&
          !controlsOpen &&
          !marketOpen &&
          !shopOpen &&
          !safehouseOpen &&
          !dialogueNpc &&
          !pendingBrief &&
          !gfxOpen &&
          !questOpen &&
          !skillsOpen &&
          !passOpen &&
          !socialOpen &&
          !economyOpen &&
          !aiPanelOpen
        }
        reason={
          gameAudio.isUnlocked() ? 'mouse free' : 'click for look + sound'
        }
      />
      <AudioUnlockBanner
        needsUnlock={audioNeedsUnlock && !isDead}
        onUnlock={() => setAudioNeedsUnlock(false)}
      />
      <EmoteBubble text={emoteText} visible={Boolean(emoteText)} />
      <PersistentControlsStrip
        pinned={controlsPinned}
        onTogglePin={setControlsPinned}
        hidden={
          Boolean(activeCutscene) ||
          controlsOpen ||
          isDead ||
          (lookActive && !controlsPinned) ||
          (!controlsPinned && !helpDismissed)
        }
      />
      <GraphicsSettingsPanel
        open={gfxOpen}
        tier={gfxTier}
        onTier={setGfxTier}
        onClose={() => {
          gfxOpenRef.current = false;
          setGfxOpen(false);
        }}
      />
      <DailyBoardSplashGate
        ready={
          tipsReady &&
          !lookActive &&
          !controlsOpen &&
          !activeCutscene &&
          !isDead
        }
        board={gameStore.dailyBoard}
        onOpenLog={() => {
          questOpenRef.current = true;
          setQuestOpen(true);
          if (document.pointerLockElement) document.exitPointerLock();
        }}
      />

      {activeWorldEvent && (
        <WorldEventBanner
          event={WORLD_EVENTS[activeWorldEvent.kind]}
          startedAt={activeWorldEvent.startedAt}
          endsAt={activeWorldEvent.endsAt}
          hidden={
            skillsOpen ||
            passOpen ||
            questOpen ||
            leaderboardOpen ||
            socialOpen ||
            economyOpen ||
            Boolean(activeCutscene)
          }
        />
      )}

      {skillsOpen && (
        <SkillTreePanel
          onClose={() => {
            skillsOpenRef.current = false;
            setSkillsOpen(false);
          }}
        />
      )}

      {passOpen && (
        <PassPanel
          onClose={() => {
            passOpenRef.current = false;
            setPassOpen(false);
          }}
        />
      )}

      {leaderboardOpen && (
        <LeaderboardPanel
          onClose={() => {
            leaderboardOpenRef.current = false;
            setLeaderboardOpen(false);
          }}
        />
      )}

      {pendingBrief && (
        <MissionBriefing
          contract={pendingBrief}
          onAccept={acceptBrief}
          onDecline={declineBrief}
          accent={
            gameStore.factionId !== 'null'
              ? getFaction(gameStore.factionId).color
              : '#c03a30'
          }
          sourceLabel={
            gameStore.factionId !== 'null'
              ? getFaction(gameStore.factionId).name
              : 'street handler'
          }
        />
      )}

      {activeCutscene && (
        <CutscenePlayer
          script={activeCutscene}
          callsign={gameStore.username}
          compact
          zIndex={55}
          onComplete={() => {
            const was = activeCutscene.id;
            cutsceneRef.current = false;
            setActiveCutscene(null);
            // Cutscenes freeze the player; re-arm spawn grace on exit so the
            // 8s window counts from when control returns, not from mount.
            grantSpawnProtection();
            if (was === 'district_drop') {
              setZoneSplash({
                title: zoneLabel || 'Open Streets',
                sub: 'district online',
              });
              if (!hasSeenControlsCard()) setControlsOpen(true);
              else setTipsReady(true);
            }
            if (was === 'faction_join' && gameStore.factionId !== 'null') {
              const f = getFaction(gameStore.factionId);
              const enemyHint =
                f.enemies.length > 0
                  ? `${getFaction(f.enemies[0]).name} will notice`
                  : 'no colors left to offend';
              setZoneSplash({
                title: f.name,
                sub: `you wear these colors · ${enemyHint}`,
              });
              pushFeed(`joined ${f.name} — ${enemyHint}`, 'territory');
            }
          }}
        />
      )}

      {zoneSplash && !activeCutscene && !controlsOpen && (
        <LocationTitle
          title={zoneSplash.title}
          subtitle={zoneSplash.sub}
          onDone={clearZoneSplash}
        />
      )}

      {shopOpen && nearestShop && (
        <ShopUI shop={nearestShop} onClose={() => setShopOpen(false)} />
      )}

      {safehouseOpen && !isDead && (
        <SafehousePanel
          onClose={() => {
            safehouseOpenRef.current = false;
            setSafehouseOpen(false);
          }}
        />
      )}

      <AIConfigPanel
        isOpen={aiPanelOpen}
        onClose={() => setAiPanelOpen(false)}
        onConfigChange={() => setAiReady(llmClient.isConfigured())}
      />

      {aiContract &&
        !activeCutscene &&
        (() => {
          const p = contractProgress(aiContract, {
            kills: gameStore.sessionStats.totalKills,
            money: gameStore.playerStats.money,
            talks: talkCount,
            reputation: gameStore.playerStats.reputation,
            wanted: gameStore.playerStats.wanted,
          });
          const pct =
            p.target > 0
              ? Math.min(100, Math.round((p.current / p.target) * 100))
              : p.done
                ? 100
                : 0;
          return (
            <div className="absolute bottom-[13.5rem] right-4 z-20 w-64 max-w-[40vw] font-mono border border-[#222428] bg-black/80 backdrop-blur-sm p-3 text-[11px] text-neutral-300">
              <div className="text-[10px] tracking-[0.28em] uppercase text-[#c03a30] mb-1">
                {aiConfigured() ? 'grok' : 'street'} job ·{' '}
                {aiContract.difficulty}
              </div>
              <div className="text-neutral-100 tracking-[0.08em] uppercase mb-1">
                {aiContract.title}
              </div>
              <div className="mb-2 text-[10px] tracking-[0.12em] uppercase text-neutral-400">
                {p.label} · {p.current}/{p.target || 0}
              </div>
              <div
                className="h-[2px] w-full mb-2"
                style={{ background: '#1f1f22' }}
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${pct}%`, background: COLORS.accent }}
                />
              </div>
              <div className="flex justify-between text-[10px] tracking-[0.15em] uppercase text-neutral-500">
                <span>${aiContract.reward}</span>
                <button
                  onClick={() => setAiContract(null)}
                  className="hover:text-neutral-200"
                >
                  abandon
                </button>
              </div>
            </div>
          );
        })()}

      {aiContractLoading && (
        <div className="absolute bottom-[13.5rem] right-4 z-20 font-mono border border-[#222428] bg-black/80 px-4 py-2 text-[10px] tracking-[0.25em] uppercase text-neutral-500">
          writing job…
        </div>
      )}

      {contractToast && (
        <div className="absolute top-[22%] left-1/2 -translate-x-1/2 z-[28] font-mono border border-[#c03a30] bg-black/90 px-6 py-3 text-[12px] tracking-[0.22em] uppercase text-neutral-100">
          contract complete · {contractToast}
        </div>
      )}

      <PassNudgeBanner
        open={
          passNudgeOpen &&
          !passOpen &&
          !activeCutscene &&
          !passIsLive(gameStore.pass)
        }
        onOpenPass={() => {
          setPassNudgeOpen(false);
          passOpenRef.current = true;
          setPassOpen(true);
          if (document.pointerLockElement) document.exitPointerLock();
          gameAudio.play('ui', 0.12);
        }}
        onDismiss={() => setPassNudgeOpen(false)}
      />

      {gameStore.xpToast && Date.now() - gameStore.xpToast.at < 2200 && (
        <div className="absolute top-28 left-4 z-[28] font-mono border border-[#c9a15a] bg-black/85 px-4 py-2 text-[11px] tracking-[0.2em] uppercase text-[#c9a15a]">
          +{gameStore.xpToast.amount} xp · {gameStore.xpToast.source}
        </div>
      )}

      {levelUpFlash != null && (
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 z-40 font-mono border border-[#c03a30] bg-black/90 px-8 py-4 text-center">
          <div className="text-[10px] tracking-[0.4em] uppercase text-neutral-500">
            iron haven
          </div>
          <div
            className="mt-1 text-2xl tracking-[0.25em] uppercase"
            style={{ color: '#c03a30' }}
          >
            level {levelUpFlash}
          </div>
          <div className="mt-1 text-[10px] tracking-[0.2em] uppercase text-neutral-400">
            +skill points · press k · max vitality up
          </div>
        </div>
      )}

      {bossTitle &&
        !lookActive &&
        !zoneSplash &&
        !activeCutscene &&
        !controlsOpen && (
          <div
            className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 z-40 font-mono text-4xl tracking-[0.25em] uppercase animate-slide-in"
            style={{
              color: '#a855f7',
              textShadow: '0 0 24px rgba(168,85,247,0.6)',
            }}
          >
            {bossTitle}
          </div>
        )}

      {bossBar && (
        <div className="pointer-events-none absolute top-8 left-1/2 -translate-x-1/2 z-30 font-mono w-[420px]">
          <div
            className="text-center text-[13px] tracking-[0.3em] uppercase"
            style={{ color: '#a855f7' }}
          >
            {bossBar.name}
          </div>
          <div className="h-1.5 bg-[#1a1c1f] mt-1">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${(bossBar.health / bossBar.maxHealth) * 100}%`,
                background: '#a855f7',
              }}
            />
          </div>
        </div>
      )}

      <div
        className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-200"
        style={{
          opacity: hitVignette ? 1 : 0,
          background:
            'radial-gradient(circle, transparent 45%, rgba(192,58,48,0.55) 100%)',
        }}
      />
      {lowHealth && (
        <div
          className="pointer-events-none absolute inset-0 z-30 animate-pulse"
          style={{
            background:
              'radial-gradient(circle, transparent 40%, rgba(192,58,48,0.6) 100%)',
          }}
        />
      )}

      {isDead && !activeCutscene && (
        <div
          className="absolute inset-0 z-40 flex flex-col items-center justify-center font-mono overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse at 50% 42%, rgba(48,12,14,0.55) 0%, rgba(0,0,0,0.92) 62%, #000 100%)',
          }}
          onKeyDown={(e) => {
            if (e.code === 'Enter' || e.code === 'Space') respawn();
          }}
        >
          {/* Scanline plate — Haven system death, not a GTA clone. */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.35) 3px)',
            }}
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{
              background: COLORS.accent,
              boxShadow: `0 0 18px ${COLORS.accent}`,
            }}
            aria-hidden
          />
          <div className="text-[10px] tracking-[0.55em] uppercase text-neutral-500">
            critical · KIA
          </div>
          <div
            className="mt-5 max-w-[18ch] text-center text-[clamp(1.6rem,4.5vw,2.75rem)] leading-[1.05] tracking-[0.04em] uppercase font-semibold"
            style={{
              color: COLORS.accent,
              textShadow: `0 0 28px rgba(192,58,48,0.55)`,
            }}
          >
            The Haven doesn&apos;t remember your name.
          </div>
          <div
            className="mt-6 text-[13px] tracking-[0.55em] uppercase animate-pulse"
            style={{ color: '#e8e8ea' }}
          >
            GET UP
          </div>
          <DeathLessonList penalty={deathPenalty} />
          <button
            autoFocus
            onClick={respawn}
            className="mt-10 px-10 py-3.5 text-[11px] tracking-[0.32em] uppercase text-neutral-100 transition-colors"
            style={{
              border: `1px solid ${COLORS.accent}`,
              boxShadow: `0 0 24px rgba(192,58,48,0.35)`,
              background: 'rgba(192,58,48,0.12)',
            }}
          >
            get up · enter
          </button>
        </div>
      )}

      {/* Pass strip is on-demand via O — not part of the at-rest HUD. */}

      {/* Compact help — auto-hides once player dismisses or opens a panel. */}
      {!lookActive &&
        !helpDismissed &&
        !activeCutscene &&
        !controlsOpen &&
        !skillsOpen &&
        !passOpen &&
        !questOpen &&
        !socialOpen &&
        !economyOpen &&
        !marketOpen &&
        !shopOpen &&
        !dialogueNpc &&
        !isDead && (
          <div className="absolute bottom-[5.5rem] left-1/2 -translate-x-1/2 z-20 font-mono border border-[#222428] bg-black/65 backdrop-blur-sm px-4 py-2 text-center max-w-[92vw]">
            <div className="text-[10px] tracking-[0.16em] uppercase text-neutral-400">
              <span style={{ color: COLORS.accent }}>wasd</span> move · Shift
              run · Space jump · R reload ·{' '}
              <span style={{ color: COLORS.accent }}>e</span> talk ·{' '}
              <span style={{ color: COLORS.accent }}>1–4</span> weapons ·{' '}
              <span style={{ color: COLORS.accent }}>j</span> job ·{' '}
              <span style={{ color: COLORS.accent }}>g</span> gfx ·{' '}
              <span style={{ color: COLORS.accent }}>i</span> ai ·{' '}
              <span style={{ color: COLORS.gold }}>o</span> pass
            </div>
            <button
              type="button"
              onClick={() => setHelpDismissed(true)}
              className="mt-1 text-[8px] tracking-[0.25em] uppercase text-neutral-600 hover:text-neutral-400"
            >
              hide help
            </button>
          </div>
        )}

      {/* Ability hotbar + weapon hint + SP — hidden while looking so at-rest HUD stays at four groups. */}
      {!lookActive && !activeCutscene && !isDead && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 font-mono flex items-end gap-1.5">
          {slots.map((item, index) => (
            <div
              key={item.id}
              title={item.name}
              className={`w-16 h-12 border bg-black/80 flex flex-col items-center justify-center ${item.id === gun.id ? 'border-orange-400 text-orange-200' : 'border-neutral-700 text-neutral-300'}`}
            >
              <span className="text-[10px]">{index + 1}</span>
              <span className="text-[10px] uppercase">
                {item.weaponType === 'consumable'
                  ? 'stim'
                  : item.weaponType === 'throwable'
                    ? 'grenade'
                    : item.weaponType}
              </span>
            </div>
          ))}
          <div className="w-px h-10 bg-[#222428] mx-0.5" />
          {gameStore.abilityBar.map((id, i) => {
            const def = id ? ACTIVE_ABILITIES[id] : null;
            const readyAt = id ? gameStore.abilityCooldowns[id] || 0 : 0;
            const cdLeft = Math.max(0, readyAt - Date.now());
            const onCd = cdLeft > 0;
            return (
              <div
                key={i}
                className="relative w-14 h-14 border flex flex-col items-center justify-center"
                style={{
                  borderColor: def && !onCd ? def.color : '#222428',
                  background: 'rgba(0,0,0,0.75)',
                }}
              >
                <span
                  className="text-[8px] tracking-[0.15em] uppercase text-center px-0.5 leading-tight"
                  style={{ color: def ? def.color : '#444' }}
                >
                  {def ? def.name.split(' ')[0] : '—'}
                </span>
                <span className="absolute top-0.5 right-1 text-[8px] text-neutral-600">
                  {i + 5}
                </span>
                {onCd && (
                  <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-[10px] text-neutral-400">
                    {Math.ceil(cdLeft / 1000)}
                  </div>
                )}
              </div>
            );
          })}
          {gameStore.playerStats.skillPoints > 0 && (
            <button
              onClick={() => {
                skillsOpenRef.current = true;
                openedSkillsRef.current = true;
                setSkillsOpen(true);
                if (document.pointerLockElement) document.exitPointerLock();
              }}
              className="ml-2 border border-[#c03a30] bg-[#c03a30]/15 px-3 py-2 text-[10px] tracking-[0.2em] uppercase text-[#c03a30] animate-pulse"
            >
              {gameStore.playerStats.skillPoints} sp · k
            </button>
          )}
        </div>
      )}

      {(abilityFlash || lastCrit) && (
        <div
          className="absolute top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-[28] pointer-events-none font-mono text-[14px] tracking-[0.3em] uppercase"
          style={{ color: lastCrit ? COLORS.gold : COLORS.accent }}
        >
          {lastCrit ? 'critical' : abilityFlash}
        </div>
      )}
    </div>
  );
};

export default MMOGame;
