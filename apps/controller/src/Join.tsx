import { CODE_LENGTH, NICKNAME_MAX, normalizeCode } from '@krol/protocol';
import { useState } from 'react';
import type { Game } from './useGame.ts';

export function Join({ game, message }: { game: Game; message: string | null }) {
  const [code, setCode] = useState(game.initialCode);
  const [nickname, setNickname] = useState(game.initialNickname);
  const complete = code.length === CODE_LENGTH && nickname.trim() !== '';

  return (
    <form
      className="join"
      onSubmit={(e) => {
        e.preventDefault();
        if (complete) game.join(code, nickname);
      }}
    >
      <h1 className="logo">
        Król <span>Parkietu</span>
      </h1>
      <label>
        Kod z telewizora
        <input
          className="code-input"
          value={code}
          onChange={(e) => setCode(normalizeCode(e.target.value))}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
        />
      </label>
      <label>
        Twój pseudonim
        <input
          value={nickname}
          onChange={(e) => setNickname([...e.target.value].slice(0, NICKNAME_MAX).join(''))}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
      </label>
      <p className="message" role="alert">
        {message}
      </p>
      <button type="submit" className="primary" disabled={!complete || !game.online}>
        Wchodzę
      </button>
    </form>
  );
}
