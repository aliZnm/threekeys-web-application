import { FastForward, Lock, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LIMITS, charLength, validateSubmission } from '@shared/text.ts'
import { ChestStylePicker } from '../components/ChestStylePicker'
import { ChestViewport } from '../components/ChestViewport'
import { Turnstile } from '../components/Turnstile'
import { BackendNotice } from '../components/ui/BackendNotice'
import { TextArea, TextField } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { RichText } from '../components/ui/RichText'
import { PageLoader, Spinner } from '../components/ui/Spinner'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { env, isBackendConfigured } from '../lib/env'
import { errorKey } from '../services/errors'
import { fetchPublicProfile } from '../services/profiles'
import { sendTreasure } from '../services/treasures'
import type { ChestPhase, ChestStyle, PublicProfile } from '../types'

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'error'; message: string } | { state: 'ready'; profile: PublicProfile }

export default function PublicProfilePage() {
  const { username = '' } = useParams()
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const reduced = useReducedMotion()
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [style, setStyle] = useState<ChestStyle>('classic')
  const [phase, setPhase] = useState<ChestPhase>('closed')
  const [letterVisible, setLetterVisible] = useState(false)
  const [folding, setFolding] = useState(false)
  const [skipToken, setSkipToken] = useState(0)
  const [senderName, setSenderName] = useState('')
  const [message, setMessage] = useState('')
  const [clue, setClue] = useState('')
  const [website, setWebsite] = useState('')
  const [captcha, setCaptcha] = useState<string | null>(null)
  const [captchaReset, setCaptchaReset] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'senderName' | 'message' | 'clue', string>>>({})
  const shownAt = useRef(0)
  const recipientName = useRef<string | null>(null)

  const profile = load.state === 'ready' ? load.profile : null
  useDocumentTitle(profile ? t('send.title', { name: profile.display_name }) : undefined)

  useEffect(() => {
    if (!isBackendConfigured) {
      setLoad({ state: 'error', message: t('errors.backend') })
      return
    }
    let active = true
    fetchPublicProfile(username)
      .then((p) => active && setLoad(p ? { state: 'ready', profile: p } : { state: 'missing' }))
      .catch((err) => active && setLoad({ state: 'error', message: t(errorKey(err)) }))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username])

  // 1. the chest opens by itself, 2. the parchment appears
  useEffect(() => {
    if (!profile?.accepting_messages) return
    const id = window.setTimeout(() => setPhase('open'), reduced ? 0 : 500)
    return () => window.clearTimeout(id)
  }, [profile, reduced])

  const onPhaseDone = (done: ChestPhase) => {
    if (done === 'open') {
      setLetterVisible(true)
      shownAt.current = Date.now()
    }
    if (done === 'seal') {
      navigate(`/u/${encodeURIComponent(username)}/sent`, { state: { recipient: recipientName.current ?? profile?.display_name } })
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setFieldErrors({})
    const check = validateSubmission({ username, senderName, message, clue, chestStyle: style })
    if (!check.ok) {
      if (check.field === 'senderName' || check.field === 'message' || check.field === 'clue') {
        setFieldErrors({ [check.field]: t(`errors.invalid_${check.field}`) })
      } else setError(t('errors.generic'))
      return
    }
    if (env.turnstileSiteKey && !captcha) {
      setError(t('errors.captcha_failed'))
      return
    }
    setBusy(true)
    try {
      const res = await sendTreasure({
        username,
        senderName,
        message,
        clue,
        chestStyle: style,
        captchaToken: captcha ?? undefined,
        website,
        elapsedMs: Date.now() - shownAt.current,
      })
      recipientName.current = res.recipient
      // 3. letter folds into the chest, 4-7. seal, click, glow, vanish
      setFolding(true)
      window.setTimeout(() => setPhase('seal'), reduced ? 0 : 750)
    } catch (err) {
      setError(t(errorKey(err)))
      setCaptchaReset((n) => n + 1)
      setBusy(false)
    }
  }

  if (load.state === 'loading') return <PageLoader />
  if (load.state === 'error') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <BackendNotice />
        {isBackendConfigured && <Notice tone="error">{load.message}</Notice>}
      </div>
    )
  }
  if (load.state === 'missing' || !profile) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Lock className="mx-auto h-10 w-10 text-muted" aria-hidden />
        <h1 className="mt-4 text-4xl font-semibold text-parchment">{t('send.notFoundTitle')}</h1>
        <p className="mt-3 text-muted">{t('send.notFoundBody')}</p>
        <Link to="/" className="btn-ghost mt-8">{t('notFound.home')}</Link>
      </div>
    )
  }
  if (!profile.accepting_messages) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Lock className="mx-auto h-10 w-10 text-muted" aria-hidden />
        <h1 className="mt-4 text-4xl font-semibold text-parchment" dir="auto">{t('send.closedTitle', { name: profile.display_name })}</h1>
        <p className="mt-3 text-muted">{t('send.closedBody')}</p>
        <Link to="/register" className="btn-ghost mt-8">{t('sent.cta')}</Link>
      </div>
    )
  }

  const sealing = phase === 'seal'

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10 sm:px-6">
      <header className="pt-2 text-center">
        <h1 className="font-display text-4xl font-semibold leading-tight text-parchment sm:text-5xl">
          <RichText text={t('send.title')} values={{ name: <bdi className="gold-text">{profile.display_name}</bdi> }} />
        </h1>
        <p className="mt-2 text-sm text-muted">
          <RichText text={t('send.subtitle')} values={{ name: <bdi>{profile.display_name}</bdi> }} />
        </p>
      </header>

      <ChestViewport
        style={style}
        phase={phase}
        mood={phase === 'closed' ? 'glow' : 'normal'}
        skipToken={skipToken}
        showLetter
        focusOnOpen={false}
        onPhaseDone={onPhaseDone}
        label={t(phase === 'open' ? 'chest.altOpen' : 'chest.altClosed')}
        className={`w-full transition-[height] duration-700 ${letterVisible && !sealing ? 'h-[30dvh] min-h-[220px]' : 'h-[46dvh] min-h-[300px]'}`}
      />

      {sealing && (
        <div className="flex justify-center">
          <button type="button" className="btn-quiet" onClick={() => setSkipToken((n) => n + 1)}>
            <FastForward className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
            {t('common.skipAnimation')}
          </button>
        </div>
      )}

      {!letterVisible && phase === 'open' && (
        <div className="flex justify-center">
          <button type="button" className="btn-quiet" onClick={() => setSkipToken((n) => n + 1)}>
            <FastForward className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
            {t('common.skipAnimation')}
          </button>
        </div>
      )}

      {letterVisible && (
        <form
          onSubmit={submit}
          noValidate
          className={`parchment-form relative mt-2 rounded-[28px] border border-gold/20 bg-night-2/90 px-5 py-7 shadow-2xl sm:px-8 ${folding ? 'tk-fold pointer-events-none' : 'animate-rise'}`}
          aria-busy={busy}
        >
          <div className="space-y-5">
            <TextField
              label={t('send.nameLabel')}
              placeholder={t('send.namePlaceholder')}
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              maxLength={LIMITS.senderName + 5}
              max={LIMITS.senderName}
              autoComplete="name"
              dir="auto"
              required
              error={fieldErrors.senderName}
              after={
                <p className="mt-2 flex items-start gap-2 rounded-xl bg-gold/5 px-3 py-2 text-sm text-gold-light/90">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  {t('send.privacyNotice')}
                </p>
              }
            />
            <TextArea
              label={t('send.messageLabel')}
              placeholder={t('send.messagePlaceholder')}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              max={LIMITS.message}
              maxLength={LIMITS.message + 20}
              rows={5}
              dir="auto"
              required
              error={fieldErrors.message}
            />
            <TextField
              label={t('send.clueLabel')}
              placeholder={t('send.cluePlaceholder')}
              value={clue}
              onChange={(e) => setClue(e.target.value)}
              max={LIMITS.clue}
              maxLength={LIMITS.clue + 5}
              dir="auto"
              optional
              error={fieldErrors.clue}
            />
            <ChestStylePicker value={style} onChange={setStyle} disabled={busy} />

            {/* honeypot: hidden from people and assistive tech, tempting to bots */}
            <div className="absolute -start-[9999px] h-px w-px overflow-hidden" aria-hidden>
              <label>
                {t('send.honeypot')}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
            </div>

            <Turnstile onToken={setCaptcha} locale={locale} resetSignal={captchaReset} />
            {error && <Notice tone="error">{error}</Notice>}

            <button type="submit" className="btn-gold w-full text-lg" disabled={busy || charLength(message.trim()) === 0 || senderName.trim() === ''}>
              {busy ? <Spinner /> : <Lock className="h-5 w-5" aria-hidden />}
              {busy ? t('send.submitting') : t('send.submit')}
            </button>
            <p className="text-center text-xs text-muted">
              <RichText
                text={t('send.guidelinesNote')}
                values={{ link: <Link to="/guidelines" className="text-gold-light underline underline-offset-2">{t('send.guidelinesLink')}</Link> }}
              />
            </p>
          </div>
        </form>
      )}
    </div>
  )
}
