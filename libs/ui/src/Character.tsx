import type { CharacterId, ColorId } from '@krol/protocol';
import type { ReactNode } from 'react';
import { colorVar } from './names.ts';

const INK = '#10181b';
const line = { stroke: INK, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const thin = { ...line, strokeWidth: 3.5 } as const;

/** What a character feels right now. It changes the face, the arms and the way it moves. */
export type Mood = 'idle' | 'dance' | 'think' | 'ready' | 'happy' | 'sad' | 'shocked' | 'frozen';
type Face = 'calm' | 'joy' | 'sorrow' | 'awe';
const FACES: Record<Mood, Face> = {
  idle: 'calm',
  dance: 'calm',
  think: 'calm',
  ready: 'joy',
  happy: 'joy',
  sad: 'sorrow',
  shocked: 'awe',
  frozen: 'awe',
};

const Eyes = ({ x = 20, y = 84, r = 6, face, at }: { x?: number; y?: number; r?: number; face: Face; at?: number[] }) => (
  <g className="c-eyes">
    {(at ?? [100 - x, 100 + x]).map((cx, i) => {
      const inner = i === 0 ? 1 : -1;
      if (face === 'joy') {
        const w = Math.max(9, r * 1.2);
        return <path key={cx} d={`M${cx - w} ${y + 4} Q${cx} ${y - w} ${cx + w} ${y + 4}`} fill="none" {...line} strokeWidth="5.5" />;
      }
      if (face === 'awe') {
        const size = Math.max(11, r * 1.25);
        return (
          <g key={cx}>
            <circle cx={cx} cy={y} r={size} fill="#fff" {...thin} />
            <circle cx={cx} cy={y} r={size * 0.36} fill={INK} />
          </g>
        );
      }
      return (
        <g key={cx}>
          <circle cx={cx} cy={y} r={r} fill={INK} />
          <circle cx={cx + r * 0.3} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
          {face === 'sorrow' && (
            <>
              <path d={`M${cx - 10 * inner} ${y - r - 3} L${cx + 9 * inner} ${y - r - 12}`} fill="none" {...line} />
              {i === 1 && <path className="c-tear" d={`M${cx + 5} ${y + r + 2} q-6 10 0 14 q7 -3 0 -14`} fill="#7fd4ff" stroke={INK} strokeWidth="2" />}
            </>
          )}
        </g>
      );
    })}
  </g>
);
const Mouth = ({ y = 112, w = 12, face }: { y?: number; w?: number; face: Face }) => {
  if (face === 'joy') return <path d={`M${100 - w - 2} ${y - 1} Q100 ${y + w * 2.1} ${100 + w + 2} ${y - 1} Z`} fill="#c8343f" {...thin} />;
  if (face === 'sorrow') return <path d={`M${100 - w} ${y + w * 0.7} Q100 ${y - w * 0.6} ${100 + w} ${y + w * 0.7}`} fill="none" {...thin} />;
  if (face === 'awe') return <ellipse cx="100" cy={y + 5} rx={w * 0.6} ry={w * 0.75} fill="#5a1520" {...thin} />;
  return <path d={`M${100 - w} ${y} Q100 ${y + w} ${100 + w} ${y}`} fill="none" {...thin} />;
};

/** Heads sit in the top of a 200 x 200 box, above shoulders in the player's color. */
const HEADS: Record<CharacterId, (face: Face) => ReactNode> = {
  bear: (face) => (
    <>
      {[56, 144].map((x) => (
        <g key={x}>
          <circle cx={x} cy="44" r="20" fill="#93603c" {...line} />
          <circle cx={x} cy="44" r="9" fill="#d8a878" />
        </g>
      ))}
      <ellipse cx="100" cy="84" rx="58" ry="52" fill="#93603c" {...line} />
      <ellipse cx="100" cy="106" rx="27" ry="21" fill="#e6c298" />
      <ellipse cx="100" cy="96" rx="11" ry="8" fill={INK} />
      <Eyes face={face} x={27} y={78} />
      <Mouth face={face} y={110} w={11} />
    </>
  ),
  fox: (face) => (
    <>
      <path d="M46 76 L42 14 L88 44 Z" fill="#f0762b" {...line} />
      <path d="M154 76 L158 14 L112 44 Z" fill="#f0762b" {...line} />
      <path d="M53 52 L51 30 L68 42 Z M147 52 L149 30 L132 42 Z" fill={INK} />
      <path d="M38 74 Q48 36 100 36 Q152 36 162 74 Q146 112 100 140 Q54 112 38 74 Z" fill="#f0762b" {...line} />
      <path d="M44 82 Q76 78 100 112 Q124 78 156 82 Q140 112 100 137 Q60 112 44 82 Z" fill="#fff4e4" />
      <Eyes face={face} x={27} y={76} />
      <ellipse cx="100" cy="119" rx="10" ry="8" fill={INK} />
      <Mouth face={face} y={130} w={8} />
    </>
  ),
  owl: (face) => (
    <>
      <path d="M46 26 L78 42 Q100 34 122 42 L154 26 Q164 60 158 92 Q148 136 100 138 Q52 136 42 92 Q36 60 46 26 Z" fill="#8a7bb5" {...line} />
      <circle cx="74" cy="80" r="26" fill="#fff4e4" {...line} />
      <circle cx="126" cy="80" r="26" fill="#fff4e4" {...line} />
      <Eyes face={face} x={24} y={80} r={12} />
      {face !== 'calm' && face !== 'sorrow' && <path d="M92 104 L108 104 L100 128 Z" fill="#c8343f" {...thin} />}
      <path d="M90 96 L110 96 L100 116 Z" fill="#ffb52e" {...thin} />
    </>
  ),
  frog: (face) => (
    <>
      <circle cx="62" cy="48" r="24" fill="#5cbf4a" {...line} />
      <circle cx="138" cy="48" r="24" fill="#5cbf4a" {...line} />
      <ellipse cx="100" cy="92" rx="66" ry="46" fill="#5cbf4a" {...line} />
      <path d="M48 58 Q62 74 82 60 M152 58 Q138 74 118 60" fill="none" stroke="#5cbf4a" strokeWidth="14" />
      <circle cx="62" cy="46" r="15" fill="#fff" />
      <circle cx="138" cy="46" r="15" fill="#fff" />
      <Eyes face={face} x={38} y={47} r={8} />
      {face === 'joy' ? (
        <path d="M52 96 Q100 148 148 96 Z" fill="#c8343f" {...line} />
      ) : face === 'awe' ? (
        <ellipse cx="100" cy="112" rx="18" ry="14" fill="#5a1520" {...line} />
      ) : (
        <path d={face === 'sorrow' ? 'M62 118 Q100 92 138 118' : 'M54 98 Q100 134 146 98'} fill="none" {...line} />
      )}
      <circle cx="92" cy="80" r="2.5" fill={INK} />
      <circle cx="108" cy="80" r="2.5" fill={INK} />
    </>
  ),
  cat: (face) => (
    <>
      <path d="M48 74 L48 16 L88 42 Z" fill="#5d6b78" {...line} />
      <path d="M152 74 L152 16 L112 42 Z" fill="#5d6b78" {...line} />
      <path d="M57 50 L57 32 L70 41 Z M143 50 L143 32 L130 41 Z" fill="#ffb3c7" />
      <ellipse cx="100" cy="86" rx="58" ry="50" fill="#5d6b78" {...line} />
      <path d="M100 38 V56 M84 40 V52 M116 40 V52" fill="none" {...thin} />
      {face === 'calm' || face === 'sorrow' ? (
        <g className="c-eyes">
          {[74, 126].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="82" rx="14" ry="13" fill="#d8f06a" />
              <ellipse cx={x} cy="82" rx="4.5" ry="12" fill={INK} />
            </g>
          ))}
          {face === 'sorrow' && <path d="M58 72 L88 62 M142 72 L112 62" fill="none" {...line} />}
        </g>
      ) : (
        <Eyes face={face} x={26} y={82} r={10} />
      )}
      <path d="M92 100 H108 L100 109 Z" fill="#ffb3c7" />
      {face === 'calm' ? (
        <path d="M100 109 Q92 122 82 114 M100 109 Q108 122 118 114" fill="none" {...thin} />
      ) : (
        <Mouth face={face} y={114} w={11} />
      )}
      <path d="M56 100 L26 94 M56 108 L28 114 M144 100 L174 94 M144 108 L172 114" fill="none" {...thin} />
    </>
  ),
  beaver: (face) => (
    <>
      <circle cx="52" cy="54" r="15" fill="#6b4630" {...line} />
      <circle cx="148" cy="54" r="15" fill="#6b4630" {...line} />
      <path d="M44 80 Q46 34 100 34 Q154 34 156 80 Q164 134 100 134 Q36 134 44 80 Z" fill="#6b4630" {...line} />
      {face === 'joy' && <path d="M74 116 Q100 150 126 116 Z" fill="#c8343f" {...thin} />}
      <path d="M88 112 H112 V136 Q100 141 88 136 Z" fill="#fff8e8" {...thin} />
      <path d="M100 114 V136" {...thin} />
      <ellipse cx="80" cy="104" rx="23" ry="17" fill="#c99a6d" />
      <ellipse cx="120" cy="104" rx="23" ry="17" fill="#c99a6d" />
      <ellipse cx="100" cy="90" rx="14" ry="10" fill={INK} />
      <Eyes face={face} x={28} y={74} />
    </>
  ),
  goose: (face) => (
    <>
      <path d="M72 170 V72 Q72 28 106 28 Q142 28 142 68 Q142 92 124 104 V170 Z" fill="#fbfbf4" {...line} />
      {face === 'joy' || face === 'awe' ? (
        <>
          <path d="M132 78 Q156 84 172 100 Q150 106 130 90 Z" fill="#e0701a" {...line} />
          <path d="M134 58 Q170 48 186 62 Q170 80 134 78 Z" fill="#ff9320" {...line} />
        </>
      ) : (
        <>
          <path d="M134 62 Q170 58 184 76 Q172 90 132 88 Z" fill="#ff9320" {...line} />
          <path d={face === 'sorrow' ? 'M136 77 Q160 70 178 80' : 'M136 77 Q160 80 178 76'} fill="none" {...thin} />
        </>
      )}
      <Eyes face={face} at={[114]} y={62} r={7} />
      <path d="M100 28 Q92 8 78 14 M108 27 Q108 8 96 4" fill="none" {...line} />
    </>
  ),
  hedgehog: (face) => (
    <>
      <path
        d="M100 8 L114 26 L136 14 L142 36 L166 34 L162 58 L184 66 L170 86 L184 106 L160 112 L158 134 L100 138 L42 134 L40 112 L16 106 L30 86 L16 66 L38 58 L34 34 L58 36 L64 14 L86 26 Z"
        fill="#5a4a42"
        {...line}
      />
      <path d="M52 88 Q52 52 82 58 Q100 40 118 58 Q148 52 148 88 Q146 132 100 134 Q54 132 52 88 Z" fill="#f0cfa2" {...thin} />
      <Eyes face={face} x={24} y={86} r={7} />
      <circle cx="100" cy="102" r="10" fill={INK} />
      <Mouth face={face} y={115} w={10} />
    </>
  ),
};

/** Instruments are drawn around 0,0 and placed in front of the shoulders. */
const INSTRUMENTS: Record<CharacterId, ReactNode> = {
  bear: (
    <g transform="rotate(18)">
      <path d="M0 -8 V-62" {...line} strokeWidth="9" />
      <path d="M0 -20 Q22 -20 18 -2 Q12 6 22 16 Q26 42 0 42 Q-26 42 -22 16 Q-12 6 -18 -2 Q-22 -20 0 -20 Z" fill="#c4672c" {...line} />
      <path d="M-3 -40 V30 M3 -40 V30" stroke="#ffe9c4" strokeWidth="1.8" />
    </g>
  ),
  fox: (
    <>
      <path d="M-20 -46 L-8 -48 L2 14 Q6 28 16 18 L16 -4 L36 -10 L34 22 Q26 46 4 42 Q-10 38 -12 20 Z" fill="#ffc93c" {...line} />
      <path d="M-20 -46 L-34 -40" {...line} strokeWidth="7" />
      <circle cx="-7" cy="-18" r="4" fill={INK} />
      <circle cx="-4" cy="0" r="4" fill={INK} />
    </>
  ),
  owl: (
    <>
      <ellipse cx="-13" cy="4" rx="13" ry="36" transform="rotate(-14 -13 4)" fill="#ffd65c" {...line} />
      <ellipse cx="17" cy="4" rx="13" ry="36" transform="rotate(14 17 4)" fill="#ffc93c" {...line} />
      <circle cx="17" cy="4" r="5" fill={INK} />
    </>
  ),
  frog: (
    <>
      <circle r="33" fill="#c4672c" {...line} />
      <circle r="23" fill="#fff4e4" {...thin} />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} r="5.5" cx="0" cy="-28" transform={`rotate(${a})`} fill="#ffd65c" stroke={INK} strokeWidth="2.5" />
      ))}
    </>
  ),
  cat: (
    <g transform="rotate(-10)">
      <rect x="-46" y="-18" width="92" height="38" rx="6" fill="#fff8e8" {...line} />
      <path d="M-28 -16 V18 M-10 -16 V18 M8 -16 V18 M26 -16 V18" {...thin} strokeWidth="2.5" />
      <path d="M-33 -18 H-23 V2 H-33 Z M-15 -18 H-5 V2 H-15 Z M21 -18 H31 V2 H21 Z" fill={INK} />
    </g>
  ),
  beaver: (
    <>
      <path d="M-34 -10 V24 Q0 42 34 24 V-10 Z" fill="#e2483d" {...line} />
      <ellipse cy="-10" rx="34" ry="13" fill="#fff8e8" {...line} />
      <path d="M-40 -44 L-8 -14 M36 -48 L10 -14" stroke="#ffd9a0" strokeWidth="7" strokeLinecap="round" />
    </>
  ),
  goose: (
    <g transform="rotate(-16)">
      <path d="M-14 -10 V-24 M-2 -10 V-24 M10 -10 V-24" {...line} strokeWidth="7" />
      <rect x="-26" y="-12" width="48" height="30" rx="14" fill="#ffc93c" {...line} />
      <rect x="-13" y="-1" width="22" height="8" rx="4" fill={INK} />
      <path d="M-50 -7 H18 Q34 -10 42 -32 V26 Q34 5 18 3 H-50 Z" fill="#ffc93c" {...line} />
    </g>
  ),
  hedgehog: (
    <g transform="rotate(38)">
      <path d="M0 -8 V-60" {...line} strokeWidth="10" />
      <path d="M0 -20 Q20 -24 17 -4 Q14 4 22 12 Q28 38 0 38 Q-28 38 -22 12 Q-14 4 -17 -4 Q-20 -24 0 -20 Z" fill="#35c6e8" {...line} />
      <circle cy="6" r="7" fill={INK} />
      <path d="M-10 25 H10" {...thin} />
    </g>
  ),
};

const FUR: Record<CharacterId, string> = {
  bear: '#93603c',
  fox: '#f0762b',
  owl: '#8a7bb5',
  frog: '#5cbf4a',
  cat: '#5d6b78',
  beaver: '#6b4630',
  goose: '#fbfbf4',
  hedgehog: '#f0cfa2',
};

/** Drawn pointing up; styles swing it down behind the body when there is nothing to cheer. */
const Arm = ({ side, fur, sleeve }: { side: 'left' | 'right'; fur: string; sleeve: string }) => (
  <g className={`c-arm c-arm-${side}`}>
    <path d="M0 0 L0 -62" stroke={INK} strokeWidth="29" strokeLinecap="round" />
    <path d="M0 0 L0 -62" stroke={fur} strokeWidth="19" strokeLinecap="round" />
    <path d="M0 0 L0 -34" stroke={INK} strokeWidth="29" />
    <path d="M0 0 L0 -30" stroke={sleeve} strokeWidth="20" />
    <circle cy="-70" r="15" fill={fur} {...line} />
  </g>
);

interface CharacterProps {
  id: CharacterId;
  color: ColorId;
  label?: string;
  mood?: Mood;
}

export function Character({ id, color, label, mood = 'idle' }: CharacterProps) {
  const face = FACES[mood];
  const head = <g className="c-head">{HEADS[id](face)}</g>;
  const arm = { fur: FUR[id], sleeve: colorVar(color) };
  return (
    <svg className="character" viewBox="0 0 200 200" data-mood={mood} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g className="c-all">
        {/* Feet hang below the box, so only figures that are not cropped have them. */}
        {[68, 132].map((x) => (
          <g key={x}>
            <path d={`M${x} 190 V226`} stroke={INK} strokeWidth="29" strokeLinecap="round" />
            <path d={`M${x} 190 V226`} stroke={FUR[id]} strokeWidth="19" strokeLinecap="round" />
            <ellipse cx={x + (x < 100 ? -5 : 5)} cy="232" rx="21" ry="11" fill={FUR[id]} {...line} />
          </g>
        ))}
        <Arm side="left" {...arm} />
        <Arm side="right" {...arm} />
        {/* The goose's neck goes into its shirt; other heads rest on their shoulders. */}
        {id === 'goose' && head}
        <path d="M22 204 Q22 134 100 134 Q178 134 178 204 Z" fill={colorVar(color)} {...line} />
        {id !== 'goose' && head}
        <g transform="translate(140 160) scale(0.82)">
          <g className="c-instrument">{INSTRUMENTS[id]}</g>
        </g>
      </g>
      {mood === 'frozen' && (
        <g className="c-ice">
          <path d="M14 200 L8 60 L48 12 L120 4 L184 34 L194 120 L186 200 Z" fill="#bfeaff" opacity="0.55" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
          <path d="M30 70 L58 34 M40 100 L92 34 M160 150 L180 122" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity="0.85" />
        </g>
      )}
    </svg>
  );
}
