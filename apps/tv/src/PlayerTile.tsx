import type { PlayerView } from '@krol/protocol';
import { Character, colorVar } from '@krol/ui';

export function PlayerTile({ player, status }: { player: PlayerView; status?: string }) {
  return (
    <li
      className="tile tile-lit"
      data-offline={!player.connected || undefined}
      data-ready={player.ready || undefined}
      style={{ background: colorVar(player.color) }}
    >
      <div className="tile-figure" key={player.character}>
        <Character id={player.character} color={player.color} mood={!player.connected ? 'sad' : player.ready ? 'happy' : 'dance'} />
      </div>
      <p className="tile-name">{player.nickname}</p>
      {status && <p className="tile-status">{status}</p>}
    </li>
  );
}
