import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const origin = process.env.BASE || 'http://127.0.0.1:3102'
assert.ok(origin.startsWith('http://127.0.0.1:'))
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  for (const lang of ['en', 'ar']) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 950 },
      reducedMotion: 'reduce',
    })
    const p = await ctx.newPage()
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(6000)
    const visit = async (path) =>
      assert.equal((await p.goto(origin + '/' + lang + '/' + path)).status(), 200)
    await visit('product/C1-56')
    const second = await ctx.newPage()
    await second.goto(origin + '/' + lang + '/bag')
    await p.click('[action$="/add"] button')
    await second.waitForSelector('form[action$="/bag"]')
    assert.ok((await second.locator('main').innerText()).includes('56'))
    await second.close()
    await visit('custom')
    const design = () => p.locator('#design').evaluate((c) => c.toDataURL().length)
    await p.fill('input[name=text]', 'Lab')
    const before = await design()
    await p.setInputFiles('input[type=file]', 'public/logo.png')
    await p.waitForFunction(
      (size) => document.querySelector('#design').toDataURL().length !== size,
      before,
    )
    assert.notEqual(await design(), before)
    await p.selectOption('[name=placement]', 'side')
    await p.check('[name=rights]')
    assert.ok(await p.locator('input[name=photo]').inputValue())
    console.log(lang, 'two tabs synchronized, artwork preview redrew and position changed')
    await visit('visual')
    const images = await Promise.all(
      [0, 3, 6].map((i) =>
        sharp('public/p/' + i + '.webp')
          .resize(300, 300, { fit: 'fill' })
          .png()
          .toBuffer(),
      ),
    )
    const buffer = await sharp({
      create: { width: 900, height: 300, channels: 3, background: '#faeddd' },
    })
      .composite(images.map((input, i) => ({ input, left: i * 300, top: 0 })))
      .png()
      .toBuffer()
    let sent = 0
    p.on('request', (r) => {
      if (r.method() === 'POST') sent++
    })
    await p.setInputFiles('[name=local]', { name: 'selection.png', mimeType: 'image/png', buffer })
    await p.waitForSelector('#likely a')
    const bounds = await p.locator('canvas').boundingBox()
    const { x, y, width, height } = bounds
    for (const [i, sku] of [
      [1, 'C4-OS'],
      [0, 'C1-56'],
      [2, 'C7-OS'],
    ]) {
      await p.mouse.move(x + (i * width) / 3 + 1, y + 1)
      await p.mouse.down()
      await p.mouse.move(x + ((i + 1) * width) / 3 - 1, y + height - 1, { steps: 10 })
      await p.mouse.up()
      await p.waitForFunction((s) => document.querySelector('#likely a')?.href.endsWith(s), sku)
    }
    await visit('match')
    await p.setInputFiles('[name=local]', { name: 'outfit.png', mimeType: 'image/png', buffer })
    await p.waitForFunction(() => document.querySelector('[name=look]').value !== '')
    await p.selectOption('[name=look]', 'tonal')
    await p.selectOption('[name=color]', 'forest')
    await p.click('main form button.btn')
    await p.waitForURL(/look=tonal/)
    assert.equal(await p.locator('main [name=color]').inputValue(), 'forest')
    console.log(lang, 'F04 local style suggestion and manual palette correction')
    assert.equal(sent, 0)
    console.log(
      lang,
      'F23 three separate crops on a three-cap composite found the expected first SKU, no POST',
    )
    for (const path of ['', 'shop', 'product/C1-56', 'checkout', 'account']) {
      await visit(path)
      await p.setViewportSize({ width: 640, height: 450 })
      await p.addStyleTag({ content: 'html {font-size:200% !important}' })
      const delta = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(delta < 2, lang + ' ' + path + ' zoom overflow ' + delta)
    }
    assert.deepEqual(errors, [])
    console.log(
      lang,
      '200% root text emulation at 640 CSS pixels on five routes, no horizontal document overflow',
    )
    await ctx.close()
  }
} finally {
  await browser.close()
}
