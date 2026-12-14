/**
 * Procedural Web Audio synthesizer for Drift Arena 3D.
 * Zero external audio files required: generates engine RPM harmonics,
 * drift tire screech, nitro jet roar, stunt whooshes, collisions, and optional synth pulse music.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxCompressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private surgeNoiseBuf: AudioBuffer | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;

  private lastShooterFireMs = new Map<string, number>();
  private activeShooterVoices = new Map<string, { gain: GainNode; timerId: number }>();
  private activePulseVoices = 0;

  private soundVolume = 0.75;
  private musicVolume = 0.35;
  private muted = false;
  private visibilityPaused = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended' && !this.visibilityPaused) {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;
      if (ctx.state === 'suspended' && !this.visibilityPaused) {
        void ctx.resume().catch(() => {});
      }

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted || this.visibilityPaused ? 0 : 1;
      this.masterGain.connect(ctx.destination);

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.soundVolume;
      this.sfxGain.connect(this.masterGain);

      // Peak-controlled SFX dynamics compressor keeps rapid pulse tag bursts crystal-clear
      this.sfxCompressor = ctx.createDynamicsCompressor();
      this.sfxCompressor.threshold.value = -14;
      this.sfxCompressor.knee.value = 12;
      this.sfxCompressor.ratio.value = 6;
      this.sfxCompressor.attack.value = 0.002;
      this.sfxCompressor.release.value = 0.085;
      this.sfxCompressor.connect(this.sfxGain);

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.25;
      this.musicGain.connect(this.masterGain);

      // 1. Engine Synthesizer (dual detuned sawtooth/triangle harmonics through lowpass)
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 260;
      this.engineFilter.Q.value = 2.8;

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc1 = ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 55;

      this.engineOsc2 = ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 110;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);

      this.engineOsc1.start();
      this.engineOsc2.start();

      // 2. Shared Noise Buffer for Tire Screech & Nitro Roar
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;

      this.screechFilter = ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1450;
      this.screechFilter.Q.value = 5.5;

      this.screechGain = ctx.createGain();
      this.screechGain.gain.value = 0;

      screechSrc.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.sfxGain);
      screechSrc.start();

      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = noiseBuf;
      nitroSrc.loop = true;

      this.nitroFilter = ctx.createBiquadFilter();
      this.nitroFilter.type = 'bandpass';
      this.nitroFilter.frequency.value = 480;
      this.nitroFilter.Q.value = 1.2;

      this.nitroGain = ctx.createGain();
      this.nitroGain.gain.value = 0;

      nitroSrc.connect(this.nitroFilter);
      this.nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.sfxGain);
      nitroSrc.start();

      // 2B. Clean Futuristic Energy Thruster / Shield Surge Air Buffer
      const surgeLen = Math.floor(ctx.sampleRate * 0.24);
      const surgeBuf = ctx.createBuffer(1, surgeLen, ctx.sampleRate);
      const surgeData = surgeBuf.getChannelData(0);
      for (let i = 0; i < surgeLen; i++) {
        const t = i / ctx.sampleRate;
        const env = 0.35 + 0.65 * Math.exp(-t * 14);
        surgeData[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
      this.surgeNoiseBuf = surgeBuf;

      // 3. Lightweight procedural driving bassline pulse
      this.startMusicLoop();
      this.initialized = true;
    } catch {
      // Ignore environments without Web Audio
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const bassNotes = [55, 55, 65.41, 73.42, 55, 55, 82.41, 65.41]; // A1-C2-D2-E2 driving groove
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.musicVolume <= 0.01) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      const freq = bassNotes[this.musicStep % bassNotes.length];
      this.musicStep++;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(520, now);
      filt.frequency.exponentialRampToValueAtTime(140, now + 0.16);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 0.19);
    }, 220);
  }

  public setVisibilityPaused(paused: boolean): void {
    this.visibilityPaused = paused;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (paused) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.02);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.02);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.02);
      this.masterGain.gain.setTargetAtTime(0, now, 0.02);
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    }
  }

  public setVolumes(soundVolume: number, musicVolume: number, muted: boolean): void {
    this.soundVolume = soundVolume;
    this.musicVolume = musicVolume;
    this.muted = muted;

    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted || this.visibilityPaused ? 0 : 1, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(soundVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(musicVolume * 0.28, now, 0.03);
  }

  public updateContinuous(
    active: boolean,
    rpmRatio: number,
    throttle: boolean,
    driftIntensity: number,
    isBoosting: boolean,
    isAirborne: boolean
  ): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running' || this.visibilityPaused) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.05);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    // Engine pitch & tone
    const baseFreq = 46 + rpmRatio * 125 + (isBoosting ? 34 : 0);
    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineFilter?.frequency.setTargetAtTime(
      210 + rpmRatio * 950 + (throttle ? 260 : 0) + (isBoosting ? 550 : 0),
      now,
      0.05
    );
    this.engineGain?.gain.setTargetAtTime(
      0.075 + (throttle ? 0.045 : 0) + rpmRatio * 0.04,
      now,
      0.05
    );

    // Tire screech (suppressed when airborne)
    const screechLevel = isAirborne ? 0 : Math.min(0.22, driftIntensity * 0.22);
    this.screechGain?.gain.setTargetAtTime(screechLevel, now, 0.04);
    this.screechFilter?.frequency.setTargetAtTime(1280 + driftIntensity * 620, now, 0.05);

    // Nitro jet roar
    this.nitroGain?.gain.setTargetAtTime(isBoosting ? 0.22 : 0, now, 0.04);
    this.nitroFilter?.frequency.setTargetAtTime(isBoosting ? 640 : 350, now, 0.06);
  }

  public playStuntLaunch(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.28);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  public playLanding(intensity = 1): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);

    g.gain.setValueAtTime(0.28 * Math.min(1.4, intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playCollision(impact = 1): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.2);

    g.gain.setValueAtTime(Math.min(0.35, 0.12 + impact * 0.2), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playCheckpoint(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      g.gain.setValueAtTime(0.001, now + i * 0.055);
      g.gain.linearRampToValueAtTime(0.16, now + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.24);
    });
  }

  private connectSpatialOutput(gainValue: number, pan = 0): GainNode | null {
    if (!this.ctx || !this.sfxGain) return null;
    const dest: AudioNode = this.sfxCompressor ?? this.sfxGain;
    const g = this.ctx.createGain();
    g.gain.value = Math.max(0.001, Math.min(1.0, gainValue));

    if (Math.abs(pan) > 0.02 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.92, Math.min(0.92, pan));
      g.connect(panner);
      panner.connect(dest);
    } else {
      g.connect(dest);
    }
    return g;
  }

  /**
   * Clean arcade Pulse Tag emitter synth (non-violent sci-fi ion laser-tag chime).
   * Synchronized per emitter with fast tail ducking for crisp multiplayer feedback.
   */
  public playWeaponFire(
    style: 'kinetic' | 'plasma' | 'rail' = 'kinetic',
    opts?: { pan?: number; gainScale?: number; shooterKey?: string }
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    if (this.ctx.state !== 'running') return;

    const gainScale = opts?.gainScale ?? 1.0;
    if (gainScale <= 0.03) return;

    const shooterKey = opts?.shooterKey ?? 'local';
    const perfNow = performance.now();
    const lastMs = this.lastShooterFireMs.get(shooterKey) ?? 0;
    if (perfNow - lastMs < 58) return;
    if (this.activePulseVoices >= 5) return;
    this.lastShooterFireMs.set(shooterKey, perfNow);

    const now = this.ctx.currentTime;
    const pan = opts?.pan ?? 0;

    const prevVoice = this.activeShooterVoices.get(shooterKey);
    if (prevVoice) {
      clearTimeout(prevVoice.timerId);
      try {
        prevVoice.gain.gain.cancelScheduledValues(now);
        prevVoice.gain.gain.setValueAtTime(prevVoice.gain.gain.value, now);
        prevVoice.gain.gain.linearRampToValueAtTime(0.0001, now + 0.01);
      } catch {
        // Ignore already completed nodes
      }
      this.activeShooterVoices.delete(shooterKey);
      this.activePulseVoices = Math.max(0, this.activePulseVoices - 1);
    }

    const multiShooterDuck =
      this.activePulseVoices > 0 ? Math.max(0.72, 1 - this.activePulseVoices * 0.1) : 1.0;
    const masterOut = this.connectSpatialOutput(gainScale * multiShooterDuck * 0.42, pan);
    if (!masterOut) return;

    this.activePulseVoices++;
    let released = false;
    const releaseVoice = () => {
      if (released) return;
      released = true;
      const cur = this.activeShooterVoices.get(shooterKey);
      if (cur && cur.gain === masterOut) {
        this.activeShooterVoices.delete(shooterKey);
      }
      this.activePulseVoices = Math.max(0, this.activePulseVoices - 1);
    };

    const pulseDur = style === 'rail' ? 0.11 : 0.095;
    const timerId = window.setTimeout(releaseVoice, Math.ceil((pulseDur + 0.025) * 1000));
    this.activeShooterVoices.set(shooterKey, { gain: masterOut, timerId });

    const pitchVar = 0.96 + Math.random() * 0.08;
    const startFreq = (style === 'plasma' ? 1120 : style === 'rail' ? 1420 : 880) * pitchVar;
    const endFreq = (style === 'plasma' ? 420 : style === 'rail' ? 520 : 320) * pitchVar;

    // Layer 1: Smooth arcade pulse beam sweep
    const beamOsc = this.ctx.createOscillator();
    const beamFilter = this.ctx.createBiquadFilter();
    const beamGain = this.ctx.createGain();
    beamOsc.type = style === 'rail' ? 'triangle' : 'sine';
    beamOsc.frequency.setValueAtTime(startFreq, now);
    beamOsc.frequency.exponentialRampToValueAtTime(endFreq, now + pulseDur);

    beamFilter.type = 'lowpass';
    beamFilter.frequency.setValueAtTime(3400, now);
    beamFilter.frequency.exponentialRampToValueAtTime(750, now + pulseDur);

    beamGain.gain.setValueAtTime(0.001, now);
    beamGain.gain.linearRampToValueAtTime(0.68, now + 0.004);
    beamGain.gain.exponentialRampToValueAtTime(0.001, now + pulseDur);

    beamOsc.connect(beamFilter);
    beamFilter.connect(beamGain);
    beamGain.connect(masterOut);
    beamOsc.onended = releaseVoice;
    beamOsc.start(now);
    beamOsc.stop(now + pulseDur + 0.008);

    // Layer 2: Soft harmonic sparkle ping
    const harmonicOsc = this.ctx.createOscillator();
    const harmonicGain = this.ctx.createGain();
    harmonicOsc.type = 'triangle';
    harmonicOsc.frequency.setValueAtTime(startFreq * 1.5, now);
    harmonicOsc.frequency.exponentialRampToValueAtTime(endFreq * 1.25, now + 0.055);
    harmonicGain.gain.setValueAtTime(0.001, now);
    harmonicGain.gain.linearRampToValueAtTime(0.24, now + 0.003);
    harmonicGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    harmonicOsc.connect(harmonicGain);
    harmonicGain.connect(masterOut);
    harmonicOsc.start(now);
    harmonicOsc.stop(now + 0.065);
  }

  public playTargetHit(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.07);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playTargetDestroy(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    const now = this.ctx.currentTime;
    [587.33, 880.0, 1174.66].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.18, now + i * 0.045 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.26);
    });
  }

  public playUnlockSuccess(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.22, now + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.3);
    });
  }

  public playIncomingDamage(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.14);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playVehicleExplosion(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    const now = this.ctx.currentTime;
    // Futuristic shield-recharge / pit-teleport warp downsweep (non-violent)
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.42);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playMissileLaunch(opts?: { pan?: number; gainScale?: number }): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    if (this.ctx.state !== 'running') return;
    const gainScale = opts?.gainScale ?? 1.0;
    if (gainScale <= 0.03) return;

    const now = this.ctx.currentTime;
    const masterOut = this.connectSpatialOutput(gainScale * 0.55, opts?.pan ?? 0);
    if (!masterOut) return;

    // 1. Magnetic Surge Pod rising synth launch
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.45, now + 0.015);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(oscGain);
    oscGain.connect(masterOut);
    osc.start(now);
    osc.stop(now + 0.28);

    // 2. Smooth futuristic energy thruster whoosh
    if (this.surgeNoiseBuf) {
      const whooshSrc = this.ctx.createBufferSource();
      whooshSrc.buffer = this.surgeNoiseBuf;
      whooshSrc.loop = true;
      whooshSrc.playbackRate.setValueAtTime(0.85, now);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1850, now + 0.14);
      bp.frequency.exponentialRampToValueAtTime(720, now + 0.30);
      bp.Q.value = 1.6;

      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(0.45, now + 0.03);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.30);

      whooshSrc.connect(bp);
      bp.connect(wg);
      wg.connect(masterOut);
      whooshSrc.start(now);
      whooshSrc.stop(now + 0.32);
    }
  }

  public playMissileImpact(opts?: { pan?: number; gainScale?: number }): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    if (this.ctx.state !== 'running') return;
    const gainScale = opts?.gainScale ?? 1.0;
    if (gainScale <= 0.03) return;

    const now = this.ctx.currentTime;
    const masterOut = this.connectSpatialOutput(gainScale * 0.58, opts?.pan ?? 0);
    if (!masterOut) return;

    // Harmonic EMP shield pulse ring (non-violent resonance burst)
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(62, now + 0.28);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    sub.connect(subGain);
    subGain.connect(masterOut);
    sub.start(now);
    sub.stop(now + 0.34);

    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(880, now);
    chime.frequency.exponentialRampToValueAtTime(440, now + 0.22);
    chimeGain.gain.setValueAtTime(0.32, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    chime.connect(chimeGain);
    chimeGain.connect(masterOut);
    chime.start(now);
    chime.stop(now + 0.27);
  }

  public playVictoryFanfare(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.visibilityPaused) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.085);
      g.gain.setValueAtTime(0.001, now + i * 0.085);
      g.gain.linearRampToValueAtTime(0.24, now + i * 0.085 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.44);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.activeShooterVoices.forEach((v) => clearTimeout(v.timerId));
    this.activeShooterVoices.clear();
    this.lastShooterFireMs.clear();
    this.activePulseVoices = 0;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
