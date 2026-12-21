import test from 'node:test'
import { assert } from './support.mjs'
import { browser } from './browser.mjs'
const tap = (p, s) =>
  p
    .locator(s)
    .first()
    .evaluate((b) => b.click())
const close = async (p, id) => {
  await p.locator('#' + id).evaluate((d) => d.close())
  await p.waitForFunction((id) => history.state?.panel !== id, id)
}
const sheet = (p, id) =>
  p.evaluate(
    (id) => window.shopDialog(document.getElementById(id), document.querySelector('header button')),
    id,
  )
const gesture = (p, s, dx, dy = 0) =>
  p
    .locator(s)
    .first()
    .evaluate(
      (el, [dx, dy]) => {
        const send = (type, x, y) =>
          el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true }))
        send('pointerup', 0, 0)
        send('pointerdown', 200, 200)
        el.dispatchEvent(new Event('dragstart'))
        send('pointerup', 200 - dx, 200 + dy)
        if (Math.abs(dx) > 45) el.click()
      },
      [dx, dy],
    )
const shares = async (p, selector) => {
  const links = await p.evaluate(async (s) => {
    const b = document.querySelector(s),
      links = []
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (url) => links.push(url) },
      configurable: true,
    })
    navigator.share = undefined
    await b.onclick()
    navigator.share = async ({ url }) => links.push(url)
    await b.onclick()
    for (const name of ['AbortError', 'TypeError']) {
      navigator.share = async () => {
        throw new DOMException('closed', name)
      }
      await b.onclick()
    }
    return [...links, document.querySelector('#message').textContent]
  }, selector)
  assert.ok(links[0].startsWith('http://127.0.0.1:'))
  assert.deepEqual(links, [links[0], links[0], links[0]])
  return links[0]
}
test('Storefront journeys in the disposable lab', async (t) => {
  const { open } = await browser(t)
  await t.test(
    'Home slideshow, language preference, nested drawer, keyboard and private searches',
    async (t) => {
      const { p, go } = await open(t, '/en/')
      for (let i = 0; i < 3; i++) await tap(p, '[data-frame="1"]')
      assert.match(await p.locator('#hero').getAttribute('alt'), /Blue.*Back/)
      await gesture(p, '.show', 130)
      assert.match(await p.locator('#hero').getAttribute('alt'), /Midnight/)
      await tap(p, '[data-open=drawer]')
      await tap(p, '[data-section]')
      assert.ok(await p.locator('[data-menu-root]').isHidden())
      await p.keyboard.press('Escape')
      assert.ok(await p.locator('[data-menu-root]').isVisible())
      await tap(p, '[data-section]')
      await tap(p, '#drawer [data-menu-back]')
      await tap(p, '[data-section]')
      await close(p, 'drawer')
      await p.evaluate(() => {
        const a = document.querySelector('.lang')
        a.addEventListener('click', (e) => e.preventDefault())
        a.click()
        window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }))
        dispatchEvent(new Event('offline'))
      })
      assert.match(await p.locator('#message').innerText(), /Offline/)
      await go('/ar/')
      await gesture(p, '.show', 130)
      assert.match(await p.locator('#hero').getAttribute('alt'), /أزرق/)
      await p.evaluate(() => {
        sessionStorage.setItem('021:searches', JSON.stringify(['navy', 'blue']))
        sessionStorage.setItem('021:bagTerms', 'malformed')
      })
      await go('/en/shop')
      await tap(p, '[data-open=search]')
      const q = p.locator('#search [name=q]')
      if (await p.locator('[data-history] button').count()) {
        await tap(p, '[data-history] button')
        assert.equal(await p.locator('[data-history] a').count(), 0)
      }
      await q.fill('navy')
      await p.waitForSelector('[data-matches] a.linkRow')
      await q.press('ArrowDown')
      for (const key of ['ArrowUp', 'Home', 'End', 'ArrowDown']) await p.keyboard.press(key)
      assert.ok(await p.evaluate(() => !!document.activeElement.closest('#suggestions')))
      await p.evaluate(() => {
        const m = document.querySelector('[data-matches]'),
          q = document.querySelector('#search [name=q]')
        for (const s of ['navy', 'navy', '111111', 'private@example.invalid']) {
          q.value = s
          m.click()
        }
      })
      assert.doesNotMatch(
        await p.evaluate(() => sessionStorage.getItem('021:searches') || ''),
        /111111|@/,
      )
      await q.fill('nomatchzzzz')
      await p.waitForFunction(() =>
        document.querySelector('[data-matches]').textContent.includes('No matching'),
      )
      await p.route('**/shop?q=broken', (r) => r.abort())
      await q.fill('broken')
      await p.waitForFunction(() =>
        document.querySelector('[data-matches]').textContent.includes('connection'),
      )
      await tap(p, '[data-erase-search]')
      assert.equal(await q.inputValue(), '')
      await close(p, 'search')
      await sheet(p, 'drawer')
      await p.evaluate(() => {
        const dlg = document.querySelector('#drawer')
        const touch = (target, type, y) => {
          const touch = new Touch({ identifier: 5, target, clientY: y })
          target.dispatchEvent(
            new TouchEvent(type, { touches: [touch], changedTouches: [touch], bubbles: true }),
          )
        }
        for (const el of [dlg, dlg.querySelector('.panelTop')]) {
          touch(el, 'touchstart', 1)
          touch(el, 'touchend', 110)
        }
      })
      await p.waitForFunction(() => !document.querySelector('#drawer').open)
    },
  )
  await t.test(
    'Catalog layout, exclusive filters, counts, quick size selection and saved items',
    async (t) => {
      const { p, go } = await open(t, '/en/shop?sort=price')
      await p.waitForFunction(() => !!document.querySelector('[data-layout]')?.onclick)
      for (const mode of ['2', '0', '1']) {
        await tap(p, '[data-layout="' + mode + '"]')
        assert.equal(await p.evaluate(() => localStorage.getItem('021:layout')), mode)
      }
      await tap(p, '.flip')
      assert.equal(await p.locator('.flip').first().getAttribute('aria-pressed'), 'true')
      await gesture(p, '.card .images', 80)
      assert.equal(await p.locator('.flip').first().getAttribute('aria-pressed'), 'false')
      await sheet(p, 'filters')
      await p.evaluate(() => {
        const form = document.querySelector('.refine'),
          radio = form.querySelector('[type=radio]')
        radio.parentElement.dispatchEvent(new PointerEvent('pointerdown'))
        radio.click()
        radio.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }))
        radio.click()
        for (const key of ['ready', 'pre']) form.elements[key].click()
        const range = form.querySelector('[data-price]')
        range.value = 10
        range.dispatchEvent(new Event('input', { bubbles: true }))
        const n = form.elements[range.dataset.price]
        n.value = ''
        n.dispatchEvent(new Event('input', { bubbles: true }))
      })
      assert.ok(!(await p.locator('.refine [name=ready]').isChecked()))
      await p.waitForFunction(() => !document.querySelector('[data-results]').hasAttribute('aria-busy'))
      assert.match(await p.locator('[data-results]').textContent(), /\(\d+\)/)
      await p.route('**/shop?*', (r) => r.fulfill({ status: 503 }), { times: 1 })
      await tap(p, '[data-clear]')
      await p.waitForFunction(() =>
        document.querySelector('[data-results]').textContent.includes('Apply'),
      )
      await close(p, 'filters')
      await p.evaluate(() => {
        sessionStorage.setItem('021:destination', '"Tripoli"')
        document.querySelector('[data-quick]').click()
      })
      await p.waitForSelector('#inspect .picksInfo')
      for (const s of ['.sizes a', '.swatchLink']) {
        const b = p.locator('#inspect ' + s).first()
        if (await b.count()) {
          const old = await b.elementHandle()
          await b.evaluate((a) => a.click())
          await p.waitForFunction((a) => !a.isConnected, old)
        }
      }
      await close(p, 'inspect')
      await p.route(
        '**/product/*',
        (r) => r.fulfill({ contentType: 'text/html', body: '<p>Missing</p>' }),
        { times: 1 },
      )
      await tap(p, '[data-quick]')
      await p.waitForFunction(() =>
        document.querySelector('[data-inspect]').textContent.includes('connection'),
      )
      await close(p, 'inspect')
      const like = 'form[action$="/do/like"]'
      await p
        .locator(like)
        .first()
        .evaluate((f) => {
          f.requestSubmit()
          f.requestSubmit()
        })
      await p.waitForSelector('#message button')
      assert.equal(
        await p
          .locator(like + ' button')
          .first()
          .getAttribute('aria-pressed'),
        'true',
      )
      await tap(p, '#message button')
      await p.waitForFunction(() => document.querySelector('#message').textContent.includes('Removed'))
      await p.route('**/do/like', (r) => r.fulfill({ status: 503 }), { times: 1 })
      await tap(p, like + ' button')
      await p.waitForFunction(() =>
        document.querySelector('#message').textContent.includes('connection'),
      )
      await go('/en/search?q=navy')
      await sheet(p, 'filters')
      await tap(p, '.refine [name=ready]')
      await p.waitForFunction(() => !document.querySelector('[data-results]').hasAttribute('aria-busy'))
      await Promise.all([
        p.waitForURL(/ready=/),
        p.locator('.refine').evaluate((f) => f.requestSubmit()),
      ])
      assert.match(p.url(), /ready=/)
    },
  )
  await t.test(
    'Product photo navigation, share permissions, picker and delivery preferences',
    async (t) => {
      const { p, go, collect } = await open(t, '/ar/product/C1-58?city=Tripoli')
      await p
        .locator('[data-pic]')
        .nth(1)
        .evaluate((b) => b.click())
      assert.equal(await p.locator('[data-pic]').nth(1).getAttribute('aria-pressed'), 'true')
      await gesture(p, '.picture', 112)
      await sheet(p, 'zoom')
      await tap(p, '#zoom img')
      await tap(p, '[data-magnify]')
      await tap(p, '[data-magnify]')
      await gesture(p, '#zoom', 0, 92)
      await p.waitForFunction(() => !document.querySelector('#zoom').classList.contains('big'))
      assert.match(await shares(p, '[data-share-product]'), /C1-58$/)
      await tap(p, '.destination .picker')
      await p.locator('#choice input').fill('xyz')
      assert.equal(await p.locator('[data-options] button').count(), 0)
      await p.locator('#choice input').fill('Benghazi')
      await p.locator('#choice input').press('ArrowDown')
      await collect()
      await Promise.all([p.waitForURL(/city=Benghazi/), tap(p, '[data-options] button')])
      assert.equal(await p.evaluate(() => sessionStorage.getItem('021:destination')), '"Benghazi"')
      await p.evaluate(() => document.activeViewTransition?.finished.catch(() => {}))
      await go('/en/product/C1-58')
      await p.evaluate(() => {
        document
          .querySelector('.detailColumn .picksInfo a')
          ?.addEventListener('click', (e) => e.preventDefault())
        document.querySelector('.detailColumn .picksInfo a')?.click()
      })
      await tap(p, '[data-buy]')
      await p.waitForURL(/\/bag/)
      assert.equal(await p.locator('.cartLine').count(), 1)
    },
  )

  await t.test(
    'Bag changes, recovery, split payments, requotes, geolocation and a sandbox checkout',
    async (t) => {
      const { p, go, collect } = await open(t, '/en/product/C1-58')
      const update = async (s, value) => {
        const el = p.locator('.checkoutOptions ' + s)
        if (value) await el.selectOption(value, { force: true })
        else
          await el.first().evaluate((b) => {
            b.focus()
            b.click()
          })
        await p.waitForFunction(
          () => !document.querySelector('.checkoutOptions').hasAttribute('aria-busy'),
        )
      }
      const add = async () => {
        await Promise.all([p.waitForURL(/\/bag/), tap(p, '.purchase form[action$="/do/add"] button')])
      }
      await add()
      await tap(p, '[data-share-item]')
      assert.match(await shares(p, '[data-share-bag]'), /items=C1-58/)
      await tap(p, '[data-share-item]')
      assert.ok(await p.locator('[data-share-bag]').isDisabled())
      for (const kind of ['gift', 'standard']) {
        await update('[name=wrap]', kind)
        assert.match(
          await p.locator('#boxlook').getAttribute('src'),
          kind === 'gift' ? /gift/ : /single/,
        )
      }
      await go('/en/product/C3-OS')
      const mini = () => tap(p, 'header .bag')
      await mini()
      await p.waitForSelector('.miniLine')
      assert.equal(await p.locator('.miniLine').count(), 1)
      await close(p, 'miniBag')
      await p.route('**/bag*', (r) => r.abort(), { times: 1 })
      await mini()
      await p.waitForFunction(() =>
        document.querySelector('[data-lines]').textContent.includes('connection'),
      )
      await close(p, 'miniBag')
      await add()
      await p.waitForFunction(() => document.querySelectorAll('.cartLine').length === 2)
      await update('[name=plan]', 'split')
      await update('[name=city]', 'Benghazi')
      await collect()
      await go('/en/checkout?city=Benghazi&plan=split')
      const confirm = p.locator('#confirmOrder')
      const phone = p.locator('input[type=tel]')
      assert.ok(await confirm.count())
      const geolocation = await p.evaluate(() => {
        const el = document.querySelector('[data-pin]'),
          address = document.querySelector('[name=address]')
        const status = []
        for (const geo of [
          null,
          { getCurrentPosition: (_, fail) => fail() },
          { getCurrentPosition: (done) => done({ coords: { latitude: 1, longitude: 2 } }) },
        ]) {
          Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true })
          el.click()
          status.push(document.querySelector('#pin-status').textContent)
        }
        el.click()
        return [status, address.value]
      })
      assert.equal(new Set(geolocation[0]).size, 3)
      assert.equal(geolocation[1], ' [GPS 1.00000, 2.00000]')
      await p.evaluate(() => {
        const f = document.querySelector('.checkoutOptions')
        for (const d of document.querySelectorAll('.step')) d.open = true
        f.elements.coupon.value = ''
        f.elements.coupon.dispatchEvent(new Event('input', { bubbles: true }))
      })
      assert.ok(await confirm.locator('button').last().isDisabled())
      const requote = async () => {
        await p.locator('.checkoutOptions').evaluate((f) => f.requestSubmit())
        await p.waitForFunction(
          () => !document.querySelector('.checkoutOptions').hasAttribute('aria-busy'),
        )
      }
      for (const body of ['<p role="alert">Unavailable</p>', '<main></main>', '']) {
        await p.route(
          '**/checkout?*',
          (r) => (body ? r.fulfill({ contentType: 'text/html', body }) : r.abort()),
          { times: 1 },
        )
        await requote()
        assert.match(await p.locator('#message').innerText(), /Unavailable|preferences|connection/)
      }
      await requote()
      await update('[name=city]', 'Tripoli')
      await p.evaluate(() => {
        const f = document.querySelector('.checkoutOptions')
        const opts = f.querySelectorAll('[name=method]')
        if (opts.length) {
          opts[0].focus()
          opts[0].dispatchEvent(new Event('change', { bubbles: true }))
        }
        f.requestSubmit()
      })
      await p.waitForFunction(
        () => !document.querySelector('.checkoutOptions').hasAttribute('aria-busy'),
      )
      const submit = async (value) => {
        await phone.evaluate((input, v) => {
          input.value = v
          input.form.elements.confirmed.checked = true
          input.form.elements.address.value = 'Synthetic street'
          input.form.requestSubmit()
        }, value)
        await p.waitForFunction(
          () => !document.querySelector('#confirmOrder')?.hasAttribute('aria-busy'),
        )
        return p.locator('[data-checkout-help]').innerText()
      }
      assert.match(await submit('123'), /phone number/)
      for (const [reply, re] of [
        [{ message: 'Expired' }, /Expired/],
        [{ path: 'https://invalid.example' }, /Review/],
        [null, /Retry/],
      ]) {
        await p.route('**/do/hold', (r) => (reply ? r.fulfill({ json: reply }) : r.abort()), {
          times: 1,
        })
        assert.match(await submit('091 123-4567'), re)
        assert.ok(await confirm.locator('button').last().isEnabled())
      }
      await phone.evaluate((el) => (el.dataset.local = 'false'))
      assert.match(await submit('912345678'), /phone number/)
      await collect()
      await p.route('**/do/hold', (r) => r.fulfill({ json: { path: '/en/order/021-FIXTURE' } }))
      await p.route('**/order/021-FIXTURE', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<main>Sample confirmation</main>' }),
      )
      await phone.evaluate((el) => {
        el.value = '+218911234567'
        el.form.requestSubmit()
      })
      await p.waitForURL('**/order/021-FIXTURE')
      assert.equal(await p.locator('main').innerText(), 'Sample confirmation')
    },
  )
  await t.test('Removing a line is reversible, including an offline retry', async (t) => {
    const { p, go, collect } = await open(t, '/en/product/C1-58')
    await tap(p, '.purchase form[action$="/do/add"] button')
    await p.waitForURL('**/bag*')
    const remove = async () => {
      await Promise.all([
        p.waitForEvent('framenavigated'),
        p
          .locator('.cartLine form[action$="/do/bag"]')
          .evaluateAll((fs) => fs.find((f) => f.elements.n.value === '-1').requestSubmit()),
      ])
      await p.waitForSelector('#message button')
      assert.equal(await p.locator('.cartLine').count(), 0)
    }
    await remove()
    await Promise.all([p.waitForEvent('framenavigated'), tap(p, '#message button')])
    await p.waitForSelector('.cartLine')
    await remove()
    await p.route('**/do/bag', (r) => r.fulfill({ status: 409 }), { times: 1 })
    await tap(p, '#message button')
    await p.waitForFunction(() => document.querySelector('#message').textContent.includes('connection'))
    await collect()
    await go('/en/account?view=settings')
    const reset = 'form[action$="/do/reset"]'
    await tap(p, reset + ' button')
    await p.waitForSelector('#resetCheck')
    await p.evaluate(() => window.addEventListener('submit', (e) => e.preventDefault(), { once: true }))
    await tap(p, '[data-reset-ok]')
    assert.equal(await p.evaluate(() => sessionStorage.getItem('021:destination')), 'null')
  })
  await t.test('Gift choices, personalized text and option previews', async (t) => {
    const { p } = await open(t, '/en/gift')
    const form = p.locator('[data-gift-options] form')
    await form.locator('[name=model]').selectOption({ index: 1 })
    await form.locator('[name=wrap]').selectOption('gift')
    await form.locator('[name=message]').evaluate((n) => {
      n.value = 'For you'
      n.dispatchEvent(new Event('input', { bubbles: true }))
    })
    assert.equal(await p.locator('[data-review-message]').textContent(), 'For you')
    await form.locator('[name=wrap]').selectOption('standard')
    assert.equal(await p.locator('[data-review-message]').textContent(), '')
    await tap(p, '[data-gift-options] .picker')
    await p.waitForSelector('#choice')
    assert.ok((await p.locator('[data-options] button').count()) > 1)
    await p.evaluate(() => {
      const d = document.querySelector('#choice')
      window.shopDialog(d)
      d.dispatchEvent(new MouseEvent('click', { clientX: -1 }))
    })
    await p.waitForFunction(() => !document.getElementById('choice').open)
  })
})
