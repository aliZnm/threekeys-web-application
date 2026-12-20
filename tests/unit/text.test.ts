import { describe, expect, it } from 'vitest'
import { charLength, isValidUsername, normalizeSenderName, validateSubmission } from '../../supabase/functions/_shared/text'

describe('shared text helpers', () => {
  it('normalises names', () => {
    expect(normalizeSenderName('  Sarah   CONNOR ')).toBe('sarah connor')
    expect(normalizeSenderName('مُحَمَّـد')).toBe('محمد')
    expect(normalizeSenderName('أحمد')).not.toBe(normalizeSenderName('احمد'))
  })

  it('validates usernames', () => {
    expect(isValidUsername('Sarah_99')).toBe(true)
    expect(isValidUsername('ab')).toBe(false)
    expect(isValidUsername('with-dash')).toBe(false)
    expect(isValidUsername('x'.repeat(21))).toBe(false)
  })

  it('counts code points like Postgres', () => {
    expect(charLength('😀😀')).toBe(2)
    expect(charLength('مرحبا')).toBe(5)
  })

  it('validates a submission', () => {
    const ok = validateSubmission({ username: 'Sarah', senderName: ' Ann ', message: 'Hi', clue: ' ', chestStyle: undefined })
    expect(ok).toEqual({ ok: true, value: { username: 'sarah', senderName: 'Ann', message: 'Hi', clue: null, chestStyle: 'classic' } })
    expect(validateSubmission({ username: 'sarah', senderName: 'A', message: '😀'.repeat(500) }).ok).toBe(true)
    expect(validateSubmission({ username: 'sarah', senderName: 'A', message: '😀'.repeat(501) }).ok).toBe(false)
    expect(validateSubmission({ username: 'sarah', senderName: '\u0640\u064B', message: 'x' })).toMatchObject({ ok: false, field: 'senderName' })
  })
})
