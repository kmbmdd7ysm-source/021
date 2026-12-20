import { test } from 'node:test'
import assert from 'node:assert/strict'
import { all, day, get, id, hash, row, seed } from '../src/model.ts'
import {
  add,
  hold,
  fingerprint,
  prices,
  sign,
  post,
  callback,
  cancel,
  progress,
  drift,
} from '../src/commerce.ts'
import { action } from '../src/features.ts'
import { context } from '../src/ui.ts'
import { operate } from '../src/office.ts'
import { balance, rewards } from '../src/operations.ts'
import { tags, tap, modelPhoto, releasePhoto, visiblePhoto, samples, venue } from '../src/field.ts'
import { access, measure, search } from '../src/discovery.ts'
import { publishChart } from '../src/charts.ts'
import { compatible, register } from '../src/catalog.ts'
import { stripe } from '../src/stripe.ts'
import { book, parcelEvent, payLiability } from '../src/shipping.ts'
const k = 'C1-56',
  u = 'local',
  staff = 'employee'
const order = (city = 'Tripoli') => {
  const d = seed(),
    p = get(d, u),
    key = id()
  add(d, u, k, 1)
  const q = prices(d, { city }, p.bag, u)
  const o = hold(d, u, {
    city,
    key,
    address: 'Demo Street',
    phone: city === 'Tripoli' ? '0911234567' : '+447000000000',
    remember: 'yes',
    quote: fingerprint(q),
  })
  return { d, o, p }
}
test('F01 F15 | chart version, fractional sizes, inch import, missing rows and explicit preference', () => {
  const d = seed(),
    v = d.variants[k]
  v.size = '6 7/8'
  const b = {
    key: k,
    source: 'local trial only',
    version: '1',
    unit: 'in',
    verified: 'yes',
    data: '6 7/8,21.5,22.5\n58,22.5,23',
  }
  const c = context(d, u, 'ar', 'fit', {}, '', 'owner', staff)
  assert.throws(() => publishChart(d, { ...b, data: b.data + '\n58,22,23' }, staff))
  assert.throws(() => publishChart(d, { ...b, data: 'not a size,21,23' }, staff))
  publishChart(d, b, staff)
  assert.equal(measure(d, { known: k }), 55.88)
  assert(!d.variants['C1-60'].chart)
  assert.throws(() => publishChart(d, b, staff))
  publishChart(d, { ...b, version: '2' }, staff)
  assert.equal(all(d.rows).filter((r) => r.state === 'current').length, 1)
  action(c, 'fit', { cm: '57.15', choice: '0' }, '')
  assert(search(d, c.p, { fit: '1', size: '58' }).some((x) => x.id === 'C1-58'))
  assert.throws(() =>
    operate({ ...c, role: 'partner' }, { ...b, op: 'chart', reason: 'check', version: '3' }),
  )
})
test('F14 F33 | two-phase model review, rights check, moderation, publication, revocation', () => {
  const d = seed(),
    c = context(d, u, 'en', 'cv', {}, '', 'marketing', staff)
  const file = row(d, 'private', u, { body: 'synthetic' }, 'private', Date.now() + day)
  const r = modelPhoto(c, {
    media: file.id,
    sku: k,
    release: 'consent-1',
    text: 'right',
    location: 'Trial',
    credit: 'Test',
    confirmed: 'yes',
  })
  assert.equal(visiblePhoto(d, r), false)
  assert.throws(() => releasePhoto(d, r, { next: 'approved' }, staff))
  releasePhoto(d, r, { next: 'approved', checked: 'yes', license: 'permit-2' }, staff)
  assert.equal(visiblePhoto(d, r), true)
  releasePhoto(d, r, { next: 'closed' }, staff)
  assert(!d.rows[file.id] && !d.rows[r.id])
})
test('F32 | provision and confirm readback, replacement, revocation and return safety', () => {
  const d = seed(),
    p = row(d, 'passport', u, { sku: k }, 'owned', Date.now() + day)
  const t = tags(d, { key: p.id, task: 'prepare' }, staff)
  assert.throws(() => tap(d, t.link))
  assert.throws(() => tags(d, { key: p.id, task: 'activate', tag: t.id, confirm: 'bad' }, staff))
  tags(d, { key: p.id, task: 'activate', tag: t.id, confirm: t.link }, staff)
  assert.equal(tap(d, t.link), p.link)
  const replacement = tags(d, { key: p.id, task: 'replace', tag: t.id }, staff)
  assert.throws(() => tap(d, t.link))
  tags(d, { key: p.id, task: 'activate', tag: replacement.id, confirm: replacement.link }, staff)
  tags(d, { key: p.id, task: 'revoke', tag: replacement.id }, staff)
  assert.throws(() => tap(d, replacement.link))
  p.state = 'returned'
  assert.throws(() => tags(d, { key: p.id, task: 'prepare' }, staff))
})
test('F37 F38 | partner inventory, contract, limits, member reward, reversal and settlement', () => {
  const { d, o } = order()
  const data = { sku: k, percent: '5', starts: '0', limit: '3' }
  const options = {
    contract: 'test',
    location: 'Demo',
    locationAr: 'تجريبي',
    partner: 'staff01',
    points: '21',
    lat: '32',
    lng: '13',
  }
  const hunt = row(d, 'hunt', staff, { ...data }, 'draft', Date.now() + day)
  venue(d, hunt, options)
  hunt.state = 'approved'
  assert.throws(() => access(d, 'buyer', hunt.link, 'hunt'))
  get(d, 'buyer').member = true
  access(d, 'buyer', hunt.link, 'hunt')
  assert.throws(() => access(d, 'buyer', hunt.link, 'hunt'))
  assert.equal(all(d.rows).find((r) => r.kind === 'points')?.data.n, '21')
  const partner = row(d, 'partner', staff, { ...data }, 'draft', Date.now() + day)
  venue(d, partner, options)
  partner.state = 'approved'
  const sample = samples(d, partner, { sku: k, task: 'issue' }, staff)
  assert.throws(() => samples(d, partner, { sku: k, task: 'issue' }, staff))
  samples(d, partner, { sku: k, task: 'return' }, staff)
  assert.equal(sample.state, 'inspection')
  o.attr = partner.id
  callback(d, {
    order: o.id,
    currency: o.currency,
    event: id(),
    reference: id(),
    amount: o.due,
    status: 'paid',
  })
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
  rewards(d, Date.now() + day * 30)
  const credit = all(d.rows).find((r) => r.kind === 'attribution')!
  const pay = { key: credit.data.post, reference: 'ORDER-SAMPLE-1', fx: d.cfg.fx }
  payLiability(d, pay, staff)
  assert.throws(() => payLiability(d, pay, staff))
  credit.state = 'reversed'
  rewards(d)
  assert.equal(balance(d).accounts.Partner, 0)
  assert.equal(balance(d).check, 0)
})
test('F43 F45 F46 | registration, capacity, compatibility, unique SKUs and regional restrictions', () => {
  for (const kind of ['care', 'travel', 'storage']) {
    const d = seed(),
      cap = d.variants[k]
    const item = {
      key: 'A-100',
      sku: 'test-piece',
      model: 'TRIAL',
      barcode: '99887766',
      size: 'OS',
      brand: 'Testing',
      kind,
      style: cap.style,
      materials: cap.material,
      styles: cap.style,
      capacity: '2',
      dimensions: '250x220x120',
      reference: 'lab-only',
      en: 'Item',
      ar: 'قطعة',
      collection: 'Travel',
      supplier: 'Test',
      batch: 'X',
      location: 'A',
      material: 'Canvas',
      closure: 'Snap',
      curve: 'Flat',
      height: 'High',
      care: 'Dry',
      careAr: 'جاف',
      rights: 'lab',
      front: '0.webp',
      rear: '0b.webp',
      lyd: '99000',
      usd: '1800',
      cost: '54000',
      crown: 'navy',
      thread: 'cream',
      brim: 'navy',
    }
    const v = register(d, item, staff)
    assert(compatible(v, cap, 2))
    assert(!compatible(v, cap, 3))
    assert.throws(() => register(d, item, staff))
    v.available = 1
    v.mode = 'ready'
    d.routes.Rome.exclude = [v.id]
    assert.throws(() => prices(d, { city: 'Rome' }, [{ sku: v.id, qty: 1 }], u))
    assert.equal(prices(d, { city: 'London' }, [{ sku: v.id, qty: 1 }], u).currency, 'USD')
  }
})
test('F48 | saved addresses, owner boundary, failed dropoff, revised ETA and tracking', () => {
  const { d, o } = order()
  book(d, u, 'Tripoli', 'Second building', o.phone)
  assert.equal(all(d.rows).filter((r) => r.kind === 'delivery address').length, 2)
  const address = all(d.rows).find((r) => r.kind === 'delivery address')!
  assert.throws(() =>
    action(context(d, 'stranger', 'en', '', {}, ''), 'forget-address', { key: address.id }, ''),
  )
  callback(d, {
    order: o.id,
    currency: o.currency,
    event: id(),
    reference: id(),
    amount: o.due,
    status: 'paid',
  })
  progress(d, o, 0, 'packing')
  const b = { n: '0', reference: 'TRACK123', days: '2' }
  parcelEvent(d, o, { ...b, event: 'tracking' }, staff)
  progress(d, o, 0, 'courier')
  parcelEvent(d, o, { ...b, event: 'failed' }, staff)
  assert.throws(() => progress(d, o, 0, 'delivered'))
  parcelEvent(d, o, { ...b, event: 'retry' }, staff)
  progress(d, o, 0, 'delivered')
  assert.equal(o.parcels[0].tracking, b.reference)
  assert.deepEqual(drift(d), [])
})
test('International hosted card contract | server lookup, signature, timeout, replay and refund', async () => {
  const { d, o } = order('London'),
    cfg = { key: 'sk_test_' + id(), webhook: 'whsec_' + id() + id(), origin: 'https://example.invalid' }
  const fixture = {
    id: 'cs_test_1',
    livemode: false,
    mode: 'payment',
    client_reference_id: o.id,
    metadata: { order: o.id, attempt: hash([o.id, 0, o.due].join(':')) },
    payment_intent: 'pi_trial',
    payment_status: 'paid',
    status: 'complete',
    currency: 'usd',
    amount_total: o.due,
    url: 'https://checkout.stripe.com/c/pay/example',
  }
  const mock: typeof fetch = async (url, opts) => {
    if (String(url).endsWith('/refunds'))
      return Response.json({
        id: 're_1',
        status: 'succeeded',
        payment_intent: 'pi_trial',
        currency: 'usd',
        amount: fixture.amount_total,
      })
    if (opts?.method === 'POST') assert.match(String(opts.body), /unit_amount/)
    return Response.json(fixture)
  }
  const service = stripe(cfg, mock)
  assert.equal(await service.start(o, 'en'), fixture.url)
  assert.equal(o.paid, 0)
  const raw = JSON.stringify({
    livemode: false,
    id: 'evt_1',
    type: 'checkout.session.completed',
    data: { object: { id: fixture.id } },
  })
  const now = Math.floor(Date.now() / 1000)
  const sig = 't=' + now + ',v1=' + sign(now + '.' + raw, cfg.webhook)
  await assert.rejects(() => service.verify(raw + ' ', sig))
  await assert.rejects(() => service.verify(raw, sig, Date.now() + 400000))
  const apply = await service.verify(raw, sig)
  apply!(d)
  apply!(d)
  assert.equal(o.paid, o.total)
  cancel(d, o)
  const r = all(d.jobs).find((r) => r.kind === 'refund')!
  const refund = await service.refund(r, 'pi_trial')
  refund(d)
  refund(d)
  assert.equal(balance(d).accounts['Refund payable'], 0)
  assert.equal(balance(d).check, 0)
  assert.throws(() => stripe({ ...cfg, key: 'disabled' }, mock))
})
test('FX | supplier remittance settlement variance and duplicate prevention', () => {
  const d = seed(),
    p = post(d, 'import', 'Inventory', 'Supplier payable', 2000, 'USD', 5000)!
  const b = { key: p.id, reference: 'BANK-123', fx: '5100' }
  payLiability(d, b, staff)
  assert.equal(balance(d).accounts.FX, 2000)
  assert.equal(balance(d).check, 0)
  assert.throws(() => payLiability(d, b, staff))
})
