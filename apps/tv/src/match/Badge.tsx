import type { PlayerId, PlayerView, RoomView } from '@krol/protocol';
import { Character, colorVar } from '@krol/ui';

export function Badge({ player, dim }: { player: PlayerView; dim?: boolean }) {
  return (
    <span className="badge" data-dim={dim || undefined} style={{ background: colorVar(player.color) }}>
      <Character id={player.character} color={player.color} label={player.nickname} />
    </span>
  );
}

/** Everyone in the room; those in `lit` stand out. */
export function Crowd({ room, lit }: { room: RoomView; lit: PlayerId[] }) {
  return (
    <ul className="crowd">
      {room.players.map((player) => (
        <li key={player.id}>
          <Badge player={player} dim={!lit.includes(player.id)} />
          <span>{player.nickname}</span>
        </li>
      ))}
    </ul>
  );
}
