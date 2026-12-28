import type { LightsTvView, OrderTvView, QuizTvView, RiffTvView } from '@krol/game-engine';
import type { PlayerId, RoomView, StageView } from '@krol/protocol';
import { stepOf } from './scene.ts';

export interface Cue {
  sound: string;
  delay?: number;
  volume?: number;
  rate?: number;
  pan?: number;
  over?: number;
}

/** Length of the drum roll, seconds. It ends exactly when the answer appears. */
const ROLL = 1.6;

const viewOf = <T>(stage: StageView | undefined): T | null => (stage && 'view' in stage ? (stage.view as T) : null);
const answeredBy = (stage: StageView | undefined): PlayerId[] => viewOf<QuizTvView | OrderTvView>(stage)?.answered ?? [];

/** Who got the current question right, once it is known. */
export function rightOnes(stage: StageView): PlayerId[] | null {
  if (stepOf(stage).stage !== 'reveal') return null;
  const view = viewOf<QuizTvView & OrderTvView & RiffTvView>(stage)!;
  if (view.progress) return Object.keys(view.progress).filter((id) => view.progress[id]!.result === 'good');
  if (view.choices) return Object.keys(view.choices).filter((id) => view.choices[id] === view.correct);
  // In "Po kolei" `correct` lists players.
  return (view as OrderTvView).correct;
}

/** Sounds for everything that changed between two states of the room. */
export function cuesFor(before: RoomView, now: RoomView): Cue[] {
  const cues: Cue[] = [];
  const place = (id: PlayerId) => {
    const i = now.players.findIndex((p) => p.id === id);
    return now.players.length > 1 ? (i / (now.players.length - 1) - 0.5) * 1.2 : 0;
  };
  /** Every animal answers with its own instrument. */
  const voice = (id: PlayerId, kind: 'note' | 'lick', volume = 1) => {
    const player = now.players.find((p) => p.id === id);
    if (player) cues.push({ sound: `${kind}-${player.character}`, volume, pan: place(id) });
  };

  for (const player of now.players) {
    const old = before.players.find((p) => p.id === player.id);
    if (!old) voice(player.id, 'lick');
    else if (old.character !== player.character) voice(player.id, 'lick', 0.8);
    else if (!old.ready && player.ready) voice(player.id, 'note');
  }

  const [from, to] = [before.match?.stage, now.match?.stage];
  if (!to) return cues;
  if (from?.type !== to.type || before.match?.set !== now.match?.set) return [...cues, ...openingCues(to)];

  if (to.type === 'vote' && from.type === 'vote') {
    for (const id of Object.keys(to.votes)) if (to.votes[id] !== from.votes[id]) voice(id, 'note', 0.8);
  }
  if (to.type === 'duelIntro' && from.type === 'duelIntro') {
    for (const id of Object.keys(to.predictions)) if (to.predictions[id] !== from.predictions[id]) voice(id, 'note', 0.8);
  }
  if ((to.type === 'intro' || to.type === 'finaleIntro') && 'used' in from) {
    for (const use of to.used.slice(from.used.length)) cues.push({ sound: use.type, over: 1 });
  }
  if (!('view' in to) || !('view' in from)) return cues;

  const [was, is] = [stepOf(from), stepOf(to)];
  if (is.round === was.round) for (const id of answeredBy(to)) if (!answeredBy(from).includes(id)) voice(id, 'note');
  if (is.stage !== was.stage && is.stage === 'suspense') {
    const seconds = (is.endsAt! - now.now) / 1000;
    const rate = Math.max(1, ROLL / seconds);
    cues.push({ sound: 'stop', volume: 0.8 }, { sound: 'roll', rate, delay: Math.max(0, seconds - ROLL / rate) });
  }
  const right = is.stage !== was.stage ? rightOnes(to) : null;
  if (right) {
    const playing = to.type === 'duel' ? 2 : now.players.length;
    if (right.length === 0) cues.push({ sound: 'nobody', over: 1.5 }, { sound: 'aww', delay: 0.5, volume: 0.8 });
    else cues.push({ sound: 'reveal', over: 0.8 }, { sound: 'cheer', delay: 0.25, volume: 0.5 + 0.5 * Math.min(1, right.length / playing) });
  }

  const [oldRiff, riff] = [viewOf<RiffTvView>(from), viewOf<RiffTvView>(to)];
  if (riff?.progress && oldRiff?.progress && riff.round === oldRiff.round) {
    for (const [id, { result }] of Object.entries(riff.progress)) {
      if (result && !oldRiff.progress[id]?.result) result === 'good' ? voice(id, 'note') : cues.push({ sound: 'knock', pan: place(id), volume: 0.7 });
    }
  }
  const [oldLights, lights] = [viewOf<LightsTvView>(from), viewOf<LightsTvView>(to)];
  if (lights?.scores && oldLights?.scores) {
    const leader = (scores: Record<PlayerId, number>) => {
      const best = Math.max(...Object.values(scores));
      const first = Object.keys(scores).filter((id) => scores[id] === best);
      return best > 2 && first.length === 1 ? first[0]! : null;
    };
    const [old, next] = [leader(oldLights.scores), leader(lights.scores)];
    if (next && next !== old) voice(next, 'note', 0.9);
    if (is.stage !== was.stage && is.stage === 'summary') cues.push({ sound: 'stop', over: 0.6 }, { sound: 'cheer', delay: 0.5 });
  }

  if (to.type === 'duel' && from.type === 'duel' && to.bar !== from.bar) {
    cues.push({ sound: 'steal', delay: 0.5, volume: 0.6, pan: to.bar > from.bar ? 0.5 : -0.5 });
    if (Math.abs(to.bar) === to.push) cues.push({ sound: 'slam', delay: 0.9 }, { sound: 'ovation', delay: 1, volume: 0.7 });
  }
  if (to.type === 'finale' && now.match!.tower && before.match!.tower) {
    const climbing = now.players.filter((p) => (now.match!.tower!.steps[p.id] ?? 0) > (before.match!.tower!.steps[p.id] ?? 0));
    climbing.forEach((_, i) => cues.push({ sound: 'step', delay: 0.7 + i * 0.12, volume: 0.7, rate: 1 + i * 0.06 }));
  }
  return cues;
}

/** Sounds that open a new screen. Those of tiles and the final belong to their own timelines. */
function openingCues(stage: StageView): Cue[] {
  switch (stage.type) {
    case 'intro':
      return [{ sound: 'whoosh', volume: 0.7 }, { sound: 'slam', delay: 0.25, over: 0.6 }];
    case 'duelPick':
      return [{ sound: 'slam', over: 0.6 }, { sound: 'ooh', delay: 0.3 }];
    case 'duelIntro':
      return [{ sound: 'whoosh' }, { sound: 'slam', delay: 0.45, over: 0.8 }, { sound: 'cheer', delay: 0.7, volume: 0.7 }];
    case 'duelResult':
      return stage.winnerId
        ? [{ sound: 'reveal', over: 1 }, { sound: 'ovation', delay: 0.2, volume: 0.9 }]
        : [{ sound: 'ooh' }, { sound: 'aww', delay: 0.9 }];
    case 'finaleIntro':
      return [{ sound: 'slam', over: 0.8 }, { sound: 'riser', delay: 1, volume: 0.8 }, { sound: 'cheer', delay: 3.4, volume: 0.8 }];
    case 'final':
      return [];
    case 'challenge':
    case 'duel':
    case 'finale':
      return [{ sound: 'riser', rate: 2.4, volume: 0.5 }];
    default:
      return [{ sound: 'whoosh', volume: 0.7 }];
  }
}
