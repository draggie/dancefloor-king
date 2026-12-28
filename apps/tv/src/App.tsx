import { useEffect, useState, type ReactNode } from 'react';
import { DiscoBall } from '@krol/ui';
import { Lobby } from './Lobby.tsx';
import { Match } from './match/Match.tsx';
import { Backdrop } from './show/Backdrop.tsx';
import { Curtain, useCurtain } from './show/Curtain.tsx';
import { Particles } from './show/Particles.tsx';
import { useShow } from './show/useShow.ts';
import { isLocked, onLockChange, preload } from './sound/player.ts';
import { useRoom } from './useRoom.ts';

function SoundHint() {
  const [locked, setLocked] = useState(isLocked);
  useEffect(() => onLockChange(() => setLocked(isLocked())), []);
  return locked && <p className="sound-hint">Naciśnij OK na pilocie, żeby włączyć muzykę</p>;
}

export function App() {
  const { opened, online } = useRoom();
  const { shown, sweep } = useCurtain(opened?.room ?? null);
  const lights = useShow(shown);
  useEffect(() => void preload(), []);

  let content: ReactNode;
  if (!opened || !shown) {
    content = (
      <div className="opening">
        <DiscoBall />
        <p>Otwieramy klub…</p>
      </div>
    );
  } else if (shown.match) {
    content = <Match room={shown} match={shown.match} />;
  } else {
    content = <Lobby room={shown} joinUrl={opened.joinUrl} />;
  }

  return (
    <main className="screen">
      {/* webOS starts its screensaver when nobody touches the remote. A playing video is meant to stop it. */}
      <video className="stay-awake" src="/tv/ekran.mp4" autoPlay muted loop playsInline aria-hidden="true" />
      <Backdrop lights={lights} />
      {content}
      <Particles />
      <Curtain sweep={sweep} />
      {opened && <SoundHint />}
      {opened && !online && (
        <p className="offline" role="status">
          Zgubiliśmy połączenie z serwerem. Łączę ponownie…
        </p>
      )}
    </main>
  );
}
