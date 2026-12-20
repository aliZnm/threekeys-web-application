// Regenerates public/assets/og-image.jpg (1200x630) and apple-touch-icon.png
// from the running app. Usage: npm run build && npx vite preview --port 4173
//   then: node scripts/generate-assets.cjs http://localhost:4173
const { chromium } = require('playwright')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

;(async () => {
  const base = process.argv[2] ?? 'http://localhost:4173'
  const out = join(__dirname, '..', 'public', 'assets')
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
  await page.goto(`${base}/?lang=en`, { waitUntil: 'networkidle' })
  await page.addStyleTag({
    content: `header, footer, section ~ section, main > div > section:first-child > div:last-child, main p.pointer-events-none { display: none !important; }
      main > div > section:first-child { padding-top: 70px !important; min-height: 630px; align-items: center; }
      main > div > section:first-child > div:first-child { padding-top: 130px; } main h1 + p { white-space: nowrap; font-size: 2.1rem; }`,
  })
  await page.waitForTimeout(4000)
  await page.screenshot({ path: join(out, 'og-image.jpg'), type: 'jpeg', quality: 86 })

  const icon = await browser.newPage({ viewport: { width: 180, height: 180 } })
  const svg = readFileSync(join(__dirname, '..', 'public', 'favicon.svg'), 'utf8')
  await icon.setContent(`<html><body style="margin:0;background:#0B0D17">${svg.replace('<svg ', '<svg width="180" height="180" ')}</body></html>`)
  await icon.screenshot({ path: join(out, 'apple-touch-icon.png') })
  await browser.close()
  console.log('assets written to', out)
})()
