import type { PlayerId } from '@krol/protocol';
import { countPlays, DUEL_MS, rank, speedBonus, type ChallengeModule, type Mode } from '../challenge.ts';

export const RIFF_PADS = 4;
const NOTE_MS = 520;
const LEAD_IN_MS = 900;
const REVEAL_MS = 2_500;

/** Melody length in each round. */
const LENGTHS: Record<Mode, number[]> = {
  group: [3, 4, 5, 6, 7],
  duel: [3, 4, 4, 5, 5, 6, 6],
  finale: [],
};
const repeatMs = (length: number) => 3_000 + length * 900;

interface Try {
  /** Notes played right so far. */
  count: number;
  /** When the melody was completed or spoiled. */
  doneAt: number | null;
  good: boolean;
  points: number;
}
export interface RiffState {
  players: readonly PlayerId[];
  overAt: number;
  melodies: number[][];
  /** Equal to the number of melodies when the challenge is over. */
  round: number;
  stage: 'listen' | 'repeat' | 'reveal';
  startedAt: number;
  endsAt: number;
  tries: Record<PlayerId, Try>[];
}
export interface RiffAction {
  round: number;
  /** Position in the melody. Makes a repeated message harmless. */
  index: number;
  pad: number;
}
interface RiffBase {
  round: number;
  rounds: number;
  stage: RiffState['stage'];
  endsAt: number;
  length: number;
  /** While listening: which pad lights up and when. Empty later, so nobody can peek. */
  notes: { pad: number; from: number; until: number }[];
}
interface Progress {
  count: number;
  result: 'good' | 'bad' | null;
}
export interface RiffTvView extends RiffBase {
  progress: Record<PlayerId, Progress>;
}
export interface RiffPhoneView extends RiffBase {
  mine: Progress;
}

const listen = (state: Omit<RiffState, 'stage' | 'startedAt' | 'endsAt'>, now: number): RiffState => ({
  ...state,
  stage: 'listen',
  startedAt: now,
  endsAt: now + LEAD_IN_MS + (state.melodies[state.round]?.length ?? 0) * NOTE_MS,
});

function melody(length: number, random: () => number): number[] {
  const notes: number[] = [];
  while (notes.length < length) {
    const pad = Math.floor(random() * RIFF_PADS);
    // Three of the same in a row are hard to count and dull to hear.
    if (notes.at(-1) === pad && notes.at(-2) === pad) notes.push((pad + 1) % RIFF_PADS);
    else notes.push(pad);
  }
  return notes;
}

const base = (state: RiffState): RiffBase => {
  const notes = state.melodies[state.round]!;
  const at = (i: number) => state.startedAt + LEAD_IN_MS + i * NOTE_MS;
  return {
    round: state.round,
    rounds: state.melodies.length,
    stage: state.stage,
    endsAt: state.endsAt,
    length: notes.length,
    notes: state.stage === 'listen' ? notes.map((pad, i) => ({ pad, from: at(i), until: at(i) + NOTE_MS * 0.75 })) : [],
  };
};
const progress = (attempt?: Try): Progress => ({
  count: attempt?.count ?? 0,
  result: attempt?.doneAt == null ? null : attempt.good ? 'good' : 'bad',
});

export const riff: ChallengeModule<RiffState, RiffAction, RiffTvView, RiffPhoneView> = {
  id: 'riff',
  title: 'Powtórz riff',
  howTo: 'Telefon zagra melodię, a Ty ją powtórz na padach. Za każdym razem będzie dłuższa. Włącz dźwięk w telefonie!',
  usesCategory: false,

  start: ({ mode, players, now, random }) =>
    listen(
      {
        players,
        overAt: mode === 'duel' ? now + DUEL_MS : Infinity,
        melodies: LENGTHS[mode].map((length) => melody(length, random)),
        round: 0,
        tries: LENGTHS[mode].map(() => ({})),
      },
      now,
    ),

  parseAction(input) {
    const { round, index, pad } = Object(input) as Partial<RiffAction>;
    return [round, index, pad].every(Number.isInteger) ? { round: round!, index: index!, pad: pad! } : null;
  },

  act(state, playerId, { round, index, pad }, now) {
    const notes = state.melodies[state.round];
    if (!notes || state.stage !== 'repeat' || round !== state.round || now > state.endsAt) return state;
    const before = state.tries[round]![playerId] ?? { count: 0, doneAt: null, good: false, points: 0 };
    if (before.doneAt !== null || index !== before.count) return state;
    const right = notes[index] === pad;
    const count = before.count + (right ? 1 : 0);
    const complete = count === notes.length;
    const after: Try = {
      count,
      doneAt: complete || !right ? now : null,
      good: complete,
      points: count * 10 + (complete ? 50 + speedBonus(50, now, state.endsAt, repeatMs(notes.length)) : 0),
    };
    return { ...state, tries: state.tries.map((t, i) => (i === round ? { ...t, [playerId]: after } : t)) };
  },

  deadline: (state) => (state.round < state.melodies.length ? state.endsAt : null),

  advance(state, now, present) {
    const notes = state.melodies[state.round];
    if (!notes) return state;
    if (state.stage === 'repeat') {
      const tries = state.tries[state.round]!;
      const everyone = present.length > 0 && present.every((id) => tries[id]?.doneAt != null);
      return everyone || now >= state.endsAt ? { ...state, stage: 'reveal', endsAt: now + REVEAL_MS } : state;
    }
    if (now < state.endsAt) return state;
    if (state.stage === 'listen') return { ...state, stage: 'repeat', endsAt: now + repeatMs(notes.length) };
    // Without time for another melody the duel ends here.
    const next = state.melodies[state.round + 1];
    const needed = next ? LEAD_IN_MS + next.length * NOTE_MS + 3_000 : 0;
    if (now + needed > state.overAt) return { ...state, round: state.melodies.length };
    return listen({ ...state, round: state.round + 1 }, now);
  },

  tvView: (state) => ({
    ...base(state),
    progress: Object.fromEntries(state.players.map((id) => [id, progress(state.tries[state.round]![id])])),
  }),

  phoneView: (state, playerId) => ({ ...base(state), mine: progress(state.tries[state.round]![playerId]) }),

  results: (state) =>
    rank(
      state.players.map((playerId) => ({
        playerId,
        score: state.tries.reduce((sum, t) => sum + (t[playerId]?.points ?? 0), 0),
        solved: state.tries.filter((t) => t[playerId]?.good).length,
      })),
    ),

  // The first moment the pads respond.
  freezeFrom: (state) => state.endsAt,

  duelPlays: (state, rivals) =>
    countPlays(
      state.tries.map((round) =>
        Object.fromEntries(Object.entries(round).map(([id, t]) => [id, { good: t.good, at: t.doneAt ?? Infinity }])),
      ),
      rivals,
    ),

  contentIds: () => [],
};
