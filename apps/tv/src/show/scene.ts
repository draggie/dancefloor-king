import type { ColorId, PlayerId, RoomView, StageView } from '@krol/protocol';
import type { Tune } from '../sound/player.ts';
import type { Lights } from './Backdrop.tsx';

/** What every challenge view with tasks has in common. */
interface Step {
  stage?: string;
  endsAt?: number;
  round?: number;
}
export const stepOf = (stage: StageView): Step => ('view' in stage ? (stage.view as Step) : {});

/** The time that matters on this screen, if any. */
export function visibleDeadline(stage: StageView): number | null {
  if (stage.type === 'vote' || stage.type === 'duelPick' || stage.type === 'duelIntro') return stage.endsAt;
  const { stage: step, endsAt } = stepOf(stage);
  return endsAt !== undefined && ['answer', 'play', 'repeat'].includes(step ?? '') ? endsAt : null;
}

export interface Scene {
  tune: Tune;
  lights: Lights;
  /** The moment of silence before an answer. */
  hushed: boolean;
}

/** Music and light for what is on the screen. `hurry` is true for the last seconds of an answer. */
export function sceneFor(room: RoomView, hurry: boolean): Scene {
  const color = (id: PlayerId | null, otherwise: ColorId) => room.players.find((p) => p.id === id)?.color ?? otherwise;
  const scene = (tune: Tune, colors: [ColorId, ColorId], energy: number): Scene => ({
    tune,
    lights: { colors, energy, danger: hurry ? 1 : 0 },
    hushed: false,
  });
  const klub = (top: number) => ({ song: 'klub', layers: [1, top] }) as const;

  if (!room.match) return scene({ ...klub(room.players.length > 0 ? 0.7 : 0.15), volume: 0.8 }, ['pink', 'teal'], 0.3 + room.players.length * 0.08);

  const { stage } = room.match;
  const { stage: step } = stepOf(stage);
  const quiet = 'challengeId' in stage && stage.challengeId === 'riff' && stage.type !== 'intro' && stage.type !== 'duelIntro' ? 0.22 : 1;
  const tense = (base: Scene): Scene =>
    step === 'suspense' ? { ...base, lights: { ...base.lights, dark: 1, danger: 0 }, hushed: true } : base;

  switch (stage.type) {
    case 'opening':
      return scene(klub(1), ['pink', 'yellow'], 1);
    case 'vote':
      return scene(klub(0.7), ['teal', 'pink'], 0.6);
    case 'intro':
      return scene(klub(0.35), ['orange', 'violet'], 0.7);
    case 'challenge':
      if (stage.challengeId === 'lights') return scene({ song: 'pogon', layers: [1] }, ['yellow', 'pink'], 1);
      return tense(
        scene(
          { song: 'napiecie', layers: [1, hurry || step === 'reveal' ? 0.9 : 0], volume: quiet },
          step === 'reveal' ? ['yellow', 'teal'] : ['blue', 'violet'],
          step === 'reveal' ? 0.9 : 0.35,
        ),
      );
    case 'tiles':
      return scene(klub(1), [color(stage.results[0]?.playerId ?? null, 'teal'), 'pink'], 0.7);
    case 'duelPick':
      return scene({ song: 'pojedynek', layers: [1], volume: 0.7 }, [color(stage.challengerId, 'red'), 'violet'], 0.6);
    case 'duelIntro':
    case 'duel':
      return tense(
        scene(
          { song: 'pojedynek', layers: [1], volume: stage.type === 'duel' ? Math.max(quiet, 0.3) : 1 },
          [color(stage.challengerId, 'red'), color(stage.opponentId, 'blue')],
          0.8,
        ),
      );
    case 'duelResult':
      return scene(klub(1), [color(stage.winnerId, 'teal'), 'yellow'], 0.9);
    case 'finaleIntro':
      return scene({ song: 'final', layers: [1] }, ['yellow', 'violet'], 0.8);
    case 'finale':
      return tense(scene({ song: 'final', layers: [1] }, step === 'reveal' ? ['yellow', 'pink'] : ['orange', 'violet'], 0.75));
    case 'final':
      return scene({ song: 'impreza', layers: [1] }, ['yellow', 'pink'], 1);
  }
}
