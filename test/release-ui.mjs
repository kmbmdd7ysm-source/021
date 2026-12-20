import fs from 'node:fs'
import { chromium } from 'playwright'
import { TOTP } from 'otpauth'
import assert from 'node:assert/strict'
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
const base = 'http://127.0.0.1:3102'
try {
  const p = await b.newPage({ reducedMotion: 'reduce' })
  const errors = [],
    problems = []
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto(base + '/en/cv')
  await p.fill(
    '[name=otp]',
    new TOTP({ secret: fs.readFileSync('runtime/test/otp', 'utf8') }).generate(),
  )
  await p.locator('[action$=staff] button').click()
  await p.waitForSelector('[data-office]', { timeout: 6000 })
  let total = 0
  for (const lang of ['ar', 'en'])
    for (const key of [
      'fit',
      'equipment',
      'spotted',
      'product/C1-56',
      'cv?tab=charts',
      'cv?tab=register',
      'cv?tab=tags',
      'cv?tab=orders',
      'cv?tab=finance',
      'cv?tab=till',
    ]) {
      const r = await p.goto(base + '/' + lang + '/' + key)
      assert.equal(r.status(), 200, key)
      await p.evaluate(async () => {
        await document.fonts.ready
      })
      assert.equal(await p.locator('html').getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr')
      if (key.startsWith('cv')) assert(await p.locator('[data-office]').count())
      for (const width of [320, 430, 1440]) {
        await p.setViewportSize({ width, height: 920 })
        await p.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        )
        const extra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (extra > 1) problems.push({ lang, key, width, extra })
        if (width === 430 && ['fit', 'cv?tab=charts', 'cv?tab=register'].includes(key))
          await p.screenshot({
            path: 'evidence/' + lang + '-' + key.replace('cv?tab=', '') + '.jpg',
            quality: 82,
          })
        total++
      }
    }
  assert.deepEqual(errors, [])
  assert.deepEqual(problems, [])
  console.log(
    'PASS',
    total,
    'checks · ar/en 320, 430, 1440 · fit, equipment, spotted, product, charts, register, tags, orders, finance, till. No document overflow, navigation or script errors.',
  )
} finally {
  await b.close()
}
