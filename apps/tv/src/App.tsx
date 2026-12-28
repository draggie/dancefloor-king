import type { ReactNode } from 'react';
import { DiscoBall } from '@krol/ui';
import { Lobby } from './Lobby.tsx';
import { Match } from './Match.tsx';
import { useRoom } from './useRoom.ts';

export function App() {
  const { opened, online } = useRoom();

  let content: ReactNode;
  if (!opened) {
    content = (
      <div className="opening">
        <DiscoBall />
        <p>Otwieramy klub…</p>
      </div>
    );
  } else if (opened.room.phase === 'lobby') {
    content = <Lobby room={opened.room} joinUrl={opened.joinUrl} />;
  } else {
    content = <Match room={opened.room} />;
  }

  return (
    <main className="screen">
      {content}
      {opened && !online && (
        <p className="offline" role="status">
          Zgubiliśmy połączenie z serwerem. Łączę ponownie…
        </p>
      )}
    </main>
  );
}
