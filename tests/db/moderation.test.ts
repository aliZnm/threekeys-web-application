import { afterAll, describe, expect, it } from 'vitest'
import { admin, asAnon, asUser, closePool, createUser, expectPgError, fingerprint, submit } from './helpers'

afterAll(closePool)

async function messageFor(userId: string, body: string) {
  const res = await asUser<{ id: string }>(userId, `select id from public.messages where message_body = $1`, [body])
  return res.rows[0].id
}

describe('reports and moderation', () => {
  it('lets recipients report their own messages only', async () => {
    const r = await createUser()
    const other = await createUser()
    await submit({ username: r.username, message: 'mean words', fp: fingerprint('abuser1') })
    const id = await messageFor(r.id, 'mean words')
    const rep = await asUser<{ report_message: string }>(r.id, `select public.report_message($1, 'harassment', 'not ok')`, [id])
    expect(rep.rows[0].report_message).toMatch(/[0-9a-f-]{36}/)
    await expectPgError(asUser(other.id, `select public.report_message($1, 'spam')`, [id]), 'not_found')
    await expectPgError(asUser(r.id, `select public.report_message($1, 'because')`, [id]), 'invalid_reason')
    // Reporting twice updates the existing report instead of duplicating it.
    await asUser(r.id, `select public.report_message($1, 'threat')`, [id])
    const count = await admin(`select reason from public.reports where message_id = $1`, [id])
    expect(count.rows).toEqual([{ reason: 'threat' }])
    // Reports are not readable by clients.
    await expectPgError(asUser(r.id, `select * from public.reports`), 'permission denied')
  })

  it('restricts the moderation functions to moderators', async () => {
    const user = await createUser()
    const res = await asUser<{ is_moderator: boolean }>(user.id, `select public.is_moderator()`)
    expect(res.rows[0].is_moderator).toBe(false)
    await expectPgError(asUser(user.id, `select * from public.moderation_list_reports()`), 'forbidden')
    await expectPgError(asUser(user.id, `select public.moderation_resolve_report(gen_random_uuid(), 'dismiss')`), 'forbidden')
    await expectPgError(asAnon(`select * from public.moderation_list_reports()`), 'permission denied')
    await expectPgError(asUser(user.id, `insert into public.moderators (user_id) values ($1)`, [user.id]), 'permission denied')
  })

  it('lets moderators review, remove and block senders', async () => {
    const mod = await createUser()
    await admin(`insert into public.moderators (user_id) values ($1)`, [mod.id])
    const r = await createUser()
    const fp = fingerprint('abuser2')
    await submit({ username: r.username, message: 'threatening text', fp })
    const id = await messageFor(r.id, 'threatening text')
    const reportId = (await asUser<{ report_message: string }>(r.id, `select public.report_message($1, 'threat')`, [id])).rows[0].report_message

    const list = await asUser<{ id: string; message_snapshot: string; sender_report_count: string }>(
      mod.id,
      `select * from public.moderation_list_reports('open', 100, 0)`,
    )
    const row = list.rows.find((x) => x.id === reportId)
    expect(row?.message_snapshot).toBe('threatening text')
    // Moderators never see the sender's name or raw fingerprint.
    expect(Object.keys(row ?? {})).not.toContain('sender_name')
    expect(Object.keys(row ?? {})).not.toContain('sender_fingerprint')

    const result = await asUser<{ moderation_resolve_report: string }>(mod.id, `select public.moderation_resolve_report($1, 'block_sender')`, [reportId])
    expect(result.rows[0].moderation_resolve_report).toBe('actioned')
    expect((await admin(`select 1 from public.messages where id = $1`, [id])).rowCount).toBe(0)
    // The blocked sender can no longer submit anywhere.
    const another = await createUser()
    await expectPgError(submit({ username: another.username, fp }), 'submission_rejected')
    // The report keeps its snapshot after the message is gone.
    const after = await admin<{ status: string; message_snapshot: string }>(`select status, message_snapshot from public.reports where id = $1`, [reportId])
    expect(after.rows[0]).toEqual({ status: 'actioned', message_snapshot: 'threatening text' })
  })

  it('dismisses reports without touching the message', async () => {
    const mod = await createUser()
    await admin(`insert into public.moderators (user_id) values ($1)`, [mod.id])
    const r = await createUser()
    await submit({ username: r.username, message: 'harmless joke' })
    const id = await messageFor(r.id, 'harmless joke')
    const reportId = (await asUser<{ report_message: string }>(r.id, `select public.report_message($1, 'other')`, [id])).rows[0].report_message
    await asUser(mod.id, `select public.moderation_resolve_report($1, 'dismiss')`, [reportId])
    expect((await admin(`select 1 from public.messages where id = $1`, [id])).rowCount).toBe(1)
  })
})
