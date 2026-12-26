import test from 'node:test'
import { readFileSync } from 'node:fs'
import { assert } from './support.mjs'
import { browser } from './browser.mjs'
const picture = { name: 'cap.webp', mimeType: 'image/webp', buffer: readFileSync('public/p/0.webp') }
const upload = async (p, type) => {
  await p.evaluate(async (type) => {
    const field = document.querySelector('[name=local]')
    const c = document.createElement('canvas')
    c.width = 500
    c.height = 320
    const g = c.getContext('2d')
    g.fillStyle = '#141d36'
    g.fillRect(0, 0, 500, 320)
    g.fillStyle = '#f6e4c8'
    if (type === 'contrast') g.fillRect(250, 0, 250, 320)
    if (type === 'pattern') for (let i = 0; i < 500; i += 6) g.fillRect(i, 0, 3, 320)
    if (type === 'transparent') g.clearRect(0, 0, 500, 320)
    if (type === 'tonal') g.clearRect(0, 0, 50, 25)
    const data = new DataTransfer()
    const blob = await new Promise((r) => c.toBlob(r))
    data.items.add(new File([blob], 'palette.png', { type: 'image/png' }))
    field.files = data.files
    await field.onchange()
  }, type)
}
const drag = async (p, selector) => {
  const canvas = p.locator(selector)
  await canvas.scrollIntoViewIfNeeded()
  const box = await canvas.boundingBox()
  await canvas.evaluate((c) => c.onpointerup({ offsetX: 0, offsetY: 0 }))
  await p.mouse.move(box.x + 145, box.y + 127)
  await p.mouse.down()
  await p.mouse.move(box.x + 45, box.y + 27)
  await p.mouse.up()
}
test('Client-side product tools', async (t) => {
  const { open } = await browser(t)
  await t.test(
    'Local sampling, pattern detection, invalid images and stale decoder results',
    async (t) => {
      const { p } = await open(t, '/en/match')
      const local = p.locator('[name=local]')
      await p.waitForFunction(() => !!document.querySelector('[name=local]').onchange)
      for (const type of ['tonal', 'contrast', 'pattern']) {
        await upload(p, type)
        assert.equal(await p.locator('[name=look]').inputValue(), type)
      }
      await upload(p, 'transparent')
      assert.equal(await p.locator('#palette').textContent(), '')
      await upload(p, 'tonal')
      await drag(p, 'canvas')
      assert.equal(await p.locator('[name=color]').inputValue(), 'navy')
      await p.locator('canvas + button').evaluate((b) => b.click())
      assert.ok(await p.locator('canvas').isHidden())
      await local.setInputFiles([])
      assert.match(await p.locator('#palette').innerText(), /manually/)
      await local.setInputFiles({ ...picture, mimeType: 'text/plain' })
      assert.ok(await p.locator('canvas').isHidden())
      const closed = await p.evaluate(async () => {
        const original = window.createImageBitmap,
          el = document.querySelector('[name=local]')
        let closes = 0
        window.createImageBitmap = async () => ({ width: 6100, height: 5000, close: () => closes++ })
        await uploadFile('image/png')
        await uploadFile('image/png')
        window.createImageBitmap = async () => {
          el.value = ''
          return { close: () => closes++ }
        }
        await uploadFile('image/png')
        window.createImageBitmap = original
        async function uploadFile(type) {
          const data = new DataTransfer()
          data.items.add(new File(['sample'], 'x.png', { type }))
          el.files = data.files
          await el.onchange()
        }
        return closes
      })
      assert.equal(closed, 3)
    },
  )
  await t.test('Image search ranks a local catalog and discards outdated matches', async (t) => {
    const { p, go, collect } = await open(t, '/ar/visual')
    for (const lang of ['ar', 'en']) {
      if (lang === 'en') await go('/en/visual')
      await p.waitForFunction(() => !!document.querySelector('[name=local]').onchange)
      await p.evaluate(() => {
        const out = document.getElementById('likely')
        const catalog = [
          { src: '/p/0.webp', name: 'First', href: '/en/product/C1-58' },
          { views: ['/p/8.webp'], name: 'Second', href: '/en/product/C9-58' },
          { src: 'https://outside.invalid/cap.webp' },
          { src: '/not-an-image.webp' },
          { views: 42 },
        ]
        out.dataset.catalog = JSON.stringify(catalog)
      })
      await p.locator('[name=local]').setInputFiles(picture)
      await p.waitForFunction(() => document.querySelectorAll('#likely a').length === 2)
      assert.equal(await p.locator('#likely a').first().textContent(), 'First')
      await drag(p, 'canvas')
      await upload(p, 'tonal')
      await p.waitForFunction(() =>
        /Uncertain\. Try a closer crop\.|تعذّر تحديد اللون بدقة\. جرّب صورة أوضح\./.test(document.querySelector('#likely').textContent),
      )
      await collect()
      await p.evaluate(() => {
        const out = document.getElementById('likely')
        out.dataset.catalog = '[]'
        document.querySelector('[name=local]').dispatchEvent(new Event('change'))
      })
      await p.waitForFunction(() => !document.querySelector('canvas').hidden)
      assert.equal(await p.locator('#likely a').count(), 0)
    }
  })
  await t.test(
    'Embroidery placement, artwork validity, privacy masking and batch quantity estimates',
    async (t) => {
      const { p, go, collect } = await open(t, '/en/custom')
      await p.waitForFunction(() => document.getElementById('estimate').textContent.includes('LYD'))
      const file = p.locator('main input[type=file]'),
        amount = async () => parseFloat(await p.locator('#estimate').innerText())
      const initial = await amount()
      await p.locator('main input[name=text]').fill('021')
      assert.equal(await amount(), initial + 4.5)
      await file.setInputFiles(picture)
      await p.waitForFunction(() =>
        document.querySelector('main [name=photo]')?.value.startsWith('data:image/'),
      )
      assert.equal(await amount(), initial + 29.5)
      for (const placement of ['back', 'side', 'front'])
        await p.locator('[name=placement]').selectOption(placement, { force: true })
      await p.locator('[name=fabric]').selectOption('cream', { force: true })
      await file.setInputFiles([])
      assert.equal(await amount(), initial + 4.5)
      await file.setInputFiles({ ...picture, mimeType: 'text/plain' })
      assert.match(await p.locator('#message').innerText(), /smaller/)
      await file.setInputFiles({ ...picture, buffer: Buffer.from('invalid') })
      await p.waitForFunction(() => !document.querySelector('main [type=file]').files.length)
      await p.evaluate(() => {
        const input = document.querySelector('main [type=file]')
        input.form.setAttribute('data-preview-only', '')
        const data = new DataTransfer()
        data.items.add(new File(['test'], 'x.png', { type: 'image/png' }))
        input.files = data.files
        input.onchange()
      })
      assert.equal(await p.locator('main input[name=photo]').inputValue(), '')
      await collect()
      await go('/ar/team-orders')
      await p.waitForFunction(() => !!document.querySelector('main form').oninput)
      const roster = p.locator('main [name=roster]')
      await roster.fill('56=3,58=2')
      assert.match(await p.locator('#estimate').textContent(), /^5 قطعة/)
      await roster.fill('56=3,58=')
      assert.doesNotMatch(await p.locator('#estimate').textContent(), /قطعة/)
      await p.evaluate(() => {
        document.querySelector('main [type=file]').closest('details').open = true
        const el = document.createElement('input')
        el.type = 'hidden'
        el.name = 'redacted'
        document.querySelector('main form').append(el)
      })
      await file.setInputFiles(picture)
      await p.waitForSelector('main form canvas')
      await file.setInputFiles(picture)
      await p.waitForFunction(() =>
        document.querySelector('main [name=photo]')?.value.startsWith('data:image/jpeg'),
      )
      const value = await p.locator('main [name=photo]').inputValue()
      await drag(p, 'main form canvas')
      assert.notEqual(await p.locator('main [name=photo]').inputValue(), value)
      assert.equal(await p.locator('.redaction').count(), 1)
    },
  )

  await t.test('Discover swipes, compare views and live poll refresh', async (t) => {
    const { p, go, collect } = await open(t, '/en/discover', async (page) => {
      await page.addInitScript(() => {
        const interval = window.setInterval
        window.setInterval = (fn, ms, ...args) =>
          ms === 5000 ? ((window.poll = fn), 1) : interval(fn, ms, ...args)
      })
    })
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.waitForFunction(() => !!document.querySelector('.focus .pass'))
    const actions = await p.evaluate(() => {
      const el = document.querySelector('.focus'),
        out = []
      el.addEventListener('submit', (e) => {
        e.preventDefault()
        out.push(e.target.querySelector('button').className)
      })
      for (const x of [95, 10, 200]) {
        for (const [type, clientX] of [
          ['touchstart', 100],
          ['touchend', x],
        ]) {
          const t = new Touch({ identifier: 1, target: el, clientX })
          el.dispatchEvent(new TouchEvent(type, { touches: [t], changedTouches: [t] }))
        }
      }
      return out
    })
    assert.equal(actions.length, 2)
    assert.match(actions[0], /pass/)
    assert.match(actions[1], /save/)
    const path = await p.evaluate(async () => {
      const csrf = document.querySelector('input[name=csrf]').value
      async function post(action, data) {
        const response = await fetch('/en/do/' + action, {
          method: 'POST',
          body: new URLSearchParams({ csrf, ...data }),
        })
        if (!response.ok) throw Error(action)
        return new URL(response.url).pathname + new URL(response.url).search
      }
      for (const sku of ['C1-58', 'C3-OS']) {
        await post('compare', { sku })
        await post('like', { sku })
      }
      return post('share', { kind: 'vote' })
    })
    await collect()
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await go('/en/compare')
    await p.waitForFunction(() => !!document.querySelector('[data-view]')?.onclick)
    for (const view of ['1', '0']) {
      await p.locator('[data-view="' + view + '"]').evaluate((b) => b.click())
      assert.equal(
        await p
          .locator('.sync')
          .first()
          .evaluate((el) => el.src.endsWith('b.webp')),
        view === '1',
      )
    }
    await collect()
    await go(path)
    await p.waitForFunction(() => typeof window.poll === 'function')
    await p.evaluate(async () => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      await window.poll()
      delete document.hidden
      document.querySelector('main strong').textContent = 'Stale'
      await window.poll()
    })
    assert.notEqual(await p.locator('main strong').first().textContent(), 'Stale')
    await p.route(
      '**/shared/**',
      (r) => r.fulfill({ contentType: 'text/html', body: '<p>Expired poll</p>' }),
      { times: 1 },
    )
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => window.poll())])
    assert.ok(await p.locator('[data-poll]').count())
  })
  await t.test(
    'Office CSV protects formulas, quotes and line breaks, saved views stay scoped',
    async (t) => {
      const { p } = await open(t, '/en/')
      const result = await p.evaluate(async () => {
        document.body.innerHTML =
          '<a id="view"></a><button id="save"></button><button id="export"></button><div id="results"><details><summary>=1+"test"\nnext</summary></details></div>'
        history.replaceState(null, '', '/en/cv?tab=orders')
        let data, name
        URL.createObjectURL = (blob) => {
          data = blob
          return 'blob:fixture'
        }
        HTMLAnchorElement.prototype.click = function () {
          name = this.download
        }
        await import('/office.js')
        document.querySelector('#save').click()
        document.querySelector('#export').click()
        return [name, await data.text(), document.querySelector('#view').textContent]
      })
      assert.deepEqual(result, ['021.csv', '" \'=1+""test"" next"', '↗ orders'])
    },
  )

  await t.test(
    'Image matching drops late results, clips pointer coordinates and clears samples on pagehide',
    async (t) => {
      const { p } = await open(t, '/ar/visual')
      await p.waitForFunction(() => document.querySelector('[name=local]').onchange !== null)
      await p.locator('[name=local]').setInputFiles({ ...picture, mimeType: 'text/plain' })
      await p.waitForFunction(() => document.querySelector('#palette').textContent.includes('يدوياً'))
      await p.evaluate(() => {
        const field = document.querySelector('[name=color]')
        document.body.append(field)
        const shade = field.cloneNode(true)
        shade.name = 'shade'
        document.body.append(shade)
        document.querySelector('#likely').dataset.catalog = JSON.stringify([
          { src: '/p/0.webp', name: 'Old result' },
        ])
        HTMLImageElement.prototype.decode = function () {
          return new Promise((resolve) => {
            window.decoded = resolve
          })
        }
      })
      await upload(p, 'tonal')
      await p.waitForFunction(() => !!window.decoded)
      assert.equal(await p.locator('[name=shade]').last().inputValue(), 'navy')
      await p.evaluate(async () => {
        const output = document.querySelector('#likely')
        output.dataset.catalog = '[]'
        document.querySelector('canvas + button').click()
        window.decoded()
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      assert.equal(await p.locator('#likely').textContent(), '')
      await upload(p, 'tonal')
      const state = await p.evaluate(() => {
        const cn = document.querySelector('canvas')
        const out = document.querySelector('#likely')
        out.remove()
        const rect = cn.getBoundingClientRect()
        return { x: rect.left + 12, y: rect.top + 12 }
      })
      await p.mouse.click(state.x, state.y)
      await p.evaluate(() => {
        const cn = document.querySelector('canvas')
        const outside = { offsetX: cn.clientWidth + 1, offsetY: cn.clientHeight + 1, pointerId: 1 }
        cn.onpointerdown(outside)
        cn.onpointerup(outside)
        const clean = document.createElement('div')
        clean.id = 'likely'
        document.body.append(clean)
        dispatchEvent(new PageTransitionEvent('pagehide'))
      })
      assert.ok(await p.locator('canvas').isHidden())
      assert.equal(await p.locator('[name=local]').inputValue(), '')
    },
  )
  await t.test(
    'A superseded design releases the decoded bitmap and both languages retain price units',
    async (t) => {
      const { p, go } = await open(t, '/ar/custom')
      await p.waitForFunction(() => document.querySelector('#estimate')?.textContent.includes('قطعة'))
      await p.evaluate(() => {
        const decode = window.createImageBitmap
        window.createImageBitmap = async (file) => {
          const bitmap = await decode(file)
          window.delayed = bitmap
          return new Promise((resolve) => {
            window.finish = () => resolve(bitmap)
          })
        }
      })
      const field = p.locator('main [type=file]')
      await field.setInputFiles(picture)
      await p.waitForFunction(() => typeof window.finish === 'function')
      await field.setInputFiles([])
      await p.evaluate(() => window.finish())
      await p.waitForFunction(() => window.delayed.width === 0)
      await go('/en/team-orders')
      await p.waitForFunction(() => !!document.querySelector('main form').oninput)
      await p.locator('[name=roster]').fill('56=1,58=4')
      assert.match(await p.locator('#estimate').textContent(), /^5 units · Pricing follows a team quote/)
    },
  )
  await t.test(
    'Invalid handoff fragments cannot submit credentials and export-less roles can save their view',
    async (t) => {
      const { p } = await open(t, '/en/desk?tab=stock#invalid', async (page) => {
        await page.route('**/desk?tab=stock', (r) =>
          r.fulfill({
            contentType: 'text/html',
            body: `<form><input name="ticket"></form><button id="save">Save</button><a id="view"></a>`,
          }),
        )
      })
      const state = await p.evaluate(async () => {
        await import('/office.js')
        document.querySelector('#save').click()
        await import('/handoff.js')
        return [
          document.querySelector('#view').textContent,
          location.hash,
          document.querySelector('input').value,
        ]
      })
      assert.deepEqual(state, ['↗ stock', '', ''])
    },
  )

  await t.test(
    'Losing a canvas backing store after readback never submits an empty color sample',
    async (t) => {
      const { p } = await open(t, '/en/match')
      await p.waitForFunction(() => !!document.querySelector('[name=local]').onchange)
      await p.evaluate(() => {
        const canvas = document.querySelector('canvas')
        const ctx = canvas.getContext('2d')
        const native = ctx.getImageData.bind(ctx)
        window.readbackSizes = []
        // Emulate a graphics host releasing pixel memory immediately after the native read.
        ctx.getImageData = (...args) => {
          const pixels = native(...args)
          window.readbackSizes.push([pixels.width, pixels.height])
          canvas.width = 0
          return pixels
        }
      })
      await upload(p, 'tonal')
      assert.deepEqual(await p.evaluate(() => window.readbackSizes), [[500, 320]])
      assert.equal(await p.locator('#palette').textContent(), '')
      assert.equal(await p.locator('#likely a').count(), 0)
      await p.locator('canvas + button').evaluate((b) => b.click())
      assert.equal(await p.locator('canvas').evaluate((canvas) => canvas.width), 500)
      assert.equal(await p.locator('[name=local]').inputValue(), '')
    },
  )
})
