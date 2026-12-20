import { Suspense, useEffect, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { isModerator } from '../services/moderation'
import { PageLoader } from './ui/Spinner'
import { SiteFooter } from './ui/SiteFooter'
import { SiteHeader } from './ui/SiteHeader'
import { Starfield } from './ui/Starfield'

export function Layout() {
  const location = useLocation()
  const { profile } = useAuth()
  const [moderator, setModerator] = useState(false)
  useDocumentTitle()

  useEffect(() => {
    if (!profile) {
      setModerator(false)
      return
    }
    isModerator().then(setModerator, () => setModerator(false))
  }, [profile])

  return (
    <div className="relative flex min-h-dvh flex-col">
      <Starfield />
      <SiteHeader isModerator={moderator} />
      <main id="main" className="relative z-10 flex-1" tabIndex={-1}>
        <Suspense fallback={<PageLoader />}>
          {/* keyed wrapper gives every route a short fade/rise transition */}
          <div key={location.pathname} className="animate-rise">
            <Outlet />
          </div>
        </Suspense>
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </div>
  )
}
