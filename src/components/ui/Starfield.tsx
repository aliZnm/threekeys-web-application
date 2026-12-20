import { memo, useMemo } from 'react'

// Deterministic pseudo-random so the sky does not jump between renders.
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Subtle CSS-only star field behind every page. */
export const Starfield = memo(function Starfield({ count = 70 }: { count?: number }) {
  const stars = useMemo(() => {
    const r = rng(42)
    return Array.from({ length: count }, () => ({
      x: r() * 100,
      y: r() * 100,
      s: r() < 0.85 ? 1 : 2,
      d: r() * 6,
      o: 0.25 + r() * 0.6,
    }))
  }, [count])
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      {stars.map((st, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-parchment animate-twinkle"
          style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.s, height: st.s, opacity: st.o, animationDelay: `${st.d}s` }}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-night to-transparent" />
    </div>
  )
})
