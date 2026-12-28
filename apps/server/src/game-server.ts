import type { Server as HttpServer } from 'node:http';
import type { Actor, RoomEvent } from '@krol/game-engine';
import {
  schemas,
  type Ack,
  type ClientToServerEvents,
  type ErrorCode,
  type PlayerId,
  type PlayerJoined,
  type Result,
  type ServerToClientEvents,
  type TvOpened,
} from '@krol/protocol';
import { Server, type Socket } from 'socket.io';
import type { z } from 'zod';
import { RoomStore, type Room } from './rooms.ts';

/** What a connection is, once it has introduced itself. */
type Session = { role: 'tv'; room: Room } | { role: 'player'; room: Room; playerId: PlayerId };
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, { session?: Session }>;

const SWEEP_MS = 10_000;
const fail = (error: ErrorCode) => ({ ok: false, error }) as const;

export interface GameServerOptions {
  /** Address for the QR code, given the address the TV itself used. */
  joinUrl: (code: string, tvOrigin: string | undefined) => string;
  now?: () => number;
}

export function createGameServer(http: HttpServer, { joinUrl, now = Date.now }: GameServerOptions) {
  const store = new RoomStore();
  const io = new Server<ClientToServerEvents, ServerToClientEvents, object, { session?: Session }>(http, {
    // A phone that locks its screen just goes silent, so check often enough for the TV to show it.
    pingInterval: 5_000,
    pingTimeout: 7_000,
    maxHttpBufferSize: 20_000,
  });

  const broadcast = (room: Room) => io.to(room.state.code).emit('room:state', room.view);

  /** Validates a message before the handler sees it, and always answers exactly once. */
  const receive =
    <S extends z.ZodType, T extends object>(schema: S, handle: (msg: z.output<S>) => Result<T>) =>
    (raw: unknown, ack: Ack<T>) => {
      if (typeof ack !== 'function') return;
      const parsed = schema.safeParse(raw);
      ack(parsed.success ? handle(parsed.data) : fail('bad_request'));
    };

  const detach = (socket: GameSocket) => {
    const { session } = socket.data;
    if (!session) return;
    socket.data.session = undefined;
    const { room } = session;
    void socket.leave(room.state.code);
    if (session.role === 'tv') {
      room.screens.delete(socket.id);
      room.touch(now());
    } else if (room.disconnect(session.playerId, socket.id, now())) broadcast(room);
  };

  const attachPlayer = (socket: GameSocket, room: Room, playerId: PlayerId) => {
    const current = socket.data.session;
    if (current && (current.role !== 'player' || current.playerId !== playerId)) detach(socket);
    const replaced = room.connect(playerId, socket.id);
    const old = replaced ? io.sockets.sockets.get(replaced) : undefined;
    if (old) {
      old.emit('session:replaced');
      old.disconnect(true);
    }
    socket.data.session = { role: 'player', room, playerId };
    void socket.join(room.state.code);
    broadcast(room);
    return { ok: true as const, room: room.view, playerId };
  };

  io.on('connection', (socket: GameSocket) => {
    const change = (event: (session: Session, by: Actor) => RoomEvent | null, ack: Ack) => {
      if (typeof ack !== 'function') return;
      const { session } = socket.data;
      if (!session) return ack(fail('player_not_found'));
      const by: Actor = session.role === 'tv' ? { type: 'tv' } : { type: 'player', id: session.playerId };
      const next = event(session, by);
      const error = next ? session.room.apply(next) : 'bad_request';
      if (error) return ack(fail(error));
      broadcast(session.room);
      ack({ ok: true });
    };

    socket.on(
      'tv:open',
      receive(schemas.tvOpen, ({ token }): Result<TvOpened> => {
        const room = store.open(token, now());
        if (!room) return fail('server_full');
        if (socket.data.session?.room !== room) detach(socket);
        socket.data.session = { role: 'tv', room };
        room.screens.add(socket.id);
        void socket.join(room.state.code);
        return { ok: true, room: room.view, joinUrl: joinUrl(room.state.code, socket.handshake.headers.host) };
      }),
    );

    socket.on(
      'player:join',
      receive(schemas.playerJoin, ({ code, token, nickname }): Result<PlayerJoined> => {
        const room = store.get(code);
        if (!room) return fail('room_not_found');
        const joined = room.join(token, nickname);
        return 'error' in joined ? fail(joined.error) : attachPlayer(socket, room, joined.playerId);
      }),
    );

    socket.on(
      'player:resume',
      receive(schemas.playerResume, ({ code, token }): Result<PlayerJoined> => {
        const room = store.get(code);
        if (!room) return fail('room_not_found');
        const playerId = room.playersByToken.get(token);
        return playerId ? attachPlayer(socket, room, playerId) : fail('player_not_found');
      }),
    );

    socket.on('player:update', (raw, ack) => {
      const parsed = schemas.playerUpdate.safeParse(raw);
      change(
        (session) =>
          parsed.success && session.role === 'player'
            ? { type: 'update', playerId: session.playerId, changes: parsed.data }
            : null,
        ack,
      );
    });

    socket.on('player:leave', (ack) => {
      const { session } = socket.data;
      if (session?.role === 'player') {
        session.room.leave(session.playerId, now());
        detach(socket);
        broadcast(session.room);
      }
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('match:start', (ack) => change((_, by) => ({ type: 'start', by }), ack));
    socket.on('match:end', (ack) => change((_, by) => ({ type: 'end', by }), ack));
    socket.on('clock', (ack) => {
      if (typeof ack === 'function') ack(now());
    });
    socket.on('disconnect', () => detach(socket));
  });

  const sweeper = setInterval(() => store.sweep(now()).forEach(broadcast), SWEEP_MS);
  sweeper.unref();

  return {
    io,
    close: async () => {
      clearInterval(sweeper);
      await io.close();
    },
  };
}
