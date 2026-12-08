import { GameSettings } from '../types/game';

class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private waterfallGain: GainNode | null = null;
  private ambienceNodes: AudioNode[] = [];
  private currentMode: 'menu' | 'jungle' | 'temple' | 'cavern' | 'ruins' | 'sanctum' | null = null;

  private musicTimer: number | null = null;
  private birdTimer: number | null = null;
  private stepIndex = 0;
  private isPlayingMusic = false;
  private inCombat = false;

  private settings: GameSettings = {
    masterVolume: 0.75,
    musicVolume: 0.55,
    sfxVolume: 0.85,
    muted: false,
    mouseSensitivity: 1.0,
    atmosphereOverride: 'auto',
    shadowsEnabled: true,
  };

  public init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambientGain = this.ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.ambientGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 2-second pink/white noise buffer for wind, waterfalls, footsteps
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.15;
    }

    this.applyVolumes();
  }

  public updateSettings(next: GameSettings) {
    this.settings = next;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.45, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.9, now, 0.05);
    this.ambientGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.5, now, 0.08);
  }

  public setCombatIntensity(active: boolean) {
    this.inCombat = active;
  }

  public setWaterfallProximity(proximity01: number) {
    if (!this.ctx || !this.waterfallGain) return;
    const clamped = Math.max(0, Math.min(1, proximity01));
    this.waterfallGain.gain.setTargetAtTime(clamped * 0.42, this.ctx.currentTime, 0.15);
  }

  public startAmbience(mode: 'menu' | 'jungle' | 'temple' | 'cavern' | 'ruins' | 'sanctum') {
    this.init();
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer) return;
    if (this.currentMode === mode) return;

    this.stopAmbience();
    this.currentMode = mode;

    // 1. Continuous wind / cavern drone layer
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = mode === 'cavern' || mode === 'sanctum' ? 'lowpass' : 'bandpass';
    filter.frequency.value = mode === 'jungle' ? 520 : mode === 'temple' ? 320 : 180;
    filter.Q.value = mode === 'jungle' ? 0.7 : 1.8;

    const windGain = this.ctx.createGain();
    windGain.gain.value = mode === 'jungle' ? 0.18 : 0.12;

    noiseSrc.connect(filter);
    filter.connect(windGain);
    windGain.connect(this.ambientGain);
    noiseSrc.start();
    this.ambienceNodes.push(noiseSrc, filter, windGain);

    // 2. Waterfall spatial noise stream (modulated by distance)
    const wfSrc = this.ctx.createBufferSource();
    wfSrc.buffer = this.noiseBuffer;
    wfSrc.loop = true;

    const wfFilter = this.ctx.createBiquadFilter();
    wfFilter.type = 'lowpass';
    wfFilter.frequency.value = 1150;

    this.waterfallGain = this.ctx.createGain();
    this.waterfallGain.gain.value = mode === 'menu' ? 0.12 : 0;

    wfSrc.connect(wfFilter);
    wfFilter.connect(this.waterfallGain);
    this.waterfallGain.connect(this.ambientGain);
    wfSrc.start();
    this.ambienceNodes.push(wfSrc, wfFilter, this.waterfallGain);

    // 3. Deep temple/cavern harmonic resonance drone for subterranean/temple scenes
    if (mode === 'temple' || mode === 'cavern' || mode === 'sanctum' || mode === 'ruins') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = mode === 'cavern' ? 55 : mode === 'sanctum' ? 65.41 : 73.42;
      const droneGain = this.ctx.createGain();
      droneGain.gain.value = 0.08;
      osc.connect(droneGain);
      droneGain.connect(this.ambientGain);
      osc.start();
      this.ambienceNodes.push(osc, droneGain);
    }

    // 4. Jungle birds & wildlife calls
    if (mode === 'jungle' || mode === 'menu' || mode === 'ruins') {
      const scheduleBird = () => {
        if (this.currentMode !== mode) return;
        this.playBirdChirp();
        this.birdTimer = window.setTimeout(scheduleBird, 2400 + Math.random() * 4200);
      };
      this.birdTimer = window.setTimeout(scheduleBird, 900);
    }

    this.startMusicLoop();
  }

  public stopAmbience() {
    if (this.birdTimer !== null) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    for (const node of this.ambienceNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.ambienceNodes = [];
    this.waterfallGain = null;
    this.currentMode = null;
  }

  private startMusicLoop() {
    if (this.isPlayingMusic) return;
    this.isPlayingMusic = true;

    // D Dorian / Pentatonic ancient adventure motif (frequencies in Hz)
    const exploreScale = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0];
    const combatScale = [146.83, 155.56, 196.0, 207.65, 293.66, 311.13];

    const step = () => {
      if (!this.ctx || !this.musicGain) {
        this.musicTimer = window.setTimeout(step, 500);
        return;
      }
      if (this.ctx.state === 'running' && this.currentMode) {
        const now = this.ctx.currentTime;
        const scale = this.inCombat ? combatScale : exploreScale;
        const pattern = [0, 2, 4, 3, 5, 4, 2, 1];
        const idx = pattern[this.stepIndex % pattern.length];
        const freq = scale[idx % scale.length];

        // Warm marimba / plucked ancient harp voice
        if (this.stepIndex % 2 === 0 || this.inCombat) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = this.inCombat ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, now);

          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(this.inCombat ? 0.14 : 0.09, now + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + (this.inCombat ? 0.38 : 0.95));

          osc.connect(gain);
          gain.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 1.0);
        }

        // Low warm bass pulse every 4 beats
        if (this.stepIndex % 4 === 0) {
          const bass = this.ctx.createOscillator();
          const bGain = this.ctx.createGain();
          bass.type = 'triangle';
          const root = this.stepIndex % 8 === 0 ? 73.42 : 65.41;
          bass.frequency.setValueAtTime(root, now);

          bGain.gain.setValueAtTime(0.001, now);
          bGain.gain.exponentialRampToValueAtTime(this.inCombat ? 0.16 : 0.1, now + 0.08);
          bGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

          bass.connect(bGain);
          bGain.connect(this.musicGain);
          bass.start(now);
          bass.stop(now + 1.65);
        }

        this.stepIndex++;
      }
      const interval = this.inCombat ? 290 : 480;
      this.musicTimer = window.setTimeout(step, interval);
    };

    this.musicTimer = window.setTimeout(step, 300);
  }

  private playBirdChirp() {
    if (!this.ctx || !this.ambientGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 2);
    const baseFreq = 1650 + Math.random() * 900;

    for (let i = 0; i < notes; i++) {
      const start = now + i * 0.13;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, start);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.2 + Math.random() * 0.25), start + 0.05);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, start + 0.1);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.045, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(start);
      osc.stop(start + 0.12);
    }
  }

  public playFootstep(sprinting: boolean, surface: 'grass' | 'stone' = 'grass') {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = surface === 'stone' ? 900 + Math.random() * 250 : 480 + Math.random() * 140;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const vol = sprinting ? 0.18 : 0.11;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 1.2, 0.09);
  }

  public playJump() {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playSlash() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    filter.Q.value = 2.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, 0.2, 0.2);
  }

  public playEnemyHit() {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.13);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playPlayerHurt() {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playPuzzleChime(stepNumber = 1) {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    const freq = notes[(stepNumber - 1) % notes.length];

    [freq, freq * 1.5].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.2, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65 + idx * 0.1);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + 0.8);
    });
  }

  public playDoorOpen() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.35, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, 0, 1.55);

    this.playArtifactFanfare();
  }

  public playArtifactFanfare() {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440, 587.33];
    chord.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }

  public dispose() {
    this.stopAmbience();
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.isPlayingMusic = false;
  }
}

export const soundEngine = new ProceduralSoundEngine();
