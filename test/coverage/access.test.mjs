import test from 'node:test'
import { readFileSync } from 'node:fs'
import {
  assert,
  hosted,
  loopback,
  client,
  shop,
  service,
  staffSession,
  token,
  seed,
  all,
  id,
  get,
  row,
  day,
  ready,
  pre,
  checkout,
  user,
  clearEnv,
} from './support.mjs'
import { sign, progress, cancel, callback } from '../../src/commerce.ts'
import { hash } from '../../src/model.ts'
const endpoint = '/api/v1/'
async function fixture(t, mode) {
  hosted(mode)
  const { default: app } = await import('../../src/server.ts?test=' + mode)
  const url = await loopback(app, t)
  const d = seed(),
    state = { allow: true, ready: true, retry: 0, revision: 1 }
  Object.assign(d.cfg, {
    authority: 'center',
    searchIndex: 'on',
    methods: 'bank,cod',
    bankAccount: 'trial',
    bankHolder: 'Trial',
    bankName: 'Test',
  })
  for (const v of all(d.variants)) v.publication = 'published'
  const calls = []
  t.mock.method(globalThis, 'fetch', async (target, opts) => {
    assert.equal(target, service + endpoint + 'cv021/operations')
    const p = JSON.parse(opts.body)
    assert.equal(p.tenant, '021')
    const [at, nonce, proof] = opts.headers['x-021-proof'].split('.')
    assert.equal(
      proof,
      sign('cv021/v1.' + at + '.' + nonce + '.' + opts.body, process.env.CV021_SERVICE_SECRET),
    )
    calls.push(p.action)
    switch (p.action) {
      case 'admit':
        if (state.retry === -1) throw Error('offline')
        return Response.json({ retry: state.retry })
      case 'health':
        if (state.ready === null) throw Error('offline')
        return Response.json({ ok: state.ready, mode: mode === 'live' ? 'live' : 'prelaunch' })
      case 'grant':
        return Response.json({ ok: state.allow && p.grant === 'trial' && p.sid === 'sid' })
      case 'asset':
        return Response.json({ asset: state.body })
      case 'apply':
        assert.equal(p.version, String(state.revision++))
        for (const { kind, id, body } of p.updates) d[kind][id] = body
        for (const { kind, id } of p.deletes) delete d[kind][id]
        return Response.json({ ok: true })
      case 'catalog':
      case 'order':
      case 'read':
      case 'browse': {
        const cells = []
        for (const [kind, items] of Object.entries(d))
          for (const [id, body] of Object.entries(items)) {
            if (p.action === 'order' && (kind !== 'orders' || id !== p.id || body.owner !== p.subject))
              continue
            if (
              ['catalog', 'browse'].includes(p.action) &&
              !['cfg', 'routes', 'variants'].includes(kind)
            )
              continue
            cells.push({ kind, id, body })
          }
        return Response.json({ version: String(state.revision), cells })
      }
      default:
        throw Error('unexpected service request')
    }
  })
  const as = (role, sub = 'fixture', expiry) =>
    client(url, shop, role ? staffSession(id(), role, sub, expiry) : {})
  return { d, state, as, url, calls }
}
test('Prelaunch authorization, revoked grant, cookie clearance, signed preview and storage outages', async (t) => {
  const { as, state, calls } = await fixture(t, 'browse')
  const anon = as()
  await anon.request('/', 302)
  await anon.request('/en/cv/', 303)
  await anon.request('/en/shop', 403, undefined, { 'x-cv-brand-id': 'other' })
  const before = calls.length
  const bad = as('owner')
  bad.cookies.cv021grant = 'invalid.' + '0'.repeat(64)
  await bad.request('/en/cv/products.json', 404)
  assert.equal(calls.length, before)
  const expired = as('owner', 'old', Date.now() - 1000)
  await expired.request('/en/cv/products.json', 404)
  assert.equal(expired.cookies.cv021grant, undefined)
  const owner = as('owner')
  const r = await owner.request('/en/shop')
  assert.match(r.s, /data-office|\/do\/|\/product\//)
  const products = await owner.request('/en/cv/products.json')
  assert.match(products.res.headers.get('content-disposition'), /021-products/)
  const role = as('finance')
  await role.request('/en/cv/products.json', 400)
  assert.match((await as('partner').request('/ar/shop')).s, /class="launch"/)
  state.allow = false
  await owner.request('/en/cv/products.json', 404)
  assert.equal(owner.cookies.cv021staff, undefined)
  assert.equal(owner.cookies.cv021grant, undefined)
  state.retry = 12
  assert.equal((await anon.request(endpoint + 'health', 429)).res.headers.get('retry-after'), '12')
  state.retry = -1
  assert.equal((await anon.request(endpoint + 'health', 503)).res.headers.get('retry-after'), '10')
  state.retry = 0
  for (const x of [false, null, true]) {
    state.ready = x
    assert.equal((await anon.request(endpoint + 'health', x ? 200 : 503)).json().ready, !!x)
  }
  await anon.open('/en/product/C1-58')
  await anon.post('join')
  assert.ok((await anon.request('/en/account/export.json')).json().profile.member)
  await anon.post('logout')
  assert.equal(anon.cookies['__Host-021-browse'], undefined)
})
test('Isolated production router checks ownership of orders, receipts, shipping documents and media', async (t) => {
  const { as, state, d, url } = await fixture(t, 'live')
  const buyer = client(url, shop, staffSession(user, 'finance'))
  delete buyer.cookies.cv021staff
  delete buyer.cookies.cv021grant
  const outsider = as()
  const ship = as('fulfillment')
  const v = d.variants[ready],
    o = checkout(d, [ready], { remember: 'yes' })
  o.parcels[0].tracking = 'tracking-test'
  row(d, 'dispatch', '021', { order: o.id, parcel: '0', driver: 'driver-test' }, 'assigned')
  const orderUrl = endpoint + 'orders/' + o.id
  await outsider.request(orderUrl, 400)
  const view = (await buyer.request(orderUrl)).json()
  assert.equal(view.total, 297000)
  assert.equal(view.parcels[0].tracking, 'tracking-test')
  assert.ok(!JSON.stringify(view).includes(o.phone))
  for (const lang of ['ar', 'en']) {
    const path = '/' + lang + '/cv/label/' + o.id + '/0'
    await outsider.request(path, 400)
    await as('finance').request(path, 400)
    const label = await ship.request(path)
    assert.match(label.s, /COD/)
    assert.match(label.s, /driver-test/)
    assert.ok(label.s.includes(o.phone))
  }
  const exp = (await buyer.request('/en/account/export.json')).json()
  assert.equal(exp.orders.length, 1)
  assert.equal(exp.addresses.length, 1)
  assert.equal((await outsider.request('/ar/account/export.json')).json().orders.length, 0)
  const media = readFileSync('public/p/0.webp')
  state.body = media.toString('base64')
  const asset = row(
    d,
    'private',
    user,
    { role: 'finance', assetHash: hash(state.body) },
    'private',
    Date.now() + day,
  )
  const privateUrl = '/private/' + asset.id
  for (const role of [buyer, as('owner'), as('finance')])
    assert.ok((await role.request(privateUrl)).bytes.equals(media))
  await outsider.request(privateUrl, 400)
  await as('marketing').request(privateUrl, 400)
  asset.data.quote = 'yes'
  await as('purchasing').request(privateUrl)
  const sub = row(
    d,
    'submission',
    user,
    { media: asset.id, confirmed: 'yes', license: 'approved', rights: 'yes', sku: ready },
    'approved',
    Date.now() + day,
  )
  const link = '/community/' + sub.link
  assert.ok((await outsider.request(link)).bytes.equals(media))
  sub.data.rights = ''
  await outsider.request(link, 400)
  sub.data.rights = 'yes'
  asset.until = Date.now() - 1
  await outsider.request(link, 400)
  await buyer.request(privateUrl, 400)
  const photo = row(d, 'catalog image', user, { sku: ready, assetHash: hash(state.body) }, 'approved')
  const picture = '/catalog/' + photo.link
  await outsider.request(picture, 400)
  v.media = [picture]
  assert.ok((await outsider.request(picture)).bytes.equals(media))
  const qr = row(d, 'passport', user, { sku: ready }, 'owned', Date.now() + day)
  const tag = row(d, 'tag', 'fixture', { pass: qr.id }, 'active', Date.now() + day)
  assert.equal(
    (await buyer.request('/tap/' + tag.link, 303, undefined, { 'accept-language': 'ar' })).url,
    '/ar/passport/' + qr.link,
  )
  const mark = row(d, 'partner', 'fixture', {}, 'approved', Date.now() + day)
  for (const [kind, code, roles] of [
    ['tag', tag.link, ['warehouse', 'owner']],
    ['partner', mark.link, ['owner', 'marketing', 'partner']],
  ]) {
    const path = '/code/' + kind + '/' + code
    for (const role of roles)
      assert.equal((await as(role).request(path)).res.headers.get('content-type'), 'image/png')
    await as('partner', 'elsewhere').request(path, 400)
    await outsider.request(path, 400)
  }
  assert.match((await buyer.request('/qr/' + qr.link)).res.headers.get('content-type'), /png/)
  assert.ok((await buyer.request('/robots.txt')).s.includes(shop))
  assert.match((await buyer.request('/sitemap.xml')).s, /\/en\/shop/)
  assert.ok((await buyer.request(endpoint + 'catalog')).json().variants.length > 0)
  await buyer.request('/en/shop')
  d.cfg.displayMode = 'maintenance'
  for (const lang of ['en', 'ar'])
    assert.equal((await buyer.request('/' + lang + '/shop', 503)).res.headers.get('retry-after'), '900')
  d.cfg.displayMode = 'coming'
  assert.match((await buyer.request('/en/shop')).s, /Coming soon/)
})
test('Protected preview origin, closed commerce and signed selections never call storage', async (t) => {
  clearEnv()
  Object.assign(process.env, {
    VERCEL: '1',
    VERCEL_ENV: 'preview',
    VERCEL_GIT_COMMIT_REF: 'refine/021-storefront',
    CV021_SESSION_SECRET: token(),
    CV021_HOOK_SECRET: token(),
    CV021_EDGE_URL: 'https://' + 'a'.repeat(20) + '.supabase.co',
    CV021_STORE_KEY: token(),
  })
  const app = (await import('../../src/server.ts?test=preview')).default
  const url = await loopback(app, t),
    c = client(url, url.replace('http:', 'https:'))
  t.mock.method(globalThis, 'fetch', async () => {
    throw Error('no upstream')
  })
  await c.request('/', 302)
  assert.match((await c.request('/robots.txt')).s, /Disallow/)
  assert.equal((await c.request(endpoint + 'health')).json().commerce, false)
  await c.request('/en/cv', 404)
  await c.open('/en/product/C1-58')
  await c.post('add', { sku: ready }, 403, { origin: shop })
  await c.post('add', { sku: ready })
  await c.post('hold', {}, 404)
  await c.post('compare', { sku: ready })
  await c.post('compare', { sku: ready })
  await c.post('like', { sku: ready })
  await c.post('like', { sku: ready })
  await c.post('later', { sku: ready })
  await c.post('restore-item', { sku: ready })
  await c.post('prefer-size', { sku: ready })
  await c.post('gift-bag', { sku: 'C2-OS', wrap: 'gift' }, 400)
  await c.post('gift-bag', { sku: 'C2-OS', wrap: 'gift', save: 'yes' })
  await c.post('restore-item', { sku: ready, remove: 'yes' })
  await c.post('bag', { sku: 'C2-OS', n: '-1' })
  await c.post('add', { sku: ready, photo: 'invalid' }, 400)
  await c.post('like', { sku: 'missing' }, 400, {}, 'ar')
  assert.equal(globalThis.fetch.mock.calls.length, 0)
})
