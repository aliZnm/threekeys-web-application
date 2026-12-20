import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { dictionaries, interpolate, LOCALES, lookup, type Locale, type TranslationKey } from '../locales'

const STORAGE_KEY = 'threekeys.locale'

interface I18nValue {
  locale: Locale
  dir: 'ltr' | 'rtl'
  setLocale: (l: Locale) => void
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  /** Pluralised "N keys left" text. */
  keysText: (count: number) => string
  formatNumber: (n: number) => string
}

const I18nContext = createContext<I18nValue | null>(null)

function initialLocale(): Locale {
  if (typeof window === 'undefined') return 'ar'
  const param = new URLSearchParams(window.location.search).get('lang')
  let stored: string | null = null
  try {
    if (param === 'ar' || param === 'en') {
      // An explicit ?lang= (e.g. from a shared link) becomes the saved preference.
      window.localStorage.setItem(STORAGE_KEY, param)
      return param
    }
    stored = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    /* storage unavailable (private mode) */
    if (param === 'ar' || param === 'en') return param
  }
  if (stored === 'ar' || stored === 'en') return stored
  return 'ar' // Arabic by default; English only when chosen or linked with ?lang=en
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)
  const dir = LOCALES.find((l) => l.code === locale)?.dir ?? 'ltr'

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = dir
  }, [locale, dir])

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l)
    try {
      window.localStorage.setItem(STORAGE_KEY, l)
    } catch {
      /* private mode */
    }
  }, [])

  const value = useMemo<I18nValue>(() => {
    const dict = dictionaries[locale]
    const t = (key: TranslationKey, vars?: Record<string, string | number>) => interpolate(lookup(dict, key), vars)
    const nf = new Intl.NumberFormat(locale)
    return {
      locale,
      dir,
      setLocale,
      t,
      formatNumber: (n) => nf.format(n),
      keysText: (count) => {
        if (count <= 0) return t('common.noKeysLeft')
        if (count === 1) return t('common.keyLeft')
        if (count === 2) return t('common.keysTwo')
        return t('common.keysLeft', { count: nf.format(count) })
      },
    }
  }, [locale, dir, setLocale])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
