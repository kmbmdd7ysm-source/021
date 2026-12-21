import test from 'node:test'
import { assert } from './support.mjs'
import { browser } from './browser.mjs'

test('Progressive enhancement and interrupted customer journeys', async (t) => {
  const { open } = await browser(t)
  await t.test(
    'Standalone dialogs, print cleanup, image failures and duplicate submissions',
    async (t) => {
      const { p } = await open(t, '/en/fixture', async (page) => {
        await page.route('**/tools.js', (r) => r.abort())
        await page.route('**/fixture', (r) =>
          r.fulfill({
            contentType: 'text/html',
            body: `<!doctype html><html lang="en"><body>
<div id="message" hidden></div><button data-tools data-open="sample">Show</button>
<dialog id="sample"><button data-close>Close</button></dialog>
<section><button data-print>Print</button></section><details open><button data-print>Print</button></details>
<button data-print>Print page</button><img src="data:image/png,broken">
<button data-preview>Show box</button><button data-frame="1">Next</button><span data-time="0"></span>
<div class="picture"></div><form id="upload"><input name="photo" type="file"><button type="button">Save</button></form>
<form action="/en/do/hold"><input name="phone" data-local="true" value="0910000000"><button>Order</button><p data-checkout-help></p></form>
<script defer src="/app.js"></script>`,
          }),
        )
        await page.addInitScript(() => {
          window.prints = []
          window.print = () => {
            window.prints.push(document.querySelector('.printing')?.tagName || 'document')
            dispatchEvent(new Event('afterprint'))
          }
          FileReader.prototype.readAsDataURL = function () {
            this.dispatchEvent(new Event('error'))
          }
          const wait = window.setTimeout
          window.setTimeout = (fn, n, ...args) => wait(fn, n === 2500 ? 15 : n, ...args)
        })
      })
      await p.waitForFunction(() =>
        document.querySelector('#message').textContent.includes('Unavailable'),
      )
      assert.equal(await p.locator('img.missing').getAttribute('alt'), 'Image unavailable')
      assert.equal(await p.locator('[data-time]').textContent(), 'Time elapsed')
      await p.locator('[data-open]').click()
      await p.locator('[data-close]').click()
      await p.waitForFunction(() => document.activeElement.matches('[data-open]'))
      const prints = await p.evaluate(() => {
        document.querySelectorAll('[data-print]').forEach((b) => b.click())
        document.querySelector('[data-preview]').click()
        const b = document.querySelector('[data-frame]')
        b.click()
        const i = document.createElement('img')
        i.id = 'hero'
        document.body.append(i)
        b.click()
        const image = document.querySelector('.picture')
        for (const [evt, clientX] of [
          ['pointerdown', 95],
          ['pointerup', 5],
        ])
          image.dispatchEvent(new PointerEvent(evt, { clientX }))
        return { log: window.prints, left: document.querySelectorAll('.printing').length }
      })
      assert.deepEqual(prints, { log: ['SECTION', 'DETAILS', 'document'], left: 0 })
      await p
        .locator('[type=file]')
        .setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: Buffer.from('trial') })
      assert.equal(await p.locator('[type=file]').inputValue(), '')
      assert.ok(await p.locator('#upload button').isEnabled())
      assert.deepEqual(
        await p.evaluate(() => {
          const f = document.querySelector('#upload')
          return [1, 2].map(() =>
            f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })),
          )
        }),
        [true, false],
      )
      await p.waitForFunction(() =>
        document.querySelector('#message').textContent.includes('Still working'),
      )
      await p.route('**/do/hold', (r) => r.fulfill({ json: { path: '/en/order/021-DEMO' } }))
      await p.route('**/order/021-DEMO', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<main>Test confirmation</main>' }),
      )
      await p.locator('form[action] button').click()
      await p.waitForURL('**/order/021-DEMO')
      assert.ok(await p.evaluate(() => Number(localStorage.getItem('021:sync')) > 0))
    },
  )
  await t.test(
    'Cross-tab changes, restored history and reconnection refresh the storefront',
    async (t) => {
      const { p } = await open(t, '/en/care')
      for (const kind of ['storage', 'online', 'pageshow']) {
        const nav = p.waitForEvent('load')
        await p.evaluate((kind) => {
          if (kind === 'storage') {
            const input = document.createElement('input')
            document.body.append(input)
            input.focus()
            dispatchEvent(new StorageEvent('storage', { key: '021:sync' }))
            input.blur()
            dispatchEvent(new StorageEvent('storage', { key: '021:sync' }))
          } else if (kind === 'online') dispatchEvent(new Event(kind))
          else dispatchEvent(new PageTransitionEvent(kind, { persisted: true }))
        }, kind)
        await nav
        assert.match(p.url(), /\/en\/care$/)
        assert.ok(await p.locator('main').count())
      }
    },
  )
  await t.test(
    'Animated hero, standalone 3D viewer, restricted textures and unavailable model',
    async (t) => {
      const { p } = await open(t, '/en/')
      await p.emulateMedia({ reducedMotion: 'no-preference' })
      await p.evaluate(() => {
        window.shopDialog = undefined
        document.querySelector('[data-frame]').click()
        document.querySelector('[data-rotate]').click()
      })
      await p.waitForFunction(() => document.querySelector('#spin').open)
      await p.evaluate(() => {
        document.querySelector('[data-rotate]').click()
        document.querySelector('#spin').close()
      })
      await p.waitForFunction(() => document.activeElement.matches('[data-rotate]'))
      await p.route('**/glb-loader.js', (r) =>
        r.fulfill({
          contentType: 'application/javascript',
          body: `export class GLTFLoader {
 constructor(manager){this.manager=manager}
 async parseAsync(){this.manager.resolveURL('https://external.invalid/texture.png')}
 }`,
        }),
      )
      const info = Buffer.from(JSON.stringify({ meshes: [{}], buffers: [{}] }))
      const body = Buffer.concat([
        Buffer.from(new Uint32Array([0x46546c67, 2, 20 + info.length, info.length, 0x4e4f534a]).buffer),
        info,
      ])
      await p.route('**/sample.glb', (r) => r.fulfill({ body, contentType: 'model/gltf-binary' }))
      assert.equal(
        await p.evaluate(async () => {
          const { readModel } = await import('/mesh.js')
          try {
            await readModel('/sample.glb')
          } catch (e) {
            return e.message
          }
        }),
        'External texture blocked',
      )
      await p.evaluate(() => {
        document.querySelector('#spin select')?.remove()
        document.querySelector('#spin').dataset.mesh = '/sample.glb'
        document.querySelector('[data-rotate]').click()
      })
      await p.waitForFunction(() => document.querySelector('#message').textContent.includes('stills'))
      assert.ok(await p.locator('[data-rotate]').first().isEnabled())
    },
  )

  await t.test(
    'Picker stack restores focus, validation expands fields and offline submission is cancelled',
    async (t) => {
      const { p } = await open(t, '/en/shop', async (page) => {
        await page.route('**/en/shop', async (r) => {
          const res = await r.fetch()
          const body = (await res.text()).replace(
            '<main',
            `<dialog id="custom"><select required><option value="" data-example="/p/0.webp">Choose</option></select></dialog>
 <dialog id="zoom"><img alt=""><button data-magnify>Magnify</button></dialog><button data-share-product>Share</button><form id="extra" data-preview-only><details><select id="empty" required></select></details><details></details><select multiple></select></form><main`,
          )
          await r.fulfill({ response: res, body })
        })
        await page.addInitScript(() => {
          sessionStorage.setItem('021:searches', '{')
          const wait = window.setTimeout
          window.setTimeout = (fn, n, ...args) => wait(fn, n === 3200 ? 120 : n, ...args)
        })
      })
      assert.equal(await p.locator('#zoom').getAttribute('aria-label'), 'Product photographs')
      assert.ok(await p.locator('#custom').getAttribute('aria-label'))
      const flags = await p.evaluate(() => {
        dispatchEvent(new Event('scroll'))
        const f = document.querySelector('#extra')
        const valid = f.reportValidity()
        const sent = f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
        return [valid, sent, ...[...f.querySelectorAll('details')].map((d) => d.open)]
      })
      assert.deepEqual(flags, [false, false, true, false])
      await p.waitForFunction(() => document.querySelector('#message').hidden)
      await p.evaluate(() => {
        dispatchEvent(new PopStateEvent('popstate'))
        window.shopDialog(document.querySelector('#custom'), document.querySelector('header .bag'))
        document.querySelector('#custom .picker').click()
      })
      await p.locator('#choice input').first().dispatchEvent('keydown', { key: 'x' })
      await p.locator('#choice [data-options] img').waitFor({ state: 'attached' })
      assert.equal(await p.locator('#custom').getAttribute('hidden'), '')
      await p.evaluate(() => history.back())
      await p.waitForFunction(() => document.activeElement.matches('#custom .picker'))
      await p.evaluate(() => {
        const d = document.querySelector('#custom')
        const { x, y } = d.getBoundingClientRect()
        d.dispatchEvent(new MouseEvent('click', { clientX: x + 2, clientY: y + 2 }))
        if (!d.open) throw Error('unexpected dismissal')
        history.replaceState(null, '', location.href)
        d.close()
        document
          .querySelector('[data-options]')
          .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      })
      await p.waitForFunction(() => document.activeElement.matches('header .bag'))
      await p.evaluate(() => {
        const dialog = document.querySelector('#zoom')
        dialog.showModal()
        dialog.close()
      })
      await p.context().setOffline(true)
      assert.equal(
        await p.evaluate(() =>
          document
            .querySelector('form')
            .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
        ),
        false,
      )
      assert.ok(await p.locator('#message').textContent())
    },
  )
  await t.test('History return, alternate photo and removing a saved favorite', async (t) => {
    const { p, go } = await open(t, '/en/shop')
    const follow = async () => {
      await p
        .locator('a[href*="/product/"]')
        .first()
        .evaluate((a) => a.click())
      await p.waitForURL('**/product/**')
    }
    await follow()
    await p
      .locator('[data-smart-back]')
      .first()
      .evaluate((a) => a.click())
    await p.waitForURL('**/en/shop')
    await go('/en/product/C1-58')
    const old = await p.locator('.primary').first().getAttribute('src')
    await p
      .locator('.picture')
      .first()
      .evaluate((el) => {
        for (const [evt, clientX] of [
          ['pointerdown', 100],
          ['pointerup', 0],
        ])
          el.dispatchEvent(new PointerEvent(evt, { clientX }))
      })
    assert.notEqual(await p.locator('.primary').first().getAttribute('src'), old)
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    const like = p.locator('form[action$="/do/like"]').first()
    await like.evaluate((f) => f.requestSubmit())
    await p.waitForFunction(
      () =>
        document.querySelector('form[action$="/do/like"] button').getAttribute('aria-pressed') ===
        'true',
    )
    await go('/en/favorites')
    await Promise.all([p.waitForEvent('load'), like.evaluate((f) => f.requestSubmit())])
    assert.equal(await like.count(), 0)
    await go('/en/product/C1-58')
    assert.equal(
      await p
        .locator('[data-smart-back]')
        .first()
        .evaluate((a) => {
          const ev = new MouseEvent('click', { cancelable: true })
          a.onclick(ev)
          return ev.defaultPrevented
        }),
      false,
    )
  })

  await t.test(
    'Late suggestions, closed filters and outdated quick views cannot replace a newer selection',
    async (t) => {
      const { p } = await open(t, '/en/shop', async (p) => {
        await p.addInitScript(() => {
          const wait = window.setTimeout
          window.delays = {}
          window.setTimeout = (fn, n, ...args) => {
            if (n === 190 || n === 280) {
              window.delays[n] = fn
              return 0
            }
            return wait(fn, n, ...args)
          }
        })
      })
      const changes = await p.evaluate(async () => {
        const query = document.querySelector('#search [name=q]'),
          matches = document.querySelector('[data-matches]')
        const filter = document.querySelector('#filters'),
          check = document.querySelector('.refine [name=ready]')
        const quick = document.querySelector('[data-quick]'),
          inspect = document.querySelector('#inspect')
        const history = []
        const waitTask = () => new Promise((r) => setTimeout(r, 0))
        const response = (body) => new Response(body, { headers: { 'content-type': 'text/html' } })
        const suggest = async (text, wait = true) => {
          query.value = text
          query.oninput()
          if (wait) await window.delays[280]()
        }
        const reqs = []
        const original = window.fetch
        window.fetch = (url, { signal }) =>
          new Promise((resolve, reject) => reqs.push({ url, signal, resolve, reject }))
        query.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
        await suggest('n')
        history.push(reqs.length)
        for (const late of [true, false]) {
          const run = suggest('Navy')
          const r = reqs.shift()
          await suggest('a', false)
          history.push(r.signal.aborted)
          if (late) r.resolve(response('<p>Old result</p>'))
          else r.reject(new DOMException('cancelled', 'AbortError'))
          await run
          history.push(matches.childElementCount)
        }
        const fresh = suggest('pants')
        reqs.shift().resolve(response('<div class="grid"></div>'))
        await fresh
        history.push(matches.textContent)
        check.click()
        await window.delays[190]()
        history.push(reqs.length)
        filter.showModal()
        for (const late of [true, false]) {
          check.click()
          const recalc = window.delays[190]()
          const old = reqs.shift()
          check.click()
          if (late) old.resolve(response('<b data-count="899"></b>'))
          else old.reject(new DOMException('cancelled', 'AbortError'))
          await recalc
          history.push(!document.querySelector('[data-results]').textContent.includes('899'))
        }
        filter.close()
        const parent = filter.parentElement
        filter.remove()
        await window.delays[190]()
        history.push(document.querySelector('#message').textContent)
        const obsolete = window.delays[190]()
        check.dispatchEvent(new Event('input', { bubbles: true }))
        await obsolete
        parent.append(filter)
        for (const late of [true, false]) {
          quick.click()
          const r = reqs.shift()
          quick.click()
          if (late) r.resolve(response('<p>Older product</p>'))
          else r.reject(new DOMException('cancelled', 'AbortError'))
          await waitTask()
          history.push(
            r.signal.aborted,
            document.querySelector('[data-inspect]').getAttribute('aria-busy'),
          )
          const current = reqs.shift()
          current.resolve(response('<p>Unavailable</p>'))
          await waitTask()
        }
        const a = quick.closest('.card').querySelector('a[href*="/product/"]')
        a.href = 'https://other.invalid/product/test'
        quick.click()
        await waitTask()
        history.push(reqs.length, document.querySelector('[data-inspect]').textContent)
        inspect.close()
        window.fetch = original
        return history
      })
      assert.deepEqual(changes.slice(0, 5), [0, true, 0, true, 0])
      assert.match(changes[5], /\(0\)/)
      assert.deepEqual(changes.slice(6, 9), [0, true, true])
      assert.match(changes[9], /connection/)
      assert.deepEqual(changes.slice(10, 15), [true, 'true', true, 'true', 0])
      assert.match(changes[15], /connection/)
    },
  )
  await t.test(
    'Private gift preview clears history and removes the name from the message control',
    async (t) => {
      const { p } = await open(t, '/en/gift', async (page) => {
        await page.addInitScript(() => sessionStorage.setItem('021:searches', '["trial"]'))
        await page.route('**/en/gift', async (r) => {
          const response = await r.fetch()
          const body = (await response.text())
            .replace('data-personal="true"', 'data-personal="false"')
            .replace('<main', '<main data-browse-only')
          await r.fulfill({ response, body })
        })
      })
      const state = await p.evaluate(() => {
        const form = document.querySelector('[data-gift-options] form')
        const review = document.querySelector('[data-review-item]')
        const note = form.querySelector('input[maxlength="200"]')
        const before = review.textContent
        document.querySelector('.giftPack')?.remove()
        form.elements.wrap.dispatchEvent(new Event('change', { bubbles: true }))
        form.elements.sku.selectedIndex = -1
        form.elements.sku.dispatchEvent(new Event('change', { bubbles: true }))
        return [
          sessionStorage.getItem('021:searches'),
          note.hasAttribute('name'),
          before === review.textContent,
        ]
      })
      assert.deepEqual(state, ['[]', false, true])
    },
  )
  await t.test(
    'Destination recovery, recalculation, address invalidation and incomplete bag fragments',
    async (t) => {
      const { p, go, collect } = await open(t, '/en/product/C1-58')
      await p.evaluate(async () => {
        const f = document.querySelector('.purchase form[action$="/do/add"]')
        const r = await fetch(f.action, { method: 'POST', body: new URLSearchParams(new FormData(f)) })
        if (!r.ok) throw Error('unable to add fixture')
      })
      const dest = (city) =>
        p.evaluate((city) => sessionStorage.setItem('021:destination', JSON.stringify(city)), city)
      await dest('Unavailable')
      await go('/en/bag')
      const city = p.locator('.checkoutOptions [name=city]')
      assert.equal(
        await p.evaluate(() => JSON.parse(sessionStorage.getItem('021:destination'))),
        await city.inputValue(),
      )
      assert.equal(
        await p.evaluate(() => {
          const ev = new MouseEvent('click', { cancelable: true })
          document.querySelector('header .bag').onclick(ev)
          return ev.defaultPrevented
        }),
        false,
      )
      await dest('Benghazi')
      await p.evaluate(() => sessionStorage.setItem('021:bagTerms', JSON.stringify({ method: 'cod' })))
      await collect()
      await Promise.all([p.waitForURL(/\/bag\?.*city=Benghazi/), p.reload({ waitUntil: 'commit' })])
      assert.equal(await city.inputValue(), 'Benghazi')
      await p.context().clearCookies({ name: 'city021' })
      await p.route('**/en/checkout', async (r) => {
        const response = await r.fetch()
        const body = (await response.text()).replace(
          '<main',
          `<details id="saved"><a href="?addressId=sample">Saved</a></details><main`,
        )
        await r.fulfill({ response, body })
      })
      await dest('Benghazi')
      await go('/en/checkout')
      await p.waitForFunction(
        () => !document.querySelector('.checkoutOptions')?.hasAttribute('aria-busy'),
      )
      assert.equal(await city.inputValue(), 'Benghazi')
      assert.equal(await p.locator('#saved').count(), 0)
      await p.evaluate(() => {
        const coupon = document.querySelector('.checkoutOptions [name=coupon]')
        coupon.dispatchEvent(new Event('change', { bubbles: true }))
      })
      await p.route('**/en/checkout?**', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<section data-totals>Preview quote</section>' }),
      )
      await p.evaluate(() => {
        const form = document.querySelector('#confirmOrder')
        form.setAttribute('data-preview-only', 'hold')
        form.querySelector('[name=confirmed]')?.remove()
        document.querySelector('.checkoutOptions').requestSubmit()
      })
      await p.waitForFunction(
        () => document.querySelector('[data-totals]').textContent === 'Preview quote',
      )
      assert.ok(await p.locator('#confirmOrder button').last().isDisabled())
      await go('/en/bag?city=Tripoli')
      await p.route('**/en/bag?**', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<section data-totals>Updated quote</section>' }),
      )
      const previous = await p.locator('.cartLine .between bdi').first().textContent()
      await p.locator('.checkoutOptions [name=city]').selectOption('Benghazi', { force: true })
      await p.waitForFunction(
        () => document.querySelector('[data-totals]').textContent === 'Updated quote',
      )
      assert.equal(await p.locator('.cartLine .between bdi').first().textContent(), previous)
      await go('/en/shop')
      await dest('Benghazi')
      await p.route('**/bag?city=Benghazi', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<main></main>' }),
      )
      await p.locator('header .bag').evaluate((a) => a.click())
      await p.waitForFunction(() => !document.querySelector('[data-lines]').textContent)
      assert.ok(await p.locator('#miniBag').isVisible())
      await go('/en/discover')
      const animated = await p.evaluate(() => {
        const f = document.querySelector('.focus[data-tools] form')
        f.addEventListener('submit', (ev) => ev.preventDefault())
        f.requestSubmit()
        return f.closest('.focus').getAnimations().length
      })
      assert.equal(animated, 0)
    },
  )
})
