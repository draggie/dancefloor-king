import type { MatchView, RoomView } from '@krol/protocol';
import { Character, colorVar } from '@krol/ui';

export function Floor({ room, match, changed = [] }: { room: RoomView; match: MatchView; changed?: number[] }) {
  return (
    <div className="dance-floor" style={{ gridTemplateColumns: `repeat(${match.columns}, 1fr)` }}>
      {match.floor.map((ownerId, i) => {
        const owner = room.players.find((p) => p.id === ownerId);
        const order = changed.indexOf(i);
        return (
          <div
            key={i}
            data-changed={order >= 0 || undefined}
            style={owner && { background: colorVar(owner.color), animationDelay: `${0.8 + order * 0.25}s` }}
          >
            {owner && <Character id={owner.character} color={owner.color} />}
          </div>
        );
      })}
    </div>
  );
}
