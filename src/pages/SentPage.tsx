import { Link, useLocation, useParams } from 'react-router'
import { ChestIllustration } from '../components/ui/ChestIllustration'
import { KeyRow } from '../components/ui/KeyRow'
import { RichText } from '../components/ui/RichText'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'

export default function SentPage() {
  const { t } = useI18n()
  const { username = '' } = useParams()
  const location = useLocation()
  const recipient = (location.state as { recipient?: string } | null)?.recipient
  useDocumentTitle(t('sent.title'))

  return (
    <div className="mx-auto max-w-xl px-4 py-10 text-center sm:py-14">
      <div className="relative mx-auto w-48">
        <div className="absolute inset-0 -z-10 rounded-full bg-gold/20 blur-3xl" aria-hidden />
        <ChestIllustration style="classic" state="unopened" className="w-full animate-float" label={t('chest.altClosed')} />
      </div>
      <h1 className="mt-6 font-display text-4xl font-semibold text-parchment sm:text-5xl">{t('sent.title')}</h1>
      <p className="mx-auto mt-4 max-w-md leading-relaxed text-ink/85">
        {recipient ? <RichText text={t('sent.body')} values={{ name: <bdi className="text-gold-light">{recipient}</bdi> }} /> : t('sent.bodyGeneric')}
      </p>
      <KeyRow remaining={3} size="sm" className="mt-6" />
      <div className="mt-8">
        <Link to={`/u/${encodeURIComponent(username)}`} className="btn-ghost">{t('sent.another')}</Link>
      </div>

      <section className="panel mt-12 px-6 py-8">
        <h2 className="text-3xl font-semibold text-gold-light">{t('sent.ctaTitle')}</h2>
        <p className="mt-2 text-muted">{t('sent.ctaBody')}</p>
        <Link to="/register" className="btn-gold mt-6">{t('sent.cta')}</Link>
      </section>
    </div>
  )
}
