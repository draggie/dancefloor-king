import type { ComponentType } from 'react';
import { Lights } from './Lights.tsx';
import { Order } from './Order.tsx';
import { Quiz } from './Quiz.tsx';
import { Riff } from './Riff.tsx';
import type { ChallengeScreenProps } from './types.ts';

/** A screen receives the `tvView` of the challenge with the same id. */
export const CHALLENGE_SCREENS: Record<string, ComponentType<ChallengeScreenProps<any>>> = {
  quiz: Quiz,
  order: Order,
  riff: Riff,
  lights: Lights,
};
