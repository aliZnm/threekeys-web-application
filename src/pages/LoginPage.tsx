import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { AuthCard, GoogleButton, OrDivider } from '../components/AuthCard'
import { TextField } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { Spinner } from '../components/ui/Spinner'
import { useAuth } from '../hooks/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { env, isBackendConfigured } from '../lib/env'
import { signIn, signInWithGoogle } from '../services/auth'
import { errorKey } from '../services/errors'

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/room'
}

export default function LoginPage() {
  const { t } = useI18n()
  const { user, profile, loading } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useDocumentTitle(t('nav.login'))

  if (!loading && user) return <Navigate to={profile ? next : '/welcome'} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await signIn(email, password)
      navigate(next, { replace: true })
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="text-gold-light underline-offset-4 hover:underline">{t('nav.register')}</Link>
        </>
      }
    >
      {env.googleAuth && (
        <>
          <GoogleButton label={t('auth.google')} disabled={!isBackendConfigured} onClick={() => signInWithGoogle(next).catch((err) => setError(t(errorKey(err))))} />
          <OrDivider label={t('common.or')} />
        </>
      )}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label={t('auth.email')} type="email" autoComplete="email" inputMode="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label={t('auth.password')} type="password" autoComplete="current-password" dir="ltr" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn-gold w-full" disabled={busy || !isBackendConfigured || !email || !password}>
          {busy && <Spinner />}
          {t('auth.loginButton')}
        </button>
        <p className="text-center">
          <Link to="/forgot-password" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-gold-light">{t('auth.forgot')}</Link>
        </p>
      </form>
    </AuthCard>
  )
}
