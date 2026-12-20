import { useEffect } from 'react'
import { useI18n } from './useI18n'

/** Sets document.title (and the description meta) for the current page. */
export function useDocumentTitle(title?: string, description?: string) {
  const { t } = useI18n()
  useEffect(() => {
    document.title = title ? `${title} · ThreeKeys` : t('meta.title')
    const meta = document.querySelector('meta[name="description"]')
    meta?.setAttribute('content', description ?? t('meta.description'))
  }, [title, description, t])
}
