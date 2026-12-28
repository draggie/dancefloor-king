import type { MatchView, RoomView } from '@krol/protocol';
import { tilesText } from '@krol/ui';
import { useEffect } from 'react';
import { play } from '../sound/player.ts';
import { Badge } from './Badge.tsx';
import { Floor } from './Floor.tsx';
import type { Stage } from './types.ts';

const STEP_S = 0.22;

export function TilesWon({ room, match, stage }: { room: RoomView; match: MatchView; stage: Stage<'tiles'> }) {
  const count = stage.results.length;
  useEffect(() => {
    // The list fills from the bottom, and the winner comes last.
    stage.results.forEach((_, i) => play(i === count - 1 ? 'slam' : 'knock', { delay: 0.4 + i * STEP_S, volume: i === count - 1 ? 0.7 : 0.5, rate: 1 + i * 0.08 }));
  }, []);
  return (
    <div className="tiles-won">
      <Floor room={room} match={match} moves={stage.moves} />
      <ol className="ranking">
        {stage.results.map(({ playerId, place, tiles, doubled }, i) => {
          const player = room.players.find((p) => p.id === playerId);
          return (
            player && (
              <li key={playerId} data-place={place} style={{ animationDelay: `${0.4 + (count - 1 - i) * STEP_S}s` }}>
                <span className="place">{place}</span>
                <Badge player={player} />
                <strong>{player.nickname}</strong>
                <span className="gain">
                  {tiles > 0 ? `+${tilesText(tiles)}` : 'bez płytek'}
                  {doubled && ', podwójny bas!'}
                </span>
              </li>
            )
          );
        })}
      </ol>
    </div>
  );
}
