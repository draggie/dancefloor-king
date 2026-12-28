import {
  CHARACTERS,
  COLORS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type ErrorCode,
  type Phase,
  type PlayerId,
  type PlayerUpdate,
  type PlayerView,
  type RoomView,
  type StartBlocker,
} from '@krol/protocol';

export interface RoomState {
  code: string;
  phase: Phase;
  players: PlayerView[];
  captainId: PlayerId | null;
}

export type Actor = { type: 'tv' } | { type: 'player'; id: PlayerId };

export type RoomEvent =
  | { type: 'join'; playerId: PlayerId; nickname: string }
  | { type: 'update'; playerId: PlayerId; changes: PlayerUpdate }
  | { type: 'connection'; playerId: PlayerId; connected: boolean }
  | { type: 'leave'; playerId: PlayerId }
  | { type: 'start'; by: Actor }
  | { type: 'end'; by: Actor };

export type Transition = { ok: true; state: RoomState } | { ok: false; error: ErrorCode };

const fail = (error: ErrorCode): Transition => ({ ok: false, error });
const done = (state: RoomState): Transition => ({ ok: true, state: { ...state, captainId: pickCaptain(state) } });

/** The captain keeps the role while connected; otherwise the longest-present connected player takes over. */
function pickCaptain({ players, captainId }: RoomState): PlayerId | null {
  const current = players.find((p) => p.id === captainId);
  if (current?.connected) return current.id;
  return (players.find((p) => p.connected) ?? current ?? players[0])?.id ?? null;
}

export const createRoom = (code: string): RoomState => ({ code, phase: 'lobby', players: [], captainId: null });

export function startBlocker(state: RoomState): StartBlocker | null {
  // Someone whose phone dropped out must not hold up the rest; they return to the running match.
  const present = state.players.filter((p) => p.connected);
  if (present.length < MIN_PLAYERS) return 'too_few_players';
  return present.every((p) => p.ready) ? null : 'not_ready';
}

export const viewRoom = (state: RoomState): RoomView => ({ ...state, startBlocker: startBlocker(state) });

export function reduceRoom(state: RoomState, event: RoomEvent): Transition {
  const { players } = state;
  const patch = (id: PlayerId, changes: Partial<PlayerView>): RoomState => ({
    ...state,
    players: players.map((p) => (p.id === id ? { ...p, ...changes } : p)),
  });

  switch (event.type) {
    case 'join': {
      if (players.some((p) => p.id === event.playerId)) return done(state);
      if (state.phase !== 'lobby') return fail('match_in_progress');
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
      if (state.phase !== 'lobby') return fail('match_in_progress');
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
      return done({ ...state, players: left, phase: left.length === 0 ? 'lobby' : state.phase });
    }
    case 'start': {
      if (state.phase === 'match') return done(state);
      if (event.by.type === 'player' && event.by.id !== state.captainId) return fail('not_captain');
      const blocker = startBlocker(state);
      return blocker ? fail(blocker) : done({ ...state, phase: 'match' });
    }
    case 'end': {
      if (state.phase === 'lobby') return done(state);
      if (event.by.type === 'player' && event.by.id !== state.captainId) return fail('not_captain');
      return done({ ...state, phase: 'lobby', players: players.map((p) => ({ ...p, ready: false })) });
    }
  }
}
