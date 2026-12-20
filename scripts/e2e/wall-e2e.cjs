// End-to-end browser test of the account-free Treasure Wall (see README "Testing").
//   ANON_KEY=... node scripts/e2e/wall-e2e.cjs <appBase> <databaseUrl> <screenshotDir>
const { chromium } = require('playwright')
const pg = require('pg')
const { mkdirSync } = require('node:fs')
const { join } = require('node:path')

const [, , APP = 'http://localhost:4174', DB = 'postgres://postgres@127.0.0.1:54329/postgres', OUT = 'e2e-wall-shots'] = process.argv
mkdirSync(OUT, { recursive: true })
const db = new pg.Pool({ connectionString: DB })
const results = []
const check = (cond, label) => {
  results.push(`${cond ? 'PASS' : 'FAIL'}  ${label}`)
  if (!cond) console.error(`FAIL: ${label}`)
}
const seen = (locator, timeout = 6000) => locator.first().waitFor({ timeout }).then(() => true, () => false)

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

  // 1. Someone writes a treasure. No sign-up anywhere.
  const authorCtx = await ctx()
  const author = await authorCtx.newPage()
  author.on('pageerror', (e) => errors.push(e.message))
  await author.goto(`${APP}/?lang=en`)
  check(await seen(author.getByText('Three keys. One secret. Can you unlock it?')), 'home page is the wall with the slogan')
  check((await author.getByRole('link', { name: /sign in|log in|register/i }).count()) === 0, 'no sign-in or register links anywhere')
  await author.getByRole('link', { name: 'Write a treasure' }).first().click()
  check((await author.getByRole('link', { name: 'Write a treasure' }).count()) >= 1, 'write link has an accessible name')
  await author.waitForURL(/\/wall\/new/)
  await author.getByLabel('Who is it for?').fill('Sara')
  await author.getByLabel('Your name').fill('  Omar   Ali ')
  await author.getByLabel('Your secret message').fill('You always make the whole class laugh. Never change!')
  await author.getByLabel(/A clue about your identity/).fill('I sit behind you')
  await author.locator('label', { hasText: 'Royal' }).click()
  await author.screenshot({ path: join(OUT, '01-write.png'), fullPage: true })
  await author.getByRole('button', { name: 'Place it on the wall' }).click()
  await author.waitForURL(/\/wall\/[0-9a-f-]{36}$/, { timeout: 10000 })
  const treasureUrl = author.url()
  check(await seen(author.getByRole('heading', { name: 'You wrote this treasure' })), 'writer lands on their treasure and sees the writer view')
  check(await seen(author.getByText('Omar Ali', { exact: true })), 'writer sees the (cleaned) name they used')
  check((await author.locator('#guess-input').count()) === 0, 'writer cannot guess their own treasure')
  const { rows: [authorRow] } = await db.query(`select u.id, u.email from public.public_treasures t join auth.users u on u.id = t.author_id where t.recipient_name = 'Sara'`)
  check(authorRow && authorRow.email === null, 'treasure is owned by an anonymous session (no email)')

  // more treasures from the same writer, so the wall has several
  for (const [to, from] of [['Noor', 'Layla'], ['أحمد', 'خالد'], ['Sarah K', 'Yousef']]) {
    const client = await db.connect()
    try {
      await client.query('begin')
      await client.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: authorRow.id, role: 'authenticated' })])
      await client.query('set local role authenticated')
      await client.query(`select public.post_public_treasure($1, $2, $3, null, 'midnight')`, [to, from, `A kind secret message for ${to}`])
      await client.query('commit')
    } finally {
      client.release()
    }
  }

  // 2. A second person just visits
  const guestCtx = await ctx()
  const guest = await guestCtx.newPage()
  guest.on('pageerror', (e) => errors.push(e.message))
  await guest.goto(`${APP}/?lang=en`)
  await guest.locator('main li a').first().waitFor({ timeout: 10000 })
  check((await guest.locator('main li a').count()) === 4, 'wall lists every treasure')
  check(await seen(guest.getByText('To: Sara', { exact: true })), 'cards show who each treasure is for')
  const wallHtml = await guest.content()
  check(!wallHtml.includes('Omar') && !wallHtml.includes('Layla') && !wallHtml.includes('خالد'), 'no sender names anywhere on the wall')
  await guest.screenshot({ path: join(OUT, '02-wall.png'), fullPage: true })

  await guest.getByLabel('Search by name').fill('sar')
  await guest.waitForTimeout(1200)
  check((await guest.locator('main li a').count()) === 2, 'search by name filters the wall (Sara, Sarah K)')
  await guest.getByLabel('Search by name').fill('')
  await guest.waitForTimeout(1200)

  await guest.goto(treasureUrl)
  await openIfClosed(guest)
  check(await seen(guest.getByText('You always make the whole class laugh')), 'visitors can read the message')
  check(await seen(guest.getByText('I sit behind you')), 'visitors can read the clue')
  check(await seen(guest.locator('#guess-input')), 'visitors can guess straight away, without signing in')
  check(!(await guest.content()).includes('Omar'), 'sender name absent before guessing')
  await guest.screenshot({ path: join(OUT, '03-read.png'), fullPage: true })

  // 3. Wrong guess, reload, then correct
  await guess(guest, 'Yousef')
  check(await seen(guest.getByText("That wasn't the right key.")), 'wrong guess breaks a key')
  await guest.reload()
  await guest.locator('#guess-title').waitFor({ timeout: 10000 })
  check(await seen(guest.getByText('2 keys left')), 'used key stays used after reload (same browser)')
  await guess(guest, 'omar ali')
  check(await seen(guest.getByRole('heading', { name: 'Treasure unlocked!' })), 'correct guess unlocks')
  check(await seen(guest.getByText('Omar Ali', { exact: true })), 'name revealed to the guesser')
  await guest.screenshot({ path: join(OUT, '04-solved.png'), fullPage: true })
  await guest.reload()
  check(await seen(guest.getByText('Omar Ali', { exact: true }), 10000), 'revealed name still shown after reload')
  const stored = await guest.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  check(!stored.includes('Omar'), 'name never saved in browser storage')

  // 4. Three more people: each has their own keys, then all three report it
  const reporters = []
  for (let i = 0; i < 3; i++) {
    const c = await ctx()
    const p = await c.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    reporters.push(p)
  }
  const third = reporters[0]
  await third.goto(`${APP}/?lang=en`)
  await third.locator('main li a').first().waitFor()
  check(await seen(third.getByText('1 unlocked')), 'wall shows how many people unlocked a treasure')
  await third.goto(treasureUrl)
  await openIfClosed(third)
  check(await seen(third.getByText('3 keys left')), 'every person gets their own three keys')
  check(!(await third.content()).includes('Omar'), 'other people still cannot see the name')

  for (const [i, p] of reporters.entries()) {
    if (i > 0) {
      await p.goto(treasureUrl)
      await openIfClosed(p)
    }
    await p.getByRole('button', { name: 'Report' }).click()
    await p.getByLabel('Spam or scam').check()
    await p.getByRole('button', { name: 'Send report' }).click()
    if (i < 2) {
      check(await seen(p.getByText('Thank you. If 3 different people report this treasure')), `report ${i + 1} accepted, treasure stays`)
    } else {
      await p.waitForURL((u) => u.pathname === '/', { timeout: 10000 })
      check(await seen(p.getByText('This treasure has been removed.')), 'third report removes the treasure')
    }
  }
  const { rows: gone } = await db.query(`select count(*)::int n from public.public_treasures where recipient_name = 'Sara'`)
  check(gone[0].n === 0, 'reported treasure is gone from the database')
  await guest.goto(treasureUrl)
  check(await seen(guest.getByText('This treasure could not be found.'), 10000), 'removed treasure link no longer opens')

  // 6. Arabic + narrow screens
  await third.goto(`${APP}/?lang=ar`)
  await third.locator('main li a').first().waitFor()
  check((await third.evaluate(() => document.documentElement.dir)) === 'rtl', 'Arabic wall is right-to-left')
  await third.screenshot({ path: join(OUT, '05-wall-ar.png'), fullPage: true })
  const { rows: [noor] } = await db.query(`select id from public.public_treasures where recipient_name = 'Noor'`)
  const noorUrl = `${APP}/wall/${noor.id}`
  for (const w of [320, 375, 768, 1280]) {
    await third.setViewportSize({ width: w, height: 800 })
    for (const path of ['/', '/wall/new', '/privacy', new URL(noorUrl).pathname]) {
      for (const lang of ['en', 'ar']) {
        await third.goto(`${APP}${path}?lang=${lang}`)
        await third.waitForTimeout(700)
        const sw = await third.evaluate(() => document.documentElement.scrollWidth)
        check(sw <= w, `no sideways scrolling: ${lang} ${w}px ${path.replace(/[0-9a-f-]{36}/, ':id')} (${sw}px)`)
      }
    }
  }
  await third.setViewportSize({ width: 1280, height: 900 })
  await third.goto(`${APP}/?lang=en`)
  await third.locator('main li a').first().waitFor()
  await third.screenshot({ path: join(OUT, '06-wall-desktop.png'), fullPage: true })

  // 7. The writer deletes another of their treasures (same browser session)
  await author.goto(noorUrl)
  await author.getByRole('button', { name: 'Delete treasure' }).click()
  await author.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await author.waitForURL((u) => u.pathname === '/')
  const { rows: left } = await db.query(`select count(*)::int n from public.public_treasures where recipient_name = 'Noor'`)
  check(left[0].n === 0, 'writer can delete their treasure')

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
