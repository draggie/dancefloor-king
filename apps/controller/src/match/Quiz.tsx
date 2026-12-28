import type { QuizAction, QuizPhoneView } from '@krol/game-engine';
import { LETTERS } from '@krol/ui';
import { useState } from 'react';
import { feel } from '../feel.ts';
import { Reaction } from './Reaction.tsx';
import type { ChallengeScreenProps } from './screens.ts';

export function Quiz({ view, me, act }: ChallengeScreenProps<QuizPhoneView>) {
  // Shows the choice at once; the server's answer replaces it a moment later.
  const [tapped, setTapped] = useState<QuizAction | null>(null);
  const choice = view.myChoice ?? (tapped?.round === view.round ? tapped.choice : null);

  if (view.stage === 'suspense') {
    return <Reaction key="suspense" me={me} mood="shocked" title={choice === null ? 'Czas minął!' : `Twoja odpowiedź: ${LETTERS[choice]}`} text="Patrz na telewizor…" as="suspense" />;
  }
  if (view.stage === 'reveal') {
    const right = `Dobra odpowiedź: ${view.options[view.correct!]}`;
    return view.myPoints ? (
      <Reaction key="good" me={me} mood="happy" title={`+${view.myPoints}`} text="Dobrze!" as="good" />
    ) : (
      <Reaction key="bad" me={me} mood="sad" title={view.myChoice === null ? 'Za późno' : 'Pudło'} text={right} as="bad" />
    );
  }
  return (
    <div className="options">
      <h2 className="question">{view.text}</h2>
      {view.options.map((option, i) => (
        <button
          key={`${view.round}-${i}`}
          type="button"
          className="option answer"
          data-letter={i}
          aria-pressed={choice === i}
          disabled={choice !== null}
          onClick={() => {
            const action: QuizAction = { round: view.round, choice: i };
            setTapped(action);
            feel('lock');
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
