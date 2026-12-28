import type { PlayerId } from '@krol/protocol';
import { quizQuestions, type Flag } from '@krol/questions';
import { pickContent, rank, shuffle, speedBonus, type ChallengeModule } from '../challenge.ts';

export const QUIZ_QUESTIONS = 5;
export const QUIZ_ANSWER_MS = 15_000;
export const QUIZ_REVEAL_MS = 4_000;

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
}
export interface QuizState {
  players: readonly PlayerId[];
  questions: Question[];
  /** Equal to the number of questions when the challenge is over. */
  round: number;
  stage: 'answer' | 'reveal';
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
  stage: 'answer' | 'reveal';
  endsAt: number;
  text: string;
  options: string[];
  /** Null until the reveal. */
  correct: number | null;
}
export interface QuizTvView extends QuizBase {
  flag?: Flag;
  answered: PlayerId[];
  /** Filled in at the reveal. */
  choices: Record<PlayerId, number>;
}
export interface QuizPhoneView extends QuizBase {
  myChoice: number | null;
  myPoints: number | null;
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
  duel: true,

  start({ players, now, category, seen, random }) {
    const questions = pickContent(quizQuestions(category!), QUIZ_QUESTIONS, { seen, random }).map((q): Question => {
      const options = q.fixedOrder ? ['Prawda', 'Fałsz'] : shuffle(q.answers, random);
      return { id: q.id, text: q.text, options, correct: options.indexOf(q.answers[0]!), ...(q.flag && { flag: q.flag }) };
    });
    return { players, questions, round: 0, stage: 'answer', endsAt: now + QUIZ_ANSWER_MS, answers: questions.map(() => ({})) };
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
    const points = choice === question.correct ? 500 + speedBonus(500, now, state.endsAt, QUIZ_ANSWER_MS) : 0;
    return {
      ...state,
      answers: state.answers.map((a, i) => (i === round ? { ...a, [playerId]: { choice, points } } : a)),
    };
  },

  deadline: (state) => (state.round < state.questions.length ? state.endsAt : null),

  advance(state, now, present) {
    const given = state.answers[state.round];
    if (!given) return state;
    if (state.stage === 'answer') {
      const everyone = present.length > 0 && present.every((id) => Object.hasOwn(given, id));
      return everyone || now >= state.endsAt ? { ...state, stage: 'reveal', endsAt: now + QUIZ_REVEAL_MS } : state;
    }
    return now >= state.endsAt
      ? { ...state, round: state.round + 1, stage: 'answer', endsAt: now + QUIZ_ANSWER_MS }
      : state;
  },

  tvView(state) {
    const given = Object.entries(state.answers[state.round]!);
    const { flag } = state.questions[state.round]!;
    return {
      ...base(state),
      ...(flag && { flag }),
      answered: given.map(([id]) => id),
      choices: state.stage === 'reveal' ? Object.fromEntries(given.map(([id, a]) => [id, a.choice])) : {},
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

  contentIds: (state) => state.questions.map((q) => q.id),
};
