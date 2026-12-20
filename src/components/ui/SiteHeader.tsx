import { Castle, LogOut, Settings, Shield } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import { useI18n } from '../../hooks/useI18n'
import { signOut } from '../../services/auth'
import { LanguageSwitcher } from './LanguageSwitcher'
import { Logo } from './Logo'

export function SiteHeader({ isModerator = false }: { isModerator?: boolean }) {
  const { t } = useI18n()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  const logout = async () => {
    setBusy(true)
    try {
      await signOut()
    } finally {
      setBusy(false)
      navigate('/')
    }
  }

  return (
    <header className="relative z-20">
      <a href="#main" className="sr-only start-0 top-0 focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-gold focus:px-4 focus:py-2 focus:text-night">
        {t('nav.skipToContent')}
      </a>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-4 min-[360px]:px-4 sm:gap-3 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-0.5 min-[360px]:gap-1.5 sm:gap-2" aria-label="Main">
          <Link to="/wall" className="hidden min-h-11 items-center rounded-full px-3 text-sm text-ink/85 hover:text-gold-light sm:inline-flex">
            {t('nav.wall')}
          </Link>
          <Link to="/wall" className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-gold-light sm:hidden" aria-label={t('nav.wall')} title={t('nav.wall')}>
            <Castle className="h-5 w-5" aria-hidden />
          </Link>
          {user && profile ? (
            <>
              <Link to="/room" className="hidden min-h-11 items-center rounded-full px-3 text-sm text-ink/85 hover:text-gold-light sm:inline-flex">
                {t('nav.room')}
              </Link>
              {isModerator && (
                <Link to="/moderation" className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-gold-light" aria-label={t('nav.moderation')} title={t('nav.moderation')}>
                  <Shield className="h-5 w-5" aria-hidden />
                </Link>
              )}
              <Link to="/settings" className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-gold-light" aria-label={t('nav.settings')} title={t('nav.settings')}>
                <Settings className="h-5 w-5" aria-hidden />
              </Link>
              <button type="button" onClick={logout} disabled={busy} className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-gold-light" aria-label={t('nav.logout')} title={t('nav.logout')}>
                <LogOut className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
              </button>
            </>
          ) : (
            <Link to="/login" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-sm text-ink/85 hover:text-gold-light">
              {t('nav.login')}
            </Link>
          )}
          <LanguageSwitcher compact />
        </nav>
      </div>
    </header>
  )
}
