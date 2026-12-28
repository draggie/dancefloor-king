import {
  normalizeCode,
  type Ack,
  type Choice,
  type ClientToServerEvents,
  type ErrorCode,
  type PlayerId,
  type PlayerJoined,
  type PlayerUpdate,
  type RoomView,
  type ServerToClientEvents,
} from '@krol/protocol';
import { resetClock, syncClock } from '@krol/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { codeFromLink, loadSession, saveSession } from './session.ts';

export type Failure = ErrorCode | 'no_connection';
type Stage = 'connecting' | 'join' | 'room' | 'replaced';

const ACK_MS = 4_000;
const RETRY_MS = 2_000;

/** Code from a scanned link, until this phone enters some room. */
let linkedCode = normalizeCode(codeFromLink);

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({ autoConnect: false, reconnectionDelayMax: 3_000 });

export function useGame() {
  const session = useRef(loadSession());
  const [stage, setStage] = useState<Stage>('connecting');
  const [online, setOnline] = useState(false);
  const [room, setRoom] = useState<RoomView | null>(null);
  const [playerId, setPlayerId] = useState<PlayerId | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

  const enter = useCallback((joined: PlayerJoined) => {
    session.current = { ...session.current, code: joined.room.code };
    saveSession(session.current);
    linkedCode = '';
    // A reload must return here even if the phone arrived with a link to another room.
    const url = new URL(location.href);
    url.searchParams.set('k', joined.room.code);
    history.replaceState(null, '', url);
    syncClock(joined.room.now);
    setRoom(joined.room);
    setPlayerId(joined.playerId);
    setFailure(null);
    setStage('room');
  }, []);

  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;

    const resume = () => {
      clearTimeout(retry);
      resetClock();
      const { code, token } = session.current;
      // A freshly scanned code wins over the room this phone was in before.
      if (!code || (linkedCode && linkedCode !== code)) {
        setOnline(true);
        setStage('join');
        return;
      }
      socket.timeout(ACK_MS).emit('player:resume', { code, token }, (error, result) => {
        if (error) {
          retry = setTimeout(() => socket.connected && resume(), RETRY_MS);
          return;
        }
        setOnline(true);
        if (result.ok) return enter(result);
        if (result.error === 'room_not_found') session.current = { ...session.current, code: '' };
        setRoom(null);
        setStage('join');
      });
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !socket.active) return;
      if (!socket.connected) return void socket.connect();
      // A phone that was locked often holds a dead connection without knowing it.
      socket.timeout(1_500).emit('clock', (error) => {
        if (error) socket.disconnect().connect();
      });
    };

    socket.on('connect', resume);
    socket.on('disconnect', () => setOnline(false));
    socket.on('room:state', (next) => {
      syncClock(next.now);
      setRoom(next);
    });
    socket.on('session:replaced', () => setStage('replaced'));
    document.addEventListener('visibilitychange', onVisible);
    socket.connect();
    return () => {
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisible);
      socket.off();
      socket.disconnect();
    };
  }, [enter]);

  /** Shows a refusal or a lost answer until the next attempt. */
  const answer = useCallback(
    <T extends object>(onOk?: (value: T) => void) =>
      (error: Error | null, result: Parameters<Ack<T>>[0]) => {
        if (error) setFailure('no_connection');
        else if (!result.ok) setFailure(result.error);
        else {
          setFailure(null);
          onOk?.(result);
        }
      },
    [],
  );

  return {
    stage,
    online,
    room,
    me: room?.players.find((p) => p.id === playerId) ?? null,
    failure,
    initialCode: linkedCode || session.current.code,
    initialNickname: session.current.nickname,
    join: (code: string, nickname: string) => {
      session.current = { ...session.current, nickname };
      saveSession(session.current);
      socket.timeout(ACK_MS).emit('player:join', { code, nickname, token: session.current.token }, answer(enter));
    },
    update: (changes: PlayerUpdate) => socket.timeout(ACK_MS).emit('player:update', changes, answer()),
    leave: () =>
      socket.timeout(ACK_MS).emit(
        'player:leave',
        answer(() => {
          session.current = { ...session.current, code: '' };
          saveSession(session.current);
          setRoom(null);
          setStage('join');
        }),
      ),
    start: () => socket.timeout(ACK_MS).emit('match:start', answer()),
    choose: (set: number, choice: Choice) => socket.timeout(ACK_MS).emit('match:choose', { set, choice }, answer()),
    act: (set: number, action: unknown) => socket.timeout(ACK_MS).emit('match:act', { set, action }, answer()),
    end: () => socket.timeout(ACK_MS).emit('match:end', answer()),
    takeOver: () => {
      setStage('connecting');
      socket.connect();
    },
  };
}

export type Game = ReturnType<typeof useGame>;
