import { lazy } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { Layout } from './components/Layout'
import WallPage from './pages/WallPage'

const WallWritePage = lazy(() => import('./pages/WallWritePage'))
const WallTreasurePage = lazy(() => import('./pages/WallTreasurePage'))
const PrivacyPage = lazy(() => import('./pages/legal/PrivacyPage'))
const TermsPage = lazy(() => import('./pages/legal/TermsPage'))
const GuidelinesPage = lazy(() => import('./pages/legal/GuidelinesPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

// Everyone has the same access: no accounts, no private pages.
export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <WallPage /> },
      { path: '/wall', element: <Navigate to="/" replace /> },
      { path: '/wall/new', element: <WallWritePage /> },
      { path: '/wall/:id', element: <WallTreasurePage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '/terms', element: <TermsPage /> },
      { path: '/guidelines', element: <GuidelinesPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
