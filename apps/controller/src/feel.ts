import type { CharacterId } from '@krol/protocol';

/** Sound and touch of the phone. Everything is made up on the spot, so there is nothing to download. */
let context: AudioContext | undefined;

/** Phones allow sound only after a touch, so the first one anywhere in the game switches it on. */
export function unlockSoundOnTouch(): void {
  // The end of a touch is what Safari accepts; the start is enough elsewhere.
  for (const type of ['pointerdown', 'pointerup', 'click'] as const) {
    addEventListener(
      type,
      () => {
        context ??= new AudioContext({ latencyHint: 'interactive' });
        // Locking the phone or a call suspends sound again.
        if (context.state !== 'running') void context.resume();
      },
      true,
    );
  }
}

interface Tone {
  /** MIDI note. */
  note: number;
  /** Slides to this note. */
  to?: number;
  /** Seconds from now, and how long. */
  at?: number;
  for?: number;
  type?: OscillatorType;
  volume?: number;
}
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

function tones(list: Tone[]): void {
  if (context?.state !== 'running') return;
  for (const { note, to, at = 0, for: length = 0.12, type = 'triangle', volume = 0.3 } of list) {
    const start = context.currentTime + at;
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    const tone = new OscillatorNode(context, { type, frequency: hz(note) });
    if (to !== undefined) tone.frequency.exponentialRampToValueAtTime(hz(to), start + length);
    tone.connect(gain).connect(context.destination);
    tone.start(start);
    tone.stop(start + length + 0.02);
  }
}

let noise: AudioBuffer | undefined;
function hiss({ at = 0, for: length = 0.1, cutoff = 4000, volume = 0.3 }): void {
  if (context?.state !== 'running') return;
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    noise.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
  }
  const start = context.currentTime + at;
  const source = new AudioBufferSourceNode(context, { buffer: noise });
  const gain = new GainNode(context, { gain: volume });
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  source.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: cutoff })).connect(gain).connect(context.destination);
  source.start(start, 0, length + 0.02);
}

/** Android only; an iPhone ignores it, hence every touch also has a sound and a visible answer. */
const buzz = (pattern: number | number[]) => void navigator.vibrate?.(pattern);

const run = (notes: number[], step: number, more: Omit<Tone, 'note' | 'at'> = {}): Tone[] => notes.map((note, i) => ({ note, at: i * step, ...more }));

const FEELS = {
  tap: () => (tones([{ note: 76, for: 0.05, volume: 0.16 }]), buzz(10)),
  /** The answer is sent and cannot be changed. */
  lock: () => (tones([{ note: 57, for: 0.16, volume: 0.35 }, { note: 69, at: 0.06, for: 0.2 }]), hiss({ for: 0.03, cutoff: 2500 }), buzz(35)),
  good: () => (tones([...run([72, 76, 79, 84], 0.07, { for: 0.3 }), ...run([84, 88], 0.07, { type: 'sine', for: 0.5, volume: 0.15 })]), buzz([30, 40, 30, 40, 90])),
  bad: () => (tones([{ note: 55, to: 48, for: 0.4, type: 'sawtooth', volume: 0.16 }, { note: 54, to: 47, for: 0.4, type: 'sawtooth', volume: 0.12 }]), buzz(220)),
  suspense: () => (tones([0, 0.16, 0.8, 0.96].map((at) => ({ note: 33, at, for: 0.16, type: 'sine', volume: 0.6 }))), buzz([40, 100, 40, 480, 40, 100, 40])),
  trap: () => (tones([{ note: 46, to: 34, for: 0.28, type: 'square', volume: 0.14 }]), buzz([50, 40, 50])),
  freeze: () => (tones(run([100, 96, 91, 88, 84], 0.05, { type: 'sine', for: 0.5, volume: 0.2 })), hiss({ for: 0.3, cutoff: 7000 }), buzz([200, 60, 60])),
  thaw: () => (hiss({ for: 0.12, cutoff: 5000 }), tones(run([79, 84], 0.06)), buzz(40)),
  /** Something needs this player now. */
  call: () => (tones(run([69, 76, 81], 0.09, { for: 0.25 })), buzz([60, 50, 60])),
  tick: () => (tones([{ note: 88, for: 0.04, type: 'square', volume: 0.08 }]), buzz(12)),
  win: () => (tones([...run([67, 67, 67, 72, 76, 79, 84], 0.12, { for: 0.35, type: 'sawtooth', volume: 0.14 }), ...run([60, 64, 67], 0, { at: 0.72, for: 0.9, volume: 0.2 } as object)]), buzz([60, 60, 60, 60, 60, 60, 300])),
  lose: () => (tones(run([67, 65, 63, 60], 0.17, { for: 0.3 })), buzz([80, 80, 160])),
  boost: () => (tones([{ note: 45, to: 33, for: 0.5, type: 'sine', volume: 0.7 }, { note: 45, to: 33, at: 0.3, for: 0.6, type: 'sine', volume: 0.7 }]), buzz([120, 80, 240])),
} satisfies Record<string, () => void>;
export type Feel = keyof typeof FEELS;
export const feel = (kind: Feel): void => FEELS[kind]();

/** Notes climb with every catch in a row. */
export function feelCatch(streak: number): void {
  const scale = [69, 72, 74, 76, 79, 81, 84, 86, 88];
  tones([{ note: scale[Math.min(streak, scale.length - 1)]!, for: 0.16 }, { note: scale[Math.min(streak, scale.length - 1)]! + 12, at: 0.03, for: 0.12, type: 'sine', volume: 0.15 }]);
  buzz(18);
}

/** Any melody made of these four notes sounds good. */
const PADS = [60, 64, 67, 72];
export function playPad(pad: number, touched = false): void {
  tones([{ note: PADS[pad]!, for: 0.5, volume: 0.35 }, { note: PADS[pad]! + 12, for: 0.4, type: 'sine', volume: 0.3 }]);
  if (touched) buzz(20);
}

/** The first bar of every animal's own instrument, simplified for a phone speaker. */
const SIGNATURES: Record<CharacterId, () => void> = {
  bear: () => tones(run([45, 45, 52, 57], 0.13, { for: 0.3, volume: 0.6 })),
  fox: () => tones(run([69, 72, 74, 76], 0.11, { for: 0.2, type: 'sawtooth', volume: 0.12 })),
  owl: () => [0, 0.18, 0.36].forEach((at) => hiss({ at, for: at > 0.3 ? 0.5 : 0.16, cutoff: 7500, volume: 0.5 })),
  frog: () => [0, 0.12, 0.18, 0.3, 0.42].forEach((at) => hiss({ at, for: 0.07, cutoff: 6000, volume: 0.5 })),
  cat: () => tones(run([72, 76, 79, 81], 0.1, { for: 0.4, type: 'sine', volume: 0.35 })),
  beaver: () => tones([57, 57, 52, 52, 45].map((note, i) => ({ note, to: note - 12, at: i * 0.1, for: 0.18, type: 'sine', volume: 0.7 }))),
  goose: () => tones(run([69, 69, 69, 76], 0.12, { for: 0.2, type: 'square', volume: 0.1 })),
  hedgehog: () => tones(run([45, 48, 50, 52], 0.14, { for: 0.28, type: 'sawtooth', volume: 0.2 })),
};
export const playSignature = (id: CharacterId): void => SIGNATURES[id]();
