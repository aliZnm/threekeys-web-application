import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../hooks/useI18n'
import { GoldenKeyIcon } from './GoldenKeyIcon'

export type KeyVisual = 'intact' | 'breaking' | 'broken' | 'using' | 'used'

interface Props {
  /** Keys still available (0–3). */
  remaining: number
  /** Index of the key consumed by a correct guess, if any. */
  usedForUnlock?: boolean
  size?: 'sm' | 'lg'
  className?: string
}

/**
 * Three golden keys. When `remaining` drops, the lost key cracks and
 * dissolves into sparks; on unlock the last-used key flies upward.
 */
export function KeyRow({ remaining, usedForUnlock = false, size = 'lg', className = '' }: Props) {
  const { t } = useI18n()
  const prev = useRef(remaining)
  const [animating, setAnimating] = useState<number | null>(null)

  useEffect(() => {
    if (remaining < prev.current) {
      // the key at index `remaining` is the one just consumed
      setAnimating(remaining)
      const id = window.setTimeout(() => setAnimating(null), 1100)
      prev.current = remaining
      return () => window.clearTimeout(id)
    }
    prev.current = remaining
    return undefined
  }, [remaining])

  const visual = (i: number): KeyVisual => {
    if (i < remaining) return 'intact'
    const isLastConsumed = i === remaining
    if (usedForUnlock && isLastConsumed) return animating === i ? 'using' : 'used'
    return animating === i ? 'breaking' : 'broken'
  }

  const dims = size === 'lg' ? 'w-20 sm:w-24' : 'w-10'
  return (
    <div
      className={`flex items-center justify-center gap-3 sm:gap-5 ${className}`}
      role="img"
      aria-label={t('open.keysLabel', { count: remaining })}
    >
      {[0, 1, 2].map((i) => {
        const v = visual(i)
        return (
          <div key={i} className={`tk-key tk-key-${v} relative ${dims}`} data-state={v}>
            {v === 'intact' || v === 'using' || v === 'used' ? (
              <GoldenKeyIcon className={`w-full rtl:-scale-x-100 ${v === 'used' ? 'tk-key-glow' : ''}`} />
            ) : (
              <div className="relative">
                <div className="tk-key-half tk-key-half-a">
                  <GoldenKeyIcon className="w-full rtl:-scale-x-100" muted={v === 'broken'} />
                </div>
                <div className="tk-key-half tk-key-half-b absolute inset-0">
                  <GoldenKeyIcon className="w-full rtl:-scale-x-100" muted={v === 'broken'} />
                </div>
                {v === 'breaking' && (
                  <div className="pointer-events-none absolute inset-0" aria-hidden>
                    {Array.from({ length: 10 }, (_, s) => (
                      <span key={s} className="tk-spark" style={{ ['--a' as string]: `${s * 36}deg`, ['--d' as string]: `${18 + (s % 3) * 10}px` }} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
