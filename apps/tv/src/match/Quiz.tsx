import type { QuizTvView } from '@krol/game-engine';
import type { RoomView } from '@krol/protocol';
import { LETTERS } from '@krol/ui';
import { Badge, Crowd } from './Badge.tsx';

export function Quiz({ room, view }: { room: RoomView; view: QuizTvView }) {
  const revealed = view.correct !== null;
  return (
    <div className="quiz" key={view.round}>
      <p className="round">
        Pytanie {view.round + 1} z {view.rounds}
      </p>
      <div className="question">
        {view.flag && (
          <div className="flag" data-stripes={view.flag.stripes} role="img" aria-label="Flaga">
            {view.flag.colors.map((color) => (
              <span key={color} style={{ background: color }} />
            ))}
          </div>
        )}
        <h2>{view.text}</h2>
      </div>
      <ol className="answers">
        {view.options.map((option, i) => (
          <li key={option} data-result={revealed ? (i === view.correct ? 'right' : 'wrong') : undefined}>
            <span className="letter">{LETTERS[i]}</span>
            <span className="answer-text">{option}</span>
            <span className="voters">
              {room.players
                .filter((p) => view.choices[p.id] === i)
                .map((p) => (
                  <Badge key={p.id} player={p} />
                ))}
            </span>
          </li>
        ))}
      </ol>
      <Crowd room={room} lit={revealed ? Object.keys(view.choices).filter((id) => view.choices[id] === view.correct) : view.answered} />
    </div>
  );
}
