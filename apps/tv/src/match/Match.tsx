import type { MatchView, RoomView } from '@krol/protocol';
import { type ReactNode } from 'react';
import { Countdown } from '../show/Countdown.tsx';
import { Host } from '../show/Host.tsx';
import { lineFor } from '../show/lines.ts';
import { stepOf, visibleDeadline } from '../show/scene.ts';
import { isUrgent } from '../show/useShow.ts';
import { DuelCast, DuelIntro, DuelPick, DuelResult } from './Duel.tsx';
import { Final } from './Final.tsx';
import { FinaleIntro, Tower } from './Finale.tsx';
import { Intro } from './Intro.tsx';
import './match.css';
import { Opening } from './Opening.tsx';
import { CHALLENGE_SCREENS } from './screens.ts';
import { TilesWon } from './TilesWon.tsx';
import type { FrameParts } from './types.ts';
import { Vote } from './Vote.tsx';

const named = ({ title, category }: { title: string; category: string | null }) => (category ? `${title}: ${category}` : title);

export function Match({ room, match }: { room: RoomView; match: MatchView }) {
  const { stage } = match;
  const line = lineFor(room);
  const deadline = visibleDeadline(stage);
  const step = stepOf(stage);

  const frame = ({ question, picture, kicker, mood = 'calm', content, cast }: FrameParts): ReactNode => {
    // While people think, the question stays. Comments come before and after it.
    const speech = question && step.stage !== 'reveal' ? { text: question, mood: step.stage === 'suspense' ? 'tense' : mood } : line;
    return (
      <>
        <header>
          <Host text={speech?.text ?? question ?? ''} mood={speech?.mood ?? mood} kicker={kicker ?? ''} brief={!!question}>
            {speech?.text === question && picture}
          </Host>
          {deadline !== null && <Countdown endsAt={deadline} urgent={isUrgent(room)} />}
        </header>
        <div className="match-body">{content}</div>
        {cast}
      </>
    );
  };
  const set = `Set ${match.set} z ${match.sets}`;

  const challenge = (id: string, view: unknown, wrap: (parts: FrameParts) => FrameParts = (p) => p, players = room.players) => {
    const Screen = CHALLENGE_SCREENS[id];
    return Screen && <Screen room={{ ...room, players }} view={view} frame={(parts) => frame(wrap(parts))} />;
  };

  let content: ReactNode;
  switch (stage.type) {
    case 'opening':
      content = frame({ kicker: 'Król Parkietu', content: <Opening room={room} endsAt={stage.endsAt} /> });
      break;
    case 'vote':
      content = frame({ kicker: set, content: <Vote room={room} stage={stage} /> });
      break;
    case 'intro':
      content = frame({ kicker: set, content: <Intro room={room} match={match} stage={stage} /> });
      break;
    case 'challenge':
      content = challenge(stage.challengeId, stage.view, (parts) => ({ ...parts, kicker: `${named(stage)}${parts.kicker ?? ''}` }));
      break;
    case 'tiles':
      content = frame({ kicker: set, content: <TilesWon room={room} match={match} stage={stage} /> });
      break;
    case 'duelPick':
      content = frame({ kicker: 'Pojedynek', content: <DuelPick room={room} stage={stage} /> });
      break;
    case 'duelIntro':
      content = frame({ kicker: 'Pojedynek', content: <DuelIntro room={room} stage={stage} /> });
      break;
    case 'duel': {
      // The audience plays along on phones, but the big screen belongs to the rivals.
      const rivals = room.players.filter((p) => p.id === stage.challengerId || p.id === stage.opponentId);
      const cast = <DuelCast room={room} stage={stage} />;
      content = challenge(stage.challengeId, stage.view, (parts) => ({ ...parts, kicker: `Pojedynek: ${stage.title}`, cast }), rivals);
      break;
    }
    case 'duelResult':
      content = frame({ kicker: 'Pojedynek', content: <DuelResult room={room} match={match} stage={stage} /> });
      break;
    case 'finaleIntro':
      content = frame({ kicker: 'Finał', content: <FinaleIntro room={room} match={match} stage={stage} /> });
      break;
    case 'finale':
      content = challenge('quiz', stage.view, (parts) => ({
        ...parts,
        kicker: 'Finał',
        content: (
          <div className="finale">
            {parts.content}
            <Tower room={room} match={match} view={stage.view} />
          </div>
        ),
        cast: null,
      }));
      break;
    case 'final':
      content = <Final room={room} stage={stage} />;
  }
  // The key replays entrances when the same kind of screen comes back in another set.
  return (
    <div className="match" data-stage={stage.type} data-step={step.stage} key={`${match.set}-${stage.type}`}>
      {content}
    </div>
  );
}
