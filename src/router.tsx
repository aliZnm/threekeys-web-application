import { lazy } from 'react'
import { createBrowserRouter } from 'react-router'
import { Layout } from './components/Layout'
import { RequireAuth } from './components/RequireAuth'
import LandingPage from './pages/LandingPage'

const DemoPage = lazy(() => import('./pages/DemoPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const WelcomePage = lazy(() => import('./pages/WelcomePage'))
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage'))
const SentPage = lazy(() => import('./pages/SentPage'))
const TreasureRoomPage = lazy(() => import('./pages/TreasureRoomPage'))
const OpenTreasurePage = lazy(() => import('./pages/OpenTreasurePage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const ModerationPage = lazy(() => import('./pages/ModerationPage'))
const PrivacyPage = lazy(() => import('./pages/legal/PrivacyPage'))
const TermsPage = lazy(() => import('./pages/legal/TermsPage'))
const GuidelinesPage = lazy(() => import('./pages/legal/GuidelinesPage'))
const WallPage = lazy(() => import('./pages/WallPage'))
const WallWritePage = lazy(() => import('./pages/WallWritePage'))
const WallTreasurePage = lazy(() => import('./pages/WallTreasurePage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/demo', element: <DemoPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/wall', element: <WallPage /> },
      { path: '/wall/:id', element: <WallTreasurePage /> },
      { path: '/u/:username', element: <PublicProfilePage /> },
      { path: '/u/:username/sent', element: <SentPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '/terms', element: <TermsPage /> },
      { path: '/guidelines', element: <GuidelinesPage /> },
      {
        element: <RequireAuth requireProfile={false} />,
        children: [{ path: '/welcome', element: <WelcomePage /> }],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: '/wall/new', element: <WallWritePage /> },
          { path: '/room', element: <TreasureRoomPage /> },
          { path: '/room/:id', element: <OpenTreasurePage /> },
          { path: '/settings', element: <SettingsPage /> },
          { path: '/moderation', element: <ModerationPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
