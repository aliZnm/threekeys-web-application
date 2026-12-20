import pg from 'pg'
import { inject } from 'vitest'

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string
  }
}

export type Role = 'anon' | 'authenticated' | 'service_role'

let pool: pg.Pool | null = null

export function getPool(): pg.Pool {
  if (!pool) pool = new pg.Pool({ connectionString: inject('databaseUrl'), max: 20 })
  return pool
}

export async function closePool() {
  await pool?.end()
  pool = null
}

/** Runs `sql` as a PostgREST-style API role, optionally with a JWT `sub`. */
export async function asRole<T extends pg.QueryResultRow = pg.QueryResultRow>(
  role: Role,
  sub: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  const client = await getPool().connect()
  try {
    await client.query('begin')
    await client.query(`set local role ${role}`)
    const claims = sub ? JSON.stringify({ sub, role }) : JSON.stringify({ role })
    await client.query(`select set_config('request.jwt.claims', $1, true)`, [claims])
    const res = await client.query<T>(sql, params)
    await client.query('commit')
    return res
  } catch (err) {
    await client.query('rollback').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

export const asUser = <T extends pg.QueryResultRow = pg.QueryResultRow>(sub: string, sql: string, params: unknown[] = []) =>
  asRole<T>('authenticated', sub, sql, params)
export const asAnon = <T extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, params: unknown[] = []) =>
  asRole<T>('anon', null, sql, params)
export const asService = <T extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, params: unknown[] = []) =>
  asRole<T>('service_role', null, sql, params)

export async function admin<T extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, params: unknown[] = []) {
  return getPool().query<T>(sql, params)
}

let counter = 0
export function uniq(prefix = 'u') {
  counter += 1
  return `${prefix}${Date.now().toString(36).slice(-5)}${counter}`.toLowerCase().slice(0, 20)
}

/** Simulates a Supabase Auth sign-up (the trigger creates the profile). */
export async function createUser(username?: string, displayName?: string) {
  const name = username ?? uniq('user')
  const res = await admin<{ id: string }>(
    `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
    [`${name}-${Math.random().toString(36).slice(2)}@example.test`, { username: name, display_name: displayName ?? name }],
  )
  return { id: res.rows[0].id, username: name.toLowerCase() }
}

export function fingerprint(seed = Math.random().toString(36)) {
  return `fp_${seed}`.padEnd(24, 'x')
}

export async function submit(opts: {
  username: string
  sender?: string
  message?: string
  clue?: string | null
  style?: string
  fp?: string
}) {
  const res = await asService<{ submit_message: { ok: boolean; recipient: string } }>(
    `select public.submit_message($1, $2, $3, $4, $5, $6)`,
    [
      opts.username,
      opts.sender ?? 'Sarah Connor',
      opts.message ?? `A secret ${Math.random()}`,
      opts.clue ?? null,
      opts.style ?? 'classic',
      opts.fp ?? fingerprint(),
    ],
  )
  return res.rows[0].submit_message
}

/** Sends a message and returns its id (looked up as the recipient). */
export async function sendTreasure(recipient: { id: string; username: string }, sender = 'Sarah Connor', clue: string | null = null) {
  const message = `msg ${Math.random()}`
  await submit({ username: recipient.username, sender, message, clue })
  const res = await asUser<{ id: string }>(recipient.id, `select id from public.messages where message_body = $1`, [message])
  return res.rows[0].id
}

export async function guess(userId: string, messageId: string, value: string) {
  const res = await asUser<{ guess_sender: { result: string; attempts_remaining: number; sender_name?: string } }>(
    userId,
    `select public.guess_sender($1, $2)`,
    [messageId, value],
  )
  return res.rows[0].guess_sender
}

export async function expectPgError(promise: Promise<unknown>, pattern: RegExp | string) {
  try {
    await promise
  } catch (err) {
    const message = (err as Error).message
    if (typeof pattern === 'string' ? message.includes(pattern) : pattern.test(message)) return message
    throw new Error(`Expected error matching ${pattern}, got: ${message}`)
  }
  throw new Error(`Expected error matching ${pattern}, but the query succeeded`)
}
