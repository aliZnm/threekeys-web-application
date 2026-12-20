import { useEffect, useState } from 'react'
import { isValidUsername, normalizeUsername } from '@shared/text.ts'
import { isBackendConfigured } from '../lib/env'
import { isUsernameAvailable } from '../services/profiles'

export type UsernameStatus = 'idle' | 'invalid' | 'checking' | 'available' | 'taken'

/** Debounced live availability check for the username field. */
export function useUsernameCheck(raw: string, current?: string): UsernameStatus {
  const [status, setStatus] = useState<UsernameStatus>('idle')
  useEffect(() => {
    const value = normalizeUsername(raw)
    if (!value) return setStatus('idle')
    if (current && value === current) return setStatus('available')
    if (!isValidUsername(value)) return setStatus('invalid')
    if (!isBackendConfigured) return setStatus('idle')
    setStatus('checking')
    let active = true
    const id = window.setTimeout(() => {
      isUsernameAvailable(value)
        .then((ok) => active && setStatus(ok ? 'available' : 'taken'))
        .catch(() => active && setStatus('idle'))
    }, 350)
    return () => {
      active = false
      window.clearTimeout(id)
    }
  }, [raw, current])
  return status
}
