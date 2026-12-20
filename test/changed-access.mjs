import fs from 'node:fs'
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { TOTP } from 'otpauth'
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:3102/'
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
const report = []
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await page.goto(base + 'en/cv')
  await page.fill(
    '[name=otp]',
    new TOTP({ secret: fs.readFileSync('runtime/test/otp', 'utf8') }).generate(),
  )
  await page.locator('[action$=staff] button').click()
  await page.waitForSelector('[data-office]', { timeout: 5000 })
  for (const route of ['fit', 'visual', 'equipment', 'cv?tab=charts', 'cv?tab=register', 'cv?tab=till'])
    for (const lang of ['ar', 'en']) {
      const res = await page.goto(base + lang + '/' + route)
      assert.equal(res.status(), 200)
      await page.evaluate(() => document.fonts.ready)
      const dom = await page.evaluate(() =>
        Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
      )
      const ax = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      const violations = ax.violations.map((x) => [x.id, x.nodes.slice(0, 2).map((n) => n.target)])
      report.push({ route, lang, violations, localDomReadyMs: dom })
      if (violations.length) console.log(lang, route, JSON.stringify(violations))
    }
  fs.writeFileSync('evidence/changed-access.json', JSON.stringify(report, null, 2) + '\n')
  assert.equal(report.flatMap((r) => r.violations).length, 0)
  console.log(
    'PASS',
    report.length,
    'targeted axe scans, 390 × 844 in chromium, selected WCAG A/AA tags',
  )
} finally {
  await browser.close()
}
