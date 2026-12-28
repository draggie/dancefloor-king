import type { LightsAction, LightsPhoneView } from '@krol/game-engine';
import { CHARACTERS, COLORS, type PlayerView } from '@krol/protocol';
import { Character, colorVar, pointsText, serverNow } from '@krol/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { feel, feelCatch } from '../feel.ts';
import { Reaction } from './Reaction.tsx';
import type { ChallengeScreenProps } from './screens.ts';

/** Traps also show another animal, so the game does not depend on telling colors apart. */
function trapLook(index: number, me: PlayerView) {
  const colors = COLORS.filter((c) => c !== me.color);
  const characters = CHARACTERS.filter((c) => c !== me.character);
  return { color: colors[index % colors.length]!, character: characters[(index * 3) % characters.length]! };
}

const litNow = (view: LightsPhoneView): string => {
  const now = serverNow();
  return view.lights.flatMap((l, i) => (now >= l.from && now < l.until ? [i] : [])).join();
};

export function Lights({ view, me, act }: ChallengeScreenProps<LightsPhoneView>) {
  const [tapped, setTapped] = useState<number[]>([]);
  const [lit, setLit] = useState('');
  /** Lights caught in a row without a trap. */
  const streak = useRef(0);
  const { lights } = view;
  const schedule = useMemo(() => ({ ...view, lights }), [JSON.stringify(lights)]);

  useEffect(() => {
    let frame = requestAnimationFrame(function draw() {
      setLit(litNow(schedule));
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [schedule]);

  if (view.stage === 'summary') {
    return (
      <Reaction me={me} mood={view.score > 0 ? 'happy' : 'sad'} title={pointsText(view.score)} text="Światła gasną. Patrz na telewizor!" as="call" />
    );
  }

  const byPad = new Map(lit === '' ? [] : lit.split(',').map((i) => [lights[+i]!.pad, +i] as const));
  const tap = (index: number) => {
    if (tapped.includes(index)) return;
    setTapped([...tapped, index]);
    if (lights[index]!.trap) {
      streak.current = 0;
      feel('trap');
    } else feelCatch(streak.current++);
    act({ light: index, at: serverNow() } satisfies LightsAction);
  };

  return (
    <div className="pads-screen">
      <p className="pads-score" key={view.score}>{pointsText(view.score)}</p>
      <div className="pads">
        {Array.from({ length: 9 }, (_, pad) => {
          const index = byPad.get(pad);
          if (index === undefined) return <div key={pad} className="pad" />;
          const { trap } = lights[index]!;
          const look = trap ? trapLook(index, me) : me;
          const hit = tapped.includes(index);
          return (
            <button
              key={pad}
              type="button"
              className="pad"
              aria-label={trap ? 'Pułapka' : 'Twoje światło'}
              data-hit={hit ? (trap ? 'trap' : 'good') : undefined}
              style={{ background: colorVar(look.color) }}
              onPointerDown={() => tap(index)}
            >
              {hit ? trap ? '−1' : '+1' : <Character id={look.character} color={look.color} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
