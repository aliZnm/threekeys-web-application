// End-to-end browser test of the public Treasure Wall (see README "Testing").
//   ANON_KEY=... node scripts/e2e/wall-e2e.cjs <appBase> <databaseUrl> <screenshotDir>
const { chromium } = require('playwright')
const pg = require('pg')
const { mkdirSync } = require('node:fs')
const { join } = require('node:path')

const [, , APP = 'http://localhost:4174', DB = 'postgres://postgres@127.0.0.1:54329/postgres', OUT = 'e2e-wall-shots'] = process.argv
mkdirSync(OUT, { recursive: true })
const db = new pg.Pool({ connectionString: DB })
const rnd = Math.random().toString(36).slice(2, 7)
const results = []
const check = (cond, label) => {
  results.push(`${cond ? 'PASS' : 'FAIL'}  ${label}`)
  if (!cond) console.error(`FAIL: ${label}`)
}
const seen = (locator, timeout = 6000) => locator.first().waitFor({ timeout }).then(() => true, () => false)

async function register(page, username) {
  await page.goto(`${APP}/register?lang=en`)
  await page.getByLabel('Username').fill(username)
  await page.getByText('Available').waitFor({ timeout: 8000 })
  await page.getByLabel('Email').fill(`${username}@example.test`)
  await page.getByLabel('Password').fill('password123')
  await page.getByRole('button', { name: 'Create my treasure room' }).click()
  await page.waitForURL(/\/room$/, { timeout: 10000 })
}

async function guess(page, value) {
  await page.fill('#guess-input', value)
  await page.getByRole('button', { name: 'Use a Key' }).click()
  await page.getByRole('group').getByRole('button', { name: 'Use a Key' }).click()
  await page.waitForTimeout(1500)
}

async function openIfClosed(page) {
  const btn = page.getByRole('button', { name: 'Open Treasure' })
  if (await seen(btn, 8000)) {
    await btn.click()
    await page.getByRole('button', { name: 'Skip animation' }).click().catch(() => {})
  }
  await page.locator('article.parchment').waitFor({ timeout: 10000 })
}

;(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const errors = []
  const ctx = (w = 390) => browser.newContext({ viewport: { width: w, height: 844 } })
  await db.query('delete from public.public_treasures')

  // 1. Author writes a treasure through the UI
  const authorCtx = await ctx()
  const author = await authorCtx.newPage()
  author.on('pageerror', (e) => errors.push(e.message))
  await register(author, `author_${rnd}`)
  await author.goto(`${APP}/wall/new`)
  await author.getByLabel('Who is it for?').fill('Sara')
  await author.getByLabel('Your name').fill('  Omar   Ali ')
  await author.getByLabel('Your secret message').fill('You always make the whole class laugh. Never change!')
  await author.getByLabel(/A clue about your identity/).fill('I sit behind you')
  await author.locator('label', { hasText: 'Royal' }).click()
  await author.screenshot({ path: join(OUT, '01-write.png'), fullPage: true })
  await author.getByRole('button', { name: 'Place it on the wall' }).click()
  await author.waitForURL(/\/wall\/[0-9a-f-]{36}$/, { timeout: 10000 })
  const treasureUrl = author.url()
  check(await seen(author.getByRole('heading', { name: 'You wrote this treasure' })), 'author lands on their treasure and sees the author view')
  check(await seen(author.getByText('Omar Ali', { exact: true })), 'author sees the (cleaned) name they used')
  check((await author.locator('#guess-input').count()) === 0, 'author cannot guess their own treasure')

  // more treasures from another person, so the wall has several
  const { rows: [other] } = await db.query(`select id from public.profiles where username = $1`, [`author_${rnd}`])
  for (const [to, from] of [['Noor', 'Layla'], ['أحمد', 'خالد'], ['Sarah K', 'Yousef']]) {
    const client = await db.connect()
    try {
      await client.query('begin')
      await client.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: other.id, role: 'authenticated' })])
      await client.query('set local role authenticated')
      await client.query(`select public.post_public_treasure($1, $2, $3, null, 'midnight')`, [to, from, `A kind secret message for ${to}`])
      await client.query('commit')
    } finally {
      client.release()
    }
  }

  // 2. A visitor who is not signed in
  const guestCtx = await ctx()
  const guest = await guestCtx.newPage()
  guest.on('pageerror', (e) => errors.push(e.message))
  await guest.goto(`${APP}/wall?lang=en`)
  await guest.locator('main li a').first().waitFor({ timeout: 10000 })
  check((await guest.locator('main li a').count()) === 4, 'wall lists every treasure for visitors')
  check(await seen(guest.getByText('To: Sara', { exact: true })), 'cards show who each treasure is for')
  const wallHtml = await guest.content()
  check(!wallHtml.includes('Omar') && !wallHtml.includes('Layla') && !wallHtml.includes('خالد'), 'no sender names anywhere on the wall')
  await guest.screenshot({ path: join(OUT, '02-wall-guest.png'), fullPage: true })

  await guest.getByLabel('Search by name').fill('sar')
  await guest.waitForTimeout(1200)
  check((await guest.locator('main li a').count()) === 2, 'search by name filters the wall (Sara, Sarah K)')
  await guest.getByLabel('Search by name').fill('')
  await guest.waitForTimeout(1200)

  await guest.goto(treasureUrl)
  await openIfClosed(guest)
  check(await seen(guest.getByText('You always make the whole class laugh')), 'visitors can read the message')
  check(await seen(guest.getByText('I sit behind you')), 'visitors can read the clue')
  check(await seen(guest.getByRole('link', { name: 'Sign in to guess' })), 'visitors are asked to sign in to guess')
  check(!(await guest.content()).includes('Omar'), 'sender name absent for visitors')
  await guest.screenshot({ path: join(OUT, '03-read-guest.png'), fullPage: true })

  // 3. Signed-in guesser: wrong guess, reload, then correct
  await guest.getByRole('link', { name: 'Sign in to guess' }).click()
  await guest.waitForURL(/\/login\?next=/)
  await register(guest, `guesser_${rnd}`)
  await guest.goto(treasureUrl)
  await openIfClosed(guest)
  await guess(guest, 'Yousef')
  check(await seen(guest.getByText("That wasn't the right key.")), 'wrong guess breaks a key')
  await guest.reload()
  await guest.locator('#guess-title').waitFor({ timeout: 10000 })
  check(await seen(guest.getByText('2 keys left')), 'used key stays used after reload')
  await guess(guest, 'omar ali')
  check(await seen(guest.getByRole('heading', { name: 'Treasure unlocked!' })), 'correct guess unlocks')
  check(await seen(guest.getByText('Omar Ali', { exact: true })), 'name revealed to the guesser')
  await guest.screenshot({ path: join(OUT, '04-solved.png'), fullPage: true })
  await guest.reload()
  check(await seen(guest.getByText('Omar Ali', { exact: true }), 10000), 'revealed name still shown after reload')
  const stored = await guest.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  check(!stored.includes('Omar'), 'name never saved in browser storage')

  // 4. A third person still has all three keys and sees no name
  const thirdCtx = await ctx()
  const third = await thirdCtx.newPage()
  third.on('pageerror', (e) => errors.push(e.message))
  await register(third, `third_${rnd}`)
  await third.goto(`${APP}/wall`)
  await third.locator('main li a').first().waitFor()
  check(await seen(third.getByText('1 unlocked')), 'wall shows how many people unlocked a treasure')
  await third.goto(treasureUrl)
  await openIfClosed(third)
  check(await seen(third.getByText('3 keys left')), 'every person gets their own three keys')
  check(!(await third.content()).includes('Omar'), 'other people still cannot see the name')

  // 5. Report reaches moderators as "To: Sara" without the sender's name
  await third.getByRole('button', { name: 'Report' }).click()
  await third.getByLabel('Spam or scam').check()
  check((await third.getByText('Also delete this treasure').count()) === 0, 'wall reports have no "delete" option')
  await third.getByRole('button', { name: 'Send report' }).click()
  check(await seen(third.getByText('Thank you. Our moderators will review this report.')), 'report sent')
  const { rows: rep } = await db.query(`select message_snapshot from public.reports where public_treasure_id is not null order by created_at desc limit 1`)
  check(rep[0]?.message_snapshot.startsWith('To: Sara'), 'moderators get the treasure text with its "To" name')

  // 6. Arabic + narrow screens
  await third.goto(`${APP}/wall?lang=ar`)
  await third.locator('main li a').first().waitFor()
  check((await third.evaluate(() => document.documentElement.dir)) === 'rtl', 'Arabic wall is right-to-left')
  await third.screenshot({ path: join(OUT, '05-wall-ar.png'), fullPage: true })
  for (const w of [320, 375, 768, 1280]) {
    await third.setViewportSize({ width: w, height: 800 })
    for (const path of ['/wall', '/wall/new', new URL(treasureUrl).pathname]) {
      for (const lang of ['en', 'ar']) {
        await third.goto(`${APP}${path}?lang=${lang}`)
        await third.waitForTimeout(700)
        const sw = await third.evaluate(() => document.documentElement.scrollWidth)
        check(sw <= w, `no sideways scrolling: ${lang} ${w}px ${path.replace(/[0-9a-f-]{36}/, ':id')} (${sw}px)`)
      }
    }
  }
  await third.setViewportSize({ width: 1280, height: 900 })
  await third.goto(`${APP}/wall?lang=en`)
  await third.locator('main li a').first().waitFor()
  await third.screenshot({ path: join(OUT, '06-wall-desktop.png'), fullPage: true })

  // 7. Author deletes the treasure
  await author.goto(treasureUrl)
  await author.getByRole('button', { name: 'Delete treasure' }).click()
  await author.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await author.waitForURL(/\/wall$/)
  const { rows: left } = await db.query(`select count(*)::int n from public.public_treasures where recipient_name = 'Sara'`)
  check(left[0].n === 0, 'author can delete their treasure')

  check(errors.length === 0, `no page errors (${errors.join(' | ')})`)
  console.log(results.join('\n'))
  await browser.close()
  await db.end()
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
})().catch((e) => {
  console.log(results.join('\n'))
  console.error(e)
  process.exit(1)
})
