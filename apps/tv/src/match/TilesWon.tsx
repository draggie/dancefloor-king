import type { MatchView, RoomView, StageView } from '@krol/protocol';
import { tilesText } from '@krol/ui';
import { Badge } from './Badge.tsx';
import { Floor } from './Floor.tsx';

interface Props {
  room: RoomView;
  match: MatchView;
  stage: StageView & { type: 'tiles' };
}

export function TilesWon({ room, match, stage }: Props) {
  return (
    <div className="tiles-won">
      <Floor room={room} match={match} changed={stage.changed} />
      <ol className="ranking">
        {stage.results.map(({ playerId, place, tiles }) => {
          const player = room.players.find((p) => p.id === playerId);
          return (
            player && (
              <li key={playerId}>
                <span className="place">{place}.</span>
                <Badge player={player} />
                <strong>{player.nickname}</strong>
                <span className="gain">{tiles > 0 ? `+${tilesText(tiles)}` : 'bez płytek'}</span>
              </li>
            )
          );
        })}
      </ol>
    </div>
  );
}
