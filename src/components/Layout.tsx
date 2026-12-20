import { Suspense } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { PageLoader } from './ui/Spinner'
import { SiteFooter } from './ui/SiteFooter'
import { SiteHeader } from './ui/SiteHeader'
import { Starfield } from './ui/Starfield'

export function Layout() {
  const location = useLocation()
  useDocumentTitle()

  return (
    <div className="relative flex min-h-dvh flex-col">
      <Starfield />
      <SiteHeader />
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
