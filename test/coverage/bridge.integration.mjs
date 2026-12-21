import test from 'node:test'
import { registerHooks, createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { setImmediate } from 'node:timers/promises'
import { resolve } from 'node:path'
import { assert, id, web, shop, service, hosted } from './support.mjs'
import { sign } from '../../src/commerce.ts'

// Run separately against compiled, scoped Center Vision 021 modules. No service credentials.
const load = createRequire(resolve(process.env.CV021_FIXTURE_BUILD, 'package.json'))
const mockImports = (imports, loadModule) => {
  const hook = registerHooks({
    load(url, context, next) {
      if (url.startsWith('data:text/javascript,'))
        return { shortCircuit: true, format: 'module', source: decodeURIComponent(url.split(',')[1]) }
      return next(url, context)
    },
    resolve(spec, context, next) {
      const code = imports[spec]
      if (typeof code === 'string')
        return { url: 'data:text/javascript,' + encodeURIComponent(code), shortCircuit: true }
      return next(spec, context)
    },
  })
  try {
    return loadModule()
  } finally {
    hook.deregister()
  }
}
const payload = { tenant: '021', action: 'health' }
const proof = () => {
  const msg = [Date.now(), randomUUID()].join('.')
  return (
    msg + '.' + sign('cv021/v1.' + msg + '.' + JSON.stringify(payload), process.env.CV021_SERVICE_SECRET)
  )
}
test('021 isolated controller requires an active grant even for an elevated account', async () => {
  hosted('live')
  const { Cv021Controller } = load('./modules/cv021/cv021.module.js')
  const { OperationsController } = load('./modules/cv021/operations.controller.js')
  const calls = []
  let active = false
  const db = {
    userRole: {
      findFirst: async ({ where }) => {
        assert.equal(where.user.mfaEnabled, true)
        assert.equal(where.brand.code, '021')
        return { id: 'test-grant', expiresAt: null, role: { key: '021_finance' } }
      },
    },
    $queryRaw: async (strings) => {
      const query = strings.join('?')
      calls.push(query)
      if (query.includes('active_grants')) return [{ ok: active }]
      return []
    },
  }
  const controller = new Cv021Controller(db)
  const elevated = { userId: id(), publicId: id(), sessionId: id(), roles: ['super_admin'] }
  const challenge = 'a'.repeat(64)
  await assert.rejects(controller.ticket(elevated, undefined, challenge), (e) => e.getStatus() === 403)
  await assert.rejects(controller.ticket(elevated, 'BR-021', challenge), (e) => e.getStatus() === 403)
  assert.ok(calls.some((x) => x.includes('enroll')))
  active = true
  assert.equal((await controller.ticket(elevated, 'BR-021', challenge)).role, 'finance')
  const operations = new OperationsController(db)
  await assert.rejects(operations.operations(payload, proof()), (e) => e.getStatus() === 503)
})
test('Serverless handler validates endpoint, binding, claims, empty responses and identity outages', async (t) => {
  hosted('live')
  let grant = null,
    reply = null
  const queries = []
  globalThis.neonFixture = (url, options) => {
    assert.equal(new URL(url).username, 'cv021_service')
    assert.equal(options.fetchOptions.cache, 'no-store')
    return async (strings, ...args) => {
      queries.push(args)
      return strings.join('?').includes('session_access')
        ? grant
          ? [{ access: grant }]
          : []
        : [{ reply }]
    }
  }
  t.after(() => {
    delete globalThis.neonFixture
  })
  const { handle021 } = mockImports(
    { '@neondatabase/serverless': 'export const neon=globalThis.neonFixture' },
    () => load('./modules/cv021/vercel.js'),
  )
  const origin = 'postgresql://cv021_service@fixture.neon.tech/neondb'
  const op = '/api/v1/cv021/operations',
    ticket = '/api/v1/cv021/ticket'
  const call = async (path, method = 'POST', fields = {}, raw = JSON.stringify(payload)) =>
    (
      await handle021(
        path,
        method,
        new Headers({ 'content-type': 'application/json', ...fields }),
        raw,
        service,
      )
    ).status
  process.env.CV021_DATABASE_URL = origin
  assert.equal(await call(op, 'GET'), 405)
  assert.equal(await call(op, 'POST', {}, '{'), 400)
  assert.equal(await call(op, 'POST', { 'content-type': 'text/plain' }), 400)
  assert.equal(await call('/missing'), 404)
  for (const url of [
    'postgresql://wrong@fixture.neon.tech/neondb',
    'postgresql://cv021_service@fixture.invalid/neondb',
    'postgresql://cv021_service@fixture.neon.tech/other',
  ]) {
    process.env.CV021_DATABASE_URL = url
    assert.equal(await call(op, 'POST', { 'x-021-proof': proof() }), 503)
  }
  assert.equal(queries.length, 0)
  process.env.CV021_DATABASE_URL = origin
  const operation = () => call(op, 'POST', { 'x-021-proof': proof() })
  assert.equal(await operation(), 503)
  reply = { ok: true }
  assert.equal(await operation(), 200)
  assert.equal(queries[1][0], JSON.stringify(payload))
  let status = 500
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, service + '/api/v1/auth/me')
    return Response.json({ id: 'fixture', mfaEnabled: true }, { status })
  })
  const scope = {
    'x-cv-brand-id': 'BR-021',
    'x-cv-business-unit-id': 'BU-021',
    'x-cv-legal-entity-id': 'LE-021',
  }
  const issue = (fields, claims = {}) => {
    const body = Buffer.from(
      JSON.stringify({
        sub: 'subject',
        sid: 'trial',
        typ: 'access',
        exp: Math.floor(Date.now() / 1000) + 30,
        ...claims,
      }),
    ).toString('base64url')
    return call(
      ticket,
      'POST',
      { authorization: 'Bearer fixture.' + body + '.local', origin: web, ...fields },
      JSON.stringify({ challenge: 'c'.repeat(64) }),
    )
  }
  assert.equal(await issue({}), 403)
  assert.equal(await issue(scope), 503)
  status = 200
  for (const bad of [{ typ: 'refresh' }, { exp: 1 }, { sid: null }, { sub: null }, { exp: null }])
    assert.equal(await issue(scope, bad), 403)
  assert.equal(await issue(scope), 403)
  grant = { exp: Date.now() + 50000, role: 'finance', grant: 'trial' }
  assert.equal(await issue(scope), 201)
  assert.deepEqual(queries.at(-1), ['subject', 'fixture', 'trial', ...Object.values(scope)])
})
test('021 handoff UI reports declined sessions and invalid tickets without navigating', async (t) => {
  hosted('live')
  const effects = []
  const scope = { brandCode: '021', businessUnitCode: '021', legalEntityCode: '021' }
  const env = { errors: [], pending: [], scope, locale: 'ar', accessToken: 'local', ticket: 'invalid' }
  globalThis.component021 = env
  globalThis.location = {
    search: '?challenge=' + 'a'.repeat(64),
    pathname: '/ar/app/021',
    replace: (url) => (env.navigation = url),
  }
  globalThis.history = { replaceState: (_s, _t, url) => (env.clean = url) }
  t.after(() => {
    delete globalThis.component021
    delete globalThis.location
    delete globalThis.history
  })
  env.effect = (fn) => effects.push(fn)
  let count = 0
  env.state = (initial) => {
    const values = count++ % 2 === 0 ? env.errors : env.pending
    return [values.at(-1) ?? initial, (v) => values.push(v)]
  }
  const Page = mockImports(
    {
      react:
        'export const useState=component021.state,useRef=current=>({current}),useEffect=component021.effect',
      'next/navigation': 'export const useParams=()=>({locale:component021.locale})',
      '@/components/auth-provider': 'export const useAuth=()=>({accessToken:component021.accessToken})',
      '@/components/scope-context': 'export const useScope=()=>({activeScope:component021.scope})',
      '@/lib/api': 'export const authorizedFetch=async()=>({ticket:component021.ticket})',
    },
    () => load('./web/page.js').default,
  )
  delete process.env.NEXT_PUBLIC_CV021_ORIGIN
  assert.match(JSON.stringify(Page()), /اختر نطاق/)
  effects.pop()()
  assert.equal(env.pending.length, 0)
  process.env.NEXT_PUBLIC_CV021_ORIGIN = shop
  Page()
  const effect = effects.pop()
  effect()
  effect()
  await setImmediate()
  assert.deepEqual(env.errors, [true])
  assert.deepEqual(env.pending, [true, false])
  assert.equal(env.clean, location.pathname)
  assert.equal(env.navigation, undefined)
  env.locale = 'en'
  assert.match(JSON.stringify(Page()), /Select 021/)
  env.locale = 'ar'
  assert.match(JSON.stringify(Page()), /اختر نطاق/)
})
