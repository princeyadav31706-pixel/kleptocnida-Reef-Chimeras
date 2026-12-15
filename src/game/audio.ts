import type { BiomeId, SettingsConfig, StolenTraitId } from './types';

export class AdaptiveAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  // 4 Biome Depth Stems (crossfaded dynamically)
  private shallowsStemGain: GainNode | null = null;
  private labyrinthStemGain: GainNode | null = null;
  private twilightStemGain: GainNode | null = null;
  private abyssStemGain: GainNode | null = null;
  private padOsc1: OscillatorNode | null = null;
  private padOsc2: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private bossGain: GainNode | null = null;

  private stepTimer = 0;
  private stepIdx = 0;
  private whaleTimer = 14;
  private crackleTimer = 1.2;
  private heartTimer = 0;
  private sunOpenness = 0.4;
  private currentBiome: BiomeId = 'shallows';
  private bossActive = false;
  private feverActive = false;
  private settings: SettingsConfig;
  private spectrumBuf = new Uint8Array(new ArrayBuffer(32));

  constructor(settings: SettingsConfig) {
    this.settings = settings;
  }

  getSpectrumData(target: Uint8Array): void {
    if (!this.analyser) {
      target.fill(0);
      return;
    }
    this.analyser.getByteFrequencyData(this.spectrumBuf);
    target.set(this.spectrumBuf.subarray(0, target.length));
  }

  updateSettings(settings: SettingsConfig): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = settings.muted ? 0 : settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume * 0.44, now, 0.06);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume * 0.85, now, 0.04);
  }

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.18;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.analyser.smoothingTimeConstant = 0.78;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.settings.muted ? 0 : this.settings.masterVolume;

    this.waterFilter = this.ctx.createBiquadFilter();
    this.waterFilter.type = 'lowpass';
    this.waterFilter.frequency.value = 1600;
    this.waterFilter.Q.value = 0.8;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.settings.musicVolume * 0.44;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.settings.sfxVolume * 0.85;

    this.musicGain.connect(this.waterFilter);
    this.waterFilter.connect(this.compressor);
    this.sfxGain.connect(this.compressor);
    this.compressor.connect(this.analyser);
    this.analyser.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Stem gains
    this.shallowsStemGain = this.ctx.createGain();
    this.labyrinthStemGain = this.ctx.createGain();
    this.twilightStemGain = this.ctx.createGain();
    this.abyssStemGain = this.ctx.createGain();
    this.shallowsStemGain.gain.value = 1;
    this.labyrinthStemGain.gain.value = 0;
    this.twilightStemGain.gain.value = 0;
    this.abyssStemGain.gain.value = 0;

    this.shallowsStemGain.connect(this.musicGain);
    this.labyrinthStemGain.connect(this.musicGain);
    this.twilightStemGain.connect(this.musicGain);
    this.abyssStemGain.connect(this.musicGain);

    // Twilight resonant pads + Abyss sub-bass hydrophone stem
    this.padOsc1 = this.ctx.createOscillator();
    this.padOsc2 = this.ctx.createOscillator();
    this.subOsc = this.ctx.createOscillator();
    const padGain = this.ctx.createGain();
    const subGain = this.ctx.createGain();
    this.bossGain = this.ctx.createGain();

    this.padOsc1.type = 'sine';
    this.padOsc2.type = 'triangle';
    this.subOsc.type = 'sine';
    this.padOsc1.frequency.value = 110;
    this.padOsc2.frequency.value = 164.81;
    this.subOsc.frequency.value = 55;

    padGain.gain.value = 0.16;
    subGain.gain.value = 0.18;
    this.bossGain.gain.value = 0.0;

    this.padOsc1.connect(padGain);
    this.padOsc2.connect(padGain);
    padGain.connect(this.twilightStemGain);
    padGain.connect(this.musicGain);

    this.subOsc.connect(subGain);
    subGain.connect(this.abyssStemGain);

    const bossOsc = this.ctx.createOscillator();
    bossOsc.type = 'sawtooth';
    bossOsc.frequency.value = 73.42;
    const bossFilter = this.ctx.createBiquadFilter();
    bossFilter.type = 'lowpass';
    bossFilter.frequency.value = 260;
    bossOsc.connect(bossFilter);
    bossFilter.connect(this.bossGain);
    this.bossGain.connect(this.musicGain);

    this.padOsc1.start();
    this.padOsc2.start();
    this.subOsc.start();
    bossOsc.start();
  }

  update(
    dt: number,
    biome: BiomeId,
    inSunbeam: boolean,
    bossActive: boolean,
    lowHp: boolean,
    depthNorm = 0,
    feverActive = false
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.currentBiome = biome;
    this.bossActive = bossActive;
    this.feverActive = feverActive;

    const targetSun = inSunbeam ? 1.0 : 0.25;
    this.sunOpenness += (targetSun - this.sunOpenness) * Math.min(1, dt * 3);

    const now = this.ctx.currentTime;
    const biomeFreqs: Record<BiomeId, [number, number, number]> = {
      shallows: [130.81, 196.0, 65.41],
      labyrinth: [116.54, 174.61, 58.27],
      twilight: [98.0, 146.83, 49.0],
      abyss: [82.41, 123.47, 41.2],
    };
    const [p1, p2, sub] = biomeFreqs[biome];
    this.padOsc1?.frequency.setTargetAtTime(p1, now, 0.4);
    this.padOsc2?.frequency.setTargetAtTime(p2, now, 0.4);
    this.subOsc?.frequency.setTargetAtTime(sub, now, 0.4);

    // Smoothly crossfade 4 synchronized biome depth stems
    const sW = Math.max(0, 1 - depthNorm * 3.0);
    const lW = Math.max(0, 1 - Math.abs(depthNorm - 0.35) * 3.2);
    const tW = Math.max(0, 1 - Math.abs(depthNorm - 0.65) * 3.2);
    const aW = Math.max(0, (depthNorm - 0.55) * 2.3);
    this.shallowsStemGain?.gain.setTargetAtTime(sW, now, 0.25);
    this.labyrinthStemGain?.gain.setTargetAtTime(lW, now, 0.25);
    this.twilightStemGain?.gain.setTargetAtTime(tW + 0.25, now, 0.25);
    this.abyssStemGain?.gain.setTargetAtTime(aW, now, 0.25);

    const baseCutoff = biome === 'shallows' ? 1900 : biome === 'labyrinth' ? 1400 : biome === 'twilight' ? 980 : 680;
    const cutoff = baseCutoff + this.sunOpenness * 2100 + (feverActive ? 900 : 0);
    this.waterFilter?.frequency.setTargetAtTime(cutoff, now, 0.12);
    this.bossGain?.gain.setTargetAtTime(bossActive ? 0.16 : 0.0, now, 0.35);

    // Arpeggiator shifts timbre by depth (Plucked harp -> FM Bell -> Resonant Pad pulse)
    const stepInterval = feverActive ? 0.22 : bossActive ? 0.28 : biome === 'abyss' ? 0.62 : 0.42;
    this.stepTimer += dt;
    if (this.stepTimer >= stepInterval) {
      this.stepTimer = 0;
      this.playStemNote(depthNorm);
    }

    if (biome === 'shallows' || biome === 'labyrinth') {
      this.crackleTimer -= dt;
      if (this.crackleTimer <= 0) {
        this.crackleTimer = 0.45 + Math.random() * 1.4;
        this.playSnapCrackle();
      }
    }

    if (biome === 'twilight' || biome === 'abyss') {
      this.whaleTimer -= dt;
      if (this.whaleTimer <= 0) {
        this.whaleTimer = 16 + Math.random() * 14;
        this.playWhaleCall();
      }
    }

    if (lowHp) {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        this.heartTimer = 0.68;
        this.playHeartbeat();
      }
    }
  }

  private playStemNote(depthNorm: number): void {
    if (!this.ctx || !this.musicGain) return;
    const scales: Record<BiomeId, number[]> = {
      shallows: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
      labyrinth: [233.08, 261.63, 311.13, 349.23, 392.0, 466.16],
      twilight: [196.0, 220.0, 261.63, 293.66, 349.23, 392.0],
      abyss: [164.81, 196.0, 220.0, 246.94, 293.66, 329.63],
    };
    const scale = scales[this.currentBiome];
    const note = scale[(this.stepIdx * 3 + (this.bossActive ? 1 : 0)) % scale.length];
    this.stepIdx++;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    // FM Bell shimmer in Coral Labyrinth + Fever
    if (depthNorm > 0.22 && depthNorm < 0.6) {
      const mod = this.ctx.createOscillator();
      const mg = this.ctx.createGain();
      mod.frequency.setValueAtTime(note * 2.5, now);
      mg.gain.setValueAtTime(65, now);
      mg.gain.exponentialRampToValueAtTime(1, now + 0.35);
      mod.connect(mg);
      mg.connect(osc.frequency);
      mod.start(now);
      mod.stop(now + 0.38);
    }

    osc.type = this.feverActive || this.bossActive ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(note, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(this.bossActive || this.feverActive ? 0.13 : 0.085, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  private playSnapCrackle(): void {
    if (!this.ctx || !this.musicGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + Math.random() * 1400, now);
    osc.frequency.exponentialRampToValueAtTime(450, now + 0.025);
    g.gain.setValueAtTime(0.018, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  playLatch(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playFeverErupt(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    [330, 440, 659.25, 880].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      g.gain.setValueAtTime(0.15, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.35);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.38);
    });
  }

  playChainReaction(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.25);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  playCavitationShock(pan = 0): void {
    if (!this.ctx || this.settings.muted) return;
    const target = this.createPanNode(pan);
    if (!target) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  private playWhaleCall(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 1.8);
    osc.frequency.exponentialRampToValueAtTime(118, now + 3.2);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 3.6);
  }

  private playHeartbeat(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (const offset of [0, 0.16]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(64, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.12);
      g.gain.setValueAtTime(0.28, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.16);
    }
  }

  private createPanNode(pan: number): AudioNode | null {
    if (!this.ctx || !this.sfxGain) return null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(this.sfxGain);
      return panner;
    }
    return this.sfxGain;
  }

  playShoot(traitId: StolenTraitId, pan = 0): void {
    if (!this.ctx || this.settings.muted) return;
    const target = this.createPanNode(pan);
    if (!target) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (traitId === 'manowar' || traitId === 'box_jelly') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (traitId === 'cone_snail') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440 + Math.random() * 90, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.12);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    }
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playEatPrey(category: string, comboCount = 1, pan = 0): void {
    if (!this.ctx || this.settings.muted) return;
    const target = this.createPanNode(pan);
    if (!target) return;
    const now = this.ctx.currentTime;
    const pitchBoost = Math.min(2.0, 1 + Math.max(0, comboCount - 1) * 0.085);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (category === 'sponge' || category === 'mollusc') {
      // ASMR crisp chitin crunch
      osc.type = 'square';
      osc.frequency.setValueAtTime(240 * pitchBoost, now);
      osc.frequency.exponentialRampToValueAtTime(580 * pitchBoost, now + 0.075);
    } else if (category === 'algae') {
      // Bubbly solar fizz chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25 * pitchBoost, now);
      osc.frequency.exponentialRampToValueAtTime(880 * pitchBoost, now + 0.14);
    } else {
      // Elastic cnidarian slurp-pop
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260 * pitchBoost, now);
      osc.frequency.exponentialRampToValueAtTime(660 * pitchBoost, now + 0.11);
    }
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.17);

    // Musical marimba/kalimba overtone layer when feeding streak builds
    if (comboCount >= 2) {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const chimeFreq = pentatonic[(comboCount - 2) % pentatonic.length];
      const mOsc = this.ctx.createOscillator();
      const mg = this.ctx.createGain();
      mOsc.type = 'sine';
      mOsc.frequency.setValueAtTime(chimeFreq, now + 0.03);
      mg.gain.setValueAtTime(0.08, now + 0.03);
      mg.gain.exponentialRampToValueAtTime(0.0005, now + 0.24);
      mOsc.connect(mg);
      mg.connect(target);
      mOsc.start(now + 0.03);
      mOsc.stop(now + 0.25);
    }
  }

  playGrazeWhoosh(pan = 0): void {
    if (!this.ctx || this.settings.muted) return;
    const target = this.createPanNode(pan);
    if (!target) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playSnapCrit(pan = 0): void {
    if (!this.ctx || this.settings.muted) return;
    const target = this.createPanNode(pan);
    if (!target) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.07);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playRivalSteal(): void {
    if (!this.ctx || this.settings.muted || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [587.33, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      g.gain.setValueAtTime(0.13, now + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.24);
    });
  }

  playDash(pan = 0): void {
    if (!this.ctx || this.settings.muted) return;
    const target = this.createPanNode(pan);
    if (!target) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.22);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playShieldShatter(): void {
    if (!this.ctx || this.settings.muted || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980 + i * 240, now + i * 0.025);
      osc.frequency.exponentialRampToValueAtTime(320, now + i * 0.025 + 0.12);
      g.gain.setValueAtTime(0.11, now + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.025 + 0.13);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.025);
      osc.stop(now + i * 0.025 + 0.14);
    }
  }

  playBossSpawn(): void {
    if (!this.ctx || this.settings.muted || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(62, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 1.1);
    sg.gain.setValueAtTime(0.24, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.2);

    const ping = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(880, now + 0.1);
    pg.gain.setValueAtTime(0.16, now + 0.1);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    ping.connect(pg);
    pg.connect(this.sfxGain);
    ping.start(now + 0.1);
    ping.stop(now + 0.95);
  }

  playSonarPing(pan = 0): void {
    if (!this.ctx || this.settings.muted) return;
    const target = this.createPanNode(pan);
    if (!target) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120, now);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  playEvolutionFanfare(): void {
    if (!this.ctx || this.settings.muted || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      g.gain.setValueAtTime(0.14, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.4);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.42);
    });
  }

  playSolarChord(): void {
    if (!this.ctx || this.settings.muted || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (const freq of [523.25, 659.25, 783.99]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.04, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.48);
    }
  }

  playUiClick(): void {
    if (!this.ctx || this.settings.muted || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playCooldownReady(): void {
    if (!this.ctx || this.settings.muted || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}
