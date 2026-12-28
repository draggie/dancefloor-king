import type { OrderTvView } from '@krol/game-engine';
import { useEffect } from 'react';
import { Cast } from '../show/Cast.tsx';
import { burst } from '../show/Particles.tsx';
import { play } from '../sound/player.ts';
import { answerMood } from './Quiz.tsx';
import type { ChallengeScreenProps } from './types.ts';

const FLIP_S = 0.55;

export function Order({ room, view, frame }: ChallengeScreenProps<OrderTvView>) {
  const { solution } = view;
  const solved = solution !== null;
  useEffect(() => {
    if (!solved) return;
    [0, 1, 2, 3].forEach((i) => play('tile', { delay: 0.35 + i * FLIP_S, rate: 1 + i * 0.12, volume: 0.8 }));
    if (view.correct.length > 0) burst({ x: 96, y: 78, count: 90, power: 95 });
  }, [solved]);

  return frame({
    question: view.text,
    kicker: `, zadanie ${view.round + 1} z ${view.rounds}`,
    content: (
      <ol className="items" key={`${view.round}-${solved}`} data-step={view.stage}>
        {solution
          ? solution.map(({ label, fact }, i) => (
              <li key={label} data-solved style={{ animationDelay: `${0.1 + i * FLIP_S}s` }}>
                <span className="letter">{i + 1}</span>
                <strong>{label}</strong>
                <span>{fact}</span>
              </li>
            ))
          : view.labels.map((label, i) => (
              <li key={label} data-letter={i} style={{ animationDelay: `${0.25 + i * 0.1}s` }}>
                <strong>{label}</strong>
              </li>
            ))}
      </ol>
    ),
    cast: <Cast players={room.players} mood={({ id }) => answerMood(view.stage, view.answered.includes(id), view.correct.includes(id))} />,
  });
}
