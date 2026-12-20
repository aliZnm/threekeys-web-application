import { AlertTriangle, Info } from 'lucide-react'
import type { ReactNode } from 'react'

export function Notice({ tone = 'info', children, className = '' }: { tone?: 'info' | 'warn' | 'error'; children: ReactNode; className?: string }) {
  const styles = {
    info: 'border-gold/25 bg-gold/5 text-gold-light',
    warn: 'border-[#e7b35a]/40 bg-[#e7b35a]/10 text-[#f6d79a]',
    error: 'border-danger/40 bg-danger/10 text-[#ffd5c9]',
  }[tone]
  const Icon = tone === 'info' ? Info : AlertTriangle
  return (
    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${styles} ${className}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
