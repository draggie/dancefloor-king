import type { PlayerId } from '@krol/protocol';

/** What the rest of the game learns about a finished challenge. The floor, duels and the finale need nothing else. */
export interface ChallengeResult {
  playerId: PlayerId;
  /** 1 is the best. Tied players share a place. */
  place: number;
  /** Tasks completed; at least one earns a tile even outside the top places. */
  solved: number;
}

export interface ChallengeContext {
  players: readonly PlayerId[];
  /** Server clock, ms. */
  startsAt: number;
  category?: string;
  /** Returns a number in [0, 1). Injected, so a challenge can be replayed in tests. */
  random: () => number;
}

/**
 * The server side of one challenge. The TV and phone screens are registered under the same id in their apps.
 * All functions are pure; the server owns time, the network and the current state.
 */
export interface ChallengeModule<State = unknown, Action = unknown, TvView = unknown, PhoneView = unknown> {
  id: string;
  title: string;
  /** Whether it can be played as a duel between two players. */
  duel: boolean;
  start(context: ChallengeContext): State;
  /** Turns untrusted input from a phone into an action, or null to drop it. */
  parseAction(input: unknown): Action | null;
  /** `at` is server time. Must return the same state for a repeated or late answer. */
  act(state: State, playerId: PlayerId, action: Action, at: number): State;
  isFinished(state: State, now: number): boolean;
  tvView(state: State, now: number): TvView;
  /** What one player may see. The correct answer must not be in here before the reveal. */
  phoneView(state: State, playerId: PlayerId, now: number): PhoneView;
  results(state: State): ChallengeResult[];
}
