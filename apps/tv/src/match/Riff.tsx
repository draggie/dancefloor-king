import type { RiffTvView } from '@krol/game-engine';
import type { PlayerView } from '@krol/protocol';
import { useLitNote, type Mood } from '@krol/ui';
import { Cast } from '../show/Cast.tsx';
import { burstFrom } from '../show/Particles.tsx';
import type { ChallengeScreenProps } from './types.ts';

export function Riff({ room, view, frame }: ChallengeScreenProps<RiffTvView>) {
  const lit = useLitNote(view.notes, (pad) =>
    burstFrom(document.querySelector(`.riff-pads [data-pad="${pad}"]`), { kind: 'note', count: 5, power: 34, colors: ['yellow', 'pink', 'teal'] }),
  );
  const mood = ({ id }: PlayerView): Mood => {
    const mine = view.progress[id];
    if (mine?.result === 'good') return 'happy';
    if (mine?.result === 'bad') return 'sad';
    return view.stage === 'reveal' ? 'sad' : view.stage === 'listen' ? 'think' : 'dance';
  };
  const sign = ({ id }: PlayerView) => {
    const mine = view.progress[id];
    return (
      <span className="notes" data-result={mine?.result ?? undefined} aria-label={`${mine?.count ?? 0} z ${view.length}`}>
        {Array.from({ length: view.length }, (_, i) => (
          <i key={i} data-on={i < (mine?.count ?? 0) || undefined} />
        ))}
      </span>
    );
  };
  return frame({
    kicker: `, melodia ${view.round + 1} z ${view.rounds}`,
    content: (
      <div className="riff-pads" data-active={view.stage === 'listen' || undefined} data-step={view.stage}>
        {[0, 1, 2, 3].map((pad) => (
          <span key={pad} data-pad={pad} data-lit={lit === pad || undefined} />
        ))}
      </div>
    ),
    cast: <Cast players={room.players} mood={mood} sign={sign} />,
  });
}
