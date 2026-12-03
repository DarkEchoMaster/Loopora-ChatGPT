// Real-time Web Audio API music synthesizer for Loopora Stories
// Generates distinct, pleasant looping musical arrangements for every story track
// with zero external network or CORS dependencies.

interface TrackRecipe {
  bpm: number;
  chords: number[][]; // MIDI note numbers per bar
  melody: (number | null)[]; // 8 eighth-note steps per bar (MIDI notes or null)
  waveform: OscillatorType;
  bassWaveform: OscillatorType;
  cutoffHz: number;
  hasBeat: boolean;
  padGain: number;
  leadGain: number;
}

const TRACK_RECIPES: Record<string, TrackRecipe> = {
  'Midnight Loop': {
    bpm: 78,
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [52, 55, 59, 62], // Em7
      [50, 53, 57, 60], // Dm7
      [48, 52, 55, 59]  // Cmaj7
    ],
    melody: [72, null, 76, 74, null, 72, 69, null],
    waveform: 'triangle',
    bassWaveform: 'sine',
    cutoffHz: 1100,
    hasBeat: true,
    padGain: 0.055,
    leadGain: 0.05
  },
  'Emerald Skies': {
    bpm: 108,
    chords: [
      [57, 60, 64], // Am
      [53, 57, 60], // F
      [48, 52, 55], // C
      [55, 59, 62]  // G
    ],
    melody: [69, 72, 76, 72, 79, 76, 74, 72],
    waveform: 'sawtooth',
    bassWaveform: 'triangle',
    cutoffHz: 1650,
    hasBeat: true,
    padGain: 0.035,
    leadGain: 0.045
  },
  'Morning Espresso': {
    bpm: 92,
    chords: [
      [55, 59, 62], // G
      [50, 54, 57], // D
      [52, 55, 59], // Em
      [48, 52, 55]  // C
    ],
    melody: [67, 71, 74, null, 76, 74, 71, null],
    waveform: 'sine',
    bassWaveform: 'triangle',
    cutoffHz: 1450,
    hasBeat: false,
    padGain: 0.05,
    leadGain: 0.065
  },
  'Golden Hour': {
    bpm: 84,
    chords: [
      [48, 52, 55, 59, 62], // Cmaj9
      [57, 61, 64, 67],     // A7
      [50, 53, 57, 60, 64], // Dm9
      [55, 59, 62, 65]      // G7
    ],
    melody: [74, null, 72, 71, 69, null, 72, 74],
    waveform: 'triangle',
    bassWaveform: 'sine',
    cutoffHz: 1200,
    hasBeat: true,
    padGain: 0.05,
    leadGain: 0.05
  },
  'City Lights': {
    bpm: 116,
    chords: [
      [52, 55, 59], // Em
      [48, 52, 55], // C
      [55, 59, 62], // G
      [50, 54, 57]  // D
    ],
    melody: [76, 74, 71, 74, 76, null, 79, 76],
    waveform: 'triangle',
    bassWaveform: 'sawtooth',
    cutoffHz: 1750,
    hasBeat: true,
    padGain: 0.045,
    leadGain: 0.055
  },
  'Night Drive': {
    bpm: 100,
    chords: [
      [50, 53, 57], // Dm
      [46, 50, 53], // Bb
      [53, 57, 60], // F
      [48, 52, 55]  // C
    ],
    melody: [69, null, 72, 74, 72, null, 69, 65],
    waveform: 'sawtooth',
    bassWaveform: 'triangle',
    cutoffHz: 1250,
    hasBeat: true,
    padGain: 0.035,
    leadGain: 0.045
  },
  'Velvet Horizon': {
    bpm: 64,
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [48, 52, 55, 59], // Cmaj7
      [57, 60, 64, 67], // Am7
      [55, 59, 62, 67]  // G6
    ],
    melody: [76, null, null, 74, 72, null, null, 69],
    waveform: 'sine',
    bassWaveform: 'sine',
    cutoffHz: 950,
    hasBeat: false,
    padGain: 0.06,
    leadGain: 0.045
  }
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class StoryAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private stepTimer: number | null = null;
  private currentTrack: string | null = null;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.75;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return ctx.state === 'running';
  }

  public isSuspended(): boolean {
    return this.ctx?.state === 'suspended';
  }

  public getActiveTrack(): string | null {
    return this.currentTrack;
  }

  private playTone(
    freq: number,
    durationSec: number,
    peakGain: number,
    type: OscillatorType,
    cutoffHz: number,
    attackSec = 0.02
  ) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attackSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  private playKick() {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(master);

    osc.start(now);
    osc.stop(now + 0.18);
  }

  private playHiHat() {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.04);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.038);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    noise.start(now);
  }

  private scheduleStep(recipe: TrackRecipe, stepMs: number) {
    const stepDurationSec = stepMs / 1000;
    const barIndex = Math.floor(this.stepIndex / 8) % recipe.chords.length;
    const stepInBar = this.stepIndex % 8;
    const chord = recipe.chords[barIndex];

    // Trigger lush chord pad on beat 1 of each bar
    if (stepInBar === 0) {
      const barDurationSec = stepDurationSec * 7.6;
      chord.forEach((midi) => {
        this.playTone(
          midiToFreq(midi),
          barDurationSec,
          recipe.padGain / Math.max(1, chord.length * 0.65),
          recipe.waveform,
          recipe.cutoffHz,
          0.08
        );
      });
      // Bass root note
      this.playTone(
        midiToFreq(chord[0] - 12),
        stepDurationSec * 3.8,
        0.085,
        recipe.bassWaveform,
        520,
        0.02
      );
    }

    // Secondary bass pulse on beat 3
    if (stepInBar === 4) {
      this.playTone(
        midiToFreq(chord[0] - 12),
        stepDurationSec * 3.5,
        0.07,
        recipe.bassWaveform,
        500,
        0.02
      );
    }

    // Melodic note
    const melodyMidi = recipe.melody[stepInBar];
    if (melodyMidi !== null) {
      const offsetShift = barIndex % 2 === 1 ? -2 : 0;
      this.playTone(
        midiToFreq(melodyMidi + offsetShift),
        stepDurationSec * 1.45,
        recipe.leadGain,
        recipe.waveform,
        recipe.cutoffHz * 1.15,
        0.015
      );
    }

    // Gentle percussion groove
    if (recipe.hasBeat) {
      if (stepInBar === 0 || stepInBar === 4) {
        this.playKick();
      }
      if (stepInBar % 2 === 1) {
        this.playHiHat();
      }
    }

    this.stepIndex += 1;
  }

  public async play(trackTitle: string): Promise<boolean> {
    const recipe = TRACK_RECIPES[trackTitle] || TRACK_RECIPES['Midnight Loop'];

    if (this.currentTrack === trackTitle && this.stepTimer !== null) {
      return this.unlock();
    }

    this.stop();
    this.currentTrack = trackTitle;
    this.stepIndex = 0;

    const unlocked = await this.unlock();
    if (!unlocked) {
      // Keep currentTrack set so caller knows autoplay was blocked and can retry on interaction
      return false;
    }

    const eighthMs = Math.round((60 / recipe.bpm / 2) * 1000);
    this.scheduleStep(recipe, eighthMs);
    this.stepTimer = window.setInterval(() => {
      if (this.ctx?.state === 'running') {
        this.scheduleStep(recipe, eighthMs);
      }
    }, eighthMs);

    return true;
  }

  public stop() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    this.currentTrack = null;
    this.stepIndex = 0;

    // Smoothly reset master gain to prevent clicks when stopping
    if (this.ctx && this.masterGain && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(0.0001, now);
      this.masterGain.gain.linearRampToValueAtTime(0.75, now + 0.04);
    }
  }
}

export const storyAudio = new StoryAudioEngine();
