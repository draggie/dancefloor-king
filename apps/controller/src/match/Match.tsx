import { MAX_ENERGY, type Choice, type MatchView, type PlayerView, type RoomView, type StageView } from '@krol/protocol';
import { Character, colorVar, tilesText, useSecondsLeft, useWithin } from '@krol/ui';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { feel } from '../feel.ts';
import type { Game } from '../useGame.ts';
import { DuelIntro, DuelPick, DuelResult } from './Duel.tsx';
import './match.css';
import { Powers } from './Powers.tsx';
import { Reaction } from './Reaction.tsx';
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
        <button key={i} type="button" className="option" aria-pressed={stage.votes[me.id] === i} onClick={() => (feel('lock'), onVote(i))}>
          <strong>{option.title}</strong>
          <span>{option.category ?? 'Zręczność'}</span>
        </button>
      ))}
    </div>
  );
}

const tilesObject = (count: number) => tilesText(count).replace(/^1 płytka$/, '1 płytkę');

function TilesWon({ stage, me }: { stage: StageView & { type: 'tiles' }; me: PlayerView }) {
  const mine = stage.results.find((r) => r.playerId === me.id);
  const won = !!mine?.tiles;
  return (
    <Reaction
      me={me}
      mood={won ? 'happy' : 'sad'}
      title={mine ? `${mine.place}. miejsce` : 'Runda skończona'}
      text={won ? `Zdobywasz ${tilesObject(mine.tiles)}!` : 'Tym razem bez płytek. Następna runda będzie Twoja!'}
      as={won ? 'good' : 'lose'}
    />
  );
}

/** The TV keeps everyone waiting for the name, so the phone must not give it away. */
const SECRET_MS = 4_300;

function Final({ stage, me }: { stage: StageView & { type: 'final' }; me: PlayerView }) {
  const [known, setKnown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setKnown(true), SECRET_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!known) return <Reaction key="wait" me={me} mood="shocked" title="Królem Parkietu zostaje…" text="Patrz na telewizor!" as="suspense" />;

  const mine = stage.ranking.find((r) => r.playerId === me.id);
  const shared = stage.ranking.filter((r) => r.place === 1).length > 1;
  const won = mine?.place === 1;
  return (
    <Reaction
      key="known"
      me={me}
      mood={won ? 'happy' : 'dance'}
      title={won ? (shared ? 'Remis na szczycie!' : 'Parkiet jest Twój!') : `${mine?.place}. miejsce`}
      text={`Na koniec masz ${tilesObject(mine?.tiles ?? 0)}.`}
      as={won ? 'win' : 'lose'}
    />
  );
}

/** The last three seconds of an answer tick in the hand. */
function useTicking(stage: StageView): boolean {
  const view = 'view' in stage ? (stage.view as { stage?: string; endsAt?: number }) : {};
  const active = view.stage === 'answer' || view.stage === 'repeat';
  const seconds = useSecondsLeft(active ? view.endsAt! : 0);
  const ticking = active && seconds > 0 && seconds <= 3;
  useEffect(() => {
    if (ticking) feel('tick');
  }, [ticking, seconds]);
  return ticking;
}

export function Match({ game, room, match, me, message }: Props) {
  const { stage, set } = match;
  const energy = match.energy[me.id] ?? 0;
  const frozen = useWithin(match.frozen.filter((f) => f.playerId === me.id));
  const wasFrozen = useRef(false);
  useEffect(() => {
    if (frozen !== wasFrozen.current) feel(frozen ? 'freeze' : 'thaw');
    wasFrozen.current = frozen;
  }, [frozen]);
  const ticking = useTicking(stage);
  const onChoose = (choice: Choice) => game.choose(set, choice);
  const challenge = (id: string, view: unknown) => {
    const Screen = CHALLENGE_SCREENS[id];
    return Screen && <Screen view={view} me={me} act={(action) => game.act(set, action)} />;
  };

  let content: ReactNode;
  switch (stage.type) {
    case 'opening':
      content = <Reaction me={me} mood="dance" title="Zaczynamy!" text="Patrz na telewizor, zaraz Twoje wejście." as="call" />;
      break;
    case 'vote':
      content = <Vote stage={stage} me={me} onVote={(option) => onChoose({ type: 'vote', option })} />;
      break;
    case 'intro':
    case 'finaleIntro':
      content = (
        <div className="big-text title-card">
          <h2>{stage.type === 'intro' ? stage.title : 'Finał na wieży'}</h2>
          <p>{stage.type === 'intro' ? stage.howTo : 'Dobra odpowiedź to krok w górę. Wygrywa pierwsza osoba na szczycie.'}</p>
          <Powers room={room} me={me} energy={energy} used={stage.used} canDouble={stage.type === 'intro'} onChoose={onChoose} />
        </div>
      );
      break;
    case 'challenge':
    case 'duel':
      content = challenge(stage.challengeId, stage.view);
      break;
    case 'finale':
      content = challenge('quiz', stage.view);
      break;
    case 'tiles':
      content = <TilesWon stage={stage} me={me} />;
      break;
    case 'duelPick':
      content = <DuelPick room={room} me={me} stage={stage} onChoose={onChoose} />;
      break;
    case 'duelIntro':
      content = <DuelIntro room={room} me={me} stage={stage} onChoose={onChoose} />;
      break;
    case 'duelResult':
      content = <DuelResult me={me} stage={stage} />;
      break;
    case 'final':
      content = <Final stage={stage} me={me} />;
  }

  return (
    <div className="in-match" data-ticking={ticking || undefined} style={{ '--mine': colorVar(me.color) } as CSSProperties}>
      <header style={{ background: colorVar(me.color) }}>
        <Character id={me.character} color={me.color} mood={frozen ? 'frozen' : 'dance'} />
        <strong>{me.nickname}</strong>
        <span className="energy" role="img" aria-label={`Energia: ${energy} z ${MAX_ENERGY}`}>
          {Array.from({ length: MAX_ENERGY }, (_, i) => (
            <i key={i} data-on={i < energy || undefined} />
          ))}
        </span>
        <span>
          {match.tower && stage.type !== 'final'
            ? `Stopień ${match.tower.steps[me.id] ?? 0} z ${match.tower.height}`
            : tilesText(match.floor.filter((id) => id === me.id).length)}
        </span>
      </header>
      <div className="match-body" key={stage.type}>
        {content}
        {frozen && (
          <div className="ice" role="status">
            <Character id={me.character} color={me.color} mood="frozen" />
            <strong>Mróz!</strong>
          </div>
        )}
      </div>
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
