// TEST-ONLY local stand-in for the Supabase APIs ThreeKeys uses, so the real
// UI can be exercised end-to-end against the real SQL migrations without
// Docker. Never deploy this.
//
//   /rest/v1/*                 -> PostgREST (the same server Supabase runs)
//   /functions/v1/send-treasure -> the real Edge Function handler
//   /auth/v1/*                 -> a minimal GoTrue imitation (signup/login,
//                                 no email confirmation, any password >= 8)
//
// Requires: a database prepared by scripts/pg-test-cluster.mjs and a
// PostgREST binary (POSTGREST_BIN). Prints the anon key for VITE_SUPABASE_ANON_KEY.
import { spawn } from 'node:child_process'
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto'
import http from 'node:http'
import pg from 'pg'
import { createHandler } from '../../supabase/functions/send-treasure/handler.ts'

const PORT = Number(process.env.GATEWAY_PORT ?? 54321)
const PGRST_PORT = Number(process.env.PGRST_PORT ?? 54322)
const DB = process.env.TEST_DATABASE_URL ?? 'postgres://postgres@127.0.0.1:54329/postgres'
const SECRET = 'local-e2e-jwt-secret-at-least-32-characters-long'

const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')
function sign(payload) {
  const head = b64({ alg: 'HS256', typ: 'JWT' })
  const body = b64(payload)
  return `${head}.${body}.${createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url')}`
}
function verify(token) {
  const [h, b, s] = (token ?? '').split('.')
  if (!s) return null
  const expected = createHmac('sha256', SECRET).update(`${h}.${b}`).digest('base64url')
  if (expected.length !== s.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(s))) return null
  const payload = JSON.parse(Buffer.from(b, 'base64url').toString())
  return payload.exp && payload.exp < Date.now() / 1000 ? null : payload
}

export const ANON_KEY = sign({ role: 'anon', iss: 'local-e2e', iat: 1700000000, exp: 2000000000 })
const pool = new pg.Pool({ connectionString: DB })
const passwords = new Map() // email -> scrypt hash (memory only, test harness)

async function setupDatabase() {
  await pool.query(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'authenticator') then
        create role authenticator login noinherit;
      end if;
    end $$;
    grant anon, authenticated, service_role to authenticator;
  `)
}

function userJson(row) {
  return {
    id: row.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: row.email ?? '',
    is_anonymous: !row.email,
    app_metadata: row.email ? { provider: 'email', providers: ['email'] } : { provider: 'anonymous', providers: ['anonymous'] },
    user_metadata: row.raw_user_meta_data ?? {},
    identities: row.email ? [{ id: row.id, user_id: row.id, provider: 'email', identity_data: { email: row.email } }] : [],
    created_at: row.created_at,
    email_confirmed_at: row.created_at,
  }
}
function session(row) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  return {
    access_token: sign({ sub: row.id, role: 'authenticated', aud: 'authenticated', email: row.email ?? '', is_anonymous: !row.email, exp }),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    refresh_token: `refresh-${row.id}`,
    user: userJson(row),
  }
}

const withCors = (headers) => ({
  ...Object.fromEntries(Object.entries(headers).filter(([k]) => !k.toLowerCase().startsWith('access-control-'))),
  ...cors,
})
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Range, Content-Profile, Range-Unit',
}
const send = (res, status, body) => {
  res.writeHead(status, { ...cors, 'Content-Type': 'application/json' })
  res.end(body === undefined ? '' : JSON.stringify(body))
}
const readBody = (req) =>
  new Promise((resolve) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks)))
  })

async function auth(req, res, path, body) {
  const json = body.length ? JSON.parse(body.toString()) : {}
  const hash = (p) => scryptSync(p, 'salt', 32).toString('hex')
  if (path === '/signup' && req.method === 'POST' && !json.email && !json.phone) {
    // Anonymous sign-in, as supabase.auth.signInAnonymously() sends it.
    if (process.env.ANON_DISABLED) return send(res, 422, { code: 'anonymous_provider_disabled', msg: 'Anonymous sign-ins are disabled' })
    const { rows } = await pool.query(`insert into auth.users (email, raw_user_meta_data) values (null, '{}') returning *`)
    return send(res, 200, session(rows[0]))
  }
  if (path === '/signup' && req.method === 'POST') {
    if (!json.password || json.password.length < 8) return send(res, 422, { code: 'weak_password', msg: 'Password should be at least 8 characters' })
    try {
      const { rows } = await pool.query(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning *`, [json.email, json.data ?? {}])
      passwords.set(json.email, hash(json.password))
      return send(res, 200, session(rows[0]))
    } catch {
      return send(res, 422, { code: 'user_already_exists', msg: 'User already registered' })
    }
  }
  if (path.startsWith('/token') && req.method === 'POST') {
    const url = new URL(req.url, 'http://x')
    if (url.searchParams.get('grant_type') === 'refresh_token') {
      const id = String(json.refresh_token ?? '').replace('refresh-', '')
      const { rows } = await pool.query(`select * from auth.users where id::text = $1`, [id])
      return rows[0] ? send(res, 200, session(rows[0])) : send(res, 400, { code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' })
    }
    const { rows } = await pool.query(`select * from auth.users where email = $1`, [json.email])
    if (!rows[0] || passwords.get(json.email) !== hash(json.password ?? '')) {
      return send(res, 400, { code: 'invalid_credentials', error: 'invalid_grant', msg: 'Invalid login credentials' })
    }
    return send(res, 200, session(rows[0]))
  }
  const claims = verify((req.headers.authorization ?? '').replace(/^Bearer /, ''))
  if (path === '/user' && req.method === 'GET') {
    if (!claims?.sub) return send(res, 401, { msg: 'invalid JWT' })
    const { rows } = await pool.query(`select * from auth.users where id = $1`, [claims.sub])
    return rows[0] ? send(res, 200, userJson(rows[0])) : send(res, 404, { msg: 'User not found' })
  }
  if (path === '/user' && req.method === 'PUT') {
    if (!claims?.sub) return send(res, 401, { msg: 'invalid JWT' })
    const { rows } = await pool.query(`select * from auth.users where id = $1`, [claims.sub])
    if (json.password) passwords.set(rows[0].email, hash(json.password))
    return send(res, 200, userJson(rows[0]))
  }
  if (path === '/logout') return send(res, 204)
  if (path === '/recover') return send(res, 200, {})
  return send(res, 404, { msg: `not implemented in test harness: ${path}` })
}

const submitHandler = createHandler({
  fingerprintSecret: 'local-e2e-fingerprint',
  allowedOrigins: '*',
  minFillMs: 0,
  submitMessage: async (args) => {
    const client = await pool.connect()
    try {
      await client.query('begin; set local role service_role')
      const { rows } = await client.query(`select public.submit_message($1,$2,$3,$4,$5,$6) as r`, [
        args.p_username, args.p_sender_name, args.p_message, args.p_clue, args.p_chest_style, args.p_fingerprint,
      ])
      await client.query('commit')
      return { data: rows[0].r, error: null }
    } catch (e) {
      await client.query('rollback')
      return { data: null, error: { message: e.message } }
    } finally {
      client.release()
    }
  },
})

async function main() {
  await setupDatabase()
  const bin = process.env.POSTGREST_BIN ?? 'postgrest'
  const pgrst = spawn(bin, [], {
    env: {
      ...process.env,
      PGRST_DB_URI: DB.replace('postgres@', 'authenticator@'),
      PGRST_DB_SCHEMAS: 'public',
      PGRST_DB_ANON_ROLE: 'anon',
      PGRST_JWT_SECRET: SECRET,
      PGRST_SERVER_PORT: String(PGRST_PORT),
      PGRST_DB_CHANNEL_ENABLED: 'false',
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  process.on('exit', () => pgrst.kill())

  http
    .createServer(async (req, res) => {
      if (req.method === 'OPTIONS') return send(res, 204)
      const body = await readBody(req)
      const url = new URL(req.url, `http://localhost:${PORT}`)
      try {
        if (url.pathname.startsWith('/auth/v1')) return await auth(req, res, url.pathname.slice(8), body)
        if (url.pathname === '/functions/v1/send-treasure') {
          const r = await submitHandler(
            new Request(url, { method: req.method, headers: { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress ?? '127.0.0.1' }, body: body.length ? body : undefined }),
          )
          res.writeHead(r.status, withCors(Object.fromEntries(r.headers)))
          return res.end(await r.text())
        }
        if (url.pathname.startsWith('/rest/v1')) {
          const headers = { ...req.headers, host: `127.0.0.1:${PGRST_PORT}` }
          // supabase-js sends the anon key as a Bearer token when signed out
          const upstream = http.request(
            { host: '127.0.0.1', port: PGRST_PORT, path: url.pathname.slice(8) + url.search, method: req.method, headers },
            (up) => {
              res.writeHead(up.statusCode ?? 500, withCors(up.headers))
              up.pipe(res)
            },
          )
          upstream.on('error', (e) => send(res, 502, { message: e.message }))
          return upstream.end(body)
        }
        send(res, 404, { msg: 'not found' })
      } catch (e) {
        send(res, 500, { msg: e.message })
      }
    })
    .listen(PORT, () => {
      console.log(`local supabase gateway on http://localhost:${PORT}`)
      console.log(`ANON_KEY=${ANON_KEY}`)
    })
}

main()
