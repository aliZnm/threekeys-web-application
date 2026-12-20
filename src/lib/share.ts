export interface ShareTarget {
  key: 'x' | 'whatsapp' | 'telegram' | 'facebook' | 'snapchat'
  href: string
}

export function shareTargets(text: string, url: string): ShareTarget[] {
  const t = encodeURIComponent(text)
  const u = encodeURIComponent(url)
  return [
    { key: 'x', href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { key: 'whatsapp', href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { key: 'telegram', href: `https://t.me/share/url?url=${u}&text=${t}` },
    { key: 'facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { key: 'snapchat', href: `https://www.snapchat.com/scan?attachmentUrl=${u}` },
  ]
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

export function canNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function'
}

export async function nativeShare(data: { text: string; url: string; file?: File }): Promise<boolean> {
  if (!canNativeShare()) return false
  try {
    if (data.file && navigator.canShare?.({ files: [data.file] })) {
      await navigator.share({ files: [data.file], text: `${data.text} ${data.url}` })
    } else {
      await navigator.share({ text: data.text, url: data.url })
    }
    return true
  } catch {
    return false // user cancelled
  }
}
