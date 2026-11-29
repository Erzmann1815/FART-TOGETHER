// ============================================================
// Procedural Web Audio API Sound Manager (no external audio files)
// ============================================================

export type SoundName =
  | 'fart'
  | 'splash'
  | 'collision'
  | 'checkpoint'
  | 'countdown'
  | 'game_start'
  | 'finish'
  | 'fail';

class SoundManager {
  private ctx: AudioContext | null = null;
  private volume: number = 0.6;
  private muted: boolean = false;
  private lastFartTime: number = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public play(name: SoundName, options?: { heat?: number }): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    switch (name) {
      case 'fart':
        this.playFart(ctx, options?.heat ?? 0);
        break;
      case 'splash':
        this.playSplash(ctx);
        break;
      case 'collision':
        this.playCollision(ctx);
        break;
      case 'checkpoint':
        this.playCheckpoint(ctx);
        break;
      case 'countdown':
        this.playBeep(ctx, 520, 0.12);
        break;
      case 'game_start':
        this.playBeep(ctx, 880, 0.3);
        break;
      case 'finish':
        this.playFinish(ctx);
        break;
      case 'fail':
        this.playFail(ctx);
        break;
    }
  }

  private playFart(ctx: AudioContext, heat: number): void {
    const now = ctx.currentTime;
    if (now - this.lastFartTime < 0.14) return;
    this.lastFartTime = now;

    const duration = 0.22 + Math.random() * 0.16;
    const baseFreq = 65 + Math.random() * 35 + (heat / 100) * 35;

    const osc = ctx.createOscillator();
    const modOsc = ctx.createOscillator();
    const modGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, baseFreq * 0.65), now + duration);

    modOsc.type = 'square';
    modOsc.frequency.setValueAtTime(24 + Math.random() * 14, now);
    modGain.gain.setValueAtTime(25, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + duration);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(this.volume * 0.45, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    modOsc.connect(modGain);
    modGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    modOsc.start(now);
    osc.stop(now + duration);
    modOsc.stop(now + duration);
  }

  private playSplash(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const duration = 0.35;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.volume * 0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  private playCollision(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.25);

    gain.gain.setValueAtTime(this.volume * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  private playCheckpoint(ctx: AudioContext): void {
    const notes = [523.25, 659.25, 783.99];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(this.volume * 0.35, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.26);
    });
  }

  private playBeep(ctx: AudioContext, freq: number, duration: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(this.volume * 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  private playFinish(ctx: AudioContext): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(this.volume * 0.3, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + 0.92);
    });
  }

  private playFail(ctx: AudioContext): void {
    const notes = [330, 293.66, 261.63, 220];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(this.volume * 0.22, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.2);
    });
  }
}

export const soundManager = new SoundManager();
