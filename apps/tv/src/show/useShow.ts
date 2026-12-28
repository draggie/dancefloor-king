import type { RoomView } from '@krol/protocol';
import { useSecondsLeft } from '@krol/ui';
import { useEffect, useRef } from 'react';
import { muffle, play, setSpeed, setTune } from '../sound/player.ts';
import { flashLights, type Lights } from './Backdrop.tsx';
import { HURRY_SECONDS } from './Countdown.tsx';
import { cuesFor } from './cues.ts';
import { sceneFor, visibleDeadline } from './scene.ts';

const NOBODY_HERE: Lights = { colors: ['teal', 'violet'], energy: 0.2 };

/** Whether running out of time on this screen costs something. */
export const isUrgent = (room: RoomView): boolean => {
  const stage = room.match?.stage;
  return !!stage && 'view' in stage;
};

/** Runs music, lights and sounds for what is on the screen. */
export function useShow(room: RoomView | null): Lights {
  const deadline = room?.match ? visibleDeadline(room.match.stage) : null;
  const seconds = useSecondsLeft(deadline ?? 0);
  const hurry = !!room && deadline !== null && isUrgent(room) && seconds <= HURRY_SECONDS;
  const scene = room && sceneFor(room, hurry);

  const tune = JSON.stringify(scene?.tune ?? null);
  useEffect(() => setTune(JSON.parse(tune)), [tune]);
  const hushed = scene?.hushed ?? false;
  useEffect(() => muffle(hushed), [hushed]);
  useEffect(() => setSpeed(hurry ? 1.06 : 1), [hurry]);

  const previous = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    if (!before || !room) return;
    for (const { sound, ...options } of cuesFor(before, room)) {
      play(sound, options);
      if (sound === 'reveal' || sound === 'slam') setTimeout(flashLights, (options.delay ?? 0) * 1000);
    }
  }, [room]);

  return scene?.lights ?? NOBODY_HERE;
}
