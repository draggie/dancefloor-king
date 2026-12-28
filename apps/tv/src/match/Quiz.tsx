import type { QuizTvView } from '@krol/game-engine';
import type { PlayerView } from '@krol/protocol';
import { LETTERS, type Mood } from '@krol/ui';
import { useEffect, useRef } from 'react';
import { Cast } from '../show/Cast.tsx';
import { burst, burstFrom } from '../show/Particles.tsx';
import { Voters } from './Badge.tsx';
import type { ChallengeScreenProps } from './types.ts';

function Flag({ stripes, colors }: NonNullable<QuizTvView['flag']>) {
  return (
    <div className="flag" data-stripes={stripes} role="img" aria-label="Flaga">
      {colors.map((color) => (
        <span key={color} style={{ background: color }} />
      ))}
    </div>
  );
}

export function answerMood(stage: string, answered: boolean, right: boolean): Mood {
  if (stage === 'answer') return answered ? 'ready' : 'think';
  if (stage === 'suspense') return answered ? 'shocked' : 'think';
  return right ? 'happy' : 'sad';
}

export function Quiz({ room, view, frame }: ChallengeScreenProps<QuizTvView>) {
  const revealed = view.stage === 'reveal';
  const answers = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (!revealed) return;
    burstFrom(answers.current!.querySelector('[data-result="right"]'), { kind: 'spark', colors: ['yellow', 'teal'], count: 70, power: 90 });
    if (room.players.some((p) => view.choices[p.id] === view.correct)) burst({ x: 96, y: 78, count: 70, power: 95 });
  }, [revealed]);

  const mood = ({ id }: PlayerView) => answerMood(view.stage, view.answered.includes(id), view.choices[id] === view.correct);
  return frame({
    question: view.text,
    kicker: `, pytanie ${view.round + 1} z ${view.rounds}`,
    picture: view.flag && <Flag {...view.flag} />,
    content: (
      <ol className="answers" key={view.round} data-step={view.stage} ref={answers}>
        {view.options.map((option, i) => (
          <li
            key={option}
            data-letter={i}
            data-result={revealed ? (i === view.correct ? 'right' : 'wrong') : undefined}
            style={{ animationDelay: `${0.25 + i * 0.1}s` }}
          >
            <span className="letter">{LETTERS[i]}</span>
            <span className="answer-text">{option}</span>
            <Voters room={room} votes={view.choices} value={i} />
          </li>
        ))}
      </ol>
    ),
    cast: <Cast players={room.players} mood={mood} />,
  });
}
