import { describe, expect, it } from 'vitest'
import en from '../../src/locales/en'
import ar from '../../src/locales/ar'

function leaves(obj: object, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string') out[prefix + k] = v
    else Object.assign(out, leaves(v as object, `${prefix}${k}.`))
  }
  return out
}

describe('translations', () => {
  const e = leaves(en)
  const a = leaves(ar)
  it('has the same keys in English and Arabic', () => {
    expect(Object.keys(a).sort()).toEqual(Object.keys(e).sort())
  })
  it('keeps the same placeholders in both languages', () => {
    for (const key of Object.keys(e)) {
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
      expect({ key, ph: ph(a[key]) }).toEqual({ key, ph: ph(e[key]) })
    }
  })
  it('has no empty strings', () => {
    for (const [k, v] of Object.entries({ ...e, ...a })) expect({ k, empty: v.trim() === '' }).toEqual({ k, empty: false })
  })
})
