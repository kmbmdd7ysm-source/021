import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { seed, taxonomy } from '../src/model.ts'

const root = 'http://127.0.0.1:3102'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.setDefaultTimeout(9000)
  const errors = [],
    traffic = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => traffic.push(r.url()))
  const fixture = seed(),
    variants = Object.values(fixture.variants)
  for (const lang of ['ar', 'en']) {
    for (const width of [320, 390, 430, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 844 })
      const sku = width === 320 ? 'C9-60' : 'C7-OS'
      await page.goto(root + '/' + lang + '/mirror/' + sku)
      await page.waitForFunction(() => !!document.querySelector('[name=cap]').onchange)
      await page.evaluate(() => document.fonts.ready)
      assert.equal(await page.inputValue('[name=cap]'), sku.split('-')[0])
      const row = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.querySelector('.example').getAttribute('src'),
      ])
      assert(row[0] <= width, lang + ' overflow ' + width)
      assert.equal(row[1], fixture.variants[sku].media[0])
      if (width === 390) {
        const res = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
        assert.deepEqual(
          res.violations.map((x) => x.id),
          [],
        )
      }
    }
  }
  assert(
    !traffic.some(
      (url) => url.includes('face.task') || url.includes('vision.mjs') || !url.startsWith(root + '/'),
    ),
  )
  console.log(
    'PASS · 14 mirror layouts, English and Arabic 320–1920, two axe scans, selected product fallback and no camera model before consent',
  )
  await page.setViewportSize({ width: 1280, height: 960 })
  await page.goto(root + '/en/product/C6-OS')
  await page.click('[data-rotate]')
  const dialog = page.locator('#spin[open]')
  await dialog.waitFor()
  const select = dialog.locator('select')
  assert.equal(await select.inputValue(), 'C6')
  const rows = await select
    .locator('option')
    .evaluateAll((opts) => opts.map((o) => ({ style: o.dataset.style, model: o.value })))
  assert.deepEqual(new Set(rows.map((r) => r.style)), new Set(taxonomy.styles))
  assert.equal(rows.length, 9)
  const distinct = new Set(),
    shots = []
  for (const [i, r] of rows.entries()) {
    assert.equal(variants.find((x) => x.model === r.model).style, r.style)
    await select.selectOption(r.model)
    const png = await dialog.locator('canvas').screenshot()
    const sample = await sharp(png).resize(360, 240, { fit: 'contain' }).png().toBuffer()
    distinct.add(createHash('sha256').update(sample).digest('hex'))
    const info = await sharp(sample).stats()
    assert(info.channels[0].stdev > 9, 'missing render ' + r.model)
    shots.push({ input: sample, left: (i % 3) * 360, top: Math.floor(i / 3) * 240 })
  }
  assert.equal(distinct.size, 9)
  await sharp({ create: { width: 1080, height: 720, channels: 3, background: '#faeddd' } })
    .composite(shots)
    .jpeg({ quality: 92 })
    .toFile('evidence/silhouettes.jpg')
  await page.keyboard.press('Escape')
  await page.goto(root + '/ar/mirror/C1-58')
  await page.waitForFunction(() => !!document.querySelector('[name=cap]').onchange)
  await page.selectOption('[name=cap]', 'C2')
  assert.equal(await page.locator('.example').getAttribute('src'), '/p/look1.webp')
  await page.selectOption('[name=cap]', 'C8')
  assert.equal(await page.locator('.example').getAttribute('src'), '/p/7.webp')
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          throw Error('Denied')
        },
      },
    }),
  )
  await page.click('[data-start]')
  await page.waitForFunction(() =>
    document.querySelector('#cameraState').textContent.includes('مش متاحة'),
  )
  assert(await page.locator('.example').isVisible())
  assert(!(await page.locator('#capture').isVisible()))
  assert.deepEqual(errors, [])
  console.log(
    'PASS · nine distinct WebGL renderings across seven shapes, product selection, permission denial and matching fallback switch',
  )
} finally {
  await b.close()
}
