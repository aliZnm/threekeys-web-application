import { afterAll, describe, expect, it } from 'vitest'
import { admin, asUser, closePool, createUser, expectPgError, guess, sendTreasure } from './helpers'

afterAll(closePool)

async function messageState(userId: string, id: string) {
  const res = await asUser<{ status: string; attempts_remaining: number; solved_at: Date | null; failed_at: Date | null }>(
    userId,
    `select status, attempts_remaining, solved_at, failed_at from public.messages where id = $1`,
    [id],
  )
  return res.rows[0]
}

describe('guess_sender: secure guessing', () => {
  it('reveals the sender on a correct first guess and consumes one key', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Sarah Connor')
    const res = await guess(r.id, id, 'Sarah Connor')
    expect(res).toEqual({ result: 'correct', attempts_remaining: 2, sender_name: 'Sarah Connor' })
    const state = await messageState(r.id, id)
    expect(state.status).toBe('solved')
    expect(state.solved_at).not.toBeNull()
  })

  it('normalises case, surrounding and repeated whitespace', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Sarah   Connor')
    const res = await guess(r.id, id, '   sARAH connor  ')
    expect(res.result).toBe('correct')
    expect(res.sender_name).toBe('Sarah Connor')
  })

  it('accepts a correct guess on the third attempt', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Omar')
    expect(await guess(r.id, id, 'Ali')).toEqual({ result: 'incorrect', attempts_remaining: 2 })
    expect(await guess(r.id, id, 'Omer')).toEqual({ result: 'incorrect', attempts_remaining: 1 })
    expect(await guess(r.id, id, 'omar')).toEqual({ result: 'correct', attempts_remaining: 0, sender_name: 'Omar' })
    expect((await messageState(r.id, id)).status).toBe('solved')
  })

  it('locks the identity forever after three incorrect guesses', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Layla')
    expect((await guess(r.id, id, 'A')).result).toBe('incorrect')
    expect((await guess(r.id, id, 'B')).result).toBe('incorrect')
    const last = await guess(r.id, id, 'C')
    expect(last).toEqual({ result: 'failed', attempts_remaining: 0 })
    const state = await messageState(r.id, id)
    expect(state.status).toBe('failed')
    expect(state.attempts_remaining).toBe(0)
    // Even the correct name no longer works, and the name cannot be retrieved.
    await expectPgError(guess(r.id, id, 'Layla'), 'no_attempts_left')
    await expectPgError(asUser(r.id, `select public.get_revealed_sender($1)`, [id]), 'not_found')
    // The message itself stays readable.
    const msg = await asUser(r.id, `select message_body from public.messages where id = $1`, [id])
    expect(msg.rowCount).toBe(1)
  })

  it('persists attempts across sessions (refresh/new tab cannot restore keys)', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Nadia')
    await guess(r.id, id, 'wrong')
    // A "refresh" is just a new request: state comes from the database.
    expect((await messageState(r.id, id)).attempts_remaining).toBe(2)
    await guess(r.id, id, 'still wrong')
    expect((await messageState(r.id, id)).attempts_remaining).toBe(1)
  })

  it('gives no similarity hints for wrong guesses', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Jonathan')
    const near = await guess(r.id, id, 'Jonatha')
    const far = await guess(r.id, id, 'Zzz')
    expect(Object.keys(near).sort()).toEqual(['attempts_remaining', 'result'])
    expect(Object.keys(far).sort()).toEqual(['attempts_remaining', 'result'])
    expect(near.result).toBe('incorrect')
  })

  it('rejects empty or oversized guesses without consuming a key', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Kim')
    await expectPgError(guess(r.id, id, '   '), 'invalid_guess')
    await expectPgError(guess(r.id, id, 'x'.repeat(200)), 'invalid_guess')
    expect((await messageState(r.id, id)).attempts_remaining).toBe(3)
  })

  it('rejects guesses on an already solved chest', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Kim')
    await guess(r.id, id, 'kim')
    await expectPgError(guess(r.id, id, 'kim'), 'already_solved')
  })

  it('lets the recipient view the revealed name again after solving', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Yusuf Ahmed')
    await expectPgError(asUser(r.id, `select public.get_revealed_sender($1)`, [id]), 'not_found')
    await guess(r.id, id, 'yusuf ahmed')
    const res = await asUser<{ get_revealed_sender: string }>(r.id, `select public.get_revealed_sender($1)`, [id])
    expect(res.rows[0].get_revealed_sender).toBe('Yusuf Ahmed')
  })

  it('handles Arabic names: ignores tashkeel/tatweel but keeps letters distinct', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'مُحَمَّد  علي')
    // Alef maksura (ى) instead of yaa (ي) is a different letter -> incorrect.
    expect((await guess(r.id, id, 'محمد على')).result).toBe('incorrect')
    // Tatweel, harakat and extra spaces are ignored -> correct.
    const ok = await guess(r.id, id, '  محمـــد   عَلي ')
    expect(ok.result).toBe('correct')
    expect(ok.sender_name).toBe('مُحَمَّد علي')
  })

  it('keeps hamza, taa marbuta and alef maksura meaningful', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'أسامة')
    expect((await guess(r.id, id, 'اسامة')).result).toBe('incorrect')
    expect((await guess(r.id, id, 'أسامه')).result).toBe('incorrect')
    expect((await guess(r.id, id, 'أسامة')).result).toBe('correct')
  })
})

describe('guess_sender: concurrency', () => {
  it('serialises simultaneous wrong guesses so exactly three keys are consumed', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Concurrent Carl')
    const attempts = Array.from({ length: 12 }, (_, i) => guess(r.id, id, `wrong ${i}`).then(
      (v) => v.result,
      (e: Error) => (e.message.includes('no_attempts_left') ? 'rejected' : `error:${e.message}`),
    ))
    const results = await Promise.all(attempts)
    expect(results.filter((x) => x === 'incorrect')).toHaveLength(2)
    expect(results.filter((x) => x === 'failed')).toHaveLength(1)
    expect(results.filter((x) => x === 'rejected')).toHaveLength(9)
    const state = await messageState(r.id, id)
    expect(state).toMatchObject({ status: 'failed', attempts_remaining: 0 })
  })

  it('never both reveals and fails under a race of right and wrong guesses', async () => {
    const r = await createUser()
    const id = await sendTreasure(r, 'Racer')
    const guesses = ['a', 'b', 'racer', 'c', 'd', 'racer', 'e']
    const results = await Promise.all(
      guesses.map((g) => guess(r.id, id, g).then((v) => v.result, (e: Error) => e.message)),
    )
    const state = await messageState(r.id, id)
    const correct = results.filter((x) => x === 'correct').length
    if (state.status === 'solved') {
      expect(correct).toBe(1)
      expect(results).not.toContain('failed')
    } else {
      expect(state.status).toBe('failed')
      expect(correct).toBe(0)
    }
    const consumed = results.filter((x) => ['correct', 'incorrect', 'failed'].includes(x)).length
    expect(consumed).toBe(3 - state.attempts_remaining)
  })
})

describe('authorization around messages', () => {
  it('prevents other users from reading, guessing, revealing, opening or deleting', async () => {
    const owner = await createUser()
    const intruder = await createUser()
    const id = await sendTreasure(owner, 'Hidden Person')

    const read = await asUser(intruder.id, `select * from public.messages where id = $1`, [id])
    expect(read.rowCount).toBe(0)
    await expectPgError(guess(intruder.id, id, 'Hidden Person'), 'not_found')
    await expectPgError(asUser(intruder.id, `select public.open_message($1)`, [id]), 'not_found')
    await expectPgError(asUser(intruder.id, `select public.get_revealed_sender($1)`, [id]), 'not_found')
    const del = await asUser(intruder.id, `delete from public.messages where id = $1`, [id])
    expect(del.rowCount).toBe(0)
    expect((await messageState(owner.id, id)).attempts_remaining).toBe(3)
  })

  it('blocks direct access to message_secrets for every client role', async () => {
    const owner = await createUser()
    const id = await sendTreasure(owner, 'Secret Sam')
    await expectPgError(asUser(owner.id, `select * from public.message_secrets`), 'permission denied')
    await expectPgError(asUser(owner.id, `select sender_name from public.message_secrets where message_id = $1`, [id]), 'permission denied')
    await expectPgError(
      asUser(owner.id, `select public.normalize_sender_name(sender_name) from public.message_secrets`),
      'permission denied',
    )
  })

  it('does not let recipients tamper with attempts or status directly', async () => {
    const owner = await createUser()
    const id = await sendTreasure(owner, 'Tamper Tom')
    await guess(owner.id, id, 'nope')
    await expectPgError(
      asUser(owner.id, `update public.messages set attempts_remaining = 3 where id = $1`, [id]),
      'permission denied',
    )
    await expectPgError(
      asUser(owner.id, `update public.messages set status = 'opened' where id = $1`, [id]),
      'permission denied',
    )
    await expectPgError(
      asUser(owner.id, `insert into public.messages (recipient_id, message_body) values ($1, 'forged')`, [owner.id]),
      'permission denied',
    )
    expect((await messageState(owner.id, id)).attempts_remaining).toBe(2)
  })

  it('requires authentication for every recipient function', async () => {
    const owner = await createUser()
    const id = await sendTreasure(owner)
    const { asAnon } = await import('./helpers')
    for (const sql of [
      `select public.guess_sender($1, 'x')`,
      `select public.open_message($1)`,
      `select public.get_revealed_sender($1)`,
      `select public.report_message($1, 'spam')`,
    ]) {
      await expectPgError(asAnon(sql, [id]), 'permission denied')
    }
    await expectPgError(asAnon(`select * from public.messages`), 'permission denied')
  })

  it('open_message marks the chest opened once and is idempotent', async () => {
    const owner = await createUser()
    const id = await sendTreasure(owner)
    const first = await asUser<{ status: string; opened_at: Date }>(owner.id, `select (public.open_message($1)).*`, [id])
    expect(first.rows[0].status).toBe('opened')
    const second = await asUser<{ status: string; opened_at: Date }>(owner.id, `select (public.open_message($1)).*`, [id])
    expect(second.rows[0].opened_at.getTime()).toBe(first.rows[0].opened_at.getTime())
  })

  it('cascades message deletion to the protected secret', async () => {
    const owner = await createUser()
    const id = await sendTreasure(owner)
    const del = await asUser(owner.id, `delete from public.messages where id = $1`, [id])
    expect(del.rowCount).toBe(1)
    const secret = await admin(`select 1 from public.message_secrets where message_id = $1`, [id])
    expect(secret.rowCount).toBe(0)
  })
})
