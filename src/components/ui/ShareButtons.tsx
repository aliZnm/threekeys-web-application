import { Share2 } from 'lucide-react'
import { useI18n } from '../../hooks/useI18n'
import { canNativeShare, nativeShare, shareTargets, type ShareTarget } from '../../lib/share'
import type { TranslationKey } from '../../locales'

const LABELS: Record<ShareTarget['key'], TranslationKey> = {
  x: 'share.onX',
  whatsapp: 'share.onWhatsApp',
  telegram: 'share.onTelegram',
  facebook: 'share.onFacebook',
  snapchat: 'share.onSnapchat',
}

function Glyph({ k }: { k: ShareTarget['key'] }) {
  const common = { className: 'h-4 w-4', fill: 'currentColor', 'aria-hidden': true } as const
  switch (k) {
    case 'x':
      return <svg viewBox="0 0 24 24" {...common}><path d="M17.5 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L1.8 3h6.4l4.4 5.9L17.5 3Zm-1.1 16.2h1.7L7.7 4.7H5.9l10.5 14.5Z" /></svg>
    case 'whatsapp':
      return <svg viewBox="0 0 24 24" {...common}><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.7-.3-1.4-.7-2-1.3-.6-.5-1-1.1-1.4-1.8-.1-.2 0-.4.1-.5l.4-.4.3-.4v-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.6.6-.9 1.4-.9 2.2.1 1 .5 2 1.1 2.8 1.2 1.7 2.7 3 4.6 3.7.5.2 1 .4 1.5.5.6.2 1.2.1 1.7-.1.5-.2 1-.6 1.2-1.1l.1-.8c0-.1-.2-.2-.5-.3Z" /></svg>
    case 'telegram':
      return <svg viewBox="0 0 24 24" {...common}><path d="M21.9 4.3 18.8 19c-.2 1-.8 1.3-1.7.8l-4.6-3.4-2.2 2.1c-.2.2-.5.4-.9.4l.3-4.7 8.5-7.7c.4-.3-.1-.5-.6-.2L7.1 13 2.6 11.6c-1-.3-1-1 .2-1.4L20.6 3.4c.8-.3 1.5.2 1.3.9Z" /></svg>
    case 'facebook':
      return <svg viewBox="0 0 24 24" {...common}><path d="M14 8V6.2c0-.8.2-1.2 1.4-1.2H17V2h-2.6C11.3 2 10 3.5 10 6v2H8v3h2v11h4V11h2.7l.3-3h-3Z" /></svg>
    case 'snapchat':
      return <svg viewBox="0 0 24 24" {...common}><path d="M12 2.5c2.9 0 5 2.2 5 5.1v2.1c.4.2.9.1 1.3-.1.6-.2 1.1.5.6.9-.5.4-1.3.6-1.8.9.4 1.2 1.6 2.6 3.2 3 .5.1.5.8 0 1-1 .4-1.6.4-1.8.9-.1.4 0 .9-.6.9-.5 0-1.2-.2-2 .1-1 .4-1.8 1.8-3.9 1.8s-2.9-1.4-3.9-1.8c-.8-.3-1.5-.1-2-.1-.6 0-.5-.5-.6-.9-.2-.5-.8-.5-1.8-.9-.5-.2-.5-.9 0-1 1.6-.4 2.8-1.8 3.2-3-.5-.3-1.3-.5-1.8-.9-.5-.4 0-1.1.6-.9.4.2.9.3 1.3.1V7.6c0-2.9 2.1-5.1 5-5.1Z" /></svg>
  }
}

export function ShareButtons({ text, url, className = '' }: { text: string; url: string; className?: string }) {
  const { t } = useI18n()
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {canNativeShare() && (
        <button type="button" onClick={() => void nativeShare({ text, url })} className="btn-ghost min-h-11 px-4 py-2 text-sm">
          <Share2 className="h-4 w-4" aria-hidden />
          {t('share.shareNative')}
        </button>
      )}
      {shareTargets(text, url).map((target) => (
        <a
          key={target.key}
          href={target.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-gold/25 px-3 text-sm text-gold-light transition-colors hover:border-gold-light hover:bg-gold/10"
          aria-label={t(LABELS[target.key])}
          title={t(LABELS[target.key])}
        >
          <Glyph k={target.key} />
        </a>
      ))}
    </div>
  )
}
