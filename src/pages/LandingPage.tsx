import { Castle, KeyRound, Link2, MousePointer2, ScrollText, Sparkles } from 'lucide-react'
import type { ComponentType } from 'react'
import { Link } from 'react-router'
import { ChestViewport } from '../components/ChestViewport'
import { GoldenKeyIcon } from '../components/ui/GoldenKeyIcon'
import { LogoMark } from '../components/ui/Logo'
import { useAuth } from '../hooks/useAuth'
import { useI18n } from '../hooks/useI18n'
import { useInView } from '../hooks/useInView'
import type { TranslationKey } from '../locales'

function ChestIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <path d="M3 11V9a9 4 0 0 1 18 0v2" />
      <rect x="3" y="11" width="18" height="9" rx="1.5" />
      <path d="M3 14.5h18M10.5 11v3.5a1.5 1.5 0 0 0 3 0V11" />
    </svg>
  )
}

const STEPS: { icon: ComponentType<{ className?: string }>; title: TranslationKey; body: TranslationKey }[] = [
  { icon: Link2, title: 'landing.step1Title', body: 'landing.step1Body' },
  { icon: ChestIcon, title: 'landing.step2Title', body: 'landing.step2Body' },
  { icon: ScrollText, title: 'landing.step3Title', body: 'landing.step3Body' },
  { icon: KeyRound, title: 'landing.step4Title', body: 'landing.step4Body' },
]

function HowItWorks() {
  const { t, formatNumber } = useI18n()
  const { ref, inView } = useInView<HTMLOListElement>()
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6" aria-labelledby="how-title">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="how-title" className="text-4xl font-semibold text-gold-light sm:text-5xl">{t('landing.howTitle')}</h2>
        <p className="mt-3 text-muted">{t('landing.howSubtitle')}</p>
      </div>
      <ol ref={ref} className="relative mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="absolute inset-x-[12%] top-9 hidden h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent lg:block" aria-hidden />
        {STEPS.map((step, i) => {
          const Icon = step.icon
          return (
            <li
              key={step.title}
              className={`relative text-center transition-all duration-700 ${inView ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}
              style={{ transitionDelay: `${i * 140}ms` }}
            >
              <div className="relative mx-auto flex h-18 w-18 items-center justify-center rounded-full border border-gold/40 bg-night-2 shadow-glow">
                <Icon className="h-7 w-7 text-gold-light" />
                <span className="absolute -top-1 -end-1 flex h-7 w-7 items-center justify-center rounded-full bg-gold font-display text-sm font-bold text-night">
                  {formatNumber(i + 1)}
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-semibold text-parchment">{t(step.title)}</h3>
              <p className="mx-auto mt-2 max-w-64 text-sm leading-relaxed text-muted">{t(step.body)}</p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Rules() {
  const { t } = useI18n()
  const { ref, inView } = useInView<HTMLDivElement>()
  const rules: TranslationKey[] = ['landing.rule1', 'landing.rule2', 'landing.rule3']
  return (
    <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6" aria-labelledby="rules-title">
      <div ref={ref} className="panel relative overflow-hidden px-6 py-10 sm:px-12">
        <div className="pointer-events-none absolute -top-24 start-1/2 h-48 w-[36rem] -translate-x-1/2 rounded-full bg-gold/10 blur-3xl rtl:translate-x-1/2" aria-hidden />
        <h2 id="rules-title" className="text-center text-3xl font-semibold text-gold-light sm:text-4xl">{t('landing.rulesTitle')}</h2>
        <ul className="mt-8 grid gap-6 sm:grid-cols-3">
          {rules.map((rule, i) => (
            <li key={rule} className={`flex flex-col items-center text-center transition-all duration-700 ${inView ? 'opacity-100' : 'opacity-0'}`} style={{ transitionDelay: `${i * 160}ms` }}>
              <GoldenKeyIcon className={`w-24 rtl:-scale-x-100 ${i === 1 ? 'opacity-50 grayscale' : ''} ${i === 2 ? 'opacity-25 grayscale' : ''}`} />
              <p className="mt-3 text-sm leading-relaxed text-ink/85">{t(rule)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function LandingPage() {
  const { t } = useI18n()
  const { user, profile } = useAuth()
  const primaryTo = user && profile ? '/room' : '/register'

  return (
    <>
      <section className="relative mx-auto grid max-w-6xl items-center gap-2 px-4 pb-6 pt-2 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-8 lg:pt-8">
        <div className="relative z-10 text-center lg:text-start">
          <p className="inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/5 px-3 py-1 text-xs uppercase tracking-[0.18em] text-gold-light/90 rtl:tracking-normal">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {t('landing.eyebrow')}
          </p>
          <h1 className="mt-4 font-display text-6xl font-semibold leading-none sm:text-7xl lg:text-8xl" dir="ltr">
            <span className="gold-text">ThreeKeys</span>
          </h1>
          <p className="mt-4 font-display text-2xl italic text-parchment sm:text-3xl rtl:not-italic">{t('common.slogan')}</p>
        </div>

        <div className="relative lg:row-span-2">
          <ChestViewport
            style="classic"
            phase="closed"
            mood="glow"
            interactive
            showKeys
            showLetter={false}
            className="h-[44dvh] min-h-[300px] w-full sm:h-[52dvh] lg:h-[640px]"
          />
          <p className="pointer-events-none -mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <MousePointer2 className="h-3.5 w-3.5" aria-hidden />
            {t('landing.dragHint')}
          </p>
        </div>

        <div className="relative z-10 text-center lg:-mt-24 lg:text-start">
          <p className="mx-auto max-w-xl text-lg leading-relaxed text-ink/85 lg:mx-0">{t('landing.description')}</p>
          <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link to="/wall" className="btn-gold">
              <Castle className="h-5 w-5" aria-hidden />
              {t('landing.wallCta')}
            </Link>
            <Link to={primaryTo} className="btn-ghost">
              {user && profile ? t('landing.primaryAuthed') : t('landing.primary')}
            </Link>
            <Link to="/demo" className="btn-quiet">
              {t('landing.secondary')}
            </Link>
          </div>
        </div>
      </section>

      <HowItWorks />
      <Rules />

      <section className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <LogoMark className="mx-auto h-14 w-14" />
        <h2 className="mt-5 text-4xl font-semibold text-parchment sm:text-5xl">{t('landing.ctaTitle')}</h2>
        <p className="mt-3 text-muted">{t('landing.ctaBody')}</p>
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
          <Link to="/wall" className="btn-gold">{t('landing.wallCta')}</Link>
          <Link to={primaryTo} className="btn-ghost">{user && profile ? t('landing.primaryAuthed') : t('landing.primary')}</Link>
        </div>
      </section>
    </>
  )
}
