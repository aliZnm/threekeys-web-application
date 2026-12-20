import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useI18n } from '../../hooks/useI18n'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
}

/** Accessible modal built on the native <dialog> element (focus trap + Esc). */
export function Dialog({ open, onClose, title, children, wide = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useI18n()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className={`m-auto w-[calc(100%-1.5rem)] ${wide ? 'max-w-3xl' : 'max-w-md'} max-h-[92dvh] overflow-y-auto rounded-3xl border border-gold/20 bg-night-2 p-0 text-ink shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-[2px]`}
    >
      {open && (
        <div className="p-5 sm:p-7">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-2xl font-semibold text-gold-light">{title}</h2>
            <button type="button" onClick={onClose} className="-m-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-ink" aria-label={t('common.close')}>
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
