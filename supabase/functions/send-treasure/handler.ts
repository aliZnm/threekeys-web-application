// Request handler for the send-treasure Edge Function, written against the
// Web Fetch API only so it can be unit-tested in Node (tests/edge) and served
// by Deno in production (index.ts wires in the real dependencies).
import { validateSubmission } from '../_shared/text.ts'

export interface RpcResult {
  data: unknown
  error: { message: string; code?: string } | null
}

export interface HandlerDeps {
  /** Calls public.submit_message with the service-role client. */
  submitMessage: (args: {
    p_username: string
    p_sender_name: string
    p_message: string
    p_clue: string | null
    p_chest_style: string
    p_fingerprint: string
  }) => Promise<RpcResult>
  /** Secret used to HMAC client IPs. Never the raw IP in the database. */
  fingerprintSecret: string
  /** Optional Cloudflare Turnstile secret; when set, tokens are required. */
  turnstileSecret?: string
  /** Comma-separated list of allowed origins, or "*". */
  allowedOrigins: string
  fetchImpl?: typeof fetch
  /** Minimum ms between form render and submit (bot heuristic). */
  minFillMs?: number
}

const ERROR_STATUS: Record<string, number> = {
  recipient_unavailable: 404,
  rate_limited: 429,
  duplicate: 409,
  submission_rejected: 403,
  invalid_sender_name: 400,
  invalid_message: 400,
  invalid_clue: 400,
  invalid_chest_style: 400,
  too_many_links: 400,
  missing_fingerprint: 400,
}

const MAX_BODY_BYTES = 8 * 1024

function corsHeaders(origin: string | null, allowed: string): Record<string, string> {
  const list = allowed.split(',').map((s) => s.trim()).filter(Boolean)
  const allowOrigin = list.includes('*') ? '*' : origin && list.includes(origin) ? origin : list[0] ?? 'null'
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

export function clientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip')
  if (cf) return cf.trim()
  const xff = req.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  return req.headers.get('x-real-ip')?.trim() || 'unknown'
}

export async function hmacHex(secret: string, value: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value))
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function verifyTurnstile(secret: string, token: string, ip: string, fetchImpl: typeof fetch): Promise<boolean> {
  const form = new FormData()
  form.append('secret', secret)
  form.append('response', token)
  if (ip !== 'unknown') form.append('remoteip', ip)
  try {
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
    const data = (await res.json()) as { success?: boolean }
    return data.success === true
  } catch {
    return false
  }
}

export function createHandler(deps: HandlerDeps) {
  const fetchImpl = deps.fetchImpl ?? fetch
  const minFillMs = deps.minFillMs ?? 2500

  return async function handle(req: Request): Promise<Response> {
    const cors = corsHeaders(req.headers.get('origin'), deps.allowedOrigins)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors)

    const raw = await req.text()
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json({ error: 'payload_too_large' }, 413, cors)

    let body: Record<string, unknown>
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
      body = parsed as Record<string, unknown>
    } catch {
      return json({ error: 'invalid_json' }, 400, cors)
    }

    // Honeypot: real users never see or fill the "website" field. Bots get a
    // generic success so they do not learn to avoid it; nothing is stored.
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      return json({ ok: true }, 200, cors)
    }
    // Filled faster than a human could type: treat like the honeypot.
    if (typeof body.elapsedMs === 'number' && body.elapsedMs >= 0 && body.elapsedMs < minFillMs) {
      return json({ ok: true }, 200, cors)
    }

    const validation = validateSubmission({
      username: body.username,
      senderName: body.senderName,
      message: body.message,
      clue: body.clue,
      chestStyle: body.chestStyle,
    })
    if (!validation.ok) {
      return json({ error: `invalid_${validation.field}`, reason: validation.error }, 400, cors)
    }

    const ip = clientIp(req)
    if (deps.turnstileSecret) {
      const token = typeof body.captchaToken === 'string' ? body.captchaToken : ''
      if (!token || !(await verifyTurnstile(deps.turnstileSecret, token, ip, fetchImpl))) {
        return json({ error: 'captcha_failed' }, 400, cors)
      }
    }

    const fingerprint = await hmacHex(deps.fingerprintSecret, `ip:${ip}`)
    const v = validation.value
    const { data, error } = await deps.submitMessage({
      p_username: v.username,
      p_sender_name: v.senderName,
      p_message: v.message,
      p_clue: v.clue,
      p_chest_style: v.chestStyle,
      p_fingerprint: fingerprint,
    })

    if (error) {
      const code = Object.keys(ERROR_STATUS).find((k) => error.message.includes(k))
      if (code) return json({ error: code }, ERROR_STATUS[code], cors)
      console.error('submit_message failed', error.code ?? '', error.message)
      return json({ error: 'server_error' }, 500, cors)
    }

    const recipient = (data as { recipient?: string } | null)?.recipient ?? null
    return json({ ok: true, recipient }, 200, cors)
  }
}
