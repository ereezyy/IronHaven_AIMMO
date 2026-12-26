// Generative 3-state score — WebAudio only, zero binary assets.
// One `threat` signal drives the state; the pure mapping lives in src/game/threat.ts.
//
// EXPLORE  60 BPM — sub sine + a low-passed pad cycling Dm → B♭ → F → C.
// COMBAT  120 BPM — four-on-floor kick, noise clap, 16th saw arpeggio.
// BOSS     90 BPM — detuned saw stabs, octave bass.

import { type MusicState } from '../game/threat';

// Dm pentatonic-ish set (D F G A C) plus the chord roots.
const F = {
  D2: 73.42,
  D3: 146.83,
  D4: 293.66,
  F2: 87.31,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  A4: 440.0,
  C4: 261.63,
  Bb2: 116.54,
  Bb3: 233.08,
};

const CHORDS: number[][] = [
  [F.D3, F.F3, F.A3],
  [F.Bb2, F.D3, F.F3],
  [F.F2, F.A3, F.C4],
  [F.C4, F.G3, F.A3],
];

class MusicEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private gains: Record<MusicState, GainNode | null> = {
    explore: null,
    combat: null,
    boss: null,
  };
  private muted = false;
  private unlocked = false;
  private state: MusicState = 'explore';
  private chord = 0;
  private timer: number | null = null;

  async unlock(): Promise<void> {
    if (this.unlocked) return;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.2;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    for (const s of ['explore', 'combat', 'boss'] as MusicState[]) {
      const g = this.ctx.createGain();
      g.gain.value = s === 'explore' ? 1 : 0;
      g.connect(this.master);
      this.gains[s] = g;
    }
    this.unlocked = true;
    this.start();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.2;
  }

  setState(state: MusicState): void {
    if (!this.ctx || state === this.state) return;
    const now = this.ctx.currentTime;
    for (const s of ['explore', 'combat', 'boss'] as MusicState[]) {
      const g = this.gains[s];
      if (!g) continue;
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(s === state ? 1 : 0, now, 0.5);
    }
    this.state = state;
  }

  private start(): void {
    if (this.timer != null) window.clearInterval(this.timer);
    this.timer = window.setInterval(() => this.step(), 1000);
  }

  private step(): void {
    if (!this.ctx || this.muted || !this.unlocked) return;
    if (this.state === 'explore') this.stepExplore();
    else if (this.state === 'combat') this.stepCombat();
    else this.stepBoss();
  }

  private stepExplore(): void {
    if (!this.ctx) return;
    // Advance the chord every other beat (~8s at 60 BPM).
    if (++this.chord >= CHORDS.length) this.chord = 0;
    const dest = this.gains.explore!;
    const t = this.ctx.currentTime;
    this.sub(F.D2, t, 0.8);
    for (const freq of CHORDS[this.chord]) {
      this.pad(freq, t, 0.8);
    }
    // Occasional bell pluck.
    if (Math.random() > 0.6) this.bell(F.A4, t + 0.5);
    void dest;
  }

  private stepCombat(): void {
    if (!this.ctx) return;
    const dest = this.gains.combat!;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      this.kick(t + i * 0.25);
      if (i === 1 || i === 3) this.clap(t + i * 0.25);
    }
    // 16th saw arpeggio.
    const arp = [F.D4, F.F3, F.G3, F.A4];
    for (let i = 0; i < 8; i++) {
      this.arp(arp[i % arp.length], t + i * 0.125);
    }
    void dest;
  }

  private stepBoss(): void {
    if (!this.ctx) return;
    const dest = this.gains.boss!;
    const t = this.ctx.currentTime;
    this.sub(F.D2, t, 1.0);
    this.sub(F.D2 * 0.5, t, 1.0);
    this.stab(F.D3, t, 0.5);
    this.stab(F.D3 * 1.01, t, 0.5);
    void dest;
  }

  private tone(
    dest: AudioNode,
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    peak: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private sub(freq: number, t: number, dur: number): void {
    if (!this.ctx || !this.gains[this.state]) return;
    this.tone(this.gains[this.state]!, t, freq, dur, 'sine', 0.5);
  }

  private pad(freq: number, t: number, dur: number): void {
    if (!this.ctx || !this.gains[this.state]) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.04, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.gains[this.state]!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private bell(freq: number, t: number): void {
    if (!this.ctx || !this.gains[this.state]) return;
    this.tone(this.gains[this.state]!, t, freq, 0.4, 'triangle', 0.12);
  }

  private kick(t: number): void {
    if (!this.ctx || !this.gains[this.state]) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(g);
    g.connect(this.gains[this.state]!);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  private clap(t: number): void {
    if (!this.ctx || !this.gains[this.state]) return;
    const len = Math.floor(this.ctx.sampleRate * 0.04);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = 0.25;
    src.connect(g);
    g.connect(this.gains[this.state]!);
    src.start(t);
  }

  private arp(freq: number, t: number): void {
    if (!this.ctx || !this.gains[this.state]) return;
    this.tone(this.gains[this.state]!, t, freq, 0.09, 'sawtooth', 0.14);
  }

  private stab(freq: number, t: number, dur: number): void {
    if (!this.ctx || !this.gains[this.state]) return;
    this.tone(this.gains[this.state]!, t, freq, dur, 'sawtooth', 0.2);
  }
}

export const music = new MusicEngine();
