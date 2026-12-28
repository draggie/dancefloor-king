import type { RoomView, StageView } from '@krol/protocol';
import type { HostMood } from '@krol/ui';
import type { ReactNode } from 'react';

/** Parts of the layout that every challenge fills in its own way. */
export interface ChallengeScreenProps<View> {
  room: RoomView;
  view: View;
  /** Puts together the hostess, the middle of the screen and the animals below. */
  frame: (parts: FrameParts) => ReactNode;
}
export interface FrameParts {
  /** What Pani Kula reads out, unless she has something to say about the moment. */
  question?: string;
  picture?: ReactNode;
  kicker?: string;
  mood?: HostMood;
  content: ReactNode;
  /** The animals at the bottom. */
  cast?: ReactNode;
}
export type Stage<T extends StageView['type']> = Extract<StageView, { type: T }>;
