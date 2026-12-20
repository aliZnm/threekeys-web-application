import { Link } from 'react-router'
import { useI18n } from '../../hooks/useI18n'
import { LogoMark } from './Logo'

export function SiteFooter() {
  const { t } = useI18n()
  return (
    <footer className="relative z-10 mt-16 border-t border-gold/10">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-6">
        <div className="flex items-center gap-2">
          <LogoMark className="h-5 w-5" />
          <span>{t('footer.madeWith')}</span>
        </div>
        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2" aria-label="Footer">
          <Link className="hover:text-gold-light" to="/demo">{t('footer.demo')}</Link>
          <Link className="hover:text-gold-light" to="/guidelines">{t('footer.guidelines')}</Link>
          <Link className="hover:text-gold-light" to="/privacy">{t('footer.privacy')}</Link>
          <Link className="hover:text-gold-light" to="/terms">{t('footer.terms')}</Link>
        </nav>
      </div>
    </footer>
  )
}
