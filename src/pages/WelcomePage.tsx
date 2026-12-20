import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { LIMITS, isValidUsername } from '@shared/text.ts'
import { AuthCard } from '../components/AuthCard'
import { UsernameField } from '../components/UsernameField'
import { TextField } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { Spinner } from '../components/ui/Spinner'
import { useAuth } from '../hooks/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { useUsernameCheck } from '../hooks/useUsernameCheck'
import { errorKey } from '../services/errors'
import { claimUsername } from '../services/profiles'

/** Username step for accounts without a profile (Google sign-ups, name clashes). */
export default function WelcomePage() {
  const { t } = useI18n()
  const { user, setProfile } = useAuth()
  const navigate = useNavigate()
  const meta = (user?.user_metadata ?? {}) as Record<string, string | undefined>
  const [username, setUsername] = useState((meta.username ?? '').toLowerCase())
  const [displayName, setDisplayName] = useState(meta.display_name ?? meta.full_name ?? meta.name ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const status = useUsernameCheck(username)
  useDocumentTitle(t('auth.welcomeTitle'))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!isValidUsername(username)) return setError(t('errors.invalid_username'))
    setBusy(true)
    try {
      const p = await claimUsername(username, displayName.slice(0, LIMITS.displayName))
      setProfile(p)
      navigate('/room', { replace: true })
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title={t('auth.welcomeTitle')} subtitle={t('auth.welcomeSubtitle')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <UsernameField value={username} onChange={setUsername} status={status} />
        <TextField label={t('auth.displayName')} hint={t('auth.displayNameHint')} value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={LIMITS.displayName} max={LIMITS.displayName} dir="auto" optional />
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn-gold w-full" disabled={busy || status === 'taken' || status === 'invalid'}>
          {busy && <Spinner />}
          {t('auth.welcomeButton')}
        </button>
      </form>
    </AuthCard>
  )
}
