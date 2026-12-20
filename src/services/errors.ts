import type { TranslationKey } from '../locales'
import { BackendNotConfiguredError } from '../lib/supabase'

/** Error with a stable code that maps to `errors.<code>` translations. */
export class AppError extends Error {
  code: string
  constructor(code: string, message?: string) {
    super(message ?? code)
    this.code = code
  }
}

const KNOWN = [
  'invalid_username', 'username_taken', 'username_reserved', 'invalid_display_name', 'recipient_unavailable',
  'rate_limited', 'duplicate', 'submission_rejected', 'too_many_links', 'captcha_failed', 'invalid_senderName',
  'invalid_message', 'invalid_clue', 'invalid_guess', 'already_solved', 'no_attempts_left', 'not_found', 'forbidden',
  'not_authenticated', 'invalid_credentials', 'email_not_confirmed', 'user_already_exists', 'weak_password',
  'invalid_email', 'session_expired', 'invalid_recipient_name', 'invalid_sender_name', 'own_treasure',
] as const

/** Normalises Supabase/Postgres/Fetch errors into an AppError code. */
export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err
  if (err instanceof BackendNotConfiguredError) return new AppError('backend')
  const e = err as { message?: string; code?: string; name?: string; status?: number } | null
  const msg = `${e?.code ?? ''} ${e?.message ?? ''}`.toLowerCase()
  for (const code of KNOWN) if (msg.includes(code.toLowerCase())) return new AppError(code)
  if (msg.includes('invalid login credentials')) return new AppError('invalid_credentials')
  if (msg.includes('email not confirmed')) return new AppError('email_not_confirmed')
  if (msg.includes('already registered') || msg.includes('user_already_exists')) return new AppError('user_already_exists')
  if (msg.includes('password should be') || msg.includes('weak')) return new AppError('weak_password')
  if (msg.includes('unable to validate email') || msg.includes('invalid format') || msg.includes('email_address_invalid') || /email address .* is invalid/.test(msg))
    return new AppError('invalid_email')
  if (msg.includes('signup_disabled') || msg.includes('signups not allowed') || msg.includes('email_provider_disabled'))
    return new AppError('signup_disabled')
  if (msg.includes('jwt expired') || msg.includes('refresh token')) return new AppError('session_expired')
  if (msg.includes('over_email_send_rate_limit') || msg.includes('email rate limit')) return new AppError('email_rate_limited')
  if (msg.includes('error sending') && msg.includes('email')) return new AppError('email_send_failed')
  if (msg.includes('anonymous_provider_disabled') || msg.includes('anonymous sign-ins are disabled')) return new AppError('anonymous_disabled')
  if (msg.includes('database error saving new user')) return new AppError('signup_failed')
  if (e?.name === 'TypeError' && msg.includes('fetch')) return new AppError('network')
  if (msg.includes('failed to fetch') || msg.includes('networkerror')) return new AppError('network')
  // Unrecognised: keep the original details in the console for debugging.
  console.error('[ThreeKeys] unexpected error', err)
  return new AppError('generic', e?.message)
}

export function errorKey(err: unknown): TranslationKey {
  const code = toAppError(err).code
  return `errors.${code}` as TranslationKey
}
