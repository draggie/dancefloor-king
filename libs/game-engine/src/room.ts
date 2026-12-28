import {
  CHARACTERS,
  COLORS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Choice,
  type ErrorCode,
  type PlayerId,
  type PlayerUpdate,
  type PlayerView,
  type RoomView,
  type StartBlocker,
} from '@krol/protocol';
import {
  act,
  advanceMatch,
  choose,
  matchDeadline,
  removeFromMatch,
  startMatch,
  viewMatch,
  type Env,
  type MatchState,
} from './match.ts';

export interface RoomState {
  code: string;
  players: PlayerView[];
  captainId: PlayerId | null;
  match: MatchState | null;
  /** Questions this room has already had, kept between matches. */
  seen: string[];
}

export type Actor = { type: 'tv' } | { type: 'player'; id: PlayerId };

export type RoomEvent =
  | { type: 'join'; playerId: PlayerId; nickname: string }
  | { type: 'update'; playerId: PlayerId; changes: PlayerUpdate }
  | { type: 'connection'; playerId: PlayerId; connected: boolean }
  | { type: 'leave'; playerId: PlayerId }
  | { type: 'start'; by: Actor }
  | { type: 'end'; by: Actor }
  | { type: 'choose'; playerId: PlayerId; set: number; choice: Choice }
  | { type: 'act'; playerId: PlayerId; set: number; input: unknown }
  /** The room's deadline has passed. */
  | { type: 'tick' };

export type Transition = { ok: true; state: RoomState } | { ok: false; error: ErrorCode };

const fail = (error: ErrorCode): Transition => ({ ok: false, error });

/** The captain keeps the role while connected; otherwise the longest-present connected player takes over. */
function pickCaptain({ players, captainId }: RoomState): PlayerId | null {
  const current = players.find((p) => p.id === captainId);
  if (current?.connected) return current.id;
  return (players.find((p) => p.connected) ?? current ?? players[0])?.id ?? null;
}

export const createRoom = (code: string): RoomState => ({
  code,
  players: [],
  captainId: null,
  match: null,
  seen: [],
});

export function startBlocker(state: RoomState): StartBlocker | null {
  // Someone whose phone dropped out must not hold up the rest; they return to the running match.
  const present = state.players.filter((p) => p.connected);
  if (present.length < MIN_PLAYERS) return 'too_few_players';
  return present.every((p) => p.ready) ? null : 'not_ready';
}

/** `viewer` is a player, or null for the TV. */
export const viewRoom = (state: RoomState, viewer: PlayerId | null, now: number): RoomView => ({
  code: state.code,
  phase: state.match ? 'match' : 'lobby',
  players: state.players,
  captainId: state.captainId,
  startBlocker: startBlocker(state),
  match: state.match && viewMatch(state.match, viewer),
  now,
});

/** When a `tick` is due, or null if nothing in the room depends on time. */
export const roomDeadline = (state: RoomState): number | null => state.match && matchDeadline(state.match);

export function reduceRoom(state: RoomState, event: RoomEvent, env: Env): Transition {
  const { players, match } = state;
  const done = (next: RoomState): Transition => {
    // Any event can be the one everybody was waiting for.
    const present = next.players.filter((p) => p.connected).map((p) => p.id);
    const moved = next.match && advanceMatch(next.match, present, env);
    return {
      ok: true,
      state: { ...next, captainId: pickCaptain(next), match: moved, seen: moved?.seen ?? next.seen },
    };
  };
  const patch = (id: PlayerId, changes: Partial<PlayerView>): RoomState => ({
    ...state,
    players: players.map((p) => (p.id === id ? { ...p, ...changes } : p)),
  });

  switch (event.type) {
    case 'join': {
      if (players.some((p) => p.id === event.playerId)) return done(state);
      if (match) return fail('match_in_progress');
      const name = event.nickname.toLocaleLowerCase('pl');
      if (players.some((p) => p.nickname.toLocaleLowerCase('pl') === name)) return fail('nickname_taken');
      const character = CHARACTERS.find((c) => players.every((p) => p.character !== c));
      const color = COLORS.find((c) => players.every((p) => p.color !== c));
      if (players.length >= MAX_PLAYERS || !character || !color) return fail('room_full');
      return done({
        ...state,
        players: [
          ...players,
          { id: event.playerId, nickname: event.nickname, character, color, ready: false, connected: true },
        ],
      });
    }
    case 'update': {
      if (match) return fail('match_in_progress');
      if (!players.some((p) => p.id === event.playerId)) return fail('player_not_found');
      const others = players.filter((p) => p.id !== event.playerId);
      const { character, color, ready } = event.changes;
      if (character && others.some((p) => p.character === character)) return fail('character_taken');
      if (color && others.some((p) => p.color === color)) return fail('color_taken');
      return done(
        patch(event.playerId, {
          ...(character && { character }),
          ...(color && { color }),
          ...(ready !== undefined && { ready }),
        }),
      );
    }
    case 'connection':
      return done(patch(event.playerId, { connected: event.connected }));
    case 'leave': {
      const left = players.filter((p) => p.id !== event.playerId);
      // An abandoned match must not lock the room for the next group.
      return done({ ...state, players: left, match: left.length === 0 ? null : match && removeFromMatch(match, event.playerId) });
    }
    case 'start': {
      if (match) return done(state);
      if (event.by.type === 'player' && event.by.id !== state.captainId) return fail('not_captain');
      const blocker = startBlocker(state);
      return blocker ? fail(blocker) : done({ ...state, match: startMatch(players.map((p) => p.id), state.seen, env) });
    }
    case 'end': {
      if (!match) return done(state);
      if (event.by.type === 'player' && event.by.id !== state.captainId) return fail('not_captain');
      return done({ ...state, match: null, players: players.map((p) => ({ ...p, ready: false })) });
    }
    case 'choose':
      return done({ ...state, match: match && choose(match, event.playerId, event.set, event.choice) });
    case 'act':
      return done({ ...state, match: match && act(match, event.playerId, event.set, event.input, env.now) });
    case 'tick':
      return done(state);
  }
}
