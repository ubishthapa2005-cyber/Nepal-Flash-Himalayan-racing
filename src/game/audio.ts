export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private volume = 0.7;
  private muted = false;
  private musicEnabled = true;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Continuous engine synthesizer (dual detuned saw + triangle through lowpass)
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 64;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 128;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc1.start();
      this.engineOsc2.start();

      // Continuous tire screech noise loop
      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1250;
      this.screechFilter.Q.value = 4.5;

      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;

      noiseSrc.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      noiseSrc.start();

      this.initialized = true;
      this.startMusicLoop();
    } catch {
      // Web Audio blocked or unavailable
    }
  }

  public setSettings(volume: number, muted: boolean, musicEnabled: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    this.musicEnabled = musicEnabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public updateEngine(speedRatio: number, isDrifting: boolean, isBoosting: boolean, active: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.screechGain) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const baseFreq = 58 + speedRatio * 145 + (isBoosting ? 42 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(280 + speedRatio * 900 + (isBoosting ? 600 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.065 + speedRatio * 0.06, now, 0.05);

    const screechTarget = isDrifting && speedRatio > 0.25 ? Math.min(0.085, speedRatio * 0.08) : 0;
    this.screechGain.gain.setTargetAtTime(screechTarget, now, 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType, gainAmt: number, slideTo?: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    g.gain.setValueAtTime(gainAmt, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playCountdown(isGo: boolean): void {
    if (isGo) {
      this.tone(587.33, 0.35, 'triangle', 0.24, 880);
      setTimeout(() => this.tone(880, 0.45, 'triangle', 0.18), 40);
    } else {
      this.tone(440, 0.18, 'sine', 0.18);
    }
  }

  public playBoost(strength = 1): void {
    this.tone(240, 0.42, 'sawtooth', 0.13 * Math.min(1.4, strength), 680 * strength);
    this.tone(520, 0.28, 'triangle', 0.1, 1040);
  }

  public playDriftTier(level: 1 | 2 | 3): void {
    const freq = level === 1 ? 523.25 : level === 2 ? 659.25 : 880;
    this.tone(freq, 0.14, 'triangle', 0.14, freq * 1.18);
  }

  public playItemPickup(): void {
    this.tone(587.33, 0.12, 'triangle', 0.16);
    setTimeout(() => this.tone(783.99, 0.12, 'triangle', 0.16), 70);
    setTimeout(() => this.tone(1046.5, 0.22, 'triangle', 0.18), 140);
  }

  public playItemUse(kind: 'shield' | 'chiya' | 'lapsi' | 'bee'): void {
    if (kind === 'shield') {
      this.tone(330, 0.38, 'sine', 0.2, 660);
    } else if (kind === 'chiya') {
      this.playBoost(1.25);
    } else if (kind === 'lapsi') {
      this.tone(220, 0.2, 'square', 0.1, 95);
    } else {
      this.tone(540, 0.35, 'sawtooth', 0.12, 320);
    }
  }

  public playCollision(intensity = 0.6): void {
    const clamped = Math.max(0.15, Math.min(1, intensity));
    this.tone(130, 0.18, 'triangle', 0.22 * clamped, 42);
  }

  public playLap(isFinal: boolean): void {
    const notes = isFinal ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33, 739.99];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.22, 'triangle', 0.16), i * 80);
    });
  }

  public playFinish(won: boolean): void {
    const notes = won
      ? [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5]
      : [440, 523.25, 659.25, 587.33];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.28, 'triangle', 0.18), i * 110);
    });
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Gentle upbeat Himalayan pentatonic groove (D major pentatonic)
    const melody = [293.66, 0, 369.99, 440, 0, 587.33, 440, 369.99, 329.63, 0, 293.66, 369.99, 440, 0, 329.63, 0];
    const bass = [146.83, 0, 146.83, 0, 110.0, 0, 110.0, 0, 123.47, 0, 123.47, 0, 146.83, 0, 164.81, 0];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || !this.musicEnabled || this.ctx.state !== 'running') {
        return;
      }
      const m = melody[this.musicStep % melody.length];
      const b = bass[this.musicStep % bass.length];
      if (m > 0) this.tone(m, 0.24, 'triangle', 0.032);
      if (b > 0) this.tone(b, 0.28, 'sine', 0.042);
      this.musicStep++;
    }, 240);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
