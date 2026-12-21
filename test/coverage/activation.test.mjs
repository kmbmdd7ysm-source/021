import test from 'node:test'
import crypto from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { assert, seed, hosted, id, token, all, row, day, checkout } from './support.mjs'
import { accountAction, loginFor, sessionOwner, mailEnabled } from '../../src/customers.ts'
import { sendNotice } from '../../src/dispatch.ts'
import { canHost, liveMerchant, dinarMerchant } from '../../src/merchant.ts'
import { stripe } from '../../src/stripe.ts'
import { sign } from '../../src/commerce.ts'
import { hash } from '../../src/model.ts'

test('Verified email is unique, recovery expires and dispatch requires staff authority and provider acknowledgement', async (t) => {
  hosted('live')
  const d = seed(),
    tx = async (f) => f(d)
  d.cfg.authority = 'center'
  const username = 'test-' + id().slice(0, 8),
    password = token()
  const login = await accountAction(tx, id(), '', 'register-account', { username, password }, 'en')
  const owner = sessionOwner(d, login.token)
  const perform = (op, fields) => accountAction(tx, owner, login.token, op, fields, 'en')
  const email = 'buyer@example.invalid'
  await assert.rejects(perform('send-code', { email }))
  process.env.CV021_RESEND_KEY = token()
  process.env.CV021_MAIL_FROM = 'sender@example.invalid'
  const external = id()
  let code,
    delivery = false
  t.mock.method(globalThis, 'fetch', async (target, request) => {
    assert.equal(target, 'https://api.resend.com/emails')
    const body = JSON.parse(request.body)
    assert.deepEqual(body.to, [email])
    if (request.headers['Idempotency-Key']) {
      assert.match(request.headers['Idempotency-Key'], /^021-order-/)
      if (!delivery) return new Response('', { status: 503 })
      assert.equal(request.headers['Idempotency-Key'], '021-order-' + notice.id)
      return Response.json({ id: external })
    } else code = body.text.split('\n').at(-1)
    return Response.json({ id: id() })
  })
  await perform('send-code', { email })
  await assert.rejects(perform('verify-email', { code: id() }))
  await perform('verify-email', { code })
  await assert.rejects(perform('verify-email', { code }))
  assert.equal(loginFor(d, owner).data.email, email)
  const identity = loginFor(d, owner)
  assert.notEqual(identity.data.passwordHash, password)
  const guest = id()
  const fromGuest = (op, fields) => accountAction(tx, guest, '', op, fields, 'ar')
  const second = await fromGuest('login', { username: email, password })
  assert.equal(sessionOwner(d, second.token), owner)
  const order = id()
  d.orders[order] = { id: order, owner, status: 'holding' }
  const notice = row(
    d,
    'notice',
    owner,
    { order, state: 'holding', channel: 'email' },
    'draft',
    0,
    'jobs',
  )
  await assert.rejects(sendNotice(tx, id(), 'warehouse', notice.id, 'shipment notice'))
  await assert.rejects(sendNotice(tx, id(), 'owner', notice.id, 'shipment notice'))
  assert.equal(notice.state, 'sending')
  delivery = true
  await Promise.all([1, 2].map(() => sendNotice(tx, id(), 'owner', notice.id, 'shipment notice')))
  assert.equal(notice.state, 'accepted')
  assert.equal(notice.data.external, external)
  assert.equal(all(d.audit).filter((a) => a.kind === 'notice accepted').length, 1)
  await assert.rejects(sendNotice(tx, id(), 'owner', notice.id, 'shipment notice'))
  await accountAction(tx, guest, '', 'forgot', { email }, 'en')
  const reset = all(d.rows).find((r) => r.kind === 'email code')
  reset.until = Date.now() - day
  await assert.rejects(fromGuest('reset-password', { code, password: token() }))
  reset.at -= day
  await fromGuest('forgot', { email })
  await fromGuest('reset-password', { code, password: token() })
  assert.equal(sessionOwner(d, login.token), undefined)
  assert.equal(sessionOwner(d, second.token), undefined)
})
test('Hosted cards require the USD contract, live release and signed matching session. Test events stay rejected', async () => {
  hosted('live')
  const d = seed()
  d.cfg.authority = 'center'
  d.variants['C1-58'].publication = 'published'
  assert.equal(liveMerchant(), undefined)
  process.env.CV021_STRIPE_LIVE_KEY = 'sk_live_' + token()
  process.env.CV021_STRIPE_LIVE_WEBHOOK = 'whsec_' + token()
  assert.equal(canHost(d, 'card'), false)
  d.cfg.usdCheckout = 'stripe-v1'
  assert.equal(canHost(d, 'card'), false)
  process.env.CV021_ONLINE_PAYMENTS = 'enabled'
  assert.equal(canHost(d, 'card'), true)
  assert.equal(canHost(d, 'local'), false)
  assert.equal(liveMerchant({ ...process.env, CV021_MODE: 'catalog' }), undefined)
  const cfg = liveMerchant()
  const o = checkout(d, ['C1-58'], { method: 'card', city: 'London', phone: '+441234567890' })
  const session = {
    id: 'cs_live_fixture',
    mode: 'payment',
    livemode: true,
    currency: 'usd',
    amount_total: o.due,
    status: 'complete',
    payment_status: 'paid',
    metadata: { order: o.id, attempt: hash([o.id, 0, o.due].join(':')) },
    payment_intent: 'pi_fixture',
    client_reference_id: o.id,
    url: 'https://checkout.stripe.com/c/pay/fixture',
  }
  const api = stripe(cfg, async () => Response.json(session))
  assert.equal(await api.start(o, 'ar'), session.url)
  const verify = (live) => {
    const payload = JSON.stringify({
      livemode: live,
      id: 'evt_fixture',
      type: 'checkout.session.completed',
      data: { object: { id: session.id } },
    })
    const at = Math.floor(Date.now() / 1000)
    return api.verify(payload, 't=' + at + ',v1=' + sign(at + '.' + payload, cfg.webhook))
  }
  await assert.rejects(verify(false))
  session.livemode = false
  await assert.rejects(verify(true))
  session.livemode = true
  const apply = await verify(true)
  apply(d)
  apply(d)
  assert.equal(o.paid, o.total)
  assert.equal(all(d.events).filter((e) => e.kind === 'provider').length, 1)
})

test('LYD hosted payments bind the merchant, signed inquiry, amount, installment and revision before posting once', async (t) => {
  const { intent, startDinar, verifyDinar } = await import('../../src/dinar.ts')
  const { dinarEnabled } = await import('../../src/merchant.ts')
  const { options, switchMethod } = await import('../../src/payments.ts')
  const { callback } = await import('../../src/commerce.ts')
  const { shop } = await import('./support.mjs')
  hosted('live')
  let key,
    hook,
    api,
    origin,
    notice,
    tamper = false
  t.mock.method(globalThis, 'fetch', async (url, r) => {
    assert.equal(url, api)
    const time = r.headers['X-021-Time']
    assert.equal(r.headers['X-021-Signature'], sign('021/lyd/v1/request.' + time + '.' + r.body, key))
    const body = JSON.parse(r.body)
    const raw = JSON.stringify(
      body.action === 'start'
        ? { live: true, attempt: body.attempt, url: origin + '/payment' }
        : tamper
          ? { ...notice, amount: 1 }
          : notice,
    )
    if (body.action === 'start') assert.equal(body.notificationUrl, shop + '/api/v1/lyd/' + body.method)
    return new Response(raw, {
      headers: { 'x-021-signature': sign('021/lyd/v1/response.' + time + '.' + raw, hook) },
    })
  })
  for (const method of ['local', 'jawwal']) {
    const d = seed()
    for (const v of all(d.variants)) v.publication = 'published'
    d.cfg.authority = 'center'
    d.cfg.methods = method + ',cod'
    const owner = id()
    key = token()
    hook = token()
    api = 'https://' + method + '.example.invalid/service'
    origin = 'https://checkout-' + method + '.example.invalid'
    for (const [k, v] of Object.entries({
      ENDPOINT: api,
      ORIGIN: origin,
      MERCHANT: 'external-021',
      KEY: key,
      WEBHOOK: hook,
    }))
      process.env['CV021_' + method.toUpperCase() + '_LIVE_' + k] = v
    assert.ok(!dinarEnabled(d, method))
    d.cfg[method + 'Checkout'] = method + '-v1'
    process.env.CV021_ONLINE_PAYMENTS = 'off'
    assert.equal(dinarEnabled(d, method), false)
    process.env.CV021_ONLINE_PAYMENTS = 'enabled'
    assert.ok(options(d, d.routes.Tripoli, 'ready').includes(method))
    const order = checkout(d, ['C1-58'], { method }, owner)
    const p = order.installments[0]
    assert.throws(() => intent(d, id(), order.id, p.id))
    const fields = intent(d, owner, order.id, p.id)
    assert.equal(await startDinar(fields, 'ar'), origin + '/payment')
    assert.equal(intent(d, owner, order.id, p.id).attempt, fields.attempt)
    notice = { ...fields, event: id(), reference: id(), status: 'paid' }
    const raw = JSON.stringify(notice),
      time = String(Date.now())
    const verify = (secret = hook) =>
      verifyDinar(method, raw, time, sign('021/lyd/v1/event.' + time + '.' + raw, secret))
    assert.throws(() => callback(d, notice))
    await assert.rejects(verify(key))
    tamper = true
    await assert.rejects(verify())
    tamper = false
    assert.equal(order.paid, 0)
    const apply = await verify()
    if (method === 'jawwal') switchMethod(d, owner, order, p.id, 'cod')
    apply(d)
    const count = all(d.posts).length
    apply(d)
    assert.equal(all(d.posts).length, count)
    if (method === 'jawwal') {
      assert.equal(order.paid, 0)
      assert.equal(all(d.jobs).filter((x) => x.kind === 'refund').length, 1)
    } else {
      assert.equal(order.paid, order.total)
      assert.equal(order.status, 'confirmed')
    }
  }
})

test('Account closure honors fulfillment and outstanding balances, evicts old tokens and suppresses only pending notices', async () => {
  hosted('live')
  const d = seed(),
    tx = async (fn) => fn(d),
    credentials = { username: 'u-' + id(), password: token() }
  const first = await accountAction(tx, id(), '', 'register-account', credentials, 'ar')
  const u = sessionOwner(d, first.token)
  let latest
  for (let i = 0; i < 8; i++) latest = await accountAction(tx, id(), '', 'login', credentials, 'ar')
  assert.equal(sessionOwner(d, first.token), undefined)
  assert.equal(all(d.rows).filter((x) => x.owner === u && x.kind === 'customer session').length, 8)
  for (const invalid of ['', first.token]) await accountAction(tx, u, invalid, 'logout', {}, 'ar')
  assert.equal(sessionOwner(d, latest.token), u)
  const order = id()
  const o = (d.orders[order] = { id: order, owner: u, status: 'holding', total: 100, paid: 0 })
  const close = () =>
    accountAction(
      tx,
      u,
      latest.token,
      'close-account',
      { password: credentials.password, confirmed: 'yes' },
      'ar',
    )
  await assert.rejects(close(), /Resolve open orders/)
  o.status = 'complete'
  await assert.rejects(close(), /Resolve open orders/)
  o.paid = 100
  const pending = row(d, 'price', u, {}, 'draft', 0, 'jobs'),
    other = row(d, 'price', id(), {}, 'queued', 0, 'jobs')
  const accepted = row(d, 'notice', u, {}, 'accepted', 0, 'jobs')
  await close()
  assert.equal(sessionOwner(d, latest.token), undefined)
  assert.equal(d.orders[order].paid, 100)
  assert.equal(pending.state, 'suppressed')
  assert.equal(accepted.state, 'accepted')
  assert.equal(other.state, 'queued')
})
test('Password derivation failure cannot create an identity, and missing sender or non-production merchant config fails closed', async (t) => {
  hosted('live')
  const d = seed(),
    tx = async (fn) => fn(d)
  process.env.CV021_RESEND_KEY = token()
  assert.equal(mailEnabled(), false)
  const env = { ...process.env, VERCEL: '', NODE_ENV: 'development', CV021_ONLINE_PAYMENTS: 'enabled' }
  assert.equal(liveMerchant(env), undefined)
  assert.equal(dinarMerchant('local', env), undefined)
  const before = structuredClone(d)
  const method = t.mock.method(crypto, 'scrypt', (...args) =>
    args.at(-1)(new Error('hashing temporarily unavailable')),
  )
  syncBuiltinESMExports()
  try {
    await assert.rejects(
      accountAction(
        tx,
        id(),
        '',
        'register-account',
        { username: 'new-' + id(), password: token() },
        'en',
      ),
      /hashing temporarily unavailable/,
    )
    assert.deepEqual(d, before)
  } finally {
    method.mock.restore()
    syncBuiltinESMExports()
  }
})
