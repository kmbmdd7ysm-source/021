// Exercise the closed sales gate and prevent cross-session or operating tenant access.
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { mode } from '../src/environment.ts'
for (const k of Object.keys(process.env))
  if (k.startsWith('CV021_') || k === 'TEST_LAB') delete process.env[k]
const origin = 'https://shop.example.invalid'
Object.assign(process.env, {
  VERCEL: '1',
  VERCEL_ENV: 'production',
  CV021_MODE: 'browse',
  CV021_API_ORIGIN: 'https://api.example.invalid',
  CV021_STOREFRONT_ORIGIN: origin,
  CV021_ADMIN_ORIGIN: 'https://admin.example.invalid',
})
for (const k of ['BRIDGE', 'SESSION', 'HOOK', 'SERVICE'])
  process.env['CV021_' + k + '_SECRET'] = randomBytes(36).toString('hex')
assert.throws(() => mode({ ...process.env, CV021_RELEASE: 'approved' }))
const { default: app } = await import('../src/server.ts')
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const http = globalThis.fetch
let network = 0
globalThis.fetch = async () => {
  network++
  throw Error('Unexpected upstream request')
}
const base = 'http://127.0.0.1:' + server.address().port
function browser() {
  let cookie = ''
  return async (path, fields, status = fields ? 303 : 200, source = origin) => {
    const r = await http(base + path, {
      redirect: 'manual',
      method: fields ? 'POST' : 'GET',
      headers: { cookie, origin: source },
      body: fields ? new URLSearchParams(fields) : undefined,
    })
    assert.equal(r.status, status, path)
    assert.match(r.headers.get('x-robots-tag'), /noindex/)
    assert.match(r.headers.get('cache-control'), /no-store/)
    for (const v of r.headers.getSetCookie()) {
      assert(v.startsWith('__Host-021-browse=') && v.includes('Secure') && v.includes('HttpOnly'))
      cookie = v.split(';')[0]
    }
    return r.status === 303 ? r.headers.get('location') : r.text()
  }
}
try {
  const read = browser(),
    other = browser()
  const page = await read('/ar/')
  assert.match(page, /data-browse-only/)
  assert.ok(!page.includes('data-office'))
  const csrf = page.match(/name="csrf" value="([^"]+)"/)[1]
  const data = { sku: 'C1-58', csrf }
  assert.match(page, /data-section="4"/)
  assert.doesNotMatch(page, /••/)
  const filtered = await read('/en/shop?team=Yankees&brand=New%20Era&style=Fitted&size=58')
  assert.match(filtered, /data-count="4"/)
  assert.match(filtered, /data-product="C1-58"/)
  assert.match(filtered, /data-quick/)
  assert.match(filtered, /id="filters"/)
  assert.doesNotMatch(filtered, /data-product="C1-56"/)
  const details = await read('/ar/product/C1-58?city=Tripoli')
  assert.match(details, /خلال يومين تقريباً/)
  assert.match(details, /data-open="measure"/)
  assert.match(details, /id="zoom"/)
  assert.match(details, /mirror\/C1-58/)
  const guest = await read('/en/account')
  assert.doesNotMatch(guest, /Missing colors/)
  assert.doesNotMatch(guest, /account\?view=(security|addresses|collection)/)
  assert.match(guest, /Favorites on this device/)
  assert.match(guest, /Track an order/)
  for (const page of [
    'shop',
    'collections',
    'product/C1-58',
    'discover',
    'studio',
    'mirror/C1-58',
    'account',
    'fit',
    'custom',
    'club',
    'favorites',
    'search?q=navy',
    'compare',
    'styles',
    'orders',
    'wardrobe',
    'visual',
  ]) {
    const html = await read('/en/' + page)
    assert.ok(html.includes('data-browse-only') && !html.includes('data-office'), page)
  }
  await read('/en/do/like', { ...data, back: 'favorites' })
  assert.ok((await read('/en/favorites')).includes('href="/en/product/C1-58"'))
  assert.ok(!(await other('/en/favorites')).includes('href="/en/product/C1-58"'))
  assert.equal(await read('/ar/do/add', data), '/ar/bag')
  assert.match(await read('/ar/bag'), /يانكيز/)
  assert.match(await other('/en/bag'), /Your bag is empty/)
  const preview = await read('/en/checkout?city=Tripoli&method=bank')
  assert.match(preview, /297 LYD/)
  assert.match(preview, /data-preview-only="hold"/)
  assert.doesNotMatch(preview, /do\/hold|data-office|Local lab/)
  assert.match(preview, /class="stepNo">5</)
  assert.match(preview, /form="confirmOrder" disabled/)
  assert.match(await read('/en/checkout?city=Benghazi&method=bank'), /305 LYD/)
  await read('/en/do/taste', { ...data, act: 'pass' })
  await read('/ar/do/join', { csrf })
  const member = await read('/en/account')
  assert.match(member, /do\/logout/)
  assert.match(member, /account\?view=security/)
  assert.match(member, /My payments/)
  assert.equal(JSON.parse(await read('/ar/account/export.json')).orders.length, 0)
  await read('/ar/do/bag', { ...data, n: -1 })
  assert.match(await read('/en/bag'), /Your bag is empty/)
  await read('/ar/do/add', { ...data, sku: 'C3-OS' })
  const prepaid = await read('/ar/checkout?method=cod&schedule=split&second=bank')
  assert.match(prepaid, /107.50 د.ل/)
  assert.match(prepaid, /119.50 د.ل/)
  assert.match(prepaid, /17 يوماً/)
  assert.match(prepaid, /عربون نقدي/)
  assert.equal(prepaid.match(/name="second" value=/g)?.length, 4)
  assert.match(await read('/en/payments'), /No order or payment/)
  assert.equal(JSON.parse(await read('/ar/account/export.json')).orders.length, 0)
  await read('/ar/do/payment-method', { csrf }, 404)
  const cat = JSON.parse(await read('/api/v1/catalog'))
  assert.equal(cat.demo, true)
  assert.equal(cat.commerce, false)
  assert.equal(cat.variants.length, 174)
  assert.equal(new Set(cat.variants.map((v) => v.id.split('-')[0])).size, 92)
  const { seed } = await import('../src/model.ts')
  const before = seed().variants
  for (const [key, v] of Object.entries(before)) {
    const current = cat.variants.find((x) => x.id === key)
    assert.deepEqual(current.price, v.price)
    assert.equal(current.size, v.size)
    assert.equal(current.mode, v.mode)
    assert.equal(current.available, v.available)
  }
  for (const v of cat.variants) {
    assert.ok(v.media.length && v.media.every((src) => src.startsWith('/p/caps/')))
    assert.ok(v.name[0] && v.name[1])
    assert.ok(
      Object.values(before).some(
        (x) => x.price.USD === v.price.USD && x.price.LYD === v.price.LYD && x.size === v.size,
      ),
    )
  }
  assert.equal(cat.variants[0].cost, undefined)
  for (const act of [
    'hold',
    'payquote',
    'gift-difference',
    'cancel',
    'case',
    'staff',
    'sandbox',
    'cv',
    'proof',
    'hosted',
    'login',
    'recover',
    'claim',
    'gift',
    'reorder',
  ])
    await read('/ar/do/' + act, data, 404)
  for (const path of [
    '/private/test',
    '/en/cv/products.json',
    '/api/v1/orders/test',
    '/api/v1/events',
    '/api/v1/stripe',
    '/catalog/test',
  ])
    await read(path, null, 404)
  await read('/en/do/add', data, 403, 'https://foreign.example.invalid')
  await other('/en/do/add', data, 400)
  assert.equal(network, 0)
  console.log(
    'PASS · isolated browsing, both languages, personal lists, cart, checkout preview, 92 models, account, cross-session safety and commerce refusal. No upstream calls.',
  )
} finally {
  globalThis.fetch = http
  server.close()
}
