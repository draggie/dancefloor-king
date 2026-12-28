import type { Report } from './Diagnostics.tsx';
import type { FrameStats, TapStats } from './stats.ts';

const frames = (r?: FrameStats | { error: string }) =>
  !r ? 'brak' : 'error' in r ? 'błąd' : `${r.fps} kl./s, spóźnione ${r.latePercent}%`;

type Taps = TapStats | { error: string } | undefined;
const usable = (r: Taps): r is TapStats => !!r && 'taps' in r && r.taps > 0;
/** The remote and the player's reaction affect both tests alike, so the difference is what the sound adds. */
const lag = (sound: Taps, flash: Taps) =>
  usable(sound) && usable(flash) ? `${sound.offsetMs - flash.offsetMs} ms (rozrzut ±${sound.spreadMs} ms)` : 'brak pomiaru';

export function Summary({ report, saved }: { report: Report; saved: string | null }) {
  const { device, smoothness, taps, mix, screensaver } = report;
  const saver = (run?: { appearedAfterMin: number | null; watchedMin: number }) =>
    !run ? 'pominięty' : run.appearedAfterMin === null ? `brak przez ${run.watchedMin} min` : `po ${run.appearedAfterMin} min`;
  const rows: [string, string][] = [
    ['Silnik', `Chromium ${device?.chromium}`],
    ['Obraz', `${device?.viewport}, skala ${device?.pixelRatio}, WebGL2 ${device?.webgl2 ? 'tak' : 'nie'}`],
    ['Parkiet i postacie', frames(smoothness?.html)],
    ['300 elementów', frames(smoothness?.webgl300)],
    ['1500 elementów', frames(smoothness?.webgl1500)],
    ['5000 elementów', frames(smoothness?.webgl5000)],
    ['Opóźnienie efektów', lag(taps?.effect, taps?.flash)],
    ['Opóźnienie muzyki', lag(taps?.music, taps?.flash)],
    ['Osiem instrumentów', mix?.eightInstruments ?? 'brak'],
    ['Muzyka i efekty razem', mix?.musicWithEffects ?? 'brak'],
    ['Wygaszacz', saver(screensaver?.animation)],
    ['Wygaszacz z filmem', saver(screensaver?.video)],
  ];
  return (
    <section className="summary">
      <h1>Gotowe</h1>
      <p>
        {saved
          ? `Wyniki zapisały się na komputerze w pliku ${saved}. Prześlij go do Claude.`
          : 'Nie udało się zapisać wyników na komputerze. Zrób zdjęcie tego ekranu i prześlij je do Claude.'}
      </p>
      <dl>
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="agent">{device?.userAgent}</p>
    </section>
  );
}
