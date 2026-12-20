import { forwardRef, useId } from 'react'
import { CHEST_PALETTES } from '../../lib/palettes'
import type { ChestStyle } from '../../types'

export type ChestVisualState = 'closed' | 'unopened' | 'opened' | 'solved' | 'failed'

interface Props {
  style?: ChestStyle
  state?: ChestVisualState
  className?: string
  /** Accessible label; omit for decorative use. */
  label?: string
  /** Use only inline attributes (no CSS classes) so the SVG can be rasterised. */
  staticRender?: boolean
}

/**
 * A hand-built vector treasure chest. Used for lightweight previews, the
 * WebGL fallback and share-card artwork. Purely presentational.
 */
export const ChestIllustration = forwardRef<SVGSVGElement, Props>(function ChestIllustration(
  { style = 'classic', state = 'closed', className, label, staticRender = false },
  ref,
) {
  const uid = useId().replace(/:/g, '')
  const p = CHEST_PALETTES[style]
  const open = state === 'opened' || state === 'solved' || state === 'failed'
  const dark = state === 'failed'
  const glowing = state === 'unopened' || state === 'solved' || state === 'opened'
  const id = (n: string) => `${n}-${uid}`

  const strapXs = [58, 168]
  const rivets = (x: number, ys: number[]) => ys.map((y) => <circle key={`${x}-${y}`} cx={x + 7} cy={y} r={2.2} fill={p.metalLight} opacity={0.9} />)

  return (
    <svg
      ref={ref}
      viewBox="0 0 240 230"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      width={staticRender ? 240 : undefined}
      height={staticRender ? 230 : undefined}
    >
      <defs>
        <linearGradient id={id('wood')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.woodLight} />
          <stop offset="1" stopColor={p.woodDark} />
        </linearGradient>
        <linearGradient id={id('lid')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.woodLight} />
          <stop offset="0.55" stopColor={p.woodLight} stopOpacity="0.92" />
          <stop offset="1" stopColor={p.woodDark} />
        </linearGradient>
        <linearGradient id={id('metal')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.metalLight} />
          <stop offset="0.45" stopColor={p.metal} />
          <stop offset="1" stopColor={p.metalDark} />
        </linearGradient>
        <linearGradient id={id('inner')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.woodDark} />
          <stop offset="1" stopColor={p.plank} />
        </linearGradient>
        <radialGradient id={id('glow')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={p.glow} stopOpacity={state === 'solved' ? 0.95 : 0.7} />
          <stop offset="0.5" stopColor={p.glow} stopOpacity="0.25" />
          <stop offset="1" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('mouth')} cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor={dark ? '#1b1b22' : '#fff6d6'} />
          <stop offset="0.35" stopColor={dark ? '#101015' : p.glow} />
          <stop offset="1" stopColor={p.interior} />
        </radialGradient>
        <clipPath id={id('bodyClip')}>
          <rect x="32" y="112" width="176" height="86" rx="6" />
        </clipPath>
        <clipPath id={id('lidClip')}>
          <path d="M32 112 V86 Q32 44 120 42 Q208 44 208 86 V112 Z" />
        </clipPath>
        <filter id={id('dim')}>
          <feColorMatrix type="saturate" values="0.25" />
          <feComponentTransfer>
            <feFuncR type="linear" slope="0.55" />
            <feFuncG type="linear" slope="0.55" />
            <feFuncB type="linear" slope="0.62" />
          </feComponentTransfer>
        </filter>
      </defs>

      <g filter={dark ? `url(#${id('dim')})` : undefined}>
      {/* ground shadow */}
      <ellipse cx="120" cy="212" rx="92" ry="9" fill="#000" opacity="0.45" />

      {/* halo */}
      {glowing && !dark && (
        <ellipse cx="120" cy={open ? 92 : 120} rx={open ? 110 : 116} ry={open ? 92 : 96} fill={`url(#${id('glow')})`} opacity={open ? 1 : 0.55} />
      )}

      {/* open lid (seen from the inside, tilted back) */}
      {open && (
        <g>
          <path d="M40 110 L52 36 Q120 20 188 36 L200 110 Z" fill={`url(#${id('inner')})`} stroke={p.plank} strokeWidth="2" />
          <path d="M40 110 L52 36 Q120 20 188 36 L200 110" fill="none" stroke={`url(#${id('metal')})`} strokeWidth="6" strokeLinejoin="round" />
          {[70, 170].map((x) => (
            <path key={x} d={`M${x - 6} 108 L${x - 3} 33 L${x + 7} 31 L${x + 8} 108 Z`} fill={`url(#${id('metal')})`} opacity="0.85" />
          ))}
          {/* interior mouth */}
          <path d="M36 112 Q120 96 204 112 L204 120 Q120 106 36 120 Z" fill={`url(#${id('mouth')})`} />
          <ellipse cx="120" cy="113" rx="84" ry="8" fill={`url(#${id('mouth')})`} />
          {!dark && (
            <g opacity={state === 'solved' ? 1 : 0.85}>
              <path d="M84 110 L66 30 L96 104 Z" fill={p.glow} opacity="0.18" />
              <path d="M110 108 L104 10 L124 106 Z" fill={p.glow} opacity="0.22" />
              <path d="M140 108 L170 24 L152 106 Z" fill={p.glow} opacity="0.18" />
              {[
                [88, 72, 2.4],
                [132, 58, 1.8],
                [112, 40, 2.8],
                [150, 84, 2],
                [76, 50, 1.6],
                [160, 46, 2.2],
              ].map(([cx, cy, r]) => (
                <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={p.metalLight} opacity="0.9" />
              ))}
            </g>
          )}
        </g>
      )}

      {/* body */}
      <rect x="32" y="112" width="176" height="86" rx="6" fill={`url(#${id('wood')})`} stroke={p.plank} strokeWidth="2" />
      <g clipPath={`url(#${id('bodyClip')})`} stroke={p.plank} strokeWidth="1.6" opacity="0.7">
        <line x1="32" y1="141" x2="208" y2="141" />
        <line x1="32" y1="170" x2="208" y2="170" />
        <path d="M44 126 q20 -3 40 0 M120 156 q22 3 44 0 M60 184 q18 -2 36 0" fill="none" opacity="0.5" />
      </g>

      {/* closed lid */}
      {!open && (
        <g>
          <path d="M32 112 V86 Q32 44 120 42 Q208 44 208 86 V112 Z" fill={`url(#${id('lid')})`} stroke={p.plank} strokeWidth="2" />
          <g clipPath={`url(#${id('lidClip')})`} stroke={p.plank} strokeWidth="1.5" opacity="0.6" fill="none">
            <path d="M32 74 Q120 58 208 74" />
            <path d="M32 96 Q120 84 208 96" />
          </g>
          <path d="M40 80 Q46 54 120 50" fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="5" strokeLinecap="round" />
          <g clipPath={`url(#${id('lidClip')})`}>
            {strapXs.map((x) => (
              <rect key={x} x={x} y="36" width="14" height="80" fill={`url(#${id('metal')})`} />
            ))}
          </g>
          <path d="M32 112 V86 Q32 44 120 42 Q208 44 208 86 V112" fill="none" stroke={`url(#${id('metal')})`} strokeWidth="4" />
          {strapXs.map((x) => rivets(x, [64, 86]))}
        </g>
      )}

      {/* body straps, rims and corners */}
      {strapXs.map((x) => (
        <g key={x}>
          <rect x={x} y="112" width="14" height="86" fill={`url(#${id('metal')})`} />
          {rivets(x, [128, 156, 184])}
        </g>
      ))}
      <rect x="27" y="106" width="186" height="11" rx="3" fill={`url(#${id('metal')})`} stroke={p.metalDark} strokeWidth="1" />
      <rect x="27" y="192" width="186" height="9" rx="3" fill={`url(#${id('metal')})`} stroke={p.metalDark} strokeWidth="1" />
      {[
        'M27 117 h16 v6 h-10 v12 h-6 Z',
        'M213 117 h-16 v6 h10 v12 h6 Z',
        'M27 192 h16 v-6 h-10 v-12 h-6 Z',
        'M213 192 h-16 v-6 h10 v-12 h6 Z',
      ].map((d) => (
        <path key={d} d={d} fill={`url(#${id('metal')})`} stroke={p.metalDark} strokeWidth="0.8" />
      ))}

      {/* front lock / medallion */}
      {state === 'solved' ? (
        <g>
          <circle cx="120" cy="136" r="19" fill={`url(#${id('metal')})`} stroke={p.metalDark} strokeWidth="1.5" />
          <circle cx="120" cy="136" r="14" fill="none" stroke={p.metalLight} strokeWidth="1.2" opacity="0.8" />
          <path d="M111 136 l6 6 l12 -13" fill="none" stroke="#3b2a17" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : (
        <g>
          <rect x="104" y="100" width="32" height="42" rx="7" fill={dark ? '#4a4d57' : `url(#${id('metal')})`} stroke={dark ? '#24262c' : p.metalDark} strokeWidth="1.5" />
          <circle cx="120" cy="116" r="4.6" fill={dark ? '#0c0c10' : '#2a1c0c'} />
          <path d="M117.6 118 h4.8 l2 11 h-8.8 Z" fill={dark ? '#0c0c10' : '#2a1c0c'} />
          {dark && (
            <g stroke="#6d717d" strokeWidth="3" fill="none" strokeLinecap="round">
              <path d="M98 150 q22 10 44 0" />
              <path d="M94 158 q26 12 52 0" opacity="0.6" />
            </g>
          )}
        </g>
      )}

      </g>
    </svg>
  )
})
