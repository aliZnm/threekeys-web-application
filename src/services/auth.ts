import { env } from '../lib/env'
import { requireSupabase } from '../lib/supabase'
import { AppError, toAppError } from './errors'

export async function signIn(email: string, password: string) {
  const { data, error } = await requireSupabase().auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw toAppError(error)
  return data
}

/** Returns `needsConfirmation` when Supabase requires email confirmation first. */
export async function signUp(input: { email: string; password: string; username: string; displayName: string }) {
  if (input.password.length < 8) throw new AppError('weak_password')
  const { data, error } = await requireSupabase().auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: `${env.siteUrl}/room`,
      data: { username: input.username.trim().toLowerCase(), display_name: input.displayName.trim() },
    },
  })
  if (error) throw toAppError(error)
  // Supabase returns a user with no identities when the email is already registered.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new AppError('user_already_exists')
  }
  return { needsConfirmation: !data.session, data }
}

export async function signInWithGoogle(next = '/room') {
  const { error } = await requireSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${env.siteUrl}${next}` },
  })
  if (error) throw toAppError(error)
}

export async function sendPasswordReset(email: string) {
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${env.siteUrl}/reset-password`,
  })
  if (error) throw toAppError(error)
}

export async function updatePassword(password: string) {
  if (password.length < 8) throw new AppError('weak_password')
  const { error } = await requireSupabase().auth.updateUser({ password })
  if (error) throw toAppError(error)
}

export async function signOut() {
  await requireSupabase().auth.signOut()
}

export async function deleteAccount() {
  const sb = requireSupabase()
  const { error } = await sb.rpc('delete_my_account')
  if (error) throw toAppError(error)
  await sb.auth.signOut({ scope: 'local' })
}
