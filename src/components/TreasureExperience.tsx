import { FastForward, Lock, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../hooks/useI18n'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { formatDate } from '../lib/format'
import { errorKey } from '../services/errors'
import type { ChestMood, ChestPhase, ChestStyle, GuessResult, MessageStatus } from '../types'
import { ChestViewport } from './ChestViewport'
import { GuessPanel } from './GuessPanel'
import { KeyRow } from './ui/KeyRow'
import { Spinner } from './ui/Spinner'
import { useToast } from './ui/Toast'

export interface ExperienceTreasure {
  message_body: string
  clue: string | null
  chest_style: ChestStyle
  attempts_remaining: number
  status: MessageStatus
  created_at: string
}

export interface TreasureEngine {
  /** Marks the chest opened on the server (no-op in the demo). */
  open: () => Promise<void>
  guess: (value: string) => Promise<GuessResult>
  /** Fetches the revealed name of an already solved chest. */
  reveal: () => Promise<string>
}

export interface ExperienceState {
  status: MessageStatus
  attemptsRemaining: number
  senderName: string | null
}

interface Props {
  treasure: ExperienceTreasure
  engine: TreasureEngine
  /** Rendered under the guess area (share/report/delete, or demo actions). */
  renderActions?: (state: ExperienceState) => ReactNode
  /** Small note shown above the guess form (used by the demo). */
  guessHint?: ReactNode
  onStateChange?: (state: ExperienceState) => void
  /** Big heading before the chest is opened (default: "Someone has a secret for you."). */
  title?: string
  /** Small heading on the parchment (default: "A secret from someone you know"). */
  parchmentHeading?: string
  /** Replaces the whole guessing section, e.g. a sign-in prompt or the author's view. */
  guessOverride?: ReactNode
}

function Confetti() {
  const colors = ['#f4d98c', '#d4af37', '#fff3c9', '#b98cff', '#f5e8ce']
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => {
        const angle = (i / 36) * Math.PI * 2
        const dist = 120 + (i % 5) * 40
        return (
          <span
            key={i}
            className="tk-confetti"
            style={{
              background: colors[i % colors.length],
              ['--x' as string]: `${Math.cos(angle) * dist}px`,
              ['--y' as string]: `${Math.sin(angle) * dist - 60}px`,
              ['--r' as string]: `${(i % 2 ? 1 : -1) * (180 + i * 20)}deg`,
              animationDelay: `${(i % 6) * 30}ms`,
            }}
          />
        )
      })}
    </div>
  )
}

/**
 * The full opening ritual: closed chest -> unlock & lift -> parchment ->
 * message + clue -> three-key guessing -> reveal or permanent burial.
 * All authoritative state comes from `engine` (the backend in production).
 */
export function TreasureExperience({ treasure, engine, renderActions, guessHint, onStateChange, title, parchmentHeading, guessOverride }: Props) {
  const { t, locale, keysText } = useI18n()
  const toast = useToast()
  const reduced = useReducedMotion()
  const startsOpen = treasure.status !== 'unopened'

  const [status, setStatus] = useState<MessageStatus>(treasure.status)
  const [attempts, setAttempts] = useState(treasure.attempts_remaining)
  const [phase, setPhase] = useState<ChestPhase>(startsOpen ? 'open' : 'closed')
  const [animating, setAnimating] = useState(false)
  const [showContent, setShowContent] = useState(startsOpen)
  const [skipToken, setSkipToken] = useState(0)
  const [senderName, setSenderName] = useState<string | null>(null)
  const [justSolved, setJustSolved] = useState(false)
  const [justFailed, setJustFailed] = useState(false)
  const [revealLoading, setRevealLoading] = useState(false)
  const messageRef = useRef<HTMLHeadingElement>(null)
  const revealRef = useRef<HTMLDivElement>(null)

  const mood: ChestMood = status === 'unopened' ? 'glow' : status === 'solved' ? 'solved' : status === 'failed' ? 'dim' : 'normal'

  useEffect(() => {
    onStateChange?.({ status, attemptsRemaining: attempts, senderName })
  }, [status, attempts, senderName, onStateChange])

  // Re-fetch the revealed name for chests solved in an earlier visit.
  useEffect(() => {
    if (treasure.status !== 'solved') return
    let active = true
    setRevealLoading(true)
    engine
      .reveal()
      .then((name) => active && setSenderName(name))
      .catch((err) => active && toast(t(errorKey(err)), 'error'))
      .finally(() => active && setRevealLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const open = async () => {
    setAnimating(true)
    setPhase('open')
    try {
      await engine.open()
      setStatus((s) => (s === 'unopened' ? 'opened' : s))
    } catch (err) {
      toast(t(errorKey(err)), 'error')
      setPhase('closed')
      setAnimating(false)
    }
  }

  const onPhaseDone = (done: ChestPhase) => {
    if (done === 'open') {
      setAnimating(false)
      if (!showContent) {
        setShowContent(true)
        window.setTimeout(() => messageRef.current?.focus({ preventScroll: true }), 30)
        window.setTimeout(() => messageRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }), 60)
      }
    }
  }

  const skip = () => {
    setSkipToken((n) => n + 1)
    onPhaseDone('open')
  }

  const onResult = (result: GuessResult) => {
    setAttempts(result.attempts_remaining)
    if (result.result === 'correct') {
      setSenderName(result.sender_name)
      setJustSolved(true)
      // let the key fly before the compartment glows
      window.setTimeout(() => {
        setStatus('solved')
        window.setTimeout(() => revealRef.current?.focus({ preventScroll: false }), 50)
      }, reduced ? 0 : 700)
    } else if (result.result === 'failed') {
      setJustFailed(true)
      window.setTimeout(() => setStatus('failed'), reduced ? 0 : 900)
    }
  }

  const solved = status === 'solved'
  const failed = status === 'failed'

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      {!showContent && (
        <h1 className="pt-2 text-center font-display text-4xl font-semibold text-parchment sm:text-5xl">{title ?? t('open.someone')}</h1>
      )}

      <div className="relative">
        <ChestViewport
          style={treasure.chest_style}
          phase={phase}
          mood={mood}
          instant={startsOpen}
          skipToken={skipToken}
          interactive={!animating}
          showLetter
          onPhaseDone={onPhaseDone}
          label={t(solved ? 'chest.altSolved' : failed ? 'chest.altFailed' : phase === 'open' ? 'chest.altOpen' : 'chest.altClosed')}
          className={`w-full transition-[height] duration-700 ${showContent ? 'h-[34dvh] min-h-[240px]' : 'h-[48dvh] min-h-[300px]'}`}
        />
      </div>

      {!showContent && (
        <div className="flex flex-col items-center gap-3 pb-6">
          {!animating ? (
            <button type="button" className="btn-gold min-w-56 text-lg" onClick={open}>
              <Sparkles className="h-5 w-5" aria-hidden />
              {t('open.openButton')}
            </button>
          ) : (
            <button type="button" className="btn-quiet" onClick={skip}>
              <FastForward className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
              {t('common.skipAnimation')}
            </button>
          )}
        </div>
      )}

      {showContent && (
        <div className="animate-rise space-y-8 pb-6">
          {/* the message: real, accessible HTML */}
          <article className="parchment relative mx-auto max-w-2xl rounded-[28px] px-6 py-8 sm:px-10 sm:py-10">
            <h2 ref={messageRef} tabIndex={-1} className="text-center font-display text-sm uppercase tracking-[0.2em] text-parchment-ink/70 outline-none rtl:tracking-normal">
              {parchmentHeading ?? t('open.fromSomeone')}
            </h2>
            <p dir="auto" className="mt-5 whitespace-pre-wrap break-words text-center font-display text-2xl leading-snug text-parchment-ink sm:text-[1.7rem]">
              {treasure.message_body}
            </p>
            <p className="mt-6 text-center text-xs text-parchment-ink/60">{t('room.received', { date: formatDate(treasure.created_at, locale) })}</p>
          </article>

          <section className="mx-auto max-w-2xl text-center" aria-labelledby="clue-title">
            <h3 id="clue-title" className="divider-ornament font-display text-lg text-gold-light">{t('open.clueTitle')}</h3>
            <p dir="auto" className={`mt-3 break-words ${treasure.clue ? 'font-display text-xl italic text-parchment' : 'text-sm text-muted'}`}>
              {treasure.clue ?? t('open.noClue')}
            </p>
          </section>

          {guessOverride ? (
            <section className="panel relative mx-auto max-w-2xl px-5 py-8 sm:px-10">{guessOverride}</section>
          ) : (
          <section className="panel relative mx-auto max-w-2xl px-5 py-8 sm:px-10" aria-labelledby="guess-title">
            <h2 id="guess-title" className="text-center text-3xl font-semibold text-gold-light sm:text-4xl">
              {solved ? t('open.correctTitle') : failed ? t('open.failedTitle') : t('open.guessTitle')}
            </h2>

            <KeyRow remaining={attempts} usedForUnlock={solved || justSolved} className="mt-6" />
            {!solved && <p className="mt-3 text-center text-sm text-muted" aria-hidden>{keysText(attempts)}</p>}

            {!solved && !failed && !justFailed && (
              <div className="mt-6">
                {guessHint}
                <GuessPanel attemptsRemaining={attempts} onGuess={engine.guess} onResult={onResult} />
              </div>
            )}

            {solved && (
              <div ref={revealRef} tabIndex={-1} className="relative mt-8 outline-none" aria-live="polite">
                {justSolved && !reduced && <Confetti />}
                <div className="tk-reveal parchment relative mx-auto max-w-sm rounded-2xl px-6 py-6 text-center">
                  <p className="text-sm text-parchment-ink/70">{t('open.correctBody')}</p>
                  {revealLoading ? (
                    <div className="mt-3 flex justify-center text-parchment-ink"><Spinner /></div>
                  ) : (
                    <p dir="auto" className="mt-2 break-words font-display text-4xl font-semibold text-parchment-ink">{senderName}</p>
                  )}
                </div>
              </div>
            )}

            {(failed || justFailed) && (
              <div className="mt-8 text-center" aria-live="polite">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-muted/30 bg-night">
                  <Lock className="h-6 w-6 text-muted" aria-hidden />
                </div>
                <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted">{t('open.failedBody')}</p>
              </div>
            )}
          </section>
          )}

          {renderActions?.({ status, attemptsRemaining: attempts, senderName })}
        </div>
      )}
    </div>
  )
}
