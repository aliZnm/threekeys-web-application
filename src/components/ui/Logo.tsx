import { Link } from 'react-router'

export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="tk-logo-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1bf" />
          <stop offset="0.5" stopColor="#d4af37" />
          <stop offset="1" stopColor="#8a6814" />
        </linearGradient>
      </defs>
      <path d="M5 22 V16 Q5 7 20 6.5 Q35 7 35 16 V22 Z" fill="none" stroke="url(#tk-logo-g)" strokeWidth="2.2" />
      <rect x="4" y="21" width="32" height="13" rx="2.5" fill="none" stroke="url(#tk-logo-g)" strokeWidth="2.2" />
      {[12, 20, 28].map((x) => (
        <g key={x} fill="url(#tk-logo-g)">
          <circle cx={x} cy="25.4" r="2" />
          <rect x={x - 0.8} y="26.5" width="1.6" height="4.6" rx="0.6" />
        </g>
      ))}
    </svg>
  )
}

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="group inline-flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label="ThreeKeys">
      <LogoMark className="h-8 w-8 transition-transform duration-300 group-hover:-rotate-6" />
      <span className="hidden font-display text-2xl font-semibold tracking-wide text-gold-light min-[360px]:inline" dir="ltr">
        Three<span className="text-gold">Keys</span>
      </span>
    </Link>
  )
}
