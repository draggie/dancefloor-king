import { POWER_COST, type Choice, type PlayerView, type PowerUse, type RoomView } from '@krol/protocol';
import { feel } from '../feel.ts';
import { Character, colorVar } from '@krol/ui';

interface Props {
  room: RoomView;
  me: PlayerView;
  energy: number;
  used: PowerUse[];
  /** Doubling tiles makes no sense in the finale. */
  canDouble: boolean;
  onChoose: (choice: Choice) => void;
}

export function Powers({ room, me, energy, used, canDouble, onChoose }: Props) {
  const mine = used.find((u) => u.playerId === me.id);
  if (mine) {
    const target = room.players.find((p) => p.id === mine.targetId)?.nickname;
    return <p className="power-done">{mine.type === 'double' ? 'Podwójny bas gotowy!' : `Mróz leci do: ${target}!`}</p>;
  }
  if (energy < POWER_COST.freeze) return null;
  const targets = room.players.filter((p) => p.id !== me.id);
  return (
    <div className="powers">
      <h3>Mróz: zablokuj komuś telefon na 2 sekundy</h3>
      <div className="targets">
        {targets.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={used.some((u) => u.type === 'freeze' && u.targetId === p.id)}
            style={{ background: colorVar(p.color) }}
            onClick={() => {
              feel('freeze');
              onChoose({ type: 'freeze', targetId: p.id });
            }}
          >
            <Character id={p.character} color={p.color} />
            <span>{p.nickname}</span>
          </button>
        ))}
      </div>
      {canDouble && energy >= POWER_COST.double && (
        <button type="button" className="primary" onClick={() => {
            feel('boost');
            onChoose({ type: 'double' });
          }}>
          Podwójny bas: 2 × płytki
        </button>
      )}
    </div>
  );
}
