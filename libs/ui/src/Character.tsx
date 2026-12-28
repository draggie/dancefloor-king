import type { CharacterId, ColorId } from '@krol/protocol';
import type { ReactNode } from 'react';
import { colorVar } from './names.ts';

const INK = '#10181b';
const line = { stroke: INK, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const thin = { ...line, strokeWidth: 3.5 } as const;

const Eyes = ({ x = 20, y = 84, r = 6 }) => (
  <>
    {[100 - x, 100 + x].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy={y} r={r} fill={INK} />
        <circle cx={cx + r * 0.3} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
      </g>
    ))}
  </>
);
const Smile = ({ y = 112, w = 12 }) => (
  <path d={`M${100 - w} ${y} Q100 ${y + w} ${100 + w} ${y}`} fill="none" {...thin} />
);

/** Heads sit in the top of a 200 x 200 box, above shoulders in the player's color. */
const HEADS: Record<CharacterId, ReactNode> = {
  bear: (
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
      <Eyes x={27} y={78} />
      <Smile y={110} w={11} />
    </>
  ),
  fox: (
    <>
      <path d="M46 76 L42 14 L88 44 Z" fill="#f0762b" {...line} />
      <path d="M154 76 L158 14 L112 44 Z" fill="#f0762b" {...line} />
      <path d="M53 52 L51 30 L68 42 Z M147 52 L149 30 L132 42 Z" fill={INK} />
      <path d="M38 74 Q48 36 100 36 Q152 36 162 74 Q146 112 100 140 Q54 112 38 74 Z" fill="#f0762b" {...line} />
      <path d="M44 82 Q76 78 100 112 Q124 78 156 82 Q140 112 100 137 Q60 112 44 82 Z" fill="#fff4e4" />
      <Eyes x={27} y={76} />
      <ellipse cx="100" cy="127" rx="10" ry="8" fill={INK} />
    </>
  ),
  owl: (
    <>
      <path d="M46 26 L78 42 Q100 34 122 42 L154 26 Q164 60 158 92 Q148 136 100 138 Q52 136 42 92 Q36 60 46 26 Z" fill="#8a7bb5" {...line} />
      <circle cx="74" cy="80" r="26" fill="#fff4e4" {...line} />
      <circle cx="126" cy="80" r="26" fill="#fff4e4" {...line} />
      <Eyes x={24} y={80} r={12} />
      <path d="M90 96 L110 96 L100 116 Z" fill="#ffb52e" {...thin} />
    </>
  ),
  frog: (
    <>
      <circle cx="62" cy="48" r="24" fill="#5cbf4a" {...line} />
      <circle cx="138" cy="48" r="24" fill="#5cbf4a" {...line} />
      <ellipse cx="100" cy="92" rx="66" ry="46" fill="#5cbf4a" {...line} />
      <path d="M48 58 Q62 74 82 60 M152 58 Q138 74 118 60" fill="none" stroke="#5cbf4a" strokeWidth="14" />
      <circle cx="62" cy="46" r="15" fill="#fff" />
      <circle cx="138" cy="46" r="15" fill="#fff" />
      <Eyes x={38} y={47} r={8} />
      <path d="M54 98 Q100 134 146 98" fill="none" {...line} />
      <circle cx="92" cy="80" r="2.5" fill={INK} />
      <circle cx="108" cy="80" r="2.5" fill={INK} />
    </>
  ),
  cat: (
    <>
      <path d="M48 74 L48 16 L88 42 Z" fill="#5d6b78" {...line} />
      <path d="M152 74 L152 16 L112 42 Z" fill="#5d6b78" {...line} />
      <path d="M57 50 L57 32 L70 41 Z M143 50 L143 32 L130 41 Z" fill="#ffb3c7" />
      <ellipse cx="100" cy="86" rx="58" ry="50" fill="#5d6b78" {...line} />
      <path d="M100 38 V56 M84 40 V52 M116 40 V52" fill="none" {...thin} />
      {[74, 126].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="82" rx="14" ry="13" fill="#d8f06a" />
          <ellipse cx={x} cy="82" rx="4.5" ry="12" fill={INK} />
        </g>
      ))}
      <path d="M92 100 H108 L100 109 Z" fill="#ffb3c7" />
      <path d="M100 109 Q92 122 82 114 M100 109 Q108 122 118 114" fill="none" {...thin} />
      <path d="M56 100 L26 94 M56 108 L28 114 M144 100 L174 94 M144 108 L172 114" fill="none" {...thin} />
    </>
  ),
  beaver: (
    <>
      <circle cx="52" cy="54" r="15" fill="#6b4630" {...line} />
      <circle cx="148" cy="54" r="15" fill="#6b4630" {...line} />
      <path d="M44 80 Q46 34 100 34 Q154 34 156 80 Q164 134 100 134 Q36 134 44 80 Z" fill="#6b4630" {...line} />
      <path d="M88 112 H112 V136 Q100 141 88 136 Z" fill="#fff8e8" {...thin} />
      <path d="M100 114 V136" {...thin} />
      <ellipse cx="80" cy="104" rx="23" ry="17" fill="#c99a6d" />
      <ellipse cx="120" cy="104" rx="23" ry="17" fill="#c99a6d" />
      <ellipse cx="100" cy="90" rx="14" ry="10" fill={INK} />
      <Eyes x={28} y={74} />
    </>
  ),
  goose: (
    <>
      <path d="M72 170 V72 Q72 28 106 28 Q142 28 142 68 Q142 92 124 104 V170 Z" fill="#fbfbf4" {...line} />
      <path d="M134 62 Q170 58 184 76 Q172 90 132 88 Z" fill="#ff9320" {...line} />
      <path d="M136 77 Q160 80 178 76" fill="none" {...thin} />
      <circle cx="114" cy="62" r="7" fill={INK} />
      <circle cx="116" cy="60" r="2.4" fill="#fff" />
      <path d="M100 28 Q92 8 78 14 M108 27 Q108 8 96 4" fill="none" {...line} />
    </>
  ),
  hedgehog: (
    <>
      <path
        d="M100 8 L114 26 L136 14 L142 36 L166 34 L162 58 L184 66 L170 86 L184 106 L160 112 L158 134 L100 138 L42 134 L40 112 L16 106 L30 86 L16 66 L38 58 L34 34 L58 36 L64 14 L86 26 Z"
        fill="#5a4a42"
        {...line}
      />
      <path d="M52 88 Q52 52 82 58 Q100 40 118 58 Q148 52 148 88 Q146 132 100 134 Q54 132 52 88 Z" fill="#f0cfa2" {...thin} />
      <Eyes x={24} y={86} r={7} />
      <circle cx="100" cy="102" r="10" fill={INK} />
      <Smile y={115} w={10} />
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

export function Character({ id, color, label }: { id: CharacterId; color: ColorId; label?: string }) {
  return (
    <svg viewBox="0 0 200 200" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {/* The goose's neck goes into its shirt; other heads rest on their shoulders. */}
      {id === 'goose' && HEADS[id]}
      <path d="M22 200 Q22 134 100 134 Q178 134 178 200 Z" fill={colorVar(color)} {...line} />
      {id !== 'goose' && HEADS[id]}
      <g transform="translate(140 160) scale(0.82)">{INSTRUMENTS[id]}</g>
    </svg>
  );
}
