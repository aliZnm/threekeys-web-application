import { ImagePlus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ShareCardDialog } from '../components/ShareCardDialog'
import { TreasureCard } from '../components/TreasureCard'
import { ChestIllustration } from '../components/ui/ChestIllustration'
import { CopyLinkField } from '../components/ui/CopyLinkField'
import { Notice } from '../components/ui/Notice'
import { RichText } from '../components/ui/RichText'
import { ShareButtons } from '../components/ui/ShareButtons'
import { PageLoader, Spinner } from '../components/ui/Spinner'
import { useAuth } from '../hooks/useAuth'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { profileUrl } from '../lib/env'
import type { TranslationKey } from '../locales'
import { errorKey } from '../services/errors'
import { countTreasures, listTreasures } from '../services/messages'
import type { RoomFilter, TreasureSummary } from '../types'

const FILTERS: { key: RoomFilter; label: TranslationKey }[] = [
  { key: 'all', label: 'room.filterAll' },
  { key: 'unopened', label: 'room.filterUnopened' },
  { key: 'unsolved', label: 'room.filterUnsolved' },
  { key: 'solved', label: 'room.filterSolved' },
]

export default function TreasureRoomPage() {
  const { t, formatNumber } = useI18n()
  const { profile } = useAuth()
  const [filter, setFilter] = useState<RoomFilter>('all')
  const [items, setItems] = useState<TreasureSummary[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [counts, setCounts] = useState<Record<RoomFilter, number> | null>(null)
  const [inviteOpen, setInviteOpen] = useState(false)
  useDocumentTitle(t('room.title'))

  const load = useCallback(
    async (f: RoomFilter, p: number) => {
      const res = await listTreasures(f, p)
      setItems((prev) => (p === 0 ? res.items : [...prev, ...res.items]))
      setHasMore(res.hasMore)
      setPage(p)
    },
    [],
  )

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    load(filter, 0)
      .catch((err) => active && setError(t(errorKey(err))))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [filter, load, t])

  useEffect(() => {
    countTreasures().then(setCounts, () => setCounts(null))
  }, [])

  const more = async () => {
    setLoadingMore(true)
    try {
      await load(filter, page + 1)
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setLoadingMore(false)
    }
  }

  if (!profile) return <PageLoader />
  const link = profileUrl(profile.username)
  const settingsLink = <Link to="/settings" className="underline underline-offset-2">{t('room.manage')}</Link>
  const empty = !loading && items.length === 0

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
      <header className="pt-2 text-center sm:text-start">
        <p className="text-sm text-muted" dir="auto">{t('room.greeting', { name: profile.display_name })}</p>
        <h1 className="mt-1 font-display text-5xl font-semibold text-parchment">{t('room.title')}</h1>
      </header>

      <div className="mt-4 space-y-2">
        {!profile.accepting_messages && <Notice tone="warn"><RichText text={t('room.inboxPaused')} values={{ link: settingsLink }} /></Notice>}
        {!profile.profile_enabled && <Notice tone="warn"><RichText text={t('room.profileHidden')} values={{ link: settingsLink }} /></Notice>}
      </div>

      <section className="panel relative mt-6 overflow-hidden px-5 py-6 sm:px-8" aria-labelledby="link-title">
        <div className="pointer-events-none absolute -end-16 -top-16 h-48 w-48 rounded-full bg-gold/10 blur-3xl" aria-hidden />
        <div className="grid items-center gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0">
            <h2 id="link-title" className="font-display text-2xl font-semibold text-gold-light">{t('room.linkLabel')}</h2>
            <p className="mb-3 mt-1 text-sm text-muted">{t('room.linkHelp')}</p>
            <CopyLinkField url={link} label={t('room.linkLabel')} />
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <ShareButtons text={t('share.textInvite')} url={link} />
            <button type="button" className="btn-ghost" onClick={() => setInviteOpen(true)}>
              <ImagePlus className="h-4 w-4" aria-hidden />
              {t('room.shareInvite')}
            </button>
          </div>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t('room.filtersLabel')} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm transition-colors ${filter === f.key ? 'border-gold bg-gold/15 text-gold-light' : 'border-gold/15 text-muted hover:text-ink'}`}
            >
              {t(f.label)}
              {counts && <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs tabular-nums">{formatNumber(counts[f.key])}</span>}
            </button>
          ))}
        </div>
      </div>

      {error && <Notice tone="error" className="mt-6">{error}</Notice>}

      {loading ? (
        <div className="flex justify-center py-20 text-gold"><Spinner className="h-8 w-8" /></div>
      ) : empty ? (
        <div className="mx-auto max-w-md py-14 text-center">
          <ChestIllustration state="closed" className="mx-auto w-44 opacity-80" />
          <h2 className="mt-5 text-3xl font-semibold text-parchment">{filter === 'all' ? t('room.emptyTitle') : t('room.emptyFilter')}</h2>
          {filter === 'all' && <p className="mt-2 text-muted">{t('room.emptyBody')}</p>}
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {items.map((item, i) => (
            <TreasureCard key={item.id} treasure={item} index={i} />
          ))}
        </ul>
      )}

      {hasMore && !loading && (
        <div className="mt-8 flex justify-center">
          <button type="button" onClick={more} disabled={loadingMore} className="btn-ghost">
            {loadingMore && <Spinner />}
            {t('room.loadMore')}
          </button>
        </div>
      )}

      <ShareCardDialog open={inviteOpen} onClose={() => setInviteOpen(false)} link={link} />
    </div>
  )
}
