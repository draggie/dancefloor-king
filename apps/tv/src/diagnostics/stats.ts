export const percentile = (values: number[], p: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? NaN;
};

export const round = (value: number, digits = 1): number => Number(value.toFixed(digits));

export interface FrameStats {
  fps: number;
  medianMs: number;
  p95Ms: number;
  maxMs: number;
  /** Share of frames that took over 20 ms, i.e. visibly late on a 60 Hz screen. */
  latePercent: number;
}

/** Runs `onFrame` on every animation frame for `ms` and measures how evenly the frames came. */
export function measureFrames(ms: number, onFrame: (elapsed: number) => void): Promise<FrameStats> {
  return new Promise((resolve) => {
    const deltas: number[] = [];
    let start = 0;
    let previous = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      else deltas.push(now - previous);
      previous = now;
      onFrame(now - start);
      if (now - start < ms) return void requestAnimationFrame(tick);
      const steady = deltas.slice(10); // The first frames include setup.
      const total = steady.reduce((a, b) => a + b, 0);
      resolve({
        fps: round((steady.length * 1000) / total),
        medianMs: round(percentile(steady, 0.5)),
        p95Ms: round(percentile(steady, 0.95)),
        maxMs: round(percentile(steady, 1)),
        latePercent: round((steady.filter((d) => d > 20).length * 100) / steady.length),
      });
    };
    requestAnimationFrame(tick);
  });
}

export interface TapStats {
  taps: number;
  /** Median delay from the beat to the tap. */
  offsetMs: number;
  /** Half the taps fall within this distance of the median. */
  spreadMs: number;
}

const EARLIEST_MS = -300;

/**
 * Matches taps to beats. The window reaches much further after a beat than before it, because the TV may play a
 * sound over half a second late, while nobody taps long before a regular beat.
 */
export function tapStats(taps: number[], beats: number[], intervalMs: number): TapStats {
  const offsets = taps.flatMap((tap) => {
    const offset = beats.map((beat) => tap - beat).find((d) => d >= EARLIEST_MS && d < EARLIEST_MS + intervalMs);
    return offset === undefined ? [] : [offset];
  });
  const offsetMs = percentile(offsets, 0.5);
  return {
    taps: offsets.length,
    offsetMs: round(offsetMs, 0),
    spreadMs: round(percentile(offsets.map((o) => Math.abs(o - offsetMs)), 0.5), 0),
  };
}
