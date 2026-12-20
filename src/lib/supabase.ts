import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env, isBackendConfigured } from './env'

/**
 * The browser client only ever uses the public anon/publishable key.
 * Every privileged operation is protected by RLS or a security-definer
 * function in Postgres (see supabase/migrations).
 */
export const supabase: SupabaseClient | null = isBackendConfigured
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    })
  : null

export class BackendNotConfiguredError extends Error {
  constructor() {
    super('backend_not_configured')
  }
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new BackendNotConfiguredError()
  return supabase
}
