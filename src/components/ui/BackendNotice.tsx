import { isBackendConfigured } from '../../lib/env'
import { useI18n } from '../../hooks/useI18n'
import { Notice } from './Notice'

/** Shown on backend-dependent pages when Supabase env vars are missing. */
export function BackendNotice({ className = '' }: { className?: string }) {
  const { t } = useI18n()
  if (isBackendConfigured) return null
  return (
    <Notice tone="warn" className={className}>
      {t('errors.backend')}
    </Notice>
  )
}
