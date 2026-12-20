import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthCard } from '../components/AuthCard'
import { TextField } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { PageLoader, Spinner } from '../components/ui/Spinner'
import { useToast } from '../components/ui/Toast'
import { useAuth } from '../hooks/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { updatePassword } from '../services/auth'
import { errorKey } from '../services/errors'

/** Landing page of the password-reset email link (Supabase signs the user in). */
export default function ResetPasswordPage() {
  const { t } = useI18n()
  const { user, loading } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useDocumentTitle(t('auth.updatePasswordTitle'))

  if (loading) return <PageLoader />
  if (!user) {
    return (
      <AuthCard title={t('auth.updatePasswordTitle')}>
        <Notice tone="error">{t('auth.updatePasswordInvalid')}</Notice>
        <Link to="/forgot-password" className="btn-ghost mt-6 w-full">{t('auth.resetButton')}</Link>
      </AuthCard>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password !== confirm) return setError(t('auth.passwordsDontMatch'))
    setBusy(true)
    try {
      await updatePassword(password)
      toast(t('auth.updatePasswordDone'))
      navigate('/room', { replace: true })
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title={t('auth.updatePasswordTitle')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label={t('auth.newPassword')} hint={t('auth.passwordHint')} type="password" autoComplete="new-password" dir="ltr" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        <TextField label={t('auth.confirmPassword')} type="password" autoComplete="new-password" dir="ltr" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn-gold w-full" disabled={busy || !password}>
          {busy && <Spinner />}
          {t('auth.updatePasswordButton')}
        </button>
      </form>
    </AuthCard>
  )
}
