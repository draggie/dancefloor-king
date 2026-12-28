export const BEAT_MS = 1200;
export const BEATS = 18;
/** Beats at the start that only set the tempo. */
export const WARM_UP = 4;

const RATE = 44100;

export const audio = new AudioContext();

const beep = (t: number, hz: number) => (t < 0 || t > 0.08 ? 0 : Math.sin(2 * Math.PI * hz * t) * Math.exp(-t * 50));

export function clickBuffer(): AudioBuffer {
  const buffer = audio.createBuffer(1, RATE * 0.1, RATE);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = 0.8 * beep(i / RATE, 1200);
  return buffer;
}

/** The same clicks as an ordinary sound file, the way background music would be played. */
export function clickTrackUrl(): string {
  const samples = Math.ceil((RATE * BEAT_MS * (BEATS + 1)) / 1000);
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples * 2, true);
  for (let beat = 1; beat <= BEATS; beat++) {
    const from = Math.round((beat * BEAT_MS * RATE) / 1000);
    for (let i = 0; i < RATE * 0.1; i++) view.setInt16(44 + (from + i) * 2, beep(i / RATE, 1200) * 26000, true);
  }
  return URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }));
}

/** Eight loops of the same length, one per character, to find out whether the TV can mix them live. */
export function startEightLoops(): { setLeader: (index: number) => void; stop: () => void } {
  const notes = [98, 147, 196, 247, 294, 392, 494, 587];
  const gains = notes.map((hz, voice) => {
    const buffer = audio.createBuffer(1, RATE * 2, RATE);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / RATE;
      const sinceNote = (t + voice * 0.125) % 0.5;
      data[i] = Math.sin(2 * Math.PI * hz * t) * Math.exp(-sinceNote * 7) * Math.min(1, sinceNote * 200) * 0.5;
    }
    const source = new AudioBufferSourceNode(audio, { buffer, loop: true });
    const gain = new GainNode(audio, { gain: 0.12 });
    source.connect(gain).connect(audio.destination);
    source.start();
    return { source, gain };
  });
  return {
    setLeader: (index) =>
      gains.forEach(({ gain }, i) => gain.gain.setTargetAtTime(i === index ? 0.5 : 0.08, audio.currentTime, 0.1)),
    stop: () => gains.forEach(({ source }) => source.stop()),
  };
}
