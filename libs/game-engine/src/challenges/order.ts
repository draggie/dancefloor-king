import type { PlayerId } from '@krol/protocol';
import { orderQuestions } from '@krol/questions';
import { pickContent, rank, shuffle, speedBonus, type ChallengeModule } from '../challenge.ts';

export const ORDER_ROUNDS = 3;
export const ORDER_ANSWER_MS = 30_000;
export const ORDER_SUSPENSE_MS = 1_800;
export const ORDER_REVEAL_MS = 7_000;

interface Task {
  id: string;
  text: string;
  /** Shuffled. A player's answer lists indexes into this array. */
  items: { label: string; fact: string }[];
  solution: number[];
}
interface Answer {
  order: number[];
  points: number;
}
export interface OrderState {
  players: readonly PlayerId[];
  tasks: Task[];
  round: number;
  stage: 'answer' | 'suspense' | 'reveal';
  endsAt: number;
  answers: Record<PlayerId, Answer>[];
}
export interface OrderAction {
  round: number;
  order: number[];
}
interface OrderBase {
  round: number;
  rounds: number;
  stage: 'answer' | 'suspense' | 'reveal';
  endsAt: number;
  text: string;
  labels: string[];
  /** Null until the reveal. */
  solution: { label: string; fact: string }[] | null;
}
export interface OrderTvView extends OrderBase {
  answered: PlayerId[];
  /** Players with the whole order right, from the reveal on. */
  correct: PlayerId[];
}
export interface OrderPhoneView extends OrderBase {
  myOrder: number[] | null;
  /** Pairs put the right way round, out of six, from the reveal on. */
  myPairs: number | null;
}

const PAIRS = 6;

/** Counts pairs in the right order, so one misplaced item does not cost everything. */
export const goodPairs = (order: number[], solution: number[]): number =>
  order.flatMap((a, i) => order.slice(i + 1).map((b) => solution.indexOf(a) < solution.indexOf(b))).filter(Boolean).length;

const base = (state: OrderState): OrderBase => {
  const task = state.tasks[state.round]!;
  return {
    round: state.round,
    rounds: state.tasks.length,
    stage: state.stage,
    endsAt: state.endsAt,
    text: task.text,
    labels: task.items.map((i) => i.label),
    solution: state.stage === 'reveal' ? task.solution.map((i) => task.items[i]!) : null,
  };
};

export const order: ChallengeModule<OrderState, OrderAction, OrderTvView, OrderPhoneView> = {
  id: 'order',
  title: 'Po kolei',
  howTo: 'Ułóż cztery rzeczy we właściwej kolejności. Dotykaj ich na telefonie od pierwszej do ostatniej.',
  usesCategory: true,

  start({ players, now, category, seen, random }) {
    const tasks = pickContent(orderQuestions(category!), ORDER_ROUNDS, { seen, random }).map((q): Task => {
      let items = shuffle(q.items, random);
      // Never show the answer by accident.
      if (items.every((item, i) => item === q.items[i])) items = [...items.slice(1), items[0]!];
      return { id: q.id, text: q.text, items, solution: q.items.map((item) => items.indexOf(item)) };
    });
    return { players, tasks, round: 0, stage: 'answer', endsAt: now + ORDER_ANSWER_MS, answers: tasks.map(() => ({})) };
  },

  parseAction(input) {
    const { round, order: given } = Object(input) as Partial<OrderAction>;
    if (!Number.isInteger(round) || !Array.isArray(given)) return null;
    const isPermutation = given.length === 4 && [0, 1, 2, 3].every((i) => given.includes(i));
    return isPermutation ? { round: round!, order: given } : null;
  },

  act(state, playerId, { round, order: given }, now) {
    const answers = state.answers[state.round];
    const task = state.tasks[state.round];
    const open = state.stage === 'answer' && round === state.round && now <= state.endsAt;
    if (!answers || !task || !open || Object.hasOwn(answers, playerId)) return state;
    const pairs = goodPairs(given, task.solution);
    // The speed bonus is for a fully correct order only, so rushing a guess does not pay.
    const points = pairs * 100 + (pairs === PAIRS ? 200 + speedBonus(200, now, state.endsAt, ORDER_ANSWER_MS) : 0);
    return {
      ...state,
      answers: state.answers.map((a, i) => (i === round ? { ...a, [playerId]: { order: given, points } } : a)),
    };
  },

  deadline: (state) => (state.round < state.tasks.length ? state.endsAt : null),

  advance(state, now, present) {
    const answers = state.answers[state.round];
    if (!answers) return state;
    if (state.stage === 'answer') {
      const everyone = present.length > 0 && present.every((id) => Object.hasOwn(answers, id));
      return everyone || now >= state.endsAt ? { ...state, stage: 'suspense', endsAt: now + ORDER_SUSPENSE_MS } : state;
    }
    if (state.stage === 'suspense') {
      return now >= state.endsAt ? { ...state, stage: 'reveal', endsAt: now + ORDER_REVEAL_MS } : state;
    }
    return now >= state.endsAt
      ? { ...state, round: state.round + 1, stage: 'answer', endsAt: now + ORDER_ANSWER_MS }
      : state;
  },

  tvView(state) {
    const answers = Object.entries(state.answers[state.round]!);
    const { solution } = state.tasks[state.round]!;
    return {
      ...base(state),
      answered: answers.map(([id]) => id),
      correct:
        state.stage === 'reveal'
          ? answers.filter(([, a]) => goodPairs(a.order, solution) === PAIRS).map(([id]) => id)
          : [],
    };
  },

  phoneView(state, playerId) {
    const mine = state.answers[state.round]![playerId];
    const { solution } = state.tasks[state.round]!;
    return {
      ...base(state),
      myOrder: mine?.order ?? null,
      myPairs: state.stage === 'reveal' ? (mine ? goodPairs(mine.order, solution) : 0) : null,
    };
  },

  results: (state) =>
    rank(
      state.players.map((playerId) => ({
        playerId,
        score: state.answers.reduce((sum, a) => sum + (a[playerId]?.points ?? 0), 0),
        solved: state.answers.filter((a, i) => {
          const mine = a[playerId];
          return mine && goodPairs(mine.order, state.tasks[i]!.solution) === PAIRS;
        }).length,
      })),
    ),

  freezeFrom: (state) => state.endsAt - ORDER_ANSWER_MS,

  contentIds: (state) => state.tasks.map((t) => t.id),
};
