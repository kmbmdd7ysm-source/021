import test from 'node:test'
import {
  seed,
  admin,
  user,
  checkout,
  ctx,
  get,
  token,
  id,
  ready,
  pre,
  day,
  row,
  all,
  assert,
} from './support.mjs'
import { roundedRatio } from '../../src/model.ts'
import {
  job,
  prices,
  refund,
  cancel,
  callback,
  proof,
  progress,
  receiveReturn,
  drift,
  post,
} from '../../src/commerce.ts'
import {
  verifyPart,
  alternatives,
  paymentStage,
  switchMethod,
  collectable,
  options,
} from '../../src/payments.ts'
import {
  estimate,
  breakdown,
  methodName,
  orderETA,
  historyPanel,
  myPayments,
  paymentFields,
} from '../../src/payment-view.ts'
import { reconcile, openStatement } from '../../src/reconciliation.ts'
import { storeCredit, elect, wallet, choice, balances } from '../../src/credit.ts'
import { documents, purchaseDoc } from '../../src/documents.ts'
import { failParcel, blackCheck, isolate, inspect } from '../../src/returns.ts'
import { receive } from '../../src/operations.ts'
import { locations, recount, pick, putBack } from '../../src/locations.ts'
import { addressPanel, book, payLiability } from '../../src/shipping.ts'

function legacy(d, method, items = [ready], terms = {}) {
  const o = checkout(d, items, { method, ...terms })
  delete o.installments
  delete o.schedule
  return o
}
const payment = (d, o, amount, status = 'paid', installment) =>
  callback(d, {
    order: o.id,
    amount,
    status,
    currency: o.currency,
    event: id(),
    reference: id(),
    installment,
  })
const statement = (d, o, kind, amount, installment) =>
  reconcile(
    d,
    o,
    { kind, amount: String(amount), fee: '1', reference: id(), currency: o.currency, installment },
    'clerk',
  )
function deliver(d, o) {
  const eta = o.parcels[0].eta
  assert.throws(() => progress(d, o, 0, 'delay'))
  progress(d, o, 0, 'delay', 'Weather')
  assert.equal(o.parcels[0].eta, eta + day)
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
  assert.equal(o.status, 'complete')
}
test('Legacy cash is reconciled once and return evidence is restricted to its owner or staff', () => {
  const d = seed(),
    o = legacy(d, 'cod')
  assert.equal(collectable(o, 0), o.total)
  assert.equal(openStatement(d, o).codToCollect, 0)
  deliver(d, o)
  assert.equal(openStatement(d, o).codToCollect, o.total)
  assert.throws(() => statement(d, o, 'invalid', o.total))
  assert.throws(() => statement(d, o, 'cod', o.total + 1))
  statement(d, o, 'cod', o.total)
  assert.equal(o.pay, 'settled')
  assert.equal(collectable(o, 0), 0)
  assert.throws(() => statement(d, o, 'cod', o.total))
  assert.throws(() => documents(ctx(d, 'order', {}, '', 'en', id()), o))
  assert.match(documents(ctx(d, 'order'), o), /Cash settlement/)
  delete o.lines[0].issuedLYD
  receiveReturn(d, o, 0)
  assert.equal(o.lines[0].phase, 'returned')
  assert.match(documents(ctx(d, 'order'), o), /Credit note/)
  inspect(d, ready, 1)
  assert.deepEqual(drift(d), [])
})
test('Old bank transfers require distinct evidence on both payments and recover from rejection', () => {
  const d = seed(),
    o = legacy(d, 'bank', [pre], { schedule: 'split', second: 'bank' })
  assert.ok(o.due < o.total && o.due > 0)
  const verify = (reference, reject = '') => admin(d, 'verify', o.id, { reference, reject }, 'finance')
  const ref = token()
  proof(d, user, o.id, ref)
  assert.equal(o.pay, 'review')
  assert.throws(() => verify(token()))
  verify(ref)
  assert.equal(o.pay, 'deposit')
  assert.equal(o.receipt, '')
  assert.throws(() => proof(d, user, o.id, ref))
  for (const reject of ['yes', '']) {
    const next = token()
    proof(d, user, o.id, next)
    verify(next, reject)
    assert.equal(o.pay, reject ? 'deposit' : 'paid')
  }
  assert.equal(openStatement(d, o).bankToMatch, o.total)
  statement(d, o, 'bank', o.total)
  assert.equal(openStatement(d, o).bankToMatch, 0)
  const declined = legacy(d, 'bank')
  const rejected = token()
  proof(d, user, declined.id, rejected)
  admin(d, 'verify', declined.id, { reference: rejected, reject: 'yes' })
  assert.equal(declined.status, 'cancelled')
})
test('Legacy provider notifications handle failures and unmatched money without increasing revenue', () => {
  const d = seed(),
    o = legacy(d, 'card')
  payment(d, o, 0, 'failed')
  assert.equal(o.status, 'cancelled')
  payment(d, o, o.total + 77)
  assert.ok(all(d.jobs).some((j) => j.kind === 'refund' && j.data.exception))
  assert.equal(o.paid, 0)
  const current = legacy(d, 'card')
  payment(d, current, current.due)
  deliver(d, current)
  statement(d, current, 'chargeback', 250)
  assert.equal(openStatement(d, current).chargebacks, 250)
  assert.throws(() => statement(d, current, 'chargeback', current.total))
  refund(d, current, 0)
  assert.equal(current.refunded, 0)
})
test('Settlement selects the right installment and chargebacks exclude prior returns', () => {
  for (const method of ['card', 'cod']) {
    const d = seed(),
      o = checkout(d, [ready, 'C1-56'], { method }),
      p = o.installments[0]
    if (method === 'card') payment(d, o, p.amount, 'paid', p.id)
    deliver(d, o)
    if (method === 'cod') {
      assert.throws(() => statement(d, o, 'cod', o.total, p.id))
      verifyPart(d, o, { installment: p.id, reference: id(), n: String(p.amount) }, 'clerk')
      assert.throws(() => statement(d, o, 'cod', o.total, id()))
      statement(d, o, 'cod', o.total, p.id)
      assert.equal(openStatement(d, o).codToCollect, 0)
    } else {
      receiveReturn(d, o, 0)
      assert.throws(() => statement(d, o, 'chargeback', o.paid))
      statement(d, o, 'chargeback', o.paid - o.refunded)
      assert.equal(openStatement(d, o).chargebacks, o.paid - o.refunded)
    }
  }
})
test('Refund choice tracks pending returns and separately posted wallet credits', () => {
  const d = seed(),
    o = legacy(d, 'bank', [ready, 'C1-56']),
    c = ctx(d, 'payments')
  get(d, user).member = true
  payment(d, o, o.due)
  refund(d, o, 120)
  refund(d, o, 250)
  const jobs = all(d.jobs).filter((j) => j.kind === 'refund')
  assert.equal(jobs.length, 2)
  assert.match(choice(c, o), /credit/)
  for (const j of jobs) {
    delete j.data.method
    assert.throws(() => elect(d, id(), j.id))
    assert.ok(choice(c, o).includes(j.id))
    elect(d, user, j.id)
    assert.throws(() => elect(d, user, j.id))
  }
  assert.equal(choice(c, o), '')
  assert.equal(wallet(d, user, 'LYD'), 370)
  assert.equal(o.pay, 'deposit')
  assert.match(balances(c), /Store credit/)
  assert.match(documents(c, o), /Store credit/)
  assert.match(paymentFields(c, d.routes.Tripoli, false, false), /value="credit"/)
  const other = legacy(d, 'bank', [ready, 'C1-56'])
  payment(d, other, other.total)
  cancel(d, other, 0)
  const task = all(d.jobs).find((j) => j.kind === 'refund' && j.data.order === other.id)
  elect(d, user, task.id)
  assert.equal(other.pay, 'paid')
})
test('Unavailable payment routes, mixed fulfillment and method history', () => {
  const d = seed(),
    r = d.routes.Tripoli
  assert.deepEqual(options(d, { ...r, active: false }, 'initial'), [])
  const def = checkout(d, [ready, pre], { method: 'bank', schedule: 'split', second: 'cod' })
  assert.ok(def.installments.some((p) => p.method === 'cod'))
  const ship = { allocation: { shipping: 1 }, when: 'delivery' }
  assert.equal(paymentStage(def, ship), 'balance')
  assert.equal(paymentStage({ ...def, schedule: { percent: 100 } }, ship), 'ready')
  cancel(d, def)
  const o = checkout(d, [ready, pre], {
    method: 'bank',
    schedule: 'split',
    second: 'bank',
    readyMethod: 'card',
  })
  const p = o.installments.find((x) => x.method === 'card')
  const c = ctx(d, 'payments')
  assert.match(historyPanel(c, o), /Test payment/)
  switchMethod(d, user, o, p.id, 'local')
  switchMethod(d, user, o, p.id, 'cod')
  assert.equal(o.status, 'holding')
  assert.equal(p.when, 'delivery')
  assert.match(historyPanel(c, o), /Method changed/)
  const initial = o.installments.find((x) => x.method === 'bank' && x.when === 'now')
  o.transfer = { bank: 'Local fixture', holder: 'Demo', account: 'sample' }
  assert.match(historyPanel(c, o), /Local fixture/)
  r.carrier = 'Other'
  assert.deepEqual(alternatives(d, o, initial), [])
  r.carrier = o.route.carrier
  proof(d, user, o.id, token(), initial.id)
  initial.reviewed = 'fixture'
  assert.match(historyPanel(c, o), /second approval/)
  assert.ok(myPayments(c).includes(def.id))
  for (const e of all(d.events)) if (e.kind === 'receipt') e.state = 'superseded'
  cancel(d, o)
  assert.ok(!initial.digest)
})
test('Payment controls reflect actual route and currency, including full-only and credit-only choices', () => {
  const d = seed(),
    local = d.routes.Tripoli,
    foreign = d.routes.London
  for (const deposit of ['yes', '']) {
    const c = ctx(d, 'bag', { deposit, unused: undefined })
    assert.match(paymentFields(c, foreign, true, false), /advance/)
    assert.ok(!('unused' in c.q))
  }
  d.cfg.methods = 'bank,card'
  assert.match(
    paymentFields(ctx(d, 'checkout', { schedule: 'full' }), local, true, false),
    /name="second"/,
  )
  assert.match(paymentFields(ctx(d, 'checkout'), local, true, true), /not enabled/)
  d.cfg.methods = ''
  assert.equal(paymentFields(ctx(d, 'checkout'), local, true, true), '')
  d.cfg.authority = 'center'
  assert.equal(paymentFields(ctx(d, 'bag'), foreign, true, false), '')
})
test('Saved delivery addresses cannot cross cities or accounts', () => {
  const d = seed()
  for (let i = 0; i < 2; i++) book(d, user, 'Tripoli', 'Sample & block', '0911234567')
  const list = all(d.rows).filter((x) => x.kind === 'delivery address')
  assert.equal(list.length, 1)
  const q = { addressId: list[0].id }
  const c = ctx(d, 'checkout', q)
  const panel = addressPanel(c, 'Tripoli')
  assert.match(panel.list, /Sample &amp; block/)
  assert.equal(panel.phone, '0911234567')
  assert.throws(() => addressPanel(c, 'Benghazi'))
  assert.throws(() => addressPanel(ctx(d, 'checkout', q, '', 'en', id()), 'Tripoli'))
})
test('PO evidence preserves historical lots, mixed invoice currencies and FX gains and losses', () => {
  const d = seed(),
    c = ctx(d, 'cv', {}, 'owner'),
    po = row(d, 'PO', '021', { supplier: 'Test & co', sku: ready, qty: '5', left: '1' })
  for (const currency of ['USD', 'LYD'])
    receive(d, ready, 2, 10000, 60, 20, 10, po.id, undefined, {
      currency,
      fx: 500,
      number: 'doc-' + currency,
    })
  row(d, 'lot', '021', { ref: po.id, sku: ready, remaining: '0', value: '0' })
  assert.throws(() => purchaseDoc(ctx(d, 'cv'), po.id))
  const doc = purchaseDoc(c, po.id)
  for (const s of ['Test &amp; co', 'doc-USD', 'doc-LYD', 'See original journal', 'Acquisition'])
    assert.ok(doc.includes(s), s)
  for (const fx of ['495', '505']) {
    const due = post(d, po.id, 'Inventory', 'Supplier payable', 5000, 'USD', 500)
    payLiability(d, { key: due.id, reference: id(), fx }, 'clerk')
    assert.ok(
      all(d.posts).some(
        (x) =>
          x.ref === po.id &&
          x.debit === (+fx > 500 ? 'FX' : 'Bank') &&
          x.credit === (+fx > 500 ? 'Bank' : 'FX'),
      ),
    )
  }
  assert.equal(roundedRatio(-5, 1, 2), -3)
})
test('Recount, primary bin depletion, tie-breaking and partial quarantine release preserve balances', () => {
  const d = seed(),
    v = d.variants[ready]
  recount(v, v.location, 0)
  recount(v, 'trial-bin', 3)
  assert.deepEqual(pick(v, 3), [{ place: 'trial-bin', qty: 3 }])
  putBack(v, 3)
  assert.deepEqual(locations(v), [{ place: v.location, qty: 3 }])
  const sample = row(d, 'sample', user)
  pick(v, 3)
  const a = isolate(d, id(), ready, 2, undefined, sample.id)
  const b = isolate(d, id(), ready, 1)
  b.at = a.at + 1
  inspect(d, ready, 1)
  assert.equal(a.data.qty, '1')
  assert.equal(v.returned, 2)
  b.at = a.at
  inspect(d, ready, 2)
  assert.equal(sample.state, 'released')
  assert.equal(v.returned, 0)
  for (let i = 0; i < 2; i++) receive(d, ready, 2, 9500, 0, 0, 0, id())
  for (const lot of all(d.rows).filter((x) => x.kind === 'lot')) {
    lot.at = 1
    delete lot.data.ordinal
  }
  pick(v, 1)
  const held = isolate(d, id(), ready, 1)
  inspect(d, ready, 1)
  assert.equal(held.state, 'released')
  v.held++
  assert.deepEqual(drift(d), [ready])
})

test('Legacy split delivery isolates a refused parcel and protects the remaining balance', () => {
  const d = seed(),
    o = legacy(d, 'bank', [ready, pre], { plan: 'split', schedule: 'split', second: 'bank' })
  delete o.packCost
  const units = o.lines.filter((l) => !l.pre)
  o.due = 1000
  payment(d, o, 1000)
  progress(d, o, 0, 'packing')
  progress(d, o, 0, 'courier')
  failParcel(d, o, units, 0, 'carrier', id())
  assert.equal(o.status, 'confirmed')
  assert.equal(o.pay, 'deposit')
  assert.equal(o.lines[0].undelivered, true)
  inspect(d, ready, 1)
  assert.deepEqual(drift(d), [])
})
test('Cancelling a received preorder restores the actual bin and only the unreceived quantity to inbound', () => {
  const d = seed(),
    v = d.variants[pre],
    start = v.incoming
  const o = checkout(d, [pre], { method: 'bank' })
  receive(d, pre, 1, 8500, 0, 0, 0, id(), 'incoming-fixture')
  assert.equal(o.lines[0].picks[0].place, 'incoming-fixture')
  cancel(d, o)
  assert.equal(v.incoming, start - 1)
  assert.ok(locations(v).some((b) => b.place === 'incoming-fixture' && b.qty === 1))
  assert.deepEqual(drift(d), [])
})
test('Legacy box reversals, credit redemption and warranty inspection use original costs', () => {
  const d = seed()
  delete d.cfg.cost_standard
  delete d.cfg.freeShipTier
  const stock = +d.cfg.standard
  const o = checkout(d, [ready, 'C1-56'], { wrap: 'box' })
  assert.equal(+d.cfg.standard, stock - 1)
  cancel(d, o)
  assert.equal(+d.cfg.standard, stock)
  get(d, user).member = true
  storeCredit(d, o, 1000000)
  const next = checkout(d, [ready, pre], { method: 'credit' })
  delete next.taxRate
  cancel(d, next, 0)
  assert.equal(next.pay, 'paid')
  cancel(d, next)
  assert.equal(wallet(d, user, 'LYD'), 1000000)
  const accessory = checkout(d, [pre], { method: 'credit' })
  assert.equal(accessory.status, 'confirmed')
})
test('Priority shipping and serialized black package quality control', () => {
  const d = seed()
  row(d, 'points', user, { n: '9999999' }, 'earned', Date.now() + day)
  Object.assign(d.cfg, { freeShipTier: '1', black: '2' })
  delete d.cfg.blackMargin
  delete d.cfg.perkMargin
  d.variants[ready].price.LYD = 500000
  const o = checkout(d, [ready], { wrap: 'black' })
  assert.equal(o.shipping, 0)
  progress(d, o, 0, 'packing')
  const qc = { serial: 'BOX-TEST', verified: 'yes', magnets: 'yes', padded: 'yes', sku: ready }
  blackCheck(d, o, qc, 'packer')
  assert.throws(() => blackCheck(d, o, { ...qc, serial: 'BOX-OTHER' }, 'packer'))
  progress(d, o, 0, 'courier')
  progress(d, o, 0, 'delivered')
  assert.ok(all(d.posts).some((x) => x.debit === 'Subsidy'))
})
test('Foreign orders preserve base currency on legacy returns and job outcomes', () => {
  const d = seed(),
    p = get(d, user)
  p.member = true
  p.attr = row(d, 'collab', '021', { sku: pre }, 'pending').id
  const o = checkout(d, [ready], { city: 'London', method: 'card', phone: '+442000000000' })
  assert.equal(o.attr, '')
  assert.equal(o.currency, 'USD')
  assert.equal(historyPanel(ctx(d, 'payments'), o), '')
  delete o.packCost
  delete o.route.expense
  p.bag = []
  payment(d, o, 0, 'pending')
  payment(d, o, o.due)
  deliver(d, o)
  delete o.lines[0].issuedLYD
  delete d.variants[ready].unitsSold
  receiveReturn(d, o, 0)
  const notice = all(d.jobs).find((j) => j.kind === 'notice')
  job(d, notice.id, true)
  assert.equal(notice.state, 'done')
  const late = legacy(d, 'bank')
  cancel(d, late)
  payment(d, late, 123)
  const task = all(d.jobs).find((j) => j.data.exception)
  job(d, task.id, true)
  assert.ok(all(d.posts).some((x) => x.credit === 'Suspense cash'))
})
test('Cash at booking, supplier dates and mixed billing summaries reflect route policy', () => {
  const d = seed(),
    r = d.routes.Tripoli,
    items = [{ sku: pre, qty: 1 }]
  Object.assign(d.cfg, { start: 'supplier', balanceWindow: 'packing' })
  assert.equal(methodName(ctx(d, 'bag'), 'unknown'), '')
  const cash = { method: 'cod', schedule: 'full', city: 'Tripoli' }
  const c = ctx(d, 'checkout', { ...cash })
  assert.match(estimate(c, r, true), /supplier confirmation/)
  assert.match(paymentFields(c, r, true, false), /Cash before confirmation/)
  assert.match(breakdown(c, prices(d, cash, items, user)), /Cash before confirmation/)
  const o = checkout(d, [pre], cash)
  assert.match(historyPanel(c, o), /Cash before confirmation/)
  assert.match(orderETA(c, o, 0), /supplier confirmation/)
  const first = o.installments[0]
  verifyPart(d, o, { installment: first.id, n: String(first.amount), reference: id() }, 'collector')
  assert.match(orderETA(c, o, 0), /supplier confirmation/)
  const split = {
    schedule: 'split',
    method: 'bank',
    readyMethod: 'card',
    second: 'bank',
    city: 'Tripoli',
  }
  assert.match(paymentFields(ctx(d, 'checkout', { ...split }), r, true, true), /packing starts/)
  const quote = prices(d, split, [...items, { sku: ready, qty: 1 }], user)
  assert.match(breakdown(c, quote), /Remaining merchandise/)
  const failed = checkout(d, [ready], { method: 'card' })
  payment(d, failed, failed.due, 'failed', failed.installments[0].id)
  assert.match(historyPanel(c, failed), /Unsuccessful/)
  assert.ok(myPayments(c).includes(o.id))
  d.cfg.fullPayment = 'off'
  assert.doesNotMatch(paymentFields(ctx(d, 'checkout'), r, true, false), /value="full"/)
})
