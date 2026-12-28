import orderData from './order.json' with { type: 'json' };
import quizData from './quiz.json' with { type: 'json' };

export const CATEGORIES = { swiat: 'Świat', historia: 'Historia', przyroda: 'Przyroda', kultura: 'Kultura' } as const;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_IDS = Object.keys(CATEGORIES) as Category[];

export interface Flag {
  stripes: 'rows' | 'columns';
  colors: string[];
}

export interface QuizQuestion {
  id: string;
  text: string;
  /** The first answer is the correct one; the game shuffles them. */
  answers: string[];
  /** True/false answers always keep the same places. */
  fixedOrder: boolean;
  flag?: Flag;
}

export interface OrderQuestion {
  id: string;
  text: string;
  /** In the correct order, each with the fact that explains it. */
  items: { label: string; fact: string }[];
}

type RawQuiz = { text: string; flag?: Flag } & ({ answers: string[] } | { isTrue: boolean });

export const quizQuestions = (category: Category): QuizQuestion[] =>
  (quizData as Record<Category, RawQuiz[]>)[category].map((raw, i) => ({
    id: `quiz-${category}-${i}`,
    text: raw.text,
    answers: 'answers' in raw ? raw.answers : raw.isTrue ? ['Prawda', 'Fałsz'] : ['Fałsz', 'Prawda'],
    fixedOrder: !('answers' in raw),
    ...(raw.flag && { flag: raw.flag }),
  }));

export const orderQuestions = (category: Category): OrderQuestion[] =>
  (orderData as Record<Category, { text: string; items: string[][] }[]>)[category].map((raw, i) => ({
    id: `order-${category}-${i}`,
    text: raw.text,
    items: raw.items.map(([label = '', fact = '']) => ({ label, fact })),
  }));
