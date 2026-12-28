import { Mix } from './dsp.ts';
import { bass, brass, chop, clap, contrabass, crash, glass, hat, kick, piano, shaker, snare, strings, synth, tambourine, tom } from './instruments.ts';

/**
 * All music is written here, note by note, for this game. A song is a loop of one or more layers that the game mixes
 * live, so tension can grow without changing the tune.
 */
export interface Song {
  bpm: number;
  bars: number;
  layers: Record<string, Mix>;
}

type Hit = (step: number, level?: number) => void;
/** Plays a bar written as 16 characters: `x` a hit, `o` a quieter one, `.` nothing. */
const pattern = (bars: Iterable<number>, line: string, hit: Hit) => {
  for (const bar of bars) [...line].forEach((c, i) => c !== '.' && hit(bar * 16 + i, c === 'x' ? 1 : 0.5));
};
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
/** `[step, note, length in steps]` */
type Note = [number, number, number];

function studio(bpm: number, bars: number) {
  const step = 60 / bpm / 4;
  const layer = () => new Mix(bars * 16 * step, true);
  /** Everything but the kick makes room for it on each beat: the sound of a club. */
  const pump = (mix: Mix, depth: number) => mix.shape((t) => 1 - depth * Math.exp(-((t / (step * 4)) % 1) * 4.5));
  /** A little swing makes sixteenths dance. */
  const time = (s: number, swing = 0.12) => (s + (s % 2 === 1 ? swing : 0)) * step;
  return { step, layer, pump, time };
}

const KLUB = [
  { root: 33, chord: [60, 64, 67, 71] }, // Am9
  { root: 38, chord: [60, 64, 66, 69] }, // D9
  { root: 31, chord: [59, 62, 66, 69] }, // Gmaj9
  { root: 28, chord: [59, 62, 67, 69] }, // Em11
];

/** Lobby, votes and tiles: easy disco funk. */
export function klub(): Song {
  const [bpm, bars] = [118, 16];
  const { step, layer, pump, time } = studio(bpm, bars);
  const all = range(0, bars);
  const [drums, tune, base, top] = [layer(), layer(), layer(), layer()];

  pattern(all, 'x...x...x...x...', (s) => drums.add(kick(), time(s), 0.85));
  pattern(all, '....x.......x...', (s) => drums.add(clap(), time(s), 0.5, 0.08));
  pattern(all, 'x.oxx.oxx.oxx.ox', (s, l = 1) => drums.add(hat(), time(s), 0.16 * l, -0.25));
  pattern(all, '..x...x...x...x.', (s) => drums.add(hat(true), time(s), 0.24, 0.25));
  pattern(all, 'xoxoxoxoxoxoxoxo', (s, l = 1) => drums.add(shaker(), time(s), 0.1 * l, 0.5));
  for (const bar of [7, 15]) {
    [[10, 57], [12, 55], [13, 52], [14, 50], [15, 45]].forEach(([s, n]) => drums.add(tom(n!), time(bar * 16 + s!), 0.4, (s! - 12) / 5));
  }
  drums.add(crash(), 0, 0.22, -0.3);

  for (const bar of all) {
    const { root, chord } = KLUB[bar % 4]!;
    const next = KLUB[(bar + 1) % 4]!.root;
    const line: Note[] = [
      [0, root, 2], [2, root + 12, 1], [3, root + 12, 1], [6, root + 12, 2], [8, root, 1],
      [10, root + 7, 2], [11, root + 10, 1], [12, root + 12, 1], [14, next + (next > root ? -2 : 2), 1], [15, next + (next > root ? -1 : 1), 1],
    ];
    for (const [s, n, l] of line) tune.add(bass(n, l * step * 0.92), time(bar * 16 + s), 0.55);
    for (const [s, l] of [[0, 3], [3, 2], [10, 4]] as const) {
      chord.forEach((n, i) => tune.add(piano(n, l * step * 1.6), time(bar * 16 + s), 0.17, (i - 1.5) / 3));
    }
  }
  base.blend(drums).blend(pump(tune, 0.35));

  const hook: Note[] = [
    [0, 76, 3], [3, 79, 3], [6, 81, 6], [14, 79, 1], [15, 81, 1],
    [16, 83, 3], [19, 81, 3], [22, 78, 6],
    [32, 74, 3], [35, 78, 3], [38, 81, 4], [42, 83, 2], [44, 86, 4],
    [48, 83, 6], [54, 79, 2], [56, 76, 7],
  ];
  const answer: Note[] = [
    [0, 88, 6], [6, 86, 2], [8, 84, 4], [12, 83, 2], [14, 81, 2],
    [16, 81, 6], [22, 84, 2], [24, 86, 7],
    [32, 86, 6], [38, 83, 2], [40, 81, 4], [44, 78, 2], [46, 74, 2],
    [48, 76, 14],
  ];
  const lead = layer();
  for (const [phrase, notes] of [[0, hook], [1, hook], [2, answer], [3, hook]] as const) {
    for (const [s, n, l] of notes) {
      const t = time(phrase * 64 + s);
      lead.add(strings(n, l * step), t, 0.42, -0.25).add(strings(n - 12, l * step), t, 0.34, 0.25);
    }
  }
  const horns = layer();
  for (const bar of all) {
    const { chord } = KLUB[bar % 4]!;
    pattern([bar], '.xx..x.xx..x.xx.', (s, l = 1) => top.add(chop(chord.map((n) => n + 12), 0.07, (s % 4) / 4), time(s), 0.42 * l, 0.45));
    if (bar % 4 === 3) for (const [s, l] of [[10, 1], [12, 1], [14, 2]] as const) chord.forEach((n) => horns.add(brass(n, l * step), time(bar * 16 + s), 0.3, 0.15));
    if (bar >= 8 && bar < 12) for (const s of [0, 6]) chord.forEach((n) => horns.add(brass(n, step * 1.5), time(bar * 16 + s), 0.24, 0.15));
  }
  pump(top.blend(lead.reverb(0.35, 1.8)).blend(horns.reverb(0.2)), 0.3);
  return { bpm, bars, layers: { base: base.master(0.15), top: top.master(0.085) } };
}

/** Thinking time. `pulse` alone waits patiently; `drive` joins it when time runs out. */
export function napiecie(): Song {
  const [bpm, bars] = [120, 8];
  const { step, layer, pump, time } = studio(bpm, bars);
  const all = range(0, bars);
  const [pulse, arp, drive, hits] = [layer(), layer(), layer(), layer()];
  const roots = [33, 33, 29, 29, 38, 38, 28, 28]; // Am F Dm E
  const chords = [[57, 60, 64], [57, 60, 64], [57, 60, 65], [57, 60, 65], [57, 62, 65], [57, 62, 65], [56, 59, 64], [56, 62, 64]];

  pattern(all, 'x.......x.......', (s) => pulse.add(kick(0.6), time(s, 0), 0.5));
  pattern(all, 'x.o.x.o.x.o.x.o.', (s, l = 1) => pulse.add(hat(), time(s, 0), 0.2 * l, s % 8 === 0 ? -0.4 : 0.4));
  for (const bar of all) {
    [0, 3, 6, 8, 11, 14].forEach((s, i) => pulse.add(bass(roots[bar]!, step * 1.6, 0.35), time(bar * 16 + s, 0), i % 3 === 0 ? 0.5 : 0.34));
    const [a, b, c] = chords[bar]! as [number, number, number];
    [a, c, b, c, a + 12, c, b, c].forEach((n, i) => arp.add(glass(n + 12, 0.7), time(bar * 16 + i * 2, 0), 0.2, i % 2 ? 0.5 : -0.5));
    chords[bar]!.forEach((n, i) => arp.add(strings(n, step * 15.5), time(bar * 16), 0.09, (i - 1) / 2));
  }
  pulse.blend(arp.reverb(0.5, 2));

  pattern(all, 'x...x...x...x...', (s) => hits.add(kick(), time(s, 0), 0.8));
  pattern(all, '....x.......x..o', (s, l = 1) => hits.add(clap(), time(s, 0), 0.5 * l));
  pattern(all, 'xoxxxoxxxoxxxoxx', (s, l = 1) => hits.add(hat(), time(s, 0), 0.22 * l, 0.3));
  for (const bar of all) {
    range(0, 16).forEach((s) => drive.add(synth(roots[bar]! + 24 + (s % 4 === 3 ? 12 : 0), step * 0.9, 0.35 + bar / 14), time(bar * 16 + s, 0), 0.4, s % 2 ? 0.35 : -0.35));
  }
  pump(drive, 0.4).blend(hits);
  return { bpm, bars, layers: { pulse: pulse.master(0.1), drive: drive.master(0.11) } };
}

/** Catching lights: fast electro. */
export function pogon(): Song {
  const [bpm, bars] = [140, 16];
  const { step, layer, pump, time } = studio(bpm, bars);
  const all = range(0, bars);
  const [drums, tune, lead] = [layer(), layer(), layer()];
  const roots = [33, 33, 36, 31]; // Am C G
  const chords = [[69, 72, 76], [69, 72, 76], [67, 72, 76], [67, 71, 74]];

  pattern(all, 'x...x...x...x...', (s) => drums.add(kick(), time(s, 0), 0.9));
  pattern(all, '....x.......x...', (s) => drums.add(snare(), time(s, 0), 0.42).add(clap(), time(s, 0), 0.35));
  pattern(all, '..x...x...x...x.', (s) => drums.add(hat(true), time(s, 0), 0.26, 0.2));
  pattern(all, 'xoxoxoxoxoxoxoxo', (s, l = 1) => drums.add(hat(), time(s, 0), 0.15 * l, -0.3));
  pattern([7, 15], '........xxxxxxxx', (s) => drums.add(snare(), time(s, 0), 0.12 + 0.04 * (s % 8)));
  drums.add(crash(), 0, 0.25).add(crash(), time(128), 0.25);
  for (const bar of all) {
    const root = roots[bar % 4]!;
    pattern([bar], 'x.xx.xx.x.xx.xxx', (s) => tune.add(bass(root + (s % 4 === 2 ? 12 : 0), step * 0.85, 1.3), time(s, 0), 0.5));
    const chord = chords[bar % 4]!;
    range(0, 16).forEach((s) => tune.add(synth(chord[s % 3]! + (s % 6 > 2 ? 12 : 0), step * 1.4, 0.5 + 0.5 * Math.sin((bar * 16 + s) / 20)), time(bar * 16 + s, 0), 0.3, Math.sin(s) * 0.6));
  }
  const riff: Note[] = [[0, 81, 2], [3, 81, 1], [4, 84, 2], [6, 81, 2], [8, 79, 2], [10, 76, 2], [12, 79, 3], [16, 81, 2], [19, 81, 1], [20, 84, 2], [22, 88, 2], [24, 86, 2], [26, 84, 2], [28, 81, 3]];
  const reply: Note[] = [[0, 79, 2], [3, 79, 1], [4, 84, 2], [6, 79, 2], [8, 76, 2], [10, 79, 2], [12, 84, 3], [16, 83, 2], [19, 83, 1], [20, 86, 2], [22, 83, 2], [24, 79, 2], [26, 81, 2], [28, 83, 3]];
  for (const phrase of [2, 3]) {
    for (const [from, notes] of [[0, riff], [32, reply]] as const) {
      for (const [s, n, l] of notes) lead.add(brass(n, l * step * 0.9), time(phrase * 64 + from + s, 0), 0.32).add(synth(n, l * step), time(phrase * 64 + from + s, 0), 0.3);
    }
  }
  pump(tune.blend(lead.reverb(0.25)), 0.45).blend(drums);
  return { bpm, bars, layers: { all: tune.master(0.15) } };
}

/** Two rivals face each other: heavy, low and a bit of a western. */
export function pojedynek(): Song {
  const [bpm, bars] = [126, 16];
  const { step, layer, pump, time } = studio(bpm, bars);
  const all = range(0, bars);
  const [drums, tune, lead] = [layer(), layer(), layer()];
  const roots = [28, 28, 24, 26]; // Em C D
  const chords = [[64, 67, 71], [64, 67, 71], [64, 67, 72], [62, 66, 69]];

  pattern(all, 'x...x...x...x..o', (s, l = 1) => drums.add(kick(1.2), time(s, 0), 0.9 * l));
  pattern(all, '....x.......x...', (s) => drums.add(clap(), time(s, 0), 0.55).add(snare(), time(s, 0), 0.3));
  pattern(all, 'xoxxxoxxxoxxxoxx', (s, l = 1) => drums.add(hat(), time(s, 0), 0.16 * l, 0.3));
  pattern(all, 'x..x..x.x..x..x.', (s) => drums.add(tom(40 + (s % 3) * 4), time(s, 0), 0.28, ((s % 3) - 1) * 0.6));
  drums.add(crash(), 0, 0.3).add(crash(), time(128), 0.25);
  for (const bar of all) {
    const root = roots[bar % 4]!;
    pattern([bar], 'x.xxx.xxx.xxx.xx', (s, l = 1) => tune.add(bass(root + 12, step * 0.8, 1), time(s, 0), 0.5 * l).add(bass(root, step * 0.8, 0.4), time(s, 0), 0.35));
    const [a, b, c] = chords[bar % 4]! as [number, number, number];
    [a, b, c, b, a + 12, c, b, c, a, b, c, b, a + 12, c, b, c].forEach((n, s) => tune.add(strings(n, step * 0.8), time(bar * 16 + s, 0), 0.4, s % 2 ? 0.4 : -0.4));
    if (bar % 4 === 3) [0, 3, 6].forEach((s) => [a, b, c].forEach((n) => tune.add(brass(n - 12, step * 2), time(bar * 16 + s, 0), 0.3)));
  }
  const call: Note[] = [[0, 76, 6], [6, 74, 1], [7, 76, 1], [8, 79, 6], [14, 78, 2], [16, 76, 12], [32, 72, 6], [38, 74, 1], [39, 76, 1], [40, 79, 4], [44, 83, 4], [48, 81, 6], [54, 78, 2], [56, 74, 8]];
  for (const phrase of [1, 2, 3]) {
    for (const [s, n, l] of call) {
      const t = time(phrase * 64 + s, 0);
      lead.add(brass(n - 12, l * step), t, 0.4, -0.1);
      if (phrase === 3) lead.add(strings(n + 12, l * step), t, 0.4, 0.2);
    }
  }
  pump(tune.blend(lead.reverb(0.4, 2)), 0.3).blend(drums);
  return { bpm, bars, layers: { all: tune.master(0.15) } };
}

/** The climb to the booth: chords that keep rising. */
export function final(): Song {
  const [bpm, bars] = [132, 16];
  const { step, layer, pump, time } = studio(bpm, bars);
  const all = range(0, bars);
  const [drums, tune, wide] = [layer(), layer(), layer()];
  const roots = [29, 31, 33, 33, 29, 31, 36, 28]; // F G Am Am F G C E
  const chords = [[60, 65, 69], [62, 67, 71], [64, 69, 72], [64, 69, 72], [65, 69, 72], [67, 71, 74], [67, 72, 76], [68, 71, 76]];

  pattern(all, 'x...x...x...x...', (s) => drums.add(kick(1.1), time(s, 0), 0.9));
  pattern(all, '....x.......x...', (s) => drums.add(clap(), time(s, 0), 0.5).add(snare(), time(s, 0), 0.3));
  pattern(all, '..x...x...x...x.', (s) => drums.add(hat(true), time(s, 0), 0.26, 0.2));
  pattern(all, 'x.xxx.xxx.xxx.xx', (s) => drums.add(hat(), time(s, 0), 0.12, -0.3));
  pattern([7, 15], '....x.x.xxxxxxxx', (s) => drums.add(snare(), time(s, 0), 0.14 + 0.02 * (s % 16)));
  drums.add(crash(), 0, 0.3).add(crash(), time(128), 0.3);
  for (const bar of all) {
    const root = roots[bar % 8]!;
    const chord = chords[bar % 8]!;
    pattern([bar], '..xx..xx..xx..xx', (s) => tune.add(bass(root + (s % 2 ? 12 : 0), step * 0.9, 1), time(s, 0), 0.55));
    pattern([bar], 'x..x..x.x..x..x.', (s) => chord.forEach((n, i) => tune.add(synth(n, step * 2, 0.8), time(s, 0), 0.24, (i - 1) / 2)));
    chord.forEach((n, i) => wide.add(strings(n, step * 15.8), time(bar * 16), 0.16, (i - 1) / 1.5).add(strings(n + 12, step * 15.8), time(bar * 16), 0.1, (1 - i) / 1.5));
  }
  const climb: Note[] = [
    [0, 72, 4], [4, 72, 2], [6, 74, 2], [8, 76, 8], [16, 74, 4], [20, 74, 2], [22, 76, 2], [24, 79, 8],
    [32, 76, 4], [36, 76, 2], [38, 79, 2], [40, 81, 12], [54, 79, 2], [56, 81, 2], [58, 83, 2], [60, 84, 4],
    [64, 84, 4], [68, 84, 2], [70, 81, 2], [72, 84, 8], [80, 83, 4], [84, 83, 2], [86, 79, 2], [88, 86, 8],
    [96, 88, 6], [102, 86, 2], [104, 84, 8], [112, 83, 6], [118, 80, 2], [120, 83, 4], [124, 88, 4],
  ];
  const lead = layer();
  for (const phrase of [0, 1]) for (const [s, n, l] of climb) {
    const t = time(phrase * 128 + s, 0);
    lead.add(brass(n - 12, l * step * 0.95), t, phrase ? 0.4 : 0.26, -0.15);
    if (phrase) lead.add(strings(n, l * step), t, 0.45, 0.2);
  }
  pump(tune.blend(wide.reverb(0.4, 2.2)).blend(lead.reverb(0.3, 1.8)), 0.4).blend(drums);
  return { bpm, bars, layers: { all: tune.master(0.155) } };
}

/** The winner's dance. */
export function impreza(): Song {
  const [bpm, bars] = [122, 16];
  const { step, layer, pump, time } = studio(bpm, bars);
  const all = range(0, bars);
  const [drums, tune, lead] = [layer(), layer(), layer()];
  const roots = [36, 33, 29, 31]; // C Am F G
  const chords = [[64, 67, 72], [64, 69, 72], [65, 69, 72], [62, 67, 71]];

  pattern(all, 'x...x...x...x...', (s) => drums.add(kick(), time(s), 0.85));
  pattern(all, '....x.......x...', (s) => drums.add(clap(), time(s), 0.55));
  pattern(all, '..x...x...x...x.', (s) => drums.add(hat(true), time(s), 0.26, 0.25));
  pattern(all, 'x.oxx.oxx.oxx.ox', (s, l = 1) => drums.add(hat(), time(s), 0.15 * l, -0.25));
  pattern(all, 'x.x.x.xxx.x.x.xx', (s) => drums.add(tambourine(0.7), time(s), 0.13, 0.5));
  drums.add(crash(), 0, 0.3).add(crash(), time(128), 0.25);
  for (const bar of all) {
    const root = roots[bar % 4]!;
    const chord = chords[bar % 4]!;
    [[0, 0], [2, 12], [4, 0], [6, 12], [7, 12], [8, 0], [10, 12], [12, 7], [14, 12], [15, 7]].forEach(([s, up]) =>
      tune.add(bass(root + up!, step * 1.1), time(bar * 16 + s!), 0.52),
    );
    for (const s of [2, 6, 10, 14]) chord.forEach((n, i) => tune.add(piano(n + 12, step * 2.4), time(bar * 16 + s), 0.24, (i - 1) / 2));
    pattern([bar], '.xx..x.x.xx..xx.', (s) => tune.add(chop(chord.map((n) => n + 12), 0.07, 0.8), time(s), 0.3, 0.4));
    if (bar % 4 === 3) [12, 14].forEach((s) => tune.add(contrabass(root + 12, step * 2), time(bar * 16 + s), 0.3));
  }
  const hook: Note[] = [
    [0, 79, 3], [3, 79, 3], [6, 76, 2], [8, 79, 3], [11, 81, 3], [14, 79, 2],
    [16, 76, 3], [19, 76, 3], [22, 72, 2], [24, 76, 6],
    [32, 77, 3], [35, 77, 3], [38, 81, 2], [40, 84, 3], [43, 81, 3], [46, 77, 2],
    [48, 79, 3], [51, 81, 3], [54, 83, 2], [56, 86, 6],
  ];
  for (const phrase of range(0, 4)) for (const [s, n, l] of hook) {
    const t = time(phrase * 64 + s);
    lead.add(brass(n - 12, l * step * 0.85), t, 0.36, -0.2);
    if (phrase % 2) lead.add(strings(n + 12, l * step), t, 0.4, 0.25);
  }
  pump(tune.blend(lead.reverb(0.3, 1.6)), 0.32).blend(drums);
  return { bpm, bars, layers: { all: tune.master(0.15) } };
}
