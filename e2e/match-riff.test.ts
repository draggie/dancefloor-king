import { expect, it } from 'vitest';
import { playMatch } from './play.ts';
import { setUp } from './setup.ts';

const game = setUp(3198, { SETS: '2', ONLY: 'riff' });

it('plays two sets with duels, power-ups and melodies', { timeout: 480_000 }, async () => {
  const seen = await playMatch(game, 'riff', ['Ola', 'Świętosława', 'Kuba', 'Zosia', 'Tata']);
  expect([...seen]).toEqual(expect.arrayContaining(['opening', 'intro', 'tiles', 'duelPick', 'duelIntro', 'duelResult', 'finaleIntro', 'challenge-listen', 'challenge-repeat']));
});
