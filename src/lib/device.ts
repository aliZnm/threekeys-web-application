export type Quality = 'high' | 'medium' | 'low'

let webglCache: boolean | null = null

/** True when the browser can create a WebGL context. `?webgl=0` forces the fallback. */
export function hasWebGL(): boolean {
  if (typeof window === 'undefined') return false
  if (new URLSearchParams(window.location.search).get('webgl') === '0') return false
  if (webglCache !== null) return webglCache
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    webglCache = !!ctx
    ;(ctx as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webglCache = false
  }
  return webglCache
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/** Rough device tiering to scale particles, DPR and shadows. */
export function detectQuality(): Quality {
  if (typeof navigator === 'undefined') return 'medium'
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return 'low'
  const cores = nav.hardwareConcurrency ?? 4
  const memory = nav.deviceMemory ?? 4
  const small = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 500
  if (cores <= 2 || memory <= 2) return 'low'
  if (small || cores <= 4 || memory <= 4) return 'medium'
  return 'high'
}
