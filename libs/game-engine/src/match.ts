import type { MatchView, PlayerId, VoteOption } from '@krol/protocol';
import { CATEGORIES, CATEGORY_IDS, type Category } from '@krol/questions';
import { shuffle, type ChallengeModule, type ChallengeResult } from './challenge.ts';
import { challengeById, CHALLENGES } from './challenges/index.ts';
import { awardTiles, countTiles, createFloor, floorColumns, tilesFor, type Floor } from './floor.ts';

export const SETS = 3;
export const VOTE_MS = 15_000;
export const INTRO_MS = 6_000;
export const TILES_MS = 8_000;
const VOTE_OPTIONS = 3;

interface Pick {
  challengeId: string;
  category: Category | null;
}
type Stage =
  | { type: 'vote'; options: Pick[]; votes: Record<PlayerId, number>; endsAt: number }
  | { type: 'intro'; pick: Pick; endsAt: number }
  | { type: 'challenge'; pick: Pick; state: unknown }
  | { type: 'tiles'; results: ChallengeResult[]; before: Floor; endsAt: number }
  | { type: 'final' };

export interface MatchState {
  players: readonly PlayerId[];
  set: number;
  floor: Floor;
  stage: Stage;
  /** The latest challenge, left out of the next vote for variety. */
  previous: string | null;
  seen: string[];
}

export interface Env {
  now: number;
  random: () => number;
}

/** Offers different challenges first, then the same ones in other categories. */
function voteOptions(previous: string | null, random: () => number, modules: ChallengeModule[] = CHALLENGES): Pick[] {
  const fresh = shuffle(modules.filter((m) => m.id !== previous), random);
  const categories = shuffle(CATEGORY_IDS, random);
  const options: Pick[] = [];
  for (let round = 0; options.length < VOTE_OPTIONS && round < CATEGORY_IDS.length; round++) {
    for (const module of fresh) {
      if (options.length === VOTE_OPTIONS || (round > 0 && !module.usesCategory)) continue;
      options.push({ challengeId: module.id, category: module.usesCategory ? categories.pop()! : null });
    }
  }
  return options;
}

const openVote = (match: MatchState, { now, random }: Env): MatchState => ({
  ...match,
  stage: { type: 'vote', options: voteOptions(match.previous, random), votes: {}, endsAt: now + VOTE_MS },
});

export const startMatch = (players: readonly PlayerId[], seen: string[], env: Env): MatchState =>
  openVote({ players, set: 1, floor: createFloor(players), stage: { type: 'final' }, previous: null, seen }, env);

export function vote(match: MatchState, playerId: PlayerId, set: number, option: number): MatchState {
  const { stage } = match;
  if (stage.type !== 'vote' || set !== match.set || !(option in stage.options)) return match;
  // Votes can be changed until the vote closes.
  return { ...match, stage: { ...stage, votes: { ...stage.votes, [playerId]: option } } };
}

export function act(match: MatchState, playerId: PlayerId, set: number, input: unknown, now: number): MatchState {
  const { stage } = match;
  if (stage.type !== 'challenge' || set !== match.set || !match.players.includes(playerId)) return match;
  const module = challengeById(stage.pick.challengeId);
  const action = module.parseAction(input);
  if (action === null) return match;
  return { ...match, stage: { ...stage, state: module.act(stage.state, playerId, action, now) } };
}

export function matchDeadline({ stage }: MatchState): number | null {
  if (stage.type === 'final') return null;
  if (stage.type !== 'challenge') return stage.endsAt;
  // A finished challenge is left at once.
  return challengeById(stage.pick.challengeId).deadline(stage.state) ?? 0;
}

function countVotes(options: Pick[], votes: Record<PlayerId, number>, random: () => number): Pick {
  const totals = options.map((_, i) => Object.values(votes).filter((v) => v === i).length);
  const best = options.filter((_, i) => totals[i] === Math.max(...totals));
  return best[Math.floor(random() * best.length)]!;
}

/** Moves the match on if its time has come or everyone present has done their part. */
export function advanceMatch(match: MatchState, present: readonly PlayerId[], env: Env): MatchState {
  const { stage } = match;
  const { now, random } = env;
  switch (stage.type) {
    case 'vote': {
      const everyone = present.length > 0 && present.every((id) => Object.hasOwn(stage.votes, id));
      if (!everyone && now < stage.endsAt) return match;
      const pick = countVotes(stage.options, stage.votes, random);
      return { ...match, previous: pick.challengeId, stage: { type: 'intro', pick, endsAt: now + INTRO_MS } };
    }
    case 'intro': {
      if (now < stage.endsAt) return match;
      const { pick } = stage;
      const module = challengeById(pick.challengeId);
      const state = module.start({ players: match.players, now, category: pick.category, seen: match.seen, random });
      return {
        ...match,
        seen: [...new Set([...match.seen, ...module.contentIds(state)])],
        stage: { type: 'challenge', pick, state },
      };
    }
    case 'challenge': {
      const module = challengeById(stage.pick.challengeId);
      const state = module.advance(stage.state, now, present);
      if (module.deadline(state) !== null) return { ...match, stage: { ...stage, state } };
      const results = module.results(state).filter((r) => match.players.includes(r.playerId));
      return {
        ...match,
        floor: awardTiles(match.floor, results, random),
        stage: { type: 'tiles', results, before: match.floor, endsAt: now + TILES_MS },
      };
    }
    case 'tiles': {
      if (now < stage.endsAt) return match;
      if (match.set === SETS) return { ...match, stage: { type: 'final' } };
      return openVote({ ...match, set: match.set + 1 }, env);
    }
    case 'final':
      return match;
  }
}

/** Takes a player who left for good off the floor. */
export function removeFromMatch(match: MatchState, playerId: PlayerId): MatchState {
  const { stage } = match;
  const clear = (floor: Floor): Floor => floor.map((owner) => (owner === playerId ? null : owner));
  let next = stage;
  if (stage.type === 'vote') {
    next = { ...stage, votes: Object.fromEntries(Object.entries(stage.votes).filter(([id]) => id !== playerId)) };
  } else if (stage.type === 'tiles') {
    next = { ...stage, before: clear(stage.before), results: stage.results.filter((r) => r.playerId !== playerId) };
  }
  return { ...match, players: match.players.filter((id) => id !== playerId), floor: clear(match.floor), stage: next };
}

const describe = ({ challengeId, category }: Pick): VoteOption => ({
  challengeId,
  title: challengeById(challengeId).title,
  category: category && CATEGORIES[category],
});

/** `viewer` is a player, or null for the TV. */
export function viewMatch(match: MatchState, viewer: PlayerId | null): MatchView {
  const { stage, floor, players } = match;
  const common = { set: match.set, sets: SETS, floor, columns: floorColumns(floor) };
  switch (stage.type) {
    case 'vote':
      return {
        ...common,
        stage: { type: 'vote', options: stage.options.map(describe), votes: stage.votes, endsAt: stage.endsAt },
      };
    case 'intro': {
      const { howTo } = challengeById(stage.pick.challengeId);
      return { ...common, stage: { type: 'intro', ...describe(stage.pick), howTo, endsAt: stage.endsAt } };
    }
    case 'challenge': {
      const module = challengeById(stage.pick.challengeId);
      const view = viewer === null ? module.tvView(stage.state) : module.phoneView(stage.state, viewer);
      return { ...common, stage: { type: 'challenge', ...describe(stage.pick), view } };
    }
    case 'tiles':
      return {
        ...common,
        stage: {
          type: 'tiles',
          results: stage.results.map((r) => ({ ...r, tiles: tilesFor(r) })),
          changed: floor.flatMap((owner, i) => (owner !== stage.before[i] ? [i] : [])),
          endsAt: stage.endsAt,
        },
      };
    case 'final': {
      const tiles = players.map((playerId) => ({ playerId, tiles: countTiles(floor, playerId) }));
      const ranking = tiles
        .map((t) => ({ ...t, place: 1 + tiles.filter((other) => other.tiles > t.tiles).length }))
        .sort((a, b) => a.place - b.place);
      return { ...common, stage: { type: 'final', ranking } };
    }
  }
}
