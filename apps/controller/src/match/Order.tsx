import type { OrderAction, OrderPhoneView } from '@krol/game-engine';
import { useState } from 'react';
import type { ChallengeScreenProps } from './screens.ts';

function verdict(view: OrderPhoneView): string {
  if (!view.myOrder) return 'Czas minął. Tak miało być:';
  if (view.myPairs === 6) return 'Idealnie po kolei!';
  return `${(view.myPairs ?? 0) >= 4 ? 'Blisko!' : 'Tym razem nie.'} Tak miało być:`;
}

function Task({ view, act }: ChallengeScreenProps<OrderPhoneView>) {
  const [picked, setPicked] = useState<number[]>([]);
  const order = view.myOrder ?? picked;

  if (view.solution) {
    return (
      <div className="options">
        <h2 className="question">{verdict(view)}</h2>
        {view.solution.map(({ label, fact }, i) => (
          <div key={label} className="option answer" data-result={view.myPairs === 6 ? 'right' : undefined}>
            <span className="letter">{i + 1}</span>
            <strong>
              {label} <small>{fact}</small>
            </strong>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="options">
      <h2 className="question">{view.text}</h2>
      {view.labels.map((label, i) => {
        const place = order.indexOf(i);
        return (
          <button
            key={label}
            type="button"
            className="option answer"
            aria-pressed={place >= 0}
            disabled={view.myOrder !== null}
            // Taking one back also takes back everything placed after it.
            onClick={() => setPicked(place >= 0 ? order.slice(0, place) : [...order, i])}
          >
            <span className="letter">{place >= 0 ? place + 1 : ''}</span>
            <strong>{label}</strong>
          </button>
        );
      })}
      <button
        type="button"
        className="primary"
        disabled={order.length < view.labels.length || view.myOrder !== null}
        onClick={() => act({ round: view.round, order } satisfies OrderAction)}
      >
        {view.myOrder ? 'Zapisane' : 'Zatwierdź'}
      </button>
    </div>
  );
}

export const Order = (props: ChallengeScreenProps<OrderPhoneView>) => <Task key={props.view.round} {...props} />;
