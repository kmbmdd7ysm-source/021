import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed, id, get, all, row } from '../src/model.ts'
import { add, cancel, hold, prices, fingerprint } from '../src/commerce.ts'
import { bulk, receive } from '../src/operations.ts'
import { context } from '../src/ui.ts'
import { operate } from '../src/office.ts'
import { locations, transferUnits } from '../src/locations.ts'
import { catalog } from '../src/projection.ts'
import { publicOrigin, publicProducts } from '../src/contracts.ts'
import { commerce } from '../src/shop.ts'
import { evolve } from '../src/store.ts'
test('Location balances survive split picking, cancellation, receiving, damage and duplicate submission', () => {
  const d = seed(),
    sku = 'C1-56',
    v = d.variants[sku],
    home = v.location
  const staff = context(d, 'operator', 'ar', 'cv', {}, 'csrf', 'warehouse', 'worker')
  const act = (op: string, b: Record<string, string>) =>
    operate(staff, { key: sku, op, reason: 'Cycle count', ...b })
  act('stock', { n: '5', location: home })
  act('transfer', { from: home, location: 'رف ٢', n: '4' })
  assert.equal(v.available, 5)
  assert.throws(() => act('transfer', { from: home, location: 'رف ٢', n: '2' }))
  assert.throws(() => bulk(d, sku + ',2', true))
  const bins = [
    { place: home, qty: 1 },
    { place: 'رف ٢', qty: 4 },
  ]
  assert.deepEqual(locations(v), bins)
  add(d, 'guest', sku, 3)
  const fields = {
    key: id(),
    method: 'bank',
    city: 'Tripoli',
    address: 'Trial street',
    phone: '0911234567',
  }
  const f = { ...fields, quote: fingerprint(prices(d, fields, get(d, 'guest').bag, 'guest')) }
  const order = hold(d, 'guest', f)
  assert.equal(hold(d, 'guest', f).id, order.id)
  assert.equal(v.available, 2)
  assert.deepEqual(order.lines[0].picks, [
    { place: home, qty: 1 },
    { place: 'رف ٢', qty: 2 },
  ])
  cancel(d, order)
  assert.deepEqual(locations(v), bins)
  act('damage', { n: '1', location: 'رف ٢' })
  assert.equal(v.damaged, 1)
  receive(d, sku, 2, 70000, 100, 200, 50, 'trial', 'رف ٢')
  assert.deepEqual(locations(v), [
    { place: home, qty: 1 },
    { place: 'رف ٢', qty: 5 },
  ])
  assert.equal(v.available, 6)
  const tx = evolve(
    [{ kind: 'variants', id: sku, body: structuredClone(v) }],
    (state) => transferUnits(state.variants[sku], home, 'نقل', 1),
    false,
  )
  const movement = tx.updates.find((x) => x.kind === 'events')
  assert(movement && JSON.stringify(movement.body).includes('نقل'))
  assert(!JSON.stringify(catalog(d, 'guest')).includes('رف ٢'))
})
test('Only owner controls maintenance. Pauses checkout and indexing while protecting private releases', () => {
  const d = seed(),
    sku = 'C1-56'
  const ctx = context(d, 'staff', 'en', 'cv', {}, 'csrf', 'owner', 'manager')
  const config = (key: string, value: string, role = 'owner') =>
    operate({ ...ctx, role }, { key, op: 'config', value, reason: 'Store settings' })
  const env = {
    VERCEL: '1',
    VERCEL_ENV: 'production',
    CV021_RELEASE: 'approved',
    CV021_MODE: 'live',
    CV021_STOREFRONT_ORIGIN: 'https://shop.example.invalid',
  }
  assert.equal(publicOrigin(d, env), '')
  assert.throws(() => config('displayMode', 'coming', 'marketing'))
  assert.throws(() => config('displayMode', 'live'))
  add(d, 'buyer', sku, 1)
  config('displayMode', 'maintenance')
  assert.equal(catalog(d, 'buyer').variants.length, 0)
  assert.throws(() => prices(d, { method: 'bank' }, get(d, 'buyer').bag, 'buyer'))
  assert.throws(() => add(d, 'buyer', sku, 1))
  config('displayMode', 'normal')
  assert.equal(get(d, 'buyer').bag[0].qty, 1)
  d.cfg.authority = 'center'
  for (const v of all(d.variants)) v.publication = 'published'
  assert.equal(publicOrigin(d, env), '')
  config('searchIndex', 'on')
  assert.equal(publicOrigin(d, env), env.CV021_STOREFRONT_ORIGIN)
  assert.equal(publicOrigin(d, { ...env, VERCEL_ENV: 'preview' }), '')
  assert.equal(publicOrigin(d, { ...env, CV021_MODE: 'prelaunch' }), '')
  row(d, 'drop', 'manager', { sku }, 'approved')
  d.variants['C1-58'].publication = 'archived'
  assert(!publicProducts(d).includes('product/' + sku))
  assert(!publicProducts(d).includes('product/C1-58'))
  assert(publicProducts(d).length > 0)
  config('displayMode', 'coming')
  assert.equal(publicOrigin(d, env), '')
})
test('A published product can be inspected without any active delivery lanes. No purchase action is shown', () => {
  const d = seed()
  d.routes = {}
  for (const lang of ['ar', 'en']) {
    const html = commerce(context(d, 'guest', lang, 'product/C1-56', {}, 'csrf'))!
    assert.match(html, /data-pic/)
    assert.doesNotMatch(html, /\/do\/add|undefined/)
    assert.ok(
      html.includes(
        lang === 'ar' ? 'التوصيل غير متاح لهذا المنتج.' : 'Delivery is unavailable for this item.',
      ),
    )
  }
})
