import { afterAll, describe, expect, it } from 'vitest'
import { admin, asAnon, asUser, closePool, createUser, expectPgError, fingerprint, submit } from './helpers'

afterAll(closePool)

describe('submit_message: anonymous submission', () => {
  it('stores the message, keeps the name in message_secrets only, and returns nothing sensitive', async () => {
    const r = await createUser(undefined, 'Sarah')
    const res = await submit({ username: r.username.toUpperCase(), sender: '  Jamie   Lee ', message: 'You are great', clue: 'We met at the library', style: 'royal' })
    expect(res).toEqual({ ok: true, recipient: 'Sarah' })
    const msg = await asUser<Record<string, unknown>>(r.id, `select * from public.messages where recipient_id = $1`, [r.id])
    expect(msg.rows[0]).toMatchObject({ message_body: 'You are great', clue: 'We met at the library', chest_style: 'royal', status: 'unopened', attempts_remaining: 3 })
    expect(JSON.stringify(msg.rows[0])).not.toMatch(/jamie/i)
    const secret = await admin(`select sender_name, normalized_sender_name from public.message_secrets where message_id = $1`, [msg.rows[0].id])
    expect(secret.rows[0]).toEqual({ sender_name: 'Jamie Lee', normalized_sender_name: 'jamie lee' })
  })

  it('cannot be called by anonymous or authenticated clients directly', async () => {
    const r = await createUser()
    await expectPgError(asAnon(`select public.submit_message($1,'a','b',null,'classic',$2)`, [r.username, fingerprint()]), 'permission denied')
    await expectPgError(asUser(r.id, `select public.submit_message($1,'a','b',null,'classic',$2)`, [r.username, fingerprint()]), 'permission denied')
    await expectPgError(asAnon(`insert into public.messages (recipient_id, message_body) values ($1, 'x')`, [r.id]), 'permission denied')
  })

  it('validates recipient and limits', async () => {
    const r = await createUser()
    await expectPgError(submit({ username: 'no_such_user_xyz' }), 'recipient_unavailable')
    await expectPgError(submit({ username: r.username, sender: '' }), 'invalid_sender_name')
    await expectPgError(submit({ username: r.username, sender: 'x'.repeat(51) }), 'invalid_sender_name')
    await expectPgError(submit({ username: r.username, message: '   ' }), 'invalid_message')
    await expectPgError(submit({ username: r.username, message: 'x'.repeat(501) }), 'invalid_message')
    await expectPgError(submit({ username: r.username, clue: 'x'.repeat(101) }), 'invalid_clue')
    await expectPgError(submit({ username: r.username, style: 'golden' }), 'invalid_chest_style')
    await expectPgError(submit({ username: r.username, message: 'see http://a.com and http://b.com and www.c.net' }), 'too_many_links')
    // Exactly at the limits is fine.
    await submit({ username: r.username, sender: 'n'.repeat(50), message: 'm'.repeat(500), clue: 'c'.repeat(100) })
  })

  it('sanitises control characters and bidi overrides', async () => {
    const r = await createUser()
    await submit({ username: r.username, sender: 'Eve\u202Etxt', message: 'Hello\u0001\u202E there\n\n\n\nfriend', clue: '  a\nclue ' })
    const msg = await asUser<{ message_body: string; clue: string }>(r.id, `select message_body, clue from public.messages where recipient_id = $1`, [r.id])
    expect(msg.rows[0].message_body).toBe('Hello there\n\nfriend')
    expect(msg.rows[0].clue).toBe('a clue')
  })

  it('respects disabled inboxes and disabled profiles', async () => {
    const r = await createUser()
    await asUser(r.id, `update public.profiles set accepting_messages = false where id = $1`, [r.id])
    await expectPgError(submit({ username: r.username }), 'recipient_unavailable')
    await asUser(r.id, `update public.profiles set accepting_messages = true, profile_enabled = false where id = $1`, [r.id])
    await expectPgError(submit({ username: r.username }), 'recipient_unavailable')
  })

  it('rejects duplicate submissions', async () => {
    const r = await createUser()
    const fp = fingerprint()
    await submit({ username: r.username, message: 'Same words', fp })
    await expectPgError(submit({ username: r.username, message: 'same words', fp }), 'duplicate')
    // A longer identical message from anyone within an hour is treated as a spam wave.
    const long = 'This exact long message is being pasted by many accounts at once.'
    await submit({ username: r.username, message: long })
    await expectPgError(submit({ username: r.username, message: long }), 'duplicate')
  })

  it('rate limits a single sender per recipient and overall', async () => {
    const r = await createUser()
    const fp = fingerprint()
    for (let i = 0; i < 4; i += 1) await submit({ username: r.username, fp })
    await expectPgError(submit({ username: r.username, fp }), 'rate_limited')

    const fp2 = fingerprint()
    const recipients = await Promise.all(Array.from({ length: 7 }, () => createUser()))
    for (let i = 0; i < 6; i += 1) await submit({ username: recipients[i].username, fp: fp2 })
    await expectPgError(submit({ username: recipients[6].username, fp: fp2 }), 'rate_limited')
  })

  it('applies rate limits race-free under concurrent submissions', async () => {
    const r = await createUser()
    const fp = fingerprint()
    const results = await Promise.all(
      Array.from({ length: 10 }, () => submit({ username: r.username, fp }).then(() => 'ok', (e: Error) => e.message)),
    )
    expect(results.filter((x) => x === 'ok')).toHaveLength(4)
    expect(results.filter((x) => x.includes('rate_limited'))).toHaveLength(6)
  })

  it('requires a fingerprint from the Edge Function', async () => {
    const r = await createUser()
    await expectPgError(submit({ username: r.username, fp: '' }), 'missing_fingerprint')
  })
})
