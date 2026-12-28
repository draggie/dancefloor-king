import { useEffect, useState } from 'react';

let offset: number | null = null;

/** Call with the `now` of every message. The message with the shortest trip gives the best estimate. */
export function syncClock(serverNow: number): void {
  const estimate = serverNow - Date.now();
  offset = offset === null ? estimate : Math.max(offset, estimate);
}

/** Call after a reconnect: the device's clock may have been changed while it was away. */
export function resetClock(): void {
  offset = null;
}

export const serverNow = (): number => Date.now() + (offset ?? 0);

const secondsTo = (endsAt: number) => Math.max(0, Math.ceil((endsAt - serverNow()) / 1000));

/** Whole seconds left until a moment on the server's clock. */
export function useSecondsLeft(endsAt: number): number {
  const [seconds, setSeconds] = useState(() => secondsTo(endsAt));
  useEffect(() => {
    const update = () => setSeconds(secondsTo(endsAt));
    update();
    const timer = setInterval(update, 100);
    return () => clearInterval(timer);
  }, [endsAt]);
  return seconds;
}
