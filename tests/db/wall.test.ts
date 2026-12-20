import { afterAll, describe, expect, it } from 'vitest'
import { admin, asAnon, asUser, closePool, expectPgError } from './helpers'

afterAll(closePool)

/** A Supabase anonymous session: an auth user with no email and no profile. */
async function createUser() {
  const res = await admin<{ id: string }>(`insert into auth.users (email, raw_user_meta_data) values (null, '{}') returning id`)
  return { id: res.rows[0].id }
}

type GuessRes = { result: string; attempts_remaining: number; sender_name?: string }

async function post(authorId: string, opts: { to?: string; sender?: string; message?: string; clue?: string | null; style?: string } = {}) {
  const res = await asUser<{ id: string }>(
    authorId,
    `select public.post_public_treasure($1, $2, $3, $4, $5) as id`,
    [opts.to ?? 'Sara', opts.sender ?? 'Omar', opts.message ?? `wall msg ${Math.random()}`, opts.clue ?? null, opts.style ?? 'classic'],
  )
  return res.rows[0].id
}

async function wallGuess(userId: string, id: string, value: string) {
  const res = await asUser<{ r: GuessRes }>(userId, `select public.guess_public_treasure($1, $2) as r`, [id, value])
  return res.rows[0].r
}

async function read(userId: string | null, id: string) {
  const sql = `select * from public.get_public_treasure($1)`
  const res = userId ? await asUser(userId, sql, [id]) : await asAnon(sql, [id])
  return res.rows[0]
}

describe('public wall: posting', () => {
  it('lets an anonymous session post and stores the name only in the secrets table', async () => {
    const a = await createUser()
    const id = await post(a.id, { to: '  Sara   from class ', sender: 'Omar  Ali', message: 'You are kind', clue: 'Same bus' })
    const t = await admin(`select * from public.public_treasures where id = $1`, [id])
    expect(t.rows[0]).toMatchObject({ recipient_name: 'Sara from class', message_body: 'You are kind', clue: 'Same bus', author_id: a.id })
    expect(Object.keys(t.rows[0])).not.toContain('sender_name')
    const s = await admin(`select sender_name, normalized_sender_name from public.public_treasure_secrets where treasure_id = $1`, [id])
    expect(s.rows[0]).toEqual({ sender_name: 'Omar Ali', normalized_sender_name: 'omar ali' })
  })

  it('rejects requests with no session at all', async () => {
    await expectPgError(asAnon(`select public.post_public_treasure('Sara', 'Omar', 'hi')`), /permission denied/)
  })

  it('validates every field', async () => {
    const a = await createUser()
    await expectPgError(post(a.id, { to: '   ' }), 'invalid_recipient_name')
    await expectPgError(post(a.id, { to: 'x'.repeat(51) }), 'invalid_recipient_name')
    await expectPgError(post(a.id, { sender: '' }), 'invalid_sender_name')
    await expectPgError(post(a.id, { message: 'y'.repeat(501) }), 'invalid_message')
    await expectPgError(post(a.id, { clue: 'z'.repeat(101) }), 'invalid_clue')
    await expectPgError(post(a.id, { style: 'gold' }), 'invalid_chest_style')
    await expectPgError(post(a.id, { message: 'see a.com b.com c.com' }), 'too_many_links')
  })

  it('rate-limits and blocks duplicates per author', async () => {
    const a = await createUser()
    const text = `Exactly the same treasure text, long enough to count ${Math.random()}`
    await post(a.id, { message: text })
    await expectPgError(post(a.id, { message: text }), 'duplicate')
    for (let i = 0; i < 4; i++) await post(a.id)
    await expectPgError(post(a.id), 'rate_limited')
  })

  it('refuses blocked sessions', async () => {
    const a = await createUser()
    await admin(`insert into public.sender_blocks (sender_fingerprint, reason) values ($1, 'test')`, [`user:${a.id}`])
    await expectPgError(post(a.id), 'submission_rejected')
  })
})

describe('public wall: reading', () => {
  it('shows every treasure to everyone, with no sender name or author', async () => {
    const a = await createUser()
    const id = await post(a.id, { to: 'WallReader', sender: 'Hidden Person', message: 'readable by all' })
    for (const viewer of [null, (await createUser()).id]) {
      const t = await read(viewer, id)
      expect(t).toMatchObject({ recipient_name: 'WallReader', message_body: 'readable by all', my_status: 'unopened', my_attempts: 3, is_mine: false })
      expect(t.revealed_name).toBeNull()
      expect(JSON.stringify(t)).not.toContain('Hidden Person')
      expect(JSON.stringify(t)).not.toContain(a.id)
    }
    const list = await asAnon(`select * from public.list_public_treasures(null, 60, 0)`)
    const row = list.rows.find((r) => r.id === id)
    expect(row).toMatchObject({ recipient_name: 'WallReader', my_status: 'unopened', is_mine: false })
    expect(JSON.stringify(list.rows)).not.toContain('Hidden Person')
  })

  it('searches by recipient name, treating the search as plain text', async () => {
    const a = await createUser()
    const tag = `Zed${Math.random().toString(36).slice(2, 8)}`
    const id = await post(a.id, { to: `${tag} 100%` })
    const hit = await asAnon(`select id from public.list_public_treasures($1)`, [tag.toLowerCase()])
    expect(hit.rows.map((r) => r.id)).toEqual([id])
    const pct = await asAnon(`select id from public.list_public_treasures($1)`, [`${tag} 100%`])
    expect(pct.rows.map((r) => r.id)).toEqual([id])
    const none = await asAnon(`select id from public.list_public_treasures($1)`, [`${tag}_x`])
    expect(none.rows).toHaveLength(0)
  })

  it('marks the author’s own treasures and shows them their own name', async () => {
    const a = await createUser()
    const id = await post(a.id, { sender: 'Me Myself' })
    const t = await read(a.id, id)
    expect(t.is_mine).toBe(true)
    expect(t.revealed_name).toBe('Me Myself')
  })

  it('keeps the tables closed to direct access', async () => {
    const u = await createUser()
    for (const table of ['public_treasures', 'public_treasure_secrets', 'public_treasure_guesses']) {
      await expectPgError(asAnon(`select * from public.${table}`), /permission denied/)
      await expectPgError(asUser(u.id, `select * from public.${table}`), /permission denied/)
      await expectPgError(asUser(u.id, `delete from public.${table}`), /permission denied/)
    }
    await expectPgError(asUser(u.id, `update public.public_treasure_guesses set attempts_remaining = 3`), /permission denied/)
  })
})

describe('public wall: guessing (three keys per viewer)', () => {
  it('reveals the name only to the viewer who guessed it', async () => {
    const a = await createUser()
    const id = await post(a.id, { sender: 'Layla' })
    const noor = await createUser()
    const ali = await createUser()
    expect(await wallGuess(noor.id, id, ' LAYLA ')).toEqual({ result: 'correct', attempts_remaining: 2, sender_name: 'Layla' })
    expect((await read(noor.id, id)).revealed_name).toBe('Layla')
    expect((await read(noor.id, id)).my_status).toBe('solved')
    const forAli = await read(ali.id, id)
    expect(forAli.revealed_name).toBeNull()
    expect(forAli.my_attempts).toBe(3)
    expect(forAli.solved_count).toBe('1')
    expect((await read(null, id)).revealed_name).toBeNull()
  })

  it('gives each viewer their own keys', async () => {
    const a = await createUser()
    const id = await post(a.id, { sender: 'Omar' })
    const ali = await createUser()
    expect(await wallGuess(ali.id, id, 'Yousef')).toEqual({ result: 'incorrect', attempts_remaining: 2 })
    expect(await wallGuess(ali.id, id, 'Khalid')).toEqual({ result: 'incorrect', attempts_remaining: 1 })
    expect(await wallGuess(ali.id, id, 'Hamad')).toEqual({ result: 'failed', attempts_remaining: 0 })
    await expectPgError(wallGuess(ali.id, id, 'Omar'), 'no_attempts_left')
    expect((await read(ali.id, id)).revealed_name).toBeNull()
    // someone else still has all three keys
    const noor = await createUser()
    expect((await read(noor.id, id)).my_attempts).toBe(3)
    expect(await wallGuess(noor.id, id, 'omar')).toMatchObject({ result: 'correct', sender_name: 'Omar' })
  })

  it('does not let the author guess, or requests with no session', async () => {
    const a = await createUser()
    const id = await post(a.id)
    await expectPgError(wallGuess(a.id, id, 'Omar'), 'own_treasure')
    await expectPgError(asAnon(`select public.guess_public_treasure($1, 'Omar')`, [id]), /permission denied/)
  })

  it('refuses guesses after solving and on missing treasures', async () => {
    const a = await createUser()
    const id = await post(a.id, { sender: 'Rana' })
    const v = await createUser()
    await wallGuess(v.id, id, 'Rana')
    await expectPgError(wallGuess(v.id, id, 'Rana'), 'already_solved')
    await expectPgError(wallGuess(v.id, '00000000-0000-0000-0000-000000000000', 'x'), 'not_found')
  })

  it('opening is idempotent and gives three keys', async () => {
    const a = await createUser()
    const id = await post(a.id)
    const v = await createUser()
    await asUser(v.id, `select public.open_public_treasure($1)`, [id])
    await asUser(v.id, `select public.open_public_treasure($1)`, [id])
    expect(await read(v.id, id)).toMatchObject({ my_status: 'opened', my_attempts: 3 })
  })

  it('uses exactly three keys under 10 simultaneous wrong guesses', async () => {
    const a = await createUser()
    const id = await post(a.id, { sender: 'Racer' })
    const v = await createUser()
    const results = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => wallGuess(v.id, id, `wrong ${i}`)))
    const ok = results.filter((r): r is PromiseFulfilledResult<GuessRes> => r.status === 'fulfilled').map((r) => r.value.result)
    expect(ok.sort()).toEqual(['failed', 'incorrect', 'incorrect'])
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(7)
    expect(await read(v.id, id)).toMatchObject({ my_status: 'failed', my_attempts: 0 })
  })
})

describe('public wall: delete and community reports', () => {
  it('lets only the author delete', async () => {
    const a = await createUser()
    const other = await createUser()
    const id = await post(a.id)
    await expectPgError(asUser(other.id, `select public.delete_my_public_treasure($1)`, [id]), 'not_found')
    await asUser(a.id, `select public.delete_my_public_treasure($1)`, [id])
    expect(await read(null, id)).toBeUndefined()
  })

  it('removes a treasure once 3 different people report it', async () => {
    const a = await createUser()
    const id = await post(a.id, { message: 'mean words' })
    const [r1, r2, r3] = [await createUser(), await createUser(), await createUser()]
    const report = async (uid: string) =>
      (await asUser<{ r: { removed: boolean } }>(uid, `select public.report_public_treasure($1, 'harassment', 'not nice') as r`, [id])).rows[0].r
    expect(await report(r1.id)).toEqual({ removed: false })
    // reporting twice counts once
    expect(await report(r1.id)).toEqual({ removed: false })
    expect(await report(r2.id)).toEqual({ removed: false })
    expect(await read(null, id)).toBeDefined()
    expect(await report(r3.id)).toEqual({ removed: true })
    expect(await read(null, id)).toBeUndefined()
  })

  it('counts simultaneous reports correctly and keeps reports private', async () => {
    const a = await createUser()
    const id = await post(a.id)
    const reporters = await Promise.all(Array.from({ length: 5 }, () => createUser()))
    const results = await Promise.allSettled(
      reporters.map((r) => asUser(r.id, `select public.report_public_treasure($1, 'spam') as r`, [id])),
    )
    const removed = results.filter((r) => r.status === 'fulfilled' && r.value.rows[0].r.removed).length
    expect(removed).toBe(1) // the third report removes it; later ones find nothing
    expect(await read(null, id)).toBeUndefined()
    await expectPgError(asUser(reporters[0].id, `select * from public.wall_reports`), /permission denied/)
    await expectPgError(asAnon(`select * from public.wall_reports`), /permission denied/)
  })

  it('does not let authors report their own treasure', async () => {
    const a = await createUser()
    const id = await post(a.id)
    await expectPgError(asUser(a.id, `select public.report_public_treasure($1, 'spam')`, [id]), 'own_treasure')
  })

  it('removing a session removes its treasures and its keys', async () => {
    const a = await createUser()
    const id = await post(a.id)
    const v = await createUser()
    const theirs = await post(v.id)
    await wallGuess(v.id, id, 'nope')
    await admin(`delete from auth.users where id = $1`, [v.id])
    expect(await read(null, theirs)).toBeUndefined()
    const left = await admin(`select count(*)::int as n from public.public_treasure_guesses where user_id = $1`, [v.id])
    expect(left.rows[0].n).toBe(0)
  })
})
