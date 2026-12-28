import { drive, filter, gain, held, hiss, hz, make, mixDown, noise, osc, pluck, random, RATE, type Sound } from './dsp.ts';

/** All instruments take a MIDI note and a length in seconds. */
export const kick = (punch = 1): Sound =>
  drive(
    mixDown(
      gain(osc('sine', (t) => 47 + 190 * punch * Math.exp(-t / 0.028), 0.42), pluck(0.001, 0.13, 0.42)),
      gain(filter('high', hiss(0.02), 2500), (t) => 0.35 * Math.exp(-t / 0.004)),
    ),
    1.8,
  );
export const clap = (): Sound => {
  const burst = (t: number) => [0, 0.011, 0.021].reduce((s, d) => s + (t >= d ? Math.exp(-(t - d) / 0.005) : 0), 0);
  return gain(filter('band', hiss(0.3), 1500, 1.1), (t) => 0.9 * burst(t) + (t > 0.028 ? 0.8 * Math.exp(-(t - 0.028) / 0.075) : 0));
};
export const snare = (): Sound =>
  mixDown(
    gain(osc('triangle', (t) => 185 + 80 * Math.exp(-t / 0.02), 0.25), pluck(0.001, 0.06, 0.25)),
    gain(filter('high', hiss(0.25), 1800), pluck(0.001, 0.08, 0.25)),
  );
const metal = (seconds: number, cutoff: number): Sound => {
  const partials = [2, 3, 4.16, 5.43, 6.79, 8.21].map((ratio) => osc('square', 540 * ratio, seconds, random()));
  return filter('high', mixDown(gain(mixDown(...partials), 0.12), gain(hiss(seconds), 0.5)), cutoff);
};
export const hat = (open = false): Sound => {
  const length = open ? 0.24 : 0.06;
  return gain(metal(length, 8000), pluck(0.001, open ? 0.1 : 0.018, length));
};
export const shaker = (): Sound => gain(filter('band', hiss(0.09), 7000, 1), held(0.03, 0.05, 0.09));
export const crash = (seconds = 2.4): Sound => gain(metal(seconds, 4200), pluck(0.002, seconds / 4, seconds));
export const tom = (note: number): Sound =>
  drive(gain(osc('sine', (t) => hz(note) * (1 + 0.7 * Math.exp(-t / 0.04)), 0.5), pluck(0.001, 0.15, 0.5)), 1.5);

export const bass = (note: number, length: number, bite = 1): Sound => {
  const tone = mixDown(gain(osc('saw', hz(note), length), 0.55), gain(osc('square', hz(note) * 1.003, length), 0.25));
  const body = filter('low', tone, (t) => 180 + 1500 * bite * Math.exp(-t / 0.09), 1.4);
  return gain(drive(mixDown(body, gain(osc('sine', hz(note), length), 0.6)), 1.3), held(0.004, 0.03, length));
};
export const strings = (note: number, length: number): Sound => {
  const bow = (t: number) => 1 + 0.004 * Math.sin(2 * Math.PI * 5.4 * t) * Math.min(1, t * 3);
  const voices = [-0.11, -0.05, 0, 0.06, 0.12].map((detune) => osc('saw', (t) => hz(note + detune) * bow(t), length, random()));
  return gain(filter('high', filter('low', mixDown(...voices), 4200), 260), (t) => 0.2 * held(0.05, 0.1, length)(t));
};
export const brass = (note: number, length: number): Sound => {
  const scoop = (t: number) => 1 - 0.035 * Math.exp(-t / 0.025) + 0.004 * Math.sin(2 * Math.PI * 5.8 * t) * Math.min(1, t * 2);
  const voices = [-0.06, 0.05].map((d) => osc('saw', (t) => hz(note + d) * scoop(t), length, random()));
  const open = filter('low', mixDown(...voices), (t) => 500 + 4200 * Math.min(1, t / 0.05) * (0.45 + 0.55 * Math.exp(-t / 0.18)), 1);
  return gain(open, (t) => 0.42 * held(0.012, 0.05, length)(t));
};
export const piano = (note: number, length: number): Sound => {
  const f = hz(note);
  return make(length, (t) => {
    const bell = Math.sin(2 * Math.PI * f * 14 * t) * Math.exp(-t / 0.03) * 0.5;
    const tine = Math.sin(2 * Math.PI * f * t) * 1.5 * Math.exp(-t / 0.25);
    return 0.5 * Math.sin(2 * Math.PI * f * t + tine + bell) * pluck(0.002, 0.7, length)(t);
  });
};
/** Short muted chord of a funk guitar. */
export const chop = (notes: number[], length = 0.09, open = 1): Sound => {
  const tones = notes.map((n, i) => osc('saw', hz(n) * (1 + 0.002 * i), length, random()));
  return gain(filter('band', mixDown(...tones), 900 + 1500 * open, 1.2), (t) => 0.4 * pluck(0.002, length / 2.2, length)(t));
};
export const synth = (note: number, length: number, open = 1): Sound => {
  const tones = [-0.08, 0.08].map((d) => osc('saw', hz(note + d), length, random()));
  return gain(filter('low', mixDown(...tones), (t) => 300 + 5200 * open * Math.exp(-t / 0.1), 2.2), (t) => 0.36 * pluck(0.002, 0.16, length)(t));
};
export const glass = (note: number, length: number): Sound => {
  const f = hz(note);
  return make(length, (t) => {
    const partial = (ratio: number, decay: number) => Math.sin(2 * Math.PI * f * ratio * t) * Math.exp(-t / decay);
    return 0.4 * (partial(1, 0.35) + 0.45 * partial(2.76, 0.16) + 0.2 * partial(5.4, 0.07)) * held(0.001, 0.02, length)(t);
  });
};
/** A plucked string: noise going round a delay line that keeps losing its highs. */
export const guitar = (note: number, length: number, dirt = 4): Sound => {
  const line = Float32Array.from({ length: Math.round(RATE / hz(note)) }, noise);
  let i = 0;
  const string = make(length, () => {
    const next = (i + 1) % line.length;
    const v = line[i]!;
    line[i] = 0.498 * (v + line[next]!);
    i = next;
    return v;
  });
  return gain(filter('low', drive(string, dirt), 3400), (t) => 0.5 * held(0.002, 0.04, length)(t));
};
export const sax = (note: number, length: number): Sound => {
  const breath = (t: number) => 1 - 0.05 * Math.exp(-t / 0.03) + 0.007 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, t * 4);
  const reed = mixDown(osc('saw', (t) => hz(note) * breath(t), length), gain(osc('square', (t) => hz(note) * breath(t), length), 0.6));
  const horn = mixDown(filter('band', reed, 640, 1.5), gain(filter('band', reed, 1450, 2.2), 0.9), gain(filter('band', reed, 2900, 3), 0.4));
  return gain(drive(mixDown(horn, gain(filter('band', hiss(length), 2600, 1), 0.05)), 1.6), (t) => 0.55 * held(0.02, 0.05, length)(t));
};
export const contrabass = (note: number, length: number): Sound => {
  const string = mixDown(osc('triangle', hz(note), length), gain(osc('saw', hz(note), length), 0.35));
  const finger = gain(filter('band', hiss(length), 900, 1), (t) => 0.5 * Math.exp(-t / 0.012));
  return gain(mixDown(filter('low', string, (t) => 350 + 1400 * Math.exp(-t / 0.07)), finger), pluck(0.003, 0.32, length));
};
export const tambourine = (accent = 1): Sound =>
  mixDown(
    gain(metal(0.28, 6500), (t) => accent * (Math.exp(-t / 0.02) + 0.45 * Math.exp(-t / 0.08)) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 38 * t))),
    gain(osc('sine', 210, 0.1), (t) => 0.4 * accent * Math.exp(-t / 0.03)),
  );

const VOWELS = { a: [760, 1250, 2650], e: [530, 1850, 2500], i: [300, 2250, 2950], o: [470, 880, 2550], u: [330, 760, 2350] } as const;
export type Vowel = keyof typeof VOWELS;
/** A sung or spoken vowel. */
export function voice(vowel: Vowel, freq: (t: number) => number, length: number, breath = 0.06): Sound {
  const source = mixDown(filter('low', osc('saw', freq, length, random()), 2800), gain(hiss(length), breath));
  const formants = VOWELS[vowel].map((f, i) => gain(filter('band', source, f, 7 + i * 2), [1, 0.6, 0.3][i]!));
  return mixDown(...formants);
}
