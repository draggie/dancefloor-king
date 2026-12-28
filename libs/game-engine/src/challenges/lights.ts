import type { PlayerId } from '@krol/protocol';
import { rank, type ChallengeModule } from '../challenge.ts';

export const LIGHTS_PADS = 9;
export const LIGHTS_MS = 30_000;
/** Shows the empty floor first, so nobody misses the opening light. */
const LEAD_IN_MS = 1_500;
const SUMMARY_MS = 4_000;
/** Allowance for clocks that differ slightly between the phone and the server. */
const CLOCK_SLACK_MS = 150;
/** A tap older than this on arrival is not believed. */
const MAX_TRAVEL_MS = 1_500;

export interface Light {
  pad: number;
  from: number;
  until: number;
  trap: boolean;
}
interface Hit {
  light: number;
  reactionMs: number;
}
export interface LightsState {
  players: readonly PlayerId[];
  lights: Light[];
  stage: 'play' | 'summary' | 'over';
  endsAt: number;
  hits: Record<PlayerId, Hit[]>;
}
export interface LightsAction {
  light: number;
  /** When the finger touched the pad, on the server's clock as the phone knows it. */
  at: number;
}
export interface LightsTvView {
  stage: 'play' | 'summary';
  endsAt: number;
  scores: Record<PlayerId, number>;
}
export interface LightsPhoneView {
  stage: 'play' | 'summary';
  endsAt: number;
  /** The same for everyone; only the player's own color differs. */
  lights: Light[];
  hits: number[];
  score: number;
}

/** Lights come faster and shorter towards the end. Two are often lit at once, never on the same pad. */
export function schedule(start: number, random: () => number): Light[] {
  const lights: Light[] = [];
  let at = LEAD_IN_MS;
  while (at < LIGHTS_MS - 1_000) {
    const progress = at / LIGHTS_MS;
    const from = start + at;
    const free = Array.from({ length: LIGHTS_PADS }, (_, pad) => pad).filter((pad) =>
      lights.every((l) => l.pad !== pad || l.until + 200 <= from),
    );
    lights.push({
      pad: free[Math.floor(random() * free.length)]!,
      from: Math.round(from),
      until: Math.round(from + 1_400 - 600 * progress),
      // The first two are always safe, to show what to look for.
      trap: lights.length >= 2 && random() < 0.35,
    });
    at += 850 - 350 * progress;
  }
  return lights;
}

const scoreOf = (state: LightsState, playerId: PlayerId): number =>
  Math.max(
    0,
    (state.hits[playerId] ?? []).reduce((sum, hit) => sum + (state.lights[hit.light]!.trap ? -1 : 1), 0),
  );

export const lights: ChallengeModule<LightsState, LightsAction, LightsTvView, LightsPhoneView> = {
  id: 'lights',
  title: 'Łap światła',
  howTo: 'Dotykaj tylko pól w swoim kolorze, zanim zgasną. Trafienie w inny kolor zabiera punkt.',
  usesCategory: false,

  start: ({ players, now, random }) => ({
    players,
    lights: schedule(now, random),
    stage: 'play',
    endsAt: now + LIGHTS_MS,
    hits: {},
  }),

  parseAction(input) {
    const { light, at } = Object(input) as Partial<LightsAction>;
    return Number.isInteger(light) && Number.isFinite(at) ? { light: light!, at: at! } : null;
  },

  act(state, playerId, { light: index, at }, now) {
    const light = state.lights[index];
    const mine = state.hits[playerId] ?? [];
    if (state.stage !== 'play' || !light || mine.some((h) => h.light === index)) return state;
    const inTime = at >= light.from - CLOCK_SLACK_MS && at <= light.until + CLOCK_SLACK_MS;
    const believable = at <= now + CLOCK_SLACK_MS && at >= now - MAX_TRAVEL_MS;
    if (!inTime || !believable) return state;
    const hit = { light: index, reactionMs: Math.max(0, at - light.from) };
    return { ...state, hits: { ...state.hits, [playerId]: [...mine, hit] } };
  },

  deadline: (state) => (state.stage === 'over' ? null : state.endsAt),

  advance(state, now) {
    if (now < state.endsAt || state.stage === 'over') return state;
    return state.stage === 'play'
      ? { ...state, stage: 'summary', endsAt: now + SUMMARY_MS }
      : { ...state, stage: 'over' };
  },

  tvView: (state) => ({
    stage: state.stage === 'play' ? 'play' : 'summary',
    endsAt: state.endsAt,
    scores: Object.fromEntries(state.players.map((id) => [id, scoreOf(state, id)])),
  }),

  phoneView: (state, playerId) => ({
    stage: state.stage === 'play' ? 'play' : 'summary',
    endsAt: state.endsAt,
    lights: state.lights,
    hits: (state.hits[playerId] ?? []).map((h) => h.light),
    score: scoreOf(state, playerId),
  }),

  results: (state) =>
    rank(
      state.players.map((playerId) => {
        const score = scoreOf(state, playerId);
        const good = (state.hits[playerId] ?? []).filter((h) => !state.lights[h.light]!.trap);
        const reaction = good.reduce((sum, h) => sum + h.reactionMs, 0) / (good.length || 1);
        // Reaction time only breaks ties: it is always worth less than one point.
        return { playerId, score: score === 0 ? 0 : score - reaction / 10_000, solved: score };
      }),
    ),

  // Late enough to be busy.
  freezeFrom: (state) => state.endsAt - LIGHTS_MS * 0.6,

  duelPlays: (state, rivals) => Object.fromEntries(rivals.map((id) => [id, scoreOf(state, id)])),

  contentIds: () => [],
};
