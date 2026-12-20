import { afterAll, describe, expect, it } from 'vitest'
import { normalizeSenderName, sanitizeMultiline, sanitizeSingleLine } from '../../supabase/functions/_shared/text'
import { admin, closePool } from './helpers'

afterAll(closePool)

const NAMES = [
  'Sarah Connor', '  sarah   CONNOR ', 'ÉMILE Zola', 'Ｆｕｌｌ Ｗｉｄｔｈ', 'أحمد', 'أَحْمَد', 'محمـــد', 'اسامة', 'أسامه',
  'ﻣﺤﻤﺪ', 'مُحَمَّد\u00A0\u00A0علي', 'Zero\u200BWidth', 'tab\tname', 'line\nbreak', 'İstanbul', 'ΣΊΣΥΦΟΣ', 'José', 'Jose\u0301',
  'Ali\u202E', '\u0627\u0644\u0644\u0647', 'O\u2019Brien', 'Nguyễn Văn', '李小龙',
]

describe('normalisation parity between TypeScript and Postgres', () => {
  it('produces identical normalized names', async () => {
    for (const name of NAMES) {
      const res = await admin<{ n: string }>(`select public.normalize_sender_name($1) as n`, [name])
      expect({ name, value: normalizeSenderName(name) }).toEqual({ name, value: res.rows[0].n })
    }
  })

  it('produces identical sanitised text', async () => {
    const samples = ['Hello\u0001\u202E there\n\n\n\nfriend', '  a\nclue ', 'tab\there', 'x\r\ny', 'trailing   \nspaces', 'a    b']
    for (const s of samples) {
      const res = await admin<{ m: string; l: string }>(`select public.sanitize_text($1, true) as m, public.sanitize_text($1, false) as l`, [s])
      expect({ s, m: sanitizeMultiline(s), l: sanitizeSingleLine(s) }).toEqual({ s, m: res.rows[0].m, l: res.rows[0].l })
    }
  })
})
