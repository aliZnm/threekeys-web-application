import { Feather } from 'lucide-react'
import { Link } from 'react-router'
import { useI18n } from '../../hooks/useI18n'
import { LanguageSwitcher } from './LanguageSwitcher'
import { Logo } from './Logo'

export function SiteHeader() {
  const { t } = useI18n()
  return (
    <header className="relative z-20">
      <a href="#main" className="sr-only start-0 top-0 focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-gold focus:px-4 focus:py-2 focus:text-night">
        {t('nav.skipToContent')}
      </a>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-4 min-[360px]:px-4 sm:gap-3 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1.5 sm:gap-2" aria-label="Main">
          <Link to="/wall/new" className="btn-gold min-h-11 min-w-11 whitespace-nowrap px-3 py-2 text-sm min-[400px]:px-4">
            <Feather className="h-4 w-4" aria-hidden />
            <span className="max-[399px]:sr-only">{t('wall.write')}</span>
          </Link>
          <LanguageSwitcher compact />
        </nav>
      </div>
    </header>
  )
}
