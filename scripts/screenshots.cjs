// Responsive sweep: loads every page at 320/375/390/768/1280 px in English and
// Arabic, fails if any page scrolls sideways, and saves full-page screenshots.
//   node scripts/screenshots.cjs [appBase] [outDir] [email password]
// Signed-in pages are included when an account's email and password are given
// (for example one created against scripts/e2e/local-supabase.mjs).
const { chromium } = require('playwright')
const { mkdirSync } = require('node:fs')
const { join } = require('node:path')

const [, , APP = 'http://localhost:4173', OUT = 'screenshots', EMAIL, PASSWORD] = process.argv
const WIDTHS = [320, 375, 390, 768, 1280]
const LOCALES = ['en', 'ar']
const PUBLIC = ['/', '/wall', '/demo', '/demo?webgl=0', '/login', '/register', '/forgot-password', '/privacy', '/terms', '/guidelines', '/no-such-page']
const PRIVATE = ['/room', '/settings', '/wall/new']

mkdirSync(OUT, { recursive: true })

;(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const problems = []
  let shots = 0
  for (const locale of LOCALES) {
    for (const width of WIDTHS) {
      const context = await browser.newContext({ viewport: { width, height: width < 768 ? 800 : 900 }, reducedMotion: width === 320 ? 'reduce' : 'no-preference' })
      const page = await context.newPage()
      page.on('pageerror', (e) => problems.push(`${locale} ${width} page error: ${e.message}`))
      const paths = [...PUBLIC]
      if (EMAIL && PASSWORD) {
        await page.goto(`${APP}/login?lang=${locale}`)
        await page.locator('input[type=email]').fill(EMAIL)
        await page.locator('input[type=password]').fill(PASSWORD)
        await page.locator('form button[type=submit]').click()
        await page.waitForURL(/\/(room|wall)/, { timeout: 10000 })
        paths.push(...PRIVATE)
      }
      for (const path of paths) {
        const sep = path.includes('?') ? '&' : '?'
        await page.goto(`${APP}${path}${sep}lang=${locale}`)
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(path.startsWith('/demo') || path === '/' ? 1500 : 400)
        const { scrollWidth, innerWidth, dir } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          dir: document.documentElement.dir,
        }))
        if (scrollWidth > innerWidth) problems.push(`${locale} ${width} ${path}: page is ${scrollWidth}px wide`)
        if (dir !== (locale === 'ar' ? 'rtl' : 'ltr')) problems.push(`${locale} ${width} ${path}: dir=${dir}`)
        const name = `${locale}-${width}-${path.replace(/[/?=]+/g, '_').replace(/^_|_$/g, '') || 'home'}.png`
        await page.screenshot({ path: join(OUT, name), fullPage: true })
        shots++
      }
      await context.close()
    }
  }
  await browser.close()
  console.log(`${shots} screenshots in ${OUT}`)
  if (problems.length) {
    console.log(problems.join('\n'))
    process.exit(1)
  }
  console.log('No horizontal overflow, correct text direction, no page errors.')
})()
