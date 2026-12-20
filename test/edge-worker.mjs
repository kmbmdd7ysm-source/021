// One anonymous reservation in the authorized 021 preview. No direct worker invocation.
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { edgeAdapter } from '../src/remote.ts'
import { all, id, row, get, hash } from '../src/model.ts'
import { add, prices, hold, fingerprint, cancel, drift } from '../src/commerce.ts'
const { CV021_EDGE_URL: url, CV021_STORE_KEY: token } = process.env
assert.equal(hash(url), 'a659617ac2b2625bad9633b2c214f2b49a558518173d3de174e212fbb4002067')
assert(!process.env.CV021_STAGE_URL && !process.env.DATABASE_URL && !process.env.TEST_LAB)
const service = url + '/functions/v1/cv021-maintain'
const send = (headers) => fetch(service, { method: 'POST', headers, body: '{}', redirect: 'error' })
assert.equal((await send({})).status, 401)
assert.equal((await send({ 'x-021-tick': '0'.repeat(64) })).status, 403)
console.log('PASS · caller without a dispatch key refused, false key refused')
if (process.argv[2] === 'guard') process.exit(0)
assert.equal(process.argv[2], 'trial')
const { tx } = edgeAdapter(url, token, true)
const buyer = id(),
  sku = 'C1-60'
const { key, record, initial, wrap } = await tx((d) => {
  assert.equal(d.cfg.preview, 'isolated')
  const variant = d.variants[sku]
  const initial = variant.available
  const wrap = d.cfg.standard
  assert(initial > 0 && variant.held === 0)
  add(d, buyer, sku, 1)
  const o = hold(d, buyer, {
    key: id(),
    phone: '0911234567',
    address: 'Sandbox',
    quote: fingerprint(prices(d, {}, get(d, buyer).bag, buyer)),
  })
  o.expires = Date.now() + 7000
  const r = row(d, 'search', buyer, { q: 'expiry test' }, 'miss', o.expires)
  assert.equal(variant.held, 1)
  return { key: o.id, record: r.id, initial, wrap }
})
try {
  console.log('Isolated trial hold and expiring search stored. Waiting for the native scheduler.')
  const start = Date.now()
  let ok = false
  for (const delay of [23000, 24000, 27000, 32000]) {
    await wait(delay)
    ok = await tx((d) => {
      const o = d.orders[key]
      assert.equal(o.owner, buyer)
      if (o.status === 'holding') return false
      assert.equal(o.status, 'expired')
      assert.equal(d.variants[sku].available, initial)
      assert.equal(d.variants[sku].held, 0)
      assert.equal(d.cfg.standard, wrap)
      assert.deepEqual(drift(d), [])
      assert(!d.rows[record])
      return true
    })
    if (ok) break
  }
  assert(ok, 'Expired records still present after the worker window')
  console.log(
    'PASS · automatic expiry and retention observed within',
    Math.ceil((Date.now() - start) / 1000),
    'seconds, inventory and packaging restored, no drift',
  )
} finally {
  await tx((d) => {
    const o = d.orders[key]
    assert.equal(o.owner, buyer)
    if (o.status === 'holding') cancel(d, o)
    o.phone = o.address = ''
    o.channel = 'archived-test'
    for (const j of all(d.jobs))
      if (j.owner === buyer && j.data.order === o.id && j.kind === 'notice') j.state = 'archived'
    if (d.rows[record]?.owner === buyer) delete d.rows[record]
    delete d.profiles[buyer]
  })
  assert.equal(await tx((d) => d.variants[sku].available), initial)
  console.log('PASS · trial order redacted, drafts archived, temporary profile removed')
}
