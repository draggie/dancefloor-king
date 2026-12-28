import type { MatchView, RoomView, StageView } from '@krol/protocol';
import { Character, colorVar, listText, tilesText } from '@krol/ui';
import { endMatch } from '../useRoom.ts';
import { Badge } from './Badge.tsx';

interface Props {
  room: RoomView;
  match: MatchView;
  stage: StageView & { type: 'final' };
}

export function Final({ room, stage }: Props) {
  const ranking = stage.ranking.flatMap((entry) => {
    const player = room.players.find((p) => p.id === entry.playerId);
    return player ? [{ ...entry, player }] : [];
  });
  const winners = ranking.filter((r) => r.place === 1).map((r) => r.player);
  return (
    <div className="final">
      <section>
        <div className="winners">
          {winners.map((p) => (
            <div key={p.id} style={{ background: colorVar(p.color) }}>
              <Character id={p.character} color={p.color} />
            </div>
          ))}
        </div>
        <p>{winners.length > 1 ? 'Na szczycie parkietu razem:' : 'Królem Parkietu zostaje'}</p>
        <h2>{listText(winners.map((p) => p.nickname))}</h2>
      </section>
      <section>
        <ol className="ranking">
          {ranking.map(({ player, place, tiles }) => (
            <li key={player.id}>
              <span className="place">{place}.</span>
              <Badge player={player} />
              <strong>{player.nickname}</strong>
              <span className="gain">{tilesText(tiles)}</span>
            </li>
          ))}
        </ol>
        <button type="button" className="button" autoFocus onClick={endMatch}>
          Wróć do lobby
        </button>
      </section>
    </div>
  );
}
