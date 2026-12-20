import { MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { LIMITS, isValidUsername } from '@shared/text.ts'
import { AuthCard, GoogleButton, OrDivider } from '../components/AuthCard'
import { UsernameField } from '../components/UsernameField'
import { TextField } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { RichText } from '../components/ui/RichText'
import { Spinner } from '../components/ui/Spinner'
import { useAuth } from '../hooks/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { useUsernameCheck } from '../hooks/useUsernameCheck'
import { env, isBackendConfigured } from '../lib/env'
import { signInWithGoogle, signUp } from '../services/auth'
import { errorKey } from '../services/errors'

export default function RegisterPage() {
  const { t } = useI18n()
  const { user, profile, loading, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmFor, setConfirmFor] = useState<string | null>(null)
  const status = useUsernameCheck(username)
  useDocumentTitle(t('nav.register'))

  if (!loading && user && !confirmFor) return <Navigate to={profile ? '/room' : '/welcome'} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!isValidUsername(username)) return setError(t('errors.invalid_username'))
    if (status === 'taken') return setError(t('errors.username_taken'))
    if (password.length < 8) return setError(t('errors.weak_password'))
    setBusy(true)
    try {
      const { needsConfirmation } = await signUp({ email, password, username, displayName: displayName || username })
      if (needsConfirmation) {
        setConfirmFor(email)
      } else {
        const p = await refreshProfile()
        navigate(p ? '/room' : '/welcome', { replace: true })
      }
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  if (confirmFor) {
    return (
      <AuthCard title={t('auth.checkEmailTitle')}>
        <div className="text-center">
          <MailCheck className="mx-auto h-10 w-10 text-gold-light" aria-hidden />
          <p className="mt-4 text-ink/90">{t('auth.checkEmailBody', { email: confirmFor })}</p>
          <Link to="/login" className="btn-ghost mt-6">{t('nav.login')}</Link>
        </div>
      </AuthCard>
    )
  }

  const link = (to: string, label: string) => (
    <Link to={to} className="text-gold-light underline underline-offset-2">{label}</Link>
  )

  return (
    <AuthCard
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      footer={
        <>
          {t('auth.haveAccount')} <Link to="/login" className="text-gold-light underline-offset-4 hover:underline">{t('nav.login')}</Link>
        </>
      }
    >
      {env.googleAuth && (
        <>
          <GoogleButton label={t('auth.google')} disabled={!isBackendConfigured} onClick={() => signInWithGoogle('/welcome').catch((err) => setError(t(errorKey(err))))} />
          <OrDivider label={t('common.or')} />
        </>
      )}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <UsernameField value={username} onChange={setUsername} status={status} />
        <TextField label={t('auth.displayName')} hint={t('auth.displayNameHint')} value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={LIMITS.displayName} max={LIMITS.displayName} autoComplete="nickname" dir="auto" optional />
        <TextField label={t('auth.email')} type="email" autoComplete="email" inputMode="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label={t('auth.password')} hint={t('auth.passwordHint')} type="password" autoComplete="new-password" dir="ltr" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn-gold w-full" disabled={busy || !isBackendConfigured || status === 'taken' || status === 'invalid'}>
          {busy && <Spinner />}
          {t('auth.registerButton')}
        </button>
        <p className="text-center text-xs leading-relaxed text-muted">
          <RichText
            text={t('auth.agree')}
            values={{ terms: link('/terms', t('footer.terms')), guidelines: link('/guidelines', t('footer.guidelines')), privacy: link('/privacy', t('footer.privacy')) }}
          />
        </p>
      </form>
    </AuthCard>
  )
}
