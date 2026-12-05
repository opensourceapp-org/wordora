export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id="wordora-bg" x1="48" y1="32" x2="464" y2="480" gradientUnits="userSpaceOnUse">
          <stop stopColor="#62D3FF" />
          <stop offset="0.46" stopColor="#1D6FBA" />
          <stop offset="1" stopColor="#4338CA" />
        </linearGradient>
        <linearGradient id="wordora-w" x1="154" y1="144" x2="358" y2="380" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#DDF7FF" />
          <stop offset="1" stopColor="#78CFFF" />
        </linearGradient>
        <filter id="wordora-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="10" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#wordora-bg)" />
      <circle cx="420" cy="92" r="86" fill="#FFFFFF" opacity="0.08" />
      <path d="M68 176h376M68 256h376M68 336h376M176 68v376M256 68v376M336 68v376" fill="none" stroke="#FFFFFF" strokeOpacity="0.055" strokeWidth="8" />
      <rect x="112" y="112" width="288" height="288" rx="72" fill="#081A35" fillOpacity="0.18" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="8" />
      <path d="M136 168l52 176h52l42-112 42 112h52l52-176h-68l-24 112-54-112-54 112-24-112z" fill="url(#wordora-w)" filter="url(#wordora-glow)" />
      <path d="M136 168h68l44 112" fill="none" stroke="#FFFFFF" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" opacity="0.32" />
    </svg>
  )
}
