import { expect, it } from 'vitest';
import { playMatch } from './play.ts';
import { setUp } from './setup.ts';

const game = setUp(3196, { SETS: '1', ONLY: 'quiz' });

it('plays a short match for eight', { timeout: 480_000 }, async () => {
  const seen = await playMatch(game, 'quiz', ['Ola', 'Świętosława', 'Kuba', 'Zosia', 'Tata', 'Babcia', 'Dziadek', 'Wojtek']);
  expect([...seen]).toEqual(expect.arrayContaining(['opening', 'intro', 'tiles', 'duelPick', 'duelIntro', 'duelResult', 'finaleIntro', 'challenge-answer', 'challenge-suspense', 'challenge-reveal', 'finale-reveal']));
});
