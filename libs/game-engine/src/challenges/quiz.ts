import type { PlayerId } from '@krol/protocol';
import { CATEGORY_IDS, quizQuestions, type Flag } from '@krol/questions';
import { countPlays, DUEL_MS, pickContent, rank, shuffle, speedBonus, type ChallengeModule, type Mode } from '../challenge.ts';

interface Pace {
  questions: number;
  answerMs: number;
  /** Answers are locked and shown, but nobody knows yet which one is right. */
  suspenseMs: number;
  revealMs: number;
  /** No new question after this long. */
  limitMs: number;
}
export const QUIZ_PACE: Record<Mode, Pace> = {
  group: { questions: 5, answerMs: 15_000, suspenseMs: 2_400, revealMs: 3_800, limitMs: Infinity },
  duel: { questions: 12, answerMs: 9_000, suspenseMs: 900, revealMs: 2_000, limitMs: DUEL_MS },
  // The match ends the finale when someone reaches the top.
  finale: { questions: 12, answerMs: 12_000, suspenseMs: 1_600, revealMs: 3_200, limitMs: Infinity },
};

interface Question {
  id: string;
  text: string;
  options: string[];
  correct: number;
  flag?: Flag;
}
interface Answer {
  choice: number;
  points: number;
  at: number;
}
export interface QuizState {
  pace: Pace;
  overAt: number;
  players: readonly PlayerId[];
  questions: Question[];
  /** Equal to the number of questions when the challenge is over. */
  round: number;
  stage: 'answer' | 'suspense' | 'reveal';
  endsAt: number;
  /** One entry per round: who answered what. */
  answers: Record<PlayerId, Answer>[];
}
export interface QuizAction {
  round: number;
  choice: number;
}
interface QuizBase {
  round: number;
  rounds: number;
  stage: 'answer' | 'suspense' | 'reveal';
  endsAt: number;
  text: string;
  options: string[];
  /** Null until the reveal. */
  correct: number | null;
}
export interface QuizTvView extends QuizBase {
  flag?: Flag;
  answered: PlayerId[];
  /** Filled in once the answers are locked. */
  choices: Record<PlayerId, number>;
}
export interface QuizPhoneView extends QuizBase {
  myChoice: number | null;
  myPoints: number | null;
}

const revealed = ({ answers, round, stage }: QuizState) => answers.slice(0, stage === 'reveal' ? round + 1 : round);

/** Correct answers among the questions already revealed, and when the last of them came. */
export function correctAnswers(state: QuizState, playerId: PlayerId): { count: number; lastAt: number } {
  const good = revealed(state).flatMap((a) => (a[playerId]?.points ? [a[playerId].at] : []));
  return { count: good.length, lastAt: good.at(-1) ?? Infinity };
}

const base = (state: QuizState): QuizBase => {
  const question = state.questions[state.round]!;
  return {
    round: state.round,
    rounds: state.questions.length,
    stage: state.stage,
    endsAt: state.endsAt,
    text: question.text,
    options: question.options,
    correct: state.stage === 'reveal' ? question.correct : null,
  };
};

export const quiz: ChallengeModule<QuizState, QuizAction, QuizTvView, QuizPhoneView> = {
  id: 'quiz',
  title: 'Szybki quiz',
  howTo: 'Pięć pytań. Liczy się dobra odpowiedź, a im szybciej, tym więcej punktów.',
  usesCategory: true,

  start({ mode, players, now, category, seen, random }) {
    const pace = QUIZ_PACE[mode];
    const pool = category ? quizQuestions(category) : CATEGORY_IDS.flatMap(quizQuestions);
    const questions = pickContent(pool, pace.questions, { seen, random }).map((q): Question => {
      const options = q.fixedOrder ? ['Prawda', 'Fałsz'] : shuffle(q.answers, random);
      return { id: q.id, text: q.text, options, correct: options.indexOf(q.answers[0]!), ...(q.flag && { flag: q.flag }) };
    });
    return {
      pace,
      overAt: now + pace.limitMs,
      players,
      questions,
      round: 0,
      stage: 'answer',
      endsAt: now + pace.answerMs,
      answers: questions.map(() => ({})),
    };
  },

  parseAction(input) {
    const { round, choice } = Object(input) as Partial<QuizAction>;
    return Number.isInteger(round) && Number.isInteger(choice) ? { round: round!, choice: choice! } : null;
  },

  act(state, playerId, { round, choice }, now) {
    const given = state.answers[state.round];
    const question = state.questions[state.round];
    const open = state.stage === 'answer' && round === state.round && now <= state.endsAt;
    if (!given || !question || !open || Object.hasOwn(given, playerId) || !(choice in question.options)) return state;
    const points = choice === question.correct ? 500 + speedBonus(500, now, state.endsAt, state.pace.answerMs) : 0;
    return {
      ...state,
      answers: state.answers.map((a, i) => (i === round ? { ...a, [playerId]: { choice, points, at: now } } : a)),
    };
  },

  deadline: (state) => (state.round < state.questions.length ? state.endsAt : null),

  advance(state, now, present) {
    const given = state.answers[state.round];
    if (!given) return state;
    if (state.stage === 'answer') {
      const everyone = present.length > 0 && present.every((id) => Object.hasOwn(given, id));
      return everyone || now >= state.endsAt ? { ...state, stage: 'suspense', endsAt: now + state.pace.suspenseMs } : state;
    }
    if (now < state.endsAt) return state;
    if (state.stage === 'suspense') return { ...state, stage: 'reveal', endsAt: now + state.pace.revealMs };
    if (now >= state.overAt) return { ...state, round: state.questions.length };
    const endsAt = Math.min(now + state.pace.answerMs, state.overAt);
    return { ...state, round: state.round + 1, stage: 'answer', endsAt };
  },

  tvView(state) {
    const given = Object.entries(state.answers[state.round]!);
    const { flag } = state.questions[state.round]!;
    return {
      ...base(state),
      ...(flag && { flag }),
      answered: given.map(([id]) => id),
      choices: state.stage !== 'answer' ? Object.fromEntries(given.map(([id, a]) => [id, a.choice])) : {},
    };
  },

  phoneView(state, playerId) {
    const mine = state.answers[state.round]![playerId];
    return {
      ...base(state),
      myChoice: mine?.choice ?? null,
      myPoints: state.stage === 'reveal' ? (mine?.points ?? 0) : null,
    };
  },

  results: (state) =>
    rank(
      state.players.map((playerId) => {
        const points = state.answers.map((a) => a[playerId]?.points ?? 0);
        return { playerId, score: points.reduce((a, b) => a + b, 0), solved: points.filter((p) => p > 0).length };
      }),
    ),

  freezeFrom: (state) => state.endsAt - state.pace.answerMs,

  duelPlays: (state, rivals) =>
    countPlays(
      revealed(state).map((round) =>
        Object.fromEntries(Object.entries(round).map(([id, a]) => [id, { good: a.points > 0, at: a.at }])),
      ),
      rivals,
    ),

  contentIds: (state) => state.questions.map((q) => q.id),
};
