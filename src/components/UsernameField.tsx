import { Check, X } from 'lucide-react'
import { profileUrl } from '../lib/env'
import { useI18n } from '../hooks/useI18n'
import type { UsernameStatus } from '../hooks/useUsernameCheck'
import { TextField } from './ui/Field'

export function UsernameField({ value, onChange, status, error }: { value: string; onChange: (v: string) => void; status: UsernameStatus; error?: string | null }) {
  const { t } = useI18n()
  const clean = value.trim().toLowerCase()
  const statusText =
    status === 'checking' ? t('auth.usernameChecking') : status === 'available' ? t('auth.usernameAvailable') : status === 'taken' ? t('auth.usernameTaken') : null
  return (
    <TextField
      label={t('auth.username')}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\s/g, '').toLowerCase())}
      autoComplete="username"
      autoCapitalize="none"
      spellCheck={false}
      dir="ltr"
      maxLength={20}
      required
      error={error ?? (status === 'invalid' ? t('errors.invalid_username') : null)}
      hint={
        <span className="flex flex-col gap-1">
          <span>{t('auth.usernameHint')}</span>
          {clean && (
            <span className="flex flex-wrap items-center gap-2">
              <bdi className="text-gold-light/80" dir="ltr">{t('auth.usernamePreview', { url: profileUrl(clean).replace(/^https?:\/\//, '') })}</bdi>
              {statusText && (
                <span className={`inline-flex items-center gap-1 ${status === 'available' ? 'text-emerald-300' : status === 'taken' ? 'text-danger' : 'text-muted'}`} aria-live="polite">
                  {status === 'available' && <Check className="h-3.5 w-3.5" aria-hidden />}
                  {status === 'taken' && <X className="h-3.5 w-3.5" aria-hidden />}
                  {statusText}
                </span>
              )}
            </span>
          )}
        </span>
      }
    />
  )
}
