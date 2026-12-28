import type { PlayerId } from '@krol/protocol';
import type { ChallengeResult } from './challenge.ts';

/** Row by row; null is a free tile. */
export type Floor = (PlayerId | null)[];

export const floorColumns = (floor: Floor): number => (floor.length === 20 ? 5 : 8);

const neighbours = (floor: Floor, tile: number): number[] => {
  const columns = floorColumns(floor);
  const column = tile % columns;
  return [
    tile - columns,
    tile + columns,
    ...(column > 0 ? [tile - 1] : []),
    ...(column < columns - 1 ? [tile + 1] : []),
  ].filter((t) => t >= 0 && t < floor.length);
};

export const countTiles = (floor: Floor, playerId: PlayerId): number => floor.filter((t) => t === playerId).length;

/** Corners first, then the gaps between them, so nobody starts squeezed in. */
const STARTS = { 20: [0, 19, 4, 15], 40: [0, 39, 7, 32, 17, 22, 3, 36] };

/** Everyone starts with one tile. */
export function createFloor(players: readonly PlayerId[]): Floor {
  const size = players.length <= 4 ? 20 : 40;
  return Array.from({ length: size }, (_, tile) => players[STARTS[size].indexOf(tile)] ?? null);
}

export const tilesFor = ({ place, solved }: ChallengeResult): number =>
  solved === 0 ? 0 : place === 1 ? 3 : place === 2 ? 2 : 1;

/** One tile changing hands. A list of them, in order, is what the TV acts out. */
export interface Move {
  tile: number;
  from: PlayerId | null;
  to: PlayerId;
}
export const applyMoves = (floor: Floor, moves: readonly Move[]): Floor => {
  const next = [...floor];
  for (const { tile, to } of moves) next[tile] = to;
  return next;
};

/** Prefers a tile next to what the player already has, so territories stay in one piece. */
function moveOne(floor: Floor, candidates: number[], to: PlayerId, random: () => number): Move[] {
  const touching = candidates.filter((i) => neighbours(floor, i).some((n) => floor[n] === to));
  const pool = touching.length > 0 ? touching : candidates;
  const tile = pool[Math.floor(random() * pool.length)];
  return tile === undefined ? [] : [{ tile, from: floor[tile] ?? null, to }];
}
const freeTiles = (floor: Floor) => floor.flatMap((owner, i) => (owner === null ? [i] : []));
const ownedBy = (floor: Floor, id: PlayerId) => floor.flatMap((owner, i) => (owner === id ? [i] : []));

/** Gives one tile. A full floor means taking from the leader. */
function giveTile(floor: Floor, playerId: PlayerId, random: () => number): Move[] {
  let candidates = freeTiles(floor);
  if (candidates.length === 0) {
    const others = [...new Set(floor)].filter((id): id is PlayerId => id !== null && id !== playerId);
    const most = Math.max(...others.map((id) => countTiles(floor, id)));
    // The last tile is safe.
    if (!(most > 1)) return [];
    candidates = others.filter((id) => countTiles(floor, id) === most).flatMap((id) => ownedBy(floor, id));
  }
  return moveOne(floor, candidates, playerId, random);
}

/**
 * The prize for a duel: tiles of the loser, starting at the border. The last one is safe, and what cannot be taken
 * comes from the free tiles, so a won duel always pays.
 */
export function takeTiles(floor: Floor, winner: PlayerId, loser: PlayerId, count: number, random: () => number): Move[] {
  const moves: Move[] = [];
  for (let i = 0; i < count; i++) {
    const current = applyMoves(floor, moves);
    const candidates = countTiles(current, loser) > 1 ? ownedBy(current, loser) : freeTiles(current);
    moves.push(...moveOne(current, candidates, winner, random));
  }
  return moves;
}

/** Players whose tiles touch this player's. Early on, when nobody does, the closest ones. */
export function rivalsOf(floor: Floor, playerId: PlayerId, others: readonly PlayerId[]): PlayerId[] {
  const columns = floorColumns(floor);
  const tilesOf = (id: PlayerId) => floor.flatMap((owner, i) => (owner === id ? [i] : []));
  const distance = (a: number, b: number) =>
    Math.abs((a % columns) - (b % columns)) + Math.abs(Math.floor(a / columns) - Math.floor(b / columns));
  const mine = tilesOf(playerId);
  const byDistance = others
    .map((id) => ({ id, away: Math.min(...tilesOf(id).flatMap((t) => mine.map((m) => distance(t, m)))) }))
    .sort((a, b) => a.away - b.away);
  const touching = byDistance.filter((o) => o.away === 1);
  return (touching.length > 0 ? touching : byDistance.slice(0, 3)).map((o) => o.id);
}

/** Hands out tiles in rounds, best players first, so nobody sweeps up the last free ones at once. */
export function awardTiles(floor: Floor, awards: { playerId: PlayerId; tiles: number }[], random: () => number): Move[] {
  const moves: Move[] = [];
  const most = Math.max(0, ...awards.map((a) => a.tiles));
  for (let round = 0; round < most; round++) {
    for (const { playerId, tiles } of awards) {
      if (tiles > round) moves.push(...giveTile(applyMoves(floor, moves), playerId, random));
    }
  }
  return moves;
}
