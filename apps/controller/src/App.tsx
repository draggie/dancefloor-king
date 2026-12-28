import { useEffect } from 'react';
import { InRoom } from './InRoom.tsx';
import { Join } from './Join.tsx';
import { useGame, type Failure } from './useGame.ts';

const MESSAGES: Record<Failure, string> = {
  bad_request: 'Sprawdź kod i pseudonim.',
  room_not_found: 'Nie ma pokoju z tym kodem. Sprawdź litery na telewizorze.',
  player_not_found: 'Ten pokój już Cię nie pamięta. Dołącz jeszcze raz.',
  room_full: 'Parkiet jest pełny, gra już osiem osób.',
  match_in_progress: 'Mecz już trwa. Dołączysz, gdy wrócą do lobby.',
  nickname_taken: 'Ktoś już ma taki pseudonim. Wpisz inny.',
  character_taken: 'Ktoś był szybszy. Wybierz inną postać.',
  color_taken: 'Ktoś był szybszy. Wybierz inny kolor.',
  not_captain: 'Mecz zaczyna kapitan.',
  server_full: 'Serwer jest pełny. Spróbuj za chwilę.',
  too_few_players: 'Potrzeba co najmniej dwóch osób.',
  not_ready: 'Nie wszyscy są jeszcze gotowi.',
  no_connection: 'Serwer nie odpowiada. Spróbuj jeszcze raz.',
};

/** Stops the phone from locking mid-game. Browsers allow it only over HTTPS, so on a home network it does nothing. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    const request = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (l) => (stopped ? void l.release() : (lock = l)),
        () => {},
      );
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [active]);
}

export function App() {
  const game = useGame();
  useWakeLock(game.stage === 'room');
  const message = game.failure && MESSAGES[game.failure];

  return (
    <main className="phone">
      {game.stage === 'connecting' && <p className="center">Łączę z klubem…</p>}
      {game.stage === 'replaced' && (
        <div className="center">
          <h1>Grasz w innym oknie</h1>
          <p>Ta sama gra jest otwarta w drugiej karcie tego telefonu.</p>
          <button type="button" className="primary" onClick={game.takeOver}>
            Graj tutaj
          </button>
        </div>
      )}
      {game.stage === 'join' && <Join game={game} message={message} />}
      {game.stage === 'room' && game.room && game.me && <InRoom game={game} room={game.room} me={game.me} message={message} />}
      {game.stage === 'room' && !game.me && <Join game={game} message={MESSAGES.player_not_found} />}
      {!game.online && (game.stage === 'join' || game.stage === 'room') && (
        <p className="offline" role="status">
          Brak połączenia. Wracam na parkiet…
        </p>
      )}
    </main>
  );
}
