import { CheckCircle2, EyeOff, Lock } from 'lucide-react'
import { Link } from 'react-router'
import { useI18n } from '../hooks/useI18n'
import { formatDate } from '../lib/format'
import type { TranslationKey } from '../locales'
import type { MessageStatus, TreasureSummary } from '../types'
import { ChestIllustration, type ChestVisualState } from './ui/ChestIllustration'
import { GoldenKeyIcon } from './ui/GoldenKeyIcon'

const VISUAL: Record<MessageStatus, ChestVisualState> = { unopened: 'unopened', opened: 'opened', solved: 'solved', failed: 'failed' }
const STATUS_KEY: Record<MessageStatus, TranslationKey> = {
  unopened: 'room.statusUnopened',
  opened: 'room.statusOpened',
  solved: 'room.statusSolved',
  failed: 'room.statusFailed',
}

/** Lightweight (SVG + CSS) chest preview. The 3D scene only loads on the opening page. */
export function TreasureCard({ treasure, index }: { treasure: TreasureSummary; index: number }) {
  const { t, locale, keysText } = useI18n()
  const date = formatDate(treasure.created_at, locale)
  const status = t(STATUS_KEY[treasure.status])
  const s = treasure.status
  return (
    <li className="animate-rise" style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}>
      <Link
        to={`/room/${treasure.id}`}
        className={`group relative flex h-full flex-col items-center rounded-3xl border px-3 pb-4 pt-3 text-center transition-all duration-300 hover:-translate-y-1 ${
          s === 'unopened'
            ? 'border-gold/40 bg-gradient-to-b from-plum/70 to-night-2 shadow-glow'
            : s === 'solved'
              ? 'border-gold/50 bg-night-2'
              : s === 'failed'
                ? 'border-white/5 bg-night/80'
                : 'border-gold/15 bg-night-2'
        }`}
        aria-label={t('room.openChest', { date, status })}
      >
        {s === 'unopened' && <span className="absolute end-3 top-3 h-2.5 w-2.5 rounded-full bg-gold-light shadow-[0_0_10px_#f4d98c]" aria-hidden />}
        <ChestIllustration
          style={treasure.chest_style}
          state={VISUAL[s]}
          className={`w-full max-w-40 transition-transform duration-300 group-hover:scale-105 ${s === 'unopened' ? 'animate-glow' : ''} ${s === 'failed' ? 'opacity-80' : ''}`}
        />
        <p className={`mt-1 text-sm font-semibold ${s === 'failed' ? 'text-muted' : 'text-gold-light'}`}>{status}</p>
        <p className="text-xs text-muted">{t('room.received', { date })}</p>

        <div className="mt-3 flex items-center gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <GoldenKeyIcon key={i} className={`w-7 rtl:-scale-x-100 ${i < treasure.attempts_remaining && s !== 'solved' ? '' : 'opacity-25 grayscale'}`} />
          ))}
        </div>
        <p className="mt-1 text-[11px] text-muted">{s === 'solved' ? t('room.statusSolved') : keysText(treasure.attempts_remaining)}</p>

        <p className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] ${s === 'solved' ? 'bg-gold/15 text-gold-light' : s === 'failed' ? 'bg-white/5 text-muted' : 'bg-white/5 text-ink/70'}`}>
          {s === 'solved' ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : s === 'failed' ? <Lock className="h-3.5 w-3.5" aria-hidden /> : <EyeOff className="h-3.5 w-3.5" aria-hidden />}
          {s === 'solved' ? t('open.revealAgain') : s === 'failed' ? t('room.identityUnknown') : t('room.identityHidden')}
        </p>
      </Link>
    </li>
  )
}
