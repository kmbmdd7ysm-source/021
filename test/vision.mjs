import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(5000)
  await p.goto('http://127.0.0.1:3102/en/visual')
  let submits = 0
  p.on('request', (r) => {
    if (r.method() !== 'GET') submits++
  })
  const samples = await p.locator('#likely').evaluate((e) => JSON.parse(e.dataset.catalog))
  let hits = 0,
    n = 0
  const upload = async (buffer) => {
    await p.setInputFiles('[name=local]', { name: 'mobile.jpg', mimeType: 'image/jpeg', buffer })
    await p.waitForSelector('#likely a')
  }
  for (const item of samples) {
    for (const [view, src] of item.views.entries()) {
      const photo = sharp('public' + src)
        .resize(257, 231, { fit: 'fill' })
        .modulate({ brightness: view ? 0.84 : 1.09, saturation: 0.88 })
      if (view) photo.flop()
      await upload(await photo.jpeg({ quality: 61 }).toBuffer())
      const nearest = await p.locator('#likely a').first().getAttribute('href')
      if (nearest === item.href) hits++
      else console.log(src, nearest, 'expected', item.href)
      n++
      await p.getByText('Clear local image').click()
      assert(await p.locator('canvas').isHidden())
      assert.equal(await p.locator('#likely a').count(), 0)
    }
  }
  await upload(
    await sharp({ create: { width: 200, height: 320, channels: 3, background: '#faeddd' } })
      .jpeg()
      .toBuffer(),
  )
  assert.match(await p.locator('#likely').innerText(), /Uncertain/)
  assert.equal(submits, 0)
  console.log(
    'Visual retrieval · ' +
      hits +
      '/' +
      n +
      ' first results for resized, compressed, relit catalog views including mirrored alternate views. Blank input uncertain. No photo POST. Clear resets canvas and result links. Fixture images only.',
  )
  assert(n >= 12 && hits >= n * 0.8)
} finally {
  await browser.close()
}
