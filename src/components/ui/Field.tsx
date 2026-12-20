import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { charLength } from '@shared/text.ts'
import { useI18n } from '../../hooks/useI18n'

interface BaseProps {
  label: string
  hint?: ReactNode
  error?: string | null
  optional?: boolean
  max?: number
  /** Extra content rendered under the input (e.g. privacy notice). */
  after?: ReactNode
}

function Counter({ value, max }: { value: string; max: number }) {
  const { t, formatNumber } = useI18n()
  const n = charLength(value)
  return (
    <span className={`text-xs tabular-nums ${n > max ? 'text-danger' : 'text-muted'}`} aria-hidden>
      {t('common.charCount', { count: formatNumber(n), max: formatNumber(max) })}
    </span>
  )
}

function Label({ id, label, optional }: { id: string; label: string; optional?: boolean }) {
  const { t } = useI18n()
  return (
    <label htmlFor={id} className="field-label">
      {label}
      {optional && <span className="ms-2 text-xs font-normal text-muted">({t('common.optional')})</span>}
    </label>
  )
}

export function TextField({ label, hint, error, optional, max, after, className = '', ...rest }: BaseProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const hintId = `${id}-hint`
  const errId = `${id}-err`
  const value = typeof rest.value === 'string' ? rest.value : ''
  return (
    <div className={className}>
      <div className="flex items-end justify-between gap-2">
        <Label id={id} label={label} optional={optional} />
        {max && <Counter value={value} max={max} />}
      </div>
      <input
        id={id}
        className="field"
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? hintId : '', error ? errId : ''].filter(Boolean).join(' ') || undefined}
        {...rest}
      />
      {hint && <p id={hintId} className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <p id={errId} role="alert" className="mt-1.5 text-sm text-danger">{error}</p>}
      {after}
    </div>
  )
}

export function TextArea({ label, hint, error, optional, max, className = '', ...rest }: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  const errId = `${id}-err`
  const hintId = `${id}-hint`
  const value = typeof rest.value === 'string' ? rest.value : ''
  return (
    <div className={className}>
      <div className="flex items-end justify-between gap-2">
        <Label id={id} label={label} optional={optional} />
        {max && <Counter value={value} max={max} />}
      </div>
      <textarea
        id={id}
        className="field min-h-32 resize-y leading-relaxed"
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? hintId : '', error ? errId : ''].filter(Boolean).join(' ') || undefined}
        {...rest}
      />
      {hint && <p id={hintId} className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <p id={errId} role="alert" className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  )
}

export function Toggle({ label, help, checked, onChange, disabled }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <label htmlFor={id} className="font-medium text-ink">{label}</label>
        {help && <p className="mt-0.5 text-sm text-muted">{help}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50 ${checked ? 'border-gold bg-gold/80' : 'border-gold/25 bg-night'}`}
      >
        <span className={`absolute top-0.5 h-5.5 w-5.5 rounded-full bg-parchment shadow transition-all ${checked ? 'start-[1.45rem]' : 'start-0.5'}`} />
      </button>
    </div>
  )
}
