/** Small building blocks of sound. Everything is mono Float32Array until it reaches a `Mix`. */
export const RATE = 48_000;
export type Sound = Float32Array;

let seed = 20261228;
/** Repeatable noise, so the same code always renders the same files. */
export function random(): number {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
export const noise = (): number => random() * 2 - 1;

export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const make = (seconds: number, sample: (t: number, i: number) => number): Sound =>
  Float32Array.from({ length: Math.ceil(seconds * RATE) }, (_, i) => sample(i / RATE, i));

export const mixDown = (...sounds: Sound[]): Sound => {
  const out = new Float32Array(Math.max(...sounds.map((s) => s.length)));
  for (const s of sounds) for (let i = 0; i < s.length; i++) out[i]! += s[i]!;
  return out;
};
export const gain = (sound: Sound, by: number | ((t: number) => number)): Sound =>
  sound.map((v, i) => v * (typeof by === 'number' ? by : by(i / RATE)));
export const drive = (sound: Sound, amount: number): Sound => sound.map((v) => Math.tanh(v * amount) / Math.tanh(amount));

/** Attack, then an exponential fall, with a short release at the end so nothing clicks. */
export const pluck = (attack: number, decay: number, length: number) => (t: number) =>
  Math.min(1, t / attack) * Math.exp(-Math.max(0, t - attack) / decay) * Math.min(1, Math.max(0, (length - t) / 0.012));
/** Attack, held level, release. */
export const held = (attack: number, release: number, length: number) => (t: number) =>
  Math.min(1, t / attack) * Math.min(1, Math.max(0, (length - t) / release));

type Freq = number | ((t: number) => number);
const at = (f: Freq, t: number) => (typeof f === 'number' ? f : f(t));

/** Smooths the jump of a saw or pulse, which would otherwise ring with false tones. */
function blep(phase: number, step: number): number {
  if (phase < step) {
    const x = phase / step;
    return x + x - x * x - 1;
  }
  if (phase > 1 - step) {
    const x = (phase - 1) / step;
    return x * x + x + x + 1;
  }
  return 0;
}
export function osc(shape: 'sine' | 'saw' | 'square' | 'triangle', freq: Freq, seconds: number, phase = 0): Sound {
  return make(seconds, (t) => {
    const step = at(freq, t) / RATE;
    phase = (phase + step) % 1;
    if (shape === 'sine') return Math.sin(phase * 2 * Math.PI);
    if (shape === 'triangle') return 1 - 4 * Math.abs(phase - 0.5);
    if (shape === 'saw') return 2 * phase - 1 - blep(phase, step);
    return (phase < 0.5 ? 1 : -1) + blep(phase, step) - blep((phase + 0.5) % 1, step);
  });
}
export const hiss = (seconds: number): Sound => make(seconds, noise);

/** State variable filter, stable while its cutoff moves. */
export function filter(kind: 'low' | 'high' | 'band', sound: Sound, cutoff: Freq, q = 0.7): Sound {
  let a = 0;
  let b = 0;
  const k = 1 / q;
  return sound.map((v, i) => {
    const g = Math.tan((Math.PI * Math.min(at(cutoff, i / RATE), RATE * 0.45)) / RATE);
    const h = 1 / (1 + g * (g + k));
    const band = h * (a + g * (v - b));
    const low = b + g * band;
    a = 2 * band - a;
    b = 2 * low - b;
    return kind === 'low' ? low : kind === 'band' ? band * k : v - k * band - low;
  });
}

/** A stereo mix. A looped one wraps around, so that tails of the last bar ring over the first. */
export class Mix {
  readonly left: Sound;
  readonly right: Sound;
  readonly loop: boolean;
  constructor(seconds: number, loop = false) {
    this.loop = loop;
    this.left = new Float32Array(Math.round(seconds * RATE));
    this.right = new Float32Array(this.left.length);
  }
  add(sound: Sound, seconds: number, level = 1, pan = 0): this {
    const start = Math.round(seconds * RATE);
    const [l, r] = [Math.cos(((pan + 1) * Math.PI) / 4) * level, Math.sin(((pan + 1) * Math.PI) / 4) * level];
    const size = this.left.length;
    for (let i = 0; i < sound.length; i++) {
      let to = start + i;
      if (to >= size) {
        if (!this.loop) break;
        to %= size;
      }
      this.left[to]! += sound[i]! * l;
      this.right[to]! += sound[i]! * r;
    }
    return this;
  }
  blend(other: Mix, level = 1): this {
    for (let i = 0; i < this.left.length; i++) {
      this.left[i]! += (other.left[i] ?? 0) * level;
      this.right[i]! += (other.right[i] ?? 0) * level;
    }
    return this;
  }
  shape(by: (t: number) => number): this {
    for (let i = 0; i < this.left.length; i++) {
      const g = by(i / RATE);
      this.left[i]! *= g;
      this.right[i]! *= g;
    }
    return this;
  }
  /** Adds the sound of a room. */
  reverb(level: number, decay = 1.6): this {
    const run = (input: Sound, delays: number[]) => {
      const lines = delays.map((d) => ({ buffer: new Float32Array(d), at: 0, dull: 0, keep: 10 ** ((-3 * d) / RATE / decay) }));
      const wet = new Float32Array(input.length);
      // A loop needs a first pass only to fill the room.
      for (let pass = this.loop ? 0 : 1; pass < 2; pass++) {
        for (let i = 0; i < input.length; i++) {
          let sum = 0;
          const out = lines.map((l) => l.buffer[l.at]!);
          const mean = (out.reduce((x, y) => x + y, 0) * 2) / lines.length;
          lines.forEach((l, n) => {
            sum += n % 2 ? out[n]! : -out[n]!;
            l.dull += ((out[n]! - mean) * l.keep - l.dull) * 0.55;
            l.buffer[l.at] = input[i]! + l.dull;
            l.at = (l.at + 1) % l.buffer.length;
          });
          wet[i] = sum / lines.length;
        }
      }
      return wet;
    };
    const wetLeft = run(this.left, [1433, 1601, 1867, 2053, 2251, 2399]);
    const wetRight = run(this.right, [1481, 1559, 1907, 2011, 2293, 2371]);
    for (let i = 0; i < this.left.length; i++) {
      this.left[i]! += wetLeft[i]! * level;
      this.right[i]! += wetRight[i]! * level;
    }
    return this;
  }
  /** Brings the average level to `rms`, rounding off peaks above full scale. */
  master(rms: number): this {
    let sum = 0;
    for (const side of [this.left, this.right]) for (const v of side) sum += v * v;
    const level = rms / Math.sqrt(sum / (2 * this.left.length) || 1);
    const soft = (v: number) => (Math.abs(v) < 0.6 ? v : Math.sign(v) * (0.6 + 0.36 * Math.tanh((Math.abs(v) - 0.6) / 0.36)));
    for (const side of [this.left, this.right]) for (let i = 0; i < side.length; i++) side[i] = soft(side[i]! * level);
    return this;
  }
}
