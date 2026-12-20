import { CHEST_STYLES } from '@shared/text.ts'
import { useI18n } from '../hooks/useI18n'
import type { TranslationKey } from '../locales'
import type { ChestStyle } from '../types'
import { ChestIllustration } from './ui/ChestIllustration'

const NAMES: Record<ChestStyle, [TranslationKey, TranslationKey]> = {
  classic: ['send.styleClassic', 'send.styleClassicDesc'],
  royal: ['send.styleRoyal', 'send.styleRoyalDesc'],
  midnight: ['send.styleMidnight', 'send.styleMidnightDesc'],
}

export function ChestStylePicker({ value, onChange, disabled }: { value: ChestStyle; onChange: (s: ChestStyle) => void; disabled?: boolean }) {
  const { t } = useI18n()
  return (
    <fieldset disabled={disabled}>
      <legend className="field-label">{t('send.chestLabel')}</legend>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {CHEST_STYLES.map((style) => {
          const selected = value === style
          return (
            <label
              key={style}
              className={`group relative flex cursor-pointer flex-col items-center rounded-2xl border px-1.5 pb-2.5 pt-2 text-center transition-all ${selected ? 'border-gold bg-gold/10 shadow-glow' : 'border-gold/15 hover:border-gold/40'}`}
            >
              <input type="radio" name="chest-style" value={style} checked={selected} onChange={() => onChange(style)} className="sr-only" />
              <ChestIllustration style={style} state="closed" className="w-full max-w-24 transition-transform group-hover:-translate-y-0.5" />
              <span className={`mt-1 text-sm font-medium ${selected ? 'text-gold-light' : 'text-ink'}`}>{t(NAMES[style][0])}</span>
              <span className="hidden text-[11px] leading-tight text-muted sm:block">{t(NAMES[style][1])}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
