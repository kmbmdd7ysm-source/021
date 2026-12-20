// Temporary trial image, restricted to the single approved 021 preview.
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { edgeAdapter } from '../src/remote.ts'
import { hash, id, row, day } from '../src/model.ts'
import { sign } from '../src/commerce.ts'
const env = process.env
assert(!env.CV021_STAGE_URL && !env.DATABASE_URL && !env.TEST_LAB && !env.CV021_STRIPE_TEST_KEY)
assert.equal(
  hash(env.CV021_EDGE_URL),
  'a659617ac2b2625bad9633b2c214f2b49a558518173d3de174e212fbb4002067',
)
const scoped = edgeAdapter(env.CV021_EDGE_URL, env.CV021_STORE_KEY, true)
const legacy = edgeAdapter(env.CV021_EDGE_URL, env.CV021_STORE_KEY)
const owner = id()
const body = readFileSync('public/p/0.webp').toString('base64')
const expected = hash(body)
const key = await scoped.tx((d) => {
  assert.equal(d.cfg.preview, 'isolated')
  return row(d, 'private', owner, { body, role: 'service' }, 'private', Date.now() + day).id
})
let service
try {
  const stored = await scoped.tx((d) => d.rows[key]?.data)
  assert(!stored.body && stored.assetHash === expected)
  assert.equal(await legacy.tx((d) => hash(d.rows[key].data.body)), expected)
  console.log(
    'PASS · registered preview asset, metadata excludes bytes, recovery view reconstructs original bytes',
  )
  Object.assign(env, { NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'preview' })
  const app = (await import('../api/index.mjs')).default
  service = app.listen(0, '127.0.0.1')
  await once(service, 'listening')
  const host = 'http://127.0.0.1:' + service.address().port
  const read = (user) =>
    fetch(host + '/private/' + key, {
      headers: { cookie: 'cv021=' + user + '.' + sign(user, env.CV021_SESSION_SECRET) },
    })
  const outsider = await read(id())
  assert([400, 403, 404].includes(outsider.status))
  assert(!(outsider.headers.get('content-type') || '').includes('image'))
  const img = await read(owner)
  assert.equal(img.status, 200)
  assert.match(img.headers.get('cache-control'), /no-store/)
  assert.equal(hash(Buffer.from(await img.arrayBuffer()).toString('base64')), expected)
  await scoped.tx((d) => {
    assert.equal(d.rows[key].owner, owner)
    d.rows[key].until = Date.now() - 1
  })
  assert([400, 403, 404].includes((await read(owner)).status))
  console.log(
    'PASS · compiled loopback app and isolated Supabase, cross-owner refusal, matching owner image, no-store, expiry denial',
  )
} finally {
  service?.close()
  await scoped.tx((d) => {
    const r = d.rows[key]
    if (r) {
      assert.equal(r.owner, owner)
      assert.equal(r.kind, 'private')
      delete d.rows[key]
    }
  })
  assert.equal(await legacy.tx((d) => !!d.rows[key]), false)
  console.log('PASS · test asset and temporary metadata removed')
}
