import assert from 'node:assert/strict'
import { edgeAdapter } from '../src/remote.ts'
import { id, all, get } from '../src/model.ts'
import { add, hold, prices, fingerprint, cancel, drift } from '../src/commerce.ts'
const url = process.env.CV021_EDGE_URL,
  token = process.env.CV021_STORE_KEY
const { tx, authorized } = edgeAdapter(url, token)
await assert.rejects(() => edgeAdapter(url, '0'.repeat(72)).tx(() => 1), /403/)
await assert.rejects(() => tx(() => 1, 'foreign'))
assert(!(await authorized('missing', 'nobody', 'not-a-session', 'owner')))
const sku = 'C1-56'
const baseline = await tx((d) => {
  assert.equal(d.cfg.preview, 'isolated')
  return d.variants[sku].available
})
assert(baseline === 5)
const users = [id(), id()],
  keys = [id(), id()]
const reserve = (i) =>
  tx((d) => {
    const p = get(d, users[i])
    if (!p.bag.length) add(d, users[i], sku, baseline)
    const q = prices(d, { method: 'card' }, p.bag, users[i])
    return hold(d, users[i], {
      key: keys[i],
      method: 'card',
      quote: fingerprint(q),
      phone: '0911234567',
      address: 'Isolated Test',
    }).id
  })
console.log('PASS remote staging · incorrect bearer, foreign tenant and missing staff grant denied')
try {
  const results = await Promise.allSettled([reserve(0), reserve(1)])
  for (const res of results)
    if (res.status === 'rejected')
      assert.match(res.reason.message, /Unavailable|Size sold out|Quote changed/)
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1)
  const winner = results.findIndex((x) => x.status === 'fulfilled')
  const fresh = edgeAdapter(url, token)
  await fresh.tx((d) => {
    assert.equal(d.variants[sku].available, 0)
    assert.equal(d.variants[sku].held, baseline)
    assert.equal(all(d.orders).filter((o) => users.includes(o.owner)).length, 1)
    assert.equal(d.orders[results[winner].value].owner, users[winner])
    assert.deepEqual(drift(d), [])
    assert(
      all(d.events).some((e) => e.kind === 'inventory' && e.data.orders.includes(results[winner].value)),
    )
  })
  console.log(
    'PASS remote staging · two concurrent requests for all five units, one durable reservation, no stock drift across independent clients',
  )
} finally {
  await tx((d) => {
    for (const o of all(d.orders).filter((o) => users.includes(o.owner) && o.status === 'holding')) {
      cancel(d, o)
      o.channel = 'archived-test'
      o.address = ''
      o.phone = ''
    }
    for (const job of all(d.jobs))
      if (
        users.includes(job.owner) &&
        job.kind === 'notice' &&
        d.orders[job.data.order]?.channel === 'archived-test'
      )
        job.state = 'archived'
    for (const user of users) delete d.profiles[user]
  })
  assert.equal(await tx((d) => d.variants[sku].available), baseline)
  console.log(
    'PASS remote staging · disposable reservation cancelled, archived and redacted, available units restored',
  )
}
