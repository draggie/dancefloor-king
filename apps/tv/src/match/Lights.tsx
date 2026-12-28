import type { LightsTvView } from '@krol/game-engine';
import { Character, colorVar } from '@krol/ui';
import type { ChallengeScreenProps } from './types.ts';

/** The bars fill up at this score, or at the best one if it is higher. */
const FULL_BAR = 20;

export function Lights({ room, view, frame }: ChallengeScreenProps<LightsTvView>) {
  const best = Math.max(...Object.values(view.scores));
  const top = Math.max(FULL_BAR, best);
  const over = view.stage === 'summary';
  return frame({
    content: (
      <ul className="race">
        {room.players.map((player) => {
          const score = view.scores[player.id] ?? 0;
          const height = (score / top) * 100;
          const leads = score === best && score > 0;
          return (
            <li key={player.id} data-leads={leads || undefined} data-player={player.id}>
              <div className="race-track">
                <div className="race-bar" style={{ background: colorVar(player.color), transform: `translateY(${100 - height}%)` }} />
                <div className="race-runner" style={{ transform: `translateY(${-height}%)` }}>
                  {leads && <span className="crown">♛</span>}
                  <Character id={player.character} color={player.color} mood={leads ? 'happy' : over && score === 0 ? 'sad' : 'dance'} />
                </div>
              </div>
              <strong key={score}>{score}</strong>
              <span>{player.nickname}</span>
            </li>
          );
        })}
      </ul>
    ),
  });
}
