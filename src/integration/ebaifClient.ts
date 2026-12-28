// WebSocket client for the EBAIF learning service (Phase 3/6).

import { computeModulation } from './ebaifBridge';
import type {
  BehaviorPolicy,
  EncounterTelemetry,
  NpcModulation,
} from './ebaifTypes';

export class EbaifClient {
  private ws: WebSocket | null = null;
  private url: string;
  private token: string;
  private queue: EncounterTelemetry[] = [];
  policy: BehaviorPolicy | null = null;
  onPolicy: ((p: BehaviorPolicy | null) => void) | null = null;

  constructor(opts: { url: string; token: string }) {
    this.url = opts.url;
    this.token = opts.token;
  }

  connect(): void {
    if (typeof WebSocket === 'undefined') return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      console.log('[ebaif] connected', this.url);
      ws.send(JSON.stringify({ type: 'auth', token: this.token }));
      this.flush();
    };
    ws.onmessage = (event) => {
      let msg: { type?: string; policy?: BehaviorPolicy };
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (msg.type === 'policy_update') {
        this.policy = msg.policy ?? null;
        console.log(
          '[ebaif] policy_update:',
          this.policy ? `v${this.policy.policy_version}` : 'null'
        );
        this.onPolicy?.(this.policy);
      }
    };
    ws.onerror = () => {
      console.log('[ebaif] onerror');
      ws.close();
    };
    ws.onclose = () => {
      console.log('[ebaif] onclose');
      if (this.ws === ws) this.ws = null;
    };
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  sendTelemetry(telemetry: EncounterTelemetry): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'telemetry', ...telemetry }));
    } else {
      this.queue.push(telemetry);
      if (this.queue.length > 200) this.queue.shift();
    }
  }

  private flush(): void {
    while (
      this.queue.length > 0 &&
      this.ws &&
      this.ws.readyState === WebSocket.OPEN
    ) {
      const t = this.queue.shift();
      if (t) this.ws.send(JSON.stringify({ type: 'telemetry', ...t }));
    }
  }

  get currentModulation(): NpcModulation {
    return computeModulation(this.policy);
  }
}
