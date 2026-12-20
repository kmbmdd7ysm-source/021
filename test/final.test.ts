import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import { seed, get, all, day, row, id } from '../src/model.ts'
import { metadata, sitemap, join, merge } from '../src/contracts.ts'
import { customize } from '../src/discovery.ts'
import { issue, receive, ticket, balance, notify } from '../src/operations.ts'
import {
  prices,
  add,
  hold,
  fingerprint,
  callback,
  progress,
  job,
  receiveReturn,
  points,
} from '../src/commerce.ts'
import { due, payQuote, reselect } from '../src/service.ts'
import { action } from '../src/features.ts'
import { context } from '../src/ui.ts'
import { launches } from '../src/campaign-data.ts'
const s = 'C1-56',
  u = 'owner'
test('F50 | reselect, merge, secret authentication, cap quantities and preferences', () => {
  const d = seed(),
    token = join(d, u)
  add(d, u, s, 1)
  add(d, 'guest', s, 1)
  assert.throws(() => merge(d, 'guest', token + 'x'))
  merge(d, 'guest', token)
  assert.equal(get(d, u).bag[0].qty, 2)
  assert.deepEqual(get(d, 'guest').bag, [])
  reselect(d, u, { target: 'C9-58', current: s })
  assert.equal(get(d, u).bag[0].sku, 'C9-58')
  assert.throws(() => reselect(d, u, { target: 'C3-OS', current: 'C9-58' }))
})
test('F47 F05 | proposal approval and team test deposit, full settlement and production gate', () => {
  const d = seed(),
    c = context(d, u, 'ar', 'account', {}, 'nonce'),
    data = {
      sku: s,
      kind: 'team',
      text: 'A',
      number: '21',
      fabric: 'forest',
      thread: 'cream',
      placement: 'front',
      roster: '56=3',
    }
  assert.ok(customize(d, data) > d.variants[s].price.LYD)
  d.cfg.deposit = '50'
  action(c, 'case', data, '')
  const r = all(d.rows)[0]
  const quote = { sku: s, next: 'quoted', amount: '900', response: '3 × 56 cm, 14 days' }
  ticket(d, r, quote)
  const version = r.data.version
  ticket(d, r, { ...quote, amount: '800' })
  assert.throws(() => action(c, 'accept', { key: r.id, version, confirmed: 'yes' }, ''))
  action(c, 'accept', { key: r.id, version: r.data.version, confirmed: 'yes' }, '')
  assert.equal(due(r), 400000)
  const pay = () => payQuote(d, u, r.id, r.data.version, id() + id())
  pay()
  assert.equal(r.state, 'deposit')
  pay()
  assert.equal(r.state, 'paid')
  assert.throws(pay)
  assert.throws(() => ticket(d, r, { next: 'production' }))
  d.cfg.production = 'sandbox'
  for (const next of ['production', 'shipped', 'closed']) ticket(d, r, { next, response: 'fixture' })
  assert.equal(balance(d).accounts.Revenue, -800000)
  assert.equal(balance(d).accounts.Advances, 0)
})
test('F44 | trained fixture, condition quote, custody and return', () => {
  const d = seed(),
    c = context(d, u, 'en', 'account', {}, '')
  d.cfg.trained = 'sandbox'
  const img = row(d, 'private', u, { body: 'redacted' }, 'private', Date.now() + day)
  action(
    c,
    'case',
    { kind: 'restore', text: 'clean', media: img.id, rights: 'yes', confirmed: 'yes' },
    '',
  )
  const r = all(d.rows)[1]
  ticket(d, r, { next: 'condition', response: 'light wear' })
  ticket(d, r, { next: 'quoted', sku: s, response: 'one week', amount: '50' })
  action(c, 'accept', { key: r.id, version: r.data.version, confirmed: 'yes' }, '')
  payQuote(d, u, r.id, r.data.version, id() + id())
  for (const next of ['intake', 'cleaning', 'reshaped', 'returning', 'closed'])
    ticket(d, r, { next, response: 'staff scan' })
  assert.equal(r.state, 'closed')
})
test('F10 | margin floor for free shipping and loyalty expiry', () => {
  const d = seed(),
    bag = [{ sku: s, qty: 1 }]
  d.cfg.freeShipTier = '1'
  const r = row(d, 'points', u, { n: '200' }, 'earned', Date.now() + day)
  assert.equal(prices(d, {}, bag, u).shipping, 0)
  d.cfg.perkMargin = '990000'
  assert.ok(prices(d, {}, bag, u).shipping > 0)
  d.cfg.perkMargin = '100'
  r.until = 1
  assert.ok(prices(d, {}, bag, u).shipping > 0)
})
test('F29 | deterministic full-set reward, seven passport numbers and one posting', () => {
  const d = seed()
  add(d, u, s, 3)
  add(d, u, 'C1-58', 4)
  const fields = { city: 'Tripoli', address: 'LAB Street', phone: '0911234567', key: id() }
  const o = hold(d, u, { ...fields, quote: fingerprint(prices(d, fields, get(d, u).bag, u)) })
  callback(d, {
    order: o.id,
    amount: o.total,
    event: id(),
    reference: id(),
    status: 'paid',
    currency: o.currency,
  })
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
  assert.equal(
    new Set(
      all(d.rows)
        .filter((x) => x.kind === 'passport')
        .map((x) => x.data.edition),
    ).size,
    7,
  )
  assert.equal(all(d.rows).filter((x) => x.data.reward === 'set').length, 1)
  const earned = points(d, u)
  receiveReturn(d, o, 0)
  assert.equal(points(d, u), earned - 3 * 285 - 21)
  receiveReturn(d, o, 1)
  assert.equal(points(d, u), 0)
})
test('F28 F31 F38 F43 F45 F46 | packaging layers, prototype assets and QR suite', () => {
  for (const key of ['SINGLE', 'DOUBLE', 'TRIPLE', 'GIFT', 'BLACK', 'SHIPPER'])
    for (const lid of ['', '-LID']) {
      const svg = fs.readFileSync('brand/pack/PK-' + key + lid + '-net.svg', 'utf8')
      for (const id of ['cut', 'fold', 'print', 'finish', 'bleed', 'safe-zone'])
        assert.ok(svg.includes('id="' + id + '"'))
    }
  for (const k of [
    'barber',
    'stand',
    'support',
    'travel',
    'storage',
    'dust',
    'bag',
    'tape',
    'seal',
    'tissue',
  ])
    assert.ok(fs.statSync('brand/pack/' + k + '.png').size > 1000)
})
test('F30 F33 F34 F35 F39 F40 F41 F42 | message pairs, campaign formats and portrait register', () => {
  const msgs = JSON.parse(fs.readFileSync('brand/Messages.json', 'utf8')) as {
    key: string
    locale: string
    channel: string
    body: string
  }[]
  assert.equal(new Set(msgs.map((x) => x.key + x.locale + x.channel)).size, 104)
  assert.ok(msgs.every((x) => x.body.includes('{{preferences}}')))
  assert.equal(fs.readFileSync('brand/Portraits.csv', 'utf8').trim().split('\n').length, 22)
  for (const k of Object.keys(launches))
    for (const suffix of ['-post', '-story'])
      assert.ok(fs.statSync('brand/social/' + k + suffix + '.jpg').size > 5000)
})
test('F18 payments | regional capabilities and dead letter', () => {
  const d = seed(),
    bag = [{ sku: s, qty: 1 }]
  for (const method of ['card', 'apple', 'google'])
    assert.equal(prices(d, { city: 'Rome', method }, bag, u).currency, 'USD')
  for (const method of ['bank', 'cod', 'local'])
    assert.throws(() => prices(d, { city: 'Rome', method }, bag, u))
  const r = row(d, 'refund', u, { attempt: '0' }, 'queued', 0, 'jobs')
  for (let n = 0; n < 4; n++) job(d, r.id, false, Date.now() + n * day)
  assert.equal(r.state, 'failed')
  notify(d)
  assert.equal(r.state, 'failed')
})
test('Weighted stock valuation and staging SEO controls', () => {
  const d = seed(),
    domain = 'https://sample.invalid',
    v = d.variants[s]
  d.cfg.valuation = 'WEIGHTED'
  v.available = 0
  receive(d, s, 2, 200000, 0, 0, 0, 'first')
  receive(d, s, 2, 240000, 0, 0, 0, 'second')
  assert.equal(issue(d, s, 2), 220000)
  assert.equal(metadata(domain, 'product/' + s, 'ar', v, false), '')
  const html = metadata(domain, 'product/' + s, 'ar', v, true)
  for (const text of ['hreflang', 'Product', 'Offer', 'BreadcrumbList', 'canonical'])
    assert.ok(html.includes(text))
  assert.ok(!sitemap(domain, ['orders', 'shop', 'account'], true).includes('orders'))
})

test('F12 F20 F22 F25 F39 F40 | personal advice, age limits, purchase review votes and recap', async () => {
  const { rank, share, vote } = await import('../src/discovery.ts')
  const { insight } = await import('../src/operations.ts')
  const { extra } = await import('../src/features.ts')
  const { commerce } = await import('../src/shop.ts')
  const d = seed(),
    p = get(d, u)
  assert.equal(rank(d, p, { age: 'child' }).length, 0)
  assert.equal(rank(d, p, { age: 'teen' })[0].closure, 'Adjustable')
  const page = (path: string) => context(d, u, 'en', path, { occasion: 'daily', budget: '450' }, 'nonce')
  assert.match(extra(page('stylist'))!, /Selection total/)
  join(d, u)
  assert.match(extra(page('account'))!, /account\?view=personal/)
  const style = page('account')
  style.q.view = 'personal'
  assert.doesNotMatch(extra(style)!, /Your restocks/)
  p.likes.push(s)
  assert.match(extra(style)!, /Your restocks and drops/)
  p.personal = false
  assert.doesNotMatch(extra(style)!, /Your restocks/)
  p.personal = true
  add(d, u, s, 1)
  assert.match(commerce(page('bag'))!, /pairing colors/)
  const poll = row(d, 'battle', u, { skus: s + ',C4-OS' }, 'approved', Date.now() + day)
  vote(d, 'guest', poll.link, s, 'battle')
  assert.equal(insight(d).replenishment.find((x) => x.sku === s)?.votesLastWeek, 1)
  const link = share(d, u, 'year', [s, s])
  const view = page('shared/' + link.link)
  view.q.kind = 'year'
  const recap = extra(view)!
  assert.match(recap, /First cap/)
  assert.match(recap, /Caps this year · 2/)
})

test('F07 F09 | gift differences in either direction, renewal and private passport history', async () => {
  const { issueGift, claim } = await import('../src/discovery.ts')
  const { settleGift } = await import('../src/service.ts')
  const { extra } = await import('../src/features.ts')
  for (const [from, to, n] of [
    ['Tripoli', 'Benghazi', 8000],
    ['Benghazi', 'Tripoli', -8000],
  ] as const) {
    const d = seed(),
      secret = id() + id()
    add(d, u, s, 1)
    const fields = { city: from, phone: '0911234567', address: 'Trial Street', key: id(), wrap: 'gift' }
    const o = hold(d, u, { ...fields, quote: fingerprint(prices(d, fields, get(d, u).bag, u)) })
    callback(d, {
      order: o.id,
      event: id(),
      reference: id(),
      amount: o.total,
      status: 'paid',
      currency: o.currency,
    })
    const old = o.total
    const first = issueGift(d, u, o.id, 'hello')
    first.until = Date.now() - 1
    const r = issueGift(d, u, o.id, 'second')
    const recipient = () => extra(context(d, 'guest', 'en', 'gift/' + r.link, {}, ''))!
    assert.ok(!recipient().includes('285.000'))
    claim(d, 'guest', {
      code: r.link,
      sku: 'C1-58',
      city: to,
      address: 'Personal delivery',
      phone: '0911234567',
    })
    const buyer = extra(context(d, u, 'en', 'gift', {}, ''))!
    assert.ok(!buyer.includes('Personal delivery'))
    assert.ok(!recipient().includes('8.000'))
    assert.throws(() => progress(d, o, 0, 'packing'))
    assert.throws(() => settleGift(d, 'guest', r.id, String(n), secret))
    assert.throws(() => settleGift(d, u, r.id, '30', secret))
    settleGift(d, u, r.id, String(n), secret)
    assert.throws(() => settleGift(d, u, r.id, String(n), secret))
    assert.equal(o.total, old + n)
    assert.equal(o.paid - o.refunded, o.total)
    for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
    const token = all(d.rows).find((a) => a.kind === 'passport')!.link
    const page = (who: string) => extra(context(d, who, 'en', 'passport/' + token, {}, ''))!
    assert.match(page(u), /Batch B1/)
    assert.doesNotMatch(page('guest'), /Batch B1|Receipt and reorder|Personal delivery/)
  }
})

test('F10 F36 | drop windows, exclusive stock, attempted bypass, lapse, release and one per customer', async () => {
  const { makeProgram } = await import('../src/operations.ts')
  const { access } = await import('../src/discovery.ts')
  const { visible } = await import('../src/releases.ts')
  const { expire } = await import('../src/commerce.ts')
  const d = seed(),
    now = Date.now()
  const r = makeProgram(
    d,
    {
      program: 'drop',
      sku: s,
      other: 'C1-58',
      en: 'Release',
      ar: 'إصدار',
      rights: 'lab',
      slug: 'release',
      limit: '1',
      percent: '0',
      earlyTier: '2',
      member: 'yes',
      minutes: '21',
      start: new Date(now + 600000).toISOString().slice(0, -1),
    },
    'staff',
  )
  ticket(d, r, { next: 'approved' })
  const enter = (who: string) => access(d, who, r.link, 'drop', now)
  assert.ok(!visible(d, u, 'shop').variants[s])
  assert.ok(!visible(d, u, 'product/' + s).variants[s])
  assert.throws(() => add(d, u, s, 1))
  assert.throws(() => prices(d, {}, [{ sku: s, qty: 1 }], u))
  get(d, u).member = true
  assert.throws(() => enter(u))
  for (const user of [u, 'second']) {
    get(d, user).member = true
    row(d, 'points', user, { n: '550' }, 'earned', now + day)
  }
  enter(u)
  assert.throws(() => enter('second'))
  assert.ok(visible(d, u, 'product/' + s).variants[s])
  add(d, u, s, 1)
  assert.throws(() => add(d, u, s, 1))
  const fields = { phone: '0911234567', address: 'Lab Road', key: id() }
  const o = hold(d, u, { ...fields, quote: fingerprint(prices(d, fields, get(d, u).bag, u)) }, now)
  expire(d, o.expires + 1)
  assert.equal(r.data.limit, '1')
  assert.equal(o.status, 'expired')
  enter('second')
  add(d, 'second', s, 1)
  const v = hold(d, 'second', {
    ...fields,
    quote: fingerprint(prices(d, fields, get(d, 'second').bag, 'second')),
  })
  callback(d, {
    order: v.id,
    event: id(),
    reference: id(),
    amount: v.due,
    currency: 'LYD',
    status: 'paid',
  })
  assert.throws(() => add(d, 'second', s, 1))
  assert.throws(() => enter('second'))
  assert.ok(!visible(d, 'second', 'catalog').variants[s])
  assert.ok(visible(d, 'second', 'order/' + v.id).variants[s])
})

test('CMS | role-gated drafts, checks, preview, scheduling and withdrawal', async () => {
  const { draft } = await import('../src/content.ts')
  const { operate } = await import('../src/office.ts')
  const { home } = await import('../src/shop.ts')
  const d = seed(),
    options = {
      slot: 'arrivals',
      link: 'ready',
      sequence: 'C2-OS,C1-56',
      en: 'Spring call',
      ar: 'تشكيلة الربيع',
      start: new Date(Date.now() - 1000).toISOString().slice(0, -1),
      end: new Date(Date.now() + day).toISOString().slice(0, -1),
    }
  for (const bad of [
    { ar: '' },
    { image: '../no' },
    { link: 'https://invalid.invalid' },
    { sequence: 'NONE' },
    { end: options.start },
  ] as Record<string, string>[])
    assert.throws(() => draft(d, u, { ...options, ...bad }))
  const r = draft(d, u, options)
  const preview = (role: string, lang = 'en', key = r.id) =>
    home(context(d, 'who', lang, '', { preview: key }, '', role, 'test'))
  assert.doesNotMatch(preview(''), /Spring call/)
  assert.match(preview('marketing'), /Spring call/)
  assert.match(preview('marketing', 'ar'), /تشكيلة الربيع/)
  const cmd = (op: string, role: string) =>
    operate(context(d, u, 'en', 'cv', {}, '', role, 'staff'), { op, key: r.id, reason: 'test' })
  assert.throws(() => cmd('schedule', 'service'))
  cmd('schedule', 'marketing')
  assert.match(preview(''), /Spring call/)
  cmd('withdraw', 'marketing')
  assert.doesNotMatch(preview(''), /Spring call/)
  const art = draft(d, u, { ...options, slot: 'poster', image: '1.webp' })
  assert.match(preview('owner', 'en', art.id), /id="hero"[^>]+src="\/p\/1.webp"/)
})
test('F21 | Libyan, English, numeral systems, typos, teams, ceilings and hard stock filters', async () => {
  const { search } = await import('../src/discovery.ts')
  const d = seed(),
    p = get(d, u)
  const corpus: [string, string][] = [
    ['نبي طاقية كحلة شعارها صغير وأبيض من قدام ومش فوق 300 دينار وموجودة توا', 'C4'],
    ['navvy under 300', 'C1'],
    ['خمري طلب مسبق', 'C3'],
    ['طاقية كحلة تحت ٢٠٠', ''],
    ['ready black under 250', 'C4'],
    ['green ready now', ''],
    ['truker brown', 'C5'],
    ['طاقية شبك بني', 'C5'],
    ['بيني كحلي', 'C8'],
    ['bucket between 180 and 200', 'C7'],
    ['فوق 290 دينار', 'C9'],
    ['ازرق مقاس ٦٠ متوفر', ''],
    ['navy size 58', 'C1'],
    ['سناب اخضر', 'C6'],
    ['أسود بين 200 و 250', 'C4'],
    ['كحلي ما يفوتش ٢٨٠ جاهز', ''],
    ['Yankees black now', ''],
    ['New Era under 300', ''],
    ['navy over 295', ''],
    ['navy pre-order', ''],
    ['blak متوفر', 'C4'],
    ['نبي بكت بيج', 'C7'],
    ['ثابت مقاس ٥٨', 'C1'],
    ['كحلي 300 دينار', 'C1'],
  ]
  const started = performance.now()
  for (const [q, expected] of corpus) assert.equal(search(d, p, { q })[0]?.model || '', expected, q)
  assert.equal(search(d, p, { q: 'navy', crown: 'blue' }).length, 0)
  fs.writeFileSync(
    'evidence/search.json',
    JSON.stringify(
      {
        corpus,
        passed: corpus.length,
        ms: performance.now() - started,
        externalRequests: 0,
        providerSpend: 0,
      },
      null,
      2,
    ),
  )
})
test('F27 | private demand and return reasons are aggregated', async () => {
  const { insight } = await import('../src/operations.ts')
  const d = seed()
  row(d, 'finder', u, { text: 'Lakers private reference 000000' })
  row(d, 'support', u, { request: 'exchange', cause: 'size' })
  row(d, 'search', u, { q: 'private reference' }, 'miss')
  const report = insight(d)
  assert.equal(report.requests.Lakers, 1)
  assert.equal(report.funnel30.fitRequests, 1)
  assert.equal(report.funnel30.missRate, 1)
  assert.equal(report.funnel30.conversion, null)
  assert.doesNotMatch(JSON.stringify(report), /private reference/)
})

test('F28 F31 | unbranded outer cartons, locking insert and one-cap Black limit', () => {
  const files = fs.readdirSync('brand/pack').filter((n) => n.endsWith('-net.svg'))
  assert.equal(files.length, 17)
  for (const file of files) {
    const svg = fs.readFileSync('brand/pack/' + file, 'utf8')
    if (file.includes('SHIPPER')) assert.doesNotMatch(svg, /<image/)
    for (const layer of ['cut', 'fold', 'safe-zone', 'bleed', 'print', 'finish'])
      assert.ok(svg.includes('id="' + layer + '"'))
  }
  const d = seed()
  row(d, 'points', u, { n: '1500' }, 'earned', Date.now() + day)
  assert.throws(() => prices(d, { wrap: 'black' }, [{ sku: s, qty: 2 }], u))
  assert.ok(prices(d, { wrap: 'black' }, [{ sku: s, qty: 1 }], u).total > 0)
})

test('F04 F22 | three-neighbor recommendation ignores opted-out history and cannot change eligibility', async () => {
  const { affinity, rank } = await import('../src/discovery.ts')
  const d = seed(),
    p = get(d, u),
    v = d.variants[s]
  p.likes = ['C1-58']
  p.passes = ['C7-OS']
  assert.ok(affinity(d, p, v) > 0)
  assert.ok(affinity(d, p, d.variants['C7-OS']) < 0)
  p.personal = false
  assert.equal(affinity(d, p, v), 0)
  p.personal = true
  const picks = rank(d, p, { look: 'pattern', budget: '430' }, true)
  assert.ok(picks.every((v) => v.available > 0 || v.incoming > 0))
  assert.ok(picks.reduce((sum, x) => sum + x.price.LYD, 0) <= 430000)
  p.cm = 58
  d.variants['C1-58'].available = 0
  assert.ok(rank(d, p, { style: 'Fitted' }).every((item) => item.id !== 'C1-58' && item.size === '58'))
})

test('F27 | evidence to human-approved PO with permission, stale quantity and replay checks', async () => {
  const { operate } = await import('../src/office.ts')
  const d = seed()
  const role = (name: string) => context(d, 'reviewer', 'ar', 'cv', {}, '', name, 'staff')
  operate(role('marketing'), { op: 'suggest', key: s, n: '3', reason: 'test' })
  const suggestion = all(d.rows)[0]
  assert.equal(suggestion.kind, 'suggestion')
  assert.ok(suggestion.data.evidence.includes('confidence'))
  const order = {
    op: 'procure',
    key: suggestion.id,
    n: '2',
    supplier: 'fixture',
    reason: 'test purchase',
  }
  assert.throws(() => operate(role('marketing'), order))
  d.variants[s].available++
  assert.throws(() => operate(role('purchasing'), order))
  d.variants[s].available--
  operate(role('purchasing'), order)
  assert.equal(d.rows[suggestion.data.purchase].data.qty, '2')
  assert.throws(() => operate(role('purchasing'), order))
  assert.equal(all(d.rows).filter((r) => r.kind === 'PO').length, 1)
})
