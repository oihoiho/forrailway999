import { getSceneIndex, smoothstep } from '../engine/timeline';

type CueType = 'reverse' | 'impact' | 'whoosh';

interface Cue {
  p: number;
  type: CueType;
  strength: number;
  duration?: number;
}

const CUES: Cue[] = [
  { p: 0.033, type: 'reverse', strength: 0.16, duration: 2.8 },
  { p: 0.093, type: 'whoosh', strength: 0.16, duration: 1.1 },
  { p: 0.206, type: 'whoosh', strength: 0.14, duration: 1.2 },
  { p: 0.226, type: 'reverse', strength: 0.16, duration: 1.8 },
  { p: 0.326, type: 'impact', strength: 0.28 },
  { p: 0.36, type: 'impact', strength: 0.5 },
  { p: 0.404, type: 'reverse', strength: 0.22, duration: 2.5 },
  { p: 0.47, type: 'impact', strength: 0.36 },
  { p: 0.59, type: 'impact', strength: 0.3 },
  { p: 0.62, type: 'reverse', strength: 0.17, duration: 1.9 },
  { p: 0.72, type: 'whoosh', strength: 0.18, duration: 1.2 },
  { p: 0.752, type: 'impact', strength: 0.3 },
  { p: 0.804, type: 'reverse', strength: 0.18, duration: 1.7 },
  { p: 0.84, type: 'reverse', strength: 0.34, duration: 2.3 },
  { p: 0.875, type: 'impact', strength: 0.78 },
  { p: 0.895, type: 'impact', strength: 0.95 },
];

const NOTE_SCALES: number[][] = [
  [293.66, 440.0, 523.25, 392.0], // intro
  [349.23, 440.0, 523.25, 392.0, 587.33], // process
  [293.66, 440.0, 587.33, 698.46, 523.25], // identity
  [349.23, 392.0, 523.25, 587.33, 440.0], // philosophy
  [392.0, 523.25, 587.33, 698.46, 783.99], // work
  [293.66, 440.0, 587.33, 880.0, 1174.66], // reveal
];

export class Soundtrack {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private wetSend: GainNode | null = null;
  private delaySend: GainNode | null = null;

  private droneGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private airGain: GainNode | null = null;
  private subGain: GainNode | null = null;
  private shimmerGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private reverseBuffer: AudioBuffer | null = null;

  private built = false;
  private enabled = false;
  private lastP = -1;
  private lastAutomation = 0;
  private nextNoteTime = 0;
  private noteIndex = 0;
  private suspendTimer = 0;

  get isEnabled(): boolean {
    return this.enabled;
  }

  get isRunning(): boolean {
    return this.ctx?.state === 'running' && this.enabled;
  }

  async enable(): Promise<boolean> {
    try {
      if (!this.ctx) this.createContext();
      const ctx = this.ctx;
      if (!ctx) return false;
      if (ctx.state !== 'running') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') {
        this.enabled = false;
        return false;
      }
      window.clearTimeout(this.suspendTimer);
      this.enabled = true;
      this.lastP = -1;
      this.nextNoteTime = ctx.currentTime + 0.25;
      if (this.master) {
        this.master.gain.cancelScheduledValues(ctx.currentTime);
        this.master.gain.setTargetAtTime(0.8, ctx.currentTime, 0.55);
      }
      return true;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  disable(): void {
    this.enabled = false;
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    window.clearTimeout(this.suspendTimer);
    this.suspendTimer = window.setTimeout(() => {
      if (!this.enabled && this.ctx?.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    }, 900);
  }

  update(p: number, velocity: number, dt: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || ctx.state !== 'running' || !this.master) return;
    if (dt <= 0) return;
    const now = ctx.currentTime;

    // Cues fire when the smoothed timeline crosses an upward threshold.
    if (this.lastP >= 0 && p > this.lastP) {
      const jump = p - this.lastP;
      if (jump < 0.13) {
        for (const cue of CUES) {
          if (this.lastP < cue.p && p >= cue.p) {
            this.fireCue(cue, now + 0.01);
          }
        }
      } else {
        this.nextNoteTime = now + 0.3;
      }
    }
    this.lastP = p;
    if (p >= 0.916) {
      this.master.gain.setTargetAtTime(0.0, now, 0.05);
      return;
    }

    // Slow layer automation, throttled so we do not spam the audio graph.
    if (now - this.lastAutomation > 0.12) {
      this.lastAutomation = now;
      const filmGain = this.filmGain(p);
      this.master.gain.setTargetAtTime(Math.max(0.0001, filmGain * 0.82), now, 0.28);

      if (this.droneFilter) {
        this.droneFilter.frequency.setTargetAtTime(210 + 310 * smoothstep(0.0, 0.86, p), now, 0.6);
      }
      if (this.droneGain) {
        this.droneGain.gain.setTargetAtTime(0.2 + 0.1 * smoothstep(0.15, 0.85, p), now, 0.5);
      }
      if (this.padGain) {
        const pad = 0.2 + 0.17 * smoothstep(0.12, 0.84, p) + 0.06 * smoothstep(0.84, 0.89, p);
        this.padGain.gain.setTargetAtTime(pad, now, 0.6);
      }
      if (this.padFilter) {
        this.padFilter.frequency.setTargetAtTime(950 + 1000 * smoothstep(0.3, 0.88, p), now, 0.7);
      }
      if (this.airGain) {
        this.airGain.gain.setTargetAtTime(0.026 + 0.025 * smoothstep(0.1, 0.84, p), now, 0.7);
      }
      if (this.subGain) {
        const sub = 0.1 + 0.16 * smoothstep(0.34, 0.86, p);
        this.subGain.gain.setTargetAtTime(sub, now, 0.5);
      }
      if (this.shimmerGain) {
        const scene = getSceneIndex(p);
        const shim = scene === 0 ? 0.4 : scene < 3 ? 0.65 : scene < 5 ? 0.78 : 0.95;
        this.shimmerGain.gain.setTargetAtTime(shim * smoothstep(0.025, 0.075, p), now, 0.4);
      }
    }

    // Sparse tonal particles and a rising run in the reveal.
    if (p > 0.028 && p < 0.902) {
      if (this.nextNoteTime < now - 0.25) this.nextNoteTime = now + 0.18;
      const scene = Math.min(5, getSceneIndex(p));
      const interval = scene === 0 ? 0.78 : scene === 1 ? 0.52 : scene === 2 ? 0.36 : scene === 3 ? 0.46 : scene === 4 ? 0.3 : 0.16;
      const horizon = now + 0.28;
      let guard = 0;
      while (this.nextNoteTime < horizon && guard < 6) {
        this.scheduleTone(this.nextNoteTime, scene, p, velocity);
        this.nextNoteTime += interval;
        guard += 1;
      }
    }
  }

  /* --------------------------- graph setup -------------------------- */

  private createContext(): void {
    const AudioCtor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 20;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.35;
    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.master = master;

    // Long reverb made from a synthesized decaying noise impulse.
    const reverb = ctx.createConvolver();
    reverb.buffer = this.makeImpulse(ctx, 5.6, 2.7);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    reverb.connect(wet);
    wet.connect(master);
    this.wetSend = ctx.createGain();
    this.wetSend.gain.value = 0.65;
    this.wetSend.connect(reverb);

    // Echo network with filtered feedback.
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.43;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2400;
    const delaySend = ctx.createGain();
    delaySend.gain.value = 0.4;
    delaySend.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delay.connect(master);
    delay.connect(this.wetSend);
    this.delaySend = delaySend;

    this.noiseBuffer = this.makeNoise(ctx, 2.5, false);
    this.reverseBuffer = this.makeNoise(ctx, 3.2, true);

    this.buildDrone(ctx);
    this.buildPad(ctx);
    this.buildAir(ctx);
    this.buildSub(ctx);
    this.shimmerGain = ctx.createGain();
    this.shimmerGain.gain.value = 0.4;
    this.shimmerGain.connect(master);
    this.built = true;
  }

  private makeImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let smooth = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        const white = Math.random() * 2 - 1;
        smooth = smooth * 0.72 + white * 0.28;
        const env = Math.pow(1 - t, decay) * (1 - Math.exp(-t * 26));
        data[i] = smooth * env;
      }
    }
    return buffer;
  }

  private makeNoise(ctx: AudioContext, seconds: number, reverse: boolean): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let smooth = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        smooth = smooth * 0.84 + (Math.random() * 2 - 1) * 0.16;
        const env = reverse ? Math.pow(t, 2.2) * (1 - smoothstep(0.93, 1, t)) : 1;
        data[i] = smooth * env;
      }
    }
    return buffer;
  }

  private makeOsc(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    detune: number,
    gainValue: number,
    destination: AudioNode,
  ): OscillatorNode {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    const g = ctx.createGain();
    g.gain.value = gainValue;
    osc.connect(g);
    g.connect(destination);
    osc.start();
    return osc;
  }

  private buildDrone(ctx: AudioContext): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    filter.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.value = 0.25;
    filter.connect(gain);
    gain.connect(this.master!);
    gain.connect(this.wetSend!);
    this.droneFilter = filter;
    this.droneGain = gain;

    this.makeOsc(ctx, 'sawtooth', 73.42, -7, 0.2, filter);
    this.makeOsc(ctx, 'sawtooth', 73.42, 9, 0.16, filter);
    this.makeOsc(ctx, 'triangle', 110.0, 4, 0.13, filter);
    this.makeOsc(ctx, 'sine', 146.83, -3, 0.12, filter);
    this.makeOsc(ctx, 'triangle', 220.0, 6, 0.07, filter);

    // A very slow breathing LFO on the drone gain.
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.065;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.045;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();

    const filterLfo = ctx.createOscillator();
    filterLfo.type = 'sine';
    filterLfo.frequency.value = 0.047;
    const filterLfoGain = ctx.createGain();
    filterLfoGain.gain.value = 42;
    filterLfo.connect(filterLfoGain);
    filterLfoGain.connect(filter.frequency);
    filterLfo.start();
  }

  private buildPad(ctx: AudioContext): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0.22;
    filter.connect(gain);
    gain.connect(this.master!);
    gain.connect(this.wetSend!);
    this.padFilter = filter;
    this.padGain = gain;

    const voices: Array<[OscillatorType, number, number, number, number]> = [
      ['triangle', 146.83, -6, 0.055, -0.55],
      ['triangle', 146.83, 7, 0.05, 0.55],
      ['sine', 220.0, 0, 0.052, -0.35],
      ['triangle', 220.0, 6, 0.045, 0.35],
      ['sine', 261.63, -4, 0.042, 0.15],
      ['triangle', 329.63, 5, 0.036, -0.45],
      ['sine', 349.23, -3, 0.034, 0.48],
      ['sine', 440.0, 4, 0.028, -0.22],
      ['sine', 587.33, -5, 0.015, 0.3],
    ];

    voices.forEach(([type, freq, detune, level, pan], index) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = level;
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (panner) panner.pan.value = pan;
      osc.connect(g);
      if (panner) {
        g.connect(panner);
        panner.connect(filter);
      } else {
        g.connect(filter);
      }
      // Slow individual movement keeps the pad from sounding static.
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.029 + index * 0.011;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = level * 0.42;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      lfo.start();
      osc.start();
    });
  }

  private buildAir(ctx: AudioContext): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 760;
    bp.Q.value = 0.65;
    const g = ctx.createGain();
    g.gain.value = 0.04;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master!);
    g.connect(this.wetSend!);
    src.start();
    this.airGain = g;

    // Slow filter motion for the air layer.
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.052;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 190;
    lfo.connect(lfoGain);
    lfoGain.connect(bp.frequency);
    lfo.start();
  }

  private buildSub(ctx: AudioContext): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 36.71;
    const gain = ctx.createGain();
    gain.gain.value = 0.12;
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start();
    this.subGain = gain;
  }

  private filmGain(p: number): number {
    let g = 0;
    g += 0.74 * smoothstep(0.02, 0.078, p);
    g += 0.12 * smoothstep(0.34, 0.84, p);
    g += 0.24 * smoothstep(0.84, 0.89, p);
    g *= 1 - smoothstep(0.894, 0.914, p);
    return g;
  }

  /* ----------------------------- cues ------------------------------- */

  private fireCue(cue: Cue, when: number): void {
    if (cue.type === 'impact') {
      this.playImpact(when, cue.strength);
    } else if (cue.type === 'reverse') {
      this.playReverse(when, cue.duration ?? 2.0, cue.strength);
    } else {
      this.playWhoosh(when, cue.duration ?? 1.2, cue.strength);
    }
  }

  private playImpact(when: number, strength: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.wetSend) return;

    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(98, when);
    boom.frequency.exponentialRampToValueAtTime(35, when + 1.5);
    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.0001, when);
    boomGain.gain.exponentialRampToValueAtTime(strength * 0.62, when + 0.025);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, when + 3.4);
    boom.connect(boomGain);
    boomGain.connect(this.master);
    boomGain.connect(this.wetSend);
    boom.start(when);
    boom.stop(when + 3.6);

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, when);
      lp.frequency.exponentialRampToValueAtTime(110, when + 0.8);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(strength * 0.34, when + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 1.1);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      g.connect(this.wetSend);
      src.start(when, 0, 1.3);
    }

    // A bright halo of tuned tones above the impact.
    this.playTone(587.33, when + 0.03, 3.6, strength * 0.06, 'sine', 0);
    this.playTone(880.0, when + 0.05, 3.0, strength * 0.035, 'sine', 0.35);
  }

  private playReverse(when: number, duration: number, strength: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.wetSend || !this.reverseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.reverseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(420, when);
    filter.frequency.exponentialRampToValueAtTime(3600, when + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(strength, when + duration * 0.93);
    g.gain.exponentialRampToValueAtTime(0.0001, when + duration + 0.35);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    g.connect(this.wetSend);
    src.start(when);
    src.stop(when + duration + 0.45);
  }

  private playWhoosh(when: number, duration: number, strength: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.wetSend || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(260, when);
    filter.frequency.exponentialRampToValueAtTime(2100, when + duration * 0.55);
    filter.frequency.exponentialRampToValueAtTime(420, when + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(strength, when + duration * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, when + duration + 0.2);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    g.connect(this.wetSend);
    src.start(when);
    src.stop(when + duration + 0.3);
  }

  private playTone(
    freq: number,
    when: number,
    duration: number,
    gainValue: number,
    type: OscillatorType,
    pan: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.wetSend || !this.delaySend) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    const attack = Math.min(1.4, duration * 0.22);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(g);
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      g.connect(panner);
      panner.connect(this.master);
      panner.connect(this.wetSend);
      panner.connect(this.delaySend);
    } else {
      g.connect(this.master);
      g.connect(this.wetSend);
      g.connect(this.delaySend);
    }
    osc.start(when);
    osc.stop(when + duration + 0.08);
  }

  private scheduleTone(when: number, scene: number, p: number, velocity: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const scale = NOTE_SCALES[scene] ?? NOTE_SCALES[0];
    this.noteIndex = (this.noteIndex + 1) % scale.length;
    const idx = (this.noteIndex + Math.floor(Math.random() * 2)) % scale.length;
    const freq = scale[idx];
    const intensity = 1 + Math.min(0.55, Math.abs(velocity) * 0.5);
    const baseGain = scene === 5 ? 0.055 : 0.034;
    const gainValue = baseGain * intensity * (0.75 + Math.random() * 0.4);
    const duration = scene === 5 ? 1.3 : 2.2 + Math.random() * 2.0;
    const pan = Math.random() * 1.1 - 0.55;
    this.playTone(freq, when, duration, gainValue, Math.random() < 0.35 ? 'triangle' : 'sine', pan);
    // High octave sparkle, sparse.
    if (Math.random() < 0.34) {
      this.playTone(freq * 2, when + 0.03 + Math.random() * 0.08, duration * 0.6, gainValue * 0.3, 'sine', -pan);
    }
    if (scene === 5 && Math.random() < 0.55) {
      this.playTone(freq * 2, when + 0.07, 1.0, gainValue * 0.38, 'sine', pan * 0.5);
    }
    void ctx;
    void p;
  }
}
