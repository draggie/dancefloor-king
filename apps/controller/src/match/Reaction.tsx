import type { PlayerView } from '@krol/protocol';
import { Character, type Mood } from '@krol/ui';
import { useEffect } from 'react';
import { feel, type Feel } from '../feel.ts';

interface Props {
  me: PlayerView;
  mood: Mood;
  title: string;
  text?: string;
  /** Sound and vibration when it appears. */
  as?: Feel;
}

/** The player's own animal shares the moment, big and in the middle of the phone. */
export function Reaction({ me, mood, title, text, as }: Props) {
  useEffect(() => {
    if (as) feel(as);
  }, [as]);
  return (
    <div className="reaction" data-tone={mood}>
      <div className="reaction-figure">
        <Character id={me.character} color={me.color} mood={mood} />
      </div>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}
