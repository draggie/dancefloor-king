import { MAX_PLAYERS, type PlayerView, type RoomView } from '@krol/protocol';
import type { HostMood } from '@krol/ui';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { PlayerTile } from './PlayerTile.tsx';
import { Host } from './show/Host.tsx';
import { startMatch } from './useRoom.ts';

function QrCode({ url }: { url: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let current = true;
    void QRCode.toString(url, {
      type: 'svg',
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#08191d', light: '#f6f3e6' },
    }).then((text) => current && setSvg(text));
    return () => {
      current = false;
    };
  }, [url]);
  return <div className="qr" role="img" aria-label="Kod QR do dołączenia" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function hostLine({ players, startBlocker, captainId }: RoomView): string {
  const captain = players.find((p) => p.id === captainId)?.nickname;
  if (players.length === 0) return 'Parkiet jest pusty! Zeskanujcie kod i wchodźcie.';
  if (startBlocker === 'too_few_players') return 'Do tańca trzeba dwojga. Kto jeszcze dołącza?';
  if (startBlocker === 'not_ready') {
    const waiting = players.filter((p) => p.connected && !p.ready).map((p) => p.nickname);
    return waiting.length <= 2 ? `Czekamy jeszcze na: ${waiting.join(', ')}.` : 'Wybierzcie postacie i kolory!';
  }
  return `Wszyscy gotowi! ${captain}, zaczynamy?`;
}

const hostMood = ({ players, startBlocker }: RoomView): HostMood =>
  startBlocker === null ? 'party' : players.length === 0 ? 'point' : 'calm';

const status = (player: PlayerView) => (!player.connected ? 'Wraca…' : player.ready ? 'Gotowe!' : undefined);

export function Lobby({ room, joinUrl }: { room: RoomView; joinUrl: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const canStart = room.startBlocker === null;
  useEffect(() => {
    // The remote's OK button acts on the focused element.
    if (canStart) button.current?.focus();
  }, [canStart]);

  return (
    <div className="lobby">
      <section className="entrance">
        <h1 className="logo">
          Król <span>Parkietu</span>
        </h1>
        <QrCode url={joinUrl} />
        <div className="code">
          <p>
            {new URL(joinUrl).host}
            <br />
            Kod pokoju:
          </p>
          <p className="code-letters" aria-label={[...room.code].join(' ')}>
            {[...room.code].map((letter, i) => (
              <span key={i}>{letter}</span>
            ))}
          </p>
        </div>
      </section>

      <section className="club">
        <Host text={hostLine(room)} mood={hostMood(room)} />
        <ul className="floor">
          {room.players.map((player) => (
            <PlayerTile key={player.id} player={player} status={status(player)} />
          ))}
          {Array.from({ length: MAX_PLAYERS - room.players.length }, (_, i) => (
            <li key={`empty-${i}`} className="tile tile-empty" style={{ animationDelay: `${(i * -7) % 5}s` }} />
          ))}
        </ul>
        <div className="actions">
          {canStart && (
            <button ref={button} type="button" className="button" onClick={startMatch}>
              Zaczynamy
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
