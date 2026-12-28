import {
  MAX_ENERGY,
  POWER_COST,
  type Choice,
  type MatchView,
  type PlayerId,
  type PowerUse,
  type StageView,
  type VoteOption,
} from '@krol/protocol';
import { CATEGORIES, CATEGORY_IDS, type Category } from '@krol/questions';
import { shuffle, type ChallengeModule, type ChallengeResult } from './challenge.ts';
import { challengeById, CHALLENGES } from './challenges/index.ts';
import { correctAnswers, quiz, type QuizState } from './challenges/quiz.ts';
import {
  applyMoves,
  awardTiles,
  countTiles,
  createFloor,
  floorColumns,
  rivalsOf,
  takeTiles,
  tilesFor,
  type Floor,
  type Move,
} from './floor.ts';

export const DEFAULT_SETS = 3;
/** Every player gets a moment in the spotlight before the first vote. */
export const openingMs = (players: number): number => 5_500 + players * 1_300;
export const VOTE_MS = 15_000;
export const INTRO_MS = 6_000;
/** Longer when somebody can afford a power-up and needs time to choose. */
export const POWER_INTRO_MS = 11_000;
export const DUEL_PICK_MS = 15_000;
export const DUEL_INTRO_MS = 12_000;
/** Lead in good plays that ends a duel at once. */
export const DUEL_PUSH = 6;
export const DUEL_STAKE = 3;
export const FREEZE_MS = 2_000;
export const TOWER_HEIGHT = 8;
export const MAX_HEAD_START = 3;
/** The show around tiles changing hands: first the result, then one tile after another. */
const TILES_LEAD_MS = 2_800;
const DUEL_RESULT_LEAD_MS = 3_400;
const TILES_TAIL_MS = 2_600;
const moveMs = (moves: readonly Move[]): number => Math.max(420, Math.min(850, 6_500 / moves.length));
/** Time to read the screen after the last choice is made. */
const SETTLE_MS = 3_000;
const VOTE_OPTIONS = 3;

interface Pick {
  challengeId: string;
  category: Category | null;
}
interface Rivals {
  challengerId: PlayerId;
  opponentId: PlayerId;
}
/** Tiles that change hands on this screen; `match.floor` already includes them. */
interface Moves {
  moves: Move[];
  /** When the first of them happens. */
  movesFrom: number;
  endsAt: number;
}
type Stage =
  | { type: 'opening'; endsAt: number }
  | { type: 'vote'; options: Pick[]; votes: Record<PlayerId, number>; endsAt: number }
  | { type: 'intro'; pick: Pick; used: PowerUse[]; endsAt: number }
  | { type: 'challenge'; pick: Pick; state: unknown; used: PowerUse[] }
  | ({ type: 'tiles'; results: (ChallengeResult & { tiles: number; doubled: boolean })[] } & Moves)
  | { type: 'duelPick'; challengerId: PlayerId; opponents: PlayerId[]; options: Pick[]; chosen: DuelChoice | null; endsAt: number }
  | ({ type: 'duelIntro'; pick: Pick; predictions: Record<PlayerId, PlayerId>; endsAt: number } & Rivals)
  | ({ type: 'duel'; pick: Pick; predictions: Record<PlayerId, PlayerId>; state: unknown; pushedAt: number | null } & Rivals)
  | ({
      type: 'duelResult';
      winnerId: PlayerId | null;
      predictions: Record<PlayerId, PlayerId>;
    } & Rivals &
      Moves)
  | { type: 'finaleIntro'; used: PowerUse[]; endsAt: number }
  | { type: 'finale'; state: QuizState; starts: Record<PlayerId, number> }
  | { type: 'final' };

interface DuelChoice {
  opponentId: PlayerId;
  option: number;
}

export interface MatchState {
  players: readonly PlayerId[];
  set: number;
  sets: number;
  floor: Floor;
  stage: Stage;
  energy: Record<PlayerId, number>;
  frozen: MatchView['frozen'];
  /** Set from the finale on: where everyone starts the climb, and then where they are. */
  tower: Record<PlayerId, number> | null;
  /** Filled when the finale ends; best first. */
  ranking: PlayerId[][];
  /** The latest group challenge, left out of the next vote for variety. */
  previous: string | null;
  challengedBefore: PlayerId[];
  seen: string[];
}

export interface Env {
  now: number;
  random: () => number;
  /** Length of a match that starts now. */
  sets?: number;
  /** Puts this challenge into every vote as the only one. For tests and trying things out. */
  only?: string;
}

const pickOne = <T>(items: readonly T[], random: () => number): T => items[Math.floor(random() * items.length)]!;

// ---------------------------------------------------------------- Vote and group challenge

/** Offers different challenges first, then the same ones in other categories. */
function voteOptions(previous: string | null, { random, only }: Env): Pick[] {
  const fresh = shuffle(CHALLENGES.filter((m) => (only ? m.id === only : m.id !== previous)), random);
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

const openVote = (match: MatchState, env: Env): MatchState => ({
  ...match,
  stage: { type: 'vote', options: voteOptions(match.previous, env), votes: {}, endsAt: env.now + VOTE_MS },
});

export const startMatch = (players: readonly PlayerId[], seen: string[], env: Env): MatchState => ({
  players,
  set: 1,
  sets: env.sets ?? DEFAULT_SETS,
  floor: createFloor(players),
  stage: { type: 'opening', endsAt: env.now + openingMs(players.length) },
  energy: Object.fromEntries(players.map((id) => [id, 0])),
  frozen: [],
  tower: null,
  ranking: [],
  previous: null,
  challengedBefore: [],
  seen,
});

/** Hands the tiles over and opens the screen that shows it. */
function moveTiles(floor: Floor, moves: Move[], leadMs: number, now: number): { floor: Floor; show: Moves } {
  const movesFrom = now + leadMs;
  return {
    floor: applyMoves(floor, moves),
    show: { moves, movesFrom, endsAt: movesFrom + moves.length * moveMs(moves) + TILES_TAIL_MS },
  };
}

function countVotes(options: Pick[], votes: Record<PlayerId, number>, random: () => number): Pick {
  const totals = options.map((_, i) => Object.values(votes).filter((v) => v === i).length);
  return pickOne(options.filter((_, i) => totals[i] === Math.max(...totals)), random);
}

const introMs = (match: MatchState, cost: number): number =>
  match.players.some((id) => (match.energy[id] ?? 0) >= cost) ? POWER_INTRO_MS : INTRO_MS;

const freeze = (used: PowerUse[], from: number): MatchView['frozen'] =>
  used.filter((u) => u.type === 'freeze').map((u) => ({ playerId: u.targetId, from, until: from + FREEZE_MS }));

const addSeen = (match: MatchState, ids: string[]): string[] => [...new Set([...match.seen, ...ids])];

function gainEnergy(match: MatchState, gains: Record<PlayerId, number>): MatchState['energy'] {
  return Object.fromEntries(
    match.players.map((id) => [id, Math.min(MAX_ENERGY, (match.energy[id] ?? 0) + (gains[id] ?? 0))]),
  );
}

function finishChallenge(match: MatchState, stage: Stage & { type: 'challenge' }, state: unknown, env: Env): MatchState {
  const results = challengeById(stage.pick.challengeId)
    .results(state)
    .filter((r) => match.players.includes(r.playerId))
    .map((r) => {
      const doubled = stage.used.some((u) => u.type === 'double' && u.playerId === r.playerId);
      return { ...r, doubled, tiles: tilesFor(r) * (doubled ? 2 : 1) };
    });
  const { floor, show } = moveTiles(match.floor, awardTiles(match.floor, results, env.random), TILES_LEAD_MS, env.now);
  // Two players have no audience, so this is their only source of energy.
  const gains = Object.fromEntries(results.map((r) => [r.playerId, r.solved > 0 ? 1 : 0]));
  return {
    ...match,
    frozen: [],
    energy: match.players.length === 2 ? gainEnergy(match, gains) : match.energy,
    floor,
    stage: { type: 'tiles', results, ...show },
  };
}

// ---------------------------------------------------------------- Duel

function openDuel(match: MatchState, present: readonly PlayerId[], env: Env): MatchState {
  const able = match.players.filter((id) => present.includes(id));
  if (able.length < 2) return afterDuel(match, env);
  const fewest = Math.min(...able.map((id) => countTiles(match.floor, id)));
  const weakest = able.filter((id) => countTiles(match.floor, id) === fewest);
  const rested = weakest.filter((id) => !match.challengedBefore.includes(id));
  const challengerId = pickOne(rested.length > 0 ? rested : weakest, env.random);
  const playable = CHALLENGES.filter((m) => m.duelPlays);
  const only = playable.filter((m) => m.id === env.only);
  const modules = shuffle(only.length > 0 ? only : playable, env.random).slice(0, 2);
  return {
    ...match,
    challengedBefore: [...match.challengedBefore, challengerId],
    stage: {
      type: 'duelPick',
      challengerId,
      opponents: rivalsOf(match.floor, challengerId, able.filter((id) => id !== challengerId)),
      options: modules.map((m) => ({
        challengeId: m.id,
        category: m.usesCategory ? pickOne(CATEGORY_IDS, env.random) : null,
      })),
      chosen: null,
      endsAt: env.now + DUEL_PICK_MS,
    },
  };
}

const audience = (match: MatchState, { challengerId, opponentId }: Rivals): PlayerId[] =>
  match.players.filter((id) => id !== challengerId && id !== opponentId);

/** Above zero the challenger leads. */
function duelBar(stage: Stage & { type: 'duel' }): number {
  const plays = challengeById(stage.pick.challengeId).duelPlays!(stage.state, [stage.challengerId, stage.opponentId]);
  const lead = (plays[stage.challengerId] ?? 0) - (plays[stage.opponentId] ?? 0);
  return Math.max(-DUEL_PUSH, Math.min(DUEL_PUSH, lead));
}

function finishDuel(match: MatchState, stage: Stage & { type: 'duel' }, env: Env): MatchState {
  const { challengerId, opponentId, predictions } = stage;
  const bar = duelBar(stage);
  const winnerId = bar > 0 ? challengerId : bar < 0 ? opponentId : null;
  const loserId = winnerId === challengerId ? opponentId : challengerId;
  const moves = winnerId ? takeTiles(match.floor, winnerId, loserId, DUEL_STAKE, env.random) : [];
  const { floor, show } = moveTiles(match.floor, moves, DUEL_RESULT_LEAD_MS, env.now);
  const results = challengeById(stage.pick.challengeId).results(stage.state);
  const gains = Object.fromEntries(
    audience(match, stage).map((id) => {
      const played = (results.find((r) => r.playerId === id)?.solved ?? 0) >= 2;
      return [id, (played ? 1 : 0) + (winnerId !== null && predictions[id] === winnerId ? 1 : 0)];
    }),
  );
  return {
    ...match,
    energy: gainEnergy(match, gains),
    floor,
    stage: {
      type: 'duelResult',
      challengerId,
      opponentId,
      winnerId,
      predictions,
      ...show,
    },
  };
}

function afterDuel(match: MatchState, env: Env): MatchState {
  if (match.set < match.sets) return openVote({ ...match, set: match.set + 1 }, env);
  return {
    ...match,
    tower: headStarts(match),
    stage: { type: 'finaleIntro', used: [], endsAt: env.now + introMs(match, POWER_COST.freeze) },
  };
}

// ---------------------------------------------------------------- Finale

/** More tiles mean a higher start, but never so high that the rest have no chance. */
function headStarts({ players, floor }: MatchState): Record<PlayerId, number> {
  const tiles = players.map((id) => countTiles(floor, id));
  const fewest = Math.min(...tiles);
  const range = Math.max(...tiles) - fewest;
  return Object.fromEntries(
    players.map((id, i) => [id, range === 0 ? 0 : Math.round(((tiles[i]! - fewest) / range) * MAX_HEAD_START)]),
  );
}

function climbed({ players }: MatchState, { state, starts }: Stage & { type: 'finale' }): Record<PlayerId, number> {
  return Object.fromEntries(
    players.map((id) => [id, Math.min(TOWER_HEIGHT, (starts[id] ?? 0) + correctAnswers(state, id).count)]),
  );
}

/** Groups players by result, best first. Of those who reach the top together, the faster last answer wins. */
function finishFinale(match: MatchState, stage: Stage & { type: 'finale' }): MatchState {
  const { state } = stage;
  const tower = climbed(match, stage);
  const key = (id: PlayerId) => (tower[id] === TOWER_HEIGHT ? correctAnswers(state, id).lastAt : Infinity);
  const sorted = [...match.players].sort((a, b) => tower[b]! - tower[a]! || (key(a) === key(b) ? 0 : key(a) - key(b)));
  const ranking: PlayerId[][] = [];
  for (const id of sorted) {
    const last = ranking.at(-1)?.[0];
    if (last && tower[last] === tower[id] && key(last) === key(id)) ranking.at(-1)!.push(id);
    else ranking.push([id]);
  }
  return { ...match, tower, ranking, frozen: [], stage: { type: 'final' } };
}

// ---------------------------------------------------------------- Input

/** Records a decision. Anything out of place or time leaves the match as it was. */
export function choose(match: MatchState, playerId: PlayerId, set: number, choice: Choice): MatchState {
  const { stage } = match;
  if (set !== match.set || !match.players.includes(playerId)) return match;
  const withStage = (next: Stage): MatchState => ({ ...match, stage: next });

  switch (choice.type) {
    case 'vote':
      if (stage.type !== 'vote' || !(choice.option in stage.options)) return match;
      // Votes can be changed until the vote closes.
      return withStage({ ...stage, votes: { ...stage.votes, [playerId]: choice.option } });
    case 'duel': {
      if (stage.type !== 'duelPick' || stage.challengerId !== playerId || stage.chosen) return match;
      if (!stage.opponents.includes(choice.opponentId) || !(choice.option in stage.options)) return match;
      return withStage({ ...stage, chosen: { opponentId: choice.opponentId, option: choice.option } });
    }
    case 'predict': {
      if (stage.type !== 'duelIntro' || !audience(match, stage).includes(playerId)) return match;
      if (choice.winnerId !== stage.challengerId && choice.winnerId !== stage.opponentId) return match;
      return withStage({ ...stage, predictions: { ...stage.predictions, [playerId]: choice.winnerId } });
    }
    case 'freeze':
    case 'double': {
      const inTime = stage.type === 'intro' || (stage.type === 'finaleIntro' && choice.type === 'freeze');
      if (!inTime) return match;
      const targetId = choice.type === 'freeze' ? choice.targetId : playerId;
      const energy = (match.energy[playerId] ?? 0) - POWER_COST[choice.type];
      const allowed =
        energy >= 0 &&
        !stage.used.some((u) => u.playerId === playerId) &&
        (choice.type === 'double' ||
          (targetId !== playerId &&
            match.players.includes(targetId) &&
            !stage.used.some((u) => u.type === 'freeze' && u.targetId === targetId)));
      if (!allowed) return match;
      return {
        ...match,
        energy: { ...match.energy, [playerId]: energy },
        stage: { ...stage, used: [...stage.used, { type: choice.type, playerId, targetId }] },
      };
    }
  }
}

export function act(match: MatchState, playerId: PlayerId, set: number, input: unknown, now: number): MatchState {
  const { stage } = match;
  if (set !== match.set || !match.players.includes(playerId)) return match;
  if (match.frozen.some((f) => f.playerId === playerId && now >= f.from && now < f.until)) return match;
  const apply = (module: ChallengeModule, state: unknown): unknown => {
    const action = module.parseAction(input);
    return action === null ? state : module.act(state, playerId, action, now);
  };
  if (stage.type === 'challenge' || (stage.type === 'duel' && stage.pushedAt === null)) {
    return { ...match, stage: { ...stage, state: apply(challengeById(stage.pick.challengeId), stage.state) } };
  }
  if (stage.type === 'finale') {
    return { ...match, stage: { ...stage, state: apply(quiz as unknown as ChallengeModule, stage.state) as QuizState } };
  }
  return match;
}

// ---------------------------------------------------------------- Time

export function matchDeadline({ stage }: MatchState): number | null {
  // A finished challenge is left at once, hence the zeros.
  switch (stage.type) {
    case 'final':
      return null;
    case 'challenge':
      return challengeById(stage.pick.challengeId).deadline(stage.state) ?? 0;
    case 'duel': {
      const deadline = challengeById(stage.pick.challengeId).deadline(stage.state) ?? 0;
      return stage.pushedAt === null ? deadline : stage.pushedAt + SETTLE_MS;
    }
    case 'finale':
      return quiz.deadline(stage.state) ?? 0;
    default:
      return stage.endsAt;
  }
}

/** Moves the match on if its time has come or everyone present has done their part. */
export function advanceMatch(match: MatchState, present: readonly PlayerId[], env: Env): MatchState {
  const { stage } = match;
  const { now, random } = env;
  const all = (ids: readonly PlayerId[], record: object) =>
    ids.length > 0 && ids.every((id) => Object.hasOwn(record, id));

  switch (stage.type) {
    case 'opening':
      return now < stage.endsAt ? match : openVote(match, env);
    case 'vote': {
      if (!all(present, stage.votes) && now < stage.endsAt) return match;
      const pick = countVotes(stage.options, stage.votes, random);
      const endsAt = now + introMs(match, POWER_COST.freeze);
      return { ...match, previous: pick.challengeId, stage: { type: 'intro', pick, used: [], endsAt } };
    }
    case 'intro': {
      if (now < stage.endsAt) return match;
      const { pick, used } = stage;
      const module = challengeById(pick.challengeId);
      const { players, seen } = match;
      const state = module.start({ mode: 'group', players, now, category: pick.category, seen, random });
      return {
        ...match,
        seen: addSeen(match, module.contentIds(state)),
        frozen: freeze(used, module.freezeFrom(state)),
        stage: { type: 'challenge', pick, state, used },
      };
    }
    case 'challenge': {
      const module = challengeById(stage.pick.challengeId);
      const state = module.advance(stage.state, now, present);
      if (module.deadline(state) !== null) return { ...match, stage: { ...stage, state } };
      return finishChallenge(match, stage, state, env);
    }
    case 'tiles':
      return now < stage.endsAt ? match : openDuel(match, present, env);
    case 'duelPick': {
      // Nobody waits for a challenger who has dropped out.
      if (!stage.chosen && now < stage.endsAt && present.includes(stage.challengerId)) return match;
      const { opponentId, option } = stage.chosen ?? {
        opponentId: pickOne(stage.opponents, random),
        option: Math.floor(random() * stage.options.length),
      };
      return {
        ...match,
        stage: {
          type: 'duelIntro',
          challengerId: stage.challengerId,
          opponentId,
          pick: stage.options[option]!,
          predictions: {},
          endsAt: now + (match.players.length === 2 ? INTRO_MS : DUEL_INTRO_MS),
        },
      };
    }
    case 'duelIntro': {
      const { pick, predictions, challengerId, opponentId } = stage;
      if (now < stage.endsAt) {
        const watching = audience(match, stage).filter((id) => present.includes(id));
        const endsAt = Math.min(stage.endsAt, now + SETTLE_MS);
        return all(watching, predictions) && endsAt < stage.endsAt ? { ...match, stage: { ...stage, endsAt } } : match;
      }
      const module = challengeById(pick.challengeId);
      const { players, seen } = match;
      const state = module.start({ mode: 'duel', players, now, category: pick.category, seen, random });
      return {
        ...match,
        seen: addSeen(match, module.contentIds(state)),
        stage: { type: 'duel', challengerId, opponentId, pick, predictions, state, pushedAt: null },
      };
    }
    case 'duel': {
      if (stage.pushedAt !== null) return now < stage.pushedAt + SETTLE_MS ? match : finishDuel(match, stage, env);
      const module = challengeById(stage.pick.challengeId);
      const rivals = [stage.challengerId, stage.opponentId].filter((id) => present.includes(id));
      const next = { ...stage, state: module.advance(stage.state, now, rivals) };
      if (module.deadline(next.state) === null) return finishDuel(match, next, env);
      return { ...match, stage: Math.abs(duelBar(next)) === DUEL_PUSH ? { ...next, pushedAt: now } : next };
    }
    case 'duelResult':
      return now < stage.endsAt ? match : afterDuel(match, env);
    case 'finaleIntro': {
      if (now < stage.endsAt) return match;
      const { players, seen } = match;
      const state = quiz.start({ mode: 'finale', players, now, category: null, seen, random });
      return {
        ...match,
        seen: addSeen(match, quiz.contentIds(state)),
        frozen: freeze(stage.used, quiz.freezeFrom(state)),
        stage: { type: 'finale', state, starts: match.tower ?? {} },
      };
    }
    case 'finale': {
      const state = quiz.advance(stage.state, now, present);
      const next = { ...stage, state };
      const tower = climbed(match, next);
      const revealOver = stage.state.stage === 'reveal' && state.stage === 'answer';
      const reachedTop = Object.values(tower).includes(TOWER_HEIGHT);
      if (quiz.deadline(state) === null || (revealOver && reachedTop)) return finishFinale(match, next);
      return { ...match, tower, stage: next };
    }
    case 'final':
      return match;
  }
}

/** Takes a player who left for good off the floor. */
export function removeFromMatch(match: MatchState, playerId: PlayerId): MatchState {
  const { stage } = match;
  const clear = (floor: Floor): Floor => floor.map((owner) => (owner === playerId ? null : owner));
  const without = <T>(record: Record<PlayerId, T>) =>
    Object.fromEntries(Object.entries(record).filter(([id]) => id !== playerId));
  const floor = clear(match.floor);
  const keep = (moves: Move[]) =>
    moves.filter((m) => m.to !== playerId).map((m) => (m.from === playerId ? { ...m, from: null } : m));

  let next = stage;
  if (stage.type === 'vote') next = { ...stage, votes: without(stage.votes) };
  else if (stage.type === 'tiles') {
    next = { ...stage, moves: keep(stage.moves), results: stage.results.filter((r) => r.playerId !== playerId) };
  } else if (stage.type === 'duelResult') {
    if (stage.challengerId === playerId || stage.opponentId === playerId) next = { ...stage, endsAt: 0 };
  } else if (
    (stage.type === 'duelPick' && (stage.challengerId === playerId || stage.opponents.includes(playerId))) ||
    ((stage.type === 'duelIntro' || stage.type === 'duel') &&
      (stage.challengerId === playerId || stage.opponentId === playerId))
  ) {
    // A duel without one of its rivals makes no sense. This expired screen leads to a new one at once.
    next = { type: 'tiles', results: [], moves: [], movesFrom: 0, endsAt: 0 };
  }
  return {
    ...match,
    players: match.players.filter((id) => id !== playerId),
    floor,
    energy: without(match.energy),
    ranking: match.ranking.map((group) => group.filter((id) => id !== playerId)).filter((group) => group.length > 0),
    stage: next,
  };
}

// ---------------------------------------------------------------- Views

const describe = ({ challengeId, category }: Pick): VoteOption => ({
  challengeId,
  title: challengeById(challengeId).title,
  category: category && CATEGORIES[category],
});

const viewMoves = ({ moves, movesFrom, endsAt }: Moves) => ({
  moves: moves.map((move, i) => ({ ...move, at: Math.round(movesFrom + i * moveMs(moves)) })),
  endsAt,
});

function viewStage(match: MatchState, viewer: PlayerId | null): StageView {
  const { stage, floor } = match;
  const viewChallenge = (module: ChallengeModule, state: unknown) =>
    viewer === null ? module.tvView(state) : module.phoneView(state, viewer);

  switch (stage.type) {
    case 'vote':
      return { type: 'vote', options: stage.options.map(describe), votes: stage.votes, endsAt: stage.endsAt };
    case 'intro': {
      const { howTo } = challengeById(stage.pick.challengeId);
      return { type: 'intro', ...describe(stage.pick), howTo, used: stage.used, endsAt: stage.endsAt };
    }
    case 'challenge': {
      const view = viewChallenge(challengeById(stage.pick.challengeId), stage.state);
      return { type: 'challenge', ...describe(stage.pick), view };
    }
    case 'tiles':
      return { type: 'tiles', results: stage.results, ...viewMoves(stage) };
    case 'duelPick': {
      const { challengerId, opponents, options, endsAt } = stage;
      return { type: 'duelPick', challengerId, opponents, options: options.map(describe), endsAt };
    }
    case 'duelIntro': {
      const { pick, ...rest } = stage;
      return { ...rest, ...describe(pick), howTo: challengeById(pick.challengeId).howTo };
    }
    case 'duel':
      return {
        type: 'duel',
        ...describe(stage.pick),
        challengerId: stage.challengerId,
        opponentId: stage.opponentId,
        view: viewChallenge(challengeById(stage.pick.challengeId), stage.state),
        bar: duelBar(stage),
        push: DUEL_PUSH,
      };
    case 'duelResult': {
      const { type, winnerId, challengerId, opponentId, predictions } = stage;
      return { type, winnerId, challengerId, opponentId, predictions, ...viewMoves(stage) };
    }
    case 'opening':
    case 'finaleIntro':
      return stage;
    case 'finale':
      return { type: 'finale', view: viewChallenge(quiz as unknown as ChallengeModule, stage.state) };
    case 'final': {
      let place = 1;
      const ranking = match.ranking.flatMap((group) => {
        const entries = group.map((playerId) => ({ playerId, place, tiles: countTiles(floor, playerId) }));
        place += group.length;
        return entries;
      });
      return { type: 'final', ranking };
    }
  }
}

/** `viewer` is a player, or null for the TV. */
export const viewMatch = (match: MatchState, viewer: PlayerId | null): MatchView => ({
  set: match.set,
  sets: match.sets,
  floor: match.floor,
  columns: floorColumns(match.floor),
  energy: match.energy,
  frozen: match.frozen,
  tower: match.tower && { height: TOWER_HEIGHT, steps: match.tower },
  stage: viewStage(match, viewer),
});
