export function formatDate(iso: string, locale: string) {
  try {
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

export function formatNumber(n: number, locale: string) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar' : 'en').format(n)
}
