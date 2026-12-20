import { KeyRound } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { LIMITS, charLength, normalizeSenderName } from '@shared/text.ts'
import { useI18n } from '../hooks/useI18n'
import { errorKey } from '../services/errors'
import type { GuessResult } from '../types'
import { RichText } from './ui/RichText'
import { Spinner } from './ui/Spinner'

interface Props {
  attemptsRemaining: number
  onGuess: (guess: string) => Promise<GuessResult>
  /** Called after a result is received (parent updates keys, mood, etc.). */
  onResult: (result: GuessResult) => void
}

/**
 * The guess form. Requires an explicit confirmation before a key is spent,
 * and never shows any hint about how close a wrong guess was.
 */
export function GuessPanel({ attemptsRemaining, onGuess, onResult }: Props) {
  const { t, formatNumber } = useI18n()
  const [value, setValue] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wrong, setWrong] = useState(false)
  const [shakeKey, setShakeKey] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
  }, [confirming])

  const trimmed = value.trim()
  const valid = trimmed.length > 0 && normalizeSenderName(trimmed).length > 0 && charLength(trimmed) <= LIMITS.guess

  const ask = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!valid) {
      setError(t('errors.invalid_guess'))
      return
    }
    setConfirming(true)
  }

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      const result = await onGuess(trimmed)
      setConfirming(false)
      if (result.result === 'incorrect') {
        setWrong(true)
        setShakeKey((k) => k + 1)
        setValue('')
        window.setTimeout(() => inputRef.current?.focus(), 50)
      }
      onResult(result)
    } catch (err) {
      setConfirming(false)
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={ask} noValidate className="mx-auto w-full max-w-md">
      <label htmlFor="guess-input" className="field-label">{t('open.guessLabel')}</label>
      <div key={shakeKey} className={shakeKey ? 'tk-shake' : ''}>
        <input
          ref={inputRef}
          id="guess-input"
          className="field text-lg"
          value={value}
          maxLength={LIMITS.guess + 10}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          dir="auto"
          placeholder={t('open.guessPlaceholder')}
          onChange={(e) => {
            setValue(e.target.value)
            setConfirming(false)
            setWrong(false)
          }}
          disabled={busy}
          aria-describedby="guess-warning"
          aria-invalid={error ? true : undefined}
        />
      </div>
      <p id="guess-warning" className="mt-2 flex items-start gap-2 text-sm text-gold-light/90">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {attemptsRemaining === 1 ? t('open.warningOne') : t('open.warning', { count: formatNumber(attemptsRemaining) })}
      </p>
      <div aria-live="assertive" className="min-h-6">
        {wrong && !confirming && <p className="mt-2 font-display text-xl text-danger">{t('open.wrong')}</p>}
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </div>

      {confirming ? (
        <div className="mt-3 rounded-2xl border border-gold/30 bg-gold/5 p-4" role="group" aria-label={t('open.confirmGuess', { guess: trimmed })}>
          <p className="text-ink">
            <RichText text={t('open.confirmGuess')} values={{ guess: <bdi className="font-semibold text-gold-light">{trimmed}</bdi> }} />
          </p>
          <div className="mt-3 flex gap-2">
            <button ref={confirmRef} type="button" className="btn-gold flex-1" onClick={submit} disabled={busy}>
              {busy ? <Spinner /> : <KeyRound className="h-4 w-4" aria-hidden />}
              {t('open.useKey')}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)} disabled={busy}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <button type="submit" className="btn-gold mt-3 w-full" disabled={busy || !trimmed}>
          <KeyRound className="h-4 w-4" aria-hidden />
          {t('open.useKey')}
        </button>
      )}
    </form>
  )
}
