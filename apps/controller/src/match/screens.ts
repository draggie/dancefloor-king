import type { PlayerView } from '@krol/protocol';
import type { ComponentType } from 'react';
import { Lights } from './Lights.tsx';
import { Order } from './Order.tsx';
import { Quiz } from './Quiz.tsx';
import { Riff } from './Riff.tsx';

export interface ChallengeScreenProps<View> {
  view: View;
  me: PlayerView;
  /** Sends an action to the challenge's rules on the server. */
  act: (action: unknown) => void;
}

/** A screen receives the `phoneView` of the challenge with the same id. */
export const CHALLENGE_SCREENS: Record<string, ComponentType<ChallengeScreenProps<any>>> = {
  quiz: Quiz,
  order: Order,
  riff: Riff,
  lights: Lights,
};
