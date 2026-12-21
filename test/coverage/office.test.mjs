import test from 'node:test'
import {
  assert,
  ctx,
  admin,
  all,
  user,
  seed,
  get,
  day,
  id,
  ready,
  pre,
  checkout,
  row,
  clearEnv,
} from './support.mjs'
import { office } from '../../src/office.ts'
import { hash } from '../../src/model.ts'
import { bulk, pos, receive, rotate } from '../../src/operations.ts'
import { tap, visiblePhoto, venues, venueForm } from '../../src/field.ts'
import { post, proof, callback } from '../../src/commerce.ts'
import { asset, mediaOrigin } from '../../src/studio.ts'
import { chartNotes } from '../../src/charts.ts'
import { layout, mediaFiles } from '../../src/content.ts'
import { exportProducts } from '../../src/desk.ts'
import { equipmentShelf, compatible, specs } from '../../src/catalog.ts'
import { renderNotice, prepareNotice } from '../../src/notices.ts'
clearEnv()
const last = (d, kind) =>
  all(d.rows)
    .filter((r) => r.kind === kind)
    .at(-1)
const view = (d, tab, role = 'owner', q = {}, lang = 'en') => {
  const out = office(ctx(d, 'cv', { tab, ...q }, role, lang))
  assert.ok(out.includes('data-office'), tab)
  assert.ok(out.includes('id="results"'))
  return out
}
const privateImage = (d) => row(d, 'private', user, { body: 'fixture' }, 'uploaded', Date.now() + day)
const title = { en: 'Trial collection', ar: 'مجموعة تجريبية' }
const windowFor = () => ({
  start: new Date(Date.now() - 60000).toISOString().slice(0, -1),
  end: new Date(Date.now() + day).toISOString().slice(0, -1),
})
const make = (d, program, more = {}) => {
  admin(
    d,
    'program',
    '',
    {
      ...title,
      ...windowFor(),
      program,
      slug: 'event-' + program,
      sku: ready,
      other: pre,
      limit: '1',
      percent: '5',
      rights: 'trial',
      ...more,
    },
    'marketing',
  )
  return last(d, program)
}
function item(d, extra = {}) {
  const v = d.variants[ready]
  return {
    key: 'T-021',
    model: 'LAB-1',
    sku: 'lab-1',
    size: 'OS',
    brand: 'Trial',
    barcode: '99001021',
    style: v.style,
    location: 'T1',
    supplier: 'Sample',
    batch: 'A',
    collection: 'Trial',
    material: v.material,
    closure: 'fitted',
    curve: 'soft',
    height: 'tall',
    care: 'dry',
    careAr: 'جاف',
    rights: 'fixture',
    kind: 'cap',
    crown: 'navy',
    thread: 'cream',
    brim: 'blue',
    cost: '36000',
    lyd: '100000',
    usd: '1900',
    front: mediaFiles[0],
    rear: mediaFiles[1],
    ...title,
    ...extra,
  }
}
test('Catalog publication checks rights, versioned fit charts, a typed import and bulk inventory', () => {
  const d = seed(),
    fields = item(d)
  const key = fields.key
  assert.throws(() => admin(d, 'register', key, fields, 'service'))
  admin(d, 'register', key, fields)
  const v = d.variants[key]
  assert.equal(v.publication, 'published')
  admin(d, 'details', key, { ...title, n: '2', related: ready + ', ' + pre + ',' + pre })
  assert.deepEqual(v.related, [ready, pre])
  assert.throws(() => admin(d, 'details', key, { ...title, n: '2', related: key }))
  admin(d, 'product', key, { ...title, mode: 'ready', collection: 'Sample', n: '0' })
  const reminder = row(d, 'reminder', user, { sku: key }, 'active')
  admin(d, 'stock', key, { n: '6' }, 'warehouse')
  admin(d, 'warehouse', key, { n: '3' }, 'warehouse')
  assert.equal(v.threshold, 3)
  assert.equal(reminder.state, 'triggered')
  assert.equal(all(d.jobs).filter((j) => j.kind === 'restock').length, 1)
  admin(d, 'transfer', key, { location: 'T2', n: '1' })
  const data = key + ',4\n' + ready + ',9'
  assert.ok(view(d, 'stock', 'warehouse', { data }).includes('digest'))
  const digest = hash(JSON.stringify(bulk(d, data)))
  assert.throws(() => admin(d, 'bulk', key, { data, digest: 'stale' }))
  admin(d, 'bulk', key, { data, digest })
  assert.equal(v.available, 4)
  assert.throws(() => admin(d, 'bulk', key, { data, digest }))
  assert.throws(() => admin(d, 'import', '', { data: '{' }))
  const imported = item(d, { key: 'T-022', sku: 'lab-2', barcode: '99001022', size: 'S' })
  admin(d, 'import', '', { data: JSON.stringify([imported]) })
  assert.equal(d.variants['T-022'].publication, 'draft')
  assert.ok(JSON.stringify(exportProducts(d)).includes('T-022'))
  for (const [version, unit, data] of [
    ['v1', 'in', 'OS,21,23'],
    ['v2', 'cm', 'OS,55,57\nS,50,54'],
    ['v3', 'cm', 'OS,55,57\nS,50,54'],
  ]) {
    const fields = { version, unit, data, source: 'sample guide', verified: 'yes' }
    admin(d, 'chart', key, fields)
    assert.throws(() => admin(d, 'chart', key, fields))
  }
  assert.deepEqual(v.cm, [55, 57])
  assert.match(view(d, 'charts'), /sample guide/)
  get(d, user).cm = 56
  assert.ok(chartNotes(ctx(d, 'fit'), [v, d.variants['T-022']]))
  assert.match(view(d, 'register'), /Barcode/)
  assert.match(view(d, 'stock', 'owner', { filter: key }), /T-021/)
  assert.match(view(d, 'stock', 'owner', { at: '12' }), /Previous/)
  assert.ok(!view(d, 'stock', 'fulfillment').includes('name="digest"'))
  d.cfg.authority = 'center'
  assert.match(view(d, 'register'), /Save.*draft/)
  admin(d, 'publication', key, { state: 'draft' })
  assert.throws(() => admin(d, 'publication', key, { state: 'published' }))
  for (const slot of ['front', 'front', 'back', 'extra']) {
    const media = privateImage(d)
    admin(d, 'catalogImage', key, { media: media.id, rights: 'Trial rights', slot })
    assert.equal(media.kind, 'catalog image')
  }
  assert.ok(
    all(d.rows).some((x) => x.kind === 'catalog image' && x.state === 'withdrawn' && !x.data.body),
  )
  admin(d, 'publication', key, { state: 'published' })
  assert.equal(v.publication, 'published')
  assert.ok(
    view(d, 'stock').includes('T-021') ||
      view(d, 'stock', 'owner', { filter: 'T-021' }).includes('T-021'),
  )
})
test('Equipment compatibility requires material, style, capacity and a published compatible cap', async () => {
  const d = seed(),
    v = d.variants[ready]
  const extras = {
    kind: 'travel',
    materials: v.material,
    styles: v.style,
    capacity: '2',
    dimensions: '12x12x12',
    reference: 'checked',
  }
  const fields = item(d, extras)
  admin(d, 'register', fields.key, fields)
  const e = d.variants[fields.key]
  assert.ok(compatible(e, v, 2))
  assert.ok(!compatible(e, v, 3))
  assert.ok(!compatible(e, { ...v, material: 'Unsupported' }))
  e.mode = 'ready'
  e.available = 2
  const c = ctx(d, 'shop')
  assert.ok(specs(c, e))
  assert.ok(equipmentShelf(c))
  e.limited = true
  assert.ok(JSON.stringify(exportProducts(d)).includes('12x12x12'))
  for (const q of [
    { type: 'travel', base: ready, quantity: '1' },
    { base: ready },
    { type: 'care' },
    { base: 'missing' },
  ])
    assert.ok(equipmentShelf(ctx(d, 'equipment', q)))
  const { commerce, home } = await import('../../src/shop.ts')
  assert.match(commerce(ctx(d, 'product/' + e.id)), /12x12x12/)
  d.variants = { [e.id]: e }
  assert.ok(!home(ctx(d, '')).includes('Shop by style</h2>'))
  d.variants[ready] = v
  assert.throws(() =>
    admin(
      d,
      'register',
      'T-040',
      item(d, {
        ...extras,
        key: 'T-040',
        barcode: '79000000',
        model: 'T-040',
        sku: 'T40',
        styles: undefined,
      }),
    ),
  )
})
test('Studio assets and scheduled page versions require a licensed 021 media origin', () => {
  const d = seed(),
    v = d.variants[ready]
  v.publication = 'published'
  process.env.CV021_MEDIA_ORIGIN = 'https://images.example.invalid'
  try {
    const base = mediaOrigin() + '/021/'
    const rights = 'license fixture',
      mesh = base + 'trial/model.glb',
      film = base + 'movie.webm'
    assert.equal(mediaOrigin({ CV021_MEDIA_ORIGIN: 'https://invalid' }), '')
    for (const invalid of [
      { mesh },
      { mesh: film, rights },
      { film: mesh, rights },
      { mesh: base + '../other.glb', rights },
      { mesh: base + 'a'.repeat(221) + '.glb', rights },
      { mesh: 'https://other.invalid/021/cap.glb', rights },
      {},
    ])
      assert.throws(() => admin(d, 'studio', ready, invalid))
    for (const inputs of [
      { mesh, rights },
      { film, rights },
      { film, mesh, rights },
    ]) {
      admin(d, 'studio', ready, inputs)
      for (const k of ['mesh', 'film']) assert.equal(asset(v, k), inputs[k] || '')
    }
    assert.match(view(d, 'stock', 'owner', { filter: ready }), /Remove both media references/)
    assert.match(view(d, 'stock', 'owner', { filter: pre }), /Product video and model/)
    delete v.studio.film
    const data = {
      ...title,
      ...windowFor(),
      link: 'shop',
      slot: 'poster',
      image: mediaFiles[0],
      showcase: ready,
      sequence: ready + ',' + pre,
    }
    admin(d, 'layout', '', data, 'marketing')
    const revision = last(d, 'layout')
    assert.ok(layout(d, 'poster', revision.id))
    admin(d, 'schedule', revision.id, {}, 'marketing')
    assert.equal(layout(d, 'poster').showcase, ready)
    admin(d, 'publish', '', data, 'marketing')
    assert.ok(view(d, 'content', 'marketing').includes('Trial collection'))
    admin(d, 'withdraw', last(d, 'revision').id)
    d.cfg.authority = 'center'
    const media = privateImage(d)
    admin(d, 'catalogImage', ready, { media: media.id, rights, slot: 'front' })
    assert.ok(view(d, 'content', 'marketing').includes(media.link))
    admin(d, 'layout', '', { ...data, image: media.link })
    assert.equal(last(d, 'layout').data.image, media.link)
    admin(d, 'studio', ready, { remove: 'yes' })
    assert.equal(asset(v, 'mesh'), '')
  } finally {
    delete process.env.CV021_MEDIA_ORIGIN
  }
})
test('Permissions, route exclusions, configuration bounds, packaging revisions and period lock', () => {
  const d = seed()
  row(d, 'sample', user)
  for (const [key, value] of Object.entries({
    fx: '501',
    deposit: '35',
    valuation: 'FIFO',
    start: 'supplier',
    deliveryCash: 'on',
    depositChecks: 'single',
    bankChecks: 'dual',
    balanceWindow: 'packing',
    shippingTiming: 'now',
    launch: '0',
    coupon: 'SAMPLE',
    tiers: '0,10,20,30',
    production: 'off',
    trained: 'sandbox',
  })) {
    admin(d, 'config', key, { value })
    assert.equal(d.cfg[key], value)
  }
  assert.throws(() => admin(d, 'config', 'currency-unknown', { value: 'LYD' }))
  assert.throws(() => admin(d, 'config', 'deposit', { value: '0' }))
  const route = {
    ar: 'تجريبي',
    carrier: 'Trial',
    currency: 'LYD',
    n: '100',
    days: '2',
    active: 'yes',
    cod: 'yes',
  }
  admin(d, 'route', 'Test Route', route)
  assert.deepEqual(d.routes['Test Route'].exclude, [])
  admin(d, 'route', 'Test Route', {
    ...route,
    country: 'LY',
    expense: '95',
    exclude: ready + ', ' + pre,
  })
  assert.deepEqual(d.routes['Test Route'].exclude, [ready, pre])
  assert.throws(() => admin(d, 'route', 'Test Route', { ...route, exclude: 'absent' }))
  const pack = {
    supplier: 'Trial',
    material: 'Paper',
    reference: 'Specification',
    length: '85',
    width: '60',
    height: '21',
    n: '3100',
  }
  admin(d, 'packSpec', 'single', pack)
  const spec = last(d, 'packSpec')
  admin(d, 'packSpec', 'single', { ...pack, height: '22' })
  assert.equal(spec.state, 'superseded')
  assert.equal(last(d, 'packSpec').data.mm, '85 × 60 × 22')
  assert.match(view(d, 'config', 'owner', { filter: 'Test Route' }), /Test Route/)
  assert.match(view(d, 'history', 'owner', { filter: 'packSpec' }), /packSpec/)
  assert.throws(() => view(d, 'config', 'marketing'))
  assert.throws(() => office(ctx(d, 'cv')))
  const closed = String(Date.now() - 1)
  admin(d, 'period', '', { value: closed }, 'finance')
  assert.equal(d.cfg.closed, closed)
  assert.throws(() => admin(d, 'period', '', { value: '0' }, 'finance'))
})
test('Purchasing, partial landed invoices, payables, partner collection, replay and till review', () => {
  const d = seed(),
    v = d.variants[ready]
  admin(d, 'purchase', ready, { n: '3', supplier: 'Supplier' }, 'purchasing')
  const po = last(d, 'PO')
  const line = { n: '1', total: '56000', freight: '10', customs: '5', handling: '10' }
  admin(d, 'receive', po.id, line, 'warehouse')
  assert.equal(po.state, 'partial')
  d.cfg.authority = 'center'
  assert.throws(() => admin(d, 'receive', po.id, line))
  admin(d, 'receive', po.id, {
    ...line,
    n: '2',
    invoice: 'Trial-02',
    currency: 'LYD',
    fx: '500',
    location: 'Q2',
  })
  assert.equal(po.state, 'received')
  assert.throws(() => admin(d, 'config', 'valuation', { value: 'WEIGHTED' }))
  const suggestion = row(d, 'suggestion', '021', { sku: ready, qty: '1' }, 'for purchasing review')
  assert.match(view(d, 'queue', 'purchasing'), /Review proposed PO/)
  admin(d, 'procure', suggestion.id, { reject: 'yes' }, 'purchasing')
  assert.equal(suggestion.state, 'rejected')
  const payable = all(d.posts).find((x) => x.credit === 'Supplier payable')
  const receivable = post(d, 'trial', 'Partner receivable', 'Partner payable', 5600)
  const input = { reference: id(), fx: '500' }
  admin(d, 'remit', payable.id, input, 'finance')
  assert.throws(() => admin(d, 'recovery', receivable.id, input, 'finance'))
  assert.match(view(d, 'finance', 'finance'), /Confirm recovered commission/)
  admin(d, 'recovery', receivable.id, { reference: id() }, 'finance')
  assert.throws(() => admin(d, 'recovery', receivable.id, { reference: id() }, 'finance'))
  admin(d, 'cost', 'trial', { account: 'Fees', n: '25' }, 'finance')
  assert.equal(last(d, 'remittance').state, 'recovered')
  const failed = row(d, 'refund', user, { attempt: '4' }, 'failed', Date.now() + day, 'jobs')
  assert.match(view(d, 'finance', 'finance'), /Retry/)
  admin(d, 'replay', failed.id, {}, 'finance')
  assert.equal(failed.data.attempt, '0')
  const shift = pos(d, 'trial-owner', v.barcode, v.price.LYD)
  assert.match(view(d, 'till'), /Close and compare/)
  admin(d, 'closeShift', shift.id, { n: String(v.price.LYD) })
  for (const tab of ['till', 'finance', 'dashboard', 'analytics', 'queue'])
    assert.ok(view(d, tab).includes('trial-owner'))
})

test('Tag activation requires readback and replacement invalidates the old QR', () => {
  const d = seed(),
    pass = row(
      d,
      'passport',
      user,
      { order: 'fixture', sku: ready, card: '12' },
      'owned',
      Date.now() + day,
    )
  const run = (task, tag = '', confirm = '') =>
    admin(d, 'tags', pass.id, { task, tag, confirm }, 'warehouse')
  assert.match(view(d, 'tags', 'warehouse'), /Provision tag/)
  run('prepare')
  const tag = last(d, 'tag')
  assert.match(view(d, 'tags'), /Activate after readback/)
  assert.throws(() => run('activate', tag.id, 'wrong'))
  run('activate', tag.id, tag.link)
  assert.equal(tap(d, tag.link), pass.link)
  assert.match(view(d, 'tags'), /Replace/)
  run('replace', tag.id)
  assert.throws(() => tap(d, tag.link))
  const replacement = last(d, 'tag')
  assert.equal(replacement.data.replaces, tag.id)
  run('revoke', replacement.id)
  assert.throws(() => tap(d, replacement.link))
})
test('Partner venue approval, sample return, attribution visibility and independent inspection', () => {
  const d = seed(),
    v = d.variants[ready],
    available = v.available
  assert.match(venueForm(ctx(d, 'cv', {}, 'marketing')), /name="partner"/)
  const partner = make(d, 'partner')
  assert.throws(() => admin(d, 'approve', partner.id, { next: 'approved' }))
  const details = {
    contract: 'Trial only',
    location: 'Test Site',
    locationAr: 'تجريبي',
    partner: 'trial-partner',
    points: '12',
  }
  admin(d, 'venue', partner.id, details, 'marketing')
  assert.ok(!view(d, 'partner', 'partner').includes('/code/partner/'))
  admin(d, 'approve', partner.id, { next: 'approved' }, 'marketing')
  assert.match(venues(ctx(d, 'partners'), 'partner'), /Test Site/)
  const hunt = make(d, 'hunt')
  admin(d, 'venue', hunt.id, { ...details, lat: '1', lng: '2' })
  admin(d, 'approve', hunt.id, { next: 'approved' })
  assert.match(venues(ctx(d, 'hunt', {}, '', 'ar'), 'hunt'), /openstreetmap/)
  const movement = (task) => admin(d, 'samples', partner.id, { task, sku: ready }, 'warehouse')
  movement('issue')
  assert.throws(() => movement('issue'))
  assert.equal(v.available, available - 1)
  assert.match(view(d, 'tags'), /Sample movement/)
  movement('return')
  assert.equal(last(d, 'sample').state, 'inspection')
  admin(d, 'inspection', ready, { n: '1' })
  assert.equal(v.available, available)
  const order = checkout(d)
  row(
    d,
    'attribution',
    user,
    { source: partner.id, order: order.id, amount: '415', currency: 'LYD', post: 'payment-fixture' },
    'pending',
  )
  row(d, 'remittance', 'trial-finance', { item: 'payment-fixture' })
  const html = view(d, 'partner', 'partner')
  assert.match(html, /415/)
  assert.ok(html.includes('/code/partner/'))
  assert.ok(!html.includes(order.phone))
  assert.throws(() => view(d, 'orders', 'partner'))
})
test('Model release depends on campaign rights, expiry and withdrawal of linked private media', () => {
  const d = seed(),
    file = privateImage(d)
  const campaign = make(d, 'campaign')
  const payload = {
    sku: ready,
    credit: 'Test',
    location: 'Studio',
    text: 'Trial only',
    release: 'fixture',
    confirmed: 'yes',
    media: file.id,
  }
  admin(d, 'modelPhoto', 'model', payload, 'marketing')
  const photo = last(d, 'submission')
  const review = { next: 'approved', license: 'trial only', checked: 'yes', campaign: campaign.id }
  assert.throws(() => admin(d, 'review', photo.id, review))
  admin(d, 'approve', campaign.id, { next: 'approved' })
  assert.match(view(d, 'queue', 'marketing'), /Approved campaign/)
  admin(d, 'review', photo.id, review, 'marketing')
  assert.ok(visiblePhoto(d, photo))
  admin(d, 'approve', campaign.id, { next: 'closed' })
  assert.ok(!visiblePhoto(d, photo))
  admin(d, 'review', photo.id, { next: 'closed' }, 'marketing')
  assert.equal(d.rows[file.id], undefined)
  assert.equal(d.rows[photo.id], undefined)
  const collab = make(d, 'collab', { contributor: 'tester', discipline: 'artist' })
  admin(d, 'approve', collab.id, { next: 'approved', response: 'Cleared in fixture' }, 'marketing')
  assert.equal(collab.state, 'rights cleared')
  assert.match(view(d, 'finance', 'finance'), /Trial collection/)
})
test('Shipment assignment, delayed notices, return costs, and service-only notes', () => {
  const d = seed(),
    o = checkout(d),
    n = '0'
  const p = get(d, user)
  p.member = true
  const note = 'Internal note for test'
  admin(d, 'orderNote', o.id, { text: note }, 'service')
  for (const driver of ['First', 'Second']) admin(d, 'assign', o.id, { driver, n }, 'fulfillment')
  assert.deepEqual(
    all(d.rows)
      .filter((x) => x.kind === 'dispatch')
      .map((x) => x.state),
    ['superseded', 'assigned'],
  )
  assert.ok(view(d, 'orders', 'service').includes(note))
  assert.ok(!view(d, 'orders', 'fulfillment').includes('name="account"'))
  o.parcels[0].eta = Date.now() - day
  row(d, 'watch', user, { sku: ready })
  row(d, 'points', user, { sku: ready, n: '10' }, 'earned', Date.now() + day)
  assert.ok(view(d, 'people').includes(hash(user).slice(0, 10)))
  assert.ok(view(d, 'analytics', 'marketing').includes(o.id))
  const parcel = (event, days) =>
    admin(d, 'parcel', o.id, { event, reference: id(), n, days }, 'fulfillment')
  admin(d, 'ship', o.id, { n, stage: 'packing' }, 'fulfillment')
  parcel('tracking')
  admin(d, 'ship', o.id, { n, stage: 'courier' }, 'fulfillment')
  parcel('failed')
  assert.ok(view(d, 'orders', 'fulfillment').includes('failed'))
  parcel('retry', '2')
  parcel('failed')
  parcel('returning')
  parcel('returned')
  const failed = last(d, 'failed delivery')
  assert.match(view(d, 'finance'), /Reconcile return/)
  admin(d, 'returnCost', failed.id, { document: id(), n: '50' }, 'finance')
  assert.equal(failed.state, 'reconciled')
  assert.ok(!view(d, 'finance').includes('Reconcile return'))
  assert.equal(o.status, 'cancelled')
})
test('Live collection forms separate confirmed installments, legacy COD, gift recipient and black box checks', () => {
  const d = seed()
  const ship = (o, stage) => admin(d, 'ship', o.id, { stage, n: '0' }, 'fulfillment')
  const delivered = checkout(d)
  for (const stage of ['packing', 'courier', 'delivered']) ship(delivered, stage)
  const part = delivered.installments[0]
  admin(
    d,
    'collectPart',
    delivered.id,
    { installment: part.id, reference: id(), n: String(part.amount) },
    'finance',
  )
  assert.ok(view(d, 'orders', 'finance').includes(part.id))
  admin(d, 'statement', delivered.id, {
    kind: 'cod',
    amount: String(part.amount),
    currency: 'LYD',
    fee: '0',
    reference: id(),
    installment: part.id,
  })
  const legacy = checkout(d)
  delete legacy.installments
  delete legacy.schedule
  for (const stage of ['packing', 'courier', 'delivered']) ship(legacy, stage)
  admin(d, 'settle', legacy.id, { n: '5' }, 'finance')
  assert.equal(legacy.pay, 'settled')
  assert.ok(view(d, 'dashboard', 'purchasing').includes(ready))
  const gift = checkout(d, [ready], { wrap: 'gift', method: 'bank' })
  proof(d, user, gift.id, 'fixture-proof')
  row(d, 'private', user, { order: gift.id, receipt: gift.receipt }, 'private', Date.now() + day)
  assert.match(view(d, 'orders', 'owner'), /Verify transfer/)
  admin(d, 'verify', gift.id, { reference: 'fixture-proof' })
  assert.throws(() => ship(gift, 'packing'))
  row(d, 'recipient', user, { order: gift.id }, 'ready', Date.now() + day)
  ship(gift, 'packing')
  row(d, 'points', user, { n: '9000000' }, 'earned', Date.now() + day)
  d.variants[ready].price.LYD = 550000
  const premium = checkout(d, [ready], { wrap: 'black' })
  ship(premium, 'packing')
  assert.ok(view(d, 'orders').includes('blackQC'))
  admin(
    d,
    'blackQC',
    premium.id,
    { sku: ready, serial: 'TRIAL-012', padded: 'yes', verified: 'yes', magnets: 'yes' },
    'fulfillment',
  )
  assert.match(view(d, 'orders'), /TRIAL-012/)
  row(d, 'store credit', user, { order: legacy.id, currency: 'LYD', amount: '5' }, 'issued')
  assert.ok(view(d, 'finance').includes('issued'))
})
test('Bilingual templates suppress non-consenting jobs and show separate supplier and ready ETAs', () => {
  const d = seed()
  d.cfg.start = 'supplier'
  const o = checkout(d, [ready, pre], { plan: 'split', method: 'card', readyMethod: 'card' })
  for (const part of o.installments.filter((p) => p.when === 'now'))
    callback(d, {
      order: o.id,
      event: id(),
      reference: id(),
      installment: part.id,
      status: 'paid',
      currency: 'LYD',
      amount: part.amount,
    })
  assert.equal(o.status, 'confirmed')
  const p = get(d, user)
  p.channel = ''
  admin(
    d,
    'template',
    'notice',
    { channel: 'email', en: 'Test {order} {state} {sku}', ar: 'طلب {order} {state}' },
    'marketing',
  )
  const r = all(d.jobs).find((x) => x.kind === 'notice')
  prepareNotice(d, r)
  assert.equal(r.state, 'draft')
  assert.match(r.data.en, /supplier confirmation/)
  assert.match(r.data.ar, /المورّد/)
  assert.ok(view(d, 'notices', 'marketing').includes(o.id))
  o.parcels[0].stage = 'delivered'
  assert.doesNotMatch(renderNotice(d, r, 'sms', 'en'), /Shipment 1/)
  const promo = row(d, 'newsletter', user, { collection: 'Fixture' }, 'queued', 0, 'jobs')
  p.consent = false
  prepareNotice(d, promo)
  assert.equal(promo.state, 'suppressed')
  const unknown = row(d, 'notice', user, {}, 'queued', 0, 'jobs')
  prepareNotice(d, unknown)
  assert.ok(!unknown.data.en.includes('undefined'))
})

test('Latest overlapping marketing window wins for both poster and page copy', () => {
  const d = seed(),
    now = Date.now()
  for (const [n, delay] of [
    ['Older', 60000],
    ['Current', 20000],
  ]) {
    const data = {
      ...title,
      en: n + ' collection',
      ...windowFor(),
      start: new Date(now - delay).toISOString().slice(0, -1),
      slot: 'poster',
      link: 'shop',
      image: mediaFiles[0],
      sequence: ready + ',' + pre,
    }
    admin(d, 'layout', '', data, 'marketing')
    admin(d, 'schedule', last(d, 'layout').id, {}, 'marketing')
    admin(d, 'publish', '', data, 'marketing')
  }
  rotate(d, now)
  assert.equal(d.cfg.hero, 'Current collection')
  assert.equal(layout(d, 'poster', '', now).en, 'Current collection')
})
test('Two incoming lots fill one preorder without double allocating stock', () => {
  const d = seed(),
    o = checkout(d, [pre, pre], { method: 'bank' })
  for (const place of ['BIN-A', 'BIN-B']) receive(d, pre, 1, 8500, 0, 0, 0, id(), place)
  assert.deepEqual(o.lines[0].picks, [
    { place: 'BIN-A', qty: 1 },
    { place: 'BIN-B', qty: 1 },
  ])
  assert.throws(() => admin(d, 'caseStock', ready))
  for (const ref of ['event-1', 'event-2']) {
    const movement = row(d, 'inventory', user, { sku: ready, ref }, 'posted', 0, 'events')
    if (ref === 'event-1') movement.at -= day
  }
  const stock = view(d, 'stock', 'warehouse', { filter: ready })
  assert.ok(stock.includes('event-1') && stock.indexOf('event-2') < stock.indexOf('event-1'))
})

test('Approvers receive role-specific queues and draft media can be withdrawn', async () => {
  const { ticket, audit } = await import('../../src/operations.ts')
  const { releasePhoto } = await import('../../src/field.ts')
  const d = seed(),
    file = privateImage(d)
  audit(d, user, 'create', ready, 'fixture', undefined, undefined)
  row(d, 'support', user, { request: 'address' }, 'open')
  const team = row(
    d,
    'team',
    user,
    { proof: file.id, version: 'v2', approvedVersion: 'v1' },
    'paid',
    Date.now() + day,
  )
  assert.match(view(d, 'queue', 'service'), /Approve address/)
  assert.match(view(d, 'queue', 'service'), /Private proof artwork/)
  assert.ok(!view(d, 'queue', 'marketing').includes(file.id))
  d.cfg.production = 'sandbox'
  assert.throws(() => ticket(d, team, { next: 'production' }))
  team.data.approvedVersion = 'v2'
  ticket(d, team, { next: 'production' })
  assert.equal(team.state, 'production')
  const venue = make(d, 'hunt')
  assert.match(view(d, 'queue', 'marketing'), /Partner agreement and venue/)
  venue.state = 'approved'
  assert.ok(view(d, 'queue', 'marketing').includes('/code/hunt/' + venue.link))
  venue.state = 'closed'
  assert.ok(!view(d, 'queue', 'marketing').includes('/code/hunt/' + venue.link))
  const battle = make(d, 'battle')
  assert.ok(battle.until > battle.at)
  assert.throws(() => make(d, 'battle'))
  const collab = make(d, 'collab', { discipline: 'artist', contributor: 'trial' })
  assert.throws(() => ticket(d, collab, { next: 'approved' }))
  const image = privateImage(d),
    submission = row(d, 'submission', user, { media: image.id }, 'moderation', Date.now() + day)
  releasePhoto(d, submission, { next: 'rejected' }, user)
  assert.ok(!d.rows[image.id] && !d.rows[submission.id])
  const data = { ...title, ...windowFor(), slot: 'contact', link: 'shop' }
  admin(d, 'layout', '', data)
  const rev = last(d, 'layout')
  assert.match(view(d, 'content', 'marketing'), /Schedule/)
  admin(d, 'schedule', rev.id)
  admin(d, 'withdraw', rev.id)
  assert.ok(view(d, 'content', 'marketing').includes('withdrawn'))
})
test('Stock exhaustion and configuration controls prevent unauthorized payment options', () => {
  const d = seed(),
    v = d.variants[ready]
  admin(d, 'details', ready, { ...title, n: '1' })
  assert.deepEqual(v.related, [])
  admin(d, 'damage', ready, { n: String(v.available) })
  assert.equal(v.available, 0)
  admin(d, 'config', 'methods', { value: 'bank,card' })
  admin(d, 'config', 'cost_standard', { value: '1' })
  d.cfg.authority = 'center'
  admin(d, 'config', 'methods', { value: 'cod' })
  assert.throws(() => admin(d, 'config', 'methods', { value: 'card' }))
  delete d.cfg.bankAccount
  assert.throws(() => admin(d, 'config', 'methods', { value: 'bank' }))
  d.cfg.bankAccount = 'trial'
  admin(d, 'config', 'methods', { value: 'bank,cod' })
  assert.equal(d.cfg.methods, 'bank,cod')
  d.cfg.deposit = ''
  assert.match(view(d, 'config', 'owner', { filter: 'deposit' }), /deposit · 50/)
  assert.ok(!view(d, 'stock', 'purchasing').includes('Available by location'))
  v.media[0] = '/catalog/obsolete'
  const image = privateImage(d)
  admin(d, 'catalogImage', ready, { media: image.id, slot: 'front', rights: 'Trial license' })
  assert.equal(v.media[0], '/catalog/' + image.link)
  get(d, user).cm = 58
  get(d, id())
  delete d.cfg.zone
  view(d, 'people')
  view(d, 'dashboard')
})
test('Second verifier sees an immutable transfer reference, and finance cannot create cash sales', () => {
  const d = seed()
  d.cfg.bankChecks = 'dual'
  const o = checkout(d, [ready], { method: 'bank' }),
    part = o.installments[0]
  proof(d, user, o.id, 'trial-proof', part.id)
  row(d, 'private', user, { order: o.id, receipt: part.digest }, 'private', Date.now() + day)
  admin(
    d,
    'collectPart',
    o.id,
    { installment: part.id, reference: 'trial-bank', n: String(part.amount), digest: part.digest },
    'finance',
  )
  const review = view(d, 'orders', 'owner')
  assert.match(review, /Second approval/)
  assert.match(review, /readonly/)
  assert.ok(!view(d, 'orders', 'finance').includes('Second approval'))
  const v = d.variants[ready],
    shift = pos(d, 'trial-owner', v.barcode, v.price.LYD)
  admin(d, 'closeShift', shift.id, { n: String(v.price.LYD - 1) })
  assert.equal(shift.state, 'investigate')
  assert.ok(!view(d, 'till', 'finance').includes('Record cash sale'))
})
test('Hosted sandbox refunds are visible only on the restricted finance path', () => {
  const d = seed(),
    o = checkout(d, [ready], { city: 'London', method: 'card' })
  row(d, 'refund', user, { order: o.id }, 'queued', 0, 'jobs')
  Object.assign(process.env, {
    CV021_STRIPE_TEST_KEY: 'sk_test_' + id(),
    CV021_STRIPE_WEBHOOK: 'whsec_' + id() + id() + id(),
    CV021_PAYMENT_ORIGIN: 'https://sample.example.invalid',
  })
  try {
    assert.match(view(d, 'finance', 'finance'), /Refund in Stripe test mode/)
    assert.throws(() => view(d, 'finance', 'service'))
  } finally {
    clearEnv()
  }
})

test('Simultaneous preorders retain FIFO tie breaking, actual locations and excess stock', () => {
  const d = seed(),
    v = d.variants[pre]
  const orders = [
    checkout(d, [pre], { method: 'bank' }, id()),
    checkout(d, [pre], { method: 'bank' }, id()),
  ]
  orders[0].at = orders[1].at
  orders.sort((a, b) => a.id.localeCompare(b.id))
  receive(d, pre, 1, 25000, 0, 0, 0, id())
  assert.deepEqual(orders[0].lines[0].picks, [{ qty: 1, place: v.location }])
  assert.equal(orders[1].lines[0].picks?.length || 0, 0)
  const before = v.available
  receive(d, pre, 2, 50000, 0, 0, 0, id(), 'Secondary')
  assert.equal(v.available, before + 1)
  assert.deepEqual(orders[1].lines[0].picks, [{ qty: 1, place: 'Secondary' }])
  assert.equal(orders[0].lines[0].picks.length, 1)
})
test('Demand counts delivered lines only and retains unclassified return and sourcing requests', async () => {
  const { insight } = await import('../../src/operations.ts')
  const { overview } = await import('../../src/desk.ts')
  const d = seed()
  const o = checkout(d, [ready, 'C1-56'])
  // Historical completed orders may have returned lines and multi-unit catalog sales.
  o.status = 'complete'
  o.lines[0].phase = 'delivered'
  o.lines[0].qty = 10
  o.lines[1].phase = 'returned'
  const second = structuredClone(o)
  second.id = id()
  d.orders[second.id] = second
  row(d, 'support', user, { request: 'exchange' }, 'open')
  row(d, 'finder', user, { text: 'Unlisted fixture' }, 'open')
  const report = insight(d)
  const entry = report.replenishment.find((x) => x.sku === ready)
  assert.equal(entry.units30, 20)
  assert.equal(entry.confidence, 'medium')
  assert.equal(report.funnel30.serviceByCause.other, 1)
  assert.equal(report.requests.other, 1)
  assert.match(overview(ctx(d, 'cv', {}, 'marketing')), /Demand · 30 days/)
})
