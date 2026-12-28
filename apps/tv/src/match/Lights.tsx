import type { LightsTvView } from '@krol/game-engine';
import type { RoomView } from '@krol/protocol';
import { Character, colorVar } from '@krol/ui';

/** The bars fill up at this score, or at the best one if it is higher. */
const FULL_BAR = 20;

export function Lights({ room, view }: { room: RoomView; view: LightsTvView }) {
  const top = Math.max(FULL_BAR, ...Object.values(view.scores));
  return (
    <ul className="race">
      {room.players.map((player) => {
        const score = view.scores[player.id] ?? 0;
        const height = (score / top) * 100;
        return (
          <li key={player.id}>
            <div className="race-track">
              <div className="race-bar" style={{ background: colorVar(player.color), transform: `translateY(${100 - height}%)` }} />
              <div className="race-runner" style={{ transform: `translateY(${-height}%)` }}>
                <Character id={player.character} color={player.color} />
              </div>
            </div>
            <strong>{score}</strong>
            <span>{player.nickname}</span>
          </li>
        );
      })}
    </ul>
  );
}
