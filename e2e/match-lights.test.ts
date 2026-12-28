import { expect, it } from 'vitest';
import { playMatch } from './play.ts';
import { setUp } from './setup.ts';

const game = setUp(3197, { SETS: '1', ONLY: 'lights' });

it('plays a short match for two, without an audience', { timeout: 480_000 }, async () => {
  const seen = await playMatch(game, 'lights', ['Ola', 'Jan']);
  expect([...seen]).toEqual(expect.arrayContaining(['opening', 'intro', 'tiles', 'duelIntro', 'duelResult', 'finaleIntro', 'challenge-play', 'challenge-summary']));
});
