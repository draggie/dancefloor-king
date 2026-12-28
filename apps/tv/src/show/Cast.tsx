import type { PlayerView } from '@krol/protocol';
import { Character, colorVar, type Mood } from '@krol/ui';
import type { ReactNode } from 'react';

interface Props {
  players: PlayerView[];
  mood: (player: PlayerView) => Mood;
  /** Shown above the head. */
  sign?: (player: PlayerView) => ReactNode;
}

/** The players' animals on the edge of the stage. They take part in everything that happens above them. */
export function Cast({ players, mood, sign }: Props) {
  return (
    <ul className="cast" data-many={players.length > 5 || undefined}>
      {players.map((player) => {
        const feeling = mood(player);
        return (
          <li key={player.id} data-mood={feeling} data-player={player.id}>
            <div className="cast-sign">{sign?.(player)}</div>
            <Character id={player.character} color={player.color} mood={feeling} />
            <strong style={{ background: colorVar(player.color) }}>{player.nickname}</strong>
          </li>
        );
      })}
    </ul>
  );
}
