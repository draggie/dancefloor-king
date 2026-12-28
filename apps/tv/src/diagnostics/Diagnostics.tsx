import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from './audio.ts';
import { Choice } from './Choice.tsx';
import { describeDevice } from './device.ts';
import { MixStep, type MixResult } from './MixStep.tsx';
import { ScreensaverStep, type ScreensaverResult } from './ScreensaverStep.tsx';
import { SmoothnessStep, type SmoothnessResult } from './SmoothnessStep.tsx';
import { Summary } from './Summary.tsx';
import { TapStep, type TapResult } from './TapStep.tsx';

export interface Report {
  id: string;
  device?: ReturnType<typeof describeDevice>;
  smoothness?: SmoothnessResult;
  taps?: TapResult;
  mix?: MixResult;
  screensaver?: ScreensaverResult;
}

const STEPS = ['Start', 'Płynność', 'Opóźnienie', 'Dźwięk', 'Wygaszacz', 'Wynik'];

export function Diagnostics() {
  const report = useRef<Report>({ id: `${Date.now()}` });
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState<string | null>(null);

  const next = useCallback((part: Partial<Report>) => {
    report.current = { ...report.current, ...part };
    setStep((s) => s + 1);
    // Saved after each step, so an interrupted test still leaves results.
    fetch('/api/report', { method: 'POST', body: JSON.stringify(report.current) })
      .then((r) => (r.ok ? (r.json() as Promise<{ file: string }>) : Promise.reject(new Error(`${r.status}`))))
      .then(
        ({ file }) => setSaved(file),
        () => setSaved(null),
      );
  }, []);

  useEffect(() => {
    // webOS apps have no built-in arrow navigation between buttons.
    const onKey = (e: KeyboardEvent) => {
      const move = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (!move) return;
      const buttons = [...document.querySelectorAll('button')];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(at + move + buttons.length) % buttons.length]?.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  return (
    <main className="screen diagnostics">
      <ol className="steps">
        {STEPS.map((name, i) => (
          <li key={name} aria-current={i === step ? 'step' : undefined} data-done={i < step || undefined}>
            {name}
          </li>
        ))}
      </ol>
      {step === 0 && (
        <Choice
          title="Test telewizora"
          text="Sprawdzimy, jak ten telewizor radzi sobie z animacją i dźwiękiem. Zajmie to około 4 minut, a test wygaszacza na końcu działa już bez Ciebie. Włącz dźwięk i przygotuj pilota."
          options={[['Zaczynamy', () => void audio.resume().finally(() => next({ device: describeDevice() }))]]}
        />
      )}
      {step === 1 && <SmoothnessStep onDone={(smoothness) => next({ smoothness })} />}
      {step === 2 && <TapStep onDone={(taps) => next({ taps })} />}
      {step === 3 && <MixStep onDone={(mix) => next({ mix })} />}
      {step === 4 && <ScreensaverStep onDone={(screensaver) => next({ screensaver })} />}
      {step === 5 && <Summary report={report.current} saved={saved} />}
    </main>
  );
}
