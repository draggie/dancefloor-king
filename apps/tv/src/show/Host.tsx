import { DiscoBall, type HostMood } from '@krol/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { play } from '../sound/player.ts';

const SYLLABLE_MS = 95;

/** Moves her mouth and babbles for about as long as the text takes to say, but no longer than `limitMs`. */
function useBabble(text: string, limitMs: number): boolean {
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (!text) return;
    setTalking(true);
    const syllables = Math.ceil(Math.min(limitMs, text.length * 34) / SYLLABLE_MS);
    let said = 0;
    const timer = setInterval(() => {
      if (said++ >= syllables) {
        clearInterval(timer);
        setTalking(false);
        return;
      }
      // A breath now and then.
      if (said % 6 !== 5) play(`babble-${Math.floor(Math.random() * 8)}`, { volume: 0.55, rate: 0.94 + Math.random() * 0.16, pan: -0.35 });
    }, SYLLABLE_MS);
    return () => clearInterval(timer);
  }, [text, limitMs]);
  return talking;
}

interface Props {
  text: string;
  mood?: HostMood;
  /** A short label above the bubble. */
  kicker?: string;
  /** Goes into the bubble before the text, e.g. a flag. */
  children?: ReactNode;
  /** A question gets a shorter babble, because people want to think. */
  brief?: boolean;
}

export function Host({ text, mood = 'calm', kicker, children, brief = false }: Props) {
  const talking = useBabble(text, brief ? 900 : 2_400);
  return (
    <div className="hostess">
      <DiscoBall mood={mood} talking={talking} />
      <div className="speech">
        {kicker && <p className="kicker">{kicker}</p>}
        {text && (
          <div className="bubble" key={text} data-long={text.length > 75 || undefined}>
            {children}
            <p>{text}</p>
          </div>
        )}
      </div>
    </div>
  );
}
