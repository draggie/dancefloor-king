import { randomInt, randomUUID } from 'node:crypto';
import { createRoom, reduceRoom, viewRoom, type Env, type RoomEvent, type RoomState } from '@krol/game-engine';
import { CODE_ALPHABET, CODE_LENGTH, type ErrorCode, type PlayerId, type RoomView } from '@krol/protocol';

/** Long enough for a phone to lock and come back; short enough to free a place in the lobby. */
export const LOBBY_GRACE_MS = 2 * 60_000;
/** A room nobody is connected to is dropped after this long. */
export const EMPTY_ROOM_MS = 30 * 60_000;
const MAX_ROOMS = 500;

export type MatchRules = Pick<Env, 'sets' | 'only'>;

export class Room {
  /** Secret token to player. Never leaves the server. */
  readonly playersByToken = new Map<string, PlayerId>();
  /** The connection that currently speaks for each player. */
  readonly connections = new Map<PlayerId, string>();
  readonly screens = new Set<string>();
  private readonly offlineSince = new Map<PlayerId, number>();
  private emptySince: number;

  constructor(
    public state: RoomState,
    readonly tvToken: string,
    now: number,
    private readonly rules: MatchRules = {},
  ) {
    this.emptySince = now;
  }

  view(viewer: PlayerId | null, now: number): RoomView {
    return viewRoom(this.state, viewer, now);
  }

  apply(event: RoomEvent, now: number): ErrorCode | null {
    const result = reduceRoom(this.state, event, { now, random: Math.random, ...this.rules });
    if (!result.ok) return result.error;
    this.state = result.state;
    return null;
  }

  join(token: string, nickname: string, now: number): { playerId: PlayerId } | { error: ErrorCode } {
    const playerId = this.playersByToken.get(token) ?? randomUUID();
    const error = this.apply({ type: 'join', playerId, nickname }, now);
    if (error) return { error };
    this.playersByToken.set(token, playerId);
    return { playerId };
  }

  /** Makes a connection the player's only one. Returns the connection it replaces. */
  connect(playerId: PlayerId, connection: string, now: number): string | undefined {
    const previous = this.connections.get(playerId);
    this.connections.set(playerId, connection);
    this.offlineSince.delete(playerId);
    this.apply({ type: 'connection', playerId, connected: true }, now);
    return previous === connection ? undefined : previous;
  }

  /** Ignores connections that were already replaced. Returns whether the room changed. */
  disconnect(playerId: PlayerId, connection: string, now: number): boolean {
    if (this.connections.get(playerId) !== connection) return false;
    this.connections.delete(playerId);
    this.offlineSince.set(playerId, now);
    this.apply({ type: 'connection', playerId, connected: false }, now);
    this.touch(now);
    return true;
  }

  leave(playerId: PlayerId, now: number, emptySince = now): void {
    this.apply({ type: 'leave', playerId }, now);
    this.connections.delete(playerId);
    this.offlineSince.delete(playerId);
    for (const [token, id] of this.playersByToken) if (id === playerId) this.playersByToken.delete(token);
    this.touch(emptySince);
  }

  /** Records when the last connection went away. */
  touch(now: number): void {
    this.emptySince = now;
  }

  /** Frees lobby places held by players who stayed away. Returns whether the room changed. */
  sweep(now: number): boolean {
    if (this.state.match) return false;
    const gone = [...this.offlineSince].filter(([, since]) => now - since >= LOBBY_GRACE_MS);
    for (const [playerId] of gone) this.leave(playerId, now, this.emptySince);
    return gone.length > 0;
  }

  isAbandoned(now: number): boolean {
    return this.screens.size === 0 && this.connections.size === 0 && now - this.emptySince >= EMPTY_ROOM_MS;
  }
}

export class RoomStore {
  private readonly rooms = new Map<string, Room>();

  constructor(private readonly rules?: MatchRules) {}

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  /** Returns the TV's existing room after a reload, or makes a new one. */
  open(tvToken: string, now: number): Room | null {
    for (const room of this.rooms.values()) if (room.tvToken === tvToken) return room;
    if (this.rooms.size >= MAX_ROOMS) return null;
    let code: string;
    do {
      code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    } while (this.rooms.has(code));
    const room = new Room(createRoom(code), tvToken, now, this.rules);
    this.rooms.set(code, room);
    return room;
  }

  /** Returns rooms whose state changed. */
  sweep(now: number): Room[] {
    for (const [code, room] of this.rooms) if (room.isAbandoned(now)) this.rooms.delete(code);
    return [...this.rooms.values()].filter((room) => room.sweep(now));
  }
}
