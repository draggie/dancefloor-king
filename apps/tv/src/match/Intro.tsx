import { POWER_COST, type MatchView, type PlayerView, type PowerUse, type RoomView } from '@krol/protocol';
import type { Mood } from '@krol/ui';
import { useEffect, useRef } from 'react';
import { Cast } from '../show/Cast.tsx';
import { burstFrom } from '../show/Particles.tsx';
import { Emblem } from './Emblem.tsx';
import { Title } from './Title.tsx';
import type { Stage } from './types.ts';

const canUsePower = (room: RoomView, match: MatchView) => room.players.some((p) => (match.energy[p.id] ?? 0) >= POWER_COST.freeze);

/** The animals wait for the start. Those hit by a freeze turn to ice here, in front of everyone. */
export function PowerCast({ room, match, used }: { room: RoomView; match: MatchView; used: PowerUse[] }) {
  const cast = useRef<HTMLDivElement>(null);
  const seen = useRef(used.length);
  useEffect(() => {
    for (const { type, targetId } of used.slice(seen.current)) {
      const figure = cast.current?.querySelector(`[data-player="${targetId}"]`) ?? null;
      burstFrom(figure, type === 'freeze' ? { kind: 'ice', count: 40, power: 60 } : { kind: 'spark', colors: ['yellow', 'orange'], count: 50 });
    }
    seen.current = used.length;
  }, [used]);

  const mood = ({ id }: PlayerView): Mood => {
    if (used.some((u) => u.type === 'freeze' && u.targetId === id)) return 'frozen';
    return used.some((u) => u.playerId === id) ? 'happy' : 'dance';
  };
  const sign = ({ id }: PlayerView) => {
    const mine = used.find((u) => u.playerId === id);
    if (mine) return <span className="power-sign" data-power={mine.type}>{mine.type === 'double' ? '2 × bas' : 'mrozi!'}</span>;
    const energy = match.energy[id] ?? 0;
    return energy > 0 && <span className="energy">{'ϟ'.repeat(energy)}</span>;
  };
  return (
    <div ref={cast}>
      <Cast players={room.players} mood={mood} sign={sign} />
    </div>
  );
}

export function Intro({ room, match, stage }: { room: RoomView; match: MatchView; stage: Stage<'intro'> }) {
  return (
    <>
      <div className="intro">
        <Emblem id={stage.challengeId} />
        <Title text={stage.title} />
        {stage.category && <p className="intro-category">{stage.category}</p>}
        {canUsePower(room, match) && <p className="powers-hint">Masz energię? Użyj jej teraz na telefonie!</p>}
      </div>
      <PowerCast room={room} match={match} used={stage.used} />
    </>
  );
}
