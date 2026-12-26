/**
 * Daily / weekly job board — sticky retention loop.
 * Deterministic by UTC day/week so all players share the same board.
 */

export type DailyKind =
  | 'hunt'
  | 'kills'
  | 'talk'
  | 'harvest'
  | 'earn'
  | 'fish'
  | 'faction';

export interface DailyJob {
  id: string;
  kind: DailyKind;
  title: string;
  blurb: string;
  target: number;
  rewardMoney: number;
  rewardXp: number;
  rewardSp: number;
  /** 0–1 progress filled by store. */
  progress: number;
  claimed: boolean;
}

export interface BoardState {
  dayKey: string;
  weekKey: string;
  dailies: DailyJob[];
  weekly: DailyJob;
}

const DAY_POOL: Omit<DailyJob, 'id' | 'progress' | 'claimed'>[] = [
  {
    kind: 'hunt',
    title: 'Thin the wildlife',
    blurb: 'Land hunt kills in the open world.',
    target: 5,
    rewardMoney: 350,
    rewardXp: 80,
    rewardSp: 0,
  },
  {
    kind: 'kills',
    title: 'Street work',
    blurb: 'Drop hostile runners / NPC targets.',
    target: 8,
    rewardMoney: 400,
    rewardXp: 100,
    rewardSp: 0,
  },
  {
    kind: 'talk',
    title: 'Network the block',
    blurb: 'Open dialogue with street NPCs.',
    target: 4,
    rewardMoney: 200,
    rewardXp: 50,
    rewardSp: 0,
  },
  {
    kind: 'harvest',
    title: 'Scavenge run',
    blurb: 'Harvest scrap nodes around the district.',
    target: 6,
    rewardMoney: 280,
    rewardXp: 60,
    rewardSp: 0,
  },
  {
    kind: 'earn',
    title: 'Stack paper',
    blurb: 'Net cash earned (any source).',
    target: 1500,
    rewardMoney: 500,
    rewardXp: 90,
    rewardSp: 0,
  },
  {
    kind: 'fish',
    title: 'Waterline haul',
    blurb: 'Land fish at dock spots.',
    target: 5,
    rewardMoney: 320,
    rewardXp: 70,
    rewardSp: 0,
  },
  {
    kind: 'faction',
    title: 'Wear the colors',
    blurb: 'Be in a faction and score standing (join counts as 1).',
    target: 1,
    rewardMoney: 250,
    rewardXp: 60,
    rewardSp: 1,
  },
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function utcDayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function utcWeekKey(d = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function pickDaily(dayKey: string, slot: number): DailyJob {
  const h = hash(`${dayKey}:${slot}`);
  const base = DAY_POOL[h % DAY_POOL.length];
  const scale = 1 + (h % 3) * 0.15;
  return {
    ...base,
    id: `daily_${dayKey}_${slot}`,
    target: Math.max(1, Math.round(base.target * scale)),
    rewardMoney: Math.round(base.rewardMoney * scale),
    rewardXp: Math.round(base.rewardXp * scale),
    progress: 0,
    claimed: false,
  };
}

function pickWeekly(weekKey: string): DailyJob {
  const h = hash(`weekly:${weekKey}`);
  return {
    id: `weekly_${weekKey}`,
    kind: 'kills',
    title: 'District dominance',
    blurb: 'Accumulate session kills this week (PvE + hunt + PvP).',
    target: 40 + (h % 20),
    rewardMoney: 2500,
    rewardXp: 500,
    rewardSp: 2,
    progress: 0,
    claimed: false,
  };
}

export function generateBoard(now = new Date()): BoardState {
  const dayKey = utcDayKey(now);
  const weekKey = utcWeekKey(now);
  return {
    dayKey,
    weekKey,
    dailies: [0, 1, 2].map((i) => pickDaily(dayKey, i)),
    weekly: pickWeekly(weekKey),
  };
}

export interface BoardCounters {
  huntKills: number;
  totalKills: number;
  talks: number;
  harvests: number;
  moneyEarned: number;
  fishCaught: number;
  factionJoined: number;
}

export function refreshProgress(
  board: BoardState,
  c: BoardCounters
): BoardState {
  const mapJob = (j: DailyJob): DailyJob => {
    let p = 0;
    switch (j.kind) {
      case 'hunt':
        p = c.huntKills;
        break;
      case 'kills':
        p = c.totalKills;
        break;
      case 'talk':
        p = c.talks;
        break;
      case 'harvest':
        p = c.harvests;
        break;
      case 'earn':
        p = c.moneyEarned;
        break;
      case 'fish':
        p = c.fishCaught;
        break;
      case 'faction':
        p = c.factionJoined;
        break;
    }
    return { ...j, progress: Math.min(j.target, p) };
  };
  return {
    ...board,
    dailies: board.dailies.map(mapJob),
    weekly: mapJob(board.weekly),
  };
}

export function isJobComplete(j: DailyJob): boolean {
  return j.progress >= j.target;
}

const STORAGE = 'ironhaven-daily-board';

export interface PersistedBoard {
  dayKey: string;
  weekKey: string;
  claimedIds: string[];
  /** Session-relative baselines so progress is "since reset". */
  baseline: BoardCounters;
}

export function loadPersistedBoard(): PersistedBoard | null {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedBoard;
  } catch {
    return null;
  }
}

export function savePersistedBoard(p: PersistedBoard): void {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export function emptyCounters(): BoardCounters {
  return {
    huntKills: 0,
    totalKills: 0,
    talks: 0,
    harvests: 0,
    moneyEarned: 0,
    fishCaught: 0,
    factionJoined: 0,
  };
}

/** Sequential street chain — Dead Circuit → Neon Killbox → Titan Crater. */
export interface ChainStep {
  id: string;
  zoneId: string;
  zoneLabel: string;
  title: string;
  blurb: string;
  kind: DailyKind;
  target: number;
  rewardMoney: number;
  rewardXp: number;
  rewardSp: number;
}

export const STREET_CHAIN: ChainStep[] = [
  {
    id: 'chain_dead_circuit',
    zoneId: 'pve_north',
    zoneLabel: 'Dead Circuit',
    title: 'Dead Circuit run',
    blurb: 'Thin hostiles in Dead Circuit. Unlock the Killbox.',
    kind: 'kills',
    // Cumulative session kills so steps unlock in order without per-step baselines.
    target: 5,
    rewardMoney: 450,
    rewardXp: 120,
    rewardSp: 0,
  },
  {
    id: 'chain_neon_killbox',
    zoneId: 'pvp_rooftops',
    zoneLabel: 'Neon Killbox',
    title: 'Neon Killbox heat',
    blurb: 'Score kills under the neon. The crater opens next.',
    kind: 'kills',
    target: 13,
    rewardMoney: 700,
    rewardXp: 180,
    rewardSp: 1,
  },
  {
    id: 'chain_titan_crater',
    zoneId: 'boss_crater',
    zoneLabel: 'Titan Crater',
    title: 'Titan Crater',
    blurb: 'Something built the crater. Put it down.',
    kind: 'kills',
    target: 25,
    rewardMoney: 1200,
    rewardXp: 300,
    rewardSp: 1,
  },
];

const CHAIN_STORAGE = 'ironhaven-street-chain';

export function loadChainIndex(): number {
  try {
    const raw = localStorage.getItem(CHAIN_STORAGE);
    if (!raw) return 0;
    const n = Number(JSON.parse(raw).index);
    return Number.isFinite(n)
      ? Math.max(0, Math.min(STREET_CHAIN.length, n))
      : 0;
  } catch {
    return 0;
  }
}

export function saveChainIndex(index: number): void {
  try {
    localStorage.setItem(
      CHAIN_STORAGE,
      JSON.stringify({
        index: Math.max(0, Math.min(STREET_CHAIN.length, index)),
      })
    );
  } catch {
    /* ignore */
  }
}

/** Active chain job as a DailyJob, or null when the chain is finished. */
export function chainJobAt(
  index: number,
  counters: BoardCounters
): DailyJob | null {
  const step = STREET_CHAIN[index];
  if (!step) return null;
  const progress =
    step.kind === 'kills'
      ? counters.totalKills
      : step.kind === 'hunt'
        ? counters.huntKills
        : 0;
  return {
    id: step.id,
    kind: step.kind,
    title: step.title,
    blurb: `${step.zoneLabel} · ${step.blurb}`,
    target: step.target,
    rewardMoney: step.rewardMoney,
    rewardXp: step.rewardXp,
    rewardSp: step.rewardSp,
    progress: Math.min(step.target, progress),
    claimed: false,
  };
}

/** Claim the current chain step when complete; returns the new index. */
export function advanceChain(
  index: number,
  counters: BoardCounters
): { index: number; claimed: DailyJob | null } {
  const job = chainJobAt(index, counters);
  if (!job || !isJobComplete(job)) return { index, claimed: null };
  const next = index + 1;
  saveChainIndex(next);
  return { index: next, claimed: { ...job, claimed: true } };
}
