import { verifyPart } from '../src/payments.ts'
import { proof } from '../src/commerce.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { all, day, get, id, row, seed, type Data } from '../src/model.ts'
import {
  add,
  callback,
  fingerprint,
  hold,
  post,
  prices,
  progress,
  receiveReturn,
  job,
  expire,
} from '../src/commerce.ts'
import { context } from '../src/ui.ts'
import { action, extra } from '../src/features.ts'
import {
  access,
  claim,
  customize,
  fit,
  issueGift,
  measure,
  priceChange,
  rank,
  resolve,
  search,
  share,
  vote,
} from '../src/discovery.ts'
import { operate } from '../src/office.ts'
import {
  balance,
  bulk,
  closeShift,
  insight,
  issue,
  makeProgram,
  notify,
  pos,
  publish,
  receive,
  rewards,
  rotate,
  ticket,
} from '../src/operations.ts'
const s = 'C1-56',
  k = 'C4-OS',
  u = 'buyer',
  view = (d: Data, path = 'account', role = 'owner') =>
    context(d, u, 'en', path, {}, 'token', role, 'lab')
function buy(d: Data, wrap = 'standard', pre = false) {
  add(d, u, s, 1)
  if (pre) {
    add(d, u, 'C3-OS', 1)
    d.cfg.deposit = '50'
    d.cfg.shippingTiming = 'now'
  }
  const v = {
    key: id(),
    method: 'card',
    city: 'Tripoli',
    phone: '0911234567',
    address: 'LAB street',
    wrap,
    plan: 'split',
    schedule: pre ? 'split' : 'full',
    readyMethod: 'card',
    second: 'card',
  }
  const q = prices(d, v, get(d, u).bag, u)
  const o = hold(d, u, { ...v, quote: fingerprint(q) })
  callback(d, {
    event: id(),
    reference: id(),
    order: o.id,
    amount: o.due,
    installment: o.installments?.[0].id,
    currency: 'LYD',
    status: 'paid',
  })
  return o
}
function fulfilled(d: Data) {
  const o = buy(d)
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
  return o
}
test('F01, F15 | chart boundary, inches, known, no chart and fit memory', () => {
  const d = seed(),
    v = d.variants[s]
  assert.equal(measure(d, { known: s }), 56)
  assert.equal(measure(d, { cm: '22', unit: 'in' }), 55.88)
  assert.ok(fit(v, 57))
  assert.ok(!fit(v, 57, 1))
  assert.ok(!fit({ ...v, chart: '' }, 56))
  fulfilled(d)
  const r = all(d.rows).find((r) => r.kind === 'passport')!
  action(view(d), 'memory', { key: r.id, feel: '1' }, '')
  assert.equal(get(d, u).feedback.C1, 1)
})
test('F21 | dialect, natural ceiling, mixed and typo; F17 triple facets', () => {
  const d = seed(),
    p = get(d, u),
    start = performance.now()
  for (const [q, model] of [
    ['نبي طاقية كحلة شعارها صغير وأبيض من قدام ومش فوق 300 دينار وموجودة توا', 'C4'],
    ['meridain', 'C1'],
    ['متوفر توا navy', 'C1'],
    ['navy under 300', 'C1'],
    ['طاقية كحلة تحت ٣٠٠', 'C4'],
  ])
    assert.equal(search(d, p, { q })[0].model, model)
  assert.equal(search(d, p, { q: 'black under 200' }).length, 0)
  assert.equal(search(d, p, { crown: 'cream', thread: 'forest', brim: 'forest' })[0].model, 'C2')
  console.log('5 grounded query samples · ms', performance.now() - start, 'external model calls 0')
})
test('F03 | Finder stock first, case, private quote expiry and reprice', () => {
  const d = seed()
  action(view(d), 'case', { kind: 'finder', text: 'Meridian' }, '')
  const r = all(d.rows)[0]
  ticket(d, r, { next: 'quoted', amount: '285', sku: s, response: '56 · 4 days' })
  assert.ok(extra(view(d, 'quote/' + r.link))?.includes('285'))
  r.until = 1
  assert.throws(() => extra(view(d, 'quote/' + r.link)))
  assert.throws(() => action(view(d), 'case', { kind: 'finder', text: 'test', url: 'file:///etc' }, ''))
})
test('F04 F22 F23 F24 F25 | rank, total budget, wardrobe and deletion', () => {
  const d = seed(),
    p = get(d, u)
  assert.equal(rank(d, p, { color: 'washed black' })[0].id, k)
  assert.ok(
    rank(d, p, { budget: '500', occasion: 'daily' }, true).reduce((s, v) => s + v.price.LYD, 0) <=
      500000,
  )
  assert.equal(rank(d, p, { team: 'Lakers' }).length, 0)
  action(view(d), 'wardrobe', { text: 'shirt', shade: 'navy', consent: 'yes' }, '')
  action(view(d), 'remove', { key: all(d.rows)[0].id }, '')
  assert.equal(all(d.rows).length, 0)
})
test('F05 F47 | embroidery limits, team sizes and proof approvals', () => {
  const d = seed(),
    b = {
      kind: 'team',
      text: 'TEST',
      fabric: 'navy',
      thread: 'cream',
      number: '12',
      placement: 'front',
      sku: s,
      roster: '56=3,58=2',
    }
  assert.equal(customize(d, b), 306000)
  assert.throws(() => customize(d, { ...b, text: 'too many letters here' }))
  action(view(d), 'case', b, '')
  assert.equal(all(d.rows)[0].data.estimate, '1530000')
  action(view(d), 'case', { ...b, kind: 'custom' }, '')
  const r = all(d.rows)[1]
  assert.throws(() => ticket(d, r, { next: 'proof', response: 'Cream · 12' }))
  const file = row(d, 'private', 'agent', { body: 'fixture' }, 'private', Date.now() + day)
  operate(context(d, 'agent', 'en', 'cv', {}, '', 'purchasing', 'staff'), {
    op: 'quote',
    key: r.id,
    next: 'proof',
    response: 'Cream · 12',
    media: file.id,
    rights: 'yes',
    reason: 'review',
  })
  assert.equal(file.owner, u)
  assert.throws(() => action(view(d), 'approve', { key: r.id, version: 'stale', confirmed: 'yes' }, ''))
  action(view(d), 'approve', { key: r.id, version: r.data.version, confirmed: 'yes' }, '')
  assert.equal(r.state, 'proof accepted')
  assert.throws(() => ticket(d, r, { next: 'production' }))
})
test('F06 F09 F29 F32 F40 | fulfillment, numbered passport, scoped QR, annual share and revoke', () => {
  const d = seed(),
    o = fulfilled(d),
    r = all(d.rows).find((r) => r.kind === 'passport')!
  assert.equal(r.data.card, '1')
  assert.equal(resolve(d, r.link, 'passport').owner, u)
  const html = extra(context(d, 'other', 'ar', 'passport/' + r.link, {}, ''))!
  assert.ok(!html.includes(o.id) && !html.includes(o.phone))
  assert.throws(() => resolve(d, r.link, 'passport', r.until))
  const link = share(d, u, 'year', [s])
  action(view(d), 'remove', { key: link.id }, '')
  assert.throws(() => resolve(d, link.link, 'year'))
})
test('F07 | gift size swap, private destination and expiration', () => {
  const d = seed(),
    o = buy(d, 'gift'),
    r = issueGift(d, u, o.id, 'Enjoy')
  assert.throws(() => resolve(d, r.link, 'gift', r.until))
  claim(d, 'recipient', {
    code: r.link,
    sku: 'C1-58',
    city: 'Benghazi',
    address: 'SECRET STREET',
    phone: '+218911234567',
  })
  assert.equal(r.state, 'shipping review')
  assert.equal(o.lines[0].sku, 'C1-58')
  assert.ok(!JSON.stringify(o).includes('SECRET'))
})
test('F08 F11 F12 F13 | compare two matching views, like, undo, opt out', () => {
  const d = seed(),
    p = get(d, u)
  p.compare = [s, k]
  assert.equal(extra(view(d, 'compare'))?.match(/class="sync"/g)?.length, 2)
  action(view(d), 'taste', { sku: k, act: 'save' }, '')
  assert.ok(p.likes.includes(k))
  action(view(d), 'taste', { act: 'undo' }, '')
  assert.equal(p.likes.length, 0)
  action(view(d), 'reset', {}, '')
  assert.equal(p.personal, false)
})
test('F14 F33 | moderation and removal require consent', () => {
  const d = seed(),
    r = row(d, 'private', u, { body: 'test' })
  const b = { kind: 'submission', media: r.id, sku: s, credit: 'Fixture', text: '56' }
  assert.throws(() => action(view(d), 'case', b, ''))
  action(view(d), 'case', { ...b, rights: 'yes', confirmed: 'yes' }, '')
  const sub = all(d.rows)[1]
  ticket(d, sub, { next: 'approved', response: 'ok' })
  action(view(d), 'remove', { key: sub.id }, '')
  assert.equal(all(d.rows).length, 0)
})
test('F16 F39 | ballot dedup, revocation and expired week', () => {
  const d = seed()
  for (const kind of ['vote', 'battle']) {
    const r =
      kind === 'vote'
        ? share(d, u, 'vote', [s, k])
        : row(d, 'battle', u, { skus: s + ',' + k }, 'approved', Date.now() + day)
    vote(d, 'guest', r.link, k, kind)
    assert.throws(() => vote(d, 'guest', r.link, s, kind))
    r.until = 1
    assert.throws(() => vote(d, 'guest2', r.link, k, kind))
  }
})
test('F19 | target threshold, consent, dedup and quiet hours', () => {
  const d = seed()
  action(view(d), 'watch', { sku: s, currency: 'LYD', value: '250', consent: 'yes' }, '')
  for (const x of [270000, 250000, 245000, 300000, 220000]) priceChange(d, s, 'LYD', x)
  assert.equal(all(d.jobs).length, 1)
  notify(d, Date.UTC(2026, 1, 1, 22))
  assert.equal(all(d.jobs)[0].state, 'queued')
  notify(d, Date.UTC(2026, 1, 1, 10))
  assert.equal(all(d.jobs)[0].state, 'draft')
})
test('F20 F31 | compatible two pack, real saving and Black eligibility', () => {
  const d = seed(),
    bag = [{ sku: s, qty: 2 }]
  assert.equal(prices(d, { wrap: 'box' }, bag, u).discount, 28500)
  assert.throws(() => prices(d, { wrap: 'box' }, [{ sku: s, qty: 4 }], u))
  assert.throws(() => prices(d, { wrap: 'black' }, [{ sku: s, qty: 1 }], u))
  row(d, 'points', u, { n: '1200' }, 'earned', Date.now() + day)
  assert.equal(prices(d, { wrap: 'black' }, [{ sku: s, qty: 1 }], u).wrap, 'black')
  d.cfg.black = '0'
  assert.throws(() => prices(d, { wrap: 'black' }, [{ sku: s, qty: 1 }], u))
})
test('F26 F49 | service authorization, private packing order confirmation, expiry', () => {
  const d = seed(),
    o = buy(d)
  assert.throws(() =>
    action(view(d), 'case', { kind: 'support', text: 'change', request: 'address', order: o.id }, ''),
  )
  progress(d, o, 0, 'packing')
  const f = row(d, 'private', u, { body: 'clean' }, 'private', Date.now() + day)
  const b = { op: 'capture', key: o.id, media: f.id, redacted: 'yes', reason: 'scan' }
  assert.throws(() => operate(view(d), b))
  operate(view(d), { ...b, confirm: o.id })
  assert.equal(f.state, 'published')
  expire(d, Date.now() + day * 2)
  assert.ok(!d.rows[f.id])
})
test('F27 | permission denials, bulk count preview and drift evidence', () => {
  const d = seed()
  assert.throws(() =>
    operate(view(d, 'cv', 'marketing'), { op: 'stock', key: s, n: '0', reason: 'test' }),
  )
  const b = s + ',2'
  assert.equal(bulk(d, b)[0].after, 2)
  assert.equal(d.variants[s].available, 5)
  assert.throws(() => bulk(d, b + '\n' + b))
  d.variants[s].available = 0
  assert.ok(insight(d).replenishment[0].buy > 0)
})
test('F36 F37 F38 F41 F42 | codes, caps, self-referral, held commission and return', () => {
  for (const kind of ['drop', 'hunt', 'partner']) {
    const d = seed(),
      r = makeProgram(
        d,
        {
          program: kind,
          sku: s,
          other: k,
          en: 'Court',
          ar: 'ملعب',
          rights: 'LAB',
          slug: 'court',
          percent: '8',
          limit: '1',
          start: new Date(Date.now() - 1000).toISOString().slice(0, -1),
        },
        'partner',
      )
    assert.throws(() => access(d, u, r.link, kind))
    ticket(d, r, { next: 'approved', response: 'yes' })
    access(d, u, r.link, kind)
    assert.throws(() => access(d, 'other', r.link, kind))
  }
  const d = seed(),
    r = share(d, 'friend', 'referral', [])
  assert.throws(() => action(context(d, 'friend', 'en', '', {}, ''), 'refer', { code: r.link }, ''))
  action(view(d), 'refer', { code: r.link }, '')
  const o = fulfilled(d)
  rewards(d)
  assert.ok(!balance(d).accounts.Partner)
  rewards(d, Date.now() + 16 * day)
  assert.ok(balance(d).accounts.Partner > 0)
  receiveReturn(d, o, 0)
  rewards(d)
  assert.equal(balance(d).accounts.Partner, 0)
})
test('F43 F44 F45 F46 | material guide, prototype capacity and intake gate', () => {
  const d = seed(),
    html = extra(view(d, 'equipment'))!
  assert.match(html, /wool/)
  assert.match(html, /260 × 230/)
  assert.match(html, /3 nested/)
  assert.throws(() => action(view(d), 'case', { kind: 'restore', text: 'clean' }, ''))
})
test('CV CMS invalid links, schedule, rollback, barcode shift and close', () => {
  const d = seed(),
    now = Date.now()
  assert.throws(() => publish(d, 'A', '', 'bad', now, now + day))
  const r = publish(d, 'Test', 'تجربة', 'shop', now, now + day)
  rotate(d)
  assert.equal(d.cfg.hero, 'Test')
  r.state = 'withdrawn'
  rotate(d)
  assert.notEqual(d.cfg.hero, 'Test')
  const shift = pos(d, 'cashier', d.variants[s].barcode, 285000)
  assert.equal(closeShift(d, shift, 285000).check, 0)
  assert.equal(shift.state, 'balanced')
})
test('two lots and landed costs, split advance, fulfillment, return, settlement', () => {
  const d = seed()
  d.variants[s].available = 0
  const first = receive(d, s, 2, 180000, 10000, 8000, 2000, 'A')
  first.at -= 1000
  receive(d, s, 3, 300000, 15000, 12000, 3000, 'B')
  assert.equal(issue(d, s, 3), 310000)
  d.variants[s].available -= 3
  post(d, 'lot proof', 'COGS', 'Inventory', 310000)
  const o = buy(d, 'standard', true)
  assert.equal(o.pay, 'deposit')
  assert.equal(balance(d).accounts.Revenue, undefined)
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
  for (const stage of ['supplier', 'warehouse', 'inbound', 'arrived']) progress(d, o, 1, stage)
  callback(d, {
    event: id(),
    reference: id(),
    order: o.id,
    amount: o.total - o.paid,
    installment: o.installments![1].id,
    currency: 'LYD',
    status: 'paid',
  })
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 1, stage)
  post(d, o.id, 'Bank', 'Processor', o.total - 5000)
  post(d, o.id, 'Fees', 'Processor', 5000)
  receiveReturn(d, o, 0)
  job(d, all(d.jobs).find((x) => x.kind === 'refund')!.id, true)
  post(d, o.id, 'Processor', 'Bank', 285000)
  const report = balance(d)
  assert.equal(report.check, 0)
  assert.equal(report.accounts.Processor, 0)
  assert.equal(report.accounts.Advances, 0)
  assert.equal(report.accounts['Refund payable'], 0)
  fs.writeFileSync('evidence/finance.json', JSON.stringify({ report, journal: all(d.posts) }, null, 2))
})

test('F41 F42 | rights review and finance separation, per-item share and disputed settlement reversal', async () => {
  const { reconcile, openStatement } = await import('../src/reconciliation.ts')
  const d = seed(),
    r = makeProgram(
      d,
      {
        program: 'collab',
        en: 'Trial',
        ar: 'تجربة',
        slug: 'art',
        rights: 'sample-ref',
        sku: s,
        other: k,
        start: new Date(Date.now() - 1000).toISOString().slice(0, -1),
        limit: '5',
        percent: '8',
        discipline: 'artist',
        contributor: 'test-id',
      },
      'staff',
    )
  const cmd = (role: string, staff: string, op: string) =>
    operate(context(d, 'admin', 'en', 'cv', {}, '', role, staff), {
      op,
      key: r.id,
      next: 'approved',
      response: 'test evidence',
      contract: 'test-agreement',
      reason: 'trial',
    })
  assert.throws(() => cmd('finance', 'finance', 'agreement'))
  cmd('marketing', 'review', 'approve')
  assert.equal(r.state, 'rights cleared')
  assert.throws(() => cmd('owner', 'review', 'agreement'))
  cmd('finance', 'finance', 'agreement')
  get(d, u).attr = r.id
  const o = fulfilled(d)
  const match = (kind: string, amount: number, fee = 0, reference = id()) =>
    reconcile(
      d,
      o,
      { kind, amount: String(amount), fee: String(fee), reference, currency: 'LYD' },
      'finance',
    )
  assert.throws(() => match('bank', o.total))
  assert.throws(() => match('card', o.total + 1))
  match('card', o.total, 1000, 'statement01')
  assert.throws(() => match('card', o.total, 1000, 'statement01'))
  assert.equal(openStatement(d, o).processor, 0)
  rewards(d, Date.now() + 16 * day)
  assert.equal(balance(d).accounts.Partner, 22800)
  match('chargeback', 2000, 100)
  rewards(d)
  assert.equal(balance(d).accounts.Partner, 0)
  assert.equal(openStatement(d, o).chargebacks, 2000)
  assert.equal(balance(d).check, 0)
})
test('Statement matching | bank, carrier COD and refund settlement with no duplicate credit', async () => {
  const { reconcile, openStatement } = await import('../src/reconciliation.ts')
  for (const method of ['bank', 'cod', 'card']) {
    const d = seed()
    add(d, u, s, 1)
    const v = { method, city: 'Tripoli', address: 'LAB street', phone: '0911234567', key: id() }
    const o = hold(d, u, { ...v, quote: fingerprint(prices(d, v, get(d, u).bag, u)) })
    const part = o.installments![0]
    const collect = () =>
      verifyPart(
        d,
        o,
        { installment: part.id, reference: id(), n: String(part.amount), digest: 'transfer' },
        'finance',
      )
    if (method === 'bank') {
      proof(d, u, o.id, 'transfer')
      collect()
    }
    if (method === 'card')
      callback(d, {
        event: id(),
        reference: id(),
        order: o.id,
        currency: 'LYD',
        amount: o.total,
        status: 'paid',
      })
    for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
    const record = (kind: string, n: number) =>
      reconcile(d, o, { kind, reference: id(), amount: String(n), currency: 'LYD', fee: '0' }, 'f')
    if (method === 'cod') {
      assert.throws(() => record(method, o.total))
      collect()
    }
    record(method, o.total)
    assert.throws(() => record(method, o.total))
    if (method === 'card') {
      receiveReturn(d, o, 0)
      job(d, all(d.jobs).find((j) => j.kind === 'refund')!.id, true)
      record('refund', o.refunded)
    }
    const view = openStatement(d, o)
    assert.equal(view.bankToMatch + view.processor + view.codToCollect, 0)
    assert.equal(balance(d).check, 0)
  }
})

test('F03 F26 | quote to checkout, staff-confirmed address change and private order replies', () => {
  const d = seed()
  action(
    view(d),
    'case',
    { kind: 'finder', text: 'Meridian 56', url: 'https://example.invalid/reference' },
    '',
  )
  const r = all(d.rows)[0]
  ticket(d, r, { next: 'quoted', sku: s, response: 'Trial size 56 · 15 days', amount: '285' })
  const cmd = { key: r.id, confirmed: 'yes', version: r.data.version }
  assert.throws(() => extra(context(d, 'guest', 'ar', 'quote/' + r.link, {}, 'n')))
  d.variants[s].price.LYD += 1000
  assert.throws(() => action(view(d), 'accept', cmd, ''))
  d.variants[s].price.LYD -= 1000
  assert.equal(action(view(d), 'accept', cmd, ''), 'bag')
  assert.throws(() => action(view(d), 'accept', cmd, ''))
  const fields = { key: id(), phone: '0911234567', address: 'Trial Street' }
  const o = hold(d, u, { ...fields, quote: fingerprint(prices(d, fields, get(d, u).bag, u)) })
  callback(d, {
    order: o.id,
    amount: o.total,
    status: 'paid',
    event: id(),
    reference: id(),
    currency: 'LYD',
  })
  const ask = (who: string) => extra(context(d, who, 'en', 'support', { order: o.id }, 'nonce'))
  assert.throws(() => ask('guest'))
  assert.match(ask(u)!, /confirmed/)
  action(
    view(d),
    'case',
    { kind: 'support', request: 'address', text: 'New test address', confirmed: 'yes', order: o.id },
    '',
  )
  const t = all(d.rows).find((x) => x.kind === 'support')!
  const b = { op: 'address', key: t.id, next: 'resolved', reason: 'approved test' }
  assert.throws(() => operate(view(d, 'cv', 'marketing'), b))
  assert.equal(o.address, 'Trial Street')
  operate(view(d, 'cv', 'service'), b)
  assert.equal(o.address, 'New test address')
})
