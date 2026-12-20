import { afterAll, describe, expect, it, vi } from 'vitest'
import { createHandler, hmacHex, type HandlerDeps } from '../../supabase/functions/send-treasure/handler'
import { asService, asUser, closePool, createUser } from '../db/helpers'

afterAll(closePool)

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://fn.example/send-treasure', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://threekeys.app', 'x-forwarded-for': '203.0.113.7, 10.0.0.1', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const valid = { username: 'Sarah', senderName: 'Jamie', message: 'Hi there', clue: '', chestStyle: 'midnight', elapsedMs: 9000 }

function makeHandler(overrides: Partial<HandlerDeps> = {}) {
  const submitMessage = vi.fn<HandlerDeps['submitMessage']>(async () => ({ data: { ok: true, recipient: 'Sarah' }, error: null }))
  const handler = createHandler({ submitMessage, fingerprintSecret: 'test-secret', allowedOrigins: 'https://threekeys.app', ...overrides })
  return { handler, submitMessage }
}

describe('send-treasure handler (unit)', () => {
  it('answers CORS preflight and rejects other methods', async () => {
    const { handler } = makeHandler()
    const pre = await handler(new Request('https://fn.example', { method: 'OPTIONS', headers: { origin: 'https://threekeys.app' } }))
    expect(pre.status).toBe(204)
    expect(pre.headers.get('access-control-allow-origin')).toBe('https://threekeys.app')
    const get = await handler(new Request('https://fn.example', { method: 'GET' }))
    expect(get.status).toBe(405)
  })

  it('validates and forwards a clean submission with an HMAC fingerprint, never the raw IP', async () => {
    const { handler, submitMessage } = makeHandler()
    const res = await handler(request({ ...valid, senderName: '  Jamie\u202E ', message: 'Hi\u0000 there' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, recipient: 'Sarah' })
    const args = submitMessage.mock.calls[0][0]
    expect(args).toMatchObject({ p_username: 'sarah', p_sender_name: 'Jamie', p_message: 'Hi there', p_clue: null, p_chest_style: 'midnight' })
    expect(args.p_fingerprint).toBe(await hmacHex('test-secret', 'ip:203.0.113.7'))
    expect(JSON.stringify(args)).not.toContain('203.0.113.7')
  })

  it('rejects invalid input before touching the database', async () => {
    const { handler, submitMessage } = makeHandler()
    const cases: [unknown, string][] = [
      ['not json', 'invalid_json'],
      [[1, 2], 'invalid_json'],
      [{ ...valid, senderName: '' }, 'invalid_senderName'],
      [{ ...valid, senderName: 'x'.repeat(51) }, 'invalid_senderName'],
      [{ ...valid, message: ' ' }, 'invalid_message'],
      [{ ...valid, message: 'x'.repeat(501) }, 'invalid_message'],
      [{ ...valid, clue: 'x'.repeat(101) }, 'invalid_clue'],
      [{ ...valid, chestStyle: 'gold' }, 'invalid_chestStyle'],
      [{ ...valid, username: 'a b' }, 'invalid_username'],
    ]
    for (const [body, error] of cases) {
      const res = await handler(request(body))
      expect(res.status).toBe(400)
      expect((await res.json()).error).toBe(error)
    }
    expect(submitMessage).not.toHaveBeenCalled()
  })

  it('limits payload size', async () => {
    const { handler } = makeHandler()
    const res = await handler(request({ ...valid, message: 'x'.repeat(20000) }))
    expect(res.status).toBe(413)
  })

  it('silently drops honeypot and too-fast submissions', async () => {
    const { handler, submitMessage } = makeHandler()
    expect((await handler(request({ ...valid, website: 'http://spam' }))).status).toBe(200)
    expect((await handler(request({ ...valid, elapsedMs: 300 }))).status).toBe(200)
    expect(submitMessage).not.toHaveBeenCalled()
  })

  it('requires a valid Turnstile token when configured', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ success: false }))) as unknown as typeof fetch
    const { handler, submitMessage } = makeHandler({ turnstileSecret: 'ts', fetchImpl })
    expect((await handler(request(valid))).status).toBe(400)
    expect((await handler(request({ ...valid, captchaToken: 'bad' }))).status).toBe(400)
    expect(submitMessage).not.toHaveBeenCalled()

    const okFetch = vi.fn(async () => new Response(JSON.stringify({ success: true }))) as unknown as typeof fetch
    const ok = makeHandler({ turnstileSecret: 'ts', fetchImpl: okFetch })
    expect((await ok.handler(request({ ...valid, captchaToken: 'good' }))).status).toBe(200)
  })

  it('maps database errors to HTTP statuses without leaking details', async () => {
    const map: [string, number][] = [['rate_limited', 429], ['duplicate', 409], ['recipient_unavailable', 404], ['submission_rejected', 403], ['boom internal', 500]]
    for (const [message, status] of map) {
      const { handler } = makeHandler({ submitMessage: async () => ({ data: null, error: { message } }) })
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const res = await handler(request(valid))
      spy.mockRestore()
      expect(res.status).toBe(status)
      expect(JSON.stringify(await res.json())).not.toContain('internal')
    }
  })
})

describe('send-treasure handler + real database (integration)', () => {
  const realDeps = (): HandlerDeps => ({
    fingerprintSecret: 'integration-secret',
    allowedOrigins: '*',
    submitMessage: async (args) => {
      try {
        const res = await asService<{ r: unknown }>(
          `select public.submit_message($1, $2, $3, $4, $5, $6) as r`,
          [args.p_username, args.p_sender_name, args.p_message, args.p_clue, args.p_chest_style, args.p_fingerprint],
        )
        return { data: res.rows[0].r, error: null }
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } }
      }
    },
  })

  it('delivers a treasure end-to-end and enforces rate limits per IP', async () => {
    const r = await createUser(undefined, 'Sarah')
    const handler = createHandler(realDeps())
    const ip = { 'x-forwarded-for': '198.51.100.23' }
    for (let i = 0; i < 4; i += 1) {
      const res = await handler(request({ ...valid, username: r.username, message: `hello ${i}` }, ip))
      expect(res.status).toBe(200)
    }
    const limited = await handler(request({ ...valid, username: r.username, message: 'hello again' }, ip))
    expect(limited.status).toBe(429)
    // A different IP is unaffected.
    const other = await handler(request({ ...valid, username: r.username, message: 'from elsewhere' }, { 'x-forwarded-for': '198.51.100.99' }))
    expect(other.status).toBe(200)
    const rows = await asUser(r.id, `select chest_style from public.messages where recipient_id = $1`, [r.id])
    expect(rows.rowCount).toBe(5)
  })

  it('returns 404 for unknown recipients and 409 for duplicates', async () => {
    const r = await createUser()
    const handler = createHandler(realDeps())
    expect((await handler(request({ ...valid, username: 'nobody_here_zz' }))).status).toBe(404)
    const body = { ...valid, username: r.username, message: 'dup please' }
    expect((await handler(request(body, { 'x-forwarded-for': '192.0.2.1' }))).status).toBe(200)
    expect((await handler(request(body, { 'x-forwarded-for': '192.0.2.1' }))).status).toBe(409)
  })
})
