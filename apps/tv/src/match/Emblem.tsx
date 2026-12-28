import type { ReactNode } from 'react';

const INK = '#10181b';
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const PICTURES: Record<string, ReactNode> = {
  quiz: (
    <>
      <path className="e-wobble" d="M22 30 H98 Q108 30 108 40 V78 Q108 88 98 88 H64 L44 108 V88 H22 Q12 88 12 78 V40 Q12 30 22 30 Z" fill="#ffe352" {...line} />
      <path d="M48 50 Q48 40 60 40 Q73 40 73 51 Q73 59 61 63 V68" fill="none" {...line} strokeWidth="8" />
      <circle cx="61" cy="79" r="5" fill={INK} />
    </>
  ),
  order: ['#ff5f52', '#ffb52e', '#6bdc5c', '#5aa5ff'].map((fill, i) => (
    <g key={fill} className="e-step" style={{ animationDelay: `${i * 0.12}s` }}>
      <rect x={12 + i * 25} y={82 - i * 20} width="22" height={26 + i * 20} rx="5" fill={fill} {...line} />
    </g>
  )),
  riff: ['#ff5f52', '#ffe352', '#35dccb', '#b08bff'].map((fill, i) => (
    <rect key={fill} className="e-pad" style={{ animationDelay: `calc(var(--beat) * ${[0, 1, 3, 2][i]!})` }} x={14 + (i % 2) * 48} y={14 + Math.floor(i / 2) * 48} width="42" height="42" rx="9" fill={fill} {...line} />
  )),
  lights: (
    <>
      <path className="e-pad" d="M60 58 L16 112 H104 Z" fill="#ffe352" opacity="0.8" />
      <path d="M40 18 H80 L88 56 Q60 72 32 56 Z" fill="#ff86cb" {...line} />
      <ellipse cx="60" cy="57" rx="27" ry="8" fill="#fff" {...line} />
      <path d="M60 18 V6" {...line} />
    </>
  ),
};

/** A picture of a challenge, for votes and title cards. */
export function Emblem({ id }: { id: string }) {
  return (
    <svg className="emblem" viewBox="0 0 120 120" aria-hidden="true">
      {PICTURES[id]}
    </svg>
  );
}
