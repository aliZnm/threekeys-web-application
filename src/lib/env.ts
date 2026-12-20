const trimSlash = (v: string) => v.replace(/\/+$/, '')

/**
 * Supabase's dashboard sometimes shows the Data API address with a path
 * (".../rest/v1/"). The client needs only the origin, so keep just that.
 */
function supabaseOrigin(raw: string | undefined): string {
  const value = raw?.trim() ?? ''
  try {
    return new URL(value).origin
  } catch {
    return value
  }
}

export const env = {
  supabaseUrl: supabaseOrigin(import.meta.env.VITE_SUPABASE_URL),
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '',
  siteUrl: trimSlash(import.meta.env.VITE_SITE_URL?.trim() || (typeof window !== 'undefined' ? window.location.origin : '')),
  googleAuth: import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true',
  turnstileSiteKey: import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? '',
}

export const isBackendConfigured =
  /^https?:\/\//.test(env.supabaseUrl) && env.supabaseAnonKey.length > 20 && !env.supabaseUrl.includes('your-project-ref')

export function profileUrl(username: string) {
  return `${env.siteUrl}/u/${encodeURIComponent(username)}`
}
