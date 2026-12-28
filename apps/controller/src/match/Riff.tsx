import type { RiffAction, RiffPhoneView } from '@krol/game-engine';
import { useLitNote } from '@krol/ui';
import { useEffect, useRef, useState } from 'react';
import { feel, playPad } from '../feel.ts';
import type { ChallengeScreenProps } from './screens.ts';

const PAD_NAMES = ['czerwony', 'żółty', 'turkusowy', 'fioletowy'];

function Melody({ view, act }: ChallengeScreenProps<RiffPhoneView>) {
  const lit = useLitNote(view.notes, (pad) => playPad(pad));
  const [pressed, setPressed] = useState<number | null>(null);
  // Taps can be quicker than the server's answers, so the phone numbers them itself.
  const sent = useRef(view.mine.count);
  const { result } = view.mine;
  const open = view.stage === 'repeat' && result === null;

  const status =
    result === 'good'
      ? 'Idealnie!'
      : result === 'bad'
        ? 'Fałszywa nuta!'
        : view.stage === 'listen'
          ? 'Słuchaj i patrz…'
          : view.stage === 'repeat'
            ? 'Teraz Ty!'
            : 'Czas minął.';

  useEffect(() => {
    if (open) feel('call');
  }, [open]);
  useEffect(() => {
    if (result) feel(result);
  }, [result]);

  const tap = (pad: number) => {
    if (!open || sent.current >= view.length) return;
    playPad(pad, true);
    setPressed(pad);
    act({ round: view.round, index: sent.current++, pad } satisfies RiffAction);
  };

  return (
    <div className="riff" data-result={result ?? undefined}>
      <h2>{status}</h2>
      <p className="notes" aria-label={`Nuty: ${view.mine.count} z ${view.length}`}>
        {Array.from({ length: view.length }, (_, i) => (
          <i key={i} data-on={i < view.mine.count || undefined} />
        ))}
      </p>
      <div className="riff-pads" data-open={open || undefined}>
        {PAD_NAMES.map((name, pad) => (
          <button
            key={pad}
            type="button"
            data-pad={pad}
            data-lit={lit === pad || pressed === pad || undefined}
            aria-label={`Pad ${name}`}
            onPointerDown={() => tap(pad)}
            onPointerUp={() => setPressed(null)}
            onPointerLeave={() => setPressed(null)}
            onPointerCancel={() => setPressed(null)}
          />
        ))}
      </div>
    </div>
  );
}

export const Riff = (props: ChallengeScreenProps<RiffPhoneView>) => <Melody key={props.view.round} {...props} />;
