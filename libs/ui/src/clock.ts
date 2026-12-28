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

/** The pad that should be lit right now, following a melody planned on the server's clock. */
export function useLitNote(notes: { pad: number; from: number; until: number }[], onNote?: (pad: number) => void): number | null {
  const [lit, setLit] = useState<number | null>(null);
  const plan = JSON.stringify(notes);
  useEffect(() => {
    // Notes that ended before this screen opened, e.g. after a reload, are skipped.
    const timers = (JSON.parse(plan) as typeof notes)
      .filter((note) => note.until > serverNow())
      .flatMap(({ pad, from, until }) => [
        setTimeout(() => {
          setLit(pad);
          onNote?.(pad);
        }, from - serverNow()),
        setTimeout(() => setLit(null), until - serverNow()),
      ]);
    return () => {
      timers.forEach(clearTimeout);
      setLit(null);
    };
    // `onNote` is left out on purpose: a new function must not restart the melody.
  }, [plan]);
  return lit;
}

/** Whether the server's clock is inside any of the given periods. */
export function useWithin(periods: { from: number; until: number }[]): boolean {
  const inside = () => periods.some((p) => serverNow() >= p.from && serverNow() < p.until);
  const [within, setWithin] = useState(inside);
  const plan = JSON.stringify(periods);
  useEffect(() => {
    setWithin(inside());
    const timers = periods
      .flatMap((p) => [p.from, p.until])
      .filter((moment) => moment > serverNow())
      // A few milliseconds late, so the check falls on the right side of the edge.
      .map((moment) => setTimeout(() => setWithin(inside()), moment - serverNow() + 5));
    return () => timers.forEach(clearTimeout);
  }, [plan]);
  return within;
}
