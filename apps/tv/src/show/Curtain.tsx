import type { RoomView } from '@krol/protocol';
import { COLORS } from '@krol/protocol';
import { colorVar } from '@krol/ui';
import { useEffect, useRef, useState } from 'react';

const COVER_MS = 330;

const screenOf = ({ match }: RoomView) => (match ? `${match.set}-${match.stage.type}` : 'lobby');

/** Holds the old screen until light sweeps over it, so that screens change behind a curtain instead of jumping. */
export function useCurtain(room: RoomView | null): { shown: RoomView | null; sweep: number } {
  const [shown, setShown] = useState(room);
  const [sweep, setSweep] = useState(0);
  const latest = useRef(room);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  latest.current = room;

  useEffect(() => {
    if (!room || timer.current) return;
    if (!shown || screenOf(room) === screenOf(shown)) return setShown(room);
    setSweep((n) => n + 1);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setShown(latest.current);
    }, COVER_MS);
  }, [room, shown]);
  return { shown, sweep };
}

export function Curtain({ sweep }: { sweep: number }) {
  if (sweep === 0) return null;
  return (
    <div className="curtain" key={sweep} aria-hidden="true">
      {COLORS.map((color, i) => (
        <span key={color} style={{ background: colorVar(color), animationDelay: `${(i % 4) * 28}ms` }} />
      ))}
    </div>
  );
}
