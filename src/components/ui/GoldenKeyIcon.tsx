import { forwardRef, useId } from 'react'

interface Props {
  className?: string
  /** Muted iron look for broken keys. */
  muted?: boolean
  title?: string
}

/** Antique golden key, drawn horizontally (bow on the inline-start side in LTR). */
export const GoldenKeyIcon = forwardRef<SVGSVGElement, Props>(function GoldenKeyIcon({ className, muted = false, title }, ref) {
  const uid = useId().replace(/:/g, '')
  const g = `kg-${uid}`
  const light = muted ? '#8b8f99' : '#fff1bf'
  const mid = muted ? '#5d616b' : '#d4af37'
  const dark = muted ? '#33363d' : '#8a6814'
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 48" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.5" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      {/* bow */}
      <path
        fill={`url(#${g})`}
        fillRule="evenodd"
        stroke={dark}
        strokeWidth="0.8"
        d="M22 6 a18 18 0 1 1 0 36 a18 18 0 1 1 0 -36 Z
           M22 13 c3 0 4 3 4 5 c2 0 5 1 5 4 v4 c0 3 -3 4 -5 4 c0 2 -1 5 -4 5 s-4 -3 -4 -5 c-2 0 -5 -1 -5 -4 v-4 c0 -3 3 -4 5 -4 c0 -2 1 -5 4 -5 Z"
      />
      <circle cx="22" cy="24" r="2.6" fill={dark} opacity="0.7" />
      {/* collar */}
      <rect x="39" y="17" width="5" height="14" rx="1.5" fill={`url(#${g})`} stroke={dark} strokeWidth="0.6" />
      <rect x="46" y="18.5" width="4" height="11" rx="1.2" fill={`url(#${g})`} stroke={dark} strokeWidth="0.6" />
      {/* shaft */}
      <rect x="49" y="21" width="70" height="6" rx="2" fill={`url(#${g})`} stroke={dark} strokeWidth="0.6" />
      {/* bit */}
      <path d="M94 26 h24 v16 h-5 v-6 h-4 v8 h-5 v-8 h-4 v5 h-6 Z" fill={`url(#${g})`} stroke={dark} strokeWidth="0.6" strokeLinejoin="round" />
      <path d="M52 22.6 h64" stroke="#fff" strokeOpacity={muted ? 0.15 : 0.45} strokeWidth="1" />
    </svg>
  )
})
