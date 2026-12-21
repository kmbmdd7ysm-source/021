import test from 'node:test'
import { assert, id, seed, day, get, token, hosted, shop, service, clearEnv } from './support.mjs'
import { centerAdapter } from '../../src/center.ts'
import { edgeAdapter } from '../../src/remote.ts'
import { evolve } from '../../src/store.ts'
import { CVClient } from '../../src/contracts.ts'
import { mode, launchPage } from '../../src/environment.ts'
import { browseRoute, browseVisit } from '../../src/browse.ts'
import { sign } from '../../src/commerce.ts'
test('Operational clients reject conflicts, exhaust bounded retries and never forward an untrusted grant', async (t) => {
  const key = token(),
    cv = centerAdapter(service, key, 'prelaunch'),
    edge = edgeAdapter('https://' + 'z'.repeat(20) + '.supabase.co', key)
  const cells = [{ kind: 'cfg', id: 'authority', body: 'center' }]
  let count = 0,
    next = () => ({ conflict: true })
  const seen = new Set()
  t.mock.method(globalThis, 'fetch', async (url, opt) => {
    count++
    if (url.startsWith(service)) {
      const parts = opt.headers['x-021-proof'].split('.')
      assert.equal(parts[2], sign('cv021/v1.' + parts[0] + '.' + parts[1] + '.' + opt.body, key))
      assert.ok(!seen.has(parts[1]))
      seen.add(parts[1])
    }
    const b = JSON.parse(opt.body)
    const r = next(b)
    return r instanceof Response ? r : Response.json(r)
  })
  t.mock.method(globalThis, 'setTimeout', (fn, ...args) => {
    queueMicrotask(() => fn(...args.slice(1)))
    return 1
  })
  await assert.rejects(
    cv.projection(id(), () => 0),
    /Busy operation/,
  )
  assert.equal(count, 4)
  next = (b) => (b.action === 'apply' ? { conflict: true } : { cells, version: '5' })
  await assert.rejects(
    cv.tx((d) => {
      d.cfg.test = '1'
    }),
    /Revision conflict/,
  )
  assert.equal(count, 14)
  assert.equal(await cv.projection(id(), (d) => d.cfg.authority), 'center')
  next = (b) => (b.action === 'apply' ? new Response(null, { status: 409 }) : { cells, version: '3' })
  await assert.rejects(
    edge.tx((d) => {
      d.cfg.days = '3'
    }),
    /Concurrent updates/,
  )
  assert.equal(count, 27)
  for (const [reply, pattern] of [
    [new Response('not json', { status: 502 }), /502 $/],
    [Response.json({ code: '23505' }, { status: 422 }), /422 23505/],
  ]) {
    next = () => reply
    await assert.rejects(edge.health(), pattern)
  }
  await edge.close()
  await cv.close()
  const old = count
  await assert.rejects(cv.tx(() => 1, 'foreign'))
  await assert.rejects(edge.tx(() => 1, 'foreign'))
  assert.equal(count, old)
})
test('Old silhouettes are upgraded only for studio fixtures and never mutate tenant-owned flags', () => {
  const variants = ['C1-58', 'C2-OS', 'C3-OS'].map((k) => structuredClone(seed().variants[k]))
  for (const v of variants) {
    delete v.smallLogo
    delete v.frontLogo
  }
  variants[1].brand = 'Real'
  const r = evolve(
    variants.map((body) => ({ kind: 'variants', id: body.id, body })),
    (d) => Object.values(d.variants).map((v) => v.smallLogo),
    false,
  )
  assert.deepEqual(r.result, [true, undefined, true])
  assert.equal(r.updates.length, 0)
})
test('Preview cookies expire, logout clears the selection and invalid deployments fail closed', async (t) => {
  const clock = Date.now(),
    key = token()
  t.mock.timers.enable({ apis: ['Date'], now: clock })
  const cookies = {},
    req = { get: () => cookies.token },
    res = {
      cookie: (name, v) => {
        cookies.token = name + '=' + v
      },
      clearCookie: () => {
        delete cookies.token
      },
    }
  const visit = browseVisit(req, res, key)
  await visit.tx((d) => {
    get(d, visit.session.u).likes = ['C1-58']
  })
  assert.equal(browseVisit(req, res, key).session.u, visit.session.u)
  t.mock.timers.tick(day + 1)
  assert.notEqual(browseVisit(req, res, key).session.u, visit.session.u)
  visit.clear()
  assert.equal(cookies.token, undefined)
  assert.equal(browseRoute('PUT', '/ar/shop'), false)
  assert.throws(() => mode({ VERCEL: '1' }))
  hosted()
  const env = { ...process.env }
  delete env.VERCEL
  delete env.NODE_ENV
  delete env.CV021_MODE
  assert.ok(mode({ ...env, CV021_API_ORIGIN: 'http://127.0.0.1:3100' }).center)
  assert.throws(() => mode({ ...env, CV021_API_ORIGIN: 'http://example.invalid' }))
  assert.match(launchPage(true, true), /صيانة/)
  assert.match(launchPage(false, true), /maintenance/)
  clearEnv()
})
test('Catalog client validates branding, prices and redirects', async (t) => {
  assert.throws(() => new CVClient('http://store.example.invalid'))
  let value = { tenant: '021', variants: [{ id: 'demo', price: { LYD: 12000 } }] }
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url, shop + '/api/v1/catalog')
    assert.equal(opts.redirect, 'error')
    assert.equal(opts.headers['x-cv-brand-id'], '021')
    return Response.json(value)
  })
  const c = new CVClient(shop + '/shop')
  assert.deepEqual(await c.catalog(), value)
  value.tenant = 'elsewhere'
  await assert.rejects(c.catalog())
  value.tenant = '021'
  value.variants[0].price.LYD = 1.1
  await assert.rejects(c.catalog())
})
