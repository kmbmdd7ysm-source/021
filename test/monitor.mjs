import assert from 'node:assert/strict'
import { seed, day, id, row, get } from '../src/model.ts'
import { add, prices, hold, fingerprint } from '../src/commerce.ts'
import { maintain, observe } from '../tools/monitor.mjs'
const d = seed(),
  u = id(),
  sku = 'C1-56'
assert.throws(() => maintain(d, Date.now()))
d.cfg.preview = 'isolated'
add(d, u, sku, 1)
const o = hold(d, u, {
  key: id(),
  phone: '0911234567',
  address: 'sample address',
  quote: fingerprint(prices(d, {}, get(d, u).bag, u)),
})
assert.equal(observe(d, o.expires + 1).signals.overdueHolds, 1)
maintain(d, o.expires + 1)
assert.equal(o.status, 'expired')
const original = d.variants[sku].available
maintain(d, o.expires + 2)
assert.equal(d.variants[sku].available, original)
const now = Date.now()
row(d, 'provider', u, { order: o.id, reference: id() }, 'failed', 0, 'events', now)
row(d, 'refund', u, { order: o.id }, 'failed', 0, 'jobs', now - 2 * day)
const report = observe(d, now + 1)
assert(
  report.alert &&
    report.signals.overdueRefunds &&
    report.signals.failedJobs &&
    report.signals.failedPayments24h,
)
assert(!JSON.stringify(report).includes(u) && !JSON.stringify(report).includes(o.id))
console.log(
  'PASS · scheduled maintenance guard, expiration, idempotent rerun, late refund, failed payment, no customer or order keys in counters.',
)
