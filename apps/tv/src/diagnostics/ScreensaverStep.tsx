import { useEffect, useRef, useState } from 'react';
import { Choice } from './Choice.tsx';
import { round } from './stats.ts';

interface Run {
  /** Minutes without the remote until the person saw the screensaver, or null if it never came. */
  appearedAfterMin: number | null;
  watchedMin: number;
  /** Moments when the page was hidden or stopped drawing for over a second. */
  interruptions: string[];
}
export type ScreensaverResult = { animation?: Run; video?: Run };

const LIMIT_MS = 12 * 60_000;
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function Watch({ video, onDone }: { video: boolean; onDone: (run: Run) => void }) {
  const [elapsed, setElapsed] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const start = performance.now();
    const interruptions: string[] = [];
    let previous = start;
    let frame = 0;
    let finished = false;

    const finish = (seen: boolean) => {
      if (finished) return;
      finished = true;
      const watchedMin = round((performance.now() - start) / 60_000, 2);
      done.current({ appearedAfterMin: seen ? watchedMin : null, watchedMin, interruptions });
    };
    const tick = (now: number) => {
      if (now - previous > 1000) interruptions.push(`${clock(previous - start)} przerwa ${round((now - previous) / 1000)} s`);
      previous = now;
      if (now - start >= LIMIT_MS) return finish(false);
      setElapsed(Math.floor((now - start) / 1000) * 1000);
      frame = requestAnimationFrame(tick);
    };
    const onVisibility = () => interruptions.push(`${clock(performance.now() - start)} ${document.visibilityState}`);
    // Ignores the tail of the press that started this step. Pointer movement alone does not count as an answer.
    const onPress = () => performance.now() - start > 3000 && finish(true);

    frame = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('keydown', onPress);
    addEventListener('pointerdown', onPress);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('keydown', onPress);
      removeEventListener('pointerdown', onPress);
    };
  }, []);

  return (
    <section className="watch">
      {video && <video src="/tv/ekran.mp4" autoPlay muted loop playsInline />}
      <div className="drifting">
        <p className="elapsed">{clock(elapsed)}</p>
        <p>Odłóż pilota. Gdy zobaczysz wygaszacz, naciśnij OK.</p>
        <p>Jeśli się nie pojawi, test sam skończy się po 12 minutach.</p>
      </div>
    </section>
  );
}

export function ScreensaverStep({ onDone }: { onDone: (result: ScreensaverResult) => void }) {
  const [stage, setStage] = useState<'animation-intro' | 'animation' | 'video-intro' | 'video'>('animation-intro');
  const result = useRef<ScreensaverResult>({});

  if (stage === 'animation' || stage === 'video') {
    return (
      <Watch
        key={stage}
        video={stage === 'video'}
        onDone={(run) => {
          result.current[stage] = run;
          if (stage === 'animation') setStage('video-intro');
          else onDone(result.current);
        }}
      />
    );
  }
  return stage === 'animation-intro' ? (
    <Choice
      key={stage}
      title="Czy włączy się wygaszacz?"
      text="W grze nikt nie dotyka pilota, więc telewizor może uznać, że nikt nie patrzy. Sprawdzimy, po ilu minutach włączy wygaszacz. Trwa to do 12 minut."
      options={[
        ['Sprawdzamy', () => setStage('animation')],
        ['Pomiń', () => onDone(result.current)],
      ]}
    />
  ) : (
    <Choice
      key={stage}
      title="To samo z filmem w tle"
      text="Odtwarzany film może powstrzymać wygaszacz. Sprawdzimy to jeszcze raz, znów do 12 minut."
      options={[
        ['Sprawdzamy', () => setStage('video')],
        ['Pomiń', () => onDone(result.current)],
      ]}
    />
  );
}
