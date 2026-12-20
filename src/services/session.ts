import { requireSupabase } from '../lib/supabase'
import { toAppError } from './errors'

let pending: Promise<string> | null = null

/**
 * Returns this browser's anonymous session id, creating one the first time a
 * visitor does something that needs it (opening, guessing, writing,
 * reporting). No email, password or sign-up: Supabase "anonymous sign-ins".
 * The session id holds the visitor's three keys per treasure.
 */
export function ensureSession(): Promise<string> {
  if (!pending) {
    pending = (async () => {
      const sb = requireSupabase()
      const { data } = await sb.auth.getSession()
      if (data.session) return data.session.user.id
      const { data: created, error } = await sb.auth.signInAnonymously()
      if (error || !created.user) throw toAppError(error ?? new Error('anonymous_sign_in_failed'))
      return created.user.id
    })().finally(() => {
      pending = null
    })
  }
  return pending
}
