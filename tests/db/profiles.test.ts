import { afterAll, describe, expect, it } from 'vitest'
import { admin, asAnon, asUser, closePool, createUser, expectPgError, sendTreasure, uniq } from './helpers'

afterAll(closePool)

describe('profiles & usernames', () => {
  it('creates a lower-cased profile from sign-up metadata', async () => {
    const name = uniq('Mixed')
    const user = await createUser(name.replace('m', 'M'))
    const res = await asUser<{ username: string }>(user.id, `select username from public.profiles where id = $1`, [user.id])
    expect(res.rows[0].username).toBe(name.toLowerCase())
  })

  it('treats usernames case-insensitively and keeps them unique', async () => {
    const name = uniq('dup')
    await createUser(name)
    const second = await createUser(name.toUpperCase())
    // Sign-up still succeeds, but no profile is created for the clash.
    const res = await admin(`select 1 from public.profiles where id = $1`, [second.id])
    expect(res.rowCount).toBe(0)
    await expectPgError(asUser(second.id, `select public.claim_username($1)`, [name.toUpperCase()]), 'username_taken')
    const ok = await asUser<{ username: string }>(second.id, `select (public.claim_username($1, 'Second')).username`, [`${name}_2`.slice(0, 20)])
    expect(ok.rows[0].username).toBe(`${name}_2`.slice(0, 20))
  })

  it('validates username format and reserved names', async () => {
    const user = await createUser()
    await expectPgError(asUser(user.id, `select public.claim_username('ab')`), 'invalid_username')
    await expectPgError(asUser(user.id, `select public.claim_username('has space')`), 'invalid_username')
    await expectPgError(asUser(user.id, `select public.claim_username('bad-dash')`), 'invalid_username')
    await expectPgError(asUser(user.id, `select public.claim_username('admin')`), 'username_reserved')
    await expectPgError(asAnon(`select public.claim_username('someone')`), 'permission denied')
  })

  it('reports username availability to anonymous visitors', async () => {
    const user = await createUser()
    const taken = await asAnon<{ username_available: boolean }>(`select public.username_available($1)`, [user.username.toUpperCase()])
    expect(taken.rows[0].username_available).toBe(false)
    const free = await asAnon<{ username_available: boolean }>(`select public.username_available($1)`, [uniq('free')])
    expect(free.rows[0].username_available).toBe(true)
    const reserved = await asAnon<{ username_available: boolean }>(`select public.username_available('support')`)
    expect(reserved.rows[0].username_available).toBe(false)
  })

  it('exposes only minimal public profile fields and hides disabled profiles', async () => {
    const user = await createUser(undefined, 'Sarah')
    const res = await asAnon(`select * from public.get_public_profile($1)`, [user.username.toUpperCase()])
    expect(res.rows).toEqual([{ username: user.username, display_name: 'Sarah', accepting_messages: true }])
    await asUser(user.id, `update public.profiles set profile_enabled = false where id = $1`, [user.id])
    const hidden = await asAnon(`select * from public.get_public_profile($1)`, [user.username])
    expect(hidden.rowCount).toBe(0)
  })

  it('blocks anonymous reads of profiles and cross-user profile reads', async () => {
    const a = await createUser()
    const b = await createUser()
    await expectPgError(asAnon(`select * from public.profiles`), 'permission denied')
    const res = await asUser(a.id, `select * from public.profiles where id = $1`, [b.id])
    expect(res.rowCount).toBe(0)
    const upd = await asUser(a.id, `update public.profiles set display_name = 'hacked' where id = $1`, [b.id])
    expect(upd.rowCount).toBe(0)
  })

  it('only lets owners update safe columns', async () => {
    const a = await createUser()
    await asUser(a.id, `update public.profiles set display_name = 'New Name', accepting_messages = false where id = $1`, [a.id])
    await expectPgError(asUser(a.id, `update public.profiles set username = 'stolen' where id = $1`, [a.id]), 'permission denied')
    await expectPgError(asUser(a.id, `update public.profiles set id = gen_random_uuid() where id = $1`, [a.id]), 'permission denied')
  })

  it('deletes the whole account and everything it owns', async () => {
    const user = await createUser()
    const id = await sendTreasure(user, 'Someone')
    await asUser(user.id, `select public.delete_my_account()`)
    expect((await admin(`select 1 from auth.users where id = $1`, [user.id])).rowCount).toBe(0)
    expect((await admin(`select 1 from public.profiles where id = $1`, [user.id])).rowCount).toBe(0)
    expect((await admin(`select 1 from public.messages where id = $1`, [id])).rowCount).toBe(0)
    expect((await admin(`select 1 from public.message_secrets where message_id = $1`, [id])).rowCount).toBe(0)
  })
})
