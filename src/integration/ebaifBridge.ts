// Game -> wire mapping (Phase 3) + policy -> modulation (Phase 6).

import type {
  AgentRole,
  BehaviorPolicy,
  EncounterOutcome,
  EncounterTelemetry,
  NpcModulation,
} from './ebaifTypes';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

// Map the game's NpcType to the bridge's AgentRole.
export function npcTypeToRole(type: string): AgentRole {
  switch (type) {
    case 'police':
      return 'police';
    case 'gangster':
    case 'hitman':
    case 'boss':
      return 'criminal';
    case 'dealer':
      return 'merchant';
    default:
      return 'civilian';
  }
}

// Minimal handle the game hands us for the nearest NPC.
export interface TelemetryNpc {
  id: string;
  type: string;
  x?: number;
  z?: number;
  policyId?: string;
  policyVersion?: number;
}

// Observable player state only (never hidden state).
export interface PlayerSnapshot {
  x: number;
  z: number;
  wanted: number;
  reputation: number;
  kills: number;
}

export function buildEncounterTelemetry(
  npc: TelemetryNpc,
  player: PlayerSnapshot
): EncounterTelemetry {
  const dx = (player.x ?? 0) - (npc.x ?? 0);
  const dz = (player.z ?? 0) - (npc.z ?? 0);
  const distance = Math.sqrt(dx * dx + dz * dz);
  const role = npcTypeToRole(npc.type);

  const actions: string[] = [];
  if (clamp01(player.wanted) > 0) actions.push('wanted');
  if ((player.kills ?? 0) > 0) actions.push('hostile');
  if (actions.length === 0) actions.push('neutral');

  const outcome: EncounterOutcome = {
    objective_completion: 0,
    survival: 1,
    interception_success: 0,
    damage_avoided: 0.5,
    resource_efficiency: 0.5,
    cooperative_effectiveness: 0,
    adaptation: 0,
    behavioral_diversity: 0,
    rule_violations: 0,
  };

  return {
    protocol_version: '1.0',
    npc_id: npc.id,
    role,
    faction: role,
    environmental_context: { distance_to_player: Number(distance.toFixed(2)) },
    observable_player_actions: actions,
    policy_id: npc.policyId ?? 'local_fallback',
    policy_version: npc.policyVersion ?? 1,
    selected_action: 'observe',
    available_actions: ['observe', 'chase', 'intercept'],
    outcome,
    measured_reward: 0,
    timestamp: new Date().toISOString(),
  };
}

export function computeModulation(
  policy: BehaviorPolicy | null
): NpcModulation {
  if (!policy) return { speedMultiplier: 1, aggroMultiplier: 1 };
  const p = policy.behavior_parameters ?? {};
  const aggression = clamp01(p.aggression_level ?? 0.5);
  const risk = clamp01(p.risk_tolerance ?? 0.5);
  return {
    speedMultiplier: 0.8 + 0.4 * aggression,
    aggroMultiplier: 0.5 + 0.7 * risk,
  };
}
