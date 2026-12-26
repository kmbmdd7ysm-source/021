import { test } from 'node:test'
import assert from 'node:assert/strict'
import { all, seed, get, row, id, type Data, type Dict } from '../src/model.ts'
import { operate, officeView } from '../src/office.ts'
import { context } from '../src/ui.ts'
import { balance } from '../src/operations.ts'
import { add, prices, proof, hold, fingerprint, progress } from '../src/commerce.ts'
import { commerce } from '../src/shop.ts'
import { tillReport, tillView, retailUnits, tickets, saleLines } from '../src/till.ts'
import { options, awaitingBank } from '../src/payments.ts'
import { historyPanel } from '../src/payment-view.ts'
const sku = 'C1-56'
function fixture() {
  const d = seed()
  Object.assign(d.cfg, {
    authority: 'center',
    methods: 'cod',
    fx: '9000',
    standard: '500',
    cost_standard: '15000',
    coupon: '',
    location: '021',
  })
  for (const k of [sku, 'C1-58', 'C3-OS']) {
    const v = d.variants[k]
    Object.assign(v, { publication: 'published', cost: 184500 })
    row(
      d,
      'lot',
      '021',
      { sku: k, value: String(v.cost * v.available), remaining: String(v.available) },
      'open',
    )
  }
  return d
}
function run(d: Data, b: Dict<string>, role = 'owner') {
  return operate(context(d, 'manager', 'en', 'cv', {}, '', role, 'staff'), {
    reason: 'owner confirmation',
    ...b,
  })
}
function sale(d: Data, changes: Dict<string> = {}) {
  return {
    op: 'pos',
    key: tillView(d).key,
    cart: JSON.stringify([{ sku, qty: 1 }]),
    method: 'cash',
    n: '285000',
    received: 'yes',
    ...changes,
  }
}
test('021 cash ticket posts once, tracks units, and can be reversed once without editing journal history', () => {
  const d = fixture(),
    b = sale(d),
    v = d.variants[sku]
  assert.deepEqual(
    tillView(d)
      .selection.map((v) => v.key)
      .sort(),
    [sku, 'C1-58'],
  )
  run(d, b)
  const r = tickets(d)[0]
  assert.equal(v.available, 4)
  assert.equal(v.unitsSold, 1)
  assert.equal(d.cfg.standard, '499')
  assert.equal(balance(d).check, 0)
  assert.equal(balance(d).net, 85500)
  assert.deepEqual(tillReport(d), {
    count: 1,
    units: 1,
    revenue: 285000,
    cash: 285000,
    bank: 0,
    cost: 184500,
    packs: 15000,
    profit: 85500,
    open: 1,
  })
  assert.equal(retailUnits(d).get(sku), 1)
  assert.equal(
    officeView(
      context(d, 'manager', 'en', 'cv', { tab: 'till' }, '', 'owner', 'staff'),
      true,
    ).items.some((x) => x.id === r.id),
    true,
  )
  const saved = structuredClone(all(d.posts))
  assert.throws(() => run(d, b))
  assert.throws(() => run(d, { op: 'reverse', key: saved[0].id }))
  const undo = { op: 'voidSale', key: r.id, confirm: r.id, returned: 'yes' }
  assert.throws(() => run(d, { ...undo, returned: '' }))
  d.cfg.closed = String(Date.now() + 1)
  assert.throws(() => run(d, undo))
  d.cfg.closed = '0'
  run(d, undo)
  assert.equal(v.available, 5)
  assert.equal(v.unitsSold, 0)
  assert.equal(d.cfg.standard, '500')
  assert.equal(d.rows[saleLines(r)[0].lots[0].id].data.remaining, '5')
  assert.equal(Math.abs(balance(d).net), 0)
  assert.equal(balance(d).check, 0)
  assert.equal(tillReport(d).count, 0)
  assert.equal(retailUnits(d).size, 0)
  assert.equal(all(d.posts).length, 6)
  for (const p of saved) assert.deepEqual(d.posts[p.id], p)
  assert.throws(() => run(d, undo))
})
test('021 register denies stale price, over-selling, unpublished, preorders, invalid tenders and insufficient cost or packs', () => {
  const d = fixture(),
    b = sale(d)
  for (const changes of [
    { method: 'card' },
    { n: '1' },
    { received: '' },
    { cart: '[' },
    { cart: '[]' },
    {
      cart: JSON.stringify([
        { sku, qty: 1 },
        { sku, qty: 1 },
      ]),
    },
    { cart: JSON.stringify([{ sku: 'C3-OS', qty: 1 }]) },
    { method: 'bank' },
    { method: 'bank', reference: '$$$$$' },
    { cart: JSON.stringify([{ sku, qty: 6 }]), n: '1710000' },
  ] as Dict<string>[])
    assert.throws(() => run(d, { ...b, ...changes }))
  assert.throws(() => run(d, b, 'viewer'))
  d.cfg.bankChecks = 'dual'
  assert.equal(tillView(d).bankAllowed, false)
  assert.throws(() => run(d, { ...b, method: 'bank', reference: 'TEST-0008' }))
  d.variants[sku].publication = 'draft'
  assert.throws(() => run(d, b))
  d.variants[sku].publication = 'published'
  d.cfg.standard = '0'
  assert.throws(() => run(d, b))
  d.cfg.standard = '1'
  d.variants[sku].held = 5
  assert.throws(() => run(d, b))
  assert.equal(all(d.posts).length, 0)
})
test('021 manual bank receipts are unique, multi-item tickets use a single pack and handle weighted returns', () => {
  const d = fixture()
  d.cfg.valuation = 'WEIGHTED'
  const cart = JSON.stringify([
    { sku, qty: 2 },
    { sku: 'C1-58', qty: 1 },
  ])
  const b = sale(d, { method: 'bank', cart, n: '855000', reference: 'test-302' })
  run(d, b)
  assert.equal(balance(d).accounts.Bank, 855000)
  assert.equal(tillReport(d).profit, 286500)
  assert.equal(tillReport(d).open, 0)
  assert.equal(tillReport(d).units, 3)
  assert.throws(() => run(d, { ...b, key: id(), reference: 'TEST-302' }))
  const r = tickets(d)[0]
  run(d, { op: 'voidSale', key: r.id, confirm: r.id, returned: 'yes' })
  assert.equal(Math.abs(balance(d).net), 0)
  assert.equal(d.variants[sku].available, 5)
})
test('021 transfer instructions are private to the order. No receipt before details or collection before approval', () => {
  const d = fixture(),
    u = id()
  const set = { op: 'paymentChannels', key: 'methods', value: 'cod,bank' }
  assert.throws(() => run(d, { ...set, value: 'cod,bank,card' }))
  run(d, set)
  for (const kind of ['initial', 'ready', 'balance'] as const)
    assert.deepEqual(options(d, d.routes.Tripoli, kind).sort(), ['bank', 'cod'])
  const values = { method: 'bank', city: 'Tripoli' }
  add(d, u, sku, 1)
  const o = hold(d, u, {
    ...values,
    phone: '0911234567',
    address: 'test street',
    key: id(),
    quote: fingerprint(prices(d, values, get(d, u).bag, u)),
  })
  const p = o.installments![0]
  const show = () => historyPanel(context(d, u, 'en', 'cv', {}, ''), o)
  assert.ok(awaitingBank(o))
  assert.match(show(), /instructions|details/i)
  assert.throws(() => proof(d, u, o.id, 'digest', p.id))
  const fields = {
    op: 'bankForOrder',
    key: o.id,
    bank: 'Test bank',
    holder: 'Sample holder',
    account: 'TEST-123456',
  }
  assert.throws(() => run(d, { ...fields, account: 'unknown' }))
  run(d, fields)
  assert.equal(d.cfg.bankAccount, undefined)
  assert.equal(awaitingBank(o), false)
  assert.match(show(), /TEST-123456/)
  assert.throws(() => run(d, fields))
  assert.throws(() => proof(d, id(), o.id, 'digest', p.id))
  proof(d, u, o.id, 'digest', p.id)
  assert.equal(o.paid, 0)
  assert.equal(all(d.posts).length, 0)
  const review = {
    op: 'collectPart',
    key: o.id,
    n: String(p.amount),
    installment: p.id,
    reference: 'TX-12345',
    digest: 'digest',
  }
  run(d, review)
  assert.equal(o.paid, p.amount)
  assert.equal(balance(d).accounts.Bank, p.amount)
  assert.equal(Math.abs(balance(d).net), 0)
  assert.throws(() => run(d, review))
  assert.throws(() => run(d, sale(d, { method: 'bank', reference: 'tx-12345' })))
  run(d, { ...set, value: 'cod' })
  assert.deepEqual(options(d, d.routes.Tripoli, 'ready'), ['cod'])
})

test('Only a valid Libyan IBAN can omit the holder. Private details follow both installments', () => {
  const d = fixture(),
    u = id(),
    iban = 'LY75000000000000000012345',
    fields = { op: 'bank', key: '', bank: 'Fixture Bank', account: 'ly75 0000-0000 0000 0000 1234 5' }
  run(d, { op: 'paymentChannels', key: 'methods', value: 'cod,bank' })
  for (const account of ['LOCAL-123', 'LY751234', iban.slice(0, -1) + '6', 'LY75' + 'A'.repeat(21)])
    assert.throws(() => run(d, { ...fields, account }))
  assert.throws(() => run(d, { ...fields, holder: 'Test', account: 'LY00' + iban.slice(4) }))
  assert.throws(() => run(d, fields, 'service'))
  run(d, fields)
  assert.equal(d.cfg.bankHolder, '')
  assert.equal(d.cfg.bankAccount, iban)
  assert.ok(!JSON.stringify(d.audit).includes(iban))
  delete d.cfg.bankFlow
  assert.ok(options(d, d.routes.Tripoli, 'initial').includes('bank'))
  d.cfg.bankFlow = 'request'
  const values = { method: 'bank', second: 'bank', schedule: 'split', city: 'Tripoli' }
  add(d, u, 'C3-OS', 1)
  const o = hold(d, u, {
    ...values,
    phone: '0911234567',
    address: 'test street',
    key: id(),
    quote: fingerprint(prices(d, values, get(d, u).bag, u)),
  })
  const [deposit, rest] = o.installments!
  const order = (owner = u, lang = 'en') =>
    commerce(context(d, owner, lang, 'order/' + o.id, {}, ''))!
  assert.deepEqual(o.transfer, { account: iban, bank: fields.bank, holder: '' })
  assert.ok(order().includes('<p>Fixture Bank</p><bdi dir="ltr">' + iban + '</bdi>'))
  assert.match(order(), /Copy IBAN/)
  assert.match(order(u, 'ar'), /نسخ الآيبان/)
  assert.throws(() => order(id()))
  assert.ok(!commerce(context(d, id(), 'en', 'track', { code: o.track }, ''))!.includes(iban))
  assert.throws(() => proof(d, u, o.id, 'too-early', rest.id))
  for (const p of [deposit, rest]) {
    const review = {
      op: 'collectPart',
      key: o.id,
      n: String(p.amount),
      installment: p.id,
      reference: 'TEST-' + p.when,
      digest: 'fixture-' + p.when,
    }
    assert.ok(order().includes(iban))
    assert.throws(() => run(d, review))
    const paid = o.paid
    proof(d, u, o.id, review.digest, p.id)
    assert.equal(o.paid, paid)
    assert.ok(!order().includes(iban))
    run(d, review)
    assert.equal(o.paid, paid + p.amount)
    assert.throws(() => run(d, review))
    if (p === deposit) {
      run(d, { ...fields, account: 'TEST-123456', holder: 'Updated', pending: 'yes' })
      for (const stage of ['supplier', 'warehouse', 'inbound', 'arrived']) progress(d, o, 0, stage)
    }
  }
  assert.ok(!order().includes(iban))
  assert.equal(o.paid, o.total)
  assert.equal(balance(d).accounts.Bank, o.total)
  assert.equal(balance(d).check, 0)
})

test('021 inventory count and verified cost corrections leave previous profits and invoices intact', () => {
  const d = fixture(),
    v = d.variants[sku]
  v.galleryFolder = 'C1'
  run(d, sale(d))
  const r = tickets(d)[0]
  run(d, { op: 'closeShift', key: r.id, n: '285000' })
  assert.equal(tillReport(d).open, 0)
  run(d, { op: 'stock', key: sku, n: '2' })
  assert.equal(balance(d).accounts['Inventory variance'], 369000)
  run(d, { op: 'stock', key: sku, n: '4' })
  assert.equal(balance(d).accounts['Inventory variance'], 0)
  run(d, { op: 'unitCost', key: sku, n: '180000' })
  assert.equal(balance(d).accounts['Inventory variance'], 18000)
  assert.equal(+r.data.cost, 184500)
  assert.equal(retailUnits(d, Date.now() + 31 * 86400000).size, 0)
  run(d, sale(d))
  const second = tickets(d).find((x) => x.id !== r.id)!
  assert.equal(+second.data.cost, 180000)
  assert.equal(tillReport(d).profit, 175500)
  assert.equal(balance(d).check, 0)
  assert.equal(balance(d).net, 157500)
  assert.deepEqual(saleLines({ ...r, data: {} }), [])
  run(d, { op: 'config', key: 'libyaRate', value: '25000' })
  assert.equal(d.routes.Tripoli.rate, 25000)
})
test('021 bank request can cover deposits and balances. Duplicate references cannot be collected across channels', () => {
  const d = fixture(),
    u = id()
  run(d, { op: 'paymentChannels', key: 'methods', value: 'cod,bank' })
  const values = { method: 'bank', second: 'bank', schedule: 'split', city: 'Tripoli' }
  add(d, u, 'C3-OS', 1)
  const o = hold(d, u, {
    ...values,
    phone: '0911234567',
    address: 'test street',
    key: id(),
    quote: fingerprint(prices(d, values, get(d, u).bag, u)),
  })
  assert.ok(awaitingBank(o))
  const [deposit, rest] = o.installments!
  assert.equal(deposit.method, 'bank')
  assert.equal(rest.method, 'bank')
  run(d, {
    op: 'bank',
    key: '',
    bank: 'Example bank',
    account: 'TEST-123456',
    holder: 'Example',
    pending: 'yes',
  })
  proof(d, u, o.id, 'test', deposit.id)
  run(d, sale(d, { method: 'bank', reference: 'BANK987' }))
  const review = {
    op: 'collectPart',
    key: o.id,
    n: String(deposit.amount),
    installment: deposit.id,
    reference: 'bank987',
    digest: 'test',
  }
  assert.throws(() => run(d, review))
  run(d, { ...review, reference: 'TRF0002' })
  assert.equal(o.paid, deposit.amount)
  assert.equal(tillReport(d).bank, 285000)
  assert.equal(balance(d).net, 85500)
})

test('pending and approved bank references are reserved, and returns also balance with free packaging', () => {
  const d = fixture(),
    u = id(),
    values = { method: 'bank', city: 'Tripoli' }
  run(d, { op: 'stock', key: sku, n: '5' })
  d.cfg.cost_standard = '0'
  run(d, sale(d))
  const ticket = tickets(d)[0]
  run(d, { op: 'voidSale', key: ticket.id, confirm: ticket.id, returned: 'yes' })
  assert.equal(balance(d).check, 0)
  run(d, { op: 'paymentChannels', key: 'methods', value: 'cod,bank' })
  add(d, u, sku, 1)
  const o = hold(d, u, {
    ...values,
    phone: '0911234567',
    address: 'test street',
    key: id(),
    quote: fingerprint(prices(d, values, get(d, u).bag, u)),
  })
  const p = o.installments![0]
  p.reviewed = { reference: 'PENDING-1', staff: 'A', at: Date.now() }
  assert.throws(() => run(d, sale(d, { method: 'bank', reference: 'pending-1' })))
  delete p.reviewed
  p.reference = 'BANK-2'
  assert.throws(() => run(d, sale(d, { method: 'bank', reference: 'bank-2' })))
})
