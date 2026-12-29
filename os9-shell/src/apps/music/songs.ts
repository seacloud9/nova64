// The built-in songs. Each is a score plus a few synth voices, rendered on the
// device the first time it is needed, so they add no downloads.
import { seededRandom } from '../../wallpapers/currents';

const RATE = 32000;
/** Room for the last notes to ring out. */
const TAIL = 3;
/** Browsers visit every note on every tick, so a whole song at once takes
 *  minutes. In short pieces it takes a second or two. */
const BARS_PER_PIECE = 2;
const PIECES_AT_ONCE = 4;

/** A note: [beat within the bar, MIDI pitch, length in beats]. */
type Note = [beat: number, pitch: number, beats: number];

export interface Song {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  bars: number;
  compose(desk: Desk): void;
}

interface Tone {
  type?: OscillatorType | PeriodicWave;
  gain: number;
  attack?: number;
  release?: number;
  /** Volume held after the first moment, 0 to 1. Low values sound plucked. */
  sustain?: number;
  /** Low-pass filter start, and where it closes to. */
  cutoff?: number;
  cutoffEnd?: number;
  /** Detuned copies, in cents. */
  spread?: number[];
  pan?: number;
  out?: AudioNode;
}

const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

class Desk {
  readonly beat: number;
  readonly dry: GainNode;
  readonly hall: GainNode;
  readonly echo: GainNode;
  /** Pads and basses go here, so the kick can duck them. */
  readonly bed: GainNode;
  /** For the scores. Every piece sees the same numbers, so they agree on the notes. */
  readonly random = seededRandom(64);
  private grain = seededRandom(7);
  private noise: AudioBuffer;

  /** Only sounds that start between `from` and `to` are made; the rest belong to other pieces. */
  constructor(
    readonly ctx: OfflineAudioContext,
    song: Song,
    private from: number,
    private to: number
  ) {
    this.beat = 60 / song.bpm;
    this.dry = ctx.createGain();
    this.dry.connect(ctx.destination);
    this.bed = ctx.createGain();
    this.bed.connect(this.dry);

    this.noise = ctx.createBuffer(1, RATE, RATE);
    const hiss = this.noise.getChannelData(0);
    for (let i = 0; i < hiss.length; i++) hiss[i] = this.grain() * 2 - 1;

    const room = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, RATE * 2.4, RATE);
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = (this.grain() * 2 - 1) * (1 - i / data.length) ** 3;
    }
    room.buffer = impulse;
    this.hall = ctx.createGain();
    this.hall.connect(room).connect(ctx.destination);

    this.echo = ctx.createGain();
    const delay = ctx.createDelay(2);
    delay.delayTime.value = this.beat * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    this.echo.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(this.dry);
    delay.connect(this.hall);
  }

  /** Seconds at a bar and beat. */
  at(bar: number, beat = 0) {
    return (bar * 4 + beat) * this.beat;
  }

  /** The start time within this piece, or null when another piece plays the sound. */
  private local(start: number): number | null {
    return start >= this.from && start < this.to ? start - this.from : null;
  }

  /** A bus that feeds the dry mix plus some hall and echo. */
  bus(level: number, hall = 0, echo = 0, into: AudioNode = this.dry) {
    const bus = this.ctx.createGain();
    bus.gain.value = level;
    bus.connect(into);
    for (const [amount, send] of [[hall, this.hall], [echo, this.echo]] as const) {
      if (!amount) continue;
      const tap = this.ctx.createGain();
      tap.gain.value = amount;
      bus.connect(tap).connect(send);
    }
    return bus;
  }

  tone(when: number, pitch: number, seconds: number, t: Tone) {
    const start = this.local(when);
    if (start === null) return;
    const { ctx } = this;
    const { attack = 0.005, release = 0.08, sustain = 1, spread = [0], type = 'sine' } = t;
    const end = start + Math.max(seconds, attack);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(t.gain, start + attack);
    level.gain.setTargetAtTime(t.gain * sustain, start + attack, sustain < 1 ? seconds / 3 : 1);
    level.gain.setTargetAtTime(0, end, release / 4);

    let tail: AudioNode = level;
    if (t.cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.Q.value = 1.2;
      filter.frequency.setValueAtTime(t.cutoff, start);
      if (t.cutoffEnd) filter.frequency.exponentialRampToValueAtTime(t.cutoffEnd, end);
      tail = tail.connect(filter);
    }
    if (t.pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = t.pan;
      tail = tail.connect(panner);
    }
    tail.connect(t.out ?? this.dry);

    for (const cents of spread) {
      const osc = ctx.createOscillator();
      if (type instanceof PeriodicWave) osc.setPeriodicWave(type);
      else osc.type = type;
      osc.frequency.value = hertz(pitch);
      osc.detune.value = cents;
      osc.connect(level);
      osc.start(start);
      osc.stop(end + release * 2);
    }
  }

  /** Filtered noise: snares, hats, crackle. */
  hiss(when: number, seconds: number, gain: number, type: BiquadFilterType, frequency: number, out: AudioNode = this.dry) {
    const start = this.local(when);
    if (start === null) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(gain, start);
    level.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(level).connect(out);
    source.start(start, this.grain() * 0.5);
    source.stop(start + seconds);
  }

  kick(when: number, gain = 0.8, duck = 0) {
    const start = this.local(when);
    if (start === null) return;
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(150, start);
    osc.frequency.exponentialRampToValueAtTime(46, start + 0.11);
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(gain, start);
    level.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
    osc.connect(level).connect(this.dry);
    osc.start(start);
    osc.stop(start + 0.36);
    if (duck) {
      this.bed.gain.setValueAtTime(1 - duck, start);
      this.bed.gain.linearRampToValueAtTime(1, start + this.beat * 0.8);
    }
  }

  snare(start: number, gain = 0.3, out: AudioNode = this.dry) {
    this.hiss(start, 0.2, gain, 'highpass', 1400, out);
    this.tone(start, 55, 0.05, { type: 'triangle', gain: gain * 0.8, sustain: 0.1, out });
  }

  /** A blown note: it scoops up into pitch, brightens as it gets louder, and wavers if held. */
  horn(when: number, pitch: number, seconds: number, gain: number, h: { bright: number; body: number; pan: number; out: AudioNode }) {
    const start = this.local(when);
    if (start === null) return;
    const { ctx } = this;
    const end = start + seconds;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(gain, start + 0.028);
    level.gain.setTargetAtTime(gain * 0.72, start + 0.03, 0.09);
    level.gain.setTargetAtTime(0, end, 0.025);
    const lip = ctx.createBiquadFilter();
    lip.type = 'lowpass';
    lip.Q.value = 0.9;
    lip.frequency.setValueAtTime(400, start);
    lip.frequency.linearRampToValueAtTime(h.bright, start + 0.045);
    lip.frequency.setTargetAtTime(h.bright * 0.55, start + 0.05, 0.14);
    lip.frequency.setTargetAtTime(400, end, 0.03);
    const bell = ctx.createBiquadFilter();
    bell.type = 'peaking';
    bell.frequency.value = h.body;
    bell.Q.value = 1.1;
    bell.gain.value = 7;
    const pan = ctx.createStereoPanner();
    pan.pan.value = h.pan;
    level.connect(lip).connect(bell).connect(pan).connect(h.out);

    const waver = ctx.createOscillator();
    waver.frequency.value = 5.3;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, start);
    depth.gain.setValueAtTime(0, start + 0.22);
    depth.gain.linearRampToValueAtTime(16, start + 0.5);
    waver.connect(depth);
    waver.start(start);
    waver.stop(end + 0.2);
    for (const cents of [-5, 6]) {
      const reed = ctx.createOscillator();
      reed.type = 'sawtooth';
      reed.frequency.value = hertz(pitch);
      reed.detune.setValueAtTime(cents - 70, start);
      reed.detune.linearRampToValueAtTime(cents, start + 0.05);
      depth.connect(reed.detune);
      reed.connect(level);
      reed.start(start);
      reed.stop(end + 0.2);
    }
    this.hiss(when, 0.06, gain * 0.5, 'bandpass', 2600, h.out);
  }

  pulse(duty: number): PeriodicWave {
    const size = 32;
    const real = new Float32Array(size);
    const imag = new Float32Array(size);
    for (let n = 1; n < size; n++) {
      real[n] = Math.sin(2 * Math.PI * n * duty) / (n * Math.PI);
      imag[n] = (1 - Math.cos(2 * Math.PI * n * duty)) / (n * Math.PI);
    }
    return this.ctx.createPeriodicWave(real, imag);
  }

  play(bar: number, notes: Note[], voice: (start: number, pitch: number, seconds: number) => void) {
    for (const [beat, pitch, beats] of notes) voice(this.at(bar, beat), pitch, beats * this.beat);
  }
}

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

/** Turns [pitch, eighths] pairs into notes that follow each other. */
const line = (...pairs: [pitch: number, eighths: number][]): Note[] => {
  let beat = 0;
  return pairs.map(([pitch, eighths]) => {
    const note: Note = [beat, pitch, eighths / 2];
    beat += eighths / 2;
    return note;
  });
};

const leftLaneBrass: Song = {
  id: 'left-lane-brass',
  title: 'Left Lane Brass',
  artist: 'Nova64',
  bpm: 104,
  bars: 37,
  compose(d) {
    // Acid jazz in E Dorian: two chords for the hook, a turnaround for the bridge.
    const DORIAN = [0, 2, 3, 5, 7, 9, 10];
    const below = (pitch: number, steps: number) => {
      const offset = pitch - 64;
      const octave = Math.floor(offset / 12);
      const degree = DORIAN.indexOf(offset - octave * 12);
      const target = octave * 7 + degree - steps;
      return 64 + Math.floor(target / 7) * 12 + DORIAN[((target % 7) + 7) % 7];
    };
    const Em9 = [55, 59, 62, 66], A13 = [55, 59, 61, 66], C9 = [52, 55, 59, 62], B7 = [51, 57, 62, 66];
    // Bass lines, as [sixteenth, pitch, sixteenths long].
    const bassEm: Note[] = [[0, 40, 2], [3, 40, 1], [6, 50, 1], [7, 52, 2], [10, 43, 1], [11, 45, 1.5], [14, 47, 1.5]];
    const bassA: Note[] = [[0, 45, 2], [3, 45, 1], [6, 55, 1], [7, 57, 2], [10, 49, 1], [11, 50, 1.5], [14, 42, 1.5]];
    const bassC: Note[] = [[0, 36, 3], [3, 36, 1], [6, 43, 1.5], [8, 48, 2], [11, 47, 1], [14, 36, 1.5]];
    const bassB: Note[] = [[0, 35, 3], [3, 35, 1], [6, 42, 1.5], [8, 47, 2], [11, 45, 1], [13, 42, 1], [14, 39, 1.5]];
    const vamp = [{ chord: Em9, bass: bassEm }, { chord: A13, bass: bassA }];
    const bridge = [{ chord: C9, bass: bassC }, { chord: B7, bass: bassB }, { chord: Em9, bass: bassEm }, { chord: Em9, bass: bassEm }];
    const hook: Note[][] = [
      [[0.5, 71, 0.2], [0.75, 74, 0.2], [1, 76, 0.75], [2.5, 74, 0.2], [2.75, 71, 0.2], [3, 69, 0.4], [3.5, 71, 0.4]],
      [[0.5, 71, 0.2], [0.75, 69, 0.2], [1, 73, 0.75], [2.75, 76, 0.2], [3, 78, 0.8]],
      [[0.5, 71, 0.2], [0.75, 74, 0.2], [1, 76, 0.75], [2.5, 74, 0.2], [2.75, 71, 0.2], [3, 69, 0.4], [3.5, 71, 0.4]],
      [[0.5, 79, 0.2], [0.75, 78, 0.2], [1, 76, 0.4], [1.75, 73, 0.2], [2, 71, 0.5], [3, 69, 0.2], [3.5, 76, 0.25]],
    ];
    const solo: Note[][] = [
      [[0.5, 64, 0.45], [1, 67, 0.45], [1.5, 69, 0.45], [2, 71, 1.5]],
      [[0.25, 73, 0.2], [0.5, 74, 0.45], [1, 73, 0.2], [1.25, 71, 0.2], [1.5, 69, 0.8], [2.5, 66, 0.4], [3, 67, 0.75]],
      [[0, 71, 0.2], [0.25, 74, 0.2], [0.5, 76, 1.2], [2, 79, 0.45], [2.5, 78, 0.2], [2.75, 76, 0.2], [3, 74, 0.75]],
      [[0.5, 73, 0.45], [1, 71, 0.45], [1.5, 69, 0.45], [2, 64, 1.5]],
      [[0.25, 67, 0.2], [0.5, 70, 0.2], [0.75, 71, 0.9], [2, 74, 0.2], [2.25, 71, 0.2], [2.5, 69, 0.2], [2.75, 67, 0.2], [3, 64, 0.75]],
      [[0.5, 69, 0.2], [0.75, 71, 0.2], [1, 73, 0.45], [1.5, 76, 1], [2.75, 78, 0.2], [3, 76, 0.75]],
      [[0, 83, 0.9], [1, 81, 0.2], [1.25, 79, 0.2], [1.5, 76, 0.6], [2.25, 74, 0.2], [2.5, 76, 0.2], [2.75, 79, 0.2], [3, 76, 0.75]],
      [[0.5, 74, 0.2], [0.75, 73, 0.2], [1, 71, 0.45], [1.5, 69, 0.2], [1.75, 67, 0.2], [2, 64, 1.75]],
    ];

    // The bridge drops to clean guitar and a soft trumpet.
    const ballad: Note[][] = [
      [[0.5, 71, 0.9], [1.5, 74, 0.45], [2, 79, 1.7]],
      [[0, 78, 0.9], [1, 75, 0.45], [1.5, 74, 0.45], [2, 71, 1.8]],
      [[0.5, 67, 0.45], [1, 71, 0.45], [1.5, 74, 0.45], [2, 76, 1.8]],
      [[0, 74, 0.7], [0.75, 73, 0.2], [1, 74, 0.45], [1.5, 71, 2]],
    ];
    const guitar = d.bus(0.9, 0.3, 0.12);
    const keys = d.bus(0.9, 0.16);
    const brass = d.bus(0.95, 0.2, 0.05);
    const soloist = d.bus(1, 0.3, 0.16);
    const drums = d.bus(1, 0.08);
    // Sixteenths swing: every second one lands late.
    const swung = (bar: number, sixteenth: number) => {
      const whole = Math.floor(sixteenth);
      return d.at(bar, sixteenth / 4) + (whole % 2 ? d.beat * 0.055 : 0);
    };
    const section = (start: number, pitch: number, seconds: number, gain: number) => {
      d.horn(start, pitch, seconds, gain, { bright: 5200, body: 1500, pan: 0.3, out: brass });
      d.horn(start + 0.006, below(pitch, 2), seconds, gain * 0.85, { bright: 3000, body: 950, pan: -0.3, out: brass });
      d.horn(start + 0.011, below(pitch, 7), seconds, gain * 0.9, { bright: 2100, body: 560, pan: 0, out: brass });
    };

    const last = this.bars - 1;
    for (const bar of range(0, last)) {
      const inBridge = (bar >= 12 && bar < 16) || (bar >= 24 && bar < 28);
      const { chord, bass } = inBridge ? bridge[bar % 4] : vamp[bar % 2];
      const fill = bar % 8 === 3 || bar === last - 1;

      for (const [step, pitch, steps] of bass) {
        const start = swung(bar, step);
        const seconds = (steps * d.beat) / 4;
        d.tone(start, pitch, seconds, { type: 'sawtooth', gain: 0.17, sustain: 0.55, release: 0.05, cutoff: 1300, cutoffEnd: 320 });
        d.tone(start, pitch, seconds, { gain: 0.11, sustain: 0.8, release: 0.05 });
      }

      const mellow = inBridge || bar < 4;
      if (mellow) {
        [0, 2, 3, 1, 2, 3, 1, 2].forEach((note, i) => {
          for (const [cents, pan] of [[-6, -0.5], [6, 0.5]]) {
            d.tone(swung(bar, i * 2), chord[note] + 12, d.beat * 0.9, {
              type: 'triangle', gain: 0.075, sustain: 0.12, release: 0.5, spread: [cents], cutoff: 3200, cutoffEnd: 900, pan, out: guitar,
            });
          }
        });
      }
      const comps: [number, number][] = inBridge ? [[0, 6], [7, 1], [10, 4]] : [[0, 2.5], [3, 1], [7, 1], [10, 3]];
      for (const [step, steps] of comps) {
        chord.forEach((pitch, i) => {
          const start = swung(bar, step) + i * 0.004;
          const gain = (mellow ? 0.045 : 0.075) + 0.02 * d.random();
          d.tone(start, pitch, (steps * d.beat) / 4, { gain, sustain: 0.4, release: 0.14, spread: [-4, 4], pan: (i - 1.5) * 0.25, out: keys });
          // The bark of the tines.
          d.tone(start, pitch + 24, 0.09, { gain: gain * 0.4, sustain: 0.05, release: 0.05, out: keys });
        });
      }
      // Muted guitar scratch.
      if (bar >= 4 && !inBridge) {
        for (const step of [2, 5, 6, 9, 13, 14]) d.hiss(swung(bar, step), 0.045, 0.06, 'bandpass', 1500 + 500 * (step % 3), keys);
      }

      if (bar >= 1) {
        for (const step of inBridge ? [0, 10] : [0, 7, 10]) d.kick(swung(bar, step), step ? 0.36 : 0.48);
        for (const step of [4, 12]) d.snare(swung(bar, step), 0.46, drums);
        for (const step of fill ? [9, 13, 14, 15] : [7, 9, 15]) d.snare(swung(bar, step), fill ? 0.2 : 0.07, drums);
      }
      for (const step of range(0, 16)) {
        const accent = step % 4 === 2 ? 0.26 : step % 2 ? 0.1 : 0.17;
        d.hiss(swung(bar, step), step === 14 ? 0.16 : 0.04, accent, 'highpass', 7800, drums);
      }

      if ((bar >= 4 && bar < 12) || bar >= 28) {
        d.play(bar, hook[bar % 4], (start, pitch, seconds) => section(start, pitch, seconds, 0.17));
      } else if (bar >= 16 && bar < 24) {
        d.play(bar, solo[bar - 16], (start, pitch, seconds) =>
          d.horn(start, pitch, seconds, 0.24, { bright: 3600, body: 1050, pan: 0.08, out: soloist })
        );
        // The section answers at the end of each phrase.
        if (bar % 4 === 3) for (const beat of [3, 3.5]) section(d.at(bar, beat), beat === 3 ? 74 : 76, 0.12, 0.12);
      } else if (inBridge) {
        d.play(bar, ballad[bar % 4], (start, pitch, seconds) =>
          d.horn(start, pitch, seconds, 0.24, { bright: 1900, body: 1250, pan: -0.1, out: soloist })
        );
        // The section returns for the last bar.
        if (bar % 4 === 3) for (const beat of [3, 3.5]) section(d.at(bar, beat), beat === 3 ? 74 : 78, 0.14, 0.14);
      }
    }
    d.kick(d.at(last), 0.5);
    d.snare(d.at(last), 0.36, drums);
    section(d.at(last), 76, d.beat * 1.8, 0.17);
    d.tone(d.at(last), 40, d.beat * 2, { type: 'sawtooth', gain: 0.3, sustain: 0.6, release: 0.4, cutoff: 700 });
    for (const pitch of Em9) d.tone(d.at(last), pitch, d.beat * 2.5, { gain: 0.09, sustain: 0.4, release: 1.2, out: keys });
  },
};

const glassTide: Song = {
  id: 'glass-tide',
  title: 'Glass Tide',
  artist: 'Nova64',
  bpm: 84,
  bars: 28,
  compose(d) {
    const chords = [
      [50, 57, 61, 64, 66],
      [47, 54, 57, 62, 66],
      [43, 55, 59, 62, 66],
      [45, 57, 59, 62, 64],
    ];
    const pads = d.bus(0.9, 0.5, 0, d.bed);
    const bells = d.bus(0.8, 0.5, 0.45);
    for (const bar of range(0, this.bars)) {
      const chord = chords[bar % 4];
      const quiet = bar >= 20 && bar < 23;
      chord.forEach((pitch, i) =>
        d.tone(d.at(bar), pitch, d.beat * 4, {
          type: 'sawtooth', gain: 0.05, attack: 0.9, release: 1.8, spread: [-9, 8],
          cutoff: 700 + Math.min(bar, 12) * 70, cutoffEnd: 1400 + Math.min(bar, 12) * 90, pan: (i - 2) * 0.3, out: pads,
        })
      );
      d.tone(d.at(bar), chord[0] - 12, d.beat * 3.6, { gain: 0.09, attack: 0.05, release: 0.6, out: d.bed });
      if (bar >= 4 && bar < 27) {
        [0, 2, 4, 1, 3, 4, 2, 3].forEach((step, i) =>
          d.tone(d.at(bar, i / 2), chord[step] + 12, 0.5, {
            type: 'triangle', gain: 0.12 + 0.05 * d.random(), sustain: 0.05, release: 0.5, pan: Math.sin(i * 1.9) * 0.5, out: bells,
          })
        );
      }
      if (bar >= 8 && !quiet && bar < 27) {
        d.kick(d.at(bar), 0.42, 0.25);
        d.kick(d.at(bar, 2.5), 0.3, 0.15);
      }
      if (bar >= 12 && !quiet && bar < 27) {
        for (const i of range(0, 8)) d.hiss(d.at(bar, i / 2), 0.07, i % 2 ? 0.09 : 0.045, 'highpass', 7000);
      }
    }
    const melody: Note[][] = [
      [[0, 78, 2.5], [2.5, 76, 1.5]],
      [[0, 74, 3], [3, 69, 1]],
      [[0, 71, 1.5], [1.5, 74, 1.5], [3, 78, 1]],
      [[0, 76, 4]],
    ];
    for (const bar of [...range(8, 20), ...range(23, 27)]) {
      d.play(bar, melody[bar % 4], (start, pitch, seconds) => {
        d.tone(start, pitch, seconds, { gain: 0.13, sustain: 0.25, attack: 0.01, release: 0.9, out: bells });
        d.tone(start, pitch + 12, seconds, { gain: 0.035, sustain: 0.08, release: 0.5, out: bells });
      });
    }
  },
};

const neonOverpass: Song = {
  id: 'neon-overpass',
  title: 'Neon Overpass',
  artist: 'Nova64',
  bpm: 104,
  bars: 36,
  compose(d) {
    const chords = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];
    const roots = [33, 29, 36, 31];
    const melody: Note[][] = [
      [[0, 69, 1.5], [1.5, 72, 0.5], [2, 76, 2]],
      [[0, 74, 1], [1, 72, 1], [2, 69, 2]],
      [[0, 67, 1.5], [1.5, 72, 0.5], [2, 76, 1], [3, 79, 1]],
      [[0, 74, 1.5], [1.5, 71, 0.5], [2, 67, 2]],
      [[0, 81, 1.5], [1.5, 79, 0.5], [2, 76, 2]],
      [[0, 77, 1], [1, 76, 1], [2, 72, 2]],
      [[0, 76, 1.5], [1.5, 74, 0.5], [2, 72, 2]],
      [[0, 74, 1], [1, 76, 1], [2, 71, 2]],
    ];
    const pads = d.bus(1, 0.35, 0, d.bed);
    const arps = d.bus(0.8, 0.15, 0.3, d.bed);
    const lead = d.bus(0.9, 0.3, 0.3);
    const drums = d.bus(1, 0.22);
    for (const bar of range(0, this.bars)) {
      const chord = chords[bar % 4];
      const breakdown = bar >= 20 && bar < 24;
      const outro = bar >= 32;
      const open = Math.min(1, bar / 8);
      chord.forEach((pitch, i) =>
        d.tone(d.at(bar), pitch, d.beat * 3.9, {
          type: 'sawtooth', gain: 0.06, attack: 0.12, release: 0.7, spread: [-12, 0, 11], cutoff: 700 + 900 * open, pan: (i - 1) * 0.5, out: pads,
        })
      );
      if (!breakdown) {
        for (const i of range(0, 8)) {
          d.tone(d.at(bar, i / 2), roots[bar % 4] + (i % 4 === 3 ? 12 : 0), d.beat * 0.42, {
            type: 'sawtooth', gain: 0.13, sustain: 0.6, spread: [-5, 5], cutoff: 300 + 700 * open, cutoffEnd: 180, out: d.bed,
          });
        }
      }
      if (bar >= 4 && !outro) {
        for (const i of range(0, 16)) {
          const pitch = chord[[0, 1, 2, 1][i % 4]] + 12 + (i % 8 > 3 ? 12 : 0);
          d.tone(d.at(bar, i / 4), pitch, 0.12, {
            type: 'square', gain: 0.07, sustain: 0.2, release: 0.12, cutoff: breakdown ? 900 + i * 90 : 2600, pan: i % 2 ? 0.45 : -0.45, out: arps,
          });
        }
        if (!breakdown) for (const i of range(0, 4)) d.kick(d.at(bar, i), 0.5, 0.55);
      }
      if (bar >= 8 && !breakdown && !outro) {
        d.snare(d.at(bar, 1), 0.34, drums);
        d.snare(d.at(bar, 3), 0.34, drums);
        for (const i of range(0, 4)) d.hiss(d.at(bar, i + 0.5), 0.09, 0.24, 'highpass', 8000);
      }
      // Four quick snares lead back in after the breakdown.
      if (bar === 23) for (const i of range(0, 4)) d.snare(d.at(bar, 3 + i / 4), 0.14 + i * 0.06, drums);
      if ((bar >= 12 && bar < 20) || (bar >= 24 && bar < 32)) {
        d.play(bar, melody[(bar - 12) % 8], (start, pitch, seconds) =>
          d.tone(start, pitch, seconds * 0.95, {
            type: 'sawtooth', gain: 0.12, attack: 0.02, release: 0.25, sustain: 0.7, spread: [-7, 7], cutoff: 3400, cutoffEnd: 1500, out: lead,
          })
        );
      }
    }
  },
};

const pocketCartridge: Song = {
  id: 'pocket-cartridge',
  title: 'Pocket Cartridge',
  artist: 'Nova64',
  bpm: 138,
  bars: 44,
  compose(d) {
    const C = [60, 64, 67], G = [59, 62, 67], Am = [57, 60, 64], F = [57, 60, 65], Em = [59, 64, 67], Dm = [57, 62, 65];
    const verse = { chords: [C, G, Am, F, C, G, Am, F], roots: [36, 43, 45, 41, 36, 43, 45, 41] };
    const chorus = { chords: [F, G, Em, Am, Dm, G, C, C], roots: [41, 43, 40, 45, 38, 43, 36, 36] };
    const tuneA = [
      line([72, 2], [76, 1], [79, 2], [76, 1], [72, 2]),
      line([71, 2], [74, 1], [79, 2], [74, 1], [71, 2]),
      line([69, 2], [72, 1], [76, 2], [72, 1], [76, 2]),
      line([77, 2], [76, 1], [72, 2], [69, 1], [72, 2]),
      line([84, 2], [79, 1], [76, 2], [79, 1], [84, 2]),
      line([83, 2], [79, 1], [74, 2], [79, 1], [83, 2]),
      line([81, 2], [76, 1], [72, 2], [76, 1], [81, 1], [83, 1]),
      line([84, 3], [81, 1], [79, 2], [77, 2]),
    ];
    const tuneB = [
      line([81, 3], [77, 1], [81, 2], [84, 2]),
      line([83, 3], [79, 1], [83, 2], [86, 2]),
      line([83, 2], [79, 2], [76, 4]),
      line([84, 2], [81, 2], [76, 4]),
      line([77, 3], [74, 1], [77, 2], [81, 2]),
      line([79, 3], [74, 1], [79, 2], [83, 2]),
      line([84, 4], [79, 2], [76, 2]),
      line([84, 8]),
    ];
    const thin = d.pulse(0.125);
    const wide = d.pulse(0.25);
    const lead = d.bus(0.85, 0.06, 0.16);
    const section = (from: number, bars: number, part: typeof verse, tune: Note[][] | null, drums: boolean) => {
      for (const i of range(0, bars)) {
        const bar = from + i;
        const chord = part.chords[i % 8];
        const root = part.roots[i % 8];
        for (const s of range(0, 16)) {
          d.tone(d.at(bar, s / 4), chord[s % 3] + (tune ? 0 : 12), 0.07, { type: thin, gain: 0.1, sustain: 0.5, release: 0.03, pan: -0.35 });
        }
        for (const s of range(0, 8)) {
          d.tone(d.at(bar, s / 2), root + (s % 2 ? 12 : 0), d.beat * 0.4, { type: 'triangle', gain: 0.24, release: 0.03 });
        }
        if (drums) {
          d.kick(d.at(bar), 0.5);
          d.kick(d.at(bar, 2), 0.5);
          if (i % 2) d.kick(d.at(bar, 2.5), 0.4);
          d.snare(d.at(bar, 1), 0.2);
          d.snare(d.at(bar, 3), 0.2);
          for (const s of range(0, 8)) d.hiss(d.at(bar, s / 2), 0.03, 0.14, 'highpass', 6000);
        }
        if (tune) {
          d.play(bar, tune[i % 8], (start, pitch, seconds) =>
            d.tone(start, pitch, seconds * 0.85, { type: wide, gain: 0.2, sustain: 0.65, release: 0.05, pan: 0.15, out: lead })
          );
        }
      }
    };
    section(0, 4, verse, null, false);
    section(4, 8, verse, tuneA, true);
    section(12, 8, chorus, tuneB, true);
    section(20, 8, verse, tuneA, true);
    section(28, 4, verse, null, false);
    section(32, 8, chorus, tuneB, true);
    section(40, 3, verse, null, true);
    for (const pitch of [36, 60, 64, 67, 72]) d.tone(d.at(43), pitch, d.beat * 2, { type: wide, gain: 0.12, sustain: 0.4, release: 0.4 });
  },
};

const lowOrbit: Song = {
  id: 'low-orbit',
  title: 'Low Orbit',
  artist: 'Nova64',
  bpm: 76,
  bars: 26,
  compose(d) {
    const chords = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 64], [50, 53, 57, 60, 64], [48, 52, 55, 59, 62]];
    const melody: Note[][] = [
      [[0, 79, 1], [1, 76, 0.67], [1.67, 74, 1.33]],
      [[0.67, 74, 0.33], [1, 71, 1], [2, 67, 1.5]],
      [[0, 69, 0.67], [0.67, 72, 0.33], [1, 76, 1.33], [2.33, 74, 1.2]],
      [[0, 72, 2.5]],
    ];
    const keys = d.bus(0.9, 0.22, 0.08, d.bed);
    const flute = d.bus(0.8, 0.45, 0.25);
    const brushes = d.bus(1, 0.12);
    for (const bar of range(0, this.bars)) {
      const chord = chords[bar % 4];
      const last = bar === this.bars - 1;
      const stabs: [number, number][] = last ? [[0, 4]] : [[0, 1.5], [1.67, 0.5], [2.5, 1.3]];
      stabs.forEach(([beat, beats], s) =>
        chord.forEach((pitch, i) => {
          // Hands never land every key at once.
          const start = d.at(bar, beat) + i * 0.012 + d.random() * 0.008;
          const gain = (s === 1 ? 0.06 : 0.095) * (0.85 + 0.3 * d.random());
          d.tone(start, pitch, beats * d.beat, { gain, sustain: 0.35, release: 0.35, spread: [-4, 4], pan: (i - 2) * 0.18, out: keys });
          d.tone(start, pitch + 24, 0.25, { gain: gain * 0.16, sustain: 0.05, release: 0.1, out: keys });
        })
      );
      if (bar >= 2 && !last) {
        const root = chord[0] - 12;
        d.tone(d.at(bar), root, d.beat * 1.4, { type: 'triangle', gain: 0.18, sustain: 0.6, cutoff: 420, out: d.bed });
        d.tone(d.at(bar, 1.67), root + 7, d.beat * 0.5, { type: 'triangle', gain: 0.13, sustain: 0.6, cutoff: 420, out: d.bed });
        d.tone(d.at(bar, 2.33), root + 12, d.beat * 1.2, { type: 'triangle', gain: 0.13, sustain: 0.6, cutoff: 420, out: d.bed });
      }
      if (bar >= 4 && !last && bar !== 15) {
        d.kick(d.at(bar), 0.4, 0.3);
        d.kick(d.at(bar, 2.33), 0.32, 0.25);
        d.hiss(d.at(bar, 1), 0.17, 0.24, 'bandpass', 2100, brushes);
        d.hiss(d.at(bar, 3), 0.17, 0.24, 'bandpass', 2100, brushes);
        for (const i of range(0, 4)) {
          d.hiss(d.at(bar, i), 0.05, 0.11, 'highpass', 7500);
          d.hiss(d.at(bar, i + 0.67), 0.04, 0.075, 'highpass', 7500);
        }
      }
      if ((bar >= 8 && bar < 15) || (bar >= 16 && bar < 24)) {
        d.play(bar, melody[bar % 4], (start, pitch, seconds) =>
          d.tone(start, pitch, seconds, { type: 'triangle', gain: 0.12, attack: 0.05, sustain: 0.7, release: 0.35, cutoff: 1800, out: flute })
        );
      }
      // Dust on the record.
      for (let i = 0; i < 9; i++) d.hiss(d.at(bar, d.random() * 4), 0.006, 0.05 * d.random(), 'bandpass', 3200);
    }
  },
};

export const SONGS: Song[] = [leftLaneBrass, glassTide, neonOverpass, pocketCartridge, lowOrbit];

export const songSeconds = (song: Song) => (song.bars * 4 * 60) / song.bpm + TAIL;

/** Bends peaks over instead of cutting them off. */
const soften = (x: number) => {
  const size = Math.abs(x);
  return size < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((size - 0.7) / 0.28));
};

/** 16-bit stereo WAV, brought to a common loudness without clipping. */
export function encodeWav(channels: Float32Array[], rate: number): ArrayBuffer {
  const frames = channels[0].length;
  let energy = 0;
  for (const channel of channels) for (const sample of channel) energy += sample * sample;
  const loudness = Math.sqrt(energy / (frames * channels.length)) || 1e-6;
  const gain = 0.15 / loudness;

  const bytes = frames * channels.length * 2;
  const buffer = new ArrayBuffer(44 + bytes);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => [...value].forEach((ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * channels.length * 2, true);
  view.setUint16(32, channels.length * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, bytes, true);
  const samples = new Int16Array(buffer, 44);
  for (let c = 0; c < channels.length; c++) {
    const channel = channels[c];
    for (let i = 0; i < frames; i++) samples[i * channels.length + c] = soften(channel[i] * gain) * 32767;
  }
  return buffer;
}

async function render(song: Song): Promise<Blob> {
  const barSeconds = 240 / song.bpm;
  const mix = [0, 1].map(() => new Float32Array(Math.ceil(songSeconds(song) * RATE)));
  let nextBar = 0;
  const worker = async () => {
    while (nextBar < song.bars) {
      const from = nextBar * barSeconds;
      nextBar += BARS_PER_PIECE;
      const to = Math.min(nextBar, song.bars) * barSeconds;
      const ctx = new OfflineAudioContext(2, Math.ceil((to - from + TAIL) * RATE), RATE);
      song.compose(new Desk(ctx, song, from, to));
      const piece = await ctx.startRendering();
      // Pieces overlap, so each one's echoes ring on under the next.
      const offset = Math.round(from * RATE);
      mix.forEach((out, c) => {
        const data = piece.getChannelData(c);
        const end = Math.min(data.length, out.length - offset);
        for (let i = 0; i < end; i++) out[offset + i] += data[i];
      });
    }
  };
  await Promise.all(Array.from({ length: PIECES_AT_ONCE }, worker));
  return new Blob([encodeWav(mix, RATE)], { type: 'audio/wav' });
}

const rendered = new Map<string, Promise<Blob>>();

export function renderSong(song: Song): Promise<Blob> {
  let result = rendered.get(song.id);
  if (!result) {
    result = render(song);
    // A failed render may work next time.
    result.catch(() => rendered.delete(song.id));
    rendered.set(song.id, result);
  }
  return result;
}
