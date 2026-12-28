import type { MatchView } from '@krol/protocol';
import { describe, expect, it } from 'vitest';
import type { ChallengeContext } from './challenge.ts';
import { lights, LIGHTS_MS } from './challenges/lights.ts';
import { goodPairs } from './challenges/order.ts';
import { quiz, QUIZ_PACE, type QuizState } from './challenges/quiz.ts';
import { riff, type RiffState } from './challenges/riff.ts';
import { applyMoves, awardTiles, countTiles, createFloor, rivalsOf, takeTiles, tilesFor, type Floor } from './floor.ts';
import { act, advanceMatch, choose, DUEL_PUSH, FREEZE_MS, matchDeadline, removeFromMatch, DEFAULT_SETS, startMatch, TOWER_HEIGHT, viewMatch, type MatchState } from './match.ts';

/** Repeatable pseudo-random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const context = (seed = 1): ChallengeContext => ({
  mode: 'group',
  players: ['a', 'b'],
  now: 0,
  category: 'swiat',
  seen: [],
  random: seeded(seed),
});
const right = (s: QuizState) => ({ round: s.round, choice: s.questions[s.round]!.correct });

describe('quiz', () => {
  const start = quiz.start(context());

  it('counts only the first answer', () => {
    const wrong = { round: 0, choice: (right(start).choice + 1) % start.questions[0]!.options.length };
    const once = quiz.act(start, 'a', wrong, 100);
    expect(quiz.act(once, 'a', right(start), 200)).toBe(once);
  });

  it('ignores late answers and answers to another question', () => {
    expect(quiz.act(start, 'a', right(start), QUIZ_PACE.group.answerMs + 1)).toBe(start);
    expect(quiz.act(start, 'a', { ...right(start), round: 1 }, 100)).toBe(start);
    expect(quiz.act(start, 'a', { round: 0, choice: 9 }, 100)).toBe(start);
  });

  it('keeps the correct answer secret until the reveal', () => {
    const answered = quiz.act(start, 'a', right(start), 100);
    expect(quiz.phoneView(answered, 'b').correct).toBeNull();
    expect(quiz.phoneView(answered, 'a').myPoints).toBeNull();
    expect(quiz.tvView(answered)).toMatchObject({ correct: null, choices: {}, answered: ['a'] });
    const locked = quiz.advance(answered, 200, ['a']);
    expect(quiz.phoneView(locked, 'b').correct).toBeNull();
    expect(quiz.tvView(locked)).toMatchObject({ correct: null, choices: { a: right(start).choice } });
    const revealed = quiz.advance(locked, locked.endsAt, ['a']);
    expect(quiz.phoneView(revealed, 'a').correct).toBe(right(start).choice);
  });

  it('moves on once everyone present has answered, without waiting for the absent', () => {
    const answered = quiz.act(start, 'a', right(start), 100);
    expect(quiz.advance(answered, 200, ['a', 'b'])).toBe(answered);
    expect(quiz.advance(answered, 200, []).stage).toBe('answer');
    expect(quiz.advance(answered, 200, ['a']).stage).toBe('suspense');
  });

  it('rewards the faster of two correct players', () => {
    let s = quiz.act(start, 'b', right(start), 1000);
    s = quiz.act(s, 'a', right(start), 9000);
    expect(quiz.results(s)).toEqual([
      { playerId: 'b', place: 1, solved: 1 },
      { playerId: 'a', place: 2, solved: 1 },
    ]);
  });

  it('prefers questions the room has not seen', () => {
    const seen = quiz.contentIds(start);
    expect(quiz.contentIds(quiz.start({ ...context(7), seen })).some((id) => seen.includes(id))).toBe(false);
  });
});

it('scores partly correct orders by pairs', () => {
  expect(goodPairs([2, 0, 1, 3], [2, 0, 1, 3])).toBe(6);
  expect(goodPairs([0, 2, 1, 3], [2, 0, 1, 3])).toBe(5);
  expect(goodPairs([3, 1, 0, 2], [2, 0, 1, 3])).toBe(0);
});

describe('lights', () => {
  const start = lights.start(context(3));
  const index = (trap: boolean) => start.lights.findIndex((l) => l.trap === trap);
  const tap = (s: typeof start, light: number, player = 'a') => {
    const at = s.lights[light]!.from + 300;
    return lights.act(s, player, { light, at }, at + 50);
  };

  it('never lights one pad twice at the same time', () => {
    start.lights.forEach((l, i) =>
      start.lights.slice(i + 1).forEach((m) => m.pad === l.pad && expect(m.from).toBeGreaterThanOrEqual(l.until)),
    );
    expect(start.lights.at(-1)!.until).toBeLessThanOrEqual(LIGHTS_MS + 1000);
  });

  it('counts a light once, takes a point for a trap and never goes below zero', () => {
    const hit = tap(start, index(false));
    expect(tap(hit, index(false))).toBe(hit);
    expect(lights.phoneView(hit, 'a').score).toBe(1);
    expect(lights.phoneView(tap(hit, index(true)), 'a').score).toBe(0);
    expect(lights.phoneView(tap(start, index(true)), 'a').score).toBe(0);
  });

  it('does not believe taps outside the light, from the future or long delayed', () => {
    const light = start.lights[0]!;
    expect(lights.act(start, 'a', { light: 0, at: light.from - 500 }, light.from)).toBe(start);
    expect(lights.act(start, 'a', { light: 0, at: light.from + 900 }, light.from)).toBe(start);
    expect(lights.act(start, 'a', { light: 0, at: light.from + 100 }, light.from + 5000)).toBe(start);
  });
});

describe('floor', () => {
  const award = (floor: Floor, awards: Parameters<typeof awardTiles>[1]) =>
    applyMoves(floor, awardTiles(floor, awards, seeded(1)));
  const first = { playerId: 'a', tiles: 3 };

  it('gives 3, 2 and 1 tiles, and none without a solved task', () => {
    const results = [1, 2, 3, 4].map((place) => ({ playerId: 'abcd'[place - 1]!, place, solved: 4 - place }));
    const awards = results.map((r) => ({ ...r, tiles: tilesFor(r) }));
    const floor = award(createFloor(['a', 'b', 'c', 'd']), awards);
    expect(['a', 'b', 'c', 'd'].map((id) => countTiles(floor, id))).toEqual([4, 3, 2, 1]);
  });

  it('takes from the leader when the floor is full, but never the last tile', () => {
    const full = [...Array<string>(18).fill('b'), 'c', 'a'];
    const floor = award(full, [first]);
    expect(['a', 'b', 'c'].map((id) => countTiles(floor, id))).toEqual([4, 15, 1]);
    const settled = [...Array<string>(19).fill('a'), 'b'];
    expect(awardTiles(settled, [first], seeded(1))).toEqual([]);
  });

  it('takes duel tiles from the border and leaves the last one', () => {
    const floor = [...Array<string>(10).fill('a'), ...Array<string>(8).fill('b'), 'c', 'c'];
    const moves = takeTiles(floor, 'a', 'b', 3, seeded(1));
    expect(countTiles(applyMoves(floor, moves), 'b')).toBe(5);
    expect(moves[0]).toMatchObject({ from: 'b', to: 'a' });
    expect(moves[0]!.tile).toBeLessThan(15);
    expect(takeTiles(floor, 'a', 'c', 3, seeded(1))).toHaveLength(1);
  });

  it('fills up a duel prize with free tiles when the loser has too few', () => {
    const moves = takeTiles(createFloor(['a', 'b']), 'a', 'b', 3, seeded(1));
    expect(moves.map((m) => m.from)).toEqual([null, null, null]);
  });

  it('finds neighbours, or the closest players when nobody touches', () => {
    const start = createFloor(['a', 'b', 'c', 'd']);
    expect(rivalsOf(start, 'a', ['b', 'c', 'd'])).toHaveLength(3);
    const touching = start.map((owner, i) => (i === 1 ? 'b' : owner));
    expect(rivalsOf(touching, 'a', ['b', 'c', 'd'])).toEqual(['b']);
  });
});

describe('riff', () => {
  const start = riff.start(context(4));
  const repeat = (s: RiffState) => riff.advance(s, s.endsAt, []);
  const playAll = (s: RiffState, player: string, at: number) =>
    s.melodies[s.round]!.reduce((state, pad, index) => riff.act(state, player, { round: s.round, index, pad }, at), s);

  it('responds only after the melody, and hides it from then on', () => {
    expect(riff.phoneView(start, 'a').notes).toHaveLength(3);
    expect(playAll(start, 'a', 100)).toBe(start);
    expect(riff.phoneView(repeat(start), 'a').notes).toEqual([]);
  });

  it('ends a try on the first wrong note and ignores repeated messages', () => {
    const open = repeat(start);
    const pad = open.melodies[0]![0]!;
    const once = riff.act(open, 'a', { round: 0, index: 0, pad }, open.startedAt + 5000);
    expect(riff.act(once, 'a', { round: 0, index: 0, pad }, open.startedAt + 5001)).toBe(once);
    const wrong = { round: 0, index: 1, pad: (open.melodies[0]![1]! + 1) % 4 };
    const spoiled = riff.act(once, 'a', wrong, open.startedAt + 5100);
    expect(riff.phoneView(spoiled, 'a').mine).toEqual({ count: 1, result: 'bad' });
    expect(riff.act(spoiled, 'a', { ...wrong, pad }, open.startedAt + 5200)).toBe(spoiled);
  });

  it('gives a duel play for the melody and one more for being first', () => {
    const open = repeat(riff.start({ ...context(4), mode: 'duel' }));
    const done = playAll(playAll(open, 'b', open.endsAt - 900), 'a', open.endsAt - 500);
    expect(riff.duelPlays!(done, ['a', 'b'])).toEqual({ a: 1, b: 2 });
    expect(riff.results(done)[0]).toMatchObject({ playerId: 'b', solved: 1 });
  });
});

describe('match', () => {
  const everyone = ['a', 'b', 'c'];
  type Stages = MatchState['stage'];
  /** Runs the match until a stage opens, with `input` acting whenever the match changes. */
  function until<T extends Stages['type']>(
    from: MatchState,
    type: T,
    input: (m: MatchState, now: number) => MatchState = (m) => m,
    seed = 5,
  ): { match: MatchState; stage: Extract<Stages, { type: T }>; now: number } {
    const random = seeded(seed);
    let match = from;
    let now = 0;
    for (let i = 0; i < 2000; i++) {
      if (i > 0 && match.stage.type === type) return { match, stage: match.stage as Extract<Stages, { type: T }>, now };
      now = Math.max(now, matchDeadline(match)!);
      match = advanceMatch(match, [...match.players], { now, random });
      match = input(match, now + 1);
    }
    throw new Error(`Never reached ${type}`);
  }
  const begin = (players = everyone, seed = 2) => startMatch(players, [], { now: 0, random: seeded(seed) });

  it('reaches the final by itself even if nobody touches a phone', () => {
    const played: string[] = [];
    let last: Stages | null = null;
    const { match } = until(begin(), 'final', (m) => {
      if (m.stage.type === 'intro' && last?.type !== 'intro') played.push(m.stage.pick.challengeId);
      last = m.stage;
      return m;
    });
    expect(played).toHaveLength(DEFAULT_SETS);
    // No challenge twice in a row.
    played.slice(1).forEach((id, i) => expect(id).not.toBe(played[i]));
    expect(viewMatch(match, null).stage).toMatchObject({ ranking: [{ place: 1 }, { place: 1 }, { place: 1 }] });
  });

  it('plays what most players voted for, and drops messages meant for another set', () => {
    const env = { now: 0, random: seeded(2) };
    let { match } = until(begin(), 'vote');
    expect(choose(match, 'a', 2, { type: 'vote', option: 1 })).toBe(match);
    for (const [id, option] of [['a', 0], ['b', 2], ['c', 2]] as const) match = choose(match, id, 1, { type: 'vote', option });
    const wanted = (viewMatch(match, null) as MatchView & { stage: { type: 'vote' } }).stage.options[2]!;
    match = advanceMatch(match, everyone, env);
    expect(viewMatch(match, null).stage).toMatchObject({ type: 'intro', ...wanted });
    match = advanceMatch(match, ['a'], { ...env, now: matchDeadline(match)! });
    expect(act(match, 'a', 2, {}, 0)).toBe(match);
    expect(act(match, 'stranger', 1, {}, 0)).toBe(match);
    expect(act(match, 'a', 1, 'garbage', 0)).toEqual(match);
  });

  it('lets one power-up per player and one freeze per target, for those who can pay', () => {
    const rich = { ...begin(), energy: { a: 3, b: 3, c: 0 } };
    const { match } = until(rich, 'intro');
    let m = choose(match, 'a', 1, { type: 'freeze', targetId: 'c' });
    expect(m.energy.a).toBe(2);
    expect(choose(m, 'a', 1, { type: 'double' })).toBe(m);
    expect(choose(m, 'b', 1, { type: 'freeze', targetId: 'c' })).toBe(m);
    expect(choose(m, 'b', 1, { type: 'freeze', targetId: 'b' })).toBe(m);
    expect(choose(m, 'c', 1, { type: 'double' })).toBe(m);
    m = choose(m, 'b', 1, { type: 'double' });
    expect(m.energy.b).toBe(1);
  });

  it('blocks a frozen phone for the freeze and no longer', () => {
    const { match, stage } = until({ ...begin(), energy: { a: 3, b: 0, c: 0 } }, 'challenge', (m) =>
      m.stage.type === 'intro' ? choose(m, 'a', 1, { type: 'freeze', targetId: 'b' }) : m,
    );
    const [frozen] = match.frozen;
    expect(frozen).toMatchObject({ playerId: 'b', until: frozen!.from + FREEZE_MS });
    // Whatever the challenge, a quiz answer is easy to make up for this check.
    const state = quiz.start({ ...context(), players: everyone, now: frozen!.from });
    const m: MatchState = { ...match, stage: { ...stage, pick: { challengeId: 'quiz', category: 'swiat' }, state } };
    expect(act(m, 'b', 1, right(state), frozen!.from + 10)).toBe(m);
    expect(act(m, 'a', 1, right(state), frozen!.from + 10)).not.toBe(m);
    expect(act(m, 'b', 1, right(state), frozen!.until)).not.toBe(m);
  });

  describe('duel', () => {
    const duelWith = (players: string[], winner: 'challengerId' | 'opponentId') => {
      const floor = createFloor(players).map((owner, i) => (owner === null && i % 5 !== 2 ? players[i % players.length]! : owner));
      return until({ ...begin(players), floor }, 'duelResult', (m, now) => {
        const { stage } = m;
        if (stage.type === 'duelPick') {
          const options = [{ challengeId: 'quiz', category: 'swiat' as const }];
          const choice = { type: 'duel', opponentId: stage.opponents[0]!, option: 0 } as const;
          return choose({ ...m, stage: { ...stage, options } }, stage.challengerId, m.set, choice);
        }
        if (stage.type === 'duelIntro') {
          return players.reduce((n, id) => choose(n, id, m.set, { type: 'predict', winnerId: stage[winner] }), m);
        }
        if (stage.type === 'duel') {
          const s = stage.state as QuizState;
          if (s.round >= s.questions.length) return m;
          return players.filter((id) => id !== stage[winner === 'challengerId' ? 'opponentId' : 'challengerId'])
            .reduce((n, id) => act(n, id, m.set, right(s), now), m);
        }
        return m;
      }, 11);
    };

    it('goes to whoever pushes the bar over, with tiles for the winner and energy for a good audience', () => {
      const { match, stage } = duelWith(everyone, 'opponentId');
      expect(stage.winnerId).toBe(stage.opponentId);
      expect(stage.moves).toHaveLength(3);
      stage.moves.forEach((m) => expect(m).toMatchObject({ from: stage.challengerId, to: stage.opponentId }));
      const fan = everyone.find((id) => id !== stage.challengerId && id !== stage.opponentId)!;
      expect(match.energy).toMatchObject({ [fan]: 2, [stage.opponentId]: 0 });
      expect(DUEL_PUSH).toBeGreaterThan(2);
    });

    it('is called by a player with the fewest tiles', () => {
      const { match, stage } = until({ ...begin(), floor: ['a', 'a', 'b', 'b', 'c', ...Array<null>(15).fill(null)] }, 'duelPick');
      const tiles = everyone.map((id) => countTiles(match.floor, id));
      expect(countTiles(match.floor, stage.challengerId)).toBe(Math.min(...tiles));
    });

    it('survives a rival leaving', () => {
      const { match, stage } = until(begin(), 'duel');
      const left = removeFromMatch(match, stage.opponentId);
      expect(until(left, 'final').match.players).toHaveLength(2);
    });
  });

  it('gives the tower to whoever climbs it first, whatever the head start', () => {
    const floor = createFloor(everyone).map((owner, i) => owner ?? (i < 12 ? 'a' : null));
    const { match, stage } = until({ ...begin(), floor }, 'finale');
    const start = Object.entries(stage.starts).sort(([, x], [, y]) => y - x);
    expect(start[0]![1]).toBe(3);
    expect(start.at(-1)![1]).toBe(0);
    const climber = start.at(-1)![0];
    const { match: end } = until(match, 'final', (m, now) => {
      const s = m.stage.type === 'finale' ? m.stage.state : null;
      return s && s.round < s.questions.length ? act(m, climber, DEFAULT_SETS, right(s), now) : m;
    });
    expect(end.tower![climber]).toBe(TOWER_HEIGHT);
    expect(viewMatch(end, null).stage).toMatchObject({ ranking: [{ playerId: climber, place: 1 }, {}, {}] });
  });
});
