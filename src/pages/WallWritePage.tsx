import { ArrowLeft, Feather, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { LIMITS, charLength, sanitizeSingleLine, validateSubmission } from '@shared/text.ts'
import { ChestStylePicker } from '../components/ChestStylePicker'
import { BackendNotice } from '../components/ui/BackendNotice'
import { TextArea, TextField } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { RichText } from '../components/ui/RichText'
import { Spinner } from '../components/ui/Spinner'
import { useToast } from '../components/ui/Toast'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { errorKey } from '../services/errors'
import { ensureSession } from '../services/session'
import { postWallTreasure } from '../services/wall'
import type { ChestStyle } from '../types'

type Field = 'recipientName' | 'senderName' | 'message' | 'clue'

/** Anyone can write; the writer stays anonymous (an anonymous session owns the treasure). */
export default function WallWritePage() {
  const { t } = useI18n()
  const toast = useToast()
  const navigate = useNavigate()
  const [recipientName, setRecipientName] = useState('')
  const [senderName, setSenderName] = useState('')
  const [message, setMessage] = useState('')
  const [clue, setClue] = useState('')
  const [style, setStyle] = useState<ChestStyle>('classic')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({})
  useDocumentTitle(t('wall.writeTitle'))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const errors: Partial<Record<Field, string>> = {}
    const to = sanitizeSingleLine(recipientName)
    if (!to || charLength(to) > LIMITS.senderName) errors.recipientName = t('errors.invalid_recipient_name')
    // reuse the shared validator; the username is irrelevant here
    const check = validateSubmission({ username: 'wall', senderName, message, clue, chestStyle: style })
    if (!check.ok) {
      if (check.field === 'senderName') errors.senderName = t('errors.invalid_senderName')
      if (check.field === 'message') errors.message = t('errors.invalid_message')
      if (check.field === 'clue') errors.clue = t('errors.invalid_clue')
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0 || !check.ok) return

    setBusy(true)
    try {
      await ensureSession()
      const id = await postWallTreasure({
        recipientName: to,
        senderName: check.value.senderName,
        message: check.value.message,
        clue: check.value.clue ?? '',
        chestStyle: check.value.chestStyle,
      })
      toast(t('wall.posted'))
      navigate(`/wall/${id}`, { replace: true })
    } catch (err) {
      setError(t(errorKey(err)))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-10 sm:px-6">
      <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-gold-light">
        <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
        {t('wall.backToWall')}
      </Link>
      <header className="mt-2 text-center">
        <h1 className="font-display text-4xl font-semibold text-parchment sm:text-5xl">{t('wall.writeTitle')}</h1>
        <p className="mx-auto mt-3 max-w-md text-muted">{t('wall.writeSubtitle')}</p>
      </header>

      <BackendNotice className="mt-6" />

      <form onSubmit={submit} noValidate className="mt-6 rounded-[28px] border border-gold/20 bg-night-2/90 px-5 py-7 shadow-2xl sm:px-8" aria-busy={busy}>
        <div className="space-y-5">
          <TextField
            label={t('wall.toLabel')}
            placeholder={t('wall.toPlaceholder')}
            hint={t('wall.toHint')}
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            maxLength={LIMITS.senderName + 5}
            max={LIMITS.senderName}
            dir="auto"
            required
            error={fieldErrors.recipientName}
          />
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
                {t('wall.privacyNotice')}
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

          <p className="flex items-start gap-2 text-xs text-muted">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold/80" aria-hidden />
            {t('wall.publicNote')}
          </p>
          {error && <Notice tone="error">{error}</Notice>}

          <button
            type="submit"
            className="btn-gold w-full text-lg"
            disabled={busy || !recipientName.trim() || !senderName.trim() || charLength(message.trim()) === 0}
          >
            {busy ? <Spinner /> : <Feather className="h-5 w-5" aria-hidden />}
            {t('wall.submit')}
          </button>
          <p className="text-center text-xs text-muted">
            <RichText
              text={t('send.guidelinesNote')}
              values={{ link: <Link to="/guidelines" className="text-gold-light underline underline-offset-2">{t('send.guidelinesLink')}</Link> }}
            />
          </p>
        </div>
      </form>
    </div>
  )
}
