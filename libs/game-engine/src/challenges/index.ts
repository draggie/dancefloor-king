import type { ChallengeModule } from '../challenge.ts';
import { lights } from './lights.ts';
import { order } from './order.ts';
import { quiz } from './quiz.ts';
import { riff } from './riff.ts';

/** Every challenge in the game. Adding one here, and its two screens in the apps, is all it takes. */
export const CHALLENGES = [quiz, order, riff, lights] as unknown as ChallengeModule[];

export const challengeById = (id: string): ChallengeModule => {
  const found = CHALLENGES.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown challenge: ${id}`);
  return found;
};
