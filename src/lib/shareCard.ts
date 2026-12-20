// Renders share cards with the Canvas 2D API: no external services and no
// DOM screenshot library. Vector artwork (chest, keys) is rasterised from
// the same SVG components used across the app.

export type CardFormat = 'post' | 'story'

export interface CardContent {
  format: CardFormat
  headline: string
  /** Optional message excerpt (only when the recipient opts in). */
  message?: string | null
  /** Optional revealed sender line (only for solved chests, opt-in). */
  fromLine?: string | null
  keysLine?: string | null
  keysRemaining?: number | null
  ctaLabel: string
  link: string
  locale: 'en' | 'ar'
  chestSvg: SVGSVGElement
  keySvg: SVGSVGElement
  brokenKeySvg: SVGSVGElement
}

const SIZES: Record<CardFormat, { w: number; h: number }> = {
  post: { w: 1080, h: 1350 },
  story: { w: 1080, h: 1920 },
}

function svgToImage(svg: SVGSVGElement, width: number, height: number): Promise<HTMLImageElement> {
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.setAttribute('width', String(width))
  clone.setAttribute('height', String(height))
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const xml = new XMLSerializer().serializeToString(clone)
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = (e) => {
      URL.revokeObjectURL(url)
      reject(e)
    }
    img.src = url
  })
}

/** Greedy word wrap that also breaks very long words (e.g. CJK or URLs). */
export function wrapText(ctx: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/(\s+)/).filter((w) => w.length > 0)
    let line = ''
    for (const word of words) {
      const candidate = line + word
      if (ctx.measureText(candidate.trim()).width <= maxWidth) {
        line = candidate
        continue
      }
      if (line.trim()) lines.push(line.trim())
      line = ''
      if (ctx.measureText(word.trim()).width <= maxWidth) {
        line = word.trimStart()
      } else {
        let chunk = ''
        for (const ch of Array.from(word.trim())) {
          if (ctx.measureText(chunk + ch).width > maxWidth) {
            lines.push(chunk)
            chunk = ch
          } else chunk += ch
        }
        line = chunk
      }
    }
    if (line.trim()) lines.push(line.trim())
  }
  return lines
}

function fonts(locale: 'en' | 'ar') {
  return locale === 'ar'
    ? { serif: '"Amiri", "Cormorant Garamond", serif', sans: '"IBM Plex Sans Arabic", "Inter", sans-serif' }
    : { serif: '"Cormorant Garamond", "Amiri", Georgia, serif', sans: '"Inter", "IBM Plex Sans Arabic", system-ui, sans-serif' }
}

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export async function renderShareCard(c: CardContent): Promise<HTMLCanvasElement> {
  const { w, h } = SIZES[c.format]
  const f = fonts(c.locale)
  await Promise.all(
    [`600 80px ${f.serif}`, `400 40px ${f.sans}`, `500 40px ${f.sans}`, `italic 500 40px ${f.serif}`].map((spec) =>
      document.fonts?.load(spec).catch(() => undefined),
    ),
  )

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const story = c.format === 'story'

  // background
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#0B0D17')
  bg.addColorStop(0.55, '#151827')
  bg.addColorStop(1, '#211A38')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const glow = ctx.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.42, w * 0.7)
  glow.addColorStop(0, 'rgba(212,175,55,0.28)')
  glow.addColorStop(1, 'rgba(212,175,55,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  const rand = seeded(9)
  for (let i = 0; i < 140; i += 1) {
    ctx.fillStyle = `rgba(245,232,206,${0.15 + rand() * 0.5})`
    const r = rand() < 0.85 ? 1.4 : 2.6
    ctx.beginPath()
    ctx.arc(rand() * w, rand() * h, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // gold frame with corner ornaments
  const inset = 44
  ctx.strokeStyle = 'rgba(212,175,55,0.55)'
  ctx.lineWidth = 2
  ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2)
  ctx.strokeStyle = 'rgba(212,175,55,0.25)'
  ctx.strokeRect(inset + 12, inset + 12, w - (inset + 12) * 2, h - (inset + 12) * 2)
  ctx.fillStyle = '#D4AF37'
  for (const [x, y] of [
    [inset, inset],
    [w - inset, inset],
    [inset, h - inset],
    [w - inset, h - inset],
  ]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.PI / 4)
    ctx.fillRect(-9, -9, 18, 18)
    ctx.restore()
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ;(ctx as CanvasRenderingContext2D & { direction: CanvasDirection }).direction = 'inherit'

  // brand
  let y = story ? 190 : 150
  ctx.font = `600 64px "Cormorant Garamond", serif`
  const brand = ctx.createLinearGradient(0, y - 60, 0, y + 10)
  brand.addColorStop(0, '#FFF1BF')
  brand.addColorStop(0.5, '#F4D98C')
  brand.addColorStop(1, '#B8932A')
  ctx.fillStyle = brand
  ctx.fillText('ThreeKeys', w / 2, y)

  // headline
  y += story ? 120 : 96
  ctx.fillStyle = '#F5E8CE'
  ctx.font = `600 ${story ? 84 : 74}px ${f.serif}`
  const headLines = wrapText(ctx, c.headline, w - 220)
  for (const line of headLines.slice(0, 3)) {
    ctx.fillText(line, w / 2, y)
    y += story ? 92 : 80
  }

  // chest artwork
  const chestW = story ? 620 : c.message ? 430 : 560
  const chestH = (chestW * 230) / 240
  const chestImg = await svgToImage(c.chestSvg, chestW, chestH)
  y += story ? 20 : 0
  ctx.drawImage(chestImg, (w - chestW) / 2, y, chestW, chestH)
  y += chestH + (story ? 30 : 10)

  // keys
  if (c.keysRemaining !== null && c.keysRemaining !== undefined) {
    const kw = 150
    const kh = (kw * 48) / 128
    const [intact, broken] = await Promise.all([svgToImage(c.keySvg, kw, kh), svgToImage(c.brokenKeySvg, kw, kh)])
    const gap = 36
    const total = kw * 3 + gap * 2
    for (let i = 0; i < 3; i += 1) {
      ctx.globalAlpha = i < c.keysRemaining ? 1 : 0.35
      ctx.drawImage(i < c.keysRemaining ? intact : broken, (w - total) / 2 + i * (kw + gap), y, kw, kh)
    }
    ctx.globalAlpha = 1
    y += kh + 50
    if (c.keysLine) {
      ctx.fillStyle = '#F4D98C'
      ctx.font = `500 34px ${f.sans}`
      ctx.fillText(c.keysLine, w / 2, y)
      y += 30
    }
  }

  // revealed sender (opt-in)
  if (c.fromLine) {
    y += 40
    ctx.fillStyle = '#F4D98C'
    ctx.font = `italic 600 52px ${f.serif}`
    ctx.fillText(c.fromLine, w / 2, y)
    y += 20
  }

  // message parchment (opt-in)
  const footerTop = h - (story ? 300 : 230)
  if (c.message) {
    y += 46
    const boxX = 120
    const boxW = w - 240
    ctx.font = `400 ${story ? 40 : 36}px ${f.sans}`
    const lineH = story ? 58 : 52
    const maxLines = Math.max(2, Math.floor((footerTop - y - 90) / lineH))
    let lines = wrapText(ctx, c.message, boxW - 100)
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines)
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s*\S*$/, '')}…`
    }
    const boxH = lines.length * lineH + 80
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 16
    const parchment = ctx.createLinearGradient(0, y, 0, y + boxH)
    parchment.addColorStop(0, '#FBF2DC')
    parchment.addColorStop(1, '#EBD7AE')
    ctx.fillStyle = parchment
    ctx.beginPath()
    ctx.roundRect(boxX, y, boxW, boxH, 28)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#3B2A17'
    let ly = y + 40 + lineH * 0.72
    for (const line of lines) {
      ctx.fillText(line, w / 2, ly)
      ly += lineH
    }
  }

  // footer CTA
  ctx.fillStyle = '#9CA3AF'
  ctx.font = `400 34px ${f.sans}`
  ctx.fillText(c.ctaLabel, w / 2, footerTop + 70)
  ctx.fillStyle = '#F4D98C'
  ctx.font = `600 44px "Inter", sans-serif`
  const link = c.link.replace(/^https?:\/\//, '')
  let linkSize = 44
  while (ctx.measureText(link).width > w - 200 && linkSize > 26) {
    linkSize -= 2
    ctx.font = `600 ${linkSize}px "Inter", sans-serif`
  }
  ctx.fillText(link, w / 2, footerTop + 130)
  return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'))
}
