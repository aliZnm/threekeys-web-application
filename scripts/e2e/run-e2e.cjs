// End-to-end browser test of the real UI against the real SQL migrations,
// using scripts/e2e/local-supabase.mjs as the API. See README "Testing".
//   node scripts/e2e/run-e2e.cjs <appBase> <gatewayBase> <databaseUrl> <screenshotDir>
const { chromium } = require('playwright')
const pg = require('pg')
const { mkdirSync } = require('node:fs')
const { join } = require('node:path')

const [, , APP = 'http://localhost:4174', GATEWAY = 'http://localhost:54321', DB = 'postgres://postgres@127.0.0.1:54329/postgres', OUT = 'e2e-shots'] = process.argv
mkdirSync(OUT, { recursive: true })
const db = new pg.Pool({ connectionString: DB })
const rnd = Math.random().toString(36).slice(2, 7)
const results = []

function check(cond, label) {
  results.push(`${cond ? 'PASS' : 'FAIL'}  ${label}`)
  if (!cond) console.error(`FAIL: ${label}`)
}

async function seed(username, sender, message, clue = null, style = 'classic') {
  const client = await db.connect()
  try {
    await client.query('begin; set local role service_role')
    await client.query(`select public.submit_message($1,$2,$3,$4,$5,$6)`, [username, sender, message, clue, style, `seed-fingerprint-${sender}-${rnd}`.padEnd(24, 'x')])
    await client.query('commit')
  } finally {
    client.release()
  }
  const { rows } = await db.query(
    `select m.id from public.messages m join public.profiles p on p.id = m.recipient_id
      where p.username = $1 and m.message_body = $2 order by m.created_at desc limit 1`,
    [username, message],
  )
  return rows[0].id
}

async function messageIdBySender(sender, username) {
  const { rows } = await db.query(
    `select s.message_id from public.message_secrets s join public.messages m on m.id = s.message_id join public.profiles p on p.id = m.recipient_id
      where s.sender_name = $1 and p.username = $2 order by m.created_at desc limit 1`,
    [sender, username],
  )
  return rows[0]?.message_id
}

const seen = (locator, timeout = 5000) => locator.first().waitFor({ timeout }).then(() => true, () => false)

async function guessThroughUi(page, value) {
  await page.fill('#guess-input', value)
  await page.getByRole('button', { name: 'Use a Key' }).click()
  await page.getByRole('group').getByRole('button', { name: 'Use a Key' }).click()
  await page.waitForTimeout(1500)
}

async function openChest(page, id) {
  await page.goto(`${APP}/room/${id}`)
  const openBtn = page.getByRole('button', { name: 'Open Treasure' })
  if (await seen(openBtn, 8000)) {
    await openBtn.click()
    await page.getByRole('button', { name: 'Skip animation' }).click().catch(() => {})
  }
  try {
    await page.locator('#guess-title').waitFor({ timeout: 10000 })
  } catch (e) {
    await page.screenshot({ path: join(OUT, 'error.png'), fullPage: true })
    console.error(await page.locator('main').innerText().catch(() => ''))
    throw e
  }
}

;(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const recipient = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const visitor = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const r = await recipient.newPage()
  const errors = []
  r.on('pageerror', (e) => errors.push(e.message))

  // test database only: forget earlier runs' submissions so rate limits start fresh
  await db.query('delete from public.submission_log')
  await db.query('delete from public.reports')
  const username = `sarah_${rnd}`
  const email = `${username}@example.test`

  // A. Registration through the UI -------------------------------------------
  await r.goto(`${APP}/register?lang=en`)
  await r.getByLabel('Username').fill(username)
  await r.getByText('Available').waitFor({ timeout: 5000 })
  check(true, 'live username availability check shows "Available"')
  await r.getByLabel('Display name').fill('Sarah')
  await r.getByLabel('Email').fill(email)
  await r.getByLabel('Password').fill('password123')
  await r.getByRole('button', { name: 'Create my treasure room' }).click()
  await r.waitForURL(/\/room$/, { timeout: 10000 })
  await r.getByText('Your treasure room is empty').waitFor()
  check(true, 'registration creates a profile and lands on an empty treasure room')
  await r.screenshot({ path: join(OUT, '01-room-empty.png'), fullPage: true })

  // duplicate username (case-insensitive) is rejected by the live check
  const probe = await visitor.newPage()
  await probe.goto(`${APP}/register?lang=en`)
  await probe.getByLabel('Username').fill(username.toUpperCase())
  check(await seen(probe.getByText('Already taken'), 5000), 'username uniqueness is case-insensitive')
  await probe.close()

  // B. Anonymous sending through the UI --------------------------------------
  const v = await visitor.newPage()
  await v.goto(`${APP}/u/${username.toUpperCase()}?lang=en`)
  await v.getByRole('heading', { name: /Send a secret treasure to Sarah/ }).waitFor()
  await v.getByLabel('Your name').waitFor({ timeout: 10000 })
  check(await seen(v.getByText('Your name will remain hidden unless the recipient correctly guesses it within three attempts.')), 'privacy notice under the name field')
  await v.screenshot({ path: join(OUT, '02-send-form.png'), fullPage: true })
  await v.getByLabel('Your name').fill('  Jamie   Lee ')
  await v.getByLabel('Your secret message').fill('You always know how to make a bad day better. Thank you!')
  await v.getByLabel(/A clue about your identity/).fill('We met at the library')
  await v.locator('label', { hasText: 'Royal' }).click()
  await v.getByRole('button', { name: 'Lock it away' }).click()
  await v.waitForURL(/\/sent$/, { timeout: 15000 })
  await v.getByText('Your secret is locked away.').waitFor()
  check(true, 'anonymous submission animates and reaches the confirmation page')
  await v.screenshot({ path: join(OUT, '03-sent.png'), fullPage: true })

  // double submit of the same text is rejected as duplicate
  await v.goto(`${APP}/u/${username}?lang=en`)
  await v.getByLabel('Your name').waitFor({ timeout: 10000 })
  await v.getByLabel('Your name').fill('Jamie Lee')
  await v.getByLabel('Your secret message').fill('You always know how to make a bad day better. Thank you!')
  await v.getByRole('button', { name: 'Lock it away' }).click()
  check(await seen(v.getByText('You already sent this message.'), 5000), 'duplicate submission protection')

  // C. Seed additional chests -------------------------------------------------
  const laylaId = await seed(username, 'Layla', 'I hope you know how much you inspire everyone around you.', 'Same bus every morning', 'midnight')
  const omarId = await seed(username, 'Omar', 'Remember the camping trip? Best weekend ever.', null, 'classic')
  const arabicId = await seed(username, 'مُحَمَّد  علي', 'أنت صديق رائع، شكرًا لأنك دائمًا موجود.', 'نلعب الكرة كل جمعة', 'royal')
  const raceId = await seed(username, 'Racer', 'Concurrency test chest', null, 'classic')

  // D. Treasure room grid ------------------------------------------------------
  await r.goto(`${APP}/room`)
  await r.locator('main li a').first().waitFor()
  check((await r.locator('main li a').count()) === 5, 'treasure room lists all 5 chests')
  await r.screenshot({ path: join(OUT, '04-room.png'), fullPage: true })
  check(!(await r.content()).includes('Jamie'), 'room HTML contains no sender names')

  // E. Correct guess on the first attempt, then refresh -----------------------
  const jamieId = await messageIdBySender('Jamie Lee', username)
  await openChest(r, jamieId)
  check(await seen(r.getByText('You always know how to make a bad day better')), 'message is rendered as readable HTML')
  check(!(await r.content()).includes('Jamie'), 'sender name absent from the page before a correct guess')
  await guessThroughUi(r, '  jamie LEE ')
  check(await seen(r.getByRole('heading', { name: 'Treasure unlocked!' })), 'correct first guess unlocks the treasure')
  check(await seen(r.getByText('Jamie Lee', { exact: true })), 'revealed name is shown')
  await r.screenshot({ path: join(OUT, '05-solved.png'), fullPage: true })
  await r.reload()
  await r.getByText('Jamie Lee', { exact: true }).waitFor({ timeout: 8000 })
  check(true, 'revealed name can be viewed again after reload')
  const stored = await r.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  check(!stored.includes('Jamie'), 'sender name never stored in browser storage')

  // F. Three incorrect guesses with refreshes in between ----------------------
  await openChest(r, laylaId)
  await guessThroughUi(r, 'Lina')
  check(await seen(r.getByText("That wasn't the right key.")), 'incorrect guess message')
  check(await seen(r.getByText('2 keys left')), 'remaining keys update to 2')
  await r.reload()
  await r.locator('#guess-title').waitFor()
  check(await seen(r.getByText('2 keys left')), 'refresh after an incorrect guess keeps 2 keys (server state)')
  await guessThroughUi(r, 'Laila')
  await r.reload()
  await r.locator('#guess-title').waitFor()
  check(await seen(r.getByText('1 key left')), 'refresh keeps 1 key')
  await guessThroughUi(r, 'Leila')
  await r.waitForTimeout(800)
  check(await seen(r.getByRole('heading', { name: 'Some secrets stay buried.' })), 'third wrong guess buries the identity')
  await r.screenshot({ path: join(OUT, '06-failed.png'), fullPage: true })
  await r.reload()
  await r.locator('#guess-title').waitFor()
  check((await r.locator('#guess-input').count()) === 0, 'no guess form after failure, even after reload')
  check(await seen(r.getByText('I hope you know how much you inspire')), 'message still readable after failure')
  check(!(await r.content()).includes('Layla'), 'failed chest never exposes the sender name')

  // G. Correct guess on the third attempt -------------------------------------
  await openChest(r, omarId)
  await guessThroughUi(r, 'Ali')
  await guessThroughUi(r, 'Umar')
  await guessThroughUi(r, 'OMAR')
  check(await seen(r.getByRole('heading', { name: 'Treasure unlocked!' })), 'correct guess on the third attempt unlocks')

  // H. Simultaneous guesses straight at the API -------------------------------
  const token = await r.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('-auth-token'))
    return JSON.parse(localStorage.getItem(k)).access_token
  })
  const anon = process.env.ANON_KEY
  if (!anon) throw new Error('ANON_KEY env var is required (printed by local-supabase.mjs)')
  const attempts = await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      fetch(`${GATEWAY}/rest/v1/rpc/guess_sender`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, apikey: anon },
        body: JSON.stringify({ p_message_id: raceId, p_guess: `wrong ${i}` }),
      }).then((res) => res.json()),
    ),
  )
  const consumed = attempts.filter((a) => a.result === 'incorrect' || a.result === 'failed').length
  check(consumed === 3, `8 simultaneous wrong guesses consume exactly 3 keys (got ${consumed})`)
  check(attempts.filter((a) => String(a.message).includes('no_attempts_left')).length === 5, 'the other 5 are rejected')

  // I. Arabic RTL and Arabic name normalisation -------------------------------
  await r.goto(`${APP}/room?lang=ar`)
  await r.locator('main li a').first().waitFor()
  check((await r.evaluate(() => document.documentElement.dir)) === 'rtl', 'Arabic switches the document to RTL')
  await r.screenshot({ path: join(OUT, '07-room-ar.png'), fullPage: true })
  await r.goto(`${APP}/room/${arabicId}`)
  await r.getByRole('button', { name: 'افتح الكنز' }).click()
  await r.getByRole('button', { name: 'تخطّي الحركة' }).click().catch(() => {})
  await r.locator('#guess-input').waitFor()
  await r.fill('#guess-input', ' محمـد   علي ')
  await r.getByRole('button', { name: 'استخدم مفتاحًا' }).click()
  await r.getByRole('group').getByRole('button', { name: 'استخدم مفتاحًا' }).click()
  await r.waitForTimeout(1500)
  check(await seen(r.getByRole('heading', { name: 'انفتح الكنز!' })), 'Arabic guess without tashkeel/with tatweel matches')
  await r.screenshot({ path: join(OUT, '08-solved-ar.png'), fullPage: true })
  await r.goto(`${APP}/room?lang=en`)

  // J. Reporting -----------------------------------------------------------------
  await r.goto(`${APP}/room/${laylaId}`)
  await r.getByRole('button', { name: 'Report' }).click()
  await r.getByLabel('Threats or violence').check()
  await r.getByRole('button', { name: 'Send report' }).click()
  check(await seen(r.getByText('Thank you. Our moderators will review this report.'), 5000), 'report submitted')
  await r.getByRole('button', { name: 'Close' }).first().click()

  // K. Unauthorized access by another user ------------------------------------
  const intruderCtx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const intruder = await intruderCtx.newPage()
  const modName = `mod_${rnd}`
  await intruder.goto(`${APP}/register?lang=en`)
  await intruder.getByLabel('Username').fill(modName)
  await intruder.getByLabel('Email').fill(`${modName}@example.test`)
  await intruder.getByLabel('Password').fill('password123')
  await intruder.getByRole('button', { name: 'Create my treasure room' }).click()
  await intruder.waitForURL(/\/room$/)
  await intruder.goto(`${APP}/room/${jamieId}`)
  check(await seen(intruder.getByText('This treasure could not be found.'), 8000), "another user cannot open someone else's chest")
  await intruder.goto(`${APP}/moderation`)
  check(await seen(intruder.getByText('You do not have access to the moderation tools.'), 8000), 'moderation page is forbidden to non-moderators')

  // L. Moderation ----------------------------------------------------------------
  const { rows: modRows } = await db.query(`select id from public.profiles where username = $1`, [modName])
  await db.query(`insert into public.moderators (user_id) values ($1)`, [modRows[0].id])
  await intruder.goto(`${APP}/moderation`)
  await intruder.getByText('I hope you know how much you inspire').waitFor({ timeout: 8000 })
  check(!(await intruder.content()).includes('Layla'), 'moderators see the message but never the sender name')
  await intruder.screenshot({ path: join(OUT, '09-moderation.png'), fullPage: true })
  await intruder.getByRole('button', { name: 'Remove & block sender' }).click()
  await intruder.getByText('No reports in this queue.').waitFor({ timeout: 8000 })
  const { rows: gone } = await db.query(`select 1 from public.messages where id = $1`, [laylaId])
  check(gone.length === 0, 'moderator removal deletes the message')

  // M. Settings: pause inbox ---------------------------------------------------------
  await r.goto(`${APP}/settings`)
  await r.getByRole('switch', { name: 'Accept new treasures' }).click()
  await r.waitForTimeout(800)
  await v.goto(`${APP}/u/${username}?lang=en`)
  check(await seen(v.getByText('Sarah is not accepting treasures right now'), 8000), 'paused inbox blocks new treasures')
  await r.getByRole('switch', { name: 'Accept new treasures' }).click()
  await r.waitForTimeout(800)

  // N. Delete a treasure --------------------------------------------------------------
  await r.goto(`${APP}/room/${omarId}`)
  await r.getByRole('button', { name: 'Delete treasure' }).click()
  await r.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await r.waitForURL(/\/room$/)
  const { rows: omarRows } = await db.query(`select 1 from public.message_secrets where message_id = $1`, [omarId])
  check(omarRows.length === 0, 'deleting a treasure removes it and its secret')

  // O. Share card renders -------------------------------------------------------------
  await r.goto(`${APP}/room/${jamieId}`)
  await r.getByRole('button', { name: 'Create share card' }).click()
  await r.getByRole('img', { name: 'Card preview' }).waitFor({ timeout: 10000 })
  await r.getByLabel('Include the message').check()
  await r.waitForTimeout(800)
  await r.screenshot({ path: join(OUT, '10-share-card.png') })
  check(true, 'share card preview renders')
  await r.keyboard.press('Escape')

  // P. Account deletion --------------------------------------------------------------
  await r.goto(`${APP}/settings`)
  await r.getByLabel(/Type your username/).fill(username)
  await r.getByRole('button', { name: 'Delete my account' }).click()
  await r.waitForURL(`${APP}/`, { timeout: 8000 })
  const { rows: left } = await db.query(`select (select count(*) from public.profiles where username = $1) p, (select count(*) from public.messages m join public.profiles pr on pr.id = m.recipient_id where pr.username = $1) m`, [username])
  check(Number(left[0].p) === 0 && Number(left[0].m) === 0, 'account deletion removes profile and treasures')

  check(errors.length === 0, `no uncaught page errors (${errors.join(' | ')})`)
  console.log(results.join('\n'))
  await browser.close()
  await db.end()
  process.exit(results.some((x) => x.startsWith('FAIL')) ? 1 : 0)
})().catch(async (e) => {
  console.log(results.join('\n'))
  console.error(e)
  process.exit(1)
})
