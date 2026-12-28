import { useSecondsLeft } from '@krol/ui';
import { useEffect } from 'react';
import { play } from '../sound/player.ts';

/** From here on the clock ticks aloud and the room turns red. */
export const HURRY_SECONDS = 5;

export function Countdown({ endsAt, urgent }: { endsAt: number; urgent: boolean }) {
  const seconds = useSecondsLeft(endsAt);
  const hurry = urgent && seconds <= HURRY_SECONDS;
  useEffect(() => {
    if (!hurry || seconds === 0) return;
    play('tick', { rate: 1 + (HURRY_SECONDS - seconds) * 0.09, volume: 1.3 });
    play('heart', { volume: 0.9 });
    const half = seconds <= 3 ? setTimeout(() => play('tick', { rate: 1.5, volume: 0.8 }), 500) : undefined;
    return () => clearTimeout(half);
  }, [hurry, seconds]);
  return (
    <div className="countdown" data-hurry={hurry || undefined} role="timer" aria-label={`Zostało sekund: ${seconds}`}>
      <strong key={hurry ? seconds : 'calm'}>{seconds}</strong>
    </div>
  );
}
