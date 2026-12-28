import type { RoomView, StageView } from '@krol/protocol';
import { DiscoBall } from '@krol/ui';
import { Badge } from './Badge.tsx';

export function Vote({ room, stage }: { room: RoomView; stage: StageView & { type: 'vote' } }) {
  return (
    <div className="vote">
      <div className="host">
        <DiscoBall />
        <p>W co gramy? Głosujcie na telefonach!</p>
      </div>
      <ol>
        {stage.options.map((option, i) => (
          <li key={i}>
            <h2>{option.title}</h2>
            <p>{option.category ?? 'Zręczność'}</p>
            <div className="voters">
              {room.players
                .filter((p) => stage.votes[p.id] === i)
                .map((p) => (
                  <Badge key={p.id} player={p} />
                ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
