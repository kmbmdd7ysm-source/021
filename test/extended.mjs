import sharp from 'sharp'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { TOTP } from 'otpauth'
import fs from 'node:fs'
import { CVClient } from '../src/contracts.ts'
const base = process.env.BASE || 'http://127.0.0.1:3102'
assert.ok(base.startsWith('http://127.0.0.1:'))
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 920 } })
  const visit = async (url) => {
    const r = await page.goto(base + url)
    assert.equal(r.status(), 200, url)
  }
  const click = async (key) => {
    await page.locator(key).first().click()
    await page.waitForLoadState('domcontentloaded')
  }
  const act = (s) => click('[action$="/' + s + '"] button:not([type=button])')
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(4500)
  const c = new CVClient(base)
  assert.equal((await c.catalog()).tenant, '021')
  assert.equal(
    (
      await page.request.get(base + '/api/v1/catalog', { headers: { 'x-cv-brand-id': 'other' } })
    ).status(),
    403,
  )
  assert.equal((await page.request.post(base + '/en/do/add', { form: { sku: 'C1-56' } })).status(), 400)
  assert.equal(
    (
      await page.request.post(base + '/api/v1/events', { data: {}, headers: { 'x-signature': 'bad' } })
    ).status(),
    400,
  )
  console.log('Scoped catalog, cross-brand denial, bad CSRF and forged callback rejected')
  await visit(
    '/ar/search?q=' +
      encodeURIComponent('نبي طاقية كحلة شعارها صغير وأبيض من قدام ومش فوق 300 دينار وموجودة توا'),
  )
  assert.equal(await page.locator('article').count(), 1)
  await visit('/en/fit')
  await page.fill('[name=cm]', '58')
  await act('fit')
  assert.match(await page.locator('main').innerText(), /58 cm/)
  await visit('/en/visual')
  await page.setInputFiles('[name=local]', 'public/p/0.webp')
  await page.waitForFunction(() => document.querySelector('#palette').textContent.length > 0)
  await page.waitForSelector('#likely a')
  assert.match(await page.locator('#likely a').first().getAttribute('href'), /C1-56/)
  await visit('/en/mirror/C1-56')
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          throw Error('denied')
        },
      },
    }),
  )
  await page.click('[data-start]')
  await page.waitForFunction(() =>
    document.querySelector('#cameraState').textContent.includes('unavailable'),
  )
  assert.equal(await page.locator('video').evaluate((v) => v.srcObject), null)
  console.log('F01 F02 F21 F23 dialect, fit, local crop palette, camera denied fallback PASS')
  await visit('/en/club')
  await act('join')
  const code = await page.locator('code').textContent()
  assert.equal(code.length, 48)
  await visit('/en/account')
  await act('logout')
  await visit('/en/product/C2-OS')
  await act('add')
  await visit('/en/account')
  await page.locator('summary').filter({ hasText: 'Sign in' }).click()
  await page.fill('[name=access]', code)
  await act('login')
  await visit('/en/bag')
  assert.match(await page.locator('main').innerText(), /Field Club/)
  await click('[action$=checkout] button.btn')
  await page.check('input[name=method][value=bank]')
  await page.waitForSelector('.checkoutOptions[aria-busy]', { state: 'detached' })
  await page
    .locator('summary')
    .filter({ hasText: 'Delivery address' })
    .evaluate((el) => (el.parentElement.open = true))
  await click('[action$=checkout] button.btn')
  await page.fill('[name=address]', 'LAB ONLY')
  await page.fill('[name=phone]', '0911234567')
  await page.check('[name=confirmed]')
  await act('hold')
  await page.setInputFiles('main input[type=file]', {
    name: 'trial.png',
    mimeType: 'image/png',
    buffer: await sharp({
      create: {
        width: 250,
        height: 160,
        channels: 3,
        background:
          '#' +
          Math.floor(Math.random() * 16777216)
            .toString(16)
            .padStart(6, '0'),
      },
    })
      .png()
      .toBuffer(),
  })
  await act('proof')
  assert.match(await page.locator('main').innerText(), /Under review/)
  const oid = page.url().split('/').at(-1)
  console.log('Private access, bag merge, transfer image, no premature credit PASS')
  const staff = await b.newPage({ viewport: { width: 1440, height: 900 } })
  staff.setDefaultTimeout(6000)
  await staff.goto(base + '/en/cv')
  const secret = fs.readFileSync('runtime/test/otp', 'utf8')
  await staff.fill('[name=otp]', new TOTP({ secret }).generate())
  await staff.locator('[action$=staff] button').click()
  await staff.waitForSelector('[data-office]')
  for (const lang of ['en', 'ar'])
    for (const tab of [
      'stock',
      'orders',
      'config',
      'finance',
      'analytics',
      'content',
      'queue',
      'history',
      'people',
    ]) {
      const r = await staff.goto(base + '/' + lang + '/cv?tab=' + tab)
      assert.equal(r.status(), 200)
      await staff.waitForSelector('#results', { state: 'attached' })
      if (tab === 'stock' || tab === 'analytics')
        await staff.screenshot({ path: 'evidence/' + lang + '-' + tab + '.jpg', quality: 80 })
    }
  await staff.goto(base + '/en/cv?tab=orders&filter=' + oid)
  await staff.locator('#results>details>summary').first().click()
  await staff.locator('summary').filter({ hasText: 'Verify bank receipt' }).click()
  const form = staff.locator('form').filter({ has: staff.locator('[name=op][value=collectPart]') })
  await form.locator('[name=reference]').fill('FIX-' + Date.now())
  await form.locator('[name=n]').fill('247000')
  await form.locator('[name=reason]').fill('Matched fixture evidence')
  await form.locator('button').click()
  await page.reload()
  assert.match(await page.locator('main').innerText(), /paid/i)
  console.log('CV · staff TOTP, bilingual sections and private bank receipt approval PASS')
  await act('reorder')
  assert.match(await page.locator('main').innerText(), /Field Club/)
  await visit('/en/order/' + oid)
  await act('cancel')
  console.log('F50 reorder and cancellation PASS')
  await visit('/en/shop')
  await page.locator('[data-layout="0"]').click()
  await page.reload()
  await page.waitForSelector('.grid.gallery')
  const session = await page.context().newCDPSession(page)
  await session.send('Network.enable')
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 260,
    downloadThroughput: 78000,
    uploadThroughput: 40000,
  })
  await page.route('**/p/hero*', (route) => route.abort())
  page.setDefaultTimeout(25000)
  await visit('/ar/')
  await page.waitForSelector('#hero.missing')
  await page.context().setOffline(true)
  await page.waitForSelector('#message:not([hidden])')
  console.log('Gallery preference, slow link, missing media and offline status PASS')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
