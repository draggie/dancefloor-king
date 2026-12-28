import { useEffect, useState } from 'react';
import { audio, BEAT_MS, clickBuffer, clickTrackUrl, startEightLoops } from './audio.ts';
import { Choice } from './Choice.tsx';

export interface MixResult {
  eightInstruments?: string;
  musicWithEffects?: string;
}

function EightLoops() {
  useEffect(() => {
    const loops = startEightLoops();
    let leader = 0;
    const timer = setInterval(() => loops.setLeader(leader++ % 8), 1500);
    return () => {
      clearInterval(timer);
      loops.stop();
    };
  }, []);
  return null;
}

function MusicWithEffects() {
  useEffect(() => {
    const url = clickTrackUrl();
    const track = new Audio(url);
    track.loop = true;
    void track.play().catch(() => {});
    const buffer = clickBuffer();
    // Lower than the track's click and between its beats, so both can be told apart.
    const timer = setInterval(() => {
      const source = new AudioBufferSourceNode(audio, { buffer, playbackRate: 0.35 });
      source.connect(audio.destination);
      source.start();
    }, BEAT_MS / 2.5);
    return () => {
      clearInterval(timer);
      track.pause();
      URL.revokeObjectURL(url);
    };
  }, []);
  return null;
}

export function MixStep({ onDone }: { onDone: (result: MixResult) => void }) {
  const [eightInstruments, setEight] = useState<string>();
  if (!eightInstruments) {
    return (
      <>
        <EightLoops />
        <Choice
          key="eight"
          title="Osiem instrumentów naraz"
          text="Gra osiem dźwięków jednocześnie i co chwilę inny jest głośniejszy. Posłuchaj kilkunastu sekund. Jak to brzmi?"
          options={[
            ['Płynnie', () => setEight('płynnie')],
            ['Trzeszczy lub rwie', () => setEight('trzeszczy')],
            ['Nic nie słychać', () => setEight('cisza')],
          ]}
        />
      </>
    );
  }
  const answer = (musicWithEffects: string) => () => onDone({ eightInstruments, musicWithEffects });
  return (
    <>
      <MusicWithEffects />
      <Choice
        key="both"
        title="Muzyka i efekty razem"
        text="Powinny być słychać dwa rodzaje stuknięć: rzadsze wysokie i częstsze niskie. Co słyszysz?"
        options={[
          ['Oba', answer('oba')],
          ['Tylko wysokie', answer('tylko muzyka')],
          ['Tylko niskie', answer('tylko efekty')],
          ['Nic', answer('cisza')],
        ]}
      />
    </>
  );
}
