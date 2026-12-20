import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mode, launchPage } from '../src/environment.ts'
import { format, roundedRatio, seed, get, row, all } from '../src/model.ts'
import { backupKey, recover, join, merge } from '../src/contracts.ts'
import { context } from '../src/ui.ts'
import { home } from '../src/shop.ts'
import { operate, office } from '../src/office.ts'
import { add, prices, hold, fingerprint } from '../src/commerce.ts'
import { catalog } from '../src/projection.ts'
import { setTemplate, prepareNotice } from '../src/notices.ts'
import { parseQuery } from '../src/discovery.ts'
import { exportProducts, importProducts } from '../src/desk.ts'
test('Production uses a closed bilingual release with explicit activation and no test credentials', () => {
  const prod = { VERCEL: '1', VERCEL_ENV: 'production' }
  assert.equal(mode(prod).prelaunch, true)
  assert(
    !mode({ VERCEL: '1', VERCEL_ENV: 'preview', CV021_EDGE_URL: 'https://preview.invalid' }).production,
  )
  for (const key of [
    'TEST_LAB',
    'CV021_STRIPE_TEST_KEY',
    'CV021_STAGE_URL',
    'CV021_STORE_KEY',
    'CV021_EDGE_URL',
  ])
    assert.throws(() => mode({ ...prod, [key]: 'unexpected' }))
  assert.throws(() => mode({ ...prod, CV021_MODE: 'live' }))
  const config = {
    ...prod,
    CV021_ADMIN_ORIGIN: 'https://staff.invalid',
    CV021_API_ORIGIN: 'https://api.invalid',
    CV021_STOREFRONT_ORIGIN: 'https://shop.invalid',
    CV021_PASSPORT_ORIGIN: 'https://shop.invalid',
    CV021_MODE: 'live',
    CV021_RELEASE: 'approved',
    ...Object.fromEntries(
      ['SESSION', 'BRIDGE', 'SERVICE', 'HOOK'].map((k) => [
        'CV021_' + k + '_SECRET',
        randomBytes(36).toString('hex'),
      ]),
    ),
  }
  assert(mode(config).live)
  assert.throws(() => mode({ ...config, CV021_SERVICE_SECRET: 'demo' }))
  assert.throws(() => mode({ ...config, CV021_API_ORIGIN: 'http://127.0.0.1:5000' }))
  assert.match(launchPage(true), /dir="rtl"/)
  assert.doesNotMatch(launchPage(false), /\/p\/|sandbox|checkout|Meridian/i)
})
test('Minor units remain exact in both languages and large ratios use integer arithmetic', () => {
  assert.equal(format(285000, 'LYD', true), '285 د.ل')
  assert.equal(format(285000, 'LYD'), '285 LYD')
  assert.equal(format(-59810, 'LYD'), '-59.81 LYD')
  assert.equal(format(1, 'LYD'), '0.001 LYD')
  assert.equal(format(25, 'USD'), '0.25 USD')
  assert.equal(format(500, 'USD'), '5 USD')
  assert.equal(format(Number.MAX_SAFE_INTEGER, 'LYD'), '9007199254740.991 LYD')
  assert.equal(roundedRatio(9007199254740991, 100, 100), Number.MAX_SAFE_INTEGER)
  assert.throws(() => roundedRatio(2, 2, 0))
})
test('Private recovery rotates the secret and invalidates old and replayed codes', () => {
  const d = seed()
  const initial = join(d, 'buyer'),
    obsolete = backupKey(d, 'buyer'),
    current = backupKey(d, 'buyer')
  assert.throws(() => recover(d, 'return', obsolete))
  const replacement = recover(d, 'return', current)
  assert.equal(replacement.owner, 'buyer')
  assert.throws(() => merge(d, 'other', initial))
  assert.throws(() => recover(d, 'other', current))
  assert.equal(merge(d, 'other', replacement.access), 'buyer')
})
test('Draft and archive visibility is enforced on reads, cart and checkout. A duplicated size has no copied stock.', () => {
  const d = seed(),
    sku = 'C1-56',
    user = 'guest'
  const ctx = context(d, 'admin', 'en', 'cv', {}, 'csrf', 'owner', 'staff')
  const op = (op: string, details: Record<string, string>) =>
    operate(ctx, { op, key: sku, reason: 'Inventory review', ...details })
  add(d, user, sku, 1)
  op('publication', { state: 'archived' })
  assert(!catalog(d, user).variants.some((x) => x.id === sku))
  assert.throws(() => add(d, user, sku, 1))
  assert.throws(() => prices(d, {}, get(d, user).bag, user))
  op('publication', { state: 'published' })
  op('duplicate', { next: 'LIMIT-52', size: '52', sku: 'LIMIT52', barcode: '1567890123' })
  assert.equal(d.variants['LIMIT-52'].available, 0)
  assert.equal(d.variants['LIMIT-52'].publication, 'draft')
  assert.throws(() => op('publication', { key: 'LIMIT-52', state: 'published' }))
  assert.throws(() =>
    operate(
      { ...ctx, role: 'warehouse' },
      { op: 'publication', key: sku, state: 'archived', reason: 'Wrong role' },
    ),
  )
  assert.equal(exportProducts(d).length, 14)
  assert.throws(() => importProducts(d, '[{}]', 'staff'))
})
test('Real authority opens empty, rejects fixture payment, snapshots transfer and scopes operations', () => {
  const d = seed()
  d.cfg.authority = 'center'
  const admin = context(d, 'staff', 'ar', 'cv', {}, 'csrf', 'owner', 'owner')
  for (const v of all(d.variants)) v.publication = 'published'
  assert.throws(() => prices(d, { method: 'card' }, [{ sku: 'C1-56', qty: 1 }], 'guest'))
  operate(admin, {
    op: 'bank',
    key: '',
    bank: 'Trial',
    holder: 'Isolated',
    account: 'LOCAL-ONE',
    reason: 'Trial only',
  })
  assert(!JSON.stringify(d.audit).includes('LOCAL-ONE'))
  add(d, 'guest', 'C1-56', 1)
  const quote = prices(d, { method: 'bank' }, get(d, 'guest').bag, 'guest')
  const o = hold(d, 'guest', {
    method: 'bank',
    key: 'checkout-key-1',
    phone: '0911234567',
    address: 'Test place',
    quote: fingerprint(quote),
  })
  d.cfg.bankAccount = 'LOCAL-TWO'
  assert.equal(o.transfer?.account, 'LOCAL-ONE')
  assert.match(office(admin), /المخزون/)
  d.variants = {}
  assert.doesNotMatch(home(context(d, 'guest', 'ar', '', {}, '')), /hero.webp|look0|Meridian/)
})
test('Arabic mixed search, delivery preferences, consent suppression and private templates', () => {
  const q = parseQuery('نبي كاب نيفي سايز ۵۸ ما تفوتش ٣٠٠')
  assert.equal(q.size, '58')
  assert.equal(q.max, '300')
  assert.equal(q.color, 'navy')
  const d = seed(),
    r = row(d, 'restock', 'guest', { sku: 'A1' }, 'queued', 0, 'jobs')
  prepareNotice(d, r)
  assert.equal(r.state, 'suppressed')
  get(d, 'guest').consent = true
  get(d, 'guest').channel = 'sms'
  setTemplate(d, { key: 'restock', channel: 'sms', ar: 'متوفر {sku}', en: 'Ready {sku}' })
  prepareNotice(d, r)
  assert.equal(r.state, 'draft')
  assert.equal(r.data.ar, 'متوفر A1')
  assert.throws(() => setTemplate(d, { key: 'restock', channel: 'sms', ar: '{phone}', en: '{token}' }))
})
