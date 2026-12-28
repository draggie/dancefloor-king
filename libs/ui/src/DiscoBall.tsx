/** What Pani Kula is doing: hosting calmly, pointing at the screen, amazed, building tension or dancing. */
export type HostMood = 'calm' | 'point' | 'wow' | 'tense' | 'party';

const INK = '#10181b';
const GLINTS = [
  [44, 66, 26, 20, '#fff'],
  [108, 52, 22, 16, '#fff'],
  [130, 158, 26, 20, '#ff86cb'],
  [30, 138, 22, 18, '#ffb52e'],
  [74, 180, 26, 14, '#35dccb'],
  [150, 92, 22, 20, '#b08bff'],
  [82, 70, 20, 18, '#ffe352'],
  [140, 114, 18, 18, '#35dccb'],
  [26, 96, 18, 16, '#ff86cb'],
] as const;

/** Pani Kula, the hostess: a disco ball in sunglasses, hanging from the ceiling of the club. */
export function DiscoBall({ mood = 'calm', talking = false }: { mood?: HostMood; talking?: boolean }) {
  const open = mood === 'wow' || mood === 'party';
  return (
    <svg className="pani-kula" viewBox="0 0 200 220" aria-hidden="true" data-host={mood} data-talking={talking || undefined}>
      <defs>
        <clipPath id="ball">
          <circle cx="100" cy="124" r="80" />
        </clipPath>
        <radialGradient id="ball-light" cx="0.35" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#f2fbff" />
          <stop offset="0.45" stopColor="#8fc1d0" />
          <stop offset="1" stopColor="#31506e" />
        </radialGradient>
      </defs>
      <g className="k-swing">
        <path d="M100 -200 V46" stroke="#a9c5c4" strokeWidth="5" />
        <rect x="86" y="34" width="28" height="16" rx="4" fill="#a9c5c4" />
        <g className="k-ball">
          {(['left', 'right'] as const).map((side) => (
            <g key={side} className={`k-hand k-hand-${side}`}>
              <path d="M0 0 V-46" stroke={INK} strokeWidth="19" strokeLinecap="round" />
              <path d="M0 0 V-46" stroke="#cfe3ea" strokeWidth="9" strokeLinecap="round" />
              <circle cy="-54" r="15" fill="#fff" stroke={INK} strokeWidth="5" />
              <path d="M-5 -66 V-72 M5 -66 V-72" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            </g>
          ))}
          <g clipPath="url(#ball)">
            <rect x="20" y="44" width="160" height="160" fill="url(#ball-light)" />
            {GLINTS.map(([x, y, w, h, fill]) => (
              <rect key={`${x}-${y}`} className="k-glint" x={x} y={y} width={w} height={h} fill={fill} />
            ))}
            <g fill="none" stroke="#0f2a30" strokeWidth="2.5" opacity="0.5">
              <path d="M20 68 H180 M20 92 H180 M20 114 H180 M20 136 H180 M20 158 H180 M20 180 H180" />
              <g className="k-meridians">
                {[-26, 0, 26, 52, 78, 104, 130, 156, 182].map((x) => (
                  <path key={x} d={`M${x} 44 Q${x + (x - 100) * 0.22} 124 ${x} 204`} />
                ))}
              </g>
            </g>
          </g>
          <circle cx="100" cy="124" r="80" fill="none" stroke={INK} strokeWidth="5" />
          <g className="k-brows">
            <path d="M56 100 Q72 92 90 99 M110 99 Q128 92 144 100" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          </g>
          <path d="M50 110 H94 L89 135 Q72 144 55 135 Z M106 110 H150 L145 135 Q128 144 111 135 Z" fill={INK} />
          <path d="M92 114 Q100 108 108 114" fill="none" stroke={INK} strokeWidth="5" />
          <path d="M61 115 L73 115 L64 130 Z M117 115 L129 115 L120 130 Z" fill="#fff" opacity="0.7" />
          <g className="k-mouth">
            {mood === 'tense' && !talking ? (
              <path d="M84 164 Q100 158 116 164" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            ) : (
              <>
                <path
                  d={open ? 'M70 152 Q100 200 130 152 Z' : 'M76 154 Q100 184 124 154 Z'}
                  fill="#c8203f"
                  stroke={INK}
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
                <path d={open ? 'M78 154 H122 L118 161 H82 Z' : 'M82 155 H118 L115 160 H85 Z'} fill="#fff" />
              </>
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}
