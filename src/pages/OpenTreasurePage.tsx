import { ArrowLeft, Flag, ImagePlus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ReportDialog } from '../components/ReportDialog'
import { ShareCardDialog } from '../components/ShareCardDialog'
import { TreasureExperience, type ExperienceState, type TreasureEngine } from '../components/TreasureExperience'
import { Dialog } from '../components/ui/Dialog'
import { Notice } from '../components/ui/Notice'
import { PageLoader, Spinner } from '../components/ui/Spinner'
import { useToast } from '../components/ui/Toast'
import { useAuth } from '../hooks/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { profileUrl } from '../lib/env'
import { errorKey } from '../services/errors'
import { deleteTreasure, getRevealedSender, getTreasure, guessSender, openTreasure } from '../services/messages'
import type { TreasureMessage } from '../types'

export default function OpenTreasurePage() {
  const { id = '' } = useParams()
  const { t } = useI18n()
  const { profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [treasure, setTreasure] = useState<TreasureMessage | null>(null)
  const [state, setState] = useState<'loading' | 'missing' | 'error' | 'ready'>('loading')
  const [errorText, setErrorText] = useState('')
  const [live, setLive] = useState<ExperienceState | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  useDocumentTitle(t('open.someone'))

  useEffect(() => {
    let active = true
    getTreasure(id)
      .then((m) => {
        if (!active) return
        setTreasure(m)
        setState(m ? 'ready' : 'missing')
      })
      .catch((err) => {
        if (!active) return
        setErrorText(t(errorKey(err)))
        setState('error')
      })
    return () => {
      active = false
    }
  }, [id, t])

  // Every decision is made by the backend; the page only renders results.
  const engine = useMemo<TreasureEngine>(
    () => ({
      open: async () => {
        await openTreasure(id)
      },
      guess: (value) => guessSender(id, value),
      reveal: () => getRevealedSender(id),
    }),
    [id],
  )

  const shareTreasure = useMemo(
    () =>
      treasure
        ? {
            message: treasure.message_body,
            style: treasure.chest_style,
            status: live?.status ?? treasure.status,
            attemptsRemaining: live?.attemptsRemaining ?? treasure.attempts_remaining,
            senderName: live?.senderName ?? null,
          }
        : undefined,
    [treasure, live],
  )

  const onDeleted = useCallback(() => {
    toast(t('open.deleted'))
    navigate('/room', { replace: true })
  }, [navigate, t, toast])

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteTreasure(id)
      onDeleted()
    } catch (err) {
      toast(t(errorKey(err)), 'error')
      setDeleting(false)
    }
  }

  if (state === 'loading') return <PageLoader />
  if (state !== 'ready' || !treasure) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Notice tone="error">{state === 'error' ? errorText : t('open.notFound')}</Notice>
        <Link to="/room" className="btn-ghost mt-6">{t('open.backToRoom')}</Link>
      </div>
    )
  }

  return (
    <div className="pb-6">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <Link to="/room" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-gold-light">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          {t('open.backToRoom')}
        </Link>
      </div>
      <TreasureExperience
        treasure={treasure}
        engine={engine}
        onStateChange={setLive}
        renderActions={() => (
          <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-2" role="group" aria-label={t('open.actions')}>
            <button type="button" className="btn-ghost" onClick={() => setShareOpen(true)}>
              <ImagePlus className="h-4 w-4" aria-hidden />
              {t('open.share')}
            </button>
            <button type="button" className="btn-quiet" onClick={() => setReportOpen(true)}>
              <Flag className="h-4 w-4" aria-hidden />
              {t('open.report')}
            </button>
            <button type="button" className="btn-quiet hover:text-danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" aria-hidden />
              {t('open.delete')}
            </button>
          </div>
        )}
      />

      {profile && (
        <ShareCardDialog
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          link={profileUrl(profile.username)}
          treasure={shareTreasure}
        />
      )}
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} messageId={id} onDeleted={onDeleted} />
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title={t('open.delete')}>
        <p className="text-ink/90">{t('open.deleteConfirm')}</p>
        <div className="mt-6 flex gap-2">
          <button type="button" className="btn-gold flex-1 !bg-none !bg-danger text-night" onClick={confirmDelete} disabled={deleting}>
            {deleting ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden />}
            {t('common.delete')}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setDeleteOpen(false)}>{t('common.cancel')}</button>
        </div>
      </Dialog>
    </div>
  )
}
