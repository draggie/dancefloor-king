import type { MatchView, StageView } from '@krol/protocol';
import { describe, expect, it } from 'vitest';
import type { ChallengeContext } from './challenge.ts';
import { lights, LIGHTS_MS } from './challenges/lights.ts';
import { goodPairs } from './challenges/order.ts';
import { quiz, QUIZ_ANSWER_MS, type QuizState } from './challenges/quiz.ts';
import { awardTiles, countTiles, createFloor } from './floor.ts';
import { act, advanceMatch, matchDeadline, SETS, startMatch, viewMatch, vote, type MatchState } from './match.ts';

/** Repeatable pseudo-random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const context = (seed = 1): ChallengeContext => ({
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
    expect(quiz.act(start, 'a', right(start), QUIZ_ANSWER_MS + 1)).toBe(start);
    expect(quiz.act(start, 'a', { ...right(start), round: 1 }, 100)).toBe(start);
    expect(quiz.act(start, 'a', { round: 0, choice: 9 }, 100)).toBe(start);
  });

  it('keeps the correct answer secret until the reveal', () => {
    const answered = quiz.act(start, 'a', right(start), 100);
    expect(quiz.phoneView(answered, 'b').correct).toBeNull();
    expect(quiz.phoneView(answered, 'a').myPoints).toBeNull();
    expect(quiz.tvView(answered)).toMatchObject({ correct: null, choices: {}, answered: ['a'] });
    const revealed = quiz.advance(answered, 200, ['a']);
    expect(quiz.phoneView(revealed, 'a').correct).toBe(right(start).choice);
  });

  it('moves on once everyone present has answered, without waiting for the absent', () => {
    const answered = quiz.act(start, 'a', right(start), 100);
    expect(quiz.advance(answered, 200, ['a', 'b'])).toBe(answered);
    expect(quiz.advance(answered, 200, []).stage).toBe('answer');
    expect(quiz.advance(answered, 200, ['a']).stage).toBe('reveal');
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
  const first = { playerId: 'a', place: 1, solved: 3 };

  it('gives 3, 2 and 1 tiles, and none without a solved task', () => {
    const results = [first, { playerId: 'b', place: 2, solved: 1 }, { playerId: 'c', place: 3, solved: 1 }, { playerId: 'd', place: 4, solved: 0 }];
    const floor = awardTiles(createFloor(['a', 'b', 'c', 'd']), results, seeded(1));
    expect(['a', 'b', 'c', 'd'].map((id) => countTiles(floor, id))).toEqual([4, 3, 2, 1]);
  });

  it('takes from the leader when the floor is full, but never the last tile', () => {
    const full = [...Array<string>(18).fill('b'), 'c', 'a'];
    const floor = awardTiles(full, [first], seeded(1));
    expect(['a', 'b', 'c'].map((id) => countTiles(floor, id))).toEqual([4, 15, 1]);
    const settled = [...Array<string>(19).fill('a'), 'b'];
    expect(awardTiles(settled, [first], seeded(1))).toEqual(settled);
  });
});

describe('match', () => {
  it('reaches the final by itself even if nobody touches a phone', () => {
    const random = seeded(5);
    let match = startMatch(['a', 'b', 'c'], [], { now: 0, random });
    const played: string[] = [];
    let stage: StageView['type'] | null = null;
    for (let i = 0; i < 200 && match.stage.type !== 'final'; i++) {
      match = advanceMatch(match, ['a', 'b', 'c'], { now: matchDeadline(match)!, random });
      if (match.stage.type !== stage && match.stage.type === 'intro') played.push(match.stage.pick.challengeId);
      stage = match.stage.type;
    }
    expect(match.stage.type).toBe('final');
    expect(played).toHaveLength(SETS);
    // No challenge twice in a row.
    played.slice(1).forEach((id, i) => expect(id).not.toBe(played[i]));
    expect(viewMatch(match, null).stage).toMatchObject({ ranking: [{ place: 1 }, { place: 1 }, { place: 1 }] });
  });

  it('plays what most players voted for, and drops messages meant for another set', () => {
    const env = { now: 0, random: seeded(2) };
    let match: MatchState = startMatch(['a', 'b', 'c'], [], env);
    expect(vote(match, 'a', 2, 1)).toBe(match);
    match = [['a', 0], ['b', 2], ['c', 2]].reduce((m, [id, o]) => vote(m, id as string, 1, o as number), match);
    const wanted = (viewMatch(match, null) as MatchView & { stage: { type: 'vote' } }).stage.options[2]!;
    match = advanceMatch(match, ['a', 'b', 'c'], env);
    expect(viewMatch(match, null).stage).toMatchObject({ type: 'intro', ...wanted });
    match = advanceMatch(match, ['a'], { ...env, now: matchDeadline(match)! });
    expect(act(match, 'a', 2, {}, 0)).toBe(match);
    expect(act(match, 'stranger', 1, {}, 0)).toBe(match);
    expect(act(match, 'a', 1, 'garbage', 0)).toBe(match);
  });
});
