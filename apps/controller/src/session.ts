import { createToken } from '@krol/protocol';

const params = new URLSearchParams(location.search);
/** `?gracz=2` gives a browser tab its own identity, so one computer can play several people while testing. */
const KEY = `krol.player${params.get('gracz') ?? ''}`;

export interface Session {
  token: string;
  code: string;
  nickname: string;
}

export const codeFromLink = params.get('k') ?? '';

export function loadSession(): Session {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '') as Partial<Session>;
    if (saved.token) return { token: saved.token, code: saved.code ?? '', nickname: saved.nickname ?? '' };
  } catch {
    // Nothing saved yet, or it is unreadable: start fresh.
  }
  const fresh = { token: createToken(), code: '', nickname: '' };
  saveSession(fresh);
  return fresh;
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Private browsing may refuse storage. The game still works until the page is reloaded.
  }
}
