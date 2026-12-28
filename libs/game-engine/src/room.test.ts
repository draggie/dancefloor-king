import { MAX_PLAYERS } from '@krol/protocol';
import { describe, expect, it } from 'vitest';
import type { Env } from './match.ts';
import { createRoom, reduceRoom, startBlocker, type RoomEvent, type RoomState } from './room.ts';

const env: Env = { now: 0, random: () => 0 };
const play = (state: RoomState, ...events: RoomEvent[]): RoomState =>
  events.reduce((s, e) => {
    const t = reduceRoom(s, e, env);
    if (!t.ok) throw new Error(t.error);
    return t.state;
  }, state);
const join = (id: string): RoomEvent => ({ type: 'join', playerId: id, nickname: `Gracz ${id}` });
const ready = (id: string): RoomEvent => ({ type: 'update', playerId: id, changes: { ready: true } });
const connection = (id: string, connected: boolean): RoomEvent => ({ type: 'connection', playerId: id, connected });
const error = (state: RoomState, event: RoomEvent) => {
  const t = reduceRoom(state, event, env);
  return t.ok ? null : t.error;
};
const two = play(createRoom('BCDF'), join('a'), join('b'));

describe('joining', () => {
  it('gives every player a different character and color, and rejects the ninth', () => {
    const ids = Array.from({ length: MAX_PLAYERS }, (_, i) => `${i}`);
    const full = play(createRoom('BCDF'), ...ids.map(join));
    expect(new Set(full.players.map((p) => p.character)).size).toBe(MAX_PLAYERS);
    expect(new Set(full.players.map((p) => p.color)).size).toBe(MAX_PLAYERS);
    expect(error(full, join('9'))).toBe('room_full');
  });

  it('is repeatable for the same player', () => {
    expect(play(two, join('a')).players).toHaveLength(2);
  });

  it('compares nicknames without regard to case, including Polish letters', () => {
    const room = play(createRoom('BCDF'), { type: 'join', playerId: 'a', nickname: 'Łucja' });
    expect(error(room, { type: 'join', playerId: 'b', nickname: 'łUCJA' })).toBe('nickname_taken');
  });
});

describe('appearance', () => {
  it('rejects what another player already has', () => {
    const [a] = two.players;
    expect(error(two, { type: 'update', playerId: 'b', changes: { character: a!.character } })).toBe('character_taken');
    expect(error(two, { type: 'update', playerId: 'b', changes: { color: a!.color } })).toBe('color_taken');
  });
});

describe('starting', () => {
  it('needs two connected players, all ready', () => {
    expect(startBlocker(play(createRoom('BCDF'), join('a'), ready('a')))).toBe('too_few_players');
    expect(startBlocker(play(two, ready('a')))).toBe('not_ready');
    expect(startBlocker(play(two, ready('a'), ready('b')))).toBeNull();
  });

  it('does not wait for a disconnected player', () => {
    const room = play(two, join('c'), ready('a'), ready('b'), connection('c', false));
    expect(play(room, { type: 'start', by: { type: 'tv' } }).match).not.toBeNull();
  });

  it('is allowed for the captain and the TV only', () => {
    const room = play(two, ready('a'), ready('b'));
    expect(error(room, { type: 'start', by: { type: 'player', id: 'b' } })).toBe('not_captain');
    expect(play(room, { type: 'start', by: { type: 'player', id: 'a' } }).match).not.toBeNull();
  });

  it('closes the room to newcomers but keeps players who drop out', () => {
    const match = play(two, ready('a'), ready('b'), { type: 'start', by: { type: 'tv' } });
    expect(error(match, join('c'))).toBe('match_in_progress');
    expect(play(match, connection('b', false), connection('b', true)).players).toEqual(match.players);
  });
});

describe('captain', () => {
  it('passes to a connected player and stays there when the first one returns', () => {
    const away = play(two, connection('a', false));
    expect(away.captainId).toBe('b');
    expect(play(away, connection('a', true)).captainId).toBe('b');
  });
});

it('reopens the room when everyone leaves a match', () => {
  const match = play(two, ready('a'), ready('b'), { type: 'start', by: { type: 'tv' } });
  expect(play(match, { type: 'leave', playerId: 'a' }, { type: 'leave', playerId: 'b' })).toEqual(createRoom('BCDF'));
});
