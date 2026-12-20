import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { isBackendConfigured } from '../lib/env'
import { BackendNotice } from './ui/BackendNotice'
import { PageLoader } from './ui/Spinner'

/** Protects routes that need a signed-in user (and, by default, a username). */
export function RequireAuth({ requireProfile = true }: { requireProfile?: boolean }) {
  const { user, profile, loading } = useAuth()
  const location = useLocation()
  if (!isBackendConfigured) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <BackendNotice />
      </div>
    )
  }
  if (loading) return <PageLoader />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  if (requireProfile && !profile) return <Navigate to="/welcome" replace />
  if (!requireProfile && profile) return <Navigate to="/room" replace />
  return <Outlet />
}
