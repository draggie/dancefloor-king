import type { PlayerId } from '@krol/protocol';
import type { Category } from '@krol/questions';

/** What the rest of the game learns about a finished challenge. The floor, duels and the finale need nothing else. */
export interface ChallengeResult {
  playerId: PlayerId;
  /** 1 is the best. Tied players share a place. */
  place: number;
  /** Tasks completed. Without at least one there is no tile, whatever the place. */
  solved: number;
}

/** A group challenge for everyone, a duel of at most 45 seconds, or the climb in the finale. */
export type Mode = 'group' | 'duel' | 'finale';
export const DUEL_MS = 45_000;

export interface ChallengeContext {
  mode: Mode;
  players: readonly PlayerId[];
  /** Server clock, ms. */
  now: number;
  /** Null means a mix of all, or a challenge without categories. */
  category: Category | null;
  /** Content already used in this room; prefer anything else. */
  seen: readonly string[];
  /** Returns a number in [0, 1). Injected, so a challenge can be replayed in tests. */
  random: () => number;
}

/**
 * The rules of one challenge. The TV and phone screens are registered under the same id in their apps.
 * All functions are pure; the server owns time, the network and the current state.
 */
export interface ChallengeModule<State = unknown, Action = unknown, TvView = unknown, PhoneView = unknown> {
  id: string;
  title: string;
  /** One or two sentences shown before the start. */
  howTo: string;
  usesCategory: boolean;
  start(context: ChallengeContext): State;
  /** Turns untrusted input from a phone into an action, or null to drop it. */
  parseAction(input: unknown): Action | null;
  /** `now` is server time. Must return the same state for a repeated or late action. */
  act(state: State, playerId: PlayerId, action: Action, now: number): State;
  /** When `advance` has to run next, or null when the challenge is over. */
  deadline(state: State): number | null;
  /**
   * Runs at the deadline, and earlier whenever someone acts, drops out or returns. `present` are the connected
   * players worth waiting for: everyone in a group challenge, only the two rivals in a duel.
   */
  advance(state: State, now: number, present: readonly PlayerId[]): State;
  tvView(state: State): TvView;
  /** What one player may see. The correct answer must not be in here before the reveal. */
  phoneView(state: State, playerId: PlayerId): PhoneView;
  results(state: State): ChallengeResult[];
  /** When a freeze thrown before the start should hit, so that it hurts. */
  freezeFrom(state: State): number;
  /**
   * Good plays so far, for the tug-of-war bar in a duel. Leave it out if the challenge cannot be a duel. Must not
   * give away whether an answer was right before the reveal.
   */
  duelPlays?(state: State, rivals: readonly PlayerId[]): Record<PlayerId, number>;
  /** Ids of the content used, so it does not come back soon. */
  contentIds(state: State): string[];
}

/** Ranks by score, highest first. Equal scores share a place and the next one is skipped, as in sport. */
export function rank(entries: { playerId: PlayerId; score: number; solved: number }[]): ChallengeResult[] {
  return entries
    .map(({ playerId, score, solved }) => ({
      playerId,
      solved,
      place: 1 + entries.filter((other) => other.score > score).length,
    }))
    .sort((a, b) => a.place - b.place);
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** Picks random content, going back to what was already seen only when the fresh part runs out. */
export function pickContent<T extends { id: string }>(
  pool: readonly T[],
  count: number,
  { seen, random }: Pick<ChallengeContext, 'seen' | 'random'>,
): T[] {
  const shuffled = shuffle(pool, random);
  const used = new Set(seen);
  return [...shuffled.filter((x) => !used.has(x.id)), ...shuffled.filter((x) => used.has(x.id))].slice(0, count);
}

/** Up to `max` points, falling evenly to zero as the time runs out. */
export const speedBonus = (max: number, now: number, endsAt: number, durationMs: number): number =>
  Math.round(max * Math.min(1, Math.max(0, (endsAt - now) / durationMs)));

/** One play for doing it right and another for doing it before the rival. */
export function countPlays(
  rounds: Record<PlayerId, { good: boolean; at: number }>[],
  rivals: readonly PlayerId[],
): Record<PlayerId, number> {
  const plays = Object.fromEntries(rivals.map((id) => [id, 0]));
  for (const round of rounds) {
    const good = rivals.filter((id) => round[id]?.good).sort((a, b) => round[a]!.at - round[b]!.at);
    good.forEach((id, i) => (plays[id]! += i === 0 ? 2 : 1));
  }
  return plays;
}
