import test from 'node:test'
import assert from 'node:assert/strict'
import {
  all,
  day,
  get,
  id,
  seed,
  type Data,
  type Dict,
  type Installment,
  type Order,
} from '../src/model.ts'
import {
  prices,
  add,
  callback,
  hold,
  fingerprint,
  progress,
  cancel,
  job,
  drift,
  receiveReturn,
  proof,
  expire,
} from '../src/commerce.ts'
import { options, collectable, outstanding, switchMethod, methods } from '../src/payments.ts'
import { reconcile, openStatement } from '../src/reconciliation.ts'
import { context } from '../src/ui.ts'
import { operate } from '../src/office.ts'
import { myPayments } from '../src/payment-view.ts'
import { store } from '../src/store.ts'
import { balance } from '../src/operations.ts'
const u = id(),
  ready = 'C1-58',
  pre = 'C3-OS'
const terms = { method: 'bank', second: 'cod', schedule: 'split', readyMethod: 'cod' }
function create(d: Data, values: Dict<string> = terms, items = [pre]) {
  for (const sku of items) add(d, u, sku, 1)
  const v = {
    ...values,
    phone: '0911234567',
    address: 'test street',
    key: id(),
    quote: fingerprint(prices(d, values, get(d, u).bag, u)),
  }
  const o = hold(d, u, v)
  assert.equal(hold(d, u, v).id, o.id)
  return o
}
function collect(d: Data, o: Order, p: Installment, extra: Dict<string> = {}, role = 'finance') {
  const c = context(d, u, 'ar', 'cv', {}, '', role, 'staff-' + role)
  operate(c, {
    op: 'collectPart',
    reason: 'receipt test',
    key: o.id,
    n: String(p.amount),
    installment: p.id,
    reference: id(),
    digest: p.digest || '',
    ...extra,
  })
}
function event(o: Order, p: Installment) {
  return {
    event: id(),
    order: o.id,
    amount: p.amount,
    currency: o.currency,
    status: 'paid' as const,
    reference: id(),
    installment: p.id,
    revision: p.revision,
    method: p.method,
  }
}
function arrive(d: Data, o: Order, i = 0) {
  for (const stage of ['supplier', 'warehouse', 'inbound', 'arrived', 'packing'])
    progress(d, o, i, stage)
}
test('A–D · exact LYD, destinations, shipping switch and independent full payment', () => {
  const d = seed(),
    r = { sku: ready, qty: 1 },
    a = { sku: pre, qty: 1 }
  for (const [items, v, want] of [
    [[r], { method: 'cod' }, [297000, 0, 297000]],
    [[a], terms, [227000, 107500, 119500]],
    [[r, a], { ...terms, plan: 'split' }, [524000, 107500, 297000, 119500]],
    [[r, a], terms, [512000, 107500, 404500]],
    [[r, a], { schedule: 'full', method: 'local', readyMethod: 'card' }, [512000, 512000, 0]],
    [[a], { ...terms, city: 'Ghat' }, [235000, 107500, 127500]],
  ] as const) {
    const q = prices(d, v, [...items], u)
    const amounts = q.parcelDays.map((_, i) =>
      q
        .schedule!.parts.filter((p) => p.when === 'delivery' && p.parcel === i)
        .reduce((n, p) => n + p.amount, 0),
    )
    assert.deepEqual([q.total, q.due, ...amounts], want)
    assert.equal(q.due + amounts.reduce((n, x) => n + x, 0), q.total)
  }
  for (const r of all(d.routes).filter((r) => r.currency === 'LYD'))
    assert.deepEqual(options(d, r, 'ready'), methods)
  assert.throws(() => prices(d, { method: 'local', city: 'London' }, [a], u))
  d.cfg.cashInstructions = ''
  assert.throws(() => prices(d, { ...terms, method: 'cod' }, [a], u))
  d.cfg.cashCarriers = 'Other'
  assert.ok(!options(d, d.routes.Tripoli, 'ready').includes('cod'))
})
test('All 16 combinations · arrival gate, cleared advances and independent settlements', () => {
  for (const method of methods)
    for (const second of methods) {
      const d = seed(),
        o = create(d, { ...terms, method, second }),
        [first, last] = o.installments!
      const pay = (p: Installment) => {
        if (p.method === 'bank') proof(d, u, o.id, id(), p.id)
        if (['bank', 'cod'].includes(p.method)) collect(d, o, p)
        else {
          const ev = event(o, p)
          callback(d, ev)
          callback(d, ev)
          callback(d, { ...ev, event: id() })
        }
      }
      assert.equal(o.status, 'holding')
      assert.equal(o.paid, 0)
      pay(first)
      assert.equal(o.paid, 107500)
      assert.equal(o.status, 'confirmed')
      assert.equal(balance(d).accounts.Advances, -107500)
      assert.ok(!balance(d).accounts.Revenue)
      assert.throws(() => switchMethod(d, u, o, first.id, 'bank'))
      arrive(d, o)
      if (second !== 'cod') {
        assert.throws(() => progress(d, o, 0, 'courier'))
        pay(last)
      }
      progress(d, o, 0, 'courier')
      assert.equal(collectable(o, 0), second === 'cod' ? 119500 : 0)
      progress(d, o, 0, 'delivered')
      if (second === 'cod') {
        assert.equal(balance(d).accounts['COD receivable'], 119500)
        assert.equal(openStatement(d, o).codToCollect, 0)
        pay(last)
        assert.throws(() => collect(d, o, last))
        const remittance = {
          kind: 'cod',
          amount: '119500',
          currency: 'LYD',
          fee: '500',
          reference: id(),
        }
        reconcile(d, o, remittance, 'finance')
        assert.throws(() => reconcile(d, o, remittance, 'finance'))
        assert.equal(balance(d).accounts['Carrier cash'], 0)
      }
      assert.equal(o.paid, o.total)
      assert.equal(outstanding(o), 0)
      assert.equal(balance(d).accounts.Advances, 0)
      assert.equal(balance(d).accounts.Revenue, -215000)
      assert.deepEqual(drift(d), [])
      assert.equal(
        o.installments!.every((p) => p.confirmed && p.reference && p.receipt),
        true,
      )
    }
})
test('Cash collection requires staff authorization, unique reference, exact amount and verified time', () => {
  const d = seed(),
    o = create(d, { ...terms, method: 'cod' }),
    [a, b] = o.installments!
  assert.throws(() => collect(d, o, a, {}, 'marketing'))
  assert.throws(() => collect(d, o, a, { n: '107501' }))
  assert.throws(() => collect(d, o, b))
  assert.equal(d.variants[pre].held, 1)
  d.cfg.days = '50'
  d.cfg.deposit = '25'
  collect(d, o, a)
  assert.equal(o.parcels[0].eta, a.confirmed! + 17 * day)
  assert.equal(a.staff, 'staff-finance')
  assert.equal(d.variants[pre].allocated, 1)
  assert.equal(o.schedule?.percent, 50)
  assert.ok(all(d.audit).length)
  arrive(d, o)
  progress(d, o, 0, 'courier')
  assert.throws(() => collect(d, o, b, { reference: a.reference! }))
  collect(d, o, b)
  assert.equal(collectable(o, 0), 0)
  progress(d, o, 0, 'delivered')
  assert.equal(balance(d).accounts.Advances, 0)
  assert.equal(o.paid, 227000)
})
test('Mixed discount, quantity and millidinar rounding · partial cancellation refunds deposit only', () => {
  const d = seed()
  d.variants[pre].price.LYD = 215001
  const o = create(d, { ...terms, coupon: 'PAIR', method: 'card', plan: 'split' }, [
    ready,
    pre,
    pre,
    pre,
  ])
  const deposit = o.installments![0]
  assert.equal(deposit.amount, Math.ceil(o.lines[1].refund / 2))
  callback(d, event(o, deposit))
  cancel(d, o, 1)
  assert.equal(o.total, o.lines[0].refund + 12000)
  assert.equal(o.refunded, deposit.amount)
  assert.equal(deposit.refunds.length, 1)
  assert.equal(outstanding(o), o.total)
  assert.equal(d.variants[pre].incoming, 10)
  const task = deposit.refunds[0].job
  job(d, task, true)
  assert.throws(() => job(d, task, true))
  assert.equal(balance(d).accounts.Advances, 0)
  assert.equal(balance(d).accounts.Processor, 0)
  assert.deepEqual(drift(d), [])
})
test('Mixed split fulfillment · payment failure, retry, ownership, changed balance method and returns', () => {
  const d = seed(),
    o = create(d, { ...terms, method: 'card', plan: 'split' }, [ready, pre])
  const [first, stock, last] = o.installments!
  const ev = event(o, first)
  callback(d, { ...ev, status: 'failed' })
  assert.equal(first.status, 'failed')
  assert.equal(o.paid, 0)
  callback(d, event(o, first))
  assert.throws(() => switchMethod(d, 'other', o, last.id, 'local'))
  switchMethod(d, u, o, last.id, 'local')
  assert.throws(() => proof(d, u, o.id, id(), last.id))
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
  collect(d, o, stock)
  arrive(d, o, 1)
  callback(d, event(o, last))
  for (const stage of ['courier', 'delivered']) progress(d, o, 1, stage)
  assert.equal(o.paid, 524000)
  receiveReturn(d, o, 1)
  assert.equal(o.refunded, 215000)
  assert.equal(outstanding(o), 0)
  assert.equal(first.refunds[0].amount, 107500)
  assert.equal(last.refunds[0].amount, 107500)
  assert.equal(myPayments(context(d, 'other', 'en', 'payments', {}, '')), '')
  assert.match(myPayments(context(d, u, 'ar', 'payments', {}, '')), /إيصال/)
  assert.deepEqual(drift(d), [])
})
test('Center Vision records · bank validation, rollback, persistence, expiry, no live card adapter', async () => {
  const { db, tx } = await store()
  try {
    const key = await tx((d) => {
      Object.assign(d.cfg, {
        authority: 'center',
        bankName: 'Test',
        bankAccount: 'Test',
        bankHolder: 'Test',
      })
      d.variants[pre].publication = 'published'
      assert.deepEqual(options(d, d.routes.Tripoli, 'initial'), ['bank', 'cod'])
      const o = create(d),
        p = o.installments![0]
      proof(d, u, o.id, 'proof-a', p.id)
      return o.id
    })
    await assert.rejects(
      tx((d) => {
        const o = d.orders[key]
        collect(d, o, o.installments![0], { digest: 'forged' })
      }),
    )
    await tx((d) => {
      const o = d.orders[key],
        p = o.installments![0]
      assert.equal(o.paid, 0)
      assert.equal(p.status, 'review')
      collect(d, o, p, { reject: 'yes' })
      assert.throws(() => proof(d, u, key, 'proof-a', p.id))
      proof(d, u, key, 'proof-b', p.id)
      collect(d, o, p)
    })
    await tx((d) => {
      const o = d.orders[key]
      assert.equal(o.paid, 107500)
      assert.equal(o.installments![0].status, 'paid')
      assert.equal(openStatement(d, o).bankToMatch, 107500)
      assert.equal(all(d.posts).length, 1)
      assert.equal(all(d.audit).length, 2)
      assert.throws(() => collect(d, o, o.installments![0]))
      cancel(d, o)
      assert.equal(o.refunded, 107500)
      const fresh = create(d, { ...terms, method: 'cod' })
      expire(d, fresh.expires + 1)
      assert.equal(fresh.status, 'expired')
      assert.equal(fresh.paid, 0)
      assert.equal(d.variants[pre].incoming, 10)
    })
  } finally {
    await db.close()
  }
})

test('Optional dual review, supplier start, packing window, shipping upfront and pending re-selection', () => {
  const d = seed()
  Object.assign(d.cfg, {
    bankChecks: 'dual',
    depositChecks: 'dual',
    start: 'supplier',
    shippingTiming: 'now',
    balanceWindow: 'packing',
  })
  const o = create(d, { ...terms, second: 'local' })
  const [a, b] = o.installments!
  assert.equal(a.amount, 119500)
  assert.equal(b.amount, 107500)
  proof(d, u, o.id, 'proof', a.id)
  collect(d, o, a, { reference: 'BANK-RECEIPT' })
  assert.equal(o.status, 'holding')
  assert.equal(o.paid, 0)
  assert.throws(() => collect(d, o, a, { reference: 'BANK-RECEIPT' }))
  assert.throws(() => switchMethod(d, u, o, a.id, 'cod'))
  collect(d, o, a, { reference: 'BANK-RECEIPT' }, 'owner')
  assert.equal(o.status, 'confirmed')
  assert.equal(o.parcels[0].eta, 0)
  const at = Date.now()
  progress(d, o, 0, 'supplier', '', at)
  assert.equal(o.parcels[0].eta, at + 17 * day)
  for (const stage of ['warehouse', 'inbound', 'arrived']) progress(d, o, 0, stage)
  switchMethod(d, u, o, b.id, 'bank')
  assert.throws(() => proof(d, u, o.id, 'early', b.id))
  progress(d, o, 0, 'packing')
  proof(d, u, o.id, 'late', b.id)
  collect(d, o, b, { reference: 'BALANCE-TRANSFER' })
  assert.equal(outstanding(o), 107500)
  collect(d, o, b, { reference: 'BALANCE-TRANSFER' }, 'owner')
  assert.equal(outstanding(o), 0)
  const other = create(d, { method: 'card' }, [ready])
  switchMethod(d, u, other, other.installments![0].id, 'cod')
  assert.equal(other.status, 'confirmed')
  assert.equal(collectable(other, 0), 297000)
  assert.equal(other.paid, 0)
})
test('Discounted multiple pre-orders allocate each millidinar and reverse only the chosen line', () => {
  const d = seed()
  const variant = d.variants['C2-OS']
  Object.assign(variant, { mode: 'pre', incoming: 4, available: 0 })
  variant.price.LYD = 235003
  d.cfg.tax = '725'
  const o = create(d, { ...terms, method: 'cod', coupon: 'PAIR' }, [pre, variant.id])
  const [a, b] = o.installments!
  assert.equal(a.amount - o.tax, Math.ceil((o.total - o.shipping - o.tax) / 2))
  collect(d, o, a)
  const portion = a.allocation['1'],
    priorTax = o.tax
  cancel(d, o, 1)
  assert.equal(o.refunded, portion + priorTax - o.tax)
  assert.equal(o.total, o.paid - o.refunded + b.amount)
  assert.equal(variant.incoming, 4)
  cancel(d, o, 0)
  assert.equal(o.refunded, o.paid)
  assert.equal(o.total, 0)
  assert.equal(outstanding(o), 0)
  assert.equal(balance(d).accounts.Advances, 0)
  assert.deepEqual(drift(d), [])
})
test('Independent delivery charges · pay ready merchandise upfront and switch unpaid choices', () => {
  const d = seed(),
    o = create(d, { ...terms, plan: 'split', method: 'local', readyMethod: 'card' }, [ready, pre])
  assert.equal(o.due, 392500)
  assert.equal(o.installments!.length, 4)
  const [stock, deposit, first, second] = o.installments!
  callback(d, event(o, stock))
  assert.equal(o.status, 'holding')
  assert.equal(d.variants[ready].held, 1)
  callback(d, event(o, deposit))
  assert.equal(o.status, 'confirmed')
  assert.equal(first.amount, 12000)
  assert.equal(second.amount, 119500)
  assert.equal(collectable(o, 0), 12000)
  assert.equal(collectable(o, 1), 119500)
  switchMethod(d, u, o, second.id, 'bank')
  assert.equal(collectable(o, 1), 0)
  assert.equal(outstanding(o), 131500)
  assert.equal(stock.method, 'card')
  assert.equal(deposit.method, 'local')
})
test('Combined shipment · cancelled preorder restores ready ETA and refunds the exact deposit', () => {
  const d = seed(),
    o = create(d, { ...terms, method: 'cod' }, [pre, ready])
  collect(d, o, o.installments![0])
  cancel(d, o, 0)
  assert.deepEqual(o.parcelDays, [2])
  assert.equal(o.refunded, 107500)
  assert.equal(o.total, 297000)
  assert.equal(outstanding(o), 297000)
  for (const step of ['packing', 'courier', 'delivered']) progress(d, o, 0, step)
  assert.equal(balance(d).accounts.Advances, 0)
  assert.equal(balance(d).accounts['COD receivable'], 297000)
})

test('Expiry supersedes an unapproved receipt and releases its reservation exactly once', () => {
  const d = seed()
  d.cfg.bankChecks = 'dual'
  const o = create(d),
    p = o.installments![0]
  const reference = id(),
    digest = id()
  proof(d, u, o.id, digest, p.id)
  collect(d, o, p, { reference })
  assert.equal(p.reviewed?.reference, reference)
  expire(d, o.expires)
  expire(d, o.expires + 1)
  assert.equal(o.status, 'expired')
  assert.equal(p.status, 'cancelled')
  assert.equal(p.reviewed, undefined)
  assert.equal(p.digest, undefined)
  assert.equal(outstanding(o), 0)
  assert.throws(() => collect(d, o, p, { reference, digest, n: '107500' }, 'owner'))
  assert.equal(all(d.events).filter((e) => e.state === 'superseded').length, 1)
  assert.equal(all(d.posts).length, 0)
  assert.equal(d.variants[pre].incoming, 10)
  assert.deepEqual(drift(d), [])
  const next = create(d)
  assert.throws(() => proof(d, u, next.id, digest, next.installments![0].id))
})

test('Center payment controls restrict method changes and retain the agreed cash collection terms', () => {
  const d = seed()
  Object.assign(d.cfg, {
    authority: 'center',
    deposit: '0',
    bankName: 'Test',
    bankAccount: 'Test',
    bankHolder: 'Test',
    methods: 'bank,cod',
    cashMode: 'off',
  })
  d.variants[pre].publication = 'published'
  const configure = (key: string, value: string, role = 'owner') =>
    operate(context(d, u, 'en', 'cv', {}, '', role, 'test-' + role), {
      op: 'config',
      reason: 'Review payment policy',
      key,
      value,
    })
  assert.throws(() => configure('cashMode', 'point', 'finance'))
  assert.throws(() => configure('methods', 'card,local'))
  assert.throws(() => configure('deposit', '100'))
  const o = create(d),
    [deposit, remainder] = o.installments!
  assert.equal(o.due, 107500)
  assert.throws(() => switchMethod(d, u, o, deposit.id, 'cod'))
  configure('cashMode', 'point')
  configure('cashInstructions', 'Test counter')
  configure('cashCities', 'Tripoli')
  configure('cashCarriers', d.routes.Tripoli.carrier)
  switchMethod(d, u, o, deposit.id, 'cod')
  configure('cashInstructions', 'New counter')
  assert.equal(o.schedule?.collection, 'Test counter')
  assert.equal(o.schedule?.cashMode, 'point')
  collect(d, o, deposit)
  configure('balanceMethods', 'cod')
  assert.throws(() => switchMethod(d, u, o, remainder.id, 'bank'))
  configure('balanceMethods', 'bank,cod')
  switchMethod(d, u, o, remainder.id, 'bank')
  assert.equal(o.transfer?.account, 'Test')
  assert.equal(collectable(o, 0), 0)
  assert.equal(outstanding(o), 119500)
  assert.equal(balance(d).accounts.Cash, 107500)
  assert.equal(balance(d).check, 0)
})

test('A refunded cash deposit survives a failed payout without duplicating the reversal', () => {
  const d = seed(),
    o = create(d, { ...terms, method: 'cod', plan: 'split' }, [ready, pre])
  const deposit = o.installments![0]
  collect(d, o, deposit)
  cancel(d, o, 1)
  const [refund] = deposit.refunds
  assert.equal(refund.amount, 107500)
  assert.equal(o.shipping, 12000)
  assert.equal(outstanding(o), 297000)
  cancel(d, o)
  assert.equal(o.refunded, deposit.amount)
  assert.equal(deposit.refunds.length, 1)
  assert.equal(d.variants[ready].available, 5)
  assert.equal(d.variants[pre].incoming, 10)
  job(d, refund.job, false)
  const retry = d.jobs[refund.job].until
  assert.throws(() => job(d, refund.job, true, retry - 1))
  assert.equal(balance(d).accounts['Refund payable'], -107500)
  job(d, refund.job, true, retry)
  assert.throws(() => job(d, refund.job, true, retry + 1))
  assert.equal(balance(d).accounts['Refund payable'], 0)
  assert.equal(balance(d).accounts.Advances, 0)
  assert.equal(balance(d).check, 0)
  assert.deepEqual(drift(d), [])
})
