import { Check, Copy, Download, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../hooks/useI18n'
import { canNativeShare, copyText, nativeShare } from '../lib/share'
import { canvasToBlob, renderShareCard, type CardFormat } from '../lib/shareCard'
import type { ChestStyle, MessageStatus } from '../types'
import { ChestIllustration, type ChestVisualState } from './ui/ChestIllustration'
import { Dialog } from './ui/Dialog'
import { GoldenKeyIcon } from './ui/GoldenKeyIcon'
import { ShareButtons } from './ui/ShareButtons'
import { Spinner } from './ui/Spinner'

export interface ShareTreasure {
  message: string
  style: ChestStyle
  status: MessageStatus
  attemptsRemaining: number
  /** Only present when the identity was unlocked. Never sent anywhere. */
  senderName?: string | null
}

interface Props {
  open: boolean
  onClose: () => void
  /** Recipient's public treasure link, printed on the card. */
  link: string
  treasure?: ShareTreasure
}

export function ShareCardDialog({ open, onClose, link, treasure }: Props) {
  const { t, locale, formatNumber } = useI18n()
  const [format, setFormat] = useState<CardFormat>('post')
  const [includeMessage, setIncludeMessage] = useState(false)
  const [includeName, setIncludeName] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const chestRef = useRef<SVGSVGElement>(null)
  const keyRef = useRef<SVGSVGElement>(null)
  const brokenRef = useRef<SVGSVGElement>(null)

  const status = treasure?.status
  const visual: ChestVisualState = !treasure ? 'unopened' : status === 'solved' ? 'solved' : status === 'failed' ? 'failed' : status === 'opened' ? 'opened' : 'unopened'
  const headline = !treasure
    ? t('share.cardHeadlineInvite')
    : status === 'solved'
      ? t('share.cardHeadlineSolved')
      : status === 'failed'
        ? t('share.cardHeadlineFailed')
        : t('share.cardHeadlineReceived')
  const caption = !treasure ? t('share.textInvite') : status === 'solved' ? t('share.textSolved') : status === 'failed' ? t('share.textFailed') : t('share.textReceived')
  const canIncludeName = status === 'solved' && !!treasure?.senderName

  useEffect(() => {
    if (!open) return
    let cancelled = false
    let url: string | null = null
    const run = async () => {
      // wait one frame so the hidden SVG sources are mounted
      await new Promise((r) => requestAnimationFrame(() => r(null)))
      if (!chestRef.current || !keyRef.current || !brokenRef.current) return
      setBusy(true)
      try {
        const canvas = await renderShareCard({
          format,
          headline,
          message: treasure && includeMessage ? treasure.message : null,
          fromLine: canIncludeName && includeName ? t('share.cardFrom', { name: treasure!.senderName! }) : null,
          keysRemaining: treasure ? treasure.attemptsRemaining : 3,
          keysLine: treasure && status !== 'solved' ? t('share.cardKeys', { count: formatNumber(treasure.attemptsRemaining) }) : null,
          ctaLabel: t('share.cardCta'),
          link,
          locale,
          chestSvg: chestRef.current,
          keySvg: keyRef.current,
          brokenKeySvg: brokenRef.current,
        })
        const blob = await canvasToBlob(canvas)
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setPreview(url)
        setFile(new File([blob], `threekeys-${format}.png`, { type: 'image/png' }))
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void run()
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [open, format, includeMessage, includeName, headline, link, locale, treasure, canIncludeName, status, t, formatNumber])

  const download = () => {
    if (!preview) return
    const a = document.createElement('a')
    a.href = preview
    a.download = `threekeys-${format}.png`
    a.click()
  }

  const copyCaption = async () => {
    if (await copyText(`${caption} ${link}`)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={treasure ? t('share.title') : t('share.inviteTitle')} wide>
      {/* SVG sources rasterised into the card */}
      <div className="hidden" aria-hidden>
        <ChestIllustration ref={chestRef} style={treasure?.style ?? 'classic'} state={visual} staticRender />
        <GoldenKeyIcon ref={keyRef} />
        <GoldenKeyIcon ref={brokenRef} muted />
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
        <div className="relative flex items-center justify-center rounded-2xl border border-gold/15 bg-night p-3">
          {preview ? (
            <img src={preview} alt={t('share.preview')} className={`max-h-[56dvh] w-auto rounded-lg shadow-2xl transition-opacity ${busy ? 'opacity-60' : ''}`} />
          ) : (
            <div className="flex h-72 items-center justify-center text-gold"><Spinner className="h-7 w-7" /></div>
          )}
        </div>

        <div className="space-y-5">
          <fieldset>
            <legend className="field-label">{t('share.formatLabel')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['post', 'story'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={format === f}
                  onClick={() => setFormat(f)}
                  className={`min-h-11 rounded-xl border px-3 text-sm transition-colors ${format === f ? 'border-gold bg-gold/15 text-gold-light' : 'border-gold/20 text-muted hover:text-ink'}`}
                >
                  {f === 'post' ? t('share.formatSquare') : t('share.formatStory')}
                </button>
              ))}
            </div>
          </fieldset>

          {treasure && (
            <div className="space-y-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-[#d4af37]" checked={includeMessage} onChange={(e) => setIncludeMessage(e.target.checked)} />
                {t('share.includeMessage')}
              </label>
              {canIncludeName && (
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                  <input type="checkbox" className="h-5 w-5 accent-[#d4af37]" checked={includeName} onChange={(e) => setIncludeName(e.target.checked)} />
                  {t('share.includeName')}
                </label>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={download} disabled={!preview || busy} className="btn-gold">
              <Download className="h-4 w-4" aria-hidden />
              {t('share.download')}
            </button>
            {canNativeShare() && (
              <button type="button" disabled={!file || busy} onClick={() => void nativeShare({ text: caption, url: link, file: file ?? undefined })} className="btn-ghost">
                <Share2 className="h-4 w-4" aria-hidden />
                {t('share.shareNative')}
              </button>
            )}
          </div>

          <div className="rounded-2xl border border-gold/15 bg-night/60 p-4">
            <p className="text-sm text-ink/90">{caption}</p>
            <button type="button" onClick={copyCaption} className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-gold-light hover:underline">
              {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copied ? t('common.copied') : t('share.copyText')}
            </button>
          </div>

          <ShareButtons text={caption} url={link} />
          <p className="text-xs leading-relaxed text-muted">{t('share.instagramHint')}</p>
        </div>
      </div>
    </Dialog>
  )
}
