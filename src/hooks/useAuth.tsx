import type { Session, User } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { fetchMyProfile } from '../services/profiles'
import type { Profile } from '../types'

interface AuthValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  /** True until the initial session (and profile) have been resolved. */
  loading: boolean
  /** True after Supabase reports a PASSWORD_RECOVERY event. */
  recovering: boolean
  refreshProfile: () => Promise<Profile | null>
  setProfile: (p: Profile | null) => void
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(!!supabase)
  const [recovering, setRecovering] = useState(false)
  // The user id whose profile is currently loaded (null = signed out / none yet).
  const [profileUserId, setProfileUserId] = useState<string | null>(null)

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null)
      setProfileUserId(null)
      return null
    }
    let p: Profile | null = null
    try {
      p = await fetchMyProfile(s.user.id)
    } catch {
      p = null
    }
    setProfile(p)
    setProfileUserId(s.user.id)
    return p
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      await loadProfile(data.session)
      if (active) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(s)
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // Defer: Supabase recommends not awaiting other calls inside the callback.
        setTimeout(() => void loadProfile(s), 0)
      }
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const value = useMemo<AuthValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading: loading || (!!session && profileUserId !== session.user.id),
      recovering,
      refreshProfile: () => loadProfile(session),
      setProfile,
    }),
    [session, profile, loading, recovering, loadProfile, profileUserId],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
