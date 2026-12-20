import { chromium, firefox, webkit } from 'playwright'
import assert from 'node:assert/strict'
const host = process.env.BASE || 'http://127.0.0.1:3102'
const type = process.argv[2] || 'chromium'
const browser = await { chromium, webkit, firefox }[type].launch(
  type === 'chromium' ? { executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] } : {},
)
try {
  for (const lang of ['en', 'ar']) {
    const page = await browser.newPage({
      viewport: { width: lang === 'en' ? 1440 : 390, height: 900 },
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(5500)
    page.on('pageerror', (err) => console.log(err.message))
    page.on('response', (r) => {
      if (r.status() >= 400) console.log(r.url(), r.status())
    })
    const visit = async (path) => {
      const r = await page.goto(host + '/' + lang + '/' + path)
      assert.equal(r.status(), 200)
    }
    const click = async (s) => {
      const el = page.locator(s).first()
      await el.click()
      await page.waitForLoadState('domcontentloaded')
    }
    const act = (x) => click('form[action$="/do/' + x + '"] button:not([type=button])')
    await visit('')
    await page.evaluate(async () => {
      for (const img of document.images) img.loading = 'eager'
      await document.fonts.ready
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
    })
    if (!process.env.CV021_REUSE_VIEWS)
      await page.screenshot({ path: 'evidence/home-' + lang + '.jpg', quality: 86, fullPage: true })
    await click('.hero a')
    await click('a[href*="product/C1-56"]')
    await click('a[href*="C1-58"]')
    await act('add')
    assert.match(await page.locator('main').innerText(), /58/)
    await click('form[action$="checkout"] button.btn')
    await page.fill('[name=phone]', '0911234567')
    await page.fill('[name=address]', 'LAB Street test')
    await page.check('[name=confirmed]')
    await act('hold')
    await act('sandbox')
    assert.match(await page.locator('main').innerText(), /paid|مدفوع/)
    const code = await page.locator('code').textContent(),
      oid = page.url().split('/').at(-1)
    await visit('track?code=' + code)
    assert.match(await page.locator('main').innerText(), /paid|مدفوع/)
    const stranger = await browser.newContext()
    assert.equal((await stranger.request.get(host + '/api/v1/orders/' + oid)).status(), 400)
    await stranger.close()
    await visit('order/' + oid)
    await act('cancel')
    assert.match(await page.locator('main').innerText(), /cancelled|ملغي/)
    console.log(
      type,
      lang,
      'browse, variant, guest bag, quote, reserve, authenticated receipt, tracking, access denial and cancel PASS',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
