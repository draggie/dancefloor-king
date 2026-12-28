/** Pani Kula, the hostess. */
export function DiscoBall() {
  return (
    <svg viewBox="0 0 200 220" aria-hidden="true">
      <defs>
        <clipPath id="ball">
          <circle cx="100" cy="124" r="80" />
        </clipPath>
      </defs>
      <path d="M100 0 V46" stroke="#a9c5c4" strokeWidth="5" />
      <rect x="86" y="34" width="28" height="16" rx="4" fill="#a9c5c4" />
      <g clipPath="url(#ball)">
        <rect x="20" y="44" width="160" height="160" fill="#7fa9b5" />
        <path d="M20 44 H100 V204 H20 Z" fill="#9cc4cc" />
        <path d="M44 66 H74 V90 H44 Z M108 52 H128 V68 H108 Z" fill="#fff" opacity="0.85" />
        <path d="M130 156 H156 V178 H130 Z" fill="#ff86cb" />
        <path d="M30 138 H50 V158 H30 Z" fill="#ffb52e" />
        <path d="M74 176 H100 V194 H74 Z M148 92 H172 V112 H148 Z" fill="#35dccb" />
        <g fill="none" stroke="#0f2a30" strokeWidth="2.5" opacity="0.55">
          <path d="M20 68 H180 M20 92 H180 M20 114 H180 M20 136 H180 M20 158 H180 M20 180 H180" />
          <ellipse cx="100" cy="124" rx="26" ry="80" />
          <ellipse cx="100" cy="124" rx="52" ry="80" />
          <path d="M100 44 V204" />
        </g>
      </g>
      <circle cx="100" cy="124" r="80" fill="none" stroke="#10181b" strokeWidth="5" />
      <path d="M52 112 H92 L88 134 Q72 142 56 134 Z M108 112 H148 L144 134 Q128 142 112 134 Z" fill="#10181b" />
      <path d="M92 116 Q100 110 108 116" fill="none" stroke="#10181b" strokeWidth="5" />
      <path d="M62 117 L72 117 L64 130 Z M118 117 L128 117 L120 130 Z" fill="#fff" opacity="0.6" />
      <path d="M76 156 Q100 184 124 156 Z" fill="#e2483d" stroke="#10181b" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
