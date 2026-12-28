import type { OrderTvView } from '@krol/game-engine';
import type { RoomView } from '@krol/protocol';
import { Crowd } from './Badge.tsx';

export function Order({ room, view }: { room: RoomView; view: OrderTvView }) {
  const { solution } = view;
  return (
    <div className="quiz" key={view.round}>
      <p className="round">
        Zadanie {view.round + 1} z {view.rounds}
      </p>
      <div className="question">
        <h2>{view.text}</h2>
      </div>
      <ol className="items" key={view.stage}>
        {solution
          ? solution.map(({ label, fact }, i) => (
              <li key={label} data-solved style={{ animationDelay: `${i * 0.35}s` }}>
                <span className="letter">{i + 1}</span>
                <strong>{label}</strong>
                <span>{fact}</span>
              </li>
            ))
          : view.labels.map((label) => (
              <li key={label}>
                <strong>{label}</strong>
              </li>
            ))}
      </ol>
      <Crowd room={room} lit={solution ? view.correct : view.answered} />
    </div>
  );
}
