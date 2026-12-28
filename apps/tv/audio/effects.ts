import type { CharacterId } from '@krol/protocol';
import { drive, filter, gain, held, hiss, hz, Mix, mixDown, noise, osc, pluck, random, type Sound } from './dsp.ts';
import { brass, chop, clap, contrabass, crash, glass, guitar, kick, piano, sax, snare, strings, synth, tambourine, tom, voice, type Vowel } from './instruments.ts';

type Play = (mix: Mix) => void;
/** Renders once to a mix of the given length. `rms` sets the loudness compared with other effects. */
const effect = (seconds: number, rms: number, room: number, play: Play): Mix => {
  const mix = new Mix(seconds);
  play(mix);
  const fade = seconds - 0.08;
  return mix.reverb(room, 1.4).shape((t) => (t > fade ? Math.max(0, (seconds - t) / 0.08) : 1)).master(rms);
};
const chord = (mix: Mix, at: number, notes: number[], play: (note: number) => Sound, level: number) =>
  notes.forEach((n, i) => mix.add(play(n), at, level, notes.length > 1 ? (i / (notes.length - 1) - 0.5) * 0.9 : 0));

/** A crowd is many people who sing roughly the same thing at roughly the same time. */
function crowd(mix: Mix, at: number, seconds: number, vowel: Vowel, tune: (t: number) => number, people: number, level: number) {
  for (let i = 0; i < people; i++) {
    const base = 150 + 260 * random();
    const late = random() * 0.16;
    const length = seconds * (0.7 + 0.3 * random());
    const wobble = 3 + 4 * random();
    const sound = voice(vowel, (t) => base * tune(t / length) * (1 + 0.012 * Math.sin(wobble * 6.28 * t)), length, 0.25);
    mix.add(gain(sound, held(0.09, 0.35 * length, length)), at + late, level, random() * 1.8 - 0.9);
  }
}
function applause(mix: Mix, at: number, seconds: number, level: number) {
  const count = Math.round(seconds * 95);
  for (let i = 0; i < count; i++) {
    const when = random();
    const dense = Math.min(1, when * 8) * Math.min(1, (1 - when) * 2.2);
    const f = 900 + 1500 * random();
    mix.add(gain(filter('band', hiss(0.035), f, 1.6), (t) => Math.exp(-t / 0.007)), at + when * seconds, level * dense * (0.4 + 0.6 * random()), random() * 2 - 1);
  }
}
const whistle = (): Sound => gain(osc('sine', (t) => 1500 + 1300 * Math.sin(Math.min(1, t / 0.45) * Math.PI) + 25 * noise(), 0.5), held(0.05, 0.12, 0.5));
const sweep = (from: number, to: number, seconds: number, shape: (t: number) => number): Sound =>
  gain(filter('band', hiss(seconds), (t) => from * (to / from) ** (t / seconds), 1.4), shape);
const boom = (): Sound => drive(gain(osc('sine', (t) => 34 + 70 * Math.exp(-t / 0.07), 1.1), pluck(0.002, 0.3, 1.1)), 1.6);

const LICKS: Record<CharacterId, Play> = {
  bear: (m) => [[0, 45], [0.14, 45], [0.28, 52], [0.42, 55], [0.56, 57]].forEach(([t, n]) => m.add(contrabass(n!, 0.5), t!, 0.9)),
  fox: (m) => [[0, 69, 0.12], [0.12, 72, 0.12], [0.24, 74, 0.12], [0.36, 76, 0.5]].forEach(([t, n, l]) => m.add(sax(n!, l!), t!, 0.6)),
  owl: (m) => {
    m.add(crash(0.5), 0, 0.5, -0.4).add(crash(0.5), 0.2, 0.4, 0.4).add(crash(1.4), 0.4, 0.9);
    m.add(kick(), 0.4, 0.5);
  },
  frog: (m) => [0, 0.12, 0.18, 0.3, 0.42, 0.48, 0.6].forEach((t, i) => m.add(tambourine(i % 3 === 0 ? 1.2 : 0.7), t, 0.8, Math.sin(i) * 0.4)),
  cat: (m) => {
    [[0, 72], [0.1, 76], [0.2, 79], [0.3, 81]].forEach(([t, n]) => m.add(piano(n!, 0.6), t!, 0.6));
    chord(m, 0.45, [69, 72, 76, 79], (n) => piano(n, 0.8), 0.45);
  },
  beaver: (m) => {
    [[0, 57], [0.09, 57], [0.18, 52], [0.27, 52], [0.36, 45], [0.45, 45]].forEach(([t, n], i) => m.add(tom(n!), t!, 0.7, (i - 2.5) / 4));
    m.add(snare(), 0.56, 0.7).add(kick(), 0.56, 0.7).add(crash(0.8), 0.56, 0.3);
  },
  goose: (m) => [[0, 69, 0.1], [0.12, 69, 0.1], [0.24, 69, 0.1], [0.36, 76, 0.55]].forEach(([t, n, l]) => m.add(brass(n!, l!), t!, 0.9)),
  hedgehog: (m) => [[0, 45, 0.16], [0.16, 48, 0.16], [0.32, 50, 0.16], [0.48, 52, 0.7]].forEach(([t, n, l]) =>
    m.add(guitar(n!, l!, 9), t!, 0.6, -0.2).add(guitar(n! + 7, l!, 9), t!, 0.45, 0.2)),
};
/** One short note, for locking an answer or landing on a tile. */
const NOTES: Record<CharacterId, Play> = {
  bear: (m) => m.add(contrabass(45, 0.5), 0, 1).add(contrabass(57, 0.5), 0.07, 0.7),
  fox: (m) => m.add(sax(74, 0.07), 0, 0.6).add(sax(76, 0.26), 0.07, 0.8),
  owl: (m) => m.add(crash(0.45), 0, 1),
  frog: (m) => m.add(tambourine(1.3), 0, 1).add(tambourine(0.8), 0.1, 0.8),
  cat: (m) => chord(m, 0, [69, 76, 81], (n) => piano(n, 0.45), 0.7),
  beaver: (m) => m.add(tom(50), 0, 0.8).add(snare(), 0.08, 0.7),
  goose: (m) => m.add(brass(76, 0.28), 0, 1),
  hedgehog: (m) => m.add(guitar(45, 0.4, 9), 0, 0.8).add(guitar(52, 0.4, 9), 0, 0.6),
};

/** Seconds from the start of the roll to its crash. The game starts it that long before the answer. */
export const ROLL_SECONDS = 1.6;

export function effects(): Record<string, Mix> {
  const characters = Object.entries(LICKS).flatMap(([id, play]) => [
    [`lick-${id}`, effect(1.6, 0.11, 0.25, play)],
    [`note-${id}`, effect(0.55, 0.12, 0.15, NOTES[id as CharacterId])],
  ]);
  return {
    ...(Object.fromEntries(characters) as Record<string, Mix>),
    tick: effect(0.16, 0.05, 0.1, (m) => m.add(gain(osc('sine', 1760, 0.1), pluck(0.001, 0.018, 0.1)), 0, 1).add(gain(osc('triangle', 880, 0.1), pluck(0.001, 0.03, 0.1)), 0, 0.6)),
    heart: effect(0.6, 0.14, 0, (m) => {
      const thump = (f: number) => drive(gain(osc('sine', (t) => f + 60 * Math.exp(-t / 0.02), 0.25), pluck(0.002, 0.07, 0.25)), 2);
      m.add(thump(52), 0, 1).add(thump(46), 0.2, 0.8);
    }),
    /** Time is up: the record is stopped by hand. */
    stop: effect(1.1, 0.13, 0.25, (m) => {
      const brake = (t: number) => Math.max(0.02, 1 - t / 0.55);
      chord(m, 0, [57, 60, 64], (n) => gain(filter('low', osc('saw', (t) => hz(n) * brake(t), 0.6), (t) => 3000 * brake(t) + 100), held(0.002, 0.1, 0.6)), 0.4);
      m.add(boom(), 0.5, 0.8);
    }),
    roll: effect(ROLL_SECONDS + 0.05, 0.075, 0.2, (m) => {
      for (let t = 0; t < ROLL_SECONDS; t += 0.043 + 0.006 * random()) m.add(gain(snare(), 0.8), t, 0.15 + 0.85 * (t / ROLL_SECONDS) ** 1.6, noise() * 0.2);
      m.add(sweep(250, 5000, ROLL_SECONDS, (t) => 0.5 * (t / ROLL_SECONDS) ** 3), 0, 1);
    }),
    knock: effect(0.4, 0.12, 0.15, (m) => m.add(tom(38), 0, 1).add(gain(filter('band', hiss(0.08), 500, 1), (t) => Math.exp(-t / 0.015)), 0, 0.8)),
    /** The right answer appears. */
    reveal: effect(2, 0.15, 0.35, (m) => {
      m.add(boom(), 0, 0.9).add(crash(1.8), 0, 0.5, 0.2);
      chord(m, 0, [57, 64, 69, 73, 76], (n) => brass(n, 0.5), 0.5);
      chord(m, 0, [81, 85, 88], (n) => strings(n, 0.7), 0.4);
      [81, 85, 88, 93, 97, 100].forEach((n, i) => m.add(glass(n, 0.8), 0.12 + i * 0.06, 0.4, i % 2 ? 0.6 : -0.6));
    }),
    /** Nobody knew. */
    nobody: effect(1.7, 0.12, 0.25, (m) => [[0, 64, 0.26], [0.28, 63, 0.26], [0.56, 62, 0.26], [0.84, 61, 0.75]].forEach(([t, n, l]) => {
      const wah = (x: number) => 500 + 900 * Math.abs(Math.sin((x / l!) * Math.PI * (l! > 0.5 ? 3 : 1)));
      m.add(filter('low', brass(n! - 7, l!), wah, 3), t!, 1);
    })),
    cheer: effect(2.6, 0.12, 0.35, (m) => {
      crowd(m, 0, 1.5, 'a', (x) => 1 + 0.35 * Math.sin(Math.min(1, x * 1.4) * Math.PI * 0.6), 34, 0.3);
      crowd(m, 0.05, 1.1, 'e', (x) => 1.25 + 0.2 * x, 14, 0.25);
      applause(m, 0.15, 2.3, 1.6);
      m.add(whistle(), 0.35, 0.06, 0.6).add(whistle(), 0.8, 0.05, -0.7);
    }),
    aww: effect(1.7, 0.09, 0.35, (m) => crowd(m, 0, 1.3, 'o', (x) => 1.15 - 0.4 * x, 34, 0.3)),
    ooh: effect(1.5, 0.09, 0.35, (m) => crowd(m, 0, 1.1, 'u', (x) => 0.95 + 0.4 * Math.sin(x * Math.PI), 34, 0.35)),
    ovation: effect(6.5, 0.12, 0.35, (m) => {
      crowd(m, 0, 2.2, 'a', (x) => 1.1 + 0.3 * Math.sin(x * Math.PI), 40, 0.3);
      crowd(m, 1.6, 1.8, 'e', (x) => 1.2 + 0.2 * Math.sin(x * Math.PI), 26, 0.28);
      applause(m, 0, 6.3, 1.9);
      [0.4, 1.1, 1.9, 2.8, 3.9].forEach((t, i) => m.add(whistle(), t, 0.06, i % 2 ? 0.7 : -0.7));
    }),
    whoosh: effect(0.75, 0.09, 0.15, (m) => m.add(sweep(300, 4500, 0.7, (t) => Math.sin((t / 0.7) * Math.PI) ** 2), 0, 1)),
    /** A title or a rival lands on the screen. */
    slam: effect(1.3, 0.16, 0.3, (m) => {
      m.add(boom(), 0, 1).add(clap(), 0, 0.6).add(crash(1), 0, 0.3);
      chord(m, 0, [45, 52, 57, 64], (n) => brass(n, 0.35), 0.4);
    }),
    /** A free tile lights up. Played higher and higher in a row. */
    tile: effect(0.8, 0.12, 0.25, (m) => {
      m.add(kick(0.8), 0, 0.7);
      [69, 76, 81].forEach((n, i) => m.add(glass(n, 0.6), i * 0.035, 0.7, (i - 1) * 0.5));
      chord(m, 0, [69, 76], (n) => synth(n, 0.25), 0.3);
    }),
    /** A tile taken from somebody. */
    steal: effect(1, 0.15, 0.25, (m) => {
      const scratch = (t: number) => 700 + 1800 * Math.abs(Math.sin(t * 24));
      m.add(gain(filter('band', mixDown(hiss(0.2), osc('saw', (t) => scratch(t) / 4, 0.2)), scratch, 2.5), held(0.005, 0.03, 0.2)), 0, 0.9);
      m.add(boom(), 0.2, 1).add(clap(), 0.2, 0.5);
      chord(m, 0.2, [57, 63, 69], (n) => synth(n, 0.4, 1.2), 0.5);
    }),
    freeze: effect(1.5, 0.1, 0.45, (m) => {
      [100, 97, 93, 90, 88, 85, 81].forEach((n, i) => m.add(glass(n, 0.7), i * 0.045, 0.6, i % 2 ? 0.7 : -0.7));
      m.add(sweep(7000, 1800, 0.9, (t) => 0.35 * Math.exp(-t / 0.3)), 0, 1).add(gain(filter('high', hiss(0.12), 3000), (t) => Math.exp(-t / 0.02)), 0.34, 0.8);
    }),
    double: effect(1.7, 0.17, 0.2, (m) => {
      const drop = (t: number) => 38 + 75 * Math.exp(-t / 0.18);
      for (const t of [0, 0.42]) m.add(drive(gain(mixDown(osc('sine', drop, 0.9), gain(filter('low', osc('saw', drop, 0.9), 420), 0.5)), pluck(0.003, 0.32, 0.9)), 2.4), t, 1);
    }),
    /** Everyone's name in the opening parade. */
    enter: effect(1, 0.12, 0.3, (m) => {
      m.add(sweep(400, 3500, 0.22, (t) => t / 0.22), 0, 0.5).add(kick(), 0.2, 0.9).add(clap(), 0.2, 0.5);
      chord(m, 0.2, [69, 72, 76], (n) => chop([n, n + 12], 0.3), 0.6);
    }),
    riser: effect(2.6, 0.09, 0.2, (m) => {
      m.add(sweep(200, 7000, 2.5, (t) => (t / 2.5) ** 2), 0, 0.8);
      m.add(gain(filter('low', osc('saw', (t) => 110 * 2 ** ((t / 2.5) * 2), 2.5), (t) => 400 + 2500 * (t / 2.5)), (t) => 0.3 * (t / 2.5) ** 1.5), 0, 1);
    }),
    step: effect(0.7, 0.12, 0.25, (m) => [72, 76, 79, 84].forEach((n, i) => m.add(synth(n, 0.2), i * 0.055, 0.7, (i - 1.5) / 3).add(glass(n + 12, 0.4), i * 0.055, 0.3))),
    fanfare: effect(4.2, 0.16, 0.35, (m) => {
      const line: [number, number[], number][] = [[0, [60, 64, 67], 0.14], [0.17, [60, 64, 67], 0.14], [0.34, [60, 64, 67], 0.14], [0.51, [65, 69, 72], 0.45], [1.02, [62, 67, 71], 0.3], [1.36, [67, 71, 74], 0.3], [1.7, [64, 67, 72, 76, 79, 84], 1.9]];
      for (const [t, notes, l] of line) {
        chord(m, t, notes, (n) => brass(n, l), 0.55);
        m.add(tom(45), t, 0.6).add(snare(), t, 0.3);
      }
      m.add(boom(), 1.7, 1).add(crash(2.4), 1.7, 0.6);
      chord(m, 1.7, [84, 88, 91], (n) => strings(n, 1.9), 0.4);
      [84, 88, 91, 96, 100, 103].forEach((n, i) => m.add(glass(n, 0.9), 1.8 + i * 0.07, 0.35, i % 2 ? 0.6 : -0.6));
    }),
    ...Object.fromEntries(
      // Pani Kula does not speak in words. She babbles in these syllables while her line is on the screen.
      (['a', 'o', 'e', 'u', 'i', 'a', 'e', 'o'] as Vowel[]).map((vowel, i) => {
        const from = 290 + 45 * ((i * 3) % 5);
        const bend = i % 2 ? 1.18 : 0.88;
        const sound = voice(vowel, (t) => from * (1 + (bend - 1) * (t / 0.13)), 0.13, 0.05);
        const onset = gain(filter('band', hiss(0.02), 1400 + 500 * (i % 4), 2), (t) => Math.exp(-t / 0.006));
        return [`babble-${i}`, effect(0.24, 0.07, 0.12, (m) => m.add(onset, 0, i % 3 ? 0.7 : 0).add(gain(sound, held(0.012, 0.04, 0.13)), 0.008, 1).add(glass(93 + (i % 5), 0.2), 0, 0.05))];
      }),
    ),
  };
}
