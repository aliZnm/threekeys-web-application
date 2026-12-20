import { Feather, Search } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { WallCard } from '../components/WallCard'
import { BackendNotice } from '../components/ui/BackendNotice'
import { ChestIllustration } from '../components/ui/ChestIllustration'
import { Notice } from '../components/ui/Notice'
import { Spinner } from '../components/ui/Spinner'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useI18n } from '../hooks/useI18n'
import { isBackendConfigured } from '../lib/env'
import { errorKey } from '../services/errors'
import { listWall } from '../services/wall'
import type { WallTreasureSummary } from '../types'

export default function WallPage() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [draft, setDraft] = useState(query)
  const [items, setItems] = useState<WallTreasureSummary[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useDocumentTitle(t('wall.title'))

  const load = useCallback(async (q: string, p: number) => {
    const res = await listWall(q, p)
    setItems((prev) => (p === 0 ? res.items : [...prev, ...res.items]))
    setHasMore(res.hasMore)
    setPage(p)
  }, [])

  useEffect(() => {
    if (!isBackendConfigured) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError(null)
    load(query, 0)
      .catch((err) => active && setError(t(errorKey(err))))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [query, load, t])

  // Search as you type, after a short pause.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (draft.trim() === query) return
      setParams(draft.trim() ? { q: draft.trim() } : {}, { replace: true })
    }, 350)
    return () => window.clearTimeout(id)
  }, [draft, query, setParams])

  const more = async () => {
    setLoadingMore(true)
    try {
      await load(query, page + 1)
    } catch (err) {
      setError(t(errorKey(err)))
    } finally {
      setLoadingMore(false)
    }
  }

  const empty = !loading && !error && items.length === 0

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
      <header className="flex flex-col items-center gap-4 pt-2 text-center sm:flex-row sm:items-end sm:justify-between sm:text-start">
        <div className="min-w-0">
          <p className="text-sm uppercase tracking-[0.2em] text-gold/80 rtl:tracking-normal">{t('wall.hero')}</p>
          <h1 className="mt-1 font-display text-5xl font-semibold text-parchment">{t('wall.title')}</h1>
          <p className="mt-2 max-w-2xl text-muted">{t('wall.subtitle')}</p>
          <p className="mt-1 text-xs text-muted/80">{t('wall.anonNote')}</p>
        </div>
        <Link to="/wall/new" className="btn-gold shrink-0">
          <Feather className="h-4 w-4" aria-hidden />
          {t('wall.write')}
        </Link>
      </header>

      {!isBackendConfigured && <BackendNotice className="mt-6" />}

      <form role="search" className="mt-6" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="wall-search" className="sr-only">{t('wall.searchLabel')}</label>
        <div className="relative">
          <Search className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="wall-search"
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t('wall.searchPlaceholder')}
            maxLength={50}
            dir="auto"
            className="field ps-12"
          />
        </div>
      </form>

      {error && <Notice tone="error" className="mt-6">{error}</Notice>}

      {loading ? (
        <div className="flex justify-center py-20 text-gold"><Spinner className="h-8 w-8" /></div>
      ) : empty ? (
        <div className="mx-auto max-w-md py-14 text-center">
          <ChestIllustration state="closed" className="mx-auto w-44 opacity-80" />
          <p className="mt-5 text-xl text-parchment" dir="auto">{query ? t('wall.emptySearch', { query }) : t('wall.empty')}</p>
          <Link to="/wall/new" className="btn-ghost mt-6">
            <Feather className="h-4 w-4" aria-hidden />
            {t('wall.write')}
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {items.map((item, i) => (
            <WallCard key={item.id} treasure={item} index={i} />
          ))}
        </ul>
      )}

      {hasMore && !loading && (
        <div className="mt-8 flex justify-center">
          <button type="button" onClick={more} disabled={loadingMore} className="btn-ghost">
            {loadingMore && <Spinner />}
            {t('wall.loadMore')}
          </button>
        </div>
      )}
    </div>
  )
}
