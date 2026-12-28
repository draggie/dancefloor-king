import type { PlayerId, PlayerView, RoomView } from '@krol/protocol';
import { Character, colorVar } from '@krol/ui';

export function Badge({ player }: { player: PlayerView }) {
  return (
    <span className="badge" style={{ background: colorVar(player.color) }}>
      <Character id={player.character} color={player.color} label={player.nickname} />
    </span>
  );
}

/** Small portraits of everyone who chose something. They drop in one by one. */
export function Voters({ room, votes, value }: { room: RoomView; votes: Record<PlayerId, unknown>; value: unknown }) {
  return (
    <span className="voters">
      {room.players
        .filter((p) => Object.hasOwn(votes, p.id) && votes[p.id] === value)
        .map((p) => (
          <Badge key={p.id} player={p} />
        ))}
    </span>
  );
}
