import type { RoomView } from '@krol/protocol';
import { Emblem } from './Emblem.tsx';
import { Voters } from './Badge.tsx';
import type { Stage } from './types.ts';

export function Vote({ room, stage }: { room: RoomView; stage: Stage<'vote'> }) {
  const counts = stage.options.map((_, i) => Object.values(stage.votes).filter((v) => v === i).length);
  const most = Math.max(...counts);
  return (
    <ol className="vote">
      {stage.options.map((option, i) => (
        <li key={i} data-leading={(most > 0 && counts[i] === most) || undefined} style={{ animationDelay: `${0.15 + i * 0.14}s` }}>
          <div className="record">
            <Emblem id={option.challengeId} />
          </div>
          <h2>{option.title}</h2>
          <p>{option.category ?? 'Zręczność'}</p>
          <Voters room={room} votes={stage.votes} value={i} />
        </li>
      ))}
    </ol>
  );
}
