import { expect, it } from 'vitest';
import { tapStats } from './stats.ts';

const beats = Array.from({ length: 12 }, (_, i) => 5000 + i * 1200);

it('measures a sound that comes over half a second late', () => {
  const stats = tapStats(beats.map((b, i) => b + 620 + (i % 3) * 10), beats, 1200);
  expect(stats).toEqual({ taps: 12, offsetMs: 630, spreadMs: 10 });
});

it('accepts taps slightly ahead of the beat and ignores the warm-up', () => {
  expect(tapStats([1000, 2200, ...beats.map((b) => b - 40)], beats, 1200)).toMatchObject({ taps: 12, offsetMs: -40 });
});
