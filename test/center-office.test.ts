import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import { ownerCommand } from '../src/center-office.ts'
import { centerAdapter } from '../src/center.ts'
import { evolve } from '../src/store.ts'
import { post, sign } from '../src/commerce.ts'
import { office } from '../src/office.ts'
import { context } from '../src/ui.ts'
import { seed } from '../src/model.ts'

test('signed 021 owner access reuses every office section with no read-side changes, and commits once', async (t) => {
  const secret = randomBytes(36).toString('hex')
  const store = centerAdapter('https://center.invalid', secret, 'live')
  const cells = evolve(
    [],
    (d) => {
      d.cfg.authority = 'center'
      post(d, 'cost', 'Inventory', 'Capital', 15500)
    },
    true,
  ).updates
  let applies = 0,
    revision = 8
  const nonces = new Set<string>()
  t.mock.method(globalThis, 'fetch', async (_: string, options: RequestInit) => {
    const proof = new Headers(options.headers).get('x-021-proof')!.split('.')[1]
    assert.ok(!nonces.has(proof))
    nonces.add(proof)
    const b = JSON.parse(String(options.body))
    if (b.action === 'admit') return Response.json({ retry: 0 })
    if (b.action === 'grant')
      return Response.json({
        ok: b.grant === 'g' && b.staff === 'A' && b.role === 'owner' && b.sid === 's',
      })
    if (b.action === 'read') return Response.json({ cells, version: String(revision) })
    assert.equal(b.action, 'apply')
    assert.equal(b.version, '8')
    assert.ok(
      b.updates.some(
        (x: { kind: string; id: string; body: string }) =>
          x.kind === 'cfg' && x.id === 'fx' && x.body === '9500',
      ),
    )
    assert.ok(b.updates.some((x: { kind: string }) => x.kind === 'audit'))
    assert.ok(!b.updates.some((x: { kind: string }) => x.kind === 'profiles'))
    applies++
    revision++
    return Response.json({ ok: true })
  })
  const run = async (params: object = {}, overrides: object = {}, bad = false) => {
    const nonce = randomUUID()
    const raw = JSON.stringify({
      tenant: '021',
      staff: 'A',
      grant: 'g',
      role: 'owner',
      nonce,
      sid: 's',
      expires: Date.now() + 20000,
      input: { action: 'owner', kind: 'view', lang: 'en', ...params },
      ...overrides,
    })
    const blocked = () => {
      throw Error('unexpected external service')
    }
    const result = await ownerCommand(
      store,
      secret,
      raw,
      bad ? '' : sign('cv021/owner/v1.' + raw, secret),
      { safeImage: blocked, ownerRefund: blocked, parcelLabel: blocked },
    )
    if (result.status === 200) assert.ok(nonces.has(nonce))
    return result
  }
  assert.equal((await run({}, {}, true)).status, 403)
  assert.equal((await run({}, { expires: Date.now() - 1 })).status, 403)
  assert.equal((await run({}, { tenant: 'another' })).status, 400)
  assert.equal(nonces.size, 0)
  assert.equal((await run({}, { grant: 'invalid' })).status, 403)
  const { value } = (await run()).data as { value: { tabs: Record<string, string> } }
  assert.equal(Object.keys(value.tabs).length, 17)
  const controls = (html: string) => Array.from(html.matchAll(/name="op" value="([^"]+)"/g), (m) => m[1])
  const ops = new Set<string>()
  for (const lang of ['ar', 'en'])
    for (const tab of Object.keys(value.tabs)) {
      const result = await run({ lang, tab })
      assert.equal(result.status, 200, lang + ' ' + tab)
      const { value: v, version } = result.data as {
        version: string
        value: { register?: { key: string }; actions: string[]; items: { body: string }[] }
      }
      assert.equal(version, '8')
      if (tab === 'journal') {
        assert.match(JSON.stringify(v.items), /15\.50/)
        assert.doesNotMatch(JSON.stringify(v.items), /&lt;bdi/)
        continue
      }
      const d = seed()
      d.cfg.authority = 'center'
      post(d, 'cost', 'Inventory', 'Capital', 15500)
      const web = office(context(d, 'local', lang, 'cv', { tab }, '', 'owner', 'A'))
      const native = controls(v.actions.join('') + v.items.map((x) => x.body).join(''))
      if (tab === 'till') {
        assert.match(v.register!.key, /^[\w-]{24}$/)
        native.push('pos')
      }
      assert.deepEqual(native.sort(), controls(web).sort(), tab)
      native.forEach((x) => ops.add(x))
    }
  assert.ok(ops.size > 15)
  assert.equal((await run({ kind: 'media', asset: '/barcode/12345678' })).status, 200)
  assert.equal((await run({ kind: 'media', asset: 'https://other.invalid' })).status, 400)
  assert.equal((await run({ kind: 'export' })).status, 200)
  assert.equal((await run({ kind: 'journal' })).status, 200)
  const write = (op: string, reason = 'owner test') =>
    run({ kind: 'run', version: '8', fields: { op, key: 'fxDecimal', value: '9.5', reason } })
  for (const op of ['pos', 'openingConsent', 'apply', 'stripeRefund'])
    assert.equal((await write(op)).status, 400)
  assert.equal((await write('config', '')).status, 400)
  assert.equal(applies, 0)
  assert.equal((await write('config')).status, 200)
  assert.equal((await write('config')).status, 409)
  assert.equal(applies, 1)
})
