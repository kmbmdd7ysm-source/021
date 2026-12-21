import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { all, day, get, id, row, seed } from '../../src/model.ts'
import { add, fingerprint, hold, prices, sign } from '../../src/commerce.ts'
import { context } from '../../src/ui.ts'
import { operate } from '../../src/office.ts'
export { all, day, get, id, row, seed, assert, context }
export const ready = 'C1-58',
  pre = 'C3-OS',
  user = id(),
  token = () => randomBytes(36).toString('hex')
export function checkout(d, items = [ready], terms = {}, u = user) {
  for (const sku of items) add(d, u, sku, 1)
  const v = {
    key: id(),
    address: 'Trial lane',
    phone: '0911234567',
    city: 'Tripoli',
    method: 'cod',
    ...terms,
  }
  return hold(d, u, { ...v, quote: fingerprint(prices(d, v, get(d, u).bag, u)) })
}
export const ctx = (d, page, query = {}, role = '', lang = 'en', u = user) =>
  context(d, u, lang, page, query, 'fixture', role, role ? 'trial-' + role : '')
export function admin(d, op, key = '', data = {}, role = 'owner') {
  return operate(ctx(d, 'cv', {}, role), { op, key, reason: 'Control fixture', ...data })
}
export function clearEnv() {
  for (const k of Object.keys(process.env))
    if (/^(?:CV021_|VERCEL|NODE_ENV$|TEST_LAB$|DATABASE_URL$)/.test(k)) delete process.env[k]
}
export const http = globalThis.fetch
export async function loopback(app, t) {
  const srv = app.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  t.after(() => {
    srv.closeAllConnections()
    srv.close()
  })
  return 'http://127.0.0.1:' + srv.address().port
}
export function client(base, origin = base, cookies = {}) {
  assert.ok(base.startsWith('http://127.0.0.1:'))
  const request = async (path, code = 200, fields, heads = {}) => {
    const res = await http(base + path, {
      method: fields === undefined ? 'GET' : 'POST',
      redirect: 'manual',
      headers: {
        origin,
        cookie: Object.entries(cookies)
          .map(([k, v]) => k + '=' + v)
          .join('; '),
        ...heads,
      },
      body: typeof fields === 'string' ? fields : fields ? new URLSearchParams(fields) : undefined,
    })
    for (const c of res.headers.getSetCookie()) {
      const [name, value] = c.split(';')[0].split('=')
      if (value) cookies[name] = value
      else delete cookies[name]
    }
    const bytes = Buffer.from(await res.arrayBuffer()),
      s = bytes.toString()
    assert.equal(
      res.status,
      code,
      path.split('?')[0] +
        ' status ' +
        res.status +
        ' expected ' +
        code +
        ' ' +
        s
          .replace(/<[^>]+>/g, ' ')
          .trim()
          .slice(0, 68),
    )
    return { res, s, bytes, url: res.headers.get('location'), json: () => JSON.parse(s) }
  }
  let csrf
  const open = async (path = '/en/account') => {
    const r = await request(path)
    csrf = r.s.match(/name="csrf" value="([^"]+)"/)?.[1]
    assert.ok(csrf)
    return r
  }
  const post = (action, fields = {}, code = 303, heads = {}, lang = 'en') =>
    request('/' + lang + '/do/' + action, code, { csrf, ...fields }, heads)
  return { request, post, open, cookies }
}
export const shop = 'https://store.example.invalid'
export const service = 'https://service.example.invalid'
export const web = 'https://office.example.invalid'
export function hosted(mode = 'browse') {
  clearEnv()
  Object.assign(process.env, {
    VERCEL: '1',
    NODE_ENV: 'production',
    VERCEL_ENV: 'production',
    CV021_MODE: mode,
    CV021_STOREFRONT_ORIGIN: shop,
    CV021_ADMIN_ORIGIN: web,
    CV021_API_ORIGIN: service,
  })
  if (mode === 'live')
    Object.assign(process.env, { CV021_RELEASE: 'approved', CV021_PASSPORT_ORIGIN: shop })
  for (const k of ['SESSION', 'BRIDGE', 'SERVICE', 'HOOK'])
    process.env['CV021_' + k + '_SECRET'] = token()
}
export function staffSession(u, role, staff = 'fixture', expiry = Date.now() + 30000) {
  const key = process.env.CV021_SESSION_SECRET
  const raw = Buffer.from(
    JSON.stringify({ user: u, sub: staff, role, grant: 'trial', sid: 'sid', until: expiry }),
  ).toString('base64url')
  return {
    cv021: u + '.' + sign(u, key),
    cv021staff: [role, staff, expiry, sign([u, role, staff, expiry].join(':'), key)].join('.'),
    cv021grant: raw + '.' + sign(raw, key),
  }
}
