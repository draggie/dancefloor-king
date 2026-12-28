import {
  createToken,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type TvOpened,
} from '@krol/protocol';
import { resetClock, syncClock } from '@krol/ui';
import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

const TOKEN_KEY = 'krol.tv-token';
const ACK_MS = 4_000;
const RETRY_MS = 2_000;

function tvToken(): string {
  const saved = localStorage.getItem(TOKEN_KEY);
  if (saved) return saved;
  const token = createToken();
  localStorage.setItem(TOKEN_KEY, token);
  return token;
}

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({ autoConnect: false, reconnectionDelayMax: 3_000 });

export const startMatch = () => socket.timeout(ACK_MS).emit('match:start', () => {});
export const endMatch = () => socket.timeout(ACK_MS).emit('match:end', () => {});

/** Keeps the TV attached to its room through reloads, network loss and the app being suspended. */
export function useRoom() {
  const [opened, setOpened] = useState<TvOpened | null>(null);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;

    const open = () => {
      clearTimeout(retry);
      resetClock();
      socket.timeout(ACK_MS).emit('tv:open', { token: tvToken() }, (error, result) => {
        if (error || !result.ok) {
          retry = setTimeout(() => socket.connected && open(), RETRY_MS);
          return;
        }
        syncClock(result.room.now);
        setOpened(result);
        setOnline(true);
      });
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (!socket.connected) return void socket.connect();
      // After a suspension the socket can look alive while the server has long given up on it.
      socket.timeout(1_500).emit('clock', (error) => {
        if (error) socket.disconnect().connect();
      });
    };

    socket.on('connect', open);
    socket.on('disconnect', () => setOnline(false));
    socket.on('room:state', (room) => {
      syncClock(room.now);
      setOpened((current) => current && { ...current, room });
    });
    document.addEventListener('visibilitychange', onVisible);
    socket.connect();

    return () => {
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisible);
      socket.off();
      socket.disconnect();
    };
  }, []);

  return { opened, online };
}
