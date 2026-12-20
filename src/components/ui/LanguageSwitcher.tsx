import { Languages } from 'lucide-react'
import { useI18n } from '../../hooks/useI18n'
import { LOCALES } from '../../locales'

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n()
  const next = LOCALES.find((l) => l.code !== locale) ?? LOCALES[0]
  return (
    <button
      type="button"
      onClick={() => setLocale(next.code)}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold/25 px-3.5 text-sm text-gold-light transition-colors hover:border-gold-light hover:bg-gold/10"
      aria-label={`${t('common.language')}: ${next.label}`}
      lang={next.code}
    >
      <Languages className="h-4 w-4" aria-hidden />
      {!compact && <span>{next.label}</span>}
    </button>
  )
}
