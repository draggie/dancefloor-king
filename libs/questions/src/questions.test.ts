import { expect, it } from 'vitest';
import { CATEGORY_IDS, orderQuestions, quizQuestions } from './index.ts';

it.each(CATEGORY_IDS)('has complete questions in %s, enough for two quizzes', (category) => {
  const quiz = quizQuestions(category);
  expect(quiz.length).toBeGreaterThanOrEqual(10);
  for (const q of quiz) {
    expect(new Set(q.answers).size, q.text).toBe(q.fixedOrder ? 2 : 4);
    expect(q.answers.every(Boolean), q.text).toBe(true);
  }
  for (const q of orderQuestions(category)) {
    expect(new Set(q.items.map((i) => i.label)).size, q.text).toBe(4);
    expect(q.items.every((i) => i.fact), q.text).toBe(true);
  }
});
