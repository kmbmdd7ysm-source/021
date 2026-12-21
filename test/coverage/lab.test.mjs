import test from 'node:test'
import { readFileSync } from 'node:fs'
import { assert, row, id, seed, get, ready, pre, token } from './support.mjs'
import { lab } from './lab.mjs'
import { fingerprint, prices, sign } from '../../src/commerce.ts'
import { testAccount } from '../../src/stripe.ts'
test('Disposable customer and staff sessions', async (t) => {
  const { client, secret, otp, safeImage, worker, db } = await lab(t)
  const member = client(),
    staff = client()
  const extract = (r) => r.s.match(/<code>([\w-]{48})<\/code>/)[1]
  const api = '/api/v1/'
  const json = { accept: 'application/json' }
  async function submit(c, sku, terms) {
    await c.open('/en/product/' + sku)
    await c.post('add', { sku })
    const data = seed(),
      u = c.cookies.cv021.split('.')[0]
    const b = {
      method: 'card',
      address: 'Isolated street',
      phone: '0911234567',
      confirmed: 'yes',
      key: id(),
      ...terms,
    }
    const q = prices(data, b, [{ sku, qty: 1 }], u)
    const result = await c.post('hold', { ...b, quote: fingerprint(q) }, 200, json)
    return result.json().path.split('/').at(-1)
  }
  await t.test('Public content, CSRF refusal, cookie rotation and one-use recovery', async () => {
    await member.request('/', 302)
    assert.equal((await member.request(api + 'health')).json().ready, true)
    assert.match((await member.request('/robots.txt')).s, /Disallow/)
    assert.doesNotMatch((await member.request('/sitemap.xml')).s, /product\//)
    assert.ok((await member.request('/pack/gift.png')).bytes.length > 100)
    await member.request('/pack/bag.png', 400)
    await member.request('/glb-loader.js')
    await member.open('/en/product/' + ready)
    await member.post('join', { csrf: 'invalid' }, 400)
    await member.post('join', {}, 400, { 'sec-fetch-site': 'cross-site' })
    await member.post('hold', {}, 400, json)
    for (const lang of ['en', 'ar']) await member.post('hold', { x: 'x'.repeat(4201) }, 400, json, lang)
    const password = extract(await member.post('join', {}, 200))
    const old = extract(await member.post('backup', {}, 200))
    const recovery = extract(await member.post('backup', {}, 200, {}, 'ar'))
    const first = member.cookies.cv021
    await member.post('logout')
    assert.equal(member.cookies.cv021, undefined)
    await member.open('/en/product/' + ready)
    assert.notEqual(member.cookies.cv021, first)
    await member.post('recover', { access: old }, 400)
    await member.post('like', { sku: ready })
    const next = extract(await member.post('recover', { access: recovery }, 200))
    assert.notEqual(next, password)
    assert.equal(member.cookies.cv021, first)
    const other = client()
    await other.open('/ar/product/' + ready)
    await other.post('recover', { access: recovery }, 400)
    await other.post('login', { access: password }, 400)
    await other.post('login', { access: next })
    assert.equal(other.cookies.cv021, first)
    assert.ok((await other.request('/en/account/export.json')).json().profile.likes.includes(ready))
  })
  await t.test(
    'TOTP replay, export authorization, server-normalized media and invalid image rejection',
    async () => {
      await staff.open('/en/cv')
      const code = otp()
      await staff.post('staff', { otp: code })
      await staff.post('staff', { otp: code }, 400)
      await staff.request('/en/cv/products.json')
      await staff.post('cv', { op: 'import', reason: 'Invalid input', data: '[{}]' }, 400)
      await staff.post('cv', {
        op: 'catalogImage',
        key: ready,
        slot: 'front',
        rights: 'Sample usage',
        reason: 'trial media',
        photo: 'data:image/webp;base64,' + readFileSync('public/p/0.webp').toString('base64'),
      })
      await staff.post('exit')
      await staff.request('/en/cv/products.json', 400)
      await assert.rejects(safeImage('data:text/html;base64,Zm9v'))
      await assert.rejects(safeImage('data:image/png;base64,Zm9v'))
      const photo = 'data:image/webp;base64,' + readFileSync('public/p/0.webp').toString('base64')
      const image = Buffer.from(await safeImage(photo), 'base64')
      assert.equal(image.subarray(8, 12).toString(), 'WEBP')
      const c = client()
      await c.open('/en/product/' + ready)
      await c.post('like', { sku: ready, photo }, 400)
      const trial = {
        kind: 'custom',
        text: 'Trial',
        sku: ready,
        fabric: 'navy',
        thread: 'cream',
        number: '',
        placement: 'side',
        photo,
      }
      await c.post('case', trial, 400)
      await c.post('case', { ...trial, rights: 'yes' })
      await c.post('case', {
        kind: 'submission',
        text: 'Fixture',
        photo,
        rights: 'yes',
        confirmed: 'yes',
        credit: 'Fixture',
        sku: ready,
      })
      await c.request('/en/unknown-path', 404)
      await c.request('/en/shop?src=events')
      assert.equal((await c.request('/en/account/export.json')).json().profile.attr, 'events')
      assert.ok((await c.request(api + 'catalog')).json().variants.length)
      await c.request('/en/shop', 200, undefined, { cookie: 'city021=Benghazi' })
      await worker()
      const { adapter } = await import('../../src/store.ts')
      const tx = adapter((fn) => db.transaction(fn), true)
      const tmp = await tx((d) => row(d, 'sample', '021').id)
      await tx((d) => {
        delete d.rows[tmp]
      })
      assert.equal(await tx((d) => !!d.rows[tmp]), false)
      const media = await db.query(
        "select body from cv021.records where kind='rows' and body->>'kind'='private'",
      )
      assert.ok(media.rows.some((r) => r.body.data.role === 'marketing'))
      assert.ok(media.rows.some((r) => r.body.data.quote === 'yes'))
    },
  )
  await t.test(
    'Independent saved bag lines, authenticated order events, replay and cancellation',
    async () => {
      const c = client()
      await c.open('/en/product/' + ready)
      for (const sku of [ready, 'C1-56']) await c.post('add', { sku })
      await c.post('reselect', { current: 'C1-56', target: ready })
      await c.post('gift-bag', { sku: 'C2-OS', save: 'yes', message: 'Fixture', wrap: 'gift' })
      const data = (await c.request('/en/account/export.json')).json().profile
      assert.equal(data.later[0].qty, 2)
      await c.post('gift-bag', { sku: ready, save: 'yes', wrap: 'standard' })
      const u = client()
      const order = await submit(u, ready, {})
      const path = api + 'orders/' + order
      const initial = (await u.request(path)).json()
      const raw = JSON.stringify({
        event: id(),
        reference: id(),
        order,
        currency: 'LYD',
        status: 'paid',
        amount: initial.total,
        installment: initial.installments[0].id,
        revision: 0,
        method: 'card',
      })
      const headers = {
        'Content-Type': 'application/json',
        'x-signature': sign(raw, secret('provider')),
      }
      await u.request(api + 'events', 400, raw, { 'Content-Type': 'application/json' })
      await u.request(api + 'events', 204, raw, headers)
      await u.request(api + 'events', 204, raw, headers)
      assert.equal((await u.request(path)).json().paid, initial.total)
      await u.post('cancel', { order, index: '0' })
      assert.equal((await u.request(path)).json().refunded, initial.total)
      assert.equal(
        (await u.request('/en/account/export.json')).json().orders[0].installments[0].refunds.length,
        1,
      )
      await u.post('reorder', { order })
      await c.post('cancel', { order }, 400)
    },
  )
  await t.test('Sandbox decline and partial settlement preserve the balance', async () => {
    const c = client(),
      order = await submit(c, pre, { schedule: 'split', second: 'cod' })
    const state = async () => (await c.request(api + 'orders/' + order)).json()
    const installment = (await state()).installments[0].id
    await c.post('sandbox', { order, installment, fail: 'yes' })
    assert.equal((await state()).paid, 0)
    await c.post('sandbox', { order, installment })
    assert.equal((await state()).paid, 107500)
    await c.post('sandbox', { order, installment }, 400)
    await c.post('cancel', { order })
  })
  await t.test('Signed sandbox checkout, webhooks and test-only refunds', async (t) => {
    const c = client(),
      order = await submit(c, pre, { city: 'London', deposit: 'yes' })
    const state = async () => (await c.request(api + 'orders/' + order)).json()
    const webhook = 'whsec_' + token()
    Object.assign(process.env, {
      CV021_STRIPE_TEST_KEY: 'sk_test_' + id(),
      CV021_STRIPE_WEBHOOK: webhook,
      CV021_PAYMENT_ORIGIN: 'https://example.invalid',
    })
    let reply
    t.mock.method(globalThis, 'fetch', async (url, opt) => {
      assert.ok(url.startsWith('https://api.stripe.com/v1/'))
      if (url.endsWith('/checkout/sessions')) {
        const p = opt.body
        reply = {
          id: 'cs_test_fixture',
          livemode: false,
          status: 'open',
          payment_status: 'unpaid',
          mode: 'payment',
          currency: 'usd',
          amount_total: Number(p.get('line_items[0][price_data][unit_amount]')),
          metadata: { order, attempt: p.get('metadata[attempt]') },
          client_reference_id: order,
          payment_intent: null,
          url: 'https://checkout.stripe.com/test',
        }
      }
      return Response.json(reply)
    })
    const notify = async (type) => {
      const raw = JSON.stringify({
          type,
          id: 'evt_' + id(),
          livemode: false,
          data: { object: { id: reply.id } },
        }),
        at = Math.floor(Date.now() / 1000)
      await c.request(api + 'stripe', 204, raw, {
        'Content-Type': 'application/json',
        'stripe-signature': 't=' + at + ',v1=' + sign(at + '.' + raw, webhook),
      })
    }
    try {
      await c.request(api + 'stripe', 400, '{}', { 'Content-Type': 'application/json' })
      const saved = await state()
      await c.post('hosted', { order })
      await notify('unrelated')
      await notify('checkout.session.expired')
      assert.equal((await state()).paid, 0)
      const due = reply.amount_total
      Object.assign(reply, { payment_intent: 'pi_trial1', status: 'complete', payment_status: 'paid' })
      await notify('checkout.session.completed')
      assert.equal((await state()).paid, due)
      await c.post('hosted', { order })
      assert.equal(reply.amount_total, saved.total - due)
      Object.assign(reply, { payment_intent: 'pi_trial2', status: 'complete', payment_status: 'paid' })
      await notify('checkout.session.async_payment_succeeded')
      assert.equal((await state()).paid, saved.total)
      await c.post('cancel', { order })
      const refund = (
        await db.query(
          "select id,body from cv021.records where kind='jobs' and body->>'kind'='refund' and body#>>'{data,order}'=$1",
          [order],
        )
      ).rows[0]
      const payload = {
        op: 'stripeRefund',
        key: refund.id,
        reason: 'Fixture refund',
        reference: 'pi_trial1',
      }
      await c.post('cv', payload, 400)
      const cashier = client()
      await cashier.open('/en/cv')
      const savedOtp = await db.query("select body from cv021.records where kind='cfg' and id='lastOtp'")
      const current = otp()
      const { hash } = await import('../../src/model.ts')
      if (savedOtp.rows[0]?.body === hash(current)) {
        t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 31000 })
      }
      await cashier.post('staff', { otp: otp() })
      reply = {
        id: 're_fixture',
        status: 'failed',
        currency: 'usd',
        amount: +refund.body.data.amount,
        payment_intent: payload.reference,
      }
      await cashier.post('cv', payload, 400)
      reply.status = 'succeeded'
      await cashier.post('cv', payload)
      await cashier.post('cv', payload, 400)
      assert.equal(
        (
          await db.query("select body->>'state' state from cv021.records where kind='jobs' and id=$1", [
            refund.id,
          ])
        ).rows[0].state,
        'done',
      )
    } finally {
      for (const k of ['CV021_STRIPE_TEST_KEY', 'CV021_PAYMENT_ORIGIN', 'CV021_STRIPE_WEBHOOK'])
        delete process.env[k]
    }
  })

  await t.test(
    'Team quote, recipient shipping difference and deposit payments settle exactly once',
    async () => {
      const { adapter } = await import('../../src/store.ts')
      const tx = adapter((fn) => db.transaction(fn), true)
      const c = client()
      await c.open()
      const u = c.cookies.cv021.split('.')[0]
      const quote = await tx((d) =>
        row(
          d,
          'team',
          u,
          { amount: '100', deposit: '50', version: 'v1' },
          'approved',
          Date.now() + 86400000,
        ),
      )
      const payment = { key: quote.id, confirmed: 'yes', version: 'v1' }
      for (const state of ['deposit', 'paid']) {
        await c.post('payquote', payment)
        assert.equal(await tx((d) => d.rows[quote.id].state), state)
      }
      await c.post('payquote', payment, 400)
      const order = await submit(c, ready, { wrap: 'gift' })
      await c.post('sandbox', { order })
      await c.post('gift', { order, message: 'Trial gift' })
      const gift = await tx((d) =>
        Object.values(d.rows).find((r) => r.kind === 'gift' && r.data.order === order),
      )
      const receiver = client()
      await receiver.open('/en/gift/' + gift.link)
      await receiver.post('claim', {
        code: gift.link,
        sku: ready,
        city: 'Benghazi',
        phone: '0910000000',
        address: 'Recipient street',
      })
      const amount = await tx((d) => d.rows[gift.id].data.delta)
      assert.ok(+amount > 0)
      const settlement = { key: gift.id, confirmed: 'yes', amount }
      await c.post('gift-difference', settlement)
      await c.post('gift-difference', settlement, 400)
      assert.equal(await tx((d) => d.rows[gift.id].state), 'claimed')
      const advance = await submit(c, pre, { city: 'London', deposit: 'yes' })
      for (const pay of ['deposit', 'paid']) {
        await c.post('sandbox', { order: advance })
        assert.equal(await tx((d) => d.orders[advance].pay), pay)
      }
      await c.post('sandbox', { order: advance }, 400)
    },
  )
  await t.test('An unavailable sandbox masks storage errors in worker and public pages', async (t) => {
    const log = t.mock.method(console, 'error', () => {})
    let failure = Error('private fixture')
    t.mock.method(db, 'transaction', async () => {
      throw failure
    })
    await worker()
    assert.equal(log.mock.calls[0].arguments[0], '021 worker failed')
    for (failure of [Error('private fixture'), 'private fixture']) {
      const resp = await client().request('/ar/account', 400)
      assert.ok(!resp.s.includes('private fixture'))
    }
    assert.equal(log.mock.calls.at(-1).arguments[1], 'unknown')
  })
})
