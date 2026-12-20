import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { TOTP } from 'otpauth'
const output = process.env.CV021_VIEWS || 'runtime/views'
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  for (const [lang, width] of [
    ['ar', 390],
    ['en', 430],
    ['ar', 768],
    ['en', 1440],
  ]) {
    if (width < Number(process.env.CV021_MIN_VIEW || 0)) continue
    const page = await browser.newPage({
      viewport: { width, height: width === 1440 ? 990 : 900 },
      reducedMotion: 'reduce',
    })
    const errors = []
    page.setDefaultTimeout(6500)
    page.on('pageerror', (e) => errors.push(e.name))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(new URL(r.url()).pathname + ' ' + r.status())
    })
    const visit = async (part) =>
      assert.equal((await page.goto('http://127.0.0.1:3102/' + lang + '/' + part)).status(), 200)
    const check = async (name) => {
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.images]
            .filter(
              (el) =>
                el.offsetWidth > 0 &&
                el.getBoundingClientRect().top < innerHeight &&
                el.getBoundingClientRect().bottom > 0,
            )
            .map((x) => {
              x.loading = 'eager'
              return x.decode().catch(() => {})
            }),
        )
      })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert(overflow <= 1, lang + ' ' + width + ' ' + name + ' overflow ' + overflow)
      if ({ home: 1440, shop: 390, product: 430, checkout: 768, desk: 1440 }[name] === width)
        await page.screenshot({ path: output + '/' + name + '.jpg', quality: 91 })
    }
    await visit('')
    await check('home')
    assert.equal(await page.locator('footer details').count(), 5)
    if (width < 781) {
      assert.equal(await page.locator('footer details[open]').count(), 0)
      await page.locator('footer summary').first().press('Enter')
      assert.equal(await page.locator('footer details[open]').count(), 1)
    }
    await visit('shop')
    await check('shop')
    assert(
      (await page.locator('.card bdi').first().textContent()).includes(lang === 'ar' ? 'د.ل' : 'LYD'),
    )
    await visit('product/C1-58')
    await check('product')
    await page.locator('.thumbs [data-pic="1"]').first().click()
    assert.equal(
      new URL(await page.locator('.picture img').getAttribute('src'), page.url()).pathname,
      '/p/0b.webp',
    )
    await page.locator('form[action$="/add"] button').click()
    await page.waitForURL('**/bag')
    await check('bag')
    await visit('checkout?city=Tripoli&method=bank')
    await check('checkout')
    await page.fill('[name=phone]', '12345')
    await page.fill('[name=address]', 'TEST ADDRESS')
    await page.check('[name=confirmed]')
    await page.locator('[action$="/hold"] .btn').click()
    assert.equal(await page.locator('[name=phone]').getAttribute('aria-invalid'), 'true')
    assert.equal(await page.inputValue('[name=address]'), 'TEST ADDRESS')
    if (width === 1440) {
      await visit('cv')
      await page.fill(
        '[name=otp]',
        new TOTP({ secret: readFileSync('runtime/test/otp', 'utf8') }).generate(),
      )
      await page.locator('[action$=staff] button').click()
      await page.waitForSelector('[data-office]')
      await check('desk')
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS',
      lang,
      width,
      'home, footer, shop, variant, gallery, bag, checkout validation and retained address',
      width === 1440 ? '· local staff dashboard' : '',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
