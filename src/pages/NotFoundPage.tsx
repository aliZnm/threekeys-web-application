import { Link } from 'react-router'
import { ChestIllustration } from '../components/ui/ChestIllustration'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'

export default function NotFoundPage() {
  const { t } = useI18n()
  useDocumentTitle(t('notFound.title'))
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <p className="font-display text-8xl font-semibold text-gold/30">404</p>
      <ChestIllustration state="failed" className="mx-auto -mt-6 w-40" />
      <h1 className="mt-4 text-4xl font-semibold text-parchment">{t('notFound.title')}</h1>
      <p className="mt-2 text-muted">{t('notFound.body')}</p>
      <Link to="/" className="btn-gold mt-8">{t('notFound.home')}</Link>
    </div>
  )
}
