import { requireSupabase } from '../lib/supabase'
import type { Profile, PublicProfile } from '../types'
import { toAppError } from './errors'

export async function fetchMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('id, username, display_name, accepting_messages, profile_enabled, created_at')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw toAppError(error)
  return data as Profile | null
}

export async function fetchPublicProfile(username: string): Promise<PublicProfile | null> {
  const { data, error } = await requireSupabase().rpc('get_public_profile', { p_username: username })
  if (error) throw toAppError(error)
  const rows = (data ?? []) as PublicProfile[]
  return rows[0] ?? null
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await requireSupabase().rpc('username_available', { p_username: username })
  if (error) throw toAppError(error)
  return data === true
}

export async function claimUsername(username: string, displayName?: string): Promise<Profile> {
  const { data, error } = await requireSupabase().rpc('claim_username', {
    p_username: username.trim().toLowerCase(),
    p_display_name: displayName?.trim() || null,
  })
  if (error) throw toAppError(error)
  return data as Profile
}

export async function updateProfile(
  userId: string,
  patch: Partial<Pick<Profile, 'display_name' | 'accepting_messages' | 'profile_enabled'>>,
): Promise<void> {
  const { error } = await requireSupabase().from('profiles').update(patch).eq('id', userId)
  if (error) throw toAppError(error)
}
