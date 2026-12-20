// Starts a throwaway PostgreSQL cluster for the database tests and applies the
// Supabase shim + all migrations. Used by tests/db/global-setup.ts.
// Set TEST_DATABASE_URL to use an existing server instead (it must be empty).
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, chownSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, '.pgtest')
const port = Number(process.env.TEST_PG_PORT ?? 54329)

function findBin(name) {
  const candidates = ['/usr/lib/postgresql/17/bin', '/usr/lib/postgresql/16/bin', '/usr/lib/postgresql/15/bin', '/usr/local/bin', '/usr/bin']
  for (const dir of candidates) if (existsSync(join(dir, name))) return join(dir, name)
  return name
}

const isRoot = process.getuid?.() === 0
function runPg(bin, args) {
  const cmd = isRoot ? 'runuser' : bin
  const fullArgs = isRoot ? ['-u', 'postgres', '--', bin, ...args] : args
  return execFileSync(cmd, fullArgs, { stdio: 'pipe' }).toString()
}

export async function startCluster() {
  if (process.env.TEST_DATABASE_URL) return { url: process.env.TEST_DATABASE_URL, stop: async () => {} }
  stopCluster()
  rmSync(dataDir, { recursive: true, force: true })
  mkdirSync(dataDir, { recursive: true })
  if (isRoot) {
    const uid = Number(execFileSync('id', ['-u', 'postgres']).toString().trim())
    const gid = Number(execFileSync('id', ['-g', 'postgres']).toString().trim())
    chownSync(dataDir, uid, gid)
  }
  runPg(findBin('initdb'), ['-D', dataDir, '-U', 'postgres', '--auth=trust', '--encoding=UTF8', '--locale=C.UTF-8'])
  runPg(findBin('pg_ctl'), ['-D', dataDir, '-o', `-p ${port} -k /tmp -c listen_addresses=127.0.0.1 -c fsync=off`, '-l', join(dataDir, 'log.txt'), '-w', 'start'])
  const url = `postgres://postgres@127.0.0.1:${port}/postgres`
  await applyMigrations(url)
  return { url, stop: async () => stopCluster() }
}

export function stopCluster() {
  if (!existsSync(join(dataDir, 'postmaster.pid'))) return
  try {
    runPg(findBin('pg_ctl'), ['-D', dataDir, '-m', 'immediate', 'stop'])
  } catch {
    /* already stopped */
  }
}

export async function applyMigrations(url) {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    await client.query(readFileSync(join(root, 'tests/db/supabase-shim.sql'), 'utf8'))
    const dir = join(root, 'supabase/migrations')
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      try {
        await client.query(readFileSync(join(dir, file), 'utf8'))
      } catch (err) {
        throw new Error(`Migration ${file} failed: ${err.message}`)
      }
    }
  } finally {
    await client.end()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2] ?? 'start'
  if (cmd === 'stop') stopCluster()
  else {
    const { url } = await startCluster()
    console.log(`Test database ready: ${url}`)
    void spawnSync
  }
}
