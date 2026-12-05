export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#46B8FF" />
          <stop offset="100%" stopColor="#237FEA" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="8" fill="#0B1220" stroke="#1E2D44" />
      <path d="M16 6.5 L24.5 25.5 H20.4 L16 15.6 L11.6 25.5 H7.5 Z" fill="none" stroke="url(#logo-g)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M13.2 21.5 H18.8" stroke="#46B8FF" strokeOpacity="0.6" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
