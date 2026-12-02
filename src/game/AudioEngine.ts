import { GameSettings } from '../types/rugby';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private effectsGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private crowdAmbienceSource: AudioBufferSourceNode | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.effectsGain = this.ctx.createGain();
      this.crowdGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.effectsGain.connect(this.masterGain);
      this.crowdGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public applySettings(settings: GameSettings): void {
    this.muted = settings.audioMasterMuted;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.effectsGain || !this.crowdGain || !this.musicGain) {
      return;
    }
    const now = ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.9, now, 0.04);
    this.effectsGain.gain.setTargetAtTime(settings.audioEffects, now, 0.04);
    this.crowdGain.gain.setTargetAtTime(settings.audioCrowd * 0.45, now, 0.04);
    this.musicGain.gain.setTargetAtTime(settings.audioMusic * 0.25, now, 0.04);
  }

  public startStadiumAmbience(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain || this.crowdAmbienceSource) return;

    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 2.2;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.65;

    const gain = ctx.createGain();
    gain.gain.value = 0.16;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.crowdGain);
    src.start();
    this.crowdAmbienceSource = src;
  }

  public playWhistle(pattern: 'short' | 'long' | 'try' | 'penalty' = 'short'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.effectsGain) return;

    const now = ctx.currentTime;
    const playBlast = (start: number, dur: number, freq = 2820) => {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const env = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(34, start);
      lfoGain.gain.setValueAtTime(110, start);

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      env.gain.setValueAtTime(0.16, start + Math.max(0.03, dur - 0.03));
      env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(env);
      env.connect(this.effectsGain!);

      osc.start(start);
      lfo.start(start);
      osc.stop(start + dur + 0.02);
      lfo.stop(start + dur + 0.02);
    };

    if (pattern === 'short') {
      playBlast(now, 0.22);
    } else if (pattern === 'penalty') {
      playBlast(now, 0.16);
      playBlast(now + 0.21, 0.34, 2900);
    } else if (pattern === 'try') {
      playBlast(now, 0.14);
      playBlast(now + 0.18, 0.55, 2960);
    } else {
      playBlast(now, 0.65);
    }
  }

  public playKick(power = 0.8): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.effectsGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165 + power * 45, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    gain.gain.setValueAtTime(0.35 * Math.max(0.4, power), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playPass(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.effectsGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playTackleImpact(intensity = 0.85): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.effectsGain) return;

    const now = ctx.currentTime;
    // Sub thud
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    subGain.gain.setValueAtTime(0.42 * intensity, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    sub.connect(subGain);
    subGain.connect(this.effectsGain);
    sub.start(now);
    sub.stop(now + 0.25);

    // Filtered noise crunch
    const len = Math.floor(ctx.sampleRate * 0.15);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const arr = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      arr[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 650;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28 * intensity, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.effectsGain);
    noise.start(now);
  }

  public playCrowdCheer(level: 'cheer' | 'roar' = 'cheer'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain) return;

    const now = ctx.currentTime;
    const dur = level === 'roar' ? 2.4 : 1.1;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      data[i] = last * env * 2.5;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(level === 'roar' ? 880 : 680, now);
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level === 'roar' ? 0.62 : 0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.crowdGain);
    src.start(now);
  }

  public playCrowdReaction(type: 'oooh' = 'oooh'): void {
    if (this.muted || type !== 'oooh') return;
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain) return;

    const now = ctx.currentTime;
    const dur = 0.75;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      const w = Math.random() * 2 - 1;
      last = (last + 0.03 * w) / 1.03;
      data[i] = last * env * 2.4;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(540, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + dur);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.crowdGain);
    src.start(now);
  }

  public playUiClick(variant: 'tap' | 'confirm' = 'tap'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.effectsGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(variant === 'confirm' ? 620 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(variant === 'confirm' ? 880 : 340, now + 0.045);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playScrumCue(pitchHz = 440): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.effectsGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public dispose(): void {
    try {
      this.crowdAmbienceSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore close errors
    }
    this.crowdAmbienceSource = null;
    this.ctx = null;
  }
}
