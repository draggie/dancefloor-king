import type { MatchView, PlayerView, RoomView, StageView } from '@krol/protocol';
import { Character, colorVar, tilesText } from '@krol/ui';
import type { ReactNode } from 'react';
import type { Game } from '../useGame.ts';
import './match.css';
import { CHALLENGE_SCREENS } from './screens.ts';

interface Props {
  game: Game;
  room: RoomView;
  match: MatchView;
  me: PlayerView;
  message: string | null;
}

function Vote({ stage, me, onVote }: { stage: StageView & { type: 'vote' }; me: PlayerView; onVote: (i: number) => void }) {
  return (
    <div className="options">
      <h2>W co gramy?</h2>
      {stage.options.map((option, i) => (
        <button key={i} type="button" className="option" aria-pressed={stage.votes[me.id] === i} onClick={() => onVote(i)}>
          <strong>{option.title}</strong>
          <span>{option.category ?? 'Zręczność'}</span>
        </button>
      ))}
    </div>
  );
}

function TilesWon({ stage, me }: { stage: StageView & { type: 'tiles' }; me: PlayerView }) {
  const mine = stage.results.find((r) => r.playerId === me.id);
  return (
    <div className="big-text">
      <h2>{mine ? `${mine.place}. miejsce` : 'Runda skończona'}</h2>
      <p>{mine?.tiles ? `Zdobywasz ${tilesText(mine.tiles).replace(/^1 płytka$/, '1 płytkę')}!` : 'Tym razem bez płytek. Następna runda będzie Twoja!'}</p>
    </div>
  );
}

function Final({ stage, me }: { stage: StageView & { type: 'final' }; me: PlayerView }) {
  const mine = stage.ranking.find((r) => r.playerId === me.id);
  const shared = stage.ranking.filter((r) => r.place === 1).length > 1;
  const won = shared ? 'Remis na szczycie!' : 'Parkiet jest Twój!';
  return (
    <div className="big-text">
      <h2>{mine?.place === 1 ? won : `${mine?.place}. miejsce`}</h2>
      <p>Na koniec masz {tilesText(mine?.tiles ?? 0).replace(/^1 płytka$/, '1 płytkę')}.</p>
    </div>
  );
}

export function Match({ game, room, match, me, message }: Props) {
  const { stage, set } = match;
  let content: ReactNode;
  if (stage.type === 'vote') content = <Vote stage={stage} me={me} onVote={(i) => game.vote(set, i)} />;
  else if (stage.type === 'tiles') content = <TilesWon stage={stage} me={me} />;
  else if (stage.type === 'final') content = <Final stage={stage} me={me} />;
  else if (stage.type === 'intro') {
    content = (
      <div className="big-text">
        <h2>{stage.title}</h2>
        <p>{stage.howTo}</p>
      </div>
    );
  } else {
    const Screen = CHALLENGE_SCREENS[stage.challengeId];
    content = Screen && <Screen view={stage.view} me={me} act={(action) => game.act(set, action)} />;
  }

  return (
    <div className="in-match">
      <header style={{ background: colorVar(me.color) }}>
        <Character id={me.character} color={me.color} />
        <strong>{me.nickname}</strong>
        <span>{tilesText(match.floor.filter((id) => id === me.id).length)}</span>
      </header>
      <div className="match-body">{content}</div>
      {message && (
        <p className="message" role="alert">
          {message}
        </p>
      )}
      {room.captainId === me.id && (stage.type === 'final' || stage.type === 'vote') && (
        <button
          type="button"
          className={stage.type === 'final' ? 'primary' : 'quiet'}
          onClick={() => (stage.type === 'final' || confirm('Zakończyć mecz dla wszystkich?')) && game.end()}
        >
          {stage.type === 'final' ? 'Wróć do lobby' : 'Zakończ mecz'}
        </button>
      )}
    </div>
  );
}
