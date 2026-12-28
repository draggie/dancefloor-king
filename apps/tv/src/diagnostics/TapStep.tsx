import { useEffect, useRef, useState } from 'react';
import { audio, BEATS, BEAT_MS, clickBuffer, clickTrackUrl, WARM_UP } from './audio.ts';
import { Choice } from './Choice.tsx';
import { tapStats, type TapStats } from './stats.ts';

type Mode = 'flash' | 'effect' | 'music';
export type TapResult = Partial<Record<Mode, TapStats | { error: string }>>;

const MODES: { mode: Mode; title: string; text: string }[] = [
  {
    mode: 'flash',
    title: 'Naciskaj OK równo z błyskiem',
    text: 'Płytka będzie błyskać w stałym tempie. Naciskaj OK na pilocie dokładnie wtedy, gdy błyska, jakbyś wybijał rytm. Pierwsze błyski są na rozgrzewkę.',
  },
  {
    mode: 'effect',
    title: 'Naciskaj OK równo z dźwiękiem',
    text: 'Teraz tylko słuchaj. Możesz zamknąć oczy. Naciskaj OK dokładnie wtedy, gdy słyszysz stuknięcie.',
  },
  {
    mode: 'music',
    title: 'Jeszcze raz, równo z dźwiękiem',
    text: 'To samo zadanie, ale telewizor odtworzy dźwięk innym sposobem, tak jak muzykę w grze.',
  },
];

/** Schedules the beats and returns when, on the page's clock, the browser believes each one happens. */
async function playBeats(mode: Mode, flash: (on: boolean) => void, signal: AbortSignal): Promise<number[]> {
  const beats = Array.from({ length: BEATS }, (_, i) => (i + 1) * BEAT_MS);
  const wait = (until: number) =>
    new Promise<void>((resolve) => {
      const tick = () => (signal.aborted || performance.now() >= until ? resolve() : requestAnimationFrame(tick));
      tick();
    });

  if (mode === 'flash') {
    const start = performance.now();
    const shown: number[] = [];
    for (const beat of beats) {
      await wait(start + beat);
      flash(true);
      shown.push(performance.now());
      await wait(start + beat + 120);
      flash(false);
    }
    await wait(performance.now() + BEAT_MS * 0.7);
    return shown;
  }

  if (mode === 'effect') {
    await audio.resume();
    const buffer = clickBuffer();
    const start = performance.now();
    const audioStart = audio.currentTime;
    const sources = beats.map((beat) => {
      const source = new AudioBufferSourceNode(audio, { buffer });
      source.connect(audio.destination);
      source.start(audioStart + beat / 1000);
      return source;
    });
    await wait(start + beats.at(-1)! + BEAT_MS);
    if (signal.aborted) sources.forEach((s) => s.stop());
    return beats.map((beat) => start + beat);
  }

  const url = clickTrackUrl();
  const track = new Audio(url);
  try {
    await track.play();
    // The reported position moves in steps, so take the earliest start that fits all readings.
    let start = Infinity;
    const end = performance.now() + beats.at(-1)! + BEAT_MS;
    while (!signal.aborted && performance.now() < end && !track.ended) {
      await wait(performance.now() + 50);
      if (track.currentTime > 0.5) start = Math.min(start, performance.now() - track.currentTime * 1000);
    }
    return beats.map((beat) => start + beat);
  } finally {
    track.pause();
    URL.revokeObjectURL(url);
  }
}

function Tapping({ mode, onDone }: { mode: Mode; onDone: (stats: TapStats | { error: string }) => void }) {
  const tile = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const abort = new AbortController();
    const taps: number[] = [];
    const tap = (time: number) => {
      // The remote's pointer mode can send both a key and a click for one press.
      if (time - (taps.at(-1) ?? -Infinity) < 150) return;
      taps.push(time);
      setCount(taps.length);
    };
    const onKey = (e: KeyboardEvent) => !e.repeat && e.key === 'Enter' && tap(e.timeStamp);
    const onPointer = (e: PointerEvent) => tap(e.timeStamp);
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', onPointer);
    const flash = (on: boolean) => tile.current?.toggleAttribute('data-on', on);
    playBeats(mode, flash, abort.signal).then(
      (beats) => !abort.signal.aborted && done.current(tapStats(taps, beats.slice(WARM_UP), BEAT_MS)),
      (error: unknown) => !abort.signal.aborted && done.current({ error: String(error) }),
    );
    return () => {
      abort.abort();
      removeEventListener('keydown', onKey);
      removeEventListener('pointerdown', onPointer);
    };
  }, [mode]);

  return (
    <section className="tapping">
      <div ref={tile} className="flash-tile" data-listen={mode !== 'flash' || undefined}>
        {mode !== 'flash' && 'Słuchaj'}
      </div>
      <p>Naciśnięcia: {count}</p>
    </section>
  );
}

const MIN_TAPS = 8;

export function TapStep({ onDone }: { onDone: (result: TapResult) => void }) {
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<'intro' | 'tapping' | 'retry'>('intro');
  const result = useRef<TapResult>({});
  const { mode, title, text } = MODES[index]!;

  const advance = () => {
    if (index === MODES.length - 1) return onDone(result.current);
    setIndex(index + 1);
    setStage('intro');
  };
  const finish = (stats: TapStats | { error: string }) => {
    result.current[mode] = stats;
    if ('taps' in stats && stats.taps < MIN_TAPS) setStage('retry');
    else advance();
  };

  if (stage === 'tapping') return <Tapping mode={mode} onDone={finish} />;
  if (stage === 'retry') {
    return (
      <Choice
        key="retry"
        title="Za mało trafień"
        text="Żeby pomiar był wiarygodny, potrzeba co najmniej ośmiu naciśnięć w rytmie. Jeśli nic nie było słychać, pomiń ten krok."
        options={[
          ['Jeszcze raz', () => setStage('tapping')],
          ['Pomiń', advance],
        ]}
      />
    );
  }
  return <Choice key={mode} title={title} text={text} options={[['Gram', () => setStage('tapping')]]} />;
}
