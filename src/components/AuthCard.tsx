import type { ReactNode } from 'react'
import { BackendNotice } from './ui/BackendNotice'
import { LogoMark } from './ui/Logo'

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 sm:py-12">
      <div className="panel px-5 py-8 sm:px-8">
        <LogoMark className="mx-auto h-12 w-12" />
        <h1 className="mt-4 text-center text-4xl font-semibold text-parchment">{title}</h1>
        {subtitle && <p className="mt-2 text-center text-sm text-muted">{subtitle}</p>}
        <BackendNotice className="mt-6" />
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
    </div>
  )
}

export function GoogleButton({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="btn-ghost w-full text-ink">
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
        <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.1 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7H12Z" />
        <path fill="#34A853" d="M3.2 7.3l3.2 2.4C7.3 7.6 9.4 6 12 6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.1 14.7 2 12 2 8.1 2 4.8 4.2 3.2 7.3Z" opacity=".9" />
      </svg>
      {label}
    </button>
  )
}

export function OrDivider({ label }: { label: string }) {
  return <div className="divider-ornament my-5 text-xs uppercase text-muted">{label}</div>
}
