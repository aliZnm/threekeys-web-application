import { RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { normalizeSenderName } from '@shared/text.ts'
import { TreasureExperience, type TreasureEngine } from '../components/TreasureExperience'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import type { GuessResult } from '../types'

// The demo is entirely local and fictional: nothing is stored or sent.
const DEMO_ANSWERS = ['noor', 'nour', 'نور'].map(normalizeSenderName)
const DEMO_DISPLAY_NAME = { en: 'Noor', ar: 'نور' }

function createDemoEngine(locale: 'en' | 'ar'): TreasureEngine {
  let attempts = 3
  let done = false
  return {
    open: async () => {
      await new Promise((r) => setTimeout(r, 150))
    },
    guess: async (value): Promise<GuessResult> => {
      await new Promise((r) => setTimeout(r, 350))
      if (done || attempts <= 0) throw new Error('no_attempts_left')
      attempts -= 1
      if (DEMO_ANSWERS.includes(normalizeSenderName(value))) {
        done = true
        return { result: 'correct', attempts_remaining: attempts, sender_name: DEMO_DISPLAY_NAME[locale] }
      }
      if (attempts === 0) {
        done = true
        return { result: 'failed', attempts_remaining: 0 }
      }
      return { result: 'incorrect', attempts_remaining: attempts }
    },
    reveal: async () => DEMO_DISPLAY_NAME[locale],
  }
}

export default function DemoPage() {
  const { t, locale } = useI18n()
  const [run, setRun] = useState(0)
  useDocumentTitle(t('demo.badge'))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const engine = useMemo(() => createDemoEngine(locale), [run, locale])
  const treasure = useMemo(
    () => ({
      message_body: t('demo.message'),
      clue: t('demo.clue'),
      chest_style: 'royal' as const,
      attempts_remaining: 3,
      status: 'unopened' as const,
      created_at: new Date().toISOString(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run, t],
  )

  return (
    <div className="pt-2">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <span className="inline-block rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-gold-light rtl:tracking-normal">
          {t('demo.badge')}
        </span>
        <p className="mt-2 text-sm text-muted">{t('demo.intro')}</p>
      </div>
      <TreasureExperience
        key={`${run}-${locale}`}
        treasure={treasure}
        engine={engine}
        guessHint={
          <details className="mx-auto mb-4 max-w-md text-center text-sm text-muted">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-gold-light/80 hover:text-gold-light">{t('demo.hintToggle')}</summary>
            <p className="mt-1">{t('demo.hint')}</p>
          </details>
        }
        renderActions={() => (
          <div className="mx-auto max-w-2xl text-center">
            <button type="button" onClick={() => setRun((r) => r + 1)} className="btn-ghost">
              <RotateCcw className="h-4 w-4" aria-hidden />
              {t('demo.restart')}
            </button>
            <div className="mt-10 border-t border-gold/10 pt-10">
              <h2 className="text-3xl font-semibold text-parchment">{t('demo.ctaTitle')}</h2>
              <p className="mt-2 text-muted">{t('demo.ctaBody')}</p>
              <Link to="/register" className="btn-gold mt-6">{t('landing.primary')}</Link>
            </div>
          </div>
        )}
      />
    </div>
  )
}
