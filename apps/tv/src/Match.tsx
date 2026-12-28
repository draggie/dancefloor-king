import type { RoomView } from '@krol/protocol';
import { DiscoBall } from '@krol/ui';
import { PlayerTile } from './PlayerTile.tsx';
import { endMatch } from './useRoom.ts';

/** Placeholder for the match itself. It already keeps players through a dropped connection. */
export function Match({ room }: { room: RoomView }) {
  return (
    <div className="match">
      <div className="host">
        <DiscoBall />
        <p>Wszyscy na parkiecie! Wyzwania dojdą w następnej wersji.</p>
      </div>
      <ul className="floor">
        {room.players.map((player) => (
          <PlayerTile key={player.id} player={player} status={player.connected ? undefined : 'Wraca…'} />
        ))}
      </ul>
      <button type="button" className="button" autoFocus onClick={endMatch}>
        Wróć do lobby
      </button>
    </div>
  );
}
