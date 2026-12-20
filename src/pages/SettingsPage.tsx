import { KeyRound, LogOut, Trash2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { LIMITS, isValidUsername } from '@shared/text.ts'
import { UsernameField } from '../components/UsernameField'
import { TextField, Toggle } from '../components/ui/Field'
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher'
import { Notice } from '../components/ui/Notice'
import { PageLoader, Spinner } from '../components/ui/Spinner'
import { useToast } from '../components/ui/Toast'
import { useAuth } from '../hooks/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { useUsernameCheck } from '../hooks/useUsernameCheck'
import { deleteAccount, signOut, updatePassword } from '../services/auth'
import { errorKey } from '../services/errors'
import { claimUsername, updateProfile } from '../services/profiles'

function Section({ title, children, danger = false }: { title: string; children: ReactNode; danger?: boolean }) {
  return (
    <section className={`panel px-5 py-6 sm:px-7 ${danger ? 'border-danger/30' : ''}`}>
      <h2 className={`font-display text-2xl font-semibold ${danger ? 'text-danger' : 'text-gold-light'}`}>{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export default function SettingsPage() {
  const { t } = useI18n()
  const { user, profile, setProfile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [username, setUsername] = useState(profile?.username ?? '')
  const [password, setPassword] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<{ section: string; text: string } | null>(null)
  const usernameStatus = useUsernameCheck(username, profile?.username)
  useDocumentTitle(t('settings.title'))

  if (!profile || !user) return <PageLoader />

  const run = async (section: string, fn: () => Promise<void>, success = t('common.saved')) => {
    setBusy(section)
    setError(null)
    try {
      await fn()
      toast(success)
    } catch (err) {
      setError({ section, text: t(errorKey(err)) })
    } finally {
      setBusy(null)
    }
  }

  const saveProfile = (e: FormEvent) => {
    e.preventDefault()
    const name = displayName.trim()
    if (!name || name.length > LIMITS.displayName) return setError({ section: 'profile', text: t('errors.invalid_display_name') })
    void run('profile', async () => {
      await updateProfile(profile.id, { display_name: name })
      setProfile({ ...profile, display_name: name })
    })
  }

  const toggle = (key: 'accepting_messages' | 'profile_enabled', value: boolean) =>
    run('privacy', async () => {
      await updateProfile(profile.id, { [key]: value })
      setProfile({ ...profile, [key]: value })
    })

  const saveUsername = (e: FormEvent) => {
    e.preventDefault()
    if (!isValidUsername(username)) return setError({ section: 'username', text: t('errors.invalid_username') })
    void run('username', async () => {
      const p = await claimUsername(username)
      setProfile(p)
    })
  }

  const savePassword = (e: FormEvent) => {
    e.preventDefault()
    void run('password', async () => {
      await updatePassword(password)
      setPassword('')
    }, t('auth.updatePasswordDone'))
  }

  const removeAccount = async (e: FormEvent) => {
    e.preventDefault()
    if (confirmText.trim().toLowerCase() !== profile.username) return
    setBusy('danger')
    try {
      await deleteAccount()
      toast(t('settings.deleted'))
      navigate('/', { replace: true })
    } catch (err) {
      setError({ section: 'danger', text: t(errorKey(err)) })
      setBusy(null)
    }
  }

  const err = (section: string) => (error?.section === section ? <Notice tone="error" className="mt-3">{error.text}</Notice> : null)
  const isGoogleOnly = user.app_metadata?.provider === 'google' && !(user.identities ?? []).some((i) => i.provider === 'email')

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 pb-10 sm:px-6">
      <h1 className="pt-2 font-display text-5xl font-semibold text-parchment">{t('settings.title')}</h1>

      <Section title={t('settings.profileSection')}>
        <form onSubmit={saveProfile} className="space-y-3">
          <TextField label={t('auth.displayName')} hint={t('auth.displayNameHint')} value={displayName} onChange={(e) => setDisplayName(e.target.value)} max={LIMITS.displayName} maxLength={LIMITS.displayName} dir="auto" />
          <button type="submit" className="btn-gold" disabled={busy === 'profile'}>{busy === 'profile' && <Spinner />}{t('common.save')}</button>
          {err('profile')}
        </form>
      </Section>

      <Section title={t('settings.privacySection')}>
        <div className="divide-y divide-gold/10">
          <Toggle label={t('settings.accepting')} help={t('settings.acceptingHelp')} checked={profile.accepting_messages} disabled={busy === 'privacy'} onChange={(v) => void toggle('accepting_messages', v)} />
          <Toggle label={t('settings.profileEnabled')} help={t('settings.profileEnabledHelp')} checked={profile.profile_enabled} disabled={busy === 'privacy'} onChange={(v) => void toggle('profile_enabled', v)} />
        </div>
        {err('privacy')}
      </Section>

      <Section title={t('settings.usernameSection')}>
        <form onSubmit={saveUsername} className="space-y-3">
          <Notice tone="warn">{t('settings.usernameWarning')}</Notice>
          <UsernameField value={username} onChange={setUsername} status={usernameStatus} />
          <button type="submit" className="btn-ghost" disabled={busy === 'username' || username === profile.username || usernameStatus === 'taken' || usernameStatus === 'invalid'}>
            {busy === 'username' && <Spinner />}
            {t('settings.changeUsername')}
          </button>
          {err('username')}
        </form>
      </Section>

      <Section title={t('settings.languageSection')}>
        <LanguageSwitcher />
      </Section>

      <Section title={t('settings.accountSection')}>
        <p className="text-sm text-muted">{t('settings.signedInAs', { email: user.email ?? '' })}</p>
        {!isGoogleOnly && (
          <form onSubmit={savePassword} className="mt-4 space-y-3">
            <TextField label={t('auth.newPassword')} hint={t('auth.passwordHint')} type="password" autoComplete="new-password" dir="ltr" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit" className="btn-ghost" disabled={busy === 'password' || password.length < 8}>
              {busy === 'password' ? <Spinner /> : <KeyRound className="h-4 w-4" aria-hidden />}
              {t('settings.changePassword')}
            </button>
            {err('password')}
          </form>
        )}
        <button type="button" className="btn-quiet mt-4 -ms-4" onClick={() => void signOut().then(() => navigate('/'))}>
          <LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          {t('nav.logout')}
        </button>
      </Section>

      <Section title={t('settings.anonymityTitle')}>
        <p className="text-sm leading-relaxed text-muted">{t('settings.anonymityBody')}</p>
      </Section>

      <Section title={t('settings.dangerSection')} danger>
        <form onSubmit={removeAccount} className="space-y-3">
          <p className="text-sm text-ink/85">{t('settings.dangerBody')}</p>
          <TextField label={t('settings.dangerConfirm', { username: profile.username })} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" dir="ltr" />
          <button type="submit" className="btn inline-flex border border-danger/60 text-danger hover:bg-danger/10" disabled={busy === 'danger' || confirmText.trim().toLowerCase() !== profile.username}>
            {busy === 'danger' ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden />}
            {t('settings.deleteAccount')}
          </button>
          {err('danger')}
        </form>
      </Section>
    </div>
  )
}
