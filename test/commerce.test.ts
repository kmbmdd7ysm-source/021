import { verifyPart } from '../src/payments.ts'
import { reconcile } from '../src/reconciliation.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed, day, id, get, own, type Data } from '../src/model.ts'
import {
  add,
  prices,
  hold,
  callback,
  fingerprint,
  cancel,
  drift,
  expire,
  proof,
  progress,
  receiveReturn,
  points,
  settle,
  job,
  sign,
  signed,
  reverse,
  post,
} from '../src/commerce.ts'
import { store } from '../src/store.ts'
const u = 'client',
  s = 'C1-56'
function prepare(d: Data, method = 'card', city = 'Tripoli', user = u) {
  if (!get(d, user).bag.length) add(d, user, s, 1)
  const v = { key: id(), method, city, phone: '0911234567', address: 'TEST STREET', plan: 'split' }
  return { ...v, quote: fingerprint(prices(d, v, get(d, user).bag, user)) }
}
function order(d: Data, m = 'card') {
  return hold(d, u, prepare(d, m))
}
const paid = (o: { id: string; due: number }) => ({
  event: id(),
  reference: id(),
  order: o.id,
  amount: o.due,
  currency: 'LYD' as const,
  status: 'paid' as const,
})
test('F18 | serializable PostgreSQL last unit and cross-tenant isolation', async () => {
  const { db, tx } = await store()
  try {
    await tx((d) => {
      d.variants[s].available = 1
    })
    const res = await Promise.allSettled(
      ['A', 'B'].map((a) => tx((d) => hold(d, a, prepare(d, 'card', 'Tripoli', a)))),
    )
    assert.equal(res.filter((x) => x.status === 'fulfilled').length, 1)
    assert.deepEqual(await tx((d) => drift(d)), [])
    await assert.rejects(tx(() => 1, 'other'))
    await assert.rejects(db.query("insert into cv021.records values('other','order','1','{}')"))
    await tx((d) => {
      post(d, 'test', 'Cash', 'Equity', 50)
    })
    await assert.rejects(db.query('delete from cv021.postings'))
  } finally {
    await db.close()
  }
})
test('stale quote, unavailable size, COD zone, duplicate tab submission, secure ownership', () => {
  const d = seed(),
    v = prepare(d)
  d.variants[s].price.LYD++
  assert.throws(() => hold(d, u, v))
  d.variants[s].available = 0
  assert.throws(() => prepare(d))
  d.variants[s].available = 2
  assert.throws(() => prepare(d, 'cod', 'London'))
  const x = prepare(d),
    o = hold(d, u, x)
  assert.equal(hold(d, u, x).id, o.id)
  assert.throws(() => own(o, 'stranger'))
})
test('abandon, late signed event, duplicate and out-of-order reversal prevention', () => {
  const d = seed(),
    o = order(d),
    ev = paid(o)
  expire(d, o.expires)
  callback(d, ev)
  callback(d, ev)
  assert.equal(o.status, 'expired')
  assert.equal(Object.values(d.jobs).filter((r) => r.kind === 'refund').length, 1)
  assert.equal(get(d, u).bag.length, 1)
  const k = id() + id()
  signed('x', sign('x', k), k)
  assert.throws(() => signed('y', sign('x', k), k))
  const b = order(d),
    e = paid(b)
  callback(d, e)
  callback(d, { ...e, status: 'failed', reference: id(), event: id() })
  assert.equal(b.status, 'confirmed')
})
test('transfer review, rejected deposit, duplicate digest, cart preserved', () => {
  const d = seed()
  d.cfg.deposit = '50'
  add(d, u, 'C3-OS', 1)
  const v = { ...prepare(d, 'bank'), deposit: 'yes' }
  v.quote = fingerprint(prices(d, v, get(d, u).bag, u))
  const o = hold(d, u, v)
  proof(d, u, o.id, 'scan')
  assert.equal(o.pay, 'review')
  assert.ok(o.total > o.due)
  assert.throws(() => callback(d, { ...paid(o), status: 'failed' }))
  const first = o.installments![0]
  verifyPart(
    d,
    o,
    { installment: first.id, n: String(first.amount), reject: 'yes', digest: 'scan' },
    'finance',
  )
  assert.equal(first.status, 'failed')
  cancel(d, o)
  assert.equal(o.status, 'cancelled')
  const b = order(d, 'bank')
  assert.throws(() => proof(d, u, b.id, 'scan'))
})
test('F48 | split parcel, partial cancel, return exchange, F10 reversal, failed refund retry', () => {
  const d = seed()
  add(d, u, s, 1)
  add(d, u, 'C3-OS', 1)
  const o = order(d)
  callback(d, paid(o))
  assert.deepEqual(o.parcelDays, [2, 17])
  cancel(d, o, 1)
  for (const st of ['packing', 'courier', 'delivered']) progress(d, o, 0, st)
  assert.ok(points(d, u) > 0)
  receiveReturn(d, o, 0, true)
  assert.equal(points(d, u), 0)
  assert.equal(d.variants[s].returned, 1)
  assert.equal(d.variants[s].available, 4)
  const j = Object.values(d.jobs).find((r) => r.kind === 'refund')!
  job(d, j.id, false)
  job(d, j.id, true, Date.now() + day)
  assert.throws(() => job(d, j.id, true))
  assert.deepEqual(drift(d), [])
})
test('COD settlement and append-only corrections', () => {
  const d = seed(),
    o = order(d, 'cod')
  for (const st of ['packing', 'courier', 'delivered']) progress(d, o, 0, st)
  assert.throws(() => settle(d, o, 500))
  const cash = o.installments![0]
  verifyPart(d, o, { installment: cash.id, n: String(cash.amount), reference: id() }, 'finance')
  reconcile(
    d,
    o,
    { kind: 'cod', currency: o.currency, fee: '500', amount: String(cash.amount), reference: id() },
    'finance',
  )
  assert.ok(cash.settlement)
  assert.throws(() => settle(d, o))
  const p = post(d, 'misc', 'Expense', 'Cash', 5)!
  reverse(d, p.id)
  assert.throws(() => reverse(d, p.id))
})
