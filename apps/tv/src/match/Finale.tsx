import type { QuizTvView } from '@krol/game-engine';
import type { MatchView, RoomView } from '@krol/protocol';
import { Character } from '@krol/ui';
import { useEffect, useRef } from 'react';
import { burstFrom } from '../show/Particles.tsx';
import { PowerCast } from './Intro.tsx';
import { answerMood } from './Quiz.tsx';
import { Title } from './Title.tsx';
import type { Stage } from './types.ts';

/** Steps get narrower towards the DJ's booth. Everyone climbs in their own lane. */
export function Tower({ room, match, view }: { room: RoomView; match: MatchView; view?: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  const tower = match.tower;
  const steps = JSON.stringify(tower?.steps ?? {});
  const before = useRef(steps);
  useEffect(() => {
    const old = JSON.parse(before.current) as Record<string, number>;
    before.current = steps;
    const climbing = room.players.filter((p) => (tower?.steps[p.id] ?? 0) > (old[p.id] ?? 0));
    const timer = setTimeout(
      () => climbing.forEach((p) => burstFrom(ref.current?.querySelector(`[data-player="${p.id}"]`) ?? null, { kind: 'spark', colors: [p.color, 'yellow'], count: 24, power: 50 })),
      900,
    );
    return () => clearTimeout(timer);
  }, [steps]);
  if (!tower) return null;
  const { height } = tower;
  const quiz = view as QuizTvView | undefined;
  const highest = Math.max(...Object.values(tower.steps));

  return (
    <div className="tower" ref={ref} aria-label="Wieża">
      {Array.from({ length: height + 1 }, (_, i) => height - i).map((step) => (
        <div key={step} className="tower-step" data-top={step === height || undefined} data-lit={step <= highest || undefined} style={{ width: `${100 - step * 3.6}%` }}>
          <span>{step === height ? 'Konsola DJ-a' : step || 'Start'}</span>
        </div>
      ))}
      {room.players.map((player, i) => {
        const step = tower.steps[player.id] ?? 0;
        const lane = room.players.length > 1 ? i / (room.players.length - 1) - 0.5 : 0;
        const spread = (100 - step * 3.6) * 0.8;
        const mood = quiz ? answerMood(quiz.stage, quiz.answered.includes(player.id), quiz.choices[player.id] === quiz.correct) : 'dance';
        return (
          <div key={player.id} className="climber" data-player={player.id} style={{ left: `${50 + lane * spread}%`, bottom: `${((step + 0.75) / (height + 1)) * 100}%` }}>
            <Character id={player.character} color={player.color} mood={mood} label={player.nickname} />
          </div>
        );
      })}
    </div>
  );
}

export function FinaleIntro({ room, match, stage }: { room: RoomView; match: MatchView; stage: Stage<'finaleIntro'> }) {
  return (
    <>
      <div className="intro">
        <Title text="Wielki finał" />
        <p className="intro-category">Dobra odpowiedź to krok w górę. Płytki dają przewagę na start.</p>
      </div>
      <PowerCast room={room} match={match} used={stage.used} />
    </>
  );
}
