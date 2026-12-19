import {
  supabase,
  SUPABASE_CONFIGURED,
  ensureAuthUser,
  markSupabaseOffline,
  isSupabaseRuntimeOffline,
} from './supabase';

export interface PlayerData {
  id: string;
  username: string;
  position: [number, number, number];
  rotation: number;
  health: number;
  reputation: number;
  wanted: number;
  money: number;
  policeKillCount: number;
  skills: {
    combat: number;
    stealth: number;
    driving: number;
    intimidation: number;
  };
  inventory: string[];
  currentWeaponId: string;
  /** Safehouse storage (resource id → qty). Optional: pre-safehouse rows. */
  stash?: Record<string, number>;
}

export interface GameSession {
  id: string;
  playerId: string;
  startTime: string;
  endTime?: string;
  totalKills: number;
  totalMoneyEarned: number;
  maxWantedLevel: number;
}

export interface NearbyPlayer {
  id: string;
  username: string;
  position: [number, number, number];
  rotation: number;
  velocity: [number, number, number];
  health: number;
  stamina: number;
  level: number;
  isInCombat: boolean;
  // Raw avatar wire blob — sanitized by the consumer (game layer), so
  // persistence stays dumb about game types.
  avatar?: unknown;
}

class PersistenceService {
  private currentPlayerId: string | null = null;
  private currentSessionId: string | null = null;
  private autoSaveInterval: ReturnType<typeof setInterval> | null = null;
  private offlineMode: boolean = !SUPABASE_CONFIGURED;
  private lastSavedStateHash: string | null = null;
  /** Live DB missing multiplayer_players.avatar — omit until migration lands. */
  private multiplayerAvatarUnsupported = false;
  /** Rate-limit multiplayer error spam (one log per 15s). */
  private lastMultiplayerErrorLog = 0;

  async initializePlayer(username: string): Promise<string> {
    try {
      // Sign in anonymously first so the insert carries a JWT; the DB stamps
      // owner = auth.uid() and owner-scoped RLS gates every later read/write.
      await ensureAuthUser();

      const playerId = this.generatePlayerId();

      const playerData = {
        id: playerId,
        username: username || `Player_${crypto.randomUUID().substring(0, 8)}`,
        position_x: 0,
        position_y: 1.5,
        position_z: 0,
        rotation: 0,
        health: 100,
        reputation: 0,
        wanted: 0,
        money: 1000,
        police_kill_count: 0,
        skills: {
          combat: 10,
          stealth: 10,
          driving: 10,
          intimidation: 10,
        },
        inventory: [],
        current_weapon_id: 'fists',
      };

      const { error } = await supabase
        .from('players')
        .insert([playerData])
        .select()
        .maybeSingle();

      if (error) {
        console.warn(
          'Failed to save player to database, using offline mode:',
          error
        );
        this.offlineMode = true;
        markSupabaseOffline(error.message || 'insert failed');
        this.currentPlayerId = playerId;
        this.saveToLocalStorage('player_data', playerData);
        return playerId;
      }

      this.currentPlayerId = playerId;
      this.offlineMode = false;
      return playerId;
    } catch (error) {
      console.warn('Database error, switching to offline mode:', error);
      this.offlineMode = true;
      markSupabaseOffline(error instanceof Error ? error.message : 'network');
      const playerId = this.generatePlayerId();
      this.currentPlayerId = playerId;
      return playerId;
    }
  }

  async startSession(playerId: string): Promise<string | null> {
    // Re-entry guard: init flows can race (resume + fresh paths); one session
    // per page load is enough and prevents duplicate-insert error cascades.
    if (this.currentSessionId) return this.currentSessionId;

    const startLocalSession = (): string => {
      const sessionId = this.generateSessionId();
      this.currentSessionId = sessionId;
      this.saveToLocalStorage('current_session', {
        id: sessionId,
        playerId,
        startTime: new Date().toISOString(),
      });
      return sessionId;
    };

    if (this.offlineMode) return startLocalSession();

    try {
      // Owner-scoped RLS: the insert must carry the anonymous JWT. The resume
      // path (adoptPlayerId) reaches here without initializePlayer having run,
      // so establish the auth session explicitly.
      await ensureAuthUser();

      const sessionId = this.generateSessionId();
      const insertSession = () =>
        supabase
          .from('game_sessions')
          .insert([
            {
              id: sessionId,
              player_id: playerId,
              start_time: new Date().toISOString(),
              total_kills: 0,
              total_money_earned: 0,
              max_wanted_level: 0,
            },
          ])
          .select()
          .maybeSingle();

      let { data, error } = await insertSession();

      // 23503 (FK violation → HTTP 409): the adopted player id has no players
      // row on this DB (minted offline or before anon auth existed). Self-heal
      // by creating the missing row, then retry the session insert once.
      if (error && error.code === '23503') {
        const username = this.loadFromLocalStorage('player_data')?.username;
        const { error: healError } = await supabase.from('players').upsert(
          {
            id: playerId,
            username: username || `Player_${playerId.slice(-8)}`,
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        if (!healError) {
          ({ data, error } = await insertSession());
        }
      }

      if (error) {
        // FK/RLS rejection (e.g. adopted player id with no players row on this
        // DB). Session stats are non-critical — degrade to a local session
        // instead of returning null and letting callers retry forever.
        console.warn('Failed to start remote session, using local:', error);
        return startLocalSession();
      }

      this.currentSessionId = data?.id ?? sessionId;
      return this.currentSessionId;
    } catch (error) {
      console.warn('Error starting session, using local:', error);
      return startLocalSession();
    }
  }

  async savePlayerState(playerData: Partial<PlayerData>): Promise<boolean> {
    if (!this.currentPlayerId) return false;

    if (this.offlineMode) {
      this.saveToLocalStorage('player_data', playerData);
      return true;
    }

    try {
      const updateData = {
        position_x: playerData.position?.[0],
        position_y: playerData.position?.[1],
        position_z: playerData.position?.[2],
        rotation: playerData.rotation,
        health: playerData.health,
        reputation: playerData.reputation,
        wanted: playerData.wanted,
        money: playerData.money,
        police_kill_count: playerData.policeKillCount,
        skills: playerData.skills,
        inventory: playerData.inventory,
        current_weapon_id: playerData.currentWeaponId,
        stash: playerData.stash,
      };

      const data = updateData as Record<string, unknown>;
      Object.keys(data).forEach(
        (key) => data[key] === undefined && delete data[key]
      );

      const { error } = await supabase
        .from('players')
        .update(updateData)
        .eq('id', this.currentPlayerId);

      if (error) {
        console.error('Failed to save player state:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error saving player state:', error);
      return false;
    }
  }

  async loadPlayerState(playerId: string): Promise<PlayerData | null> {
    if (this.offlineMode) {
      const data = this.loadFromLocalStorage('player_data');
      return data as PlayerData | null;
    }

    try {
      const { data, error } = await supabase
        .from('players')
        .select('*')
        .eq('id', playerId)
        .maybeSingle();

      if (error || !data) {
        console.error('Failed to load player state:', error);
        return null;
      }

      return {
        id: data.id,
        username: data.username,
        position: [data.position_x, data.position_y, data.position_z],
        rotation: data.rotation,
        health: data.health,
        reputation: data.reputation,
        wanted: data.wanted,
        money: data.money,
        policeKillCount: data.police_kill_count,
        skills: data.skills,
        inventory: data.inventory,
        currentWeaponId: data.current_weapon_id,
        stash: data.stash || undefined,
      };
    } catch (error) {
      console.error('Error loading player state:', error);
      return null;
    }
  }

  startAutoSave(saveCallback: () => PlayerData, intervalMs: number = 30000) {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
    }

    this.lastSavedStateHash = null;

    this.autoSaveInterval = setInterval(async () => {
      const playerData = saveCallback();

      // Optimization: Check if data has changed before saving
      const currentStateHash = JSON.stringify(playerData);
      if (this.lastSavedStateHash === currentStateHash) {
        return;
      }

      const success = await this.savePlayerState(playerData);
      if (success) {
        this.lastSavedStateHash = currentStateHash;
      }
    }, intervalMs);
  }

  stopAutoSave() {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
      this.autoSaveInterval = null;
    }
  }

  async endSession(stats: {
    totalKills: number;
    totalMoneyEarned: number;
    maxWantedLevel: number;
  }) {
    if (!this.currentSessionId) return;

    if (this.offlineMode) {
      this.saveToLocalStorage('last_session_stats', stats);
      return;
    }

    try {
      await supabase
        .from('game_sessions')
        .update({
          end_time: new Date().toISOString(),
          total_kills: stats.totalKills,
          total_money_earned: stats.totalMoneyEarned,
          max_wanted_level: stats.maxWantedLevel,
        })
        .eq('id', this.currentSessionId);
    } catch (error) {
      console.error('Error ending session:', error);
    }

    this.currentSessionId = null;
  }

  async updateMultiplayerPlayer(playerData: {
    id: string;
    username: string;
    position: [number, number, number];
    rotation: number;
    velocity: [number, number, number];
    health: number;
    stamina: number;
    level: number;
    isInCombat: boolean;
    avatar?: unknown;
  }): Promise<boolean> {
    if (this.offlineMode) return false;

    try {
      // Owner-scoped RLS requires a JWT; resume paths may not have signed in yet.
      await ensureAuthUser();

      // DB columns health/stamina/level are integer; stamina ticks as a float
      // in the frame loop (e.g. 97.654…) and Postgres rejects that with 400
      // "invalid input syntax for type integer".
      const row: Record<string, unknown> = {
        id: playerData.id,
        username: playerData.username,
        position_x: playerData.position[0],
        position_y: playerData.position[1],
        position_z: playerData.position[2],
        rotation: playerData.rotation,
        velocity_x: playerData.velocity[0],
        velocity_y: playerData.velocity[1],
        velocity_z: playerData.velocity[2],
        health: Math.round(
          Math.max(0, Math.min(9999, Number(playerData.health) || 0))
        ),
        stamina: Math.round(
          Math.max(0, Math.min(9999, Number(playerData.stamina) || 0))
        ),
        level: Math.max(
          1,
          Math.min(999, Math.floor(Number(playerData.level) || 1))
        ),
        is_in_combat: playerData.isInCombat,
        last_seen: new Date().toISOString(),
      };
      if (!this.multiplayerAvatarUnsupported) {
        row.avatar = playerData.avatar ?? null;
      }

      let { error } = await supabase.from('multiplayer_players').upsert(row);

      // PGRST204 / 400: schema cache has no `avatar` column (migration not
      // applied yet). Self-heal for this session — strip avatar and retry once
      // so presence still works; remotes fall back to the default cooler tint.
      if (error && this.isMissingAvatarColumnError(error)) {
        this.multiplayerAvatarUnsupported = true;
        delete row.avatar;
        ({ error } = await supabase.from('multiplayer_players').upsert(row));
        if (!error) {
          this.logMultiplayerErrorOnce(
            'multiplayer_players.avatar missing on DB — presence continues without cosmetic sync. Apply migration 20260715120000_multiplayer_avatar.sql'
          );
          return true;
        }
      }

      if (error) {
        this.logMultiplayerErrorOnce(
          `Failed to update multiplayer player: ${error.message || error.code || JSON.stringify(error)}`
        );
        return false;
      }

      return true;
    } catch (error) {
      this.logMultiplayerErrorOnce(
        `Error updating multiplayer player: ${error instanceof Error ? error.message : String(error)}`
      );
      return false;
    }
  }

  private isMissingAvatarColumnError(error: {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
  }): boolean {
    const blob =
      `${error.code ?? ''} ${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase();
    // PostgREST: PGRST204 "Could not find the 'avatar' column..."
    return (
      blob.includes('avatar') &&
      (blob.includes('pgrst204') ||
        blob.includes('does not exist') ||
        blob.includes('could not find') ||
        blob.includes('schema cache') ||
        blob.includes('column'))
    );
  }

  private logMultiplayerErrorOnce(message: string): void {
    const now = Date.now();
    if (now - this.lastMultiplayerErrorLog < 15_000) return;
    this.lastMultiplayerErrorLog = now;
    console.error(message);
  }

  private mapMultiplayerRow(row: any): NearbyPlayer {
    return {
      id: row.id,
      username: row.username,
      position: [row.position_x, row.position_y, row.position_z],
      rotation: row.rotation,
      velocity: [row.velocity_x, row.velocity_y, row.velocity_z],
      health: row.health,
      stamina: row.stamina,
      level: row.level,
      isInCombat: row.is_in_combat,
      avatar: row.avatar,
    };
  }

  // One-shot snapshot used to seed the local roster before the live stream
  // takes over. Live position/health updates now arrive via
  // subscribeToNearbyPlayers (postgres_changes), not by re-polling this.
  async getNearbyPlayers(
    position: [number, number, number],
    radius: number = 50
  ): Promise<NearbyPlayer[]> {
    if (this.offlineMode) return [];

    try {
      const { data, error } = await supabase
        .from('multiplayer_players')
        .select('*')
        .gte('last_seen', new Date(Date.now() - 30000).toISOString());

      if (error || !data) {
        return [];
      }

      const radiusSq = radius * radius;
      return data
        .filter((player) => {
          const dx = player.position_x - position[0];
          const dz = player.position_z - position[2];
          return dx * dx + dz * dz <= radiusSq;
        })
        .map((player) => this.mapMultiplayerRow(player));
    } catch (error) {
      console.error('Error getting nearby players:', error);
      return [];
    }
  }

  // Live multiplayer sync: subscribe to row-level changes on multiplayer_players
  // so other players' positions/health propagate with sub-100ms latency instead
  // of a 10s poll. Returns an unsubscribe function.
  subscribeToNearbyPlayers(handlers: {
    onUpsert: (player: NearbyPlayer) => void;
    onRemove?: (id: string) => void;
  }): () => void {
    if (this.offlineMode) return () => {};

    const channel = supabase
      .channel('multiplayer_players_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'multiplayer_players' },
        (payload: any) => {
          if (payload.eventType === 'DELETE') {
            const id = payload.old?.id;
            if (id) handlers.onRemove?.(id);
          } else if (payload.new) {
            handlers.onUpsert(this.mapMultiplayerRow(payload.new));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  private generatePlayerId(): string {
    return 'player_' + crypto.randomUUID();
  }

  private generateSessionId(): string {
    return 'session_' + crypto.randomUUID();
  }

  private saveToLocalStorage(key: string, data: any) {
    try {
      localStorage.setItem(`ironhaven_${key}`, JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save to localStorage:', error);
    }
  }

  private loadFromLocalStorage(key: string): any {
    try {
      const data = localStorage.getItem(`ironhaven_${key}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Failed to load from localStorage:', error);
      return null;
    }
  }

  isOfflineMode(): boolean {
    return this.offlineMode || isSupabaseRuntimeOffline();
  }

  getCurrentPlayerId(): string | null {
    return this.currentPlayerId;
  }

  /** Resume a known player id (from local progress snapshot) without re-insert. */
  adoptPlayerId(playerId: string, offline = false): void {
    this.currentPlayerId = playerId;
    if (offline) this.offlineMode = true;
  }
}

export const persistenceService = new PersistenceService();
