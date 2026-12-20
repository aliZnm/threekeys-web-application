import { useEffect, useRef } from 'react'
import { env } from '../lib/env'

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id?: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptPromise: Promise<void> | null = null
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      s.async = true
      s.defer = true
      s.onload = () => resolve()
      s.onerror = () => reject(new Error('turnstile_load_failed'))
      document.head.appendChild(s)
    })
  }
  return scriptPromise
}

/**
 * Cloudflare Turnstile (free CAPTCHA). Renders nothing unless
 * VITE_TURNSTILE_SITE_KEY is configured. `resetSignal` re-arms the widget.
 */
export function Turnstile({ onToken, locale, resetSignal = 0 }: { onToken: (token: string | null) => void; locale: string; resetSignal?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const tokenCb = useRef(onToken)
  tokenCb.current = onToken

  useEffect(() => {
    if (!env.turnstileSiteKey) return
    let cancelled = false
    loadScript()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return
        widgetId.current = window.turnstile.render(ref.current, {
          sitekey: env.turnstileSiteKey,
          theme: 'dark',
          language: locale,
          callback: (token: string) => tokenCb.current(token),
          'expired-callback': () => tokenCb.current(null),
          'error-callback': () => tokenCb.current(null),
        })
      })
      .catch(() => tokenCb.current(null))
    return () => {
      cancelled = true
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current)
      widgetId.current = null
    }
  }, [locale])

  useEffect(() => {
    if (resetSignal && widgetId.current && window.turnstile) {
      window.turnstile.reset(widgetId.current)
      tokenCb.current(null)
    }
  }, [resetSignal])

  if (!env.turnstileSiteKey) return null
  return <div ref={ref} className="flex min-h-[65px] justify-center" />
}
