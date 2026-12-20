import test from 'node:test'
import assert from 'node:assert/strict'
import { all, day, get, id, row, seed } from '../src/model.ts'
import {
  add,
  hold,
  fingerprint,
  prices,
  callback,
  drift,
  progress,
  job,
  receiveReturn,
  proof,
} from '../src/commerce.ts'
import { balance, receive, issue } from '../src/operations.ts'
import { parcelEvent } from '../src/shipping.ts'
import { context } from '../src/ui.ts'
import { operate } from '../src/office.ts'
import { search } from '../src/discovery.ts'
const u = 'test-user',
  k = 'C1-56'
function make(options: Record<string, string> = {}, sku = k, d = seed()) {
  const p = get(d, u)
  add(d, u, sku, 1)
  const q = prices(d, options, p.bag, u)
  const o = hold(d, u, {
    ...options,
    key: id(),
    quote: fingerprint(q),
    phone: '0911234567',
    address: 'test street',
  })
  const cmd = (op: string, key: string, b: Record<string, string> = {}, role = 'owner') => {
    const inst = op === 'verify' ? o.installments?.find((x) => x.digest === b.reference) : undefined
    operate(context(d, u, 'en', 'cv', {}, '', role, 'trial'), {
      op: inst ? 'collectPart' : op,
      key,
      reason: 'testing',
      ...b,
      ...(inst ? { installment: inst.id, digest: b.reference, n: String(inst.amount) } : {}),
    })
  }
  const paid = () =>
    callback(d, {
      order: o.id,
      status: 'paid',
      amount: o.due,
      currency: o.currency,
      reference: id(),
      event: id(),
    })
  return { d, o, cmd, paid }
}
test('F31 | reserve one Black kit, rescan, insert, checks, restricted release and single expense', () => {
  const data = seed()
  row(data, 'points', u, { n: '1050' }, 'earned', Date.now() + day)
  const available = +data.cfg.black
  const { d, o, paid, cmd } = make({ wrap: 'black' }, k, data)
  assert.equal(+d.cfg.black, available - 1)
  paid()
  progress(d, o, 0, 'packing')
  assert.throws(() => progress(d, o, 0, 'courier'))
  const qc = { verified: 'yes', padded: 'yes', magnets: 'yes', sku: k, serial: 'TEST-0003' }
  assert.throws(() => cmd('blackQC', o.id, qc, 'marketing'))
  assert.throws(() => cmd('blackQC', o.id, { ...qc, sku: 'other' }))
  cmd('blackQC', o.id, qc, 'fulfillment')
  assert.throws(() => cmd('blackQC', o.id, qc))
  progress(d, o, 0, 'courier')
  progress(d, o, 0, 'delivered')
  assert.equal(balance(d).accounts.Packaging, o.packCost)
})
test('F48 | return to sender, failed handoff, prepaid vs COD, return expense and write-off', () => {
  for (const method of ['card', 'cod']) {
    const { d, o, paid, cmd } = make({ method })
    if (method === 'card') paid()
    const total = o.total
    for (const s of ['packing', 'courier']) progress(d, o, 0, s)
    for (const event of ['failed', 'returning', 'returned'])
      parcelEvent(d, o, { n: '0', event, reference: 'TRK001' }, 'staff')
    assert.equal(o.status, 'cancelled')
    assert.equal(o.total, 0)
    assert.equal(o.refunded, method === 'cod' ? 0 : total)
    assert.equal(d.variants[k].returned, 1)
    assert.deepEqual(drift(d), [])
    const incident = all(d.rows).find((r) => r.kind === 'failed delivery')!
    const values = { document: 'RMA-001', n: '7000' }
    assert.throws(() => cmd('returnCost', incident.id, values, 'marketing'))
    cmd('returnCost', incident.id, values, 'finance')
    assert.throws(() => cmd('returnCost', incident.id, values))
    cmd('inspection', k, { n: '1', writeOff: 'yes' }, 'warehouse')
    for (const x of all(d.jobs).filter((r) => r.kind === 'refund')) job(d, x.id, true)
    const b = balance(d)
    assert.equal(b.accounts.Quarantine, 0)
    assert.equal(b.accounts['Return expense'], 7000 + d.variants[k].cost)
    assert.equal(b.accounts.Packaging, o.packCost)
    assert(!b.accounts.Revenue && !b.accounts.Advances && !b.accounts['Refund payable'])
    assert.equal(b.check, 0)
  }
})
test('F48 | split undelivered first shipment, second delivered, no duplicate wrap or revenue', () => {
  const data = seed()
  add(data, u, 'C3-OS', 1)
  const { d, o, paid } = make({ plan: 'split' }, k, data)
  paid()
  for (const s of ['packing', 'courier']) progress(d, o, 0, s)
  for (const event of ['failed', 'returning', 'returned'])
    parcelEvent(d, o, { n: '0', event, reference: 'RETURN2' }, 'staff')
  for (const s of ['supplier', 'warehouse', 'inbound', 'arrived', 'packing', 'courier', 'delivered'])
    progress(d, o, 1, s)
  assert.equal(o.status, 'complete')
  assert.equal(o.total, o.paid - o.refunded)
  assert.equal(balance(d).accounts.Advances, 0)
  assert.equal(balance(d).accounts.Packaging, 2 * o.packCost!)
  assert.equal(balance(d).accounts.Revenue, -215000)
})
test('Warehouse | actual issue value, two purchase lots, return tax, inspection and next resale', () => {
  const data = seed(),
    v = data.variants[k]
  data.cfg.tax = '500'
  data.cfg.valuation = 'FIFO'
  v.available = 0
  receive(data, k, 1, 120001, 100, 200, 300, 'trial-1')
  receive(data, k, 1, 90002, 0, 0, 0, 'trial-2')
  const { d, o, paid, cmd } = make({}, k, data)
  paid()
  for (const st of ['packing', 'courier', 'delivered']) progress(d, o, 0, st)
  assert.equal(balance(d).accounts.COGS, 120601)
  receiveReturn(d, o, 0)
  assert.equal(o.refunded, o.lines[0].refund + o.tax)
  cmd('inspection', k, { n: '1' })
  assert.throws(() => cmd('inspection', k, { n: '1' }))
  for (const key of ['Quarantine', 'COGS', 'Tax payable']) assert.equal(balance(d).accounts[key], 0)
  assert.equal(o.returnState, 'inspected')
  assert.equal(issue(d, k, 1), 90002)
  assert.equal(issue(d, k, 1), 120601)
})
test('LYD bank | each instalment requires individual matched proof and finance review', () => {
  const data = seed()
  data.cfg.deposit = '40'
  const { o, d, cmd } = make({ method: 'bank', deposit: 'yes' }, 'C3-OS', data)
  proof(d, u, o.id, 'proof-1')
  cmd('verify', o.id, { reference: 'proof-1' }, 'finance')
  assert.equal(o.pay, 'deposit')
  assert.equal(o.paid, o.due)
  assert.throws(() => proof(d, u, o.id, 'proof-1'))
  assert.throws(() => proof(d, u, o.id, 'proof-2'))
  for (const stage of ['supplier', 'warehouse', 'inbound', 'arrived']) progress(d, o, 0, stage)
  proof(d, u, o.id, 'proof-2')
  assert.throws(() => cmd('verify', o.id, { reference: 'proof-1' }))
  cmd('verify', o.id, { reference: 'proof-2', reject: 'yes' })
  assert.equal(o.pay, 'deposit')
  proof(d, u, o.id, 'proof-3')
  assert.equal(o.paid, o.due)
  cmd('verify', o.id, { reference: 'proof-3' })
  assert.equal(o.paid, o.total)
  assert.equal(balance(d).accounts.Advances, -o.total)
  assert(!balance(d).accounts.Revenue)
})
test('F21 | held-out colloquial limits, translated teams, transpositions and runtime labels', () => {
  const d = seed(),
    p = get(d, u)
  const cases = [
    ['عندك كاب سماوي؟ blue مش اكتر من ٢٩٥', 'C9'],
    ['خمري pre order في حدود ٢٢٠', 'C3'],
    ['dad cap أسود ما يتجاوزش ٢٣٠', ''],
    ['لو فيه black سقف السعر ٢٥٠', 'C4'],
    ['نبي شبك chocolate توا', 'C5'],
    ['قياس ٥٨ navy مش فوق ٢٨٤', ''],
    ['C1-58 متوفر', 'C1'],
    ['نبي نبيتي فوق ٢١٠ دينار', 'C3'],
    ['كم عندك من البكت بين ١٨٠ و١٩٨', 'C7'],
    ['نبي يانكيز blue', ''],
    ['طاقية اسود ما تزيدش عن ٢٥٠', 'C4'],
    ['كاب فيتد مش فوق ٢٩٠', 'C1'],
  ]
  for (const [q, expected] of cases) assert.equal(search(d, p, { q })[0]?.model || '', expected, q)
  Object.assign(d.variants[k], { team: 'Mariners', brand: 'Testbrand', size: '6 7/8' })
  for (const q of ['navy Marniers', 'Testbrnad مقاس 6 7/8', 'Mariners C1-56'])
    assert.deepEqual(
      search(d, p, { q }).map((x) => x.id),
      [k],
    )
  assert.equal(search(d, p, { q: 'Mariners black' }).length, 0)
})
test('Store credit | explicit member election, full tender, redemption limit and reversal', async () => {
  const { wallet, elect } = await import('../src/credit.ts')
  const { cancel } = await import('../src/commerce.ts')
  const { d, o, cmd } = make({ method: 'bank' })
  get(d, u).member = true
  proof(d, u, o.id, 'bank-021')
  cmd('verify', o.id, { reference: 'bank-021' })
  cancel(d, o)
  const task = all(d.jobs).find((j) => j.kind === 'refund')!
  assert.throws(() => elect(d, 'someone-else', task.id))
  elect(d, u, task.id)
  assert.throws(() => elect(d, u, task.id))
  assert.equal(wallet(d, u, 'LYD'), o.paid)
  assert.equal(wallet(d, u, 'USD'), 0)
  const second = make({ method: 'credit' }, k, d).o
  assert.equal(second.paid, o.paid)
  assert.equal(second.status, 'confirmed')
  assert.equal(wallet(d, u, 'LYD'), 0)
  assert.throws(() => prices(d, { method: 'credit' }, [{ sku: k, qty: 1 }], u))
  cancel(d, second)
  assert.equal(wallet(d, u, 'LYD'), o.paid)
  assert.equal(balance(d).accounts['Store credit'], -o.paid)
  assert.equal(balance(d).check, 0)
})
test('CV | scanned sale idempotence, permission boundaries and finance count', () => {
  const { d, cmd } = make()
  const key = id(),
    values = { barcode: d.variants[k].barcode, n: '285000' }
  assert.throws(() => cmd('pos', key, values, 'partner'))
  cmd('pos', key, values)
  const shift = all(d.rows).find((x) => x.kind === 'shift')!
  assert.throws(() => cmd('pos', key, values))
  cmd('closeShift', shift.id, values, 'finance')
  assert.equal(shift.state, 'balanced')
  assert.throws(() => cmd('closeShift', shift.id, values, 'finance'))
})

test('Mixed order · two costs, landed foreign PO, bank deposit, discount, two shipments, tax, refund and settlement', async () => {
  const { reconcile, openStatement } = await import('../src/reconciliation.ts')
  const { payLiability } = await import('../src/shipping.ts')
  const { documents } = await import('../src/documents.ts')
  const data = seed(),
    pre = 'C3-OS'
  Object.assign(data.cfg, {
    authority: 'center',
    deposit: '40',
    shippingTiming: 'now',
    bankName: 'Trial',
    bankAccount: 'TEST',
    bankHolder: 'Example',
    tax: '750',
  })
  for (const v of all(data.variants)) v.publication = 'published'
  data.variants[k].available = 0
  data.variants[pre].available = 0
  data.routes.Tripoli.expense = 7000
  receive(data, k, 1, 120001, 100, 200, 300, 'A')
  receive(data, k, 1, 90002, 0, 0, 0, 'B')
  add(data, u, k, 2)
  const { d, o, cmd } = make(
    {
      city: 'Tripoli',
      plan: 'split',
      method: 'bank',
      readyMethod: 'bank',
      second: 'bank',
      coupon: 'PAIR',
      schedule: 'split',
    },
    pre,
    data,
  )
  assert.equal(o.parcels.length, 2)
  assert.equal(o.parcelDays[1], 17)
  assert.equal(o.shipping, 24000)
  assert.equal(o.discount, 39250)
  assert(o.tax > 0 && o.due < o.total)
  proof(d, u, o.id, 'partial-001')
  cmd('verify', o.id, { reference: 'partial-001' }, 'finance')
  assert.equal(o.pay, 'deposit')
  assert.equal(balance(d).accounts.Advances, -o.due)
  assert(!balance(d).accounts.Revenue)
  assert.match(documents(context(d, u, 'ar', 'order/' + o.id, {}, ''), o), /فاتورة/)
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
  assert.equal(balance(d).accounts.COGS, 210603)
  for (const stage of ['supplier', 'warehouse', 'inbound', 'arrived']) progress(d, o, 1, stage)
  assert.throws(() => progress(d, o, 1, 'packing'))
  const input = { currency: 'USD' as const, number: 'PO-TEST-01', fx: 5100 }
  const lot = receive(d, pre, 1, 1600, 1000, 3000, 400, 'C', 'Inbound', input)
  assert.equal(lot.data.purchase, '81600')
  assert.equal(lot.data.preallocated, '1')
  assert.equal(d.variants[pre].available, 0)
  assert.throws(() => receive(d, pre, 1, 1600, 0, 0, 0, 'D', 'Inbound', input))
  progress(d, o, 1, 'packing')
  assert.throws(() => progress(d, o, 1, 'courier'))
  proof(d, u, o.id, 'balance-002')
  cmd('verify', o.id, { reference: 'balance-002' }, 'finance')
  for (const stage of ['courier', 'delivered']) progress(d, o, 1, stage)
  assert.equal(balance(d).accounts.Advances, 0)
  assert.equal(balance(d).accounts.COGS, 296603)
  assert.equal(balance(d).accounts['Delivery expense'], 14000)
  reconcile(
    d,
    o,
    { kind: 'bank', currency: 'LYD', amount: String(o.paid), fee: '200', reference: 'MATCH-003' },
    'accountant',
  )
  assert.equal(openStatement(d, o).bankToMatch, 0)
  receiveReturn(d, o, 1)
  for (const refund of all(d.jobs).filter((x) => x.kind === 'refund')) job(d, refund.id, true)
  cmd('inspection', pre, { n: '1' })
  assert.equal(d.variants[pre].available, 1)
  for (const p of all(d.posts).filter((x) =>
    ['Carrier payable', 'Supplier payable', 'Freight payable'].includes(x.credit),
  )) {
    payLiability(d, { key: p.id, reference: id(), fx: '5200' }, 'accountant')
  }
  const summary = balance(d)
  for (const acct of [
    'Advances',
    'Quarantine',
    'Refund payable',
    'Supplier payable',
    'Freight payable',
    'Carrier payable',
  ])
    assert.equal(summary.accounts[acct], 0, acct)
  assert.equal(summary.accounts.FX, 1600)
  assert.equal(summary.accounts.COGS, 210603)
  assert.equal(summary.accounts.Inventory, 86000)
  assert.equal(summary.check, 0)
  assert.deepEqual(drift(d), [])
  assert.match(documents(context(d, u, 'en', 'order/' + o.id, {}, ''), o), /Credit note/)
})
