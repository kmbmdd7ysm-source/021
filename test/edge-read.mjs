// Target-locked 021 preview. Exercises quotas without creating a customer or touching stock.
import assert from 'node:assert/strict'
import { edgeAdapter } from '../src/remote.ts'
import { catalog } from '../src/projection.ts'
import { id, hash } from '../src/model.ts'
const { CV021_EDGE_URL: url, CV021_STORE_KEY: key } = process.env
assert.equal(hash(url), 'a659617ac2b2625bad9633b2c214f2b49a558518173d3de174e212fbb4002067')
assert(!process.env.DATABASE_URL && !process.env.CV021_STAGE_URL && !process.env.TEST_LAB)
const a = edgeAdapter(url, key),
  b = edgeAdapter(url, key),
  user = id()
assert(await a.health())
await assert.rejects(edgeAdapter(url, '0'.repeat(72)).health(), /403/)
await assert.rejects(a.catalog('invalid'), /400/)
const sort = (r) => r.variants.sort((x, y) => x.id.localeCompare(y.id))
const data = sort(await a.catalog(user))
const same = await b.tx((d) => JSON.stringify(sort(catalog(d, user))) === JSON.stringify(data))
assert(same && data.length === 13)
assert(data.every((x) => Object.keys(x).sort().join(',') === 'available,id,media,mode,name,price,size'))
console.log(
  'PASS · restricted health and catalog, wrong credential and invalid subject denied, 13 public variant projections match the isolated transactional store',
)
const digest = hash(id())
const hits = []
for (let i = 0; i < 7; i++)
  hits.push(...(await Promise.all([a, b].map((x) => x.admit({ category: 'auth', digest })))))
assert.equal(hits.filter((n) => n === 0).length, 12)
assert.equal(hits.filter((n) => n > 0 && n <= 60).length, 2)
assert.equal(await a.admit({ category: 'auth', digest: hash(id()) }), 0)
await assert.rejects(a.admit({ category: 'auth', digest: 'bad' }), /400/)
console.log(
  'PASS · two independent Edge clients shared a single 12-request auth allowance, two retries bounded by 60 s, distinct bucket allowed, malformed bucket refused',
)
