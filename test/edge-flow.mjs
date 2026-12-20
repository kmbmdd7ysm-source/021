import {createHash as previewOriginHash} from 'node:crypto'
const previewTarget = value => previewOriginHash('sha256').update(value || '').digest('hex')
// Compiled preview entry, loopback origin, isolated Supabase only. No real provider calls.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { edgeAdapter } from '../src/remote.ts'
import { all } from '../src/model.ts'
import { cancel, drift } from '../src/commerce.ts'
const env = process.env
assert.equal(previewTarget(env.CV021_EDGE_URL), 'a659617ac2b2625bad9633b2c214f2b49a558518173d3de174e212fbb4002067')
assert(!env.CV021_STAGE_URL && !env.DATABASE_URL && !env.CV021_STRIPE_TEST_KEY && !env.TEST_LAB)
const { tx } = edgeAdapter(env.CV021_EDGE_URL, env.CV021_STORE_KEY)
const sku = 'C1-58'
const available = await tx((d) => {
  assert.equal(d.cfg.preview, 'isolated')
  return d.variants[sku].available
})
assert(available > 0)
Object.assign(env, { NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'preview' })
const app = (await import('../api/index.mjs')).default
const service = app.listen(0, '127.0.0.1')
await once(service, 'listening')
const origin = 'http://127.0.0.1:' + service.address().port
let cookie = '',
  user = ''
const field = (text, key) => text.match(new RegExp('name="' + key + '" value="([^"]+)"'))?.[1]
async function send(path, form, status = form ? 303 : 200) {
  const r = await fetch(origin + path, {
    redirect: 'manual',
    headers: { cookie },
    ...(form ? { method: 'POST', body: new URLSearchParams(form) } : {}),
  })
  const session = r.headers.getSetCookie().find((v) => v.startsWith('cv021='))
  if (session) {
    assert(/HttpOnly/.test(session) && /Secure/.test(session) && /SameSite=Lax/.test(session))
    cookie = session.split(';')[0]
    user = cookie.slice(6).split('.')[0]
  }
  assert.equal(r.status, status, 'Request ' + path.split('/').slice(0, 3).join('/'))
  return status === 303 ? r.headers.get('location') : r.text()
}
try {
  const product = await send('/ar/product/' + sku)
  const csrf = field(product, 'csrf')
  assert(csrf && user)
  await send('/ar/do/add', { csrf, sku })
  const html = await send('/ar/checkout?city=Tripoli&method=card')
  const body = {
    key: field(html, 'key'),
    csrf,
    quote: field(html, 'quote'),
    method: 'card',
    city: 'Tripoli',
    address: 'TRIAL LOCATION',
    phone: '0911234567',
    confirmed: 'yes',
  }
  assert(body.key && body.quote)
  const [a, b] = await Promise.all([send('/ar/do/hold', body), send('/ar/do/hold', body)])
  assert(a === b && a.startsWith('/ar/order/'))
  const order = a.split('/').at(-1)
  await tx((d) => {
    assert.equal(all(d.orders).filter((o) => o.owner === user).length, 1)
    assert.equal(d.variants[sku].available, available - 1)
    assert.equal(d.orders[order].status, 'holding')
  })
  assert.equal(JSON.parse(await send('/api/v1/orders/' + order)).status, 'holding')
  await send('/en/do/cancel', { csrf, order })
  assert.equal(JSON.parse(await send('/api/v1/orders/' + order)).status, 'cancelled')
  console.log(
    'PASS · loopback compiled Vercel entry → Supabase preview. Secure cookie, Arabic checkout, concurrent double-submit, one hold, API read, English cancellation. No external charge.',
  )
} finally {
  service.close()
  if (user)
    await tx((d) => {
      for (const o of all(d.orders).filter((o) => o.owner === user)) {
        if (o.status === 'holding') cancel(d, o)
        assert.equal(o.status, 'cancelled')
        o.channel = 'archived-test'
        o.phone = ''
        o.address = ''
      }
      for (const j of all(d.jobs).filter((j) => j.owner === user && j.kind === 'notice'))
        j.state = 'archived'
      delete d.profiles[user]
    })
  await tx((d) => {
    assert.equal(d.variants[sku].available, available)
    assert.deepEqual(drift(d), [])
  })
  console.log(
    'PASS · synthetic order archived and redacted, fixture profile removed, inventory restored. Hosted HTTP POST was not exercised.',
  )
}
