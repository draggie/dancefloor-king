import { z } from 'zod';

export const CHARACTERS = ['bear', 'fox', 'owl', 'frog', 'cat', 'beaver', 'goose', 'hedgehog'] as const;
export const COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'pink'] as const;
export type CharacterId = (typeof CHARACTERS)[number];
export type ColorId = (typeof COLORS)[number];
export type PlayerId = string;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const NICKNAME_MAX = 12;

/** No vowels, so no accidental words, and nothing that looks alike when read off a TV. */
export const CODE_ALPHABET = 'BCDFGHJKLMNPRSTWXZ';
export const CODE_LENGTH = 4;

export const normalizeCode = (raw: string): string =>
  [...raw.toUpperCase()].filter((c) => CODE_ALPHABET.includes(c)).join('').slice(0, CODE_LENGTH);

const code = z.string().max(16).transform(normalizeCode).refine((c) => c.length === CODE_LENGTH);
/** A secret made by the client. Reusing it is what makes joining repeatable and the session recoverable. */
const token = z.string().regex(/^[0-9a-f]{32}$/);
const nickname = z
  .string()
  .max(100)
  .transform((s) => s.replace(/[\p{C}\s]+/gu, ' ').trim())
  .refine((s) => s.length > 0 && [...s].length <= NICKNAME_MAX);

export const schemas = {
  tvOpen: z.object({ token }),
  playerJoin: z.object({ code, token, nickname }),
  playerResume: z.object({ code, token }),
  playerUpdate: z.object({
    character: z.enum(CHARACTERS).optional(),
    color: z.enum(COLORS).optional(),
    ready: z.boolean().optional(),
  }),
  /** `set` ties a message to the part of the match it was meant for, so one that arrives late is dropped. */
  matchChoose: z.object({
    set: z.number().int(),
    choice: z.discriminatedUnion('type', [
      z.object({ type: z.literal('vote'), option: z.number().int() }),
      z.object({ type: z.literal('duel'), opponentId: z.string(), option: z.number().int() }),
      z.object({ type: z.literal('predict'), winnerId: z.string() }),
      z.object({ type: z.literal('freeze'), targetId: z.string() }),
      z.object({ type: z.literal('double') }),
    ]),
  }),
  matchAct: z.object({ set: z.number().int(), action: z.unknown() }),
};

/** Everything a player decides between challenges. */
export type Choice = z.infer<typeof schemas.matchChoose>['choice'];
export type PlayerUpdate = z.infer<typeof schemas.playerUpdate>;

export interface PlayerView {
  id: PlayerId;
  nickname: string;
  character: CharacterId;
  color: ColorId;
  ready: boolean;
  connected: boolean;
}

export type Phase = 'lobby' | 'match';
export type StartBlocker = 'too_few_players' | 'not_ready';

export interface VoteOption {
  challengeId: string;
  title: string;
  category: string | null;
}

/** What a power-up costs in energy. */
export const POWER_COST = { freeze: 1, double: 2 } as const;
export const MAX_ENERGY = 3;

/** A power-up used before a challenge. `targetId` is the player themselves for `double`. */
export interface PowerUse {
  type: keyof typeof POWER_COST;
  playerId: PlayerId;
  targetId: PlayerId;
}

interface Rivals {
  challengerId: PlayerId;
  opponentId: PlayerId;
}

/** Tiles changing hands on this screen, in order. `MatchView.floor` already includes them. */
interface Moves {
  moves: TileMove[];
  endsAt: number;
}
export interface TileMove {
  tile: number;
  from: PlayerId | null;
  to: PlayerId;
  /** When to show it. */
  at: number;
}

/** All times are on the server's clock; see `RoomView.now`. */
export type StageView =
  | { type: 'opening'; endsAt: number }
  | { type: 'vote'; options: VoteOption[]; votes: Record<PlayerId, number>; endsAt: number }
  | ({ type: 'intro'; howTo: string; used: PowerUse[]; endsAt: number } & VoteOption)
  /** `view` belongs to the challenge; its screen, registered under the same id, knows the shape. */
  | ({ type: 'challenge'; view: unknown } & VoteOption)
  | ({
      type: 'tiles';
      results: { playerId: PlayerId; place: number; solved: number; tiles: number; doubled: boolean }[];
    } & Moves)
  | { type: 'duelPick'; challengerId: PlayerId; opponents: PlayerId[]; options: VoteOption[]; endsAt: number }
  | ({ type: 'duelIntro'; howTo: string; predictions: Record<PlayerId, PlayerId>; endsAt: number } & Rivals & VoteOption)
  | ({
      type: 'duel';
      view: unknown;
      /** Above zero the challenger is winning; at `push` either way the duel is over. */
      bar: number;
      push: number;
    } & Rivals &
      VoteOption)
  | ({
      type: 'duelResult';
      winnerId: PlayerId | null;
      predictions: Record<PlayerId, PlayerId>;
    } & Rivals &
      Moves)
  | { type: 'finaleIntro'; used: PowerUse[]; endsAt: number }
  | { type: 'finale'; view: unknown }
  | { type: 'final'; ranking: { playerId: PlayerId; place: number; tiles: number }[] };

export interface MatchView {
  set: number;
  sets: number;
  /** Row by row; null is a free tile. */
  floor: (PlayerId | null)[];
  columns: number;
  energy: Record<PlayerId, number>;
  frozen: { playerId: PlayerId; from: number; until: number }[];
  /** Set from the finale on: everyone's step on the tower. */
  tower: { height: number; steps: Record<PlayerId, number> } | null;
  stage: StageView;
}

/** What one screen may show. The TV and each phone get their own version, without anything they should not know. */
export interface RoomView {
  code: string;
  phase: Phase;
  players: PlayerView[];
  /** The player whose phone can start the match. */
  captainId: PlayerId | null;
  startBlocker: StartBlocker | null;
  match: MatchView | null;
  /** Server time when this was sent, ms. */
  now: number;
}

export type ErrorCode =
  | 'bad_request'
  | 'room_not_found'
  | 'player_not_found'
  | 'room_full'
  | 'match_in_progress'
  | 'nickname_taken'
  | 'character_taken'
  | 'color_taken'
  | 'not_captain'
  | 'server_full'
  | StartBlocker;

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: ErrorCode };
export type Ack<T = object> = (result: Result<T>) => void;

export interface TvOpened {
  room: RoomView;
  /** Address for the QR code. */
  joinUrl: string;
}
export interface PlayerJoined {
  room: RoomView;
  playerId: PlayerId;
}

export interface ClientToServerEvents {
  'tv:open': (msg: { token: string }, ack: Ack<TvOpened>) => void;
  'player:join': (msg: { code: string; token: string; nickname: string }, ack: Ack<PlayerJoined>) => void;
  'player:resume': (msg: { code: string; token: string }, ack: Ack<PlayerJoined>) => void;
  'player:update': (msg: PlayerUpdate, ack: Ack) => void;
  'player:leave': (ack: Ack) => void;
  'match:start': (ack: Ack) => void;
  'match:end': (ack: Ack) => void;
  'match:choose': (msg: { set: number; choice: Choice }, ack: Ack) => void;
  'match:act': (msg: { set: number; action: unknown }, ack: Ack) => void;
  /** Server time in ms. Used for connection checks. */
  clock: (ack: (now: number) => void) => void;
}

export interface ServerToClientEvents {
  'room:state': (room: RoomView) => void;
  /** The same player opened the game somewhere else; this connection is closed. */
  'session:replaced': () => void;
}

export const createToken = (): string =>
  // randomUUID needs HTTPS, which a game on the home network does not have.
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
