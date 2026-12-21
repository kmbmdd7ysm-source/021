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
async function fixture(t, mode, external) {
  hosted(mode)
  if (external) Object.assign(process.env, external.env)
  const { default: app } = await import('../../src/server.ts?test=' + mode + '-' + id())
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
    if (external && target !== service + endpoint + 'cv021/operations')
      return external.request(target, opts)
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
  assert.equal((await anon.request(endpoint + 'catalog')).json().commerce, false)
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
  const packed = row(d, 'packing', user, { assetHash: hash(state.body) }, 'published', Date.now() + day)
  await outsider.request('/private/' + packed.id, 400)
  const packUrl = '/private/' + packed.id
  assert.ok((await buyer.request(packUrl)).bytes.equals(media))
  packed.state = 'pending'
  await buyer.request(packUrl, 400)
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
  for (const lang of ['en', 'ar']) {
    const invalid = await c.request('/' + lang + '/order/021-stale', 400)
    assert.match(invalid.s, /Link expired|الرابط منتهي/)
  }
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
  await c.post('prefer-size', { sku: pre })
  await c.post('gift-bag', { sku: 'C2-OS', wrap: 'gift' }, 400)
  await c.post('gift-bag', { sku: 'C2-OS', wrap: 'gift', save: 'yes' })
  await c.post('restore-item', { sku: ready, remove: 'yes' })
  await c.post('bag', { sku: 'C2-OS', n: '-1' })
  await c.post('add', { sku: ready, photo: 'invalid' }, 400)
  await c.post('like', { sku: 'missing' }, 400, {}, 'ar')
  assert.equal(globalThis.fetch.mock.calls.length, 0)
})

test('Gift label uses the accepted recipient city, carrier and contact until expiry', async (t) => {
  const { d, as } = await fixture(t, 'live')
  const sender = checkout(d, [ready], { wrap: 'gift', method: 'bank' })
  callback(d, {
    order: sender.id,
    currency: sender.currency,
    amount: sender.due,
    event: id(),
    reference: id(),
    status: 'paid',
  })
  const buyer = id(),
    ship = as('fulfillment')
  const label = (lang) => '/' + lang + '/cv/label/' + sender.id + '/0'
  await ship.request(label('en'), 400)
  const destination = d.routes.Benghazi
  destination.carrier = 'Recipient courier'
  destination.rate = sender.shipping
  const { issueGift, claim } = await import('../../src/discovery.ts')
  const link = issueGift(d, user, sender.id, 'Trial')
  claim(d, buyer, {
    code: link.link,
    sku: ready,
    city: destination.city,
    phone: '0910000000',
    address: 'Recipient street',
  })
  const info = all(d.rows).find((x) => x.kind === 'recipient')
  for (const lang of ['en', 'ar']) {
    const body = (await ship.request(label(lang))).s
    assert.ok(body.includes('Recipient street'))
    assert.ok(!body.includes(sender.phone) && !body.includes(sender.address))
    assert.ok(
      body.includes(lang === 'ar' ? destination.ar : destination.city),
      'wrong recipient city on ' + lang + ' label',
    )
    assert.ok(body.includes('Recipient courier'), 'wrong carrier')
  }
  destination.carrier = 'Replacement carrier'
  assert.ok((await ship.request(label('en'))).s.includes('Recipient courier'))
  delete d.routes.Benghazi
  await ship.request(label('en'), 400)
  d.routes.Benghazi = destination
  info.until = Date.now() - 1
  await ship.request(label('ar'), 400)
})

test('Signed office handoff consumes a nonce, removes an expired one, and checks the current grant', async (t) => {
  const { d, as, state } = await fixture(t, 'prelaunch')
  const c = as()
  d.cfg['used-expired'] = '1'
  d.cfg['used-active'] = String(Date.now() + day)
  await c.request('/en/cv/', 303)
  await c.request('/en/cv', 303)
  const start = await c.request('/en/cv/start', 303)
  const challenge = new URL(start.url).searchParams.get('challenge')
  await c.open('/ar/cv/finish')
  await c.post('ticket', { ticket: 'bad' }, 400, {}, 'ar')
  await c.open('/en/cv/finish')
  const key = process.env.CV021_BRIDGE_SECRET
  const ticket = (fields) => {
    const raw = Buffer.from(
      JSON.stringify({
        tenant: '021',
        exp: Date.now() + 30000,
        role: 'owner',
        grant: 'trial',
        sid: 'sid',
        nonce: 'sample',
        sub: 'staff',
        challenge,
        ...fields,
      }),
    ).toString('base64url')
    return { ticket: raw + '.' + sign(raw, key) }
  }
  for (const fields of [
    { tenant: 'other' },
    { exp: 0 },
    { challenge: 'wrong' },
    { grant: 'absent' },
    { role: 'unrecognized' },
  ])
    await c.post('ticket', ticket(fields), 400)
  const approved = ticket({})
  const cookie = c.cookies.cv021challenge
  await c.post('ticket', approved)
  assert.equal(d.cfg['used-expired'], undefined)
  assert.ok(d.cfg['used-active'])
  assert.ok(c.cookies.cv021grant)
  assert.match((await c.request('/en/cv')).s, /data-office/)
  c.cookies.cv021challenge = cookie
  await c.post('ticket', approved, 400)
  await c.post('cv', { op: 'pos' }, 400)
  await c.post('cv', { op: 'stripeRefund' }, 400)
  const tag = row(d, 'tag', 'staff', {}, 'active', Date.now() + day)
  assert.equal((await c.request('/code/tag/' + tag.link)).res.headers.get('content-type'), 'image/png')
  const asset = readFileSync('public/p/0.webp')
  state.body = asset.toString('base64')
  const pic = row(d, 'catalog image', user, { sku: ready, assetHash: hash(state.body) }, 'approved')
  const path = '/catalog/' + pic.link
  d.variants[ready].media = [path]
  assert.ok((await c.request(path)).bytes.equals(asset))
  const guest = as()
  await guest.request(path, 404)
  state.allow = false
  await c.request(path, 404)
})
test('Live shop renders scoped campaign entry and clears a missing staff grant', async (t) => {
  const { as, d } = await fixture(t, 'live')
  const staff = as('owner')
  delete staff.cookies.cv021grant
  await staff.request('/en/cv/products.json', 400)
  assert.ok(!staff.cookies.cv021staff)
  const guest = as()
  assert.equal((await guest.request('/api/v1/health')).json().mode, 'live')
  await guest.request('/api/v1/catalog', 200, undefined, { 'x-cv-brand-id': '021' })
  const promo = row(d, 'collab', 'trial', { slug: 'sample-summer' }, 'approved', Date.now() + day)
  await guest.request('/en/shop?src=sample-summer')
  const exported = (await guest.request('/en/account/export.json')).json()
  assert.equal(exported.profile.attr, promo.id)
  await guest.request('/ar/cv')
  delete process.env.CV021_ADMIN_ORIGIN
  assert.match((await guest.request('/en/cv')).s, /preview is private/)
  const pass = row(d, 'passport', user, { sku: ready }, 'owned', Date.now() + day)
  const tag = row(d, 'tag', user, { pass: pass.id }, 'active', Date.now() + day)
  const dest = await guest.request('/tap/' + tag.link, 303, undefined, { 'accept-language': 'de' })
  assert.equal(dest.url, '/en/passport/' + pass.link)
})

test('Missing edge keys block preview bootstrap before any outgoing request', async (t) => {
  clearEnv()
  Object.assign(process.env, {
    VERCEL: '1',
    VERCEL_ENV: 'preview',
    CV021_EDGE_URL: 'https://' + 'a'.repeat(20) + '.supabase.co',
    CV021_SESSION_SECRET: token(),
    CV021_HOOK_SECRET: token(),
  })
  const requests = t.mock.method(globalThis, 'fetch', async () => {
    throw Error('outside request')
  })
  await assert.rejects(import('../../src/server.ts?missing-key'), /Unavailable/)
  assert.equal(requests.mock.callCount(), 0)
})
test('An addressless local socket fails closed before calling the connected gateway', async (t) => {
  const { request } = await import('node:http')
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { once } = await import('node:events')
  const { join } = await import('node:path')
  hosted('live')
  const app = (await import('../../src/server.ts?local-socket')).default
  const dir = mkdtempSync(join(tmpdir(), '021-socket-'))
  const socketPath = join(dir, 'trial.sock')
  let server = app.listen(socketPath)
  t.after(() => {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })
  let destination = { socketPath }
  try {
    await once(server, 'listening')
  } catch (error) {
    if (error.code !== 'EPERM') throw error
    // On hosts without local domain sockets exercise the same missing-address path over loopback.
    server = app.listen(0, '127.0.0.1')
    server.prependListener('connection', (socket) =>
      Object.defineProperty(socket, 'remoteAddress', { value: undefined }),
    )
    await once(server, 'listening')
    destination = { hostname: '127.0.0.1', port: server.address().port }
  }
  const diagnostics = t.mock.method(console, 'error', () => {})
  const gateway = t.mock.method(globalThis, 'fetch', async () => {
    throw Error('no upstream')
  })
  const res = await new Promise((resolve, reject) =>
    request({ ...destination, path: '/api/v1/health' }, resolve).on('error', reject).end(),
  )
  res.resume()
  assert.equal(res.statusCode, 503)
  assert.equal(gateway.mock.callCount(), 0)
  assert.equal(diagnostics.mock.calls[0].arguments[0].code, 'ERR_ERL_UNDEFINED_IP_ADDRESS')
})

test('Operational catalog persists accounts, locks commercial writes and never borrows demo inventory', async (t) => {
  const { approvedCatalog } = await import('../../tools/operational-catalog.mjs')
  const { edition, publishedPhoto } = await import('../../src/gallery.ts')
  const { applyCollection } = await import('../../src/collection.ts')
  const { d, as, calls, url } = await fixture(t, 'catalog')
  const source = seed()
  applyCollection(source)
  d.variants = Object.fromEntries(approvedCatalog().map((v) => [v.id, v]))
  d.cfg.gallery = edition
  d.cfg.methods = ''
  d.cfg.fx = '0'
  d.routes = {}
  const c = as(),
    visitor = as()
  const health = (await c.request('/api/v1/health')).json()
  assert.ok(health.accounts && health.connected && !health.commerce)
  const cat = (await c.request('/api/v1/catalog')).json()
  assert.equal(cat.variants.length, 174)
  assert.equal(new Set(cat.variants.flatMap((v) => v.media)).size, 343)
  for (const v of cat.variants) {
    const original = source.variants[v.id]
    assert.deepEqual(v.price, original.price)
    assert.deepEqual(v.media.map(publishedPhoto), original.media)
    assert.equal(v.available, 0)
    assert.equal(d.variants[v.id].incoming, 0)
  }
  for (const lang of ['ar', 'en']) {
    const home = (await c.request('/' + lang + '/')).s
    assert.match(home, /data-hero-link/)
    assert.doesNotMatch(home, /data-browse-only/)
    for (const path of [
      'shop',
      'product/C1-58',
      'edit',
      'collections',
      'discover',
      'mirror',
      'account',
      'policies',
      'shipping',
      'returns',
      'support',
      'bag',
      'payment',
      'privacy',
      'reservation',
      'sale',
      'cookies',
    ]) {
      const html = (await c.request('/' + lang + '/' + path)).s
      assert.ok(html.includes('<main'), path)
      assert.doesNotMatch(html, /data-preview-only|NaN|undefined\.webp/)
    }
  }
  const username = 'fixture-' + id().slice(0, 10).toLowerCase(),
    password = token()
  await c.open()
  await c.post('like', { sku: ready, back: 'https://outside.invalid' }, 400)
  assert.equal(
    all(d.profiles).some((p) => p.likes.includes(ready)),
    false,
  )
  await c.post('like', { sku: ready, back: 'shop?q=cap' })
  await c.post('add', { sku: ready }, 400)
  await c.post('hold', { confirmed: 'yes' }, 404)
  await c.post('register-account', { username, password })
  const first = c.cookies.cv021
  assert.match(first, /^member-/)
  assert.match((await c.request('/en/cv/start')).s, /Sign out of your customer account/)
  assert.equal(Object.keys(d.orders).length, 0)
  await c.open()
  await c.post('settings', {
    language: 'ar',
    currency: 'USD',
    name: 'Buyer',
    phone: '0911234567',
    address: 'Fixture address',
  })
  await c.post('save-address', { city: 'Tripoli', address: 'Fixture lane', phone: '0911234567' })
  const backup = (await c.post('backup', {}, 200)).s.match(/<code>([\w-]{48})<\/code>/)[1]
  await c.post('logout')
  const stale = client(url, shop, { cv021: first })
  assert.equal((await stale.request('/en/account/export.json')).json().profile, null)
  await visitor.open()
  await visitor.post('register-account', { username, password: token() }, 400)
  await visitor.post('login', { username, password: token() }, 400)
  assert.doesNotMatch((await visitor.request('/en/account/export.json')).s, /Fixture lane|Buyer/)
  const other = as()
  await other.open()
  assert.equal((await other.post('login', { username, password })).url, '/ar/account')
  await other.open()
  const view = await other.request('/ar/account/export.json')
  assert.deepEqual(view.json().profile.likes, [ready])
  assert.equal(view.json().profile.name, 'Buyer')
  assert.equal(view.json().addresses[0].address, 'Fixture lane')
  assert.doesNotMatch(view.s, /passwordHash|salt|digest/)
  await other.post('case', {
    kind: 'support',
    request: 'question',
    text: 'What size should I choose?',
    confirmed: 'yes',
  })
  const support = all(d.rows).find((x) => x.kind === 'support')
  assert.ok(support)
  const staff = as('service')
  await staff.open('/en/cv?tab=queue')
  await staff.post('cv', {
    op: 'service',
    key: support.id,
    next: 'resolved',
    response: 'See the size chart',
    reason: 'Sizing question',
  })
  assert.match((await other.request('/en/account?view=requests')).s, /See the size chart/)
  assert.doesNotMatch((await visitor.request('/en/account?view=requests')).s, /See the size chart/)
  const newPassword = token()
  await visitor.post('reset-password', { code: backup, password: newPassword })
  await visitor.open()
  await visitor.post('reset-password', { code: backup, password }, 400)
  assert.equal((await other.request('/ar/account/export.json')).json().profile, null)
  await visitor.post('login', { username, password: newPassword })
  await visitor.open()
  await visitor.post('change-password', { password: newPassword, newPassword: password })
  await visitor.open()
  await visitor.post('close-account', { password, confirmed: 'yes' })
  await visitor.open()
  await visitor.post('login', { username, password }, 400)
  assert.ok(calls.includes('apply') && calls.includes('grant') && calls.includes('health'))
  assert.equal(all(d.orders).length, 0)
  assert.equal(all(d.posts).length, 0)
})

test('Signed store journey joins the guest cart, reconciles split cash and bank, and releases cancelled stock', async (t) => {
  const { approvedCatalog } = await import('../../tools/operational-catalog.mjs')
  const { edition } = await import('../../src/gallery.ts')
  const { fingerprint, prices, drift } = await import('../../src/commerce.ts')
  const { receive } = await import('../../src/operations.ts')
  const { outstanding } = await import('../../src/payments.ts')
  const { balance } = await import('../../src/operations.ts')
  const { d, as } = await fixture(t, 'live')
  d.cfg.gallery = edition
  d.variants = Object.fromEntries(approvedCatalog().map((v) => [v.id, v]))
  const c = as(),
    manager = as('owner'),
    finance = as('finance')
  await manager.open('/en/cv?tab=stock')
  const op = (op, key, fields = {}) =>
    manager.post('cv', { op, key, reason: 'Isolated approval', ...fields })
  for (const key of [ready, pre]) {
    await op('unitCost', key, { n: '85000' })
    await op('publication', key, { state: 'published' })
  }
  await op('stock', ready, { location: '021', n: '1' })
  const v = d.variants[pre]
  await op('product', pre, {
    en: v.name[0],
    ar: v.name[1],
    collection: v.collection,
    mode: 'pre',
    n: '2',
  })
  const username = 'buyer-' + id().slice(0, 8).toLowerCase(),
    password = token()
  await c.open()
  await c.post('register-account', { username, password })
  await c.open()
  await c.post('logout')
  await c.open('/en/product/' + ready)
  await c.post('add', { sku: ready })
  await c.post('login', { username, password })
  const buyer = all(d.rows).find((r) => r.kind === 'identity' && r.data.username === username).owner
  await c.open('/en/bag')
  assert.equal(d.profiles[buyer].bag[0].sku, ready)
  const address = { city: 'Tripoli', phone: '0911234567', address: 'Fixture lane', confirmed: 'yes' }
  const place = async (terms) => {
    const data = { ...address, ...terms, key: id() }
    data.quote = fingerprint(prices(d, data, d.profiles[buyer].bag, buyer))
    const result = await c.post('hold', data)
    assert.equal((await c.post('hold', data)).url, result.url)
    return d.orders[result.url.split('/').pop()]
  }
  let order = await place({ method: 'cod', readyMethod: 'cod' })
  assert.equal(d.variants[ready].available, 0)
  await c.post('cancel', { order: order.id })
  assert.equal(d.variants[ready].available, 1)
  assert.equal(d.orders[order.id].status, 'cancelled')
  await c.post('add', { sku: pre })
  await c.open('/ar/checkout?method=bank&schedule=split&second=cod')
  order = await place({ method: 'bank', second: 'cod', schedule: 'split' })
  assert.equal(order.due, 107500)
  assert.equal(d.variants[pre].incoming, 1)
  const [deposit, remainder] = order.installments
  const photo = 'data:image/webp;base64,' + readFileSync('public/p/caps/85-1.webp').toString('base64')
  await c.post('proof', { order: order.id, installment: deposit.id, photo })
  assert.equal(d.orders[order.id].paid, 0)
  const receipt = all(d.rows).find((r) => r.kind === 'private' && r.data.order === order.id)
  await as().request('/private/' + receipt.id, 400)
  await finance.open('/en/cv?tab=orders')
  const collect = (p) =>
    finance.post('cv', {
      op: 'collectPart',
      reason: 'Verified settlement',
      key: order.id,
      n: String(p.amount),
      installment: p.id,
      reference: id(),
      digest: d.orders[order.id].installments.find((i) => i.id === p.id).digest || '',
    })
  await collect(deposit)
  assert.equal(d.orders[order.id].paid, 107500)
  assert.equal(outstanding(d.orders[order.id]), 119500)
  assert.equal(balance(d).accounts.Advances, -107500)
  receive(d, pre, 1, 85000, 0, 0, 0, id(), '021')
  for (const stage of ['supplier', 'warehouse', 'inbound', 'arrived', 'packing', 'courier', 'delivered'])
    progress(d, d.orders[order.id], 0, stage)
  await collect(remainder)
  await finance.post('cv', {
    op: 'statement',
    key: order.id,
    kind: 'cod',
    amount: '119500',
    currency: 'LYD',
    fee: '500',
    reference: id(),
    reason: 'Courier collection',
  })
  assert.equal(outstanding(d.orders[order.id]), 0)
  assert.equal(balance(d).accounts.Advances, 0)
  assert.equal(balance(d).accounts['Carrier cash'], 0)
  assert.deepEqual(drift(d), [])
  assert.equal((await c.request('/api/v1/orders/' + order.id)).json().status, 'complete')
  assert.ok((await c.request('/en/orders')).s.includes(order.id))
  assert.equal((await c.request('/ar/account/export.json')).json().orders.length, 2)
  await as().request('/api/v1/orders/' + order.id, 400)
})

function onePageProof() {
  const paint = '0 0 0 rg 25 25 60 10 re f\n'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << >> /Contents 4 0 R >>',
    '<< /Length ' + paint.length + ' >>\nstream\n' + paint + 'endstream',
  ]
  let pdf = '%PDF-1.4\n',
    xref = 'xref\n0 5\n0000000000 65535 f \n'
  for (const [i, obj] of objects.entries()) {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n'
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  }
  pdf += xref + 'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + pdf.length + '\n%%EOF\n'
  return 'data:application/pdf;base64,' + Buffer.from(pdf).toString('base64')
}
test('Private PDF proof is rasterized, merchant callbacks remain closed and only the reviewer can confirm a transfer', async (t) => {
  const { d, as, state } = await fixture(t, 'live')
  const { receiptPage } = await import('../../src/receipt.ts')
  const { publishedPhoto } = await import('../../src/gallery.ts')
  const { approvedCatalog } = await import('../../tools/operational-catalog.mjs')
  const c = as(),
    finance = as('finance'),
    other = as()
  await c.open()
  const buyer = c.cookies.cv021.split('.')[0]
  const otherSku = approvedCatalog()[0]
  assert.equal((await c.request(otherSku.media[0], 302)).url, publishedPhoto(otherSku.media[0]))
  await c.request('/api/v1/lyd/local', 404, {})
  await c.request('/api/v1/lyd/jawwal', 404, {})
  await c.request('/api/v1/lyd/other', 404, {})
  await c.request('/api/v1/lyd/local', 404)
  await c.request('/api/v1/stripe', 404, {})
  await c.request('/api/v1/events', 404, {})
  await c.post('hosted', {}, 404)
  await c.post('dinar', {}, 400)
  await c.post('cv', { op: 'stripeRefund' }, 400)
  await c.post('login', { access: 'not-a-key' }, 400)
  await c.post('cv', { op: 'dispatchNotice' }, 400)
  const o = checkout(d, [ready], { method: 'bank' }, buyer),
    p = o.installments[0]
  const photo = onePageProof()
  const details = { order: o.id, installment: p.id, photo }
  await other.open()
  await other.post('proof', details, 400)
  await assert.rejects(receiptPage('data:application/pdf;base64,Zm9v'))
  await assert.rejects(receiptPage(photo.slice(0, -12)))
  await c.post('proof', { ...details, photo: photo.replace('application/pdf', 'image/jpeg') }, 400)
  await c.post('proof', details)
  const stored = d.orders[o.id]
  assert.equal(stored.paid, 0)
  assert.equal(stored.pay, 'review')
  const item = all(d.rows).find((r) => r.kind === 'private' && r.data.order === o.id)
  state.body = item.data.body
  item.data.assetHash = hash(state.body)
  assert.equal(Buffer.from(state.body, 'base64').toString('ascii', 8, 12), 'WEBP')
  await other.request('/private/' + item.id, 400)
  await as('marketing').request('/private/' + item.id, 400)
  const history = await finance.open('/en/cv?tab=orders')
  assert.match(history.s, /Verify bank receipt/)
  const img = await finance.request('/private/' + item.id)
  assert.equal(img.res.headers.get('content-type'), 'image/webp')
  assert.match(img.res.headers.get('cache-control'), /no-store/)
  await c.post('proof', details, 400)
  const funds = {
    op: 'collectPart',
    reason: 'Statement entry matched',
    key: o.id,
    installment: p.id,
    digest: stored.installments[0].digest,
    n: String(p.amount),
    reference: id(),
  }
  await finance.post('cv', funds)
  await finance.post('cv', funds, 400)
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, d.orders[o.id], 0, stage)
  await finance.post('cv', {
    op: 'statement',
    amount: String(p.amount),
    key: o.id,
    kind: 'bank',
    currency: 'LYD',
    fee: '0',
    reference: id(),
    reason: 'Payment matched',
  })
  assert.equal(d.orders[o.id].status, 'complete')
  const { openStatement } = await import('../../src/reconciliation.ts')
  assert.equal(openStatement(d, d.orders[o.id]).bankToMatch, 0)
  assert.ok((await c.request('/en/order/' + o.id)).s.includes('Invoice'))
  const gift = checkout(d, [ready], { method: 'bank', wrap: 'gift' }, buyer)
  await c.post('proof', {
    order: gift.id,
    photo: 'data:image/webp;base64,' + readFileSync('public/p/caps/85-1.webp').toString('base64'),
  })
  assert.equal(d.orders[gift.id].paid, 0)
})
test('Catalog account and staff handoff stay separate, authentication emails are rate limited and private', async (t) => {
  const inbox = []
  const { as, d } = await fixture(t, 'catalog', {
    env: { CV021_RESEND_KEY: token(), CV021_MAIL_FROM: 'from@example.invalid' },
    request: (url, opts) => {
      assert.equal(url, 'https://api.resend.com/emails')
      inbox.push(JSON.parse(opts.body))
      return Response.json({ id: id() })
    },
  })
  d.cfg.gallery = (await import('../../src/gallery.ts')).edition
  const c = as()
  assert.equal((await c.request('/', 302)).url, '/ar/')
  await c.request('/api/v1/lyd/local', 404, {})
  const signIn = await c.open('/ar/account')
  assert.match(signIn.s, /do\/forgot/)
  await c.post('login', { access: 'unknown' }, 400)
  const auth = { username: 'fixture-' + id(), password: token() }
  await c.post('register-account', auth, 303, {}, 'ar')
  const s = await c.open('/ar/account?view=security')
  assert.match(s.s, /do\/verify-email/)
  assert.match((await c.request('/ar/cv/start')).s, /dir="rtl"/)
  const email = 'registered@example.invalid'
  await c.post('send-code', { email }, 303, {}, 'ar')
  await c.post('send-code', { email })
  assert.equal(inbox.length, 1)
  await c.post('verify-email', {}, 400)
  await c.post('verify-email', { code: inbox[0].text.split('\n').at(-1) })
  assert.match((await c.request('/ar/account?view=security')).s, /registered@example.invalid/)
  await c.post('send-code', { email })
  assert.equal((await c.post('logout', { office: 'yes' })).url, '/en/cv/start')
  await c.open()
  const before = c.cookies.cv021
  await c.post('forgot', { email: 'other@example.invalid' })
  assert.equal(c.cookies.cv021, before)
  await c.post('forgot', { email })
  assert.equal(inbox.length, 2)
  assert.match(inbox[1].subject, /Reset/)
  await c.post('logout')
})
test('Hosted checkout, authenticated inquiries and staff mail use only signed isolated transports', async (t) => {
  const origin = 'https://processor.example.invalid',
    hook = token(),
    stripeKey = 'sk_live_' + token(),
    webhook = 'whsec_' + token()
  const env = {
    CV021_ONLINE_PAYMENTS: 'enabled',
    CV021_LOCAL_LIVE_ORIGIN: origin,
    CV021_LOCAL_LIVE_ENDPOINT: origin + '/api',
    CV021_LOCAL_LIVE_MERCHANT: 'fixture',
    CV021_LOCAL_LIVE_WEBHOOK: hook,
    CV021_LOCAL_LIVE_KEY: token(),
    CV021_STRIPE_LIVE_KEY: stripeKey,
    CV021_STRIPE_LIVE_WEBHOOK: webhook,
    CV021_RESEND_KEY: token(),
    CV021_MAIL_FROM: 'from@example.invalid',
  }
  let fields,
    notice,
    usd,
    unsigned = false
  const { as, d } = await fixture(t, 'live', {
    env,
    request: (url, opts) => {
      if (url === 'https://api.resend.com/emails') return Response.json({ id: 'email-accepted' })
      if (url === 'https://api.stripe.com/v1/checkout/sessions') {
        assert.equal(opts.headers.authorization, 'Bearer ' + stripeKey)
        return Response.json({
          id: 'cs_live_fixture',
          livemode: true,
          status: 'open',
          mode: 'payment',
          currency: 'usd',
          payment_status: 'unpaid',
          payment_intent: null,
          amount_total: usd.due,
          metadata: { order: usd.id, attempt: hash([usd.id, 0, usd.due].join(':')) },
          client_reference_id: usd.id,
          url: 'https://checkout.stripe.com/c/pay/fixture',
        })
      }
      assert.equal(url, origin + '/api')
      const msg = JSON.parse(opts.body)
      if (msg.action === 'start') fields = msg
      const raw = JSON.stringify(
        msg.action === 'start' ? { attempt: msg.attempt, live: true, url: origin + '/payment' } : notice,
      )
      return new Response(raw, {
        headers: unsigned
          ? {}
          : {
              'x-021-signature': sign(
                '021/lyd/v1/response.' + opts.headers['X-021-Time'] + '.' + raw,
                hook,
              ),
            },
      })
    },
  })
  Object.assign(d.cfg, {
    methods: 'local,card,bank,cod',
    localCheckout: 'local-v1',
    usdCheckout: 'stripe-v1',
  })
  const c = as(),
    staff = as('owner')
  await c.open()
  const buyer = c.cookies.cv021.split('.')[0]
  const order = checkout(d, [ready], { method: 'local' }, buyer),
    p = order.installments[0]
  const item = { order: order.id, installment: p.id }
  assert.match((await c.request('/en/order/' + order.id)).s, /do\/dinar/)
  unsigned = true
  await c.post('dinar', item, 400)
  unsigned = false
  assert.equal((await c.post('dinar', item)).url, origin + '/payment')
  const path = '/api/v1/lyd/local'
  await c.request(path, 400, '{}', { 'content-type': 'application/json' })
  const send = async (status) => {
    notice = {
      tenant: '021',
      live: true,
      merchant: 'fixture',
      method: 'local',
      currency: 'LYD',
      amount: p.amount,
      order: order.id,
      installment: p.id,
      revision: p.revision,
      attempt: fields.attempt,
      event: id(),
      reference: 'transfer-021',
      status,
    }
    const raw = JSON.stringify(notice),
      time = String(Date.now())
    await c.request(path, 204, raw, {
      'content-type': 'application/json',
      'x-021-time': time,
      'x-021-signature': sign('021/lyd/v1/event.' + time + '.' + raw, hook),
    })
  }
  await send('pending')
  await send('paid')
  await send('paid')
  assert.equal(d.orders[order.id].paid, p.amount)
  usd = checkout(d, [ready], { city: 'London', phone: '+441234567890', method: 'card' }, buyer)
  assert.match((await c.request('/en/order/' + usd.id)).s, /Pay by card/)
  assert.equal(
    (await c.post('hosted', { order: usd.id })).url,
    'https://checkout.stripe.com/c/pay/fixture',
  )
  await c.post('cv', { op: 'stripeRefund' }, 400)
  const raw = JSON.stringify({
    livemode: true,
    id: 'evt_ignored',
    type: 'other',
    data: { object: { id: 'cs_live_fixture' } },
  })
  const at = Math.floor(Date.now() / 1000)
  await c.request('/api/v1/stripe', 204, raw, {
    'content-type': 'application/json',
    'stripe-signature': 't=' + at + ',v1=' + sign(at + '.' + raw, webhook),
  })
  await c.request('/api/v1/stripe', 404)
  get(d, buyer).member = true
  row(d, 'identity', buyer, { username: 'example', email: 'buyer@example.invalid' }, 'active')
  const j = row(
    d,
    'notice',
    buyer,
    { order: order.id, state: 'paid', channel: 'email' },
    'draft',
    0,
    'jobs',
  )
  assert.match((await staff.open('/en/cv?tab=notices')).s, /dispatchNotice/)
  await staff.post('cv', { op: 'dispatchNotice', key: j.id, reason: 'Send verified notice' })
  assert.equal(d.jobs[j.id].state, 'accepted')
})
