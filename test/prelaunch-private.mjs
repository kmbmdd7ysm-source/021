// Exercise the production router on loopback. The in-memory endpoint accepts no business actions.
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { sign } from '../src/commerce.ts'
const origin = 'https://shop.example.invalid'
const admin = 'https://admin.example.invalid'
const api = 'https://api.example.invalid'
for (const k of Object.keys(process.env))
  if (k.startsWith('CV021_') || k === 'TEST_LAB') delete process.env[k]
Object.assign(process.env, {
  VERCEL: '1',
  VERCEL_ENV: 'production',
  NODE_ENV: 'production',
  CV021_API_ORIGIN: api,
  CV021_STOREFRONT_ORIGIN: origin,
  CV021_ADMIN_ORIGIN: admin,
})
for (const k of ['BRIDGE', 'SESSION', 'HOOK', 'SERVICE'])
  process.env['CV021_' + k + '_SECRET'] = randomBytes(36).toString('hex')
const key = process.env.CV021_SESSION_SECRET
const { default: app } = await import('../src/server.ts')
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const local = 'http://127.0.0.1:' + server.address().port
const http = globalThis.fetch
const calls = []
let permitted = false
globalThis.fetch = async (target, options) => {
  assert.equal(target, api + '/api/v1/cv021/operations')
  const p = JSON.parse(options.body)
  assert.equal(p.tenant, '021')
  calls.push(p.action)
  if (p.action === 'admit') return Response.json({ retry: 0 })
  if (p.action === 'grant') return Response.json({ ok: permitted })
  if (p.action === 'health') return Response.json({ ok: true, mode: 'prelaunch' })
  throw Error('Unexpected metadata read or mutation')
}
const visit = (path, cookie = '', method = 'GET', source = origin) =>
  http(local + path, {
    method,
    redirect: 'manual',
    headers: { cookie, origin: source, 'content-type': 'application/x-www-form-urlencoded' },
  })
try {
  for (const path of [
    '/ar/do/cv',
    '/en/do/ticket',
    '/en/do/exit',
    '/private/test',
    '/catalog/test',
    '/en/cv/products.json',
    '/ar/cv/label/test/1',
    '/qr/test',
    '/barcode/098765',
    '/code/tag/test',
    '/en/shop',
    '/ar/checkout',
  ]) {
    for (const cookie of ['', 'cv021staff=invalid; cv021grant=invalid.' + 'a'.repeat(64)]) {
      const response = await visit(path, cookie)
      assert.equal(response.status, 404, path)
      assert.match(response.headers.get('cache-control'), /no-store/)
      assert.equal(response.headers.get('set-cookie'), null)
    }
  }
  assert.equal((await visit('/ar/do/cv', '', 'POST')).status, 404)
  assert.equal((await visit('/ar/do/cv', '', 'POST', 'https://example.invalid')).status, 403)
  assert.equal((await visit('/ar/cv/')).headers.get('location'), '/ar/cv')
  assert.deepEqual(calls, [])
  for (const lang of ['ar', 'en']) {
    const entry = await visit('/' + lang + '/cv')
    assert.equal(entry.status, 303)
    const start = await visit(entry.headers.get('location'))
    const url = new URL(start.headers.get('location'))
    assert.equal(url.origin, admin)
    assert.equal(url.pathname, '/' + lang + '/app/021')
    assert.match(url.searchParams.get('challenge'), /^[a-f0-9]{64}$/)
    const invalid = await visit('/' + lang + '/do/ticket', '', 'POST')
    assert.equal(invalid.status, 400)
    const page = await invalid.text()
    assert.ok(page.includes('href="/' + lang + '/cv"'))
    assert.ok(!page.includes('/bag'))
  }
  assert.deepEqual(await (await visit('/api/v1/health')).json(), {
    ready: true,
    mode: 'prelaunch',
    connected: true,
  })
  const user = randomBytes(18).toString('base64url')
  const role = 'warehouse',
    sub = 'operator',
    until = Date.now() + 30000
  const raw = Buffer.from(
    JSON.stringify({ user, role, sub, grant: 'local', sid: 'local', until }),
  ).toString('base64url')
  const staff = [role, sub, until, sign([user, role, sub, until].join(':'), key)].join('.')
  const cookies = [
    'cv021=' + user + '.' + sign(user, key),
    'cv021staff=' + staff,
    'cv021grant=' + raw + '.' + sign(raw, key),
  ].join('; ')
  assert.equal((await visit('/barcode/123456', cookies)).status, 404)
  assert.deepEqual(calls.slice(-2), ['admit', 'grant'])
  const expired = Buffer.from(
    JSON.stringify({ user, role, sub, grant: 'local', sid: 'local', until: Date.now() - 1000 }),
  ).toString('base64url')
  const stale = cookies.replace(raw + '.' + sign(raw, key), expired + '.' + sign(expired, key))
  const startCount = calls.length
  permitted = true
  assert.equal((await visit('/barcode/123456', stale)).status, 404)
  assert.deepEqual(calls.slice(startCount), ['admit'])
  const barcode = await visit('/barcode/123456', cookies)
  assert.equal(barcode.status, 200)
  assert.match(barcode.headers.get('content-type'), /image\/svg/)
  assert.deepEqual(calls.slice(-2), ['admit', 'grant'])
  assert.ok(calls.every((action) => ['admit', 'grant', 'health'].includes(action)))
  console.log(
    'PASS prelaunch · 24 hidden routes, origin, methods, bilingual challenge and recovery, no anonymous database reads, expired, revoked and active isolated staff access',
  )
} finally {
  globalThis.fetch = http
  server.close()
}
