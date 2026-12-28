import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createToken, type ClientToServerEvents, type RoomView, type ServerToClientEvents } from '@krol/protocol';
import { io, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGameServer } from './game-server.ts';
import { EMPTY_ROOM_MS, LOBBY_GRACE_MS, RoomStore } from './rooms.ts';

type Client = Socket<ServerToClientEvents, ClientToServerEvents> & { room?: RoomView };
let http: Server;
let game: ReturnType<typeof createGameServer>;
let clients: Client[];

beforeEach(async () => {
  http = createServer();
  game = createGameServer(http, { joinUrl: (code) => `http://test/?k=${code}` });
  clients = [];
  await new Promise<void>((resolve) => http.listen(0, resolve));
});
afterEach(async () => {
  clients.forEach((c) => c.disconnect());
  await game.close();
});

function client(): Client {
  const socket: Client = io(`http://localhost:${(http.address() as AddressInfo).port}`, { forceNew: true });
  socket.on('room:state', (room) => (socket.room = room));
  clients.push(socket);
  return socket;
}
async function openTv(token = createToken()) {
  const tv = client();
  const opened = await tv.emitWithAck('tv:open', { token });
  if (!opened.ok) throw new Error(opened.error);
  tv.room = opened.room;
  return { tv, token, code: opened.room.code };
}
async function join(code: string, nickname: string, token = createToken()) {
  const phone = client();
  const joined = await phone.emitWithAck('player:join', { code, token, nickname });
  if (!joined.ok) throw new Error(joined.error);
  return { phone, token, playerId: joined.playerId };
}

describe('sessions', () => {
  it('returns the same room to a TV that reloads', async () => {
    const first = await openTv();
    first.tv.disconnect();
    expect((await openTv(first.token)).code).toBe(first.code);
  });

  it('accepts a code typed carelessly', async () => {
    const { code } = await openTv();
    await expect(join(` ${code.toLowerCase()} `, 'Ola')).resolves.toBeTruthy();
  });

  it('does not duplicate a player whose join is sent twice', async () => {
    const { tv, code } = await openTv();
    const { phone, token } = await join(code, 'Ola');
    await phone.emitWithAck('player:join', { code, token, nickname: 'Ola' });
    await vi.waitFor(() => expect(tv.room?.players).toHaveLength(1));
  });

  it('restores a player with the look they chose', async () => {
    const { tv, code } = await openTv();
    const { phone, token, playerId } = await join(code, 'Ola');
    await phone.emitWithAck('player:update', { character: 'goose', color: 'pink' });
    phone.disconnect();
    await vi.waitFor(() => expect(tv.room?.players[0]?.connected).toBe(false));

    const back = await client().emitWithAck('player:resume', { code, token });
    expect(back).toMatchObject({ ok: true, playerId });
    await vi.waitFor(() =>
      expect(tv.room?.players).toMatchObject([{ character: 'goose', color: 'pink', connected: true }]),
    );
  });

  it('keeps the player online when a second tab replaces the first', async () => {
    const { tv, code } = await openTv();
    const { phone, token } = await join(code, 'Ola');
    const replaced = vi.fn();
    phone.on('session:replaced', replaced);
    await client().emitWithAck('player:resume', { code, token });
    await vi.waitFor(() => expect(phone.connected).toBe(false));
    expect(replaced).toHaveBeenCalledOnce();
    await new Promise((r) => setTimeout(r, 50));
    expect(tv.room?.players).toMatchObject([{ connected: true }]);
  });

  it('forgets a player who leaves on purpose', async () => {
    const { tv, code } = await openTv();
    const { phone, token } = await join(code, 'Ola');
    await phone.emitWithAck('player:leave');
    await vi.waitFor(() => expect(tv.room?.players).toHaveLength(0));
    expect(await phone.emitWithAck('player:resume', { code, token })).toEqual({ ok: false, error: 'player_not_found' });
  });
});

describe('untrusted input', () => {
  it('rejects malformed messages without dropping the connection', async () => {
    const { code } = await openTv();
    const phone = client();
    const bad = [null, {}, { code, token: 'x', nickname: 'Ola' }, { code, token: createToken(), nickname: '  \u200b ' }];
    for (const msg of bad) {
      expect(await phone.emitWithAck('player:join', msg as never)).toEqual({ ok: false, error: 'bad_request' });
    }
    phone.emit('player:join', {} as never, undefined as never);
    phone.emit('match:start', 'not a function' as never);
    expect(await phone.emitWithAck('clock')).toBeTypeOf('number');
  });

  it('does not let a stranger start a match, nor leak tokens', async () => {
    const { tv, code } = await openTv();
    const { phone, token } = await join(code, 'Ola');
    expect((await client().emitWithAck('match:start')).ok).toBe(false);
    await phone.emitWithAck('player:update', { ready: true });
    await vi.waitFor(() => expect(tv.room?.players[0]?.ready).toBe(true));
    expect(JSON.stringify(tv.room)).not.toContain(token);
  });
});

it('starts a match and returns to the lobby', async () => {
  const { tv, code } = await openTv();
  const [a, b] = [await join(code, 'Ola'), await join(code, 'Jan')];
  expect(await a.phone.emitWithAck('match:start')).toEqual({ ok: false, error: 'not_ready' });
  await a.phone.emitWithAck('player:update', { ready: true });
  await b.phone.emitWithAck('player:update', { ready: true });
  expect(await b.phone.emitWithAck('match:start')).toEqual({ ok: false, error: 'not_captain' });
  expect(await a.phone.emitWithAck('match:start')).toEqual({ ok: true });
  await vi.waitFor(() => expect(tv.room?.phase).toBe('match'));
  await tv.emitWithAck('match:end');
  await vi.waitFor(() => expect(b.phone.room?.phase).toBe('lobby'));
});

describe('cleanup', () => {
  it('frees a lobby place after the grace period, not before', () => {
    const room = new RoomStore().open(createToken(), 0)!;
    const joined = room.join('token', 'Ola', 0);
    if ('error' in joined) throw new Error(joined.error);
    room.connect(joined.playerId, 'socket', 0);
    room.disconnect(joined.playerId, 'socket', 1000);
    expect(room.sweep(1000 + LOBBY_GRACE_MS - 1)).toBe(false);
    expect(room.sweep(1000 + LOBBY_GRACE_MS)).toBe(true);
    expect(room.state.players).toHaveLength(0);
  });

  it('drops a room only when it has been empty for long', () => {
    const store = new RoomStore();
    const room = store.open(createToken(), 0)!;
    room.screens.add('tv');
    store.sweep(EMPTY_ROOM_MS * 2);
    expect(store.get(room.state.code)).toBe(room);
    room.screens.clear();
    room.touch(EMPTY_ROOM_MS * 2);
    store.sweep(EMPTY_ROOM_MS * 3 - 1);
    expect(store.get(room.state.code)).toBe(room);
    store.sweep(EMPTY_ROOM_MS * 3);
    expect(store.get(room.state.code)).toBeUndefined();
  });
});
