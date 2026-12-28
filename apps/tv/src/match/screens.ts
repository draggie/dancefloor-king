import type { RoomView } from '@krol/protocol';
import type { ComponentType } from 'react';
import { Lights } from './Lights.tsx';
import { Order } from './Order.tsx';
import { Quiz } from './Quiz.tsx';

/** A screen receives the `tvView` of the challenge with the same id. */
export const CHALLENGE_SCREENS: Record<string, ComponentType<{ room: RoomView; view: any }>> = {
  quiz: Quiz,
  order: Order,
  lights: Lights,
};
