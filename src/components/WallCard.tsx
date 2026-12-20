import { CheckCircle2, Feather, Lock, Unlock } from 'lucide-react'
import { Link } from 'react-router'
import { useI18n } from '../hooks/useI18n'
import { formatDate } from '../lib/format'
import type { TranslationKey } from '../locales'
import type { MessageStatus, WallTreasureSummary } from '../types'
import { ChestIllustration, type ChestVisualState } from './ui/ChestIllustration'
import { GoldenKeyIcon } from './ui/GoldenKeyIcon'

const VISUAL: Record<MessageStatus, ChestVisualState> = { unopened: 'unopened', opened: 'opened', solved: 'solved', failed: 'failed' }
const STATUS_KEY: Record<MessageStatus, TranslationKey> = {
  unopened: 'wall.statusNew',
  opened: 'room.statusOpened',
  solved: 'room.statusSolved',
  failed: 'room.statusFailed',
}

/** A chest on the public wall, showing the viewer's own progress. SVG only, no WebGL. */
export function WallCard({ treasure, index }: { treasure: WallTreasureSummary; index: number }) {
  const { t, locale, keysText, formatNumber } = useI18n()
  const s: MessageStatus = treasure.is_mine ? 'opened' : treasure.my_status
  const statusText = treasure.is_mine ? t('wall.yours') : t(STATUS_KEY[s])
  const date = formatDate(treasure.created_at, locale)
  return (
    <li className="animate-rise" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      <Link
        to={`/wall/${treasure.id}`}
        className={`group relative flex h-full flex-col items-center rounded-3xl border px-3 pb-4 pt-3 text-center transition-all duration-300 hover:-translate-y-1 ${
          s === 'unopened'
            ? 'border-gold/40 bg-gradient-to-b from-plum/70 to-night-2 shadow-glow'
            : s === 'solved'
              ? 'border-gold/50 bg-night-2'
              : s === 'failed'
                ? 'border-white/5 bg-night/80'
                : 'border-gold/15 bg-night-2'
        }`}
        aria-label={t('wall.openCard', { name: treasure.recipient_name, status: statusText })}
      >
        {s === 'unopened' && <span className="absolute end-3 top-3 h-2.5 w-2.5 rounded-full bg-gold-light shadow-[0_0_10px_#f4d98c]" aria-hidden />}

        <p dir="auto" className="w-full truncate px-4 font-display text-xl font-semibold text-parchment" title={treasure.recipient_name}>
          {t('wall.toName', { name: treasure.recipient_name })}
        </p>

        <ChestIllustration
          style={treasure.chest_style}
          state={VISUAL[s]}
          className={`mt-1 w-full max-w-36 transition-transform duration-300 group-hover:scale-105 ${s === 'unopened' ? 'animate-glow' : ''} ${s === 'failed' ? 'opacity-80' : ''}`}
        />

        <p className={`mt-1 text-sm font-semibold ${s === 'failed' ? 'text-muted' : 'text-gold-light'}`}>{statusText}</p>
        <p className="text-xs text-muted">{date}</p>

        {!treasure.is_mine && (
          <>
            <div className="mt-3 flex items-center gap-1" aria-hidden>
              {[0, 1, 2].map((i) => (
                <GoldenKeyIcon key={i} className={`w-7 rtl:-scale-x-100 ${i < treasure.my_attempts && s !== 'solved' ? '' : 'opacity-25 grayscale'}`} />
              ))}
            </div>
            <p className="mt-1 text-[11px] text-muted">{s === 'solved' ? t('room.statusSolved') : keysText(treasure.my_attempts)}</p>
          </>
        )}

        <p
          className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] ${
            treasure.is_mine ? 'bg-gold/15 text-gold-light' : s === 'solved' ? 'bg-gold/15 text-gold-light' : 'bg-white/5 text-ink/70'
          }`}
        >
          {treasure.is_mine ? (
            <Feather className="h-3.5 w-3.5" aria-hidden />
          ) : s === 'solved' ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
          ) : s === 'failed' ? (
            <Lock className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <Unlock className="h-3.5 w-3.5" aria-hidden />
          )}
          {t('wall.unlockedBy', { count: formatNumber(treasure.solved_count) })}
        </p>
      </Link>
    </li>
  )
}
