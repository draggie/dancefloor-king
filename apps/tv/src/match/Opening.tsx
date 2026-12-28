import type { RoomView } from '@krol/protocol';
import { Character, colorVar, INSTRUMENT_NAMES, serverNow } from '@krol/ui';
import { useEffect, useRef, useState } from 'react';
import { flashLights } from '../show/Backdrop.tsx';
import { burstFrom } from '../show/Particles.tsx';
import { play } from '../sound/player.ts';

const STEP_MS = 1_300;
/** Applause after the last one. */
const TAIL_MS = 3_300;

/** The parade: everyone gets a moment in the spotlight, with their own instrument. */
export function Opening({ room, endsAt }: { room: RoomView; endsAt: number }) {
  const { players } = room;
  const start = endsAt - TAIL_MS - players.length * STEP_MS;
  const count = () => Math.max(0, Math.min(players.length, Math.floor((serverNow() - start) / STEP_MS) + 1));
  const [entered, setEntered] = useState(count);
  const list = useRef<HTMLUListElement>(null);
  const ids = players.map((p) => p.id).join();

  useEffect(() => {
    const timers = players.flatMap(({ character, color }, i) => {
      const wait = start + i * STEP_MS - serverNow();
      if (wait < 0) return [];
      return [
        setTimeout(() => {
          setEntered(i + 1);
          flashLights(0.2);
          play('enter');
          play(`lick-${character}`, { delay: 0.3, over: 0.7 });
          setTimeout(() => burstFrom(list.current?.children[i] ?? null, { kind: 'note', colors: [color, 'yellow'], count: 14, power: 40 }), 350);
        }, wait),
      ];
    });
    timers.push(setTimeout(() => play('ovation', { volume: 0.8 }), Math.max(0, start + players.length * STEP_MS - serverNow())));
    return () => timers.forEach(clearTimeout);
  }, [ids, start]);

  return (
    <ul className="parade" ref={list} data-many={players.length > 5 || undefined}>
      {players.map((p, i) => (
        <li key={p.id} data-in={i < entered || undefined} data-solo={i === entered - 1 || undefined} style={{ '--color': colorVar(p.color) }}>
          <Character id={p.character} color={p.color} mood={i === entered - 1 ? 'happy' : 'dance'} />
          <strong>{p.nickname}</strong>
          <span>{INSTRUMENT_NAMES[p.character]}</span>
        </li>
      ))}
    </ul>
  );
}
