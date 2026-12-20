import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../../hooks/useI18n'
import { copyText } from '../../lib/share'

export function CopyLinkField({ url, label }: { url: string; label: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    if (await copyText(url)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }
  return (
    <div>
      <span className="sr-only" id="copy-label">{label}</span>
      <div className="flex items-stretch gap-2 rounded-2xl border border-gold/30 bg-night/80 p-1.5 ps-4">
        <input
          readOnly
          value={url.replace(/^https?:\/\//, '')}
          aria-labelledby="copy-label"
          className="w-full min-w-0 flex-1 bg-transparent text-sm text-gold-light outline-none sm:text-base"
          dir="ltr"
          onFocus={(e) => e.currentTarget.select()}
        />
        <button type="button" onClick={copy} className="btn-gold min-h-11 shrink-0 px-4 py-2 text-sm" aria-live="polite">
          {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          {copied ? t('common.copied') : t('common.copy')}
        </button>
      </div>
    </div>
  )
}
