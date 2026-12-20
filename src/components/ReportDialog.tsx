import { useState, type FormEvent } from 'react'
import { LIMITS } from '@shared/text.ts'
import { useI18n } from '../hooks/useI18n'
import type { TranslationKey } from '../locales'
import { errorKey } from '../services/errors'
import { deleteTreasure, reportTreasure } from '../services/messages'
import type { ReportReason } from '../types'
import { Dialog } from './ui/Dialog'
import { TextArea } from './ui/Field'
import { Notice } from './ui/Notice'
import { Spinner } from './ui/Spinner'

const REASONS: ReportReason[] = ['harassment', 'threat', 'hate', 'sexual', 'spam', 'impersonation', 'self_harm', 'other']

interface Props {
  open: boolean
  onClose: () => void
  /** A private treasure in the user's own room (can also be deleted). */
  messageId?: string
  onDeleted?: () => void
  /** Custom report action, e.g. for a treasure on the public wall. */
  onReport?: (reason: ReportReason, details: string) => Promise<void>
}

export function ReportDialog({ open, onClose, messageId, onDeleted, onReport }: Props) {
  const { t } = useI18n()
  const [reason, setReason] = useState<ReportReason>('harassment')
  const [details, setDetails] = useState('')
  const [alsoDelete, setAlsoDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (onReport) await onReport(reason, details)
      else if (messageId) await reportTreasure(messageId, reason, details)
      if (alsoDelete && messageId) {
        await deleteTreasure(messageId)
        onDeleted?.()
        return
      }
      setDone(true)
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={t('report.title')}>
      {done ? (
        <div>
          <Notice>{t('report.done')}</Notice>
          <button type="button" className="btn-ghost mt-5 w-full" onClick={onClose}>{t('common.close')}</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-muted">{t('report.body')}</p>
          <fieldset>
            <legend className="field-label">{t('report.reason')}</legend>
            <div className="grid gap-1.5">
              {REASONS.map((r) => (
                <label key={r} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm ${reason === r ? 'border-gold/60 bg-gold/10' : 'border-gold/10'}`}>
                  <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-[#d4af37]" />
                  {t(`report.${r}` as TranslationKey)}
                </label>
              ))}
            </div>
          </fieldset>
          <TextArea label={t('report.details')} value={details} onChange={(e) => setDetails(e.target.value)} max={LIMITS.reportDetails} maxLength={LIMITS.reportDetails} rows={3} optional dir="auto" />
          {messageId && !onReport && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" checked={alsoDelete} onChange={(e) => setAlsoDelete(e.target.checked)} className="h-5 w-5 accent-[#d4af37]" />
              {t('report.alsoDelete')}
            </label>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" className="btn-gold w-full" disabled={busy}>
            {busy && <Spinner />}
            {t('report.submit')}
          </button>
        </form>
      )}
    </Dialog>
  )
}
