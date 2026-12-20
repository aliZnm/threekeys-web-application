import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { AuthCard } from '../components/AuthCard'
import { TextField } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { Spinner } from '../components/ui/Spinner'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { isBackendConfigured } from '../lib/env'
import { sendPasswordReset } from '../services/auth'
import { errorKey } from '../services/errors'

export default function ForgotPasswordPage() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useDocumentTitle(t('auth.resetTitle'))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await sendPasswordReset(email)
      setSent(true)
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle')} footer={<Link to="/login" className="text-gold-light hover:underline">{t('common.back')}</Link>}>
      {sent ? (
        <Notice>{t('auth.resetSent', { email })}</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <TextField label={t('auth.email')} type="email" autoComplete="email" inputMode="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" className="btn-gold w-full" disabled={busy || !email || !isBackendConfigured}>
            {busy && <Spinner />}
            {t('auth.resetButton')}
          </button>
        </form>
      )}
    </AuthCard>
  )
}
