// Wire types mirrored from integration/protocol.py (Phase 3 bridge).

export type AgentRole = 'police' | 'criminal' | 'civilian' | 'merchant';

export interface EncounterOutcome {
  objective_completion: number;
  survival: number;
  interception_success: number;
  damage_avoided: number;
  resource_efficiency: number;
  cooperative_effectiveness: number;
  adaptation: number;
  behavioral_diversity: number;
  rule_violations: number;
}

export interface BehaviorPolicy {
  policy_id: string;
  policy_version: number;
  role: AgentRole;
  behavior_parameters: Record<string, number>;
  created_at?: string;
  expires_at?: string;
  genome_id?: string | null;
}

export interface EncounterTelemetry {
  protocol_version: string;
  npc_id: string;
  role: AgentRole;
  faction: string;
  environmental_context: Record<string, number>;
  observable_player_actions: string[];
  policy_id: string;
  policy_version: number;
  selected_action: string;
  available_actions: string[];
  outcome: EncounterOutcome;
  measured_reward: number;
  timestamp: string;
}

// Runtime modulation derived from a received policy (Phase 6).
export interface NpcModulation {
  speedMultiplier: number;
  aggroMultiplier: number;
}
