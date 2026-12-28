import { expect, it } from 'vitest';
import { playMatch } from './play.ts';
import { setUp } from './setup.ts';

const game = setUp(3195, { SETS: '1', ONLY: 'order' });

it('plays a short match for three', { timeout: 480_000 }, async () => {
  const seen = await playMatch(game, 'order', ['Ola', 'Jan', 'Ewa']);
  expect([...seen]).toEqual(expect.arrayContaining(['opening', 'intro', 'tiles', 'duelIntro', 'duelResult', 'finaleIntro', 'challenge-answer', 'challenge-suspense', 'challenge-reveal']));
});
