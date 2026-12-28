import type { Choice, PlayerId, PlayerView, RoomView, StageView } from '@krol/protocol';
import { Character, colorVar, tilesText } from '@krol/ui';
import { useEffect, useState } from 'react';
import { feel } from '../feel.ts';
import { Reaction } from './Reaction.tsx';

interface Props<T extends StageView['type']> {
  room: RoomView;
  me: PlayerView;
  stage: Extract<StageView, { type: T }>;
  onChoose: (choice: Choice) => void;
}
const find = (room: RoomView, id: PlayerId | null) => room.players.find((p) => p.id === id);

function PlayerButton({ player, pressed, onClick }: { player: PlayerView; pressed: boolean; onClick: () => void }) {
  return (
    <button type="button" className="player-button" aria-pressed={pressed} style={{ background: colorVar(player.color) }} onClick={onClick}>
      <Character id={player.character} color={player.color} />
      <strong>{player.nickname}</strong>
    </button>
  );
}

export function DuelPick({ room, me, stage, onChoose }: Props<'duelPick'>) {
  const [opponentId, setOpponent] = useState(stage.opponents.length === 1 ? stage.opponents[0]! : null);
  const [option, setOption] = useState<number | null>(null);

  const mine = stage.challengerId === me.id;
  useEffect(() => {
    if (mine) feel('call');
  }, [mine]);

  if (!mine) {
    const name = find(room, stage.challengerId)?.nickname;
    return stage.opponents.includes(me.id) ? (
      <Reaction me={me} mood="shocked" title="O nie…" text={`${name} wybiera rywala. Czy padnie na Ciebie?`} as="suspense" />
    ) : (
      <Reaction me={me} mood="dance" title="Pojedynek!" text={`${name} wybiera rywala.`} />
    );
  }
  return (
    <div className="options">
      <h2>Rzucasz wyzwanie! Komu?</h2>
      <div className="player-buttons">
        {stage.opponents.map((id) => {
          const player = find(room, id);
          return player && <PlayerButton key={id} player={player} pressed={opponentId === id} onClick={() => (feel('tap'), setOpponent(id))} />;
        })}
      </div>
      <h2>W czym?</h2>
      {stage.options.map((o, i) => (
        <button key={o.challengeId} type="button" className="option compact" aria-pressed={option === i} onClick={() => (feel('tap'), setOption(i))}>
          <strong>{o.title}</strong>
          {o.category && <span>{o.category}</span>}
        </button>
      ))}
      <button
        type="button"
        className="primary"
        disabled={opponentId === null || option === null}
        onClick={() => (feel('lock'), onChoose({ type: 'duel', opponentId: opponentId!, option: option! }))}
      >
        Wyzywam!
      </button>
    </div>
  );
}

export function DuelIntro({ room, me, stage, onChoose }: Props<'duelIntro'>) {
  const rivals = [find(room, stage.challengerId), find(room, stage.opponentId)].filter((p) => p !== undefined);
  const rival = rivals.find((p) => p.id !== me.id);
  if (rivals.some((p) => p.id === me.id)) {
    return (
      <Reaction me={me} mood="ready" title="Grasz w pojedynku!" text={`Po drugiej stronie: ${rival?.nickname}. ${stage.howTo}`} as="call" />
    );
  }
  return (
    <div className="options">
      <h2>Kto wygra pojedynek?</h2>
      <div className="player-buttons">
        {rivals.map((p) => (
          <PlayerButton
            key={p.id}
            player={p}
            pressed={stage.predictions[me.id] === p.id}
            onClick={() => (feel('lock'), onChoose({ type: 'predict', winnerId: p.id }))}
          />
        ))}
      </div>
      <p>Celny typ daje energię. Grasz te same zadania, a za co najmniej dwa dobre dostaniesz jeszcze jedną.</p>
    </div>
  );
}

export function DuelResult({ me, stage }: Omit<Props<'duelResult'>, 'room' | 'onChoose'>) {
  const { winnerId, challengerId, opponentId, moves, predictions } = stage;
  const stolen = moves.filter((m) => m.from !== null).length;
  const isRival = me.id === challengerId || me.id === opponentId;
  let title = 'Remis!';
  let text = 'Płytki zostają na miejscu.';
  if (winnerId && isRival) {
    title = winnerId === me.id ? 'Wygrywasz!' : 'Tym razem nie';
    text = winnerId === me.id ? `Zdobyte: ${tilesText(moves.length)}.` : stolen > 0 ? `Stracone: ${tilesText(stolen)}.` : 'Ostatniej płytki nikt Ci nie zabierze.';
  } else if (winnerId) {
    title = predictions[me.id] === winnerId ? 'Celny typ!' : 'Koniec pojedynku';
    text = predictions[me.id] === winnerId ? 'Masz za to energię.' : 'Energia za typ przepada.';
  }
  const won = isRival ? winnerId === me.id : winnerId !== null && predictions[me.id] === winnerId;
  const lost = isRival && winnerId !== null && !won;
  return <Reaction me={me} mood={won ? 'happy' : lost ? 'sad' : 'dance'} title={title} text={text} as={won ? 'win' : lost ? 'lose' : 'call'} />;
}
