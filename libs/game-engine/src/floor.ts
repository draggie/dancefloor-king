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

/** Gives one tile, preferably next to what the player already has. A full floor means taking from the leader. */
function giveTile(floor: Floor, playerId: PlayerId, random: () => number): Floor {
  let candidates = floor.flatMap((owner, i) => (owner === null ? [i] : []));
  if (candidates.length === 0) {
    const others = [...new Set(floor)].filter((id): id is PlayerId => id !== null && id !== playerId);
    const most = Math.max(...others.map((id) => countTiles(floor, id)));
    // The last tile is safe.
    if (!(most > 1)) return floor;
    candidates = floor.flatMap((owner, i) => (owner && owner !== playerId && countTiles(floor, owner) === most ? [i] : []));
  }
  const touching = candidates.filter((i) => neighbours(floor, i).some((n) => floor[n] === playerId));
  const pool = touching.length > 0 ? touching : candidates;
  const chosen = pool[Math.floor(random() * pool.length)];
  return floor.map((owner, i) => (i === chosen ? playerId : owner));
}

/** Hands out tiles in rounds, best players first, so nobody sweeps up the last free ones at once. */
export function awardTiles(floor: Floor, results: ChallengeResult[], random: () => number): Floor {
  let next = floor;
  for (let round = 0; round < 3; round++) {
    for (const result of results) if (tilesFor(result) > round) next = giveTile(next, result.playerId, random);
  }
  return next;
}
