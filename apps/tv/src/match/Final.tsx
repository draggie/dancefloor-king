import type { RoomView } from '@krol/protocol';
import { Character, colorVar, listText, type Mood } from '@krol/ui';
import { useEffect, useState } from 'react';
import { flashLights } from '../show/Backdrop.tsx';
import { Cast } from '../show/Cast.tsx';
import { Host } from '../show/Host.tsx';
import { confettiCannons } from '../show/Particles.tsx';
import { muffle, play } from '../sound/player.ts';
import { endMatch } from '../useRoom.ts';
import type { Stage } from './types.ts';

/** Silence and a drum roll before the name. */
const WAIT_MS = 4_200;

export function Final({ room, stage }: { room: RoomView; stage: Stage<'final'> }) {
  const [crowned, setCrowned] = useState(false);
  useEffect(() => {
    muffle(true);
    play('ooh', { delay: 0.4 });
    play('roll', { delay: (WAIT_MS - 3_200) / 1000, volume: 0.6 });
    play('roll', { delay: (WAIT_MS - 1_600) / 1000 });
    const timer = setTimeout(() => {
      setCrowned(true);
      muffle(false);
      flashLights(0.8);
      play('fanfare', { over: 3 });
      play('ovation', { delay: 0.3 });
      confettiCannons();
    }, WAIT_MS);
    const more = [1_200, 2_600, 4_400].map((ms) => setTimeout(() => confettiCannons(), WAIT_MS + ms));
    return () => {
      clearTimeout(timer);
      more.forEach(clearTimeout);
      muffle(false);
    };
  }, []);

  const placeOf = (id: string) => stage.ranking.find((r) => r.playerId === id);
  const winners = room.players.filter((p) => placeOf(p.id)?.place === 1);
  const others = room.players.filter((p) => !winners.includes(p)).sort((a, b) => placeOf(a.id)!.place - placeOf(b.id)!.place);
  const names = listText(winners.map((p) => p.nickname));
  const mood = (): Mood => (crowned ? 'dance' : 'shocked');

  return (
    <div className="final" data-crowned={crowned || undefined}>
      <header>
        <Host
          kicker="Koniec nocy"
          mood={crowned ? 'party' : 'tense'}
          text={!crowned ? 'Królem Parkietu tej nocy zostaje…' : winners.length > 1 ? `Na szczycie razem: ${names}!` : `${names}! Parkiet należy do Ciebie!`}
        />
      </header>
      <section className="throne">
        {crowned ? (
          <>
            <div className="rays" />
            <div className="winners">
              {winners.map((p) => (
                <div key={p.id} style={{ '--color': colorVar(p.color) }}>
                  <svg className="big-crown" viewBox="0 0 120 80" aria-hidden="true">
                    <path d="M10 72 L4 20 L34 42 L60 6 L86 42 L116 20 L110 72 Z" fill="#ffc93c" stroke="#10181b" strokeWidth="6" strokeLinejoin="round" />
                    <path d="M60 48 l9 10 -9 10 -9 -10 Z" fill="#ff5f52" stroke="#10181b" strokeWidth="4" />
                  </svg>
                  <Character id={p.character} color={p.color} mood="happy" />
                </div>
              ))}
            </div>
            <h2>{names}</h2>
          </>
        ) : (
          <p className="unknown">?</p>
        )}
      </section>
      <Cast players={crowned ? others : room.players} mood={mood} sign={({ id }) => crowned && <span className="final-place">{placeOf(id)?.place}. miejsce</span>} />
      {crowned && (
        <button type="button" className="button" autoFocus onClick={endMatch}>
          Wróć do lobby
        </button>
      )}
    </div>
  );
}
