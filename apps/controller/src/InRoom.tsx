import { CHARACTERS, COLORS, type PlayerView, type RoomView } from '@krol/protocol';
import { Character, CHARACTER_NAMES, COLOR_NAMES, INSTRUMENT_NAMES, colorVar } from '@krol/ui';
import type { Game } from './useGame.ts';

interface Props {
  game: Game;
  room: RoomView;
  me: PlayerView;
  message: string | null;
}

function Me({ me }: { me: PlayerView }) {
  return (
    <header className="me" style={{ background: colorVar(me.color) }}>
      <Character id={me.character} color={me.color} />
      <div>
        <h1>{me.nickname}</h1>
        <p>
          {CHARACTER_NAMES[me.character]}, {INSTRUMENT_NAMES[me.character]}
        </p>
      </div>
    </header>
  );
}

function PickLook({ game, room, me, message }: Props) {
  const others = room.players.filter((p) => p.id !== me.id);
  return (
    <>
      <div className="picks">
        <fieldset>
          <legend>Postać</legend>
          <div className="characters">
            {CHARACTERS.map((id) => {
              const owner = others.find((p) => p.character === id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={me.character === id}
                  disabled={!!owner}
                  onClick={() => game.update({ character: id })}
                >
                  <Character id={id} color={owner?.color ?? me.color} />
                  <span>{owner ? owner.nickname : CHARACTER_NAMES[id]}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend>Kolor</legend>
          <div className="colors">
            {COLORS.map((id) => (
              <button
                key={id}
                type="button"
                aria-label={COLOR_NAMES[id]}
                aria-pressed={me.color === id}
                disabled={others.some((p) => p.color === id)}
                style={{ background: colorVar(id) }}
                onClick={() => game.update({ color: id })}
              />
            ))}
          </div>
        </fieldset>
      </div>
      <footer>
        <p className="message" role="alert">
          {message}
        </p>
        <button type="button" className="primary" onClick={() => game.update({ ready: true })}>
          Gotowe
        </button>
        <button type="button" className="quiet" onClick={game.leave}>
          Wyjdź z pokoju
        </button>
      </footer>
    </>
  );
}

function Waiting({ game, room, me, message }: Props) {
  const isCaptain = room.captainId === me.id;
  const captain = room.players.find((p) => p.id === room.captainId)?.nickname;
  const waiting = room.players.filter((p) => p.connected && !p.ready).map((p) => p.nickname);
  const text =
    room.startBlocker === 'too_few_players'
      ? 'Czekamy na drugą osobę.'
      : room.startBlocker === 'not_ready'
        ? `Jeszcze wybierają: ${waiting.join(', ')}.`
        : isCaptain
          ? 'Wszyscy gotowi. Ty zaczynasz!'
          : `Wszyscy gotowi. Zaczyna ${captain}.`;
  return (
    <>
      <p className="status">{text}</p>
      <footer>
        <p className="message" role="alert">
          {message}
        </p>
        {isCaptain && (
          <button type="button" className="primary" disabled={room.startBlocker !== null} onClick={game.start}>
            Zaczynamy
          </button>
        )}
        <button type="button" className="quiet" onClick={() => game.update({ ready: false })}>
          Zmień postać albo kolor
        </button>
      </footer>
    </>
  );
}

function InMatch({ game, room, me, message }: Props) {
  return (
    <>
      <p className="status">Patrz na telewizor!</p>
      <footer>
        <p className="message" role="alert">
          {message}
        </p>
        {room.captainId === me.id && (
          <button type="button" className="quiet" onClick={game.end}>
            Zakończ i wróć do lobby
          </button>
        )}
      </footer>
    </>
  );
}

export function InRoom(props: Props) {
  const { room, me } = props;
  const Screen = room.phase === 'match' ? InMatch : me.ready ? Waiting : PickLook;
  return (
    <div className="room" data-big={room.phase === 'match' || me.ready || undefined}>
      <Me me={me} />
      <Screen {...props} />
    </div>
  );
}
