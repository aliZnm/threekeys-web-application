import { Ban, Check, ShieldAlert, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Notice } from '../components/ui/Notice'
import { PageLoader, Spinner } from '../components/ui/Spinner'
import { useToast } from '../components/ui/Toast'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { formatDate } from '../lib/format'
import type { TranslationKey } from '../locales'
import { errorKey } from '../services/errors'
import { isModerator, listReports, resolveReport } from '../services/moderation'
import type { ModerationReport } from '../types'

const STATUSES: { key: ModerationReport['status']; label: TranslationKey }[] = [
  { key: 'open', label: 'moderation.statusOpen' },
  { key: 'actioned', label: 'moderation.statusActioned' },
  { key: 'dismissed', label: 'moderation.statusDismissed' },
]
const PAGE = 20

/** Protected by is_moderator() in the database, not only by this UI. */
export default function ModerationPage() {
  const { t, locale, formatNumber } = useI18n()
  const toast = useToast()
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [status, setStatus] = useState<ModerationReport['status']>('open')
  const [reports, setReports] = useState<ModerationReport[]>([])
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [acting, setActing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useDocumentTitle(t('moderation.title'))

  useEffect(() => {
    isModerator().then(setAllowed, () => setAllowed(false))
  }, [])

  const load = useCallback(
    async (offset: number) => {
      setLoading(true)
      setError(null)
      try {
        const rows = await listReports(status, offset, PAGE)
        setReports((prev) => (offset === 0 ? rows : [...prev, ...rows]))
        setHasMore(rows.length === PAGE)
      } catch (err) {
        setError(t(errorKey(err)))
      } finally {
        setLoading(false)
      }
    },
    [status, t],
  )

  useEffect(() => {
    if (allowed) void load(0)
  }, [allowed, load])

  const act = async (id: string, action: 'dismiss' | 'remove_message' | 'block_sender') => {
    setActing(id)
    try {
      await resolveReport(id, action)
      setReports((rs) => rs.filter((r) => r.id !== id))
      toast(t('common.saved'))
    } catch (err) {
      toast(t(errorKey(err)), 'error')
    } finally {
      setActing(null)
    }
  }

  if (allowed === null) return <PageLoader />
  if (!allowed) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-muted" aria-hidden />
        <p className="mt-4 text-muted">{t('moderation.forbidden')}</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-10 sm:px-6">
      <h1 className="pt-2 font-display text-5xl font-semibold text-parchment">{t('moderation.title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('moderation.subtitle')}</p>

      <div role="group" className="mt-6 flex gap-1.5 overflow-x-auto">
        {STATUSES.map((s) => (
          <button key={s.key} type="button" aria-pressed={status === s.key} onClick={() => setStatus(s.key)} className={`min-h-11 shrink-0 rounded-full border px-4 text-sm ${status === s.key ? 'border-gold bg-gold/15 text-gold-light' : 'border-gold/15 text-muted'}`}>
            {t(s.label)}
          </button>
        ))}
      </div>

      {error && <Notice tone="error" className="mt-6">{error}</Notice>}

      <ul className="mt-6 space-y-4">
        {reports.map((r) => (
          <li key={r.id} className="panel px-5 py-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="rounded-full bg-danger/15 px-3 py-1 font-medium text-[#ffcbbd]">{t(`report.${r.reason}` as TranslationKey)}</span>
              <span className="text-muted">{t('moderation.reportedAt', { date: formatDate(r.created_at, locale) })}</span>
            </div>
            <blockquote dir="auto" className="parchment mt-4 whitespace-pre-wrap break-words rounded-2xl px-5 py-4 font-display text-xl">{r.message_snapshot}</blockquote>
            {r.clue_snapshot && <p dir="auto" className="mt-2 text-sm text-muted"><span className="text-gold-light">{t('moderation.clue')}:</span> {r.clue_snapshot}</p>}
            {r.details && <p dir="auto" className="mt-2 text-sm text-ink/85"><span className="text-gold-light">{t('moderation.details')}:</span> {r.details}</p>}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <span>{t('moderation.senderReports', { count: formatNumber(r.sender_report_count) })}</span>
              {r.sender_blocked && <span className="text-danger">{t('moderation.senderBlocked')}</span>}
              {!r.message_exists && <span>{t('moderation.messageGone')}</span>}
            </div>
            {r.status === 'open' && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn-ghost min-h-11 px-4 py-2 text-sm" disabled={acting === r.id} onClick={() => act(r.id, 'dismiss')}>
                  <Check className="h-4 w-4" aria-hidden />{t('moderation.dismiss')}
                </button>
                <button type="button" className="btn-ghost min-h-11 px-4 py-2 text-sm" disabled={acting === r.id || !r.message_exists} onClick={() => act(r.id, 'remove_message')}>
                  <Trash2 className="h-4 w-4" aria-hidden />{t('moderation.remove')}
                </button>
                <button type="button" className="btn-ghost min-h-11 border-danger/50 px-4 py-2 text-sm text-danger" disabled={acting === r.id} onClick={() => act(r.id, 'block_sender')}>
                  <Ban className="h-4 w-4" aria-hidden />{t('moderation.block')}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {!loading && reports.length === 0 && <p className="py-16 text-center text-muted">{t('moderation.empty')}</p>}
      {loading && <div className="flex justify-center py-10 text-gold"><Spinner className="h-7 w-7" /></div>}
      {hasMore && !loading && (
        <div className="mt-6 flex justify-center">
          <button type="button" className="btn-ghost" onClick={() => load(reports.length)}>{t('moderation.loadMore')}</button>
        </div>
      )}
    </div>
  )
}
