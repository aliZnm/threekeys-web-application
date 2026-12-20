import { Notice } from '../../components/ui/Notice'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useI18n } from '../../hooks/useI18n'

export interface LegalSection {
  heading: string
  body: string[]
}
export interface LegalDoc {
  title: string
  intro?: string
  sections: LegalSection[]
}

/** Renders a legal document; `[PLACEHOLDER]` tokens are highlighted for review. */
export function LegalLayout({ doc, isTemplate = true }: { doc: Record<'en' | 'ar', LegalDoc>; isTemplate?: boolean }) {
  const { t, locale } = useI18n()
  const d = doc[locale]
  useDocumentTitle(d.title)
  const highlight = (text: string) =>
    text.split(/(\[[^\]]+\])/g).map((part, i) =>
      /^\[[^\]]+\]$/.test(part) ? (
        <mark key={i} className="rounded bg-gold/20 px-1 text-gold-light">{part}</mark>
      ) : (
        <span key={i}>{part}</span>
      ),
    )
  return (
    <article className="mx-auto max-w-3xl px-4 pb-12 pt-2 sm:px-6">
      <h1 className="font-display text-5xl font-semibold text-parchment">{d.title}</h1>
      <p className="mt-2 text-sm text-muted">{t('legal.lastUpdated', { date: '[DATE]' })}</p>
      {isTemplate && <Notice tone="warn" className="mt-6">{t('legal.reviewBanner')}</Notice>}
      {d.intro && <p className="mt-6 leading-relaxed text-ink/90">{highlight(d.intro)}</p>}
      <div className="mt-8 space-y-8">
        {d.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="font-display text-2xl font-semibold text-gold-light">{s.heading}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="mt-3 leading-relaxed text-ink/85">{highlight(p)}</p>
            ))}
          </section>
        ))}
      </div>
    </article>
  )
}
