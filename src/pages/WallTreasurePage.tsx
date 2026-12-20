import { ArrowLeft, Feather, Flag, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ReportDialog } from '../components/ReportDialog'
import { TreasureExperience, type ExperienceTreasure, type TreasureEngine } from '../components/TreasureExperience'
import { Dialog } from '../components/ui/Dialog'
import { ShareButtons } from '../components/ui/ShareButtons'
import { Notice } from '../components/ui/Notice'
import { PageLoader, Spinner } from '../components/ui/Spinner'
import { useToast } from '../components/ui/Toast'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { env, isBackendConfigured } from '../lib/env'
import { errorKey } from '../services/errors'
import { ensureSession } from '../services/session'
import { deleteWallTreasure, getWallTreasure, guessWallTreasure, openWallTreasure, reportWallTreasure } from '../services/wall'
import type { WallTreasure } from '../types'

export default function WallTreasurePage() {
  const { id = '' } = useParams()
  const { t, formatNumber } = useI18n()
  const toast = useToast()
  const navigate = useNavigate()
  const [treasure, setTreasure] = useState<WallTreasure | null>(null)
  const [state, setState] = useState<'loading' | 'missing' | 'error' | 'ready'>('loading')
  const [errorText, setErrorText] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  useDocumentTitle(treasure ? t('wall.forName', { name: treasure.recipient_name }) : t('wall.title'))

  // Returning visitors' saved session is sent automatically, so their own keys come back.
  useEffect(() => {
    if (!isBackendConfigured) {
      setErrorText(t('errors.backend'))
      setState('error')
      return
    }
    let active = true
    setState('loading')
    getWallTreasure(id)
      .then((row) => {
        if (!active) return
        setTreasure(row)
        setState(row ? 'ready' : 'missing')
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

  const engine = useMemo<TreasureEngine>(
    () => ({
      open: async () => {
        await ensureSession()
        await openWallTreasure(id)
      },
      guess: async (value) => {
        await ensureSession()
        return guessWallTreasure(id, value)
      },
      // The name of a solved treasure is already part of the viewer's data.
      reveal: async () => treasure?.revealed_name ?? '',
    }),
    [id, treasure?.revealed_name],
  )

  const experience = useMemo<ExperienceTreasure | null>(() => {
    if (!treasure) return null
    return {
      message_body: treasure.message_body,
      clue: treasure.clue,
      chest_style: treasure.chest_style,
      attempts_remaining: treasure.is_mine ? 3 : treasure.my_attempts,
      // authors skip the opening ritual: they wrote it
      status: treasure.is_mine ? 'opened' : treasure.my_status,
      created_at: treasure.created_at,
    }
  }, [treasure])

  const onRemoved = useCallback(() => {
    toast(t('wall.removed'))
    navigate('/', { replace: true })
  }, [navigate, t, toast])

  const onDeleted = useCallback(() => {
    toast(t('open.deleted'))
    navigate('/', { replace: true })
  }, [navigate, t, toast])

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteWallTreasure(id)
      onDeleted()
    } catch (err) {
      toast(t(errorKey(err)), 'error')
      setDeleting(false)
    }
  }

  if (state === 'loading') return <PageLoader />
  if (state !== 'ready' || !treasure || !experience) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Notice tone="error">{state === 'error' ? errorText : t('open.notFound')}</Notice>
        <Link to="/" className="btn-ghost mt-6">{t('wall.backToWall')}</Link>
      </div>
    )
  }

  let guessOverride: ReactNode = undefined
  if (treasure.is_mine) {
    guessOverride = (
      <div className="text-center">
        <Feather className="mx-auto h-8 w-8 text-gold" aria-hidden />
        <h2 className="mt-3 text-3xl font-semibold text-gold-light">{t('wall.authorTitle')}</h2>
        <p className="mt-3 text-sm text-muted">{t('wall.authorBody')}</p>
        <p dir="auto" className="mt-1 break-words font-display text-3xl text-parchment">{treasure.revealed_name}</p>
        <p className="mt-4 text-sm text-muted">{t('wall.authorStats', { count: formatNumber(treasure.solved_count) })}</p>
      </div>
    )
  }
  const shareUrl = `${env.siteUrl}/wall/${id}`

  return (
    <div className="pb-6">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-gold-light">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          {t('wall.backToWall')}
        </Link>
      </div>
      <TreasureExperience
        key={id}
        treasure={experience}
        engine={engine}
        title={t('wall.someoneFor', { name: treasure.recipient_name })}
        parchmentHeading={t('wall.forName', { name: treasure.recipient_name })}
        guessOverride={guessOverride}
        renderActions={() => (
          <div className="mx-auto max-w-2xl space-y-5">
            <div className="text-center">
              <p className="text-sm text-muted">{t('wall.share')}</p>
              <ShareButtons className="mt-2 justify-center" text={t('wall.shareText', { name: treasure.recipient_name })} url={shareUrl} />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label={t('open.actions')}>
              {treasure.is_mine ? (
                <button type="button" className="btn-quiet hover:text-danger" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                  {t('open.delete')}
                </button>
              ) : (
                <button type="button" className="btn-quiet" onClick={() => setReportOpen(true)}>
                  <Flag className="h-4 w-4" aria-hidden />
                  {t('open.report')}
                </button>
              )}
            </div>
          </div>
        )}
      />

      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        onReport={async (reason, details) => {
          await ensureSession()
          return reportWallTreasure(id, reason, details)
        }}
        onRemoved={onRemoved}
      />
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title={t('open.delete')}>
        <p className="text-ink/90">{t('wall.deleteConfirm')}</p>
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
