import test from 'node:test'
import {
  assert,
  seed,
  id,
  ctx,
  admin,
  get,
  all,
  ready,
  pre,
  checkout,
  row,
  day,
  token,
} from './support.mjs'
import { store } from '../../src/store.ts'
import { office } from '../../src/office.ts'
import { openingForm } from '../../src/opening.ts'
import { edition } from '../../src/gallery.ts'
import { approvedCatalog, catalogMigration } from '../../tools/operational-catalog.mjs'
import { add, cancel, progress, drift, post, proof } from '../../src/commerce.ts'
import { historyPanel, paymentFields } from '../../src/payment-view.ts'
import { switchMethod, options, outstanding } from '../../src/payments.ts'
import { balance, receive } from '../../src/operations.ts'
import { catalog } from '../../src/projection.ts'
import { exportProducts, overview, publishProduct } from '../../src/desk.ts'
import { documents } from '../../src/documents.ts'
import { action, extra } from '../../src/features.ts'
import { policyPage } from '../../src/policies.ts'
import { mergeCustomer } from '../../src/contracts.ts'

const planId = 'opening-021-v1'
function stockRecord(d) {
  const variants = approvedCatalog()
  const suggested = Object.fromEntries(
    variants.map((v) => [v.id, { OS: '5', 56: '1', 58: '3', 60: '1' }[v.size]]),
  )
  d.variants = Object.fromEntries(variants.map((v) => [v.id, v]))
  d.audit[planId] = {
    id: planId,
    owner: '021',
    kind: 'opening proposal',
    state: 'proposed',
    at: Date.now(),
    until: 0,
    link: '',
    data: suggested,
  }
  Object.assign(d.cfg, {
    location: '021',
    gallery: edition,
    authority: 'center',
    methods: 'bank,cod',
    bankHolder: 'Fixture',
    bankName: 'Fixture',
    bankAccount: 'fixture-021',
  })
  return variants
}
const physical = {
  source: 'count-001',
  supplier: 'isolated',
  basis: 'ready',
  counterpart: 'Opening equity',
  confirmed: 'yes',
  qty56: '1',
  qty58: '3',
  qty60: '1',
  qtyOS: '5',
  cost56: '70000',
  cost58: '71000',
  cost60: '72000',
  costOS: '73000',
  publish: 'yes',
}
test('Opening quantities are per model, never reset movements and require verified costs, grants and views', () => {
  const d = seed(),
    variants = stockRecord(d),
    user = id()
  assert.match(catalogMigration(), /Catalog record conflict/)
  assert.equal(exportProducts(d).filter((v) => v.barcodeType === 'internal-code128').length, 174)
  const c = ctx(d, 'cv', { tab: 'stock' }, 'owner')
  const html = office(c)
  assert.match(html, /Internal Code 128/)
  assert.match(html, /Opening inventory/)
  assert.match(html, /proposed 3/)
  const first = d.variants['C1-56']
  assert.equal(
    openingForm(ctx(d, 'cv', {}, 'warehouse'), first, () => assert.fail()),
    '',
  )
  assert.equal(
    openingForm(c, d.variants[ready], () => assert.fail()),
    '',
  )
  first.held = 1
  assert.match(
    openingForm(c, first, () => assert.fail()),
    /Reconcile/,
  )
  assert.throws(() => admin(d, 'opening', 'C1', physical))
  first.held = 0
  first.cost = 70000
  assert.ok(openingForm(c, first, (_op, _k, s) => s).includes('70000'))
  assert.throws(() => admin(d, 'opening', 'C1', physical, 'warehouse'))
  for (const bad of [
    { confirmed: '' },
    { source: ' ' },
    { supplier: '' },
    { basis: 'unknown' },
    { counterpart: '' },
    { cost58: '0' },
    { qty58: '4' },
    { cost56: '123' },
  ])
    assert.throws(() => admin(d, 'opening', 'C1', { ...physical, ...bad }))
  assert.equal(all(d.posts).length, 0)
  const historic = structuredClone(d)
  historic.orders.past = { lines: [{ sku: 'C1-56' }] }
  assert.throws(() => admin(historic, 'opening', 'C1', physical))
  assert.equal(historic.variants['C1-56'].available, 0)
  const moved = structuredClone(d)
  row(moved, 'inventory', '021', { sku: 'C1-56' }, 'posted', 0, 'events')
  assert.throws(() => admin(moved, 'opening', 'C1', physical), /Reconcile existing movements/)
  assert.equal(moved.variants['C1-56'].available, 0)
  assert.equal(all(moved.posts).length, 0)
  const grouped = Object.groupBy(variants, (v) => v.model)
  let qty = 0
  for (const [model, family] of Object.entries(grouped)) {
    const config = { ...physical, publish: family[0].media.length < 2 ? '' : 'yes' }
    admin(d, 'opening', model, config)
    const count = family.reduce((sum, v) => sum + v.available, 0)
    assert.equal(count, 5)
    assert.ok(family.every((v) => v.mode === 'ready' && !v.incoming))
    qty += count
  }
  assert.equal(qty, 460)
  assert.equal(all(d.posts).length, 174)
  assert.equal(all(d.rows).filter((r) => r.kind === 'lot').length, 174)
  assert.equal(balance(d).check, 0)
  assert.deepEqual(drift(d), [])
  assert.equal(
    catalog(d, user).variants.reduce((n, x) => n + x.available, 0),
    450,
  )
  const display = d.variants['P96-OS']
  publishProduct(d, display, { state: 'display' })
  assert.throws(() => publishProduct(d, display, { state: 'published' }))
  assert.throws(() => add(d, user, display.id, 1))
  assert.equal(
    openingForm(c, first, () => assert.fail()),
    '',
  )
  const previous = structuredClone(d)
  admin(d, 'opening', 'C1', physical)
  assert.deepEqual(d, previous)
})
test('Opening and final-unit checkouts serialize, rollback, cancel and remain idempotent after a sale', async (t) => {
  const { db, tx } = await store()
  t.after(() => db.close())
  const start = seed()
  stockRecord(start)
  const initial = Object.entries(start).flatMap(([kind, items]) =>
    Object.entries(items).map(([id, body]) => ({ kind, id, body })),
  )
  await db.query(
    'INSERT INTO cv021.records(kind,id,body) SELECT * FROM jsonb_to_recordset($1::jsonb) x(kind text,id text,body jsonb)',
    [JSON.stringify(initial)],
  )
  await assert.rejects(tx((d) => admin(d, 'opening', 'P85', physical)))
  await tx((d) => {
    assert.ok(!d.variants['P85-56'].available && !d.audit[planId + '-P85'])
    assert.equal(all(d.posts).length, 0)
    admin(d, 'opening', 'C1', { ...physical, qty56: '1', qty58: '4', qty60: '0' })
  })
  const sku = 'C1-56'
  const attempt = () => tx((d) => checkout(d, [sku], { method: 'cod' }, id()))
  const raced = await Promise.allSettled([attempt(), attempt()])
  assert.equal(raced.filter((r) => r.status === 'fulfilled').length, 1)
  const key = raced.find((r) => r.status === 'fulfilled').value.id
  await tx((d) => {
    assert.equal(d.orders[key].status, 'confirmed')
    assert.equal(d.orders[key].paid, 0)
    assert.equal(d.variants[sku].available, 0)
    admin(d, 'opening', 'C1', physical)
    assert.equal(d.variants[sku].available, 0)
    cancel(d, d.orders[key])
  })
  await tx((d) => {
    assert.equal(d.variants[sku].available, 1)
    assert.equal(d.variants[ready].available, 4)
    assert.equal(d.variants['C1-60'].available, 0)
    assert.equal(all(d.events).filter((e) => e.kind === 'inventory' && e.data.sku === sku).length, 3)
    assert.equal(all(d.posts).length, 2)
    assert.deepEqual(drift(d), [])
  })
  await assert.rejects(tx((d) => d.cfg, 'other'))
})
const collect = (d, o, p, fields = {}) =>
  admin(
    d,
    'collectPart',
    o.id,
    { installment: p.id, digest: p.digest || '', reference: id(), n: String(p.amount), ...fields },
    'finance',
  )
test('Authenticated office verifies cash, records bank corrections, balance switches, delivery and reversals', () => {
  const d = seed(),
    buyer = id()
  stockRecord(d)
  const city = d.routes.Tripoli
  city.country = 'LY'
  assert.deepEqual(options(d, { ...city, country: 'TN' }, 'ready'), [])
  d.cfg.cashMode = 'courier'
  assert.ok(!options(d, { ...city, cod: false }, 'initial').includes('cod'))
  assert.ok(options(d, city, 'initial').includes('cod'))
  admin(d, 'opening', 'C1', physical)
  admin(d, 'opening', 'C3', { ...physical, basis: 'pre' })
  assert.deepEqual([d.variants[pre].available, d.variants[pre].incoming], [0, 5])
  assert.equal(all(d.posts).length, 3)
  const o = checkout(d, [ready], { method: 'cod' }, buyer)
  const p = o.installments[0]
  assert.equal(o.paid, 0)
  for (const stage of ['packing', 'courier', 'delivered'])
    admin(d, 'ship', o.id, { n: '0', stage }, 'fulfillment')
  assert.match(office(ctx(d, 'cv', { tab: 'orders' }, 'finance')), /Verify cash received/)
  collect(d, o, p)
  assert.throws(() => collect(d, o, p))
  admin(
    d,
    'statement',
    o.id,
    { kind: 'cod', amount: String(p.amount), currency: 'LYD', fee: '0', reference: id() },
    'finance',
  )
  assert.equal(balance(d).accounts['Carrier cash'], 0)
  assert.match(documents(ctx(d, 'order/' + o.id, {}, '', 'en', buyer), o), /Invoice/)
  admin(d, 'return', o.id, { n: '0' })
  assert.equal(o.returnState, 'inspection')
  const refund = all(d.jobs).find((x) => x.kind === 'refund')
  admin(d, 'refund', refund.id)
  assert.equal(refund.state, 'done')
  assert.match(historyPanel(ctx(d, 'payments', {}, '', 'en', buyer), o), /Completed/)
  const reserve = checkout(d, [pre], { method: 'cod', second: 'cod', schedule: 'split' }, buyer)
  const [initial, last] = reserve.installments
  assert.equal(initial.amount, Math.round(d.variants[pre].price.LYD / 2))
  collect(d, reserve, initial)
  assert.equal(outstanding(reserve), last.amount)
  switchMethod(d, buyer, reserve, last.id, 'bank')
  receive(d, pre, 1, 73000, 0, 0, 0, id(), '021')
  for (const stage of ['supplier', 'warehouse', 'inbound', 'arrived']) progress(d, reserve, 0, stage)
  const bad = id()
  proof(d, buyer, reserve.id, bad, last.id)
  assert.match(overview(ctx(d, 'cv', {}, 'warehouse')), /Bank review/)
  assert.throws(() => collect(d, reserve, last, { reject: 'yes' }))
  collect(d, reserve, last, { reject: 'yes', customerReason: 'Read the total <again>' })
  assert.equal(last.status, 'failed')
  assert.match(
    historyPanel(ctx(d, 'payments', {}, '', 'en', buyer), reserve),
    /Read the total &lt;again&gt;/,
  )
  assert.throws(() => proof(d, buyer, reserve.id, bad, last.id))
  proof(d, buyer, reserve.id, id(), last.id)
  collect(d, reserve, last)
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, reserve, 0, stage)
  assert.equal(reserve.status, 'complete')
  assert.equal(outstanding(reserve), 0)
  assert.equal(balance(d).check, 0)
  assert.deepEqual(drift(d), [])
  const expense = post(d, id(), 'Fees', 'Bank', 500)
  admin(d, 'reverse', expense.id)
  assert.ok(all(d.posts).some((p) => p.reverses === expense.id))
  admin(d, 'price', ready, { currency: 'LYD', n: String(d.variants[ready].price.LYD + 10) })
  assert.ok(all(d.audit).some((a) => a.kind === 'price'))
})
test('Connected customer settings, address validation, policy personalization and notices respect ownership', () => {
  const d = seed(),
    u = id(),
    guest = id()
  stockRecord(d)
  const show = (path, query = {}) => ctx(d, path, query, '', 'en', u)
  const member = get(d, u)
  assert.match(extra(show('club')), /account\?create=1/)
  assert.match(extra(show('account', { view: 'settings' })), /register-account/)
  member.member = true
  member.cm = 58
  member.preferredSize = '58'
  mergeCustomer(d, guest, u)
  assert.equal(member.cm, 58)
  assert.equal(member.preferredSize, '58')
  const s = show('account')
  action(s, 'settings', { language: 'en', currency: 'LYD' }, 'account')
  const b = { address: 'Fixture lane', city: 'Tripoli', phone: '0911234567' }
  action(s, 'save-address', b, 'account')
  assert.throws(() => action(s, 'save-address', b, 'account'))
  action(s, 'save-address', { ...b, city: 'Benghazi' }, 'account')
  assert.match(extra(show('wardrobe')), /Save your clothing/)
  const msg = { sku: ready }
  member.consent = true
  for (const kind of ['price', 'restock']) row(d, kind, u, msg, 'draft', 0, 'jobs')
  row(d, 'price', id(), { sku: 'OTHER-ACCOUNT' }, 'draft', 0, 'jobs')
  const inbox = extra(show('account', { view: 'requests' }))
  assert.ok(inbox.includes(ready) && !inbox.includes('OTHER-ACCOUNT'))
  row(d, 'layout', u, { slot: 'policies', en: 'Approved terms' }, 'scheduled', Date.now() + day)
  assert.match(policyPage(show('policies')), /Approved terms/)
  const gift = paymentFields(show('checkout', { wrap: 'gift' }), d.routes.Tripoli, false, false)
  assert.ok(gift.includes('bank') && !gift.includes('value="cod"'))
  d.cfg.authority = 'demo'
  assert.match(
    paymentFields(show('checkout', { method: 'cod' }), d.routes.Tripoli, true, false),
    /staff member must verify/,
  )
})

test('Selecting a PDF on a bank installment and replacing it with an invalid file clears the private proof', async (t) => {
  const { browser } = await import('./browser.mjs')
  const { adapter } = await import('../../src/store.ts')
  const { open, db } = await browser(t)
  const { p, go, collect } = await open(t, '/en/account')
  const u = (await p.context().cookies()).find((x) => x.name === 'cv021').value.split('.')[0]
  const tx = adapter((fn) => db.transaction(fn), true)
  const order = await tx((d) => checkout(d, [ready], { method: 'bank' }, u).id)
  await go('/en/order/' + order)
  const form = p.locator('form[action$="/do/proof"]').first(),
    file = form.locator('input[type=file]')
  await file.setInputFiles({
    name: 'receipt.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n'),
  })
  await p.waitForFunction(() =>
    document
      .querySelector('form[action$="/do/proof"] input[name=photo]')
      ?.value.startsWith('data:application/pdf;base64,'),
  )
  await file.setInputFiles({
    name: 'unsafe.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not a receipt'),
  })
  assert.equal(await file.inputValue(), '')
  assert.equal(await form.locator('input[name=photo]').count(), 0)
  assert.match(await p.locator('body').innerText(), /single-page PDF or image up to 2.8 MB/)
  await collect()
})

test('021 central rate, fixed prices, opening projection and bilingual non-binding inquiries', async () => {
  const { commerce } = await import('../../src/shop.ts')
  const { stories } = await import('../../src/stories.ts')
  const d = seed()
  stockRecord(d)
  d.cfg.fx = '0'
  const prices = all(d.variants).map((v) => ({ ...v.price }))
  const config = () => office(ctx(d, 'cv', { tab: 'config' }, 'owner'))
  assert.match(config(), /460 units at list price/)
  for (const value of ['0', '5.1201', '50.001', '1e1'])
    assert.throws(() => admin(d, 'config', 'fxDecimal', { value }))
  assert.throws(() => admin(d, 'config', 'fxDecimal', { value: '5' }, 'service'))
  admin(d, 'config', 'fxDecimal', { value: '5.125' })
  assert.equal(d.cfg.fx, '5125')
  assert.match(config(), /5\.125/)
  assert.deepEqual(
    all(d.variants).map((v) => v.price),
    prices,
  )
  for (const lang of ['en', 'ar']) {
    const html = commerce(ctx(d, 'product/C1-56', {}, '', lang))
    assert.match(html, /support\?interest=C1-56/)
    assert.doesNotMatch(html, /\/do\/add/)
    const page = stories(ctx(d, 'support', { interest: 'C1-56' }, '', lang), '')
    assert.match(page, /<textarea[^>]*>[^<]*C1-56/)
    assert.match(page, lang === 'en' ? /does not reserve stock/ : /هذا استفسار فقط/)
    assert.doesNotMatch(stories(ctx(d, 'support', { interest: 'unknown' }, '', lang), ''), /C1-56/)
  }
  assert.equal(all(d.orders).length, 0)
})

test('021 one-time count keeps supplier units separate, honors domestic tariff and allocates packaging once', async () => {
  const { days } = await import('../../src/ui.ts')
  const d = seed(),
    variants = stockRecord(d)
  Object.assign(d.cfg, {
    preModels: 'C3,P40,P46',
    targetMargin: '30',
    libyaRate: '20000',
    fx: '9000',
    cost_standard: '0',
    standard: '460',
  })
  assert.match(office(ctx(d, 'cv', { tab: 'stock' }, 'owner')), /Approve opening count/)
  assert.throws(() => admin(d, 'opening', planId, physical))
  d.cfg.cost_standard = '3000'
  assert.throws(() => admin(d, 'opening', planId, physical, 'warehouse'))
  assert.throws(() => admin(d, 'opening', 'C3', physical))
  admin(d, 'opening', planId, physical)
  assert.equal(
    variants.reduce((s, v) => s + v.available, 0),
    445,
  )
  assert.equal(
    variants.reduce((s, v) => s + v.incoming, 0),
    15,
  )
  assert.deepEqual(
    variants
      .filter((v) => v.incoming)
      .map((v) => v.model)
      .sort(),
    ['C3', 'P40', 'P46'],
  )
  assert.ok(variants.every((v) => v.cost + 3000 === Math.round(v.price.LYD * 0.7)))
  assert.deepEqual(
    [...new Set(variants.filter((v) => v.publication === 'display').map((v) => v.model))].sort(),
    ['P85', 'P96'],
  )
  assert.equal(balance(d).check, 0)
  assert.deepEqual(drift(d), [])
  admin(d, 'opening', planId, physical)
  assert.equal(all(d.posts).length, 171)
  admin(d, 'route', 'Tripoli', {
    country: 'LY',
    currency: 'LYD',
    carrier: 'Courier',
    active: 'yes',
    cod: 'yes',
    ar: 'طرابلس',
    days: '0',
    n: '1000',
  })
  assert.equal(d.routes.Tripoli.rate, 20000)
  assert.equal(days(ctx(d, 'shipping'), 0), 'Same day')
  assert.equal(days(ctx(d, 'shipping', {}, '', 'ar'), 0), 'في اليوم نفسه')
})

test('Authenticated owner launch approval requires the live session, verified packaging and both decisions', async () => {
  const { openingDecision, launchPanel } = await import('../../src/opening.ts')
  const d = seed()
  stockRecord(d)
  Object.assign(d.cfg, {
    preModels: 'C3,P40,P46',
    targetMargin: '30',
    libyaRate: '20000',
    fx: '9000',
    standard: '500',
    cost_standard: '15000',
    methods: 'cod',
    days: '15',
    deposit: '50',
  })
  const owner = ctx(d, 'cv', {}, 'owner'),
    other = ctx(d, 'cv', {}, 'warehouse'),
    form = { confirmed: 'yes', consent: 'yes', packCount: '500', packCost: '15000' }
  assert.match(office(owner), /Confirm launch approval/)
  assert.equal(launchPanel(other), '')
  assert.throws(() => openingDecision(owner, form))
  assert.throws(() => openingDecision(other, form, 'verified'))
  for (const delta of [{ consent: '' }, { confirmed: '' }, { packCount: '300' }, { packCost: '30' }])
    assert.throws(() => openingDecision(owner, { ...form, ...delta }, 'verified'))
  assert.equal(all(d.posts).length, 0)
  d.cfg.cost_standard = '0'
  assert.equal(launchPanel(owner), '')
  assert.throws(() => openingDecision(owner, { ...form, packCost: '175000' }, 'verified'))
  d.cfg.cost_standard = '15000'
  openingDecision(owner, form, 'verified')
  assert.equal(d.cfg.cost_standard, '15000')
  assert.equal(all(d.posts).length, 172)
  assert.equal(
    all(d.posts).reduce((s, p) => s + p.amount, 0),
    79242500,
  )
  assert.equal(balance(d).check, 0)
  assert.match(launchPanel(owner), /Approval recorded/)
  openingDecision(owner, form, 'verified')
  assert.equal(all(d.audit).filter((r) => r.kind === 'commercial consent').length, 1)
  assert.equal(all(d.posts).length, 172)
  d.audit['commercial-release-021-v1'] = { state: 'approved' }
  assert.equal(launchPanel(owner), '')
  assert.throws(() => openingDecision(owner, form, 'verified'))
})
