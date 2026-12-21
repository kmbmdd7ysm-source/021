import { registerHooks } from 'node:module'
import { randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { assert, seed, user, day, checkout, ready, id, token, clearEnv } from './support.mjs'
import { hash } from '../../src/model.ts'
import { observe } from '../../tools/monitor.mjs'
import { callback } from '../../src/commerce.ts'

clearEnv()
// Only the Deno host and its two imports are replaced. Requests always enter the shipped handler.
async function handler(t, name) {
  const state = {
    token: token(),
    gate: true,
    revision: true,
    claim: true,
    queries: [],
    updates: [],
    deletes: [],
  }
  const sql = async (chunks, ...args) => {
    const text = chunks.join('?')
    state.queries.push(text)
    if (state.error) throw state.error
    if (text.includes('from cv021.gateway')) return state.token ? [{ verifier: hash(state.token) }] : []
    if (text.includes('from cv021.environment')) return state.gate ? [{ id: 'isolated-preview' }] : []
    if (text.includes('returning tenant')) return state.claim ? [{ tenant: '021' }] : []
    if (text.includes('from cv021.revision')) return state.revision ? [{ version: 2 }] : []
    if (text.includes('delete from cv021.records')) assert.deepEqual(JSON.parse(args[0]), state.deletes)
    if (text.includes('returning version')) return [{ version: 3 }]
    return []
  }
  sql.begin = (fn) => fn(sql)
  let endpoint
  globalThis.Deno = {
    env: {
      get: (k) => {
        assert.equal(k, 'SUPABASE_DB_URL')
        return 'isolated'
      },
    },
    serve: (fn) => (endpoint = fn),
  }
  globalThis.fixtureDriver = sql
  globalThis.fixtureBatch = state
  t.after(() => {
    delete globalThis.fixtureDriver
    delete globalThis.fixtureBatch
    delete globalThis.Deno
  })
  const hooks = registerHooks({
    resolve(spec, context, next) {
      if (spec === 'npm:postgres@3.4.7' || spec === './tasks.js') {
        const module =
          spec === './tasks.js'
            ? 'export const batch=()=>globalThis.fixtureBatch'
            : 'export default ()=>globalThis.fixtureDriver'
        return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(module) }
      }
      return next(spec, context)
    },
  })
  try {
    await import('../../supabase/functions/cv021-' + name + '/index.ts')
  } finally {
    hooks.deregister()
  }
  assert.equal(typeof endpoint, 'function')
  const call = async (data, headers = {}, method = 'POST') =>
    endpoint(
      new Request('https://local.example.invalid/', {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify(data) : undefined,
      }),
    )
  return { state, call }
}
test('Preview storage rejects missing scope, malformed requests and excessive payloads', async (t) => {
  const { state, call } = await handler(t, 'store')
  const auth = { authorization: 'Bearer ' + state.token }
  assert.equal((await call({})).status, 401)
  assert.equal((await call({}, { authorization: 'Bearer ' + token() })).status, 403)
  assert.equal((await call({}, { ...auth, 'content-length': '5000001' })).status, 413)
  state.gate = false
  assert.equal((await call({ action: 'health' }, auth)).status, 403)
  state.gate = true
  for (const data of [
    { action: 'admit', digest: 0, category: 'read' },
    { action: 'admit', category: 'write', digest: 'bad' },
    { action: 'catalog', subject: 'bad' },
    { action: 'asset', id: id(), digest: 'bad' },
    { action: 'asset', id: id(), digest: hash('sample'), version: 'bad' },
    { action: 'apply', updates: [{ kind: 'unexpected', id: '1' }], deletes: [] },
  ]) {
    assert.equal((await call(data, auth)).status, 400)
  }
  state.error = Object.assign(Error('service detail'), { code: '23514' })
  for (const code of ['23514', 'failed']) {
    const response = await call({ action: 'read' }, auth)
    assert.equal(response.status, 422)
    assert.deepEqual(await response.json(), { error: 'Request rejected', code })
    state.error = Error('private detail')
  }
})
test('Maintenance rolls back missing isolation or revision and never allows posting deletion', async (t) => {
  const { state, call } = await handler(t, 'maintain')
  const tick = { 'x-021-tick': randomBytes(32).toString('hex') }
  assert.equal((await call(null, {}, 'GET')).status, 405)
  assert.equal((await call(null)).status, 401)
  for (const key of ['gate', 'revision']) {
    state[key] = false
    assert.equal((await call({}, tick)).status, 503)
    state[key] = true
  }
  state.deletes = [{ kind: 'posts', id: id() }]
  assert.equal((await call({}, tick)).status, 503)
  assert.ok(!state.queries.some((sql) => sql.includes('delete from')))
  for (const deletes of [[], [{ kind: 'rows', id: id() }]]) {
    state.queries = []
    state.deletes = deletes
    assert.equal((await call({}, tick)).status, 204)
    assert.equal(
      state.queries.some((sql) => sql.includes('version=version+1')),
      deletes.length > 0,
    )
  }
})
test('Monitoring identifies overdue unsettled card and legacy COD balances and fails closed without a target', () => {
  const d = seed(),
    o = checkout(d, [ready], { method: 'card' }, user)
  callback(d, {
    order: o.id,
    event: id(),
    reference: id(),
    amount: o.due,
    status: 'paid',
    currency: o.currency,
  })
  const cash = checkout(d)
  o.at = cash.at = Date.now() - 8 * day
  const result = observe(d, Date.now())
  assert.ok(result.alert)
  assert.equal(result.signals.unmatchedAfterSevenDays, 1)
  const child = spawnSync(process.execPath, [...process.execArgv, 'tools/monitor.mjs'], {
    env: { ...process.env, SUITE: 'monitor-cli' },
    encoding: 'utf8',
  })
  assert.equal(child.status, 1)
  assert.match(child.stderr, /preview check failed/)
  assert.equal(child.stdout, '')
})
