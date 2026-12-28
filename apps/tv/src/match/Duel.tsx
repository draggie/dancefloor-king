import type { MatchView, PlayerId, PlayerView, RoomView } from '@krol/protocol';
import { Character, colorVar, tilesText, type Mood } from '@krol/ui';
import { useEffect, useRef } from 'react';
import { rightOnes } from '../show/cues.ts';
import { burst, burstFrom, confettiCannons } from '../show/Particles.tsx';
import { stepOf } from '../show/scene.ts';
import { Badge, Voters } from './Badge.tsx';
import { Emblem } from './Emblem.tsx';
import { Floor } from './Floor.tsx';
import type { Stage } from './types.ts';

const find = (room: RoomView, id: PlayerId | null) => room.players.find((p) => p.id === id);

function Fighter({ player, mood = 'dance' }: { player: PlayerView | undefined; mood?: Mood }) {
  if (!player) return null;
  return (
    <div className="fighter" style={{ '--color': colorVar(player.color) }}>
      <Character id={player.character} color={player.color} mood={mood} />
      <strong>{player.nickname}</strong>
    </div>
  );
}

export function DuelPick({ room, stage }: { room: RoomView; stage: Stage<'duelPick'> }) {
  return (
    <div className="duel-pick">
      <Fighter player={find(room, stage.challengerId)} mood="ready" />
      <ul className="opponents">
        {stage.opponents.map((id, i) => {
          const player = find(room, id);
          return (
            player && (
              <li key={id} style={{ '--color': colorVar(player.color), animationDelay: `${0.5 + i * 0.12}s` }}>
                <Character id={player.character} color={player.color} mood="shocked" />
                <strong>{player.nickname}</strong>
              </li>
            )
          );
        })}
      </ul>
      <ul className="duel-options">
        {stage.options.map((o) => (
          <li key={o.challengeId}>
            <Emblem id={o.challengeId} />
            <strong>{o.title}</strong>
            {o.category && <span>{o.category}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DuelIntro({ room, stage }: { room: RoomView; stage: Stage<'duelIntro'> }) {
  useEffect(() => {
    const timer = setTimeout(() => burst({ x: 96, y: 58, kind: 'spark', count: 120, power: 130, colors: ['yellow', 'orange', 'red'] }), 520);
    return () => clearTimeout(timer);
  }, []);
  const side = (id: PlayerId) => (
    <div className="corner" style={{ '--color': colorVar(find(room, id)?.color ?? 'teal') }}>
      <Fighter player={find(room, id)} />
      <Voters room={room} votes={stage.predictions} value={id} />
    </div>
  );
  return (
    <div className="duel-intro">
      {side(stage.challengerId)}
      <div className="versus">
        <strong>VS</strong>
        <h2>{stage.title}</h2>
        {stage.category && <p>{stage.category}</p>}
      </div>
      {side(stage.opponentId)}
    </div>
  );
}

/** Two rivals pull the light between them. The brighter side is winning. */
export function DuelCast({ room, stage }: { room: RoomView; stage: Stage<'duel'> }) {
  const bar = useRef<HTMLDivElement>(null);
  const [left, right] = [find(room, stage.challengerId), find(room, stage.opponentId)];
  const share = 50 + (stage.bar / stage.push) * 50;
  const before = useRef(stage.bar);
  useEffect(() => {
    const moved = stage.bar - before.current;
    before.current = stage.bar;
    if (moved === 0) return;
    const color = (moved > 0 ? left : right)?.color ?? 'yellow';
    const timer = setTimeout(() => {
      burstFrom(bar.current!.querySelector('.tug-knot'), { kind: 'spark', colors: [color, 'yellow'], count: 50, power: 80 });
      if (Math.abs(stage.bar) === stage.push) confettiCannons([color, 'yellow']);
    }, 600);
    return () => clearTimeout(timer);
  }, [stage.bar]);
  if (!left || !right) return null;

  const good = rightOnes(stage);
  const { answered } = stage.view as { answered?: PlayerId[] };
  const step = stepOf(stage).stage;
  const mood = ({ id }: PlayerView): Mood => {
    if (good) return good.includes(id) ? 'happy' : 'sad';
    if (step === 'suspense') return 'shocked';
    return answered?.includes(id) ? 'ready' : answered ? 'think' : 'dance';
  };
  return (
    <div className="tug" ref={bar}>
      <Fighter player={left} mood={mood(left)} />
      <div className="tug-track" style={{ '--left': colorVar(left.color), '--right': colorVar(right.color) }}>
        <div className="tug-right" />
        <div className="tug-left" style={{ transform: `translateX(${share - 100}%)` }} />
        <div className="tug-knot" style={{ left: `${share}%` }} />
      </div>
      <Fighter player={right} mood={mood(right)} />
    </div>
  );
}

export function DuelResult({ room, match, stage }: { room: RoomView; match: MatchView; stage: Stage<'duelResult'> }) {
  const winner = find(room, stage.winnerId);
  useEffect(() => {
    if (winner) confettiCannons([winner.color, 'yellow']);
  }, []);
  const taken = stage.moves.length;
  return (
    <div className="tiles-won">
      <Floor room={room} match={match} moves={stage.moves} />
      <div className="duel-outcome">
        {winner ? (
          <Fighter player={winner} mood="happy" />
        ) : (
          <div className="tie">
            {[stage.challengerId, stage.opponentId].map((id) => {
              const player = find(room, id);
              return player && <Badge key={id} player={player} />;
            })}
          </div>
        )}
        <h2>{winner ? 'Wygrany pojedynek!' : 'Remis!'}</h2>
        {taken > 0 && <p>+{tilesText(taken)}</p>}
      </div>
    </div>
  );
}
