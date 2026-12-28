import type { MatchView, PlayerId, RoomView, TileMove } from '@krol/protocol';
import { Character, colorVar, serverNow, type Mood } from '@krol/ui';
import { useEffect, useRef, useState } from 'react';
import { flashLights } from '../show/Backdrop.tsx';
import { burstFrom } from '../show/Particles.tsx';
import { play } from '../sound/player.ts';

interface Dancefloor {
  owners: (PlayerId | null)[];
  /** The tile everyone stands on. */
  standing: Record<PlayerId, number>;
}

/** The floor as it was before `moves` and after the first `count` of them. */
export function replay(floor: (PlayerId | null)[], moves: TileMove[], count: number): Dancefloor {
  const owners = [...floor];
  for (const { tile, from } of [...moves].reverse()) owners[tile] = from;
  const standing: Record<PlayerId, number> = {};
  owners.forEach((owner, tile) => {
    if (owner !== null) standing[owner] ??= tile;
  });
  for (const { tile, from, to } of moves.slice(0, count)) {
    owners[tile] = to;
    standing[to] = tile;
    if (from !== null && standing[from] === tile) standing[from] = owners.indexOf(from);
  }
  return { owners, standing };
}

/** How long a jump takes. The landing is the moment that the server planned. */
const JUMP_MS = 380;

/** Plays the moves one by one on the server's clock and returns how many have begun and landed. */
function useMoves(moves: TileMove[], onLand: (move: TileMove, index: number) => void) {
  const passed = (early: number) => moves.filter((m) => m.at - early <= serverNow()).length;
  const [jumped, setJumped] = useState(() => passed(JUMP_MS));
  const [landed, setLanded] = useState(() => passed(0));
  const plan = JSON.stringify(moves);
  useEffect(() => {
    const timers = moves.flatMap((move, i) => {
      const wait = move.at - serverNow();
      if (wait <= 0) return [];
      return [
        setTimeout(() => setJumped(i + 1), Math.max(0, wait - JUMP_MS)),
        setTimeout(() => {
          setLanded(i + 1);
          onLand(move, i);
        }, wait),
      ];
    });
    return () => timers.forEach(clearTimeout);
  }, [plan]);
  return { jumped, landed };
}

/** The dance floor in perspective. The animals stand on it and jump onto every tile they win. */
export function Floor({ room, match, moves }: { room: RoomView; match: MatchView; moves: TileMove[] }) {
  const { columns, floor } = match;
  const rows = floor.length / columns;
  const plane = useRef<HTMLDivElement>(null);
  const player = (id: PlayerId | null) => room.players.find((p) => p.id === id);

  const { jumped, landed } = useMoves(moves, ({ tile, from, to }, i) => {
    const winner = player(to);
    if (!winner) return;
    play(from ? 'steal' : 'tile', { rate: from ? 1 : 1 + Math.min(i, 9) * 0.06, over: from ? 0.4 : 0 });
    play(`note-${winner.character}`, { delay: 0.12, volume: 0.8 });
    if (from) play('ooh', { delay: 0.2, volume: 0.7 });
    flashLights(from ? 0.3 : 0.12);
    burstFrom(plane.current?.children[tile] ?? null, { kind: 'spark', colors: [winner.color, 'yellow'], count: from ? 60 : 26, power: from ? 90 : 60 });
  });
  const { owners } = replay(floor, moves, landed);
  const { standing } = replay(floor, moves, jumped);
  const last = landed > 0 ? moves[landed - 1] : undefined;
  const flying = jumped > landed ? moves[jumped - 1] : undefined;
  const mood = (id: PlayerId): Mood => {
    if (last?.from === id || (flying?.from === id && flying.from !== null)) return 'shocked';
    return last?.to === id || flying?.to === id ? 'happy' : 'dance';
  };

  return (
    <div className="floor-3d" data-size={columns}>
      <div className="floor-plane" ref={plane} style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {owners.map((ownerId, i) => (
          <div
            key={i}
            className="floor-tile"
            data-owned={ownerId !== null || undefined}
            data-fresh={last?.tile === i || undefined}
            style={{ '--color': ownerId ? colorVar(player(ownerId)?.color ?? 'teal') : undefined, '--phase': ((i % columns) + Math.floor(i / columns)) % 2 }}
          />
        ))}
        {Object.entries(standing).map(([id, tile]) => {
          const who = player(id);
          if (!who || tile < 0) return null;
          const [x, y] = [(tile % columns) + 0.5, Math.floor(tile / columns) + 0.62];
          return (
            <div key={id} className="dancer" style={{ left: `${(x / columns) * 100}%`, top: `${(y / rows) * 100}%` }}>
              <div className="dancer-up">
                <div className="dancer-jump" key={tile} data-jumping={flying?.to === id || undefined}>
                  <Character id={who.character} color={who.color} mood={mood(id)} label={who.nickname} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
