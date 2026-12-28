/**
 * The TV's sound. Everything goes through one AudioContext, because webOS cannot play several audio elements at once.
 * On the target TV it mixes eight loops without trouble.
 */
const urls = import.meta.glob<string>('./files/*.ogg', { eager: true, query: '?url', import: 'default' });

const SONGS = {
  klub: { bpm: 118, bars: 16, layers: ['base', 'top'] },
  napiecie: { bpm: 120, bars: 8, layers: ['pulse', 'drive'] },
  pogon: { bpm: 140, bars: 16, layers: ['all'] },
  pojedynek: { bpm: 126, bars: 16, layers: ['all'] },
  final: { bpm: 132, bars: 16, layers: ['all'] },
  impreza: { bpm: 122, bars: 16, layers: ['all'] },
} as const;
export type SongName = keyof typeof SONGS;
export interface Tune {
  song: SongName;
  /** Volume of each layer, 0 to 1, in the order above. */
  layers: readonly number[];
  /** 0 to 1. Low for screens that need quiet, such as melodies on phones. */
  volume?: number;
}

const context = new AudioContext();
const output = new DynamicsCompressorNode(context, { threshold: -10, ratio: 8, attack: 0.003, release: 0.18 });
// The compressor makes everything about 5 dB louder by itself; without this step cheers and drops would crackle.
const curve = Float32Array.from({ length: 2049 }, (_, i) => {
  const x = i / 1024 - 1;
  const over = Math.abs(x) - 0.7;
  return over <= 0 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh(over / 0.25));
});
output.connect(new GainNode(context, { gain: 0.62 })).connect(new WaveShaperNode(context, { curve })).connect(context.destination);
const effectsBus = new GainNode(context, { gain: 0.95 });
effectsBus.connect(output);
/** Muffles the music like a closed club door. */
const door = new BiquadFilterNode(context, { type: 'lowpass', frequency: 20_000, Q: 0.4 });
/** Lowered for a moment by effects that must be heard. */
const duck = new GainNode(context);
const musicBus = new GainNode(context, { gain: 0.62 });
door.connect(duck).connect(musicBus).connect(output);

const buffers = new Map<string, Promise<AudioBuffer | null>>();
function load(name: string): Promise<AudioBuffer | null> {
  let buffer = buffers.get(name);
  if (!buffer) {
    buffer = fetch(urls[`./files/${name}.ogg`]!)
      .then((r) => r.arrayBuffer())
      .then((data) => context.decodeAudioData(data))
      // The game goes on without a sound that failed to load; the next use tries again.
      .catch(() => (buffers.delete(name), null));
    buffers.set(name, buffer);
  }
  return buffer;
}
const layerFile = (song: SongName, layer: string) => `song-${song}-${layer}`;

/** Fetches all sounds ahead of time: effects first, then songs one by one in the order a match needs them. */
export async function preload(): Promise<void> {
  const names = Object.keys(urls).map((url) => url.slice('./files/'.length, -'.ogg'.length));
  await Promise.all(names.filter((n) => !n.startsWith('song-')).map(load));
  for (const [song, { layers }] of Object.entries(SONGS)) {
    for (const layer of layers) await load(layerFile(song as SongName, layer));
  }
}

/** Delay between the clock of the sound engine and the speakers, seconds. */
const latency = () => Math.min(0.4, (context.outputLatency || 0) + (context.baseLatency || 0));

// ---------------------------------------------------------------- Effects

interface PlayOptions {
  /** Seconds from now. */
  delay?: number;
  volume?: number;
  /** 1 is the original speed and pitch. */
  rate?: number;
  /** -1 left, 1 right. */
  pan?: number;
  /** Lowers the music for this many seconds. */
  over?: number;
}

/** Plays an effect and returns a function that cuts it short. */
export function play(name: string, { delay = 0, volume = 1, rate = 1, pan = 0, over = 0 }: PlayOptions = {}): () => void {
  if (context.state !== 'running') return () => {};
  const when = context.currentTime + delay;
  let source: AudioBufferSourceNode | null = null;
  let cancelled = false;
  void load(name).then((buffer) => {
    // An effect that is late by more than a moment would only confuse.
    if (!buffer || cancelled || context.currentTime > when + 0.4) return;
    source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
    source.connect(new GainNode(context, { gain: volume })).connect(new StereoPannerNode(context, { pan })).connect(effectsBus);
    source.start(when);
    if (over > 0) {
      duck.gain.setTargetAtTime(0.3, when, 0.03);
      duck.gain.setTargetAtTime(1, when + over, 0.25);
    }
  });
  return () => {
    cancelled = true;
    source?.stop();
  };
}

// ---------------------------------------------------------------- Music

interface Playing {
  song: SongName;
  gains: GainNode[];
  sources: AudioBufferSourceNode[];
  volume: GainNode;
  /** Beats played until `since`, and the speed from then on. */
  beats: number;
  since: number;
  rate: number;
}
let playing: Playing | null = null;
let wanted: Tune | null = null;

const beatsNow = (p: Playing, at: number) => p.beats + (Math.max(0, at - p.since) * SONGS[p.song].bpm * p.rate) / 60;

/** Moves to another tune on the next beat, or only changes the layers of the current one. */
export function setTune(tune: Tune | null): void {
  wanted = tune;
  void applyTune();
}

async function applyTune(): Promise<void> {
  const tune = wanted;
  if (context.state !== 'running') return;
  if (!tune) {
    fadeOut(playing, 0.5);
    playing = null;
    return announceBeat();
  }
  const { song, layers, volume = 1 } = tune;
  if (playing?.song !== song) {
    const loaded = await Promise.all(SONGS[song].layers.map((layer) => load(layerFile(song, layer))));
    // Something else may have been asked for in the meantime.
    if (wanted !== tune || loaded.some((b) => !b)) return;
    const now = context.currentTime + 0.05;
    let start = now;
    if (playing) {
      const beat = beatsNow(playing, now);
      start = now + ((Math.ceil(beat) - beat) * 60) / (SONGS[playing.song].bpm * playing.rate);
      fadeOut(playing, 0.12, start);
    }
    const master = new GainNode(context, { gain: volume });
    master.connect(door);
    const gains = layers.map((level) => new GainNode(context, { gain: level }));
    const seconds = (SONGS[song].bars * 4 * 60) / SONGS[song].bpm;
    const sources = loaded.map((buffer, i) => {
      const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: 0, loopEnd: seconds });
      source.connect(gains[i]!).connect(master);
      source.start(start);
      return source;
    });
    playing = { song, gains, sources, volume: master, beats: 0, since: start, rate: 1 };
    announceBeat();
  }
  const { currentTime } = context;
  playing!.gains.forEach((gain, i) => gain.gain.setTargetAtTime(layers[i] ?? 0, currentTime, 0.35));
  playing!.volume.gain.setTargetAtTime(volume, currentTime, 0.25);
}

function fadeOut(old: Playing | null, seconds: number, at = context.currentTime): void {
  if (!old) return;
  old.volume.gain.cancelScheduledValues(at);
  old.volume.gain.setTargetAtTime(0, at, seconds / 3);
  old.sources.forEach((s) => s.stop(at + seconds * 2));
}

/** Speeds the music up, and its pitch with it. 1 is normal. */
export function setSpeed(rate: number): void {
  if (!playing || playing.rate === rate) return;
  const now = context.currentTime;
  playing.beats = beatsNow(playing, now);
  playing.since = now;
  playing.rate = rate;
  playing.sources.forEach((s) => s.playbackRate.setValueAtTime(rate, now));
  announceBeat();
}

/** Closes or opens the "door" between the listener and the music. */
export function muffle(closed: boolean): void {
  door.frequency.setTargetAtTime(closed ? 260 : 20_000, context.currentTime, closed ? 0.08 : 0.05);
}

// ---------------------------------------------------------------- Beat, for everything that moves with the music

const FALLBACK_BPM = 118;

/** Beats since the tune started, as heard in the room right now. Without music, a steady clock. */
export function beat(): number {
  if (!playing || context.state !== 'running') return (performance.now() / 60_000) * FALLBACK_BPM;
  return beatsNow(playing, context.currentTime - latency());
}

const beatSeconds = () => (playing ? 60 / (SONGS[playing.song].bpm * playing.rate) : 60 / FALLBACK_BPM);
const announceBeat = () => document.documentElement.style.setProperty('--beat', `${beatSeconds()}s`);

/** Shifts all CSS animations named `beat-…` so that they land on the beat. */
function alignAnimations(): void {
  const beatMs = beatSeconds() * 1000;
  // An animation that starts at the beginning of the tune is in time, whatever whole number of beats it lasts.
  const origin = Number(document.timeline.currentTime) - beat() * beatMs;
  for (const animation of document.getAnimations()) {
    if (animation instanceof CSSAnimation && animation.animationName.startsWith('beat-')) {
      if (Math.abs(Number(animation.startTime) - origin) > 12) animation.startTime = origin;
    }
  }
}
setInterval(alignAnimations, 500);

// ---------------------------------------------------------------- Permission

/** Browsers stay silent until the first key press. An installed webOS app may play at once. */
export const isLocked = (): boolean => context.state !== 'running';
export function onLockChange(listener: () => void): () => void {
  context.addEventListener('statechange', listener);
  return () => context.removeEventListener('statechange', listener);
}
const unlock = () => void context.resume();
addEventListener('keydown', unlock);
addEventListener('pointerdown', unlock);
context.addEventListener('statechange', () => void applyTune());
