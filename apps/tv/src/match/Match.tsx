import type { MatchView, RoomView } from '@krol/protocol';
import { useSecondsLeft } from '@krol/ui';
import type { ReactNode } from 'react';
import './match.css';
import { Final } from './Final.tsx';
import { Intro } from './Intro.tsx';
import { CHALLENGE_SCREENS } from './screens.ts';
import { TilesWon } from './TilesWon.tsx';
import { Vote } from './Vote.tsx';

function Countdown({ endsAt }: { endsAt: number }) {
  const seconds = useSecondsLeft(endsAt);
  return (
    <p className="countdown" data-hurry={seconds <= 5 || undefined} aria-label={`Zostało sekund: ${seconds}`}>
      {seconds}
    </p>
  );
}

/** The time that matters on this screen, if any. */
function visibleDeadline({ stage }: MatchView): number | null {
  if (stage.type === 'vote') return stage.endsAt;
  if (stage.type !== 'challenge') return null;
  const { stage: step, endsAt } = stage.view as { stage?: string; endsAt?: number };
  return endsAt !== undefined && (step === 'answer' || step === 'play') ? endsAt : null;
}

export function Match({ room, match }: { room: RoomView; match: MatchView }) {
  const { stage } = match;
  const deadline = visibleDeadline(match);

  let content: ReactNode;
  if (stage.type === 'vote') content = <Vote room={room} stage={stage} />;
  else if (stage.type === 'intro') content = <Intro stage={stage} />;
  else if (stage.type === 'tiles') content = <TilesWon room={room} match={match} stage={stage} />;
  else if (stage.type === 'final') content = <Final room={room} match={match} stage={stage} />;
  else {
    const Screen = CHALLENGE_SCREENS[stage.challengeId];
    content = Screen && <Screen room={room} view={stage.view} />;
  }

  const title =
    stage.type === 'challenge'
      ? [stage.title, stage.category].filter(Boolean).join(': ')
      : stage.type === 'final'
        ? 'Koniec meczu'
        : `Set ${match.set} z ${match.sets}`;

  return (
    <div className="match">
      <header>
        <h1>{title}</h1>
        {deadline !== null && <Countdown endsAt={deadline} />}
      </header>
      <div className="match-body">{content}</div>
    </div>
  );
}
