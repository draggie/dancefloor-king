import type { QuizAction, QuizPhoneView } from '@krol/game-engine';
import { LETTERS } from '@krol/ui';
import { useState } from 'react';
import type { ChallengeScreenProps } from './screens.ts';

export function Quiz({ view, act }: ChallengeScreenProps<QuizPhoneView>) {
  // Shows the choice at once; the server's answer replaces it a moment later.
  const [tapped, setTapped] = useState<QuizAction | null>(null);
  const choice = view.myChoice ?? (tapped?.round === view.round ? tapped.choice : null);
  const revealed = view.correct !== null;

  let status = view.text;
  if (revealed) {
    status = view.myChoice === null ? 'Czas minął.' : view.myPoints ? `Dobrze! +${view.myPoints} pkt` : 'Tym razem nie.';
  }

  return (
    <div className="options">
      <h2 className="question">{status}</h2>
      {view.options.map((option, i) => (
        <button
          key={`${view.round}-${i}`}
          type="button"
          className="option answer"
          aria-pressed={choice === i}
          disabled={revealed || view.myChoice !== null}
          data-result={revealed ? (i === view.correct ? 'right' : i === choice ? 'wrong' : 'other') : undefined}
          onClick={() => {
            const action: QuizAction = { round: view.round, choice: i };
            setTapped(action);
            act(action);
          }}
        >
          <span className="letter">{LETTERS[i]}</span>
          <strong>{option}</strong>
        </button>
      ))}
    </div>
  );
}
