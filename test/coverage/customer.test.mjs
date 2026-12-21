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
import { extra, action } from '../../src/features.ts'
import { commerce, home } from '../../src/shop.ts'
import { note, calendar, cards, events, portraits } from '../../brand/campaigns.mjs'
import { publicOrigin, merge, join, publicProducts, metadata, sitemap } from '../../src/contracts.ts'
import { vote, share, search, affinity, parseQuery } from '../../src/discovery.ts'
import { campaignReport, inspectImage } from '../../src/service.ts'
import { callback, progress, add, cancel, post, job } from '../../src/commerce.ts'
import { book } from '../../src/shipping.ts'
import { visibleSection } from '../../src/ui.ts'
import { releaseInvites, level, eligible } from '../../src/releases.ts'
import { rewards } from '../../src/operations.ts'
clearEnv()
const act = (d, name, data = {}, u = user) =>
  action(ctx(d, 'account', {}, '', 'en', u), name, data, 'account')
const last = (d, kind) =>
  all(d.rows)
    .filter((x) => x.kind === kind)
    .at(-1)
function page(d, path, q = {}, lang = 'en', u = user) {
  const c = ctx(d, path, { ...q }, '', lang, u)
  const html = path === '' ? home(c) : (commerce(c) ?? extra(c))
  assert.ok(html?.includes('<main'), path)
  assert.ok(html.includes('lang="' + lang + '"'), path)
  assert.ok(!html.includes('>NaN<'), path)
  return html
}
function paid(d, items = [ready], terms = {}, u = user) {
  const o = checkout(d, items, { method: 'card', ...terms }, u)
  if (o.installments)
    for (const p of o.installments.filter((p) => p.when === 'now'))
      callback(d, {
        order: o.id,
        event: id(),
        reference: id(),
        status: 'paid',
        installment: p.id,
        currency: o.currency,
        amount: p.amount,
      })
  else
    callback(d, {
      order: o.id,
      event: id(),
      reference: id(),
      status: 'paid',
      currency: o.currency,
      amount: o.due,
    })
  return o
}
const ship = (d, o) => {
  for (const stage of ['packing', 'courier', 'delivered']) progress(d, o, 0, stage)
}
const program = (d, kind, params = {}) =>
  row(
    d,
    kind,
    id(),
    {
      en: 'Fixture campaign',
      ar: 'تجريبي',
      text: 'Sample',
      slug: kind,
      member: '',
      sku: ready,
      skus: [ready, pre].join(','),
      limit: '3',
      starts: String(Date.now() - day),
      ...params,
    },
    'approved',
    Date.now() + day,
  )
test('Campaign inserts are bilingual and personalization never echoes invalid display names', () => {
  for (const set of [calendar, cards, events, portraits]) assert.ok(set.length)
  for (const [n, birthday, text] of [
    [1, false, 'Welcome'],
    [5, false, 'Five caps'],
    [2, true, 'Happy birthday'],
    [8, false, 'Good to see'],
  ]) {
    const [en, ar] = note(n, birthday, ' اسم ')
    assert.ok(en.includes(text))
    assert.match(ar, /^اسم · /)
  }
  assert.ok(!note(3, false, '<text>')[0].includes('<'))
  assert.ok(note(1)[0].startsWith('Welcome'))
})
test('Directories, facets, measured sizes, sorting and all editorial routes', () => {
  const d = seed(),
    p = get(d, user),
    v = d.variants[ready]
  Object.assign(v, { brand: 'Sample Brand', team: 'Trial Team', league: '', unitsSold: 12 })
  for (const x of all(d.variants).filter((x) => x.model === v.model))
    Object.assign(x, { brand: v.brand, team: v.team, league: v.league })
  p.cm = 58
  p.likes = [ready, pre]
  p.recent = [pre]
  for (const lang of ['en', 'ar']) {
    for (const name of [
      'teams',
      'brands',
      'collections',
      'color',
      'styles',
      'new',
      'ready',
      'story',
      'edit',
      'policies',
      'care',
      'shipping',
      'contact',
      'support',
      'returns',
      'equipment',
      'community',
      'spotted',
      'drops',
      'hunt',
      'partner',
      'city',
      'summer',
      'winter',
      'launch',
      'first-drop',
      'teaser',
      'people',
      'year',
      'waitlist',
      'access',
      'barber',
      'battle-week',
      'local',
      'streets',
      'journey',
      'studio',
      'showcase',
      'mirror',
      'mirror/missing',
      'finder',
      'fit',
      'battle',
      'compare',
      'club',
      'discover',
      'favorites',
      'orders',
      'payments',
    ])
      page(d, name, {}, lang)
    for (const q of [
      { q: 'navy', min: '1', max: '120', sort: 'stock', fit: 'yes', ready: '1' },
      {
        height: v.height,
        material: v.material,
        closure: v.closure,
        metric: v.cm.join('–'),
        model: v.model,
        sort: 'sales',
      },
      { q: 'missingzzz', model: 'missing', min: '77', pre: '1' },
      {
        team: v.team,
        brand: v.brand,
        league: v.league,
        style: v.style,
        crown: v.crown,
        max: '900',
        sort: 'new',
        city: 'London',
      },
    ])
      page(d, 'shop', q, lang)
    page(d, 'color', { crown: v.crown }, lang)
    page(d, 'collections', { collection: v.collection }, lang)
    page(d, 'search', { q: 'meridian' }, lang)
    page(d, 'shared', { items: ready + ',' + ready + ',' + pre }, lang)
    page(d, 'shared', { items: 'retired' }, lang)
  }
  assert.ok(page(d, 'brands').includes('Sample Brand'))
  assert.ok(page(d, 'teams').includes('Trial Team'))
  assert.ok(search(d, p, { sort: 'sales' }).length)
  d.cfg.authority = 'center'
  p.bag = []
  p.later = []
  d.cfg.authority = 'center'
  d.variants = {}
  assert.match(page(d, 'collections'), /No collections/)
  assert.match(page(d, ''), /coming/)
  assert.match(page(d, 'product/retired'), /no longer available/)
  page(d, 'story')
})
test('Account merges preserve only the guest’s orders, data and quantities', () => {
  const d = seed(),
    member = id(),
    guest = id(),
    owner = id()
  const code = join(d, member)
  const o = checkout(d, [ready], {}, guest),
    other = checkout(d, [ready], {}, owner)
  const profile = get(d, guest),
    buyer = get(d, member)
  profile.likes = [ready, pre]
  buyer.likes = [ready]
  add(d, guest, ready, 1)
  add(d, member, ready, 1)
  const item = row(d, 'wardrobe', guest, { text: 'linen', shade: 'navy' })
  const hold = checkout(d, [pre], { method: 'bank' }, owner)
  assert.equal(merge(d, guest, code), member)
  assert.equal(o.owner, member)
  assert.equal(other.owner, owner)
  assert.equal(hold.owner, owner)
  assert.equal(item.owner, member)
  assert.deepEqual(buyer.likes, [ready, pre])
  assert.equal(buyer.bag[0].qty, 2)
  assert.deepEqual(profile.bag, [])
  assert.throws(() => merge(d, member, code))
  const pending = id()
  checkout(d, [ready], { method: 'bank' }, pending)
  assert.throws(() => merge(d, pending, code))
})
test('Consent, opt-outs, address removal, taste undo, reminders and price alerts', () => {
  const d = seed(),
    p = get(d, user)
  join(d, user)
  act(d, 'settings', {
    channel: 'sms',
    personal: 'yes',
    consent: 'yes',
    birthday: '2000-01-01',
    address: 'Sample avenue',
  })
  assert.equal(p.channel, 'sms')
  book(d, user, 'Tripoli', p.address, '0911111111')
  const address = last(d, 'delivery address')
  assert.match(page(d, 'account', { view: 'addresses' }), /Sample avenue/)
  assert.equal(act(d, 'forget-address', { key: address.id }), 'bag?city=Tripoli')
  assert.equal(p.address, '')
  for (const [sku, choice] of [
    [ready, 'like'],
    [pre, 'pass'],
    ['C1-56', 'like'],
    ['C1-60', 'like'],
  ])
    act(d, 'taste', { act: choice, sku })
  assert.ok(p.likes.length >= 2)
  page(d, 'discover')
  act(d, 'taste', { act: 'undo' })
  act(d, 'remind', { sku: ready })
  act(d, 'remind')
  act(d, 'waitlist', { consent: 'yes', email: 'demo@example.invalid', sku: pre })
  act(d, 'watch', { sku: ready, consent: 'yes', currency: 'USD', value: '1' })
  act(d, 'watch', { sku: pre, consent: 'yes', currency: 'LYD', value: '10' })
  assert.throws(() => act(d, 'waitlist', { email: 'invalid' }))
  assert.match(page(d, 'favorites'), /Price watch/)
  const jobs = ['price', 'newsletter', 'restock'].map((kind) =>
    row(d, kind, user, { sku: ready }, 'queued', 0, 'jobs'),
  )
  act(d, 'settings')
  assert.equal(p.channel, 'email')
  assert.ok(jobs.every((x) => x.state === 'suppressed'))
  assert.equal(last(d, 'watch').state, 'revoked')
  act(d, 'reset')
  assert.ok(!last(d, 'waitlist') && !last(d, 'watch'))
  assert.equal(p.likes.length, 0)
  assert.throws(() => act(d, 'unknown-action'))
})
test('Delivery history, private tracking, passport collection, referrals and sharing restrictions', () => {
  const d = seed(),
    p = get(d, user),
    friend = id()
  join(d, user)
  p.recent = [pre, ready]
  p.likes = [pre, ready]
  p.cm = 58
  const o = paid(d, [ready, 'C1-56'])
  ship(d, o)
  const second = checkout(d)
  const third = checkout(d, [pre], { method: 'bank' })
  row(d, 'packing', user, { order: o.id }, 'published')
  row(d, 'points', user, { n: '50000' }, 'earned', Date.now() + day)
  program(d, 'drop', { level: '1' })
  act(d, 'remind', { sku: pre })
  const pass = last(d, 'passport')
  assert.ok(pass)
  act(d, 'review', { key: pass.id, text: 'Comfortable' })
  admin(d, 'review', last(d, 'review').id, { next: 'approved' })
  act(d, 'memory', { key: pass.id, feel: '1' })
  act(d, 'ownership', { key: pass.id })
  assert.equal(pass.state, 'archived')
  act(d, 'ownership', { key: pass.id })
  for (const kind of ['collection', 'year', 'vote', 'referral']) {
    const path = act(d, 'share', { kind, ['item' + pass.id]: 'yes' })
    const link = last(d, kind)
    assert.ok(path.includes(link.link))
    assert.ok(page(d, 'shared/' + link.link, { kind }, 'en', friend).includes('<main'))
    if (kind === 'vote') {
      act(d, 'vote', { code: link.link, sku: pre, kind }, friend)
      assert.throws(() => act(d, 'vote', { code: link.link, sku: pre, kind }, friend))
    } else if (kind === 'referral') {
      act(d, 'refer', { code: link.link }, friend)
      assert.equal(get(d, friend).ref, user)
      row(
        d,
        'attribution',
        friend,
        { source: link.id, amount: '1500', currency: 'USD', order: o.id },
        'earned',
      )
    }
  }
  for (const lang of ['ar', 'en']) {
    for (const view of ['collection', 'addresses', 'requests', 'personal', 'settings', 'security', ''])
      page(d, 'account', { view }, lang)
    for (const path of [
      'orders',
      'payments',
      'club',
      'favorites',
      'orders-more',
      'passport/' + pass.link,
      'product/' + pass.data.sku,
      'bag',
      'order/' + o.id,
      'order/' + second.id,
      'order/' + third.id,
    ])
      page(d, path, {}, lang)
    const track = page(d, 'track', { code: o.track }, lang, friend)
    assert.ok(!track.includes(o.address) && !track.includes(o.phone))
    const passport = page(d, 'passport/' + pass.link, {}, lang, friend)
    assert.ok(!passport.includes(o.phone))
  }
  assert.throws(() => page(d, 'order/' + o.id, {}, 'en', friend))
  assert.throws(() => page(d, 'track', { code: 'expired' }))
  assert.match(page(d, 'club'), /Referral credit/)
  assert.match(page(d, 'bag'), /Resume or cancel payment/)
})
test('Gifts separate sender, recipient, address, cost changes, and expiring invitations', () => {
  for (const [city, rate, expected] of [
    ['Tripoli', 12000, 'claimed'],
    ['Benghazi', 19000, 'shipping review'],
    ['Benghazi', 7000, 'shipping review'],
  ]) {
    const d = seed(),
      recipient = id()
    d.cfg.showGifts = 'off'
    assert.match(page(d, 'gift'), /Customer care/)
    const o = paid(d, [ready], { wrap: 'gift' })
    d.routes[city].rate = rate
    get(d, user).giftDraft = { sku: ready, message: 'Gift & note' }
    assert.match(page(d, 'gift'), /Gift &amp; note/)
    act(d, 'gift', { order: o.id, message: 'Sample present' })
    const gift = last(d, 'gift')
    assert.match(page(d, 'gift/' + gift.link, {}, 'en', recipient), /Sample present/)
    assert.ok(page(d, 'gift').includes(gift.link))
    act(
      d,
      'claim',
      { code: gift.link, sku: 'C1-56', city, address: 'Recipient lane', phone: '0911234567' },
      recipient,
    )
    assert.equal(gift.state, expected)
    assert.ok(!page(d, 'gift').includes('Recipient lane'))
    page(d, 'gift/' + gift.link, {}, 'ar', recipient)
    if (expected === 'claimed') {
      gift.until = Date.now() - day
      assert.match(page(d, 'gift'), /Expired/)
    } else {
      assert.match(page(d, 'gift'), /Delivery difference/)
    }
    cancel(d, o)
    assert.match(page(d, 'gift'), /Cancelled/)
  }
})

import { hash } from '../../src/model.ts'
test('Local discovery, visual color matching, wardrobe, advice and unavailable features', () => {
  const d = seed(),
    p = get(d, user)
  p.likes = [ready]
  p.passes = ['retired', pre]
  p.member = true
  p.cm = 58
  assert.ok(Number.isFinite(affinity(d, p, d.variants[ready])))
  for (const [label, expected] of [
    ['white adjustable', 'Adjustable'],
    ['قابل للتعديل', 'Adjustable'],
  ])
    assert.equal(parseQuery(label).style, expected)
  assert.equal(parseQuery('نيو ايرا').brand, 'New Era')
  assert.equal(parseQuery('cream').color, 'cream')
  act(d, 'wardrobe', { text: 'Sweater', shade: 'navy', consent: 'yes' })
  const v = d.variants[ready]
  v.team = 'Dodgers'
  v.league = 'MLB'
  v.size = 'US 7'
  v.collection = 'Limited series'
  v.model = 'ZEBRA'
  assert.match(page(d, 'wardrobe'), /Sweater/)
  assert.match(page(d, 'shop'), /Size · US/)
  for (const [occasion, look, age] of [
    ['travel', 'contrast', 'teen'],
    ['court', 'tonal', 'adult'],
    ['daily', 'pattern', 'child'],
  ]) {
    const q = { occasion, look, age, color: 'navy', budget: '1000', team: v.team }
    for (const route of ['visual', 'match', 'advisor', 'stylist', 'finder']) page(d, route, q)
  }
  page(d, 'visual', { color: 'unknown' }, 'ar')
  page(d, 'teams')
  page(d, 'collections')
  for (const sort of ['stock', 'low', 'high']) assert.ok(search(d, p, { sort }).length)
  for (const q of ['ZEBRA', 'Limited series', 'zebrax', 'dodgersx', 'dodgers!']) search(d, p, { q })
  p.preferredSize = v.size
  assert.ok(search(d, p, { fit: 'yes' }).every((x) => x.size === v.size))
  for (const a of all(d.variants)) a.chart = ''
  assert.match(page(d, 'fit', { model: v.model }), /Chart unavailable/)
  assert.doesNotMatch(page(d, 'shop'), /Head circumference · cm/)
  for (const [flag, path] of [
    ['showCustom', 'custom'],
    ['showCommunity', 'community'],
    ['showFinder', 'finder'],
  ]) {
    d.cfg[flag] = 'off'
    assert.match(page(d, path), /Customer care/)
  }
})
test('Member releases, unique active claims, partner credit, vote and campaign rights', () => {
  const d = seed(),
    friend = id(),
    other = id()
  join(d, user)
  join(d, friend)
  d.cfg.launch = '0'
  const partner = program(d, 'partner', {
    location: 'Trial',
    locationAr: 'تجربة',
    member: 'yes',
    invite: hash(user),
    sku: '',
  })
  assert.equal(act(d, 'access', { kind: 'partner', code: partner.link }), 'account')
  assert.ok(visibleSection(ctx(d, 'partner'), 'partners'))
  const hunt = program(d, 'hunt', { location: 'Hunt', locationAr: 'بحث', points: '10' })
  page(d, 'hunt/' + hunt.link)
  act(d, 'access', { code: hunt.link, kind: 'hunt' })
  assert.ok(visibleSection(ctx(d, 'hunt'), 'hunt'))
  const drop = program(d, 'drop', { earlyTier: '0', member: 'yes', level: '1' })
  assert.ok(page(d, 'drops').includes('Fixture campaign'))
  assert.ok(level(d, user) >= 0)
  assert.equal(eligible(d, user, drop), true)
  assert.equal(act(d, 'access', { kind: 'drop', code: drop.link }), 'product/' + ready)
  assert.throws(() => act(d, 'access', { kind: 'drop', code: drop.link }))
  act(d, 'access', { kind: 'drop', code: drop.link }, friend)
  const otherDrop = program(d, 'drop', { sku: 'C1-56', invite: hash(friend) })
  assert.ok(!eligible(d, other, otherDrop))
  assert.throws(() => act(d, 'access', { kind: 'drop', code: otherDrop.link }, friend))
  get(d, friend).attr = ''
  drop.state = 'closed'
  releaseInvites(d)
  assert.equal(drop.data.limit, '3')
  const battle = program(d, 'battle')
  assert.ok(page(d, 'battle').includes(ready))
  act(d, 'vote', { code: battle.link, kind: 'battle', sku: ready })
  assert.ok(page(d, 'battle').includes('<main'))
  const poll = share(d, user, 'vote', [ready, pre])
  vote(d, friend, poll.link, pre)
  const campaign = program(d, 'campaign', { slug: 'summer' })
  assert.match(page(d, 'summer'), /Fixture campaign/)
  const entry = row(
    d,
    'submission',
    user,
    {
      text: 'Release',
      sku: ready,
      license: 'ok',
      credit: 'Model',
      location: 'Trial',
      campaign: campaign.id,
    },
    'approved',
    Date.now() + day,
  )
  assert.ok(page(d, 'community').includes('/community/' + entry.link))
  assert.ok(!page(d, 'community', {}, 'en', friend).includes('value="' + entry.id + '"'))
  campaign.state = 'closed'
  assert.ok(!page(d, 'spotted').includes('/community/' + entry.link))
  d.cfg.launch = String(Date.now() + 300000)
  assert.match(page(d, 'launch'), /Shop drop/)
  assert.match(page(d, 'launch', {}, 'en', other), /data-time/)
})
test('Campaign revenue, CAC, referrals and cost postings preserve currency and ownership', () => {
  const d = seed(),
    p = get(d, user)
  const source = program(d, 'campaign')
  p.attr = source.id
  const order = paid(d, [ready], { city: 'London', method: 'card', phone: '+442000000000' })
  ship(d, order)
  const other = paid(d)
  other.at = order.at + 10
  ship(d, other)
  post(d, source.id, 'Campaign', 'Bank', 3900)
  const future = program(d, 'campaign')
  p.attr = future.id
  const waiting = checkout(d)
  waiting.parcels[0].eta = Date.now() - day
  const report = campaignReport(d),
    current = report.find((r) => r.source === source.id)
  assert.equal(current.orders, 2)
  assert.equal(current.acquired, 1)
  assert.equal(current.cac, 3900)
  assert.equal(report.find((r) => r.source === future.id).cac, null)
  const ref = share(d, id(), 'referral', [])
  const attribution = row(d, 'attribution', user, { source: ref.id, order: other.id }, 'pending')
  const collab = program(d, 'collab')
  const blocked = row(d, 'attribution', user, { source: collab.id, order: other.id }, 'pending')
  row(d, 'attribution', user, { source: 'removed', order: other.id }, 'pending')
  rewards(d)
  assert.equal(attribution.state, 'rejected')
  assert.equal(blocked.state, 'pending')
})
test('Buyer proof acceptance, estimate, private media rights and restoration custody', () => {
  const d = seed(),
    p = get(d, user)
  const file = row(d, 'private', user, { body: 'Trial' }, 'uploaded', Date.now() + day)
  const input = { media: file.id, rights: 'yes' }
  inspectImage(d, input, user)
  assert.throws(() => inspectImage(d, input, id()))
  assert.throws(() => inspectImage(d, { media: file.id }, user))
  act(d, 'case', {
    kind: 'team',
    sku: ready,
    text: 'Trial',
    number: '2',
    thread: 'cream',
    fabric: 'navy',
    placement: 'front',
    roster: '56=1,58=2',
    ...input,
  })
  const team = last(d, 'team')
  const proof = row(d, 'private', user, { body: 'proof' }, 'uploaded', Date.now() + day)
  admin(d, 'quote', team.id, {
    amount: '500',
    sku: ready,
    response: 'Sample only',
    media: proof.id,
    rights: 'yes',
    next: 'quoted',
  })
  assert.match(page(d, 'quote/' + team.link), /Sample only/)
  assert.throws(() => act(d, 'accept', { key: team.id, version: 'old', confirmed: 'yes' }))
  act(d, 'accept', { key: team.id, version: team.data.version, confirmed: 'yes' })
  assert.equal(team.data.approvedVersion, team.data.version)
  const restoration = row(d, 'restore', user, { text: 'Handle carefully' }, 'paid')
  d.cfg.trained = 'sandbox'
  admin(d, 'quote', restoration.id, { next: 'intake', response: 'Item received' })
  assert.match(page(d, 'account', { view: 'requests' }), /Item received/)
  assert.equal(p.bag.length, 0)
})
test('Wallet consent, split shipping, final balance after cancellation and legacy refund closure', () => {
  const d = seed(),
    p = get(d, user)
  p.member = true
  const o = paid(d, [ready, 'C1-56'])
  delete o.installments
  o.method = 'bank'
  cancel(d, o, 0)
  const task = all(d.jobs).find((j) => j.kind === 'refund' && j.data.order === o.id)
  assert.throws(() => act(d, 'credit', { key: task.id }))
  assert.equal(act(d, 'credit', { key: task.id, consent: 'yes' }), 'order/' + o.id)
  const other = paid(d, [ready, 'C1-56'])
  cancel(d, other, 0)
  const refund = all(d.jobs).find((j) => j.kind === 'refund' && j.data.order === other.id)
  job(d, refund.id, true)
  assert.equal(other.pay, 'paid')
  const old = checkout(d, [ready, pre], { method: 'bank', schedule: 'split', second: 'bank' })
  delete old.installments
  delete old.schedule
  old.due = old.total - old.lines[1].refund
  callback(d, {
    order: old.id,
    currency: 'LYD',
    amount: old.due,
    status: 'paid',
    reference: id(),
    event: id(),
  })
  assert.equal(old.pay, 'deposit')
  cancel(d, old, 1)
  assert.equal(old.pay, 'paid')
  d.cfg.freeShipTier = '0'
  page(d, 'order/' + old.id)
  const mixed = checkout(d, [ready, pre], { plan: 'split', method: 'bank', schedule: 'split' })
  assert.equal(mixed.parcels.length, 2)
})
test('Public metadata is opt-in and reflects exact stock and origin', () => {
  const d = seed(),
    domain = 'https://shop.example.invalid'
  assert.equal(metadata(domain, 'shop', 'en'), '')
  assert.ok(!sitemap(domain, ['shop', 'account']).includes('<loc>'))
  d.cfg.authority = 'center'
  d.cfg.searchIndex = 'on'
  const env = {
    NODE_ENV: 'production',
    CV021_RELEASE: 'approved',
    CV021_MODE: 'live',
    CV021_STOREFRONT_ORIGIN: domain,
  }
  assert.equal(publicOrigin(d, env), domain)
  assert.equal(publicOrigin(d, { ...env, NODE_ENV: 'test' }), '')
  const v = d.variants[pre]
  v.publication = 'published'
  assert.match(metadata(domain, 'product/' + v.id, 'en', v, true), /PreOrder/)
  v.incoming = 0
  assert.match(metadata(domain, 'product/' + v.id, 'en', v, true), /OutOfStock/)
  assert.ok(!sitemap(domain, [...publicProducts(d), 'account'], true).includes('/account'))
})
test('Catalog media and payment previews fail closed without supported options or destinations', () => {
  const d = seed(),
    p = get(d, user),
    v = d.variants[ready]
  p.later = [
    { sku: ready, qty: 1 },
    { sku: 'retired', qty: 2 },
  ]
  p.recent = [pre, ready]
  v.description = ['Demo description', 'تجريبي']
  v.related = [pre]
  v.studio = {
    mesh: 'https://images.example.invalid/021/cap.glb',
    film: 'https://images.example.invalid/021/film.mp4',
    rights: 'trial',
  }
  process.env.CV021_MEDIA_ORIGIN = 'https://images.example.invalid'
  try {
    assert.match(page(d, 'product/' + ready), /cap\.glb/)
    assert.match(page(d, 'bag'), /Saved for later/)
    add(d, user, ready, 1)
    add(d, user, pre, 1)
    d.cfg.authority = 'demo'
    assert.match(page(d, 'payments'), /payment preview/)
    const preview = page(d, 'checkout', { city: 'Tripoli', plan: 'split', second: 'bank' })
    assert.match(preview, /data-preview-only="hold"/)
    const disabled = page(d, 'bag', { coupon: 'unknown' })
    assert.ok(disabled.includes('alert') || disabled.includes('coupon'))
    v.available = 0
    assert.match(page(d, 'payments'), /Review bag/)
    page(d, 'checkout')
    d.cfg.methods = ''
    assert.ok(!page(d, 'checkout').includes('id="confirmOrder"'))
    for (const route of all(d.routes)) route.active = false
    assert.match(page(d, 'bag'), /Delivery unavailable/)
    delete d.routes.Tripoli
    page(d, 'shop')
    p.bag = []
    p.later = []
    d.cfg.authority = 'center'
    d.variants = {}
    page(d, 'mirror')
    page(d, '')
  } finally {
    delete process.env.CV021_MEDIA_ORIGIN
  }
})

test('Punctuation, prefixes and an unavailable 3D silhouette preserve product discovery', () => {
  const d = seed(),
    v = d.variants[ready],
    p = get(d, user)
  for (const [name, q] of [
    ['bravissimo!', 'bravissimo!'],
    ['bravissimo', 'bravissim'],
  ]) {
    v.collection = name
    assert.deepEqual(
      search(d, p, { q }).map((x) => x.id),
      [ready],
    )
  }
  for (const variant of all(d.variants)) if (variant.model === v.model) variant.style = 'unsupported'
  assert.ok(!page(d, 'product/' + ready).includes('id="spin"'))
})
test('Year sharing orders selected passports by ownership date and omits older purchases', () => {
  const d = seed(),
    items = {}
  for (const [sku, days] of [
    [ready, 4],
    [pre, 10],
    [ready, 380],
  ]) {
    const pass = row(d, 'passport', user, { sku }, 'owned', Date.now() + day)
    pass.at -= days * day
    items['item' + pass.id] = 'yes'
  }
  act(d, 'share', { kind: 'year', ...items })
  assert.equal(last(d, 'year').data.skus, pre + ',' + ready)
})
test('Gift split cannot use cash for the first deposit even with a wallet balance', async () => {
  const { paymentFields } = await import('../../src/payment-view.ts')
  const d = seed()
  Object.assign(d.cfg, {
    methods: 'cod',
    firstMethods: 'cod',
    balanceMethods: 'cod',
    cashMode: 'point',
    cashInstructions: 'Fixture',
  })
  get(d, user).member = true
  row(d, 'store credit', user, { amount: '1000', currency: 'LYD' }, 'posted')
  const options = (wrap) =>
    paymentFields(ctx(d, 'checkout', { schedule: 'split', wrap }), d.routes.Tripoli, true, false)
  assert.ok(options('standard').includes('cod'))
  assert.equal(options('gift'), '')
})

test('Operational content survives a small catalog and changes to the featured product', async () => {
  const { copy } = await import('../../src/content.ts')
  const d = seed(),
    v = d.variants[ready],
    items = all(d.variants)
  d.cfg.authority = 'center'
  for (const it of items) {
    it.publication = 'published'
    it.collection = ''
  }
  assert.ok(!page(d, '').includes('collectionStory'))
  const slot = (name, data = {}) =>
    row(
      d,
      'layout',
      user,
      { slot: name, en: 'Trial section', ar: 'اختبار', sequence: '', image: '', link: 'shop', ...data },
      'scheduled',
      Date.now() + day,
    )
  slot('featured')
  slot('edit', { sequence: pre + ',' + ready })
  slot('styles', { sequence: ready })
  slot('contact')
  assert.equal(copy(d, 'contact', 'en', 'fallback'), 'Trial section')
  assert.match(page(d, 'contact'), /Trial section/)
  assert.match(page(d, ''), /collectionStory/)
  const poster = slot('poster', { showcase: ready, image: 'approved-fixture' })
  process.env.CV021_MEDIA_ORIGIN = 'https://media.example.invalid'
  try {
    v.studio = { mesh: 'https://media.example.invalid/021/item.glb', rights: 'test' }
    assert.match(page(d, ''), /item\.glb/)
    v.studio.film = 'https://media.example.invalid/021/video.webm'
    assert.match(page(d, '', {}, 'ar'), /video\.webm/)
    delete v.studio
    poster.data.showcase = ''
    poster.data.film = 'trial.webm'
    assert.match(page(d, ''), /trial\.webm/)
    assert.match(page(d, ''), /\/catalog\/approved-fixture/)
    poster.state = 'withdrawn'
    d.variants = { [ready]: v }
    v.collection = 'Special'
    v.available = 0
    const html = page(d, '')
    assert.match(html, /Special/)
    d.rows = {}
    assert.ok(!page(d, '').includes('curated'))
  } finally {
    delete process.env.CV021_MEDIA_ORIGIN
  }
})
test('Unavailable sizes, missing photography and discontinued options show safe alternatives', async () => {
  const { icon, days } = await import('../../src/ui.ts')
  const d = seed(),
    p = get(d, user),
    v = d.variants[ready]
  const old = ctx(d, 'shop')
  assert.match(icon('unknown'), /svg/)
  assert.match(days(old, 1), /day/)
  d.cfg.authority = 'demo'
  assert.match(old.form('case', '', {}, 'Review'), /inline/)
  delete d.cfg.authority
  p.personal = false
  v.brand = 'Trial'
  v.available = 0
  v.care = ['', '']
  v.chart = ''
  v.cm = []
  v.media = []
  for (const k of ['material', 'height', 'curve', 'closure']) v[k] = '—'
  for (const x of all(d.variants)) if (x.model === v.model) x.available = 0
  assert.match(page(d, 'product/' + ready), /Notify me for/)
  const reminder = row(d, 'reminder', user, { sku: ready }, 'active', Date.now() + day)
  assert.match(page(d, 'product/' + ready), /Size alert saved/)
  reminder.until = Date.now() - 1
  assert.match(page(d, 'product/' + ready), /Image unavailable/)
  d.variants = { [ready]: v }
  assert.match(page(d, 'shop'), /i-cap/)
  assert.ok(!page(d, 'product/' + ready).includes('More to explore'))
  assert.throws(() => page(d, 'shared'))
})
test('Opt-out, closed tools, search misses and browsing history in both languages', () => {
  const d = seed(),
    p = get(d, user)
  p.personal = true
  d.cfg.showFinder = 'off'
  assert.match(page(d, 'search', { q: 'vrrwzzzztest' }), /No results\. Try another color or size\./)
  assert.equal(last(d, 'search').state, 'miss')
  assert.match(page(d, 'search', { offset: '8' }), /Previous/)
  assert.match(page(d, 'fit', { model: 'C1' }), /C1/)
  assert.equal(visibleSection(ctx(d, 'shop'), 'partner'), false)
  act(d, 'fit', { known: ready })
  assert.equal(p.fitChoice, undefined)
  page(d, 'fit', { model: 'C1' })
  act(d, 'taste', { act: 'undo' })
  act(d, 'taste', { act: 'pass', sku: ready })
  act(d, 'taste', { act: 'pass', sku: ready })
  assert.deepEqual(p.passes, [ready])
  act(d, 'taste', { act: 'undo' })
  assert.deepEqual(p.passes, [])
  const address = row(d, 'delivery address', user, { address: 'Old', city: 'Tripoli' })
  p.address = 'New'
  act(d, 'forget-address', { key: address.id })
  assert.equal(p.address, 'New')
  row(d, 'notice', user, { attempt: '0' }, 'queued', 0, 'jobs')
  act(d, 'settings', { address: '', birthday: '' })
  assert.equal(p.personal, false)
  p.likes = [ready]
  row(d, 'watch', user, { sku: 'unlisted' }, 'active')
  assert.match(page(d, 'favorites'), /Price watch/)
  program(d, 'battle')
  p.passes = Object.keys(d.variants)
  assert.match(page(d, 'discover'), /seen all/)
  for (const lang of ['ar', 'en']) {
    p.member = false
    page(d, 'account', {}, lang)
    page(d, 'club', {}, lang)
    p.member = true
    d.cfg.freeShipTier = '1'
    d.cfg.points = '0'
    const invite = share(d, user, 'referral', [])
    row(d, 'attribution', user, { source: invite.id, amount: '1000', currency: 'LYD' }, 'credited')
    assert.ok(page(d, 'club', {}, lang).includes('LYD') || lang === 'ar')
    delete d.cfg.freeShipTier
    page(d, 'club', {}, lang)
  }
})
test('Published policies, shipping outages and support links use the active copy', () => {
  const d = seed()
  d.cfg.start = 'supplier'
  d.cfg.trained = 'sandbox'
  d.cfg.returns = '0'
  assert.match(page(d, 'equipment'), /Authorize intake/)
  for (const route of all(d.routes)) route.active = false
  assert.match(page(d, 'shipping'), /Delivery is unavailable/)
  assert.match(page(d, 'support', { ask: 'returns' }), /return eligibility/)
  d.cfg.authority = 'center'
  d.cfg.returns = '5'
  assert.ok(!page(d, 'returns', { ask: 'exchange' }).includes('Preview example only'))
  assert.match(page(d, 'contact', { ask: 'size advice' }), /details below/)
  page(d, 'support', { ask: 'شحن' }, 'ar')
})
test('Wallet tier, tracked delivery, test payment, and merchant confirmations use the correct order context', () => {
  const d = seed(),
    p = get(d, user)
  row(d, 'points', user, { n: '2000' }, 'earned', Date.now() + day)
  p.member = true
  add(d, user, ready, 1)
  assert.match(page(d, 'checkout', { city: 'Tripoli' }), /021 Black/)
  d.routes.Tripoli.carrier = 'Trial express'
  d.cfg.authority = 'center'
  d.cfg.methods = 'cod'
  d.variants[ready].publication = 'published'
  const confirm = page(d, 'checkout', { city: 'Tripoli', method: 'cod' })
  assert.match(confirm, /I reviewed this order/)
  assert.match(confirm, /Trial express/)
  let s = seed()
  const overseas = checkout(s, [ready], { city: 'London', method: 'card' })
  Object.assign(process.env, {
    CV021_STRIPE_TEST_KEY: 'sk_test_' + id(),
    CV021_STRIPE_WEBHOOK: 'whsec_' + id() + id() + id(),
    CV021_PAYMENT_ORIGIN: 'https://sample.example.invalid',
  })
  try {
    assert.match(page(s, 'order/' + overseas.id), /Stripe test checkout/)
  } finally {
    clearEnv()
  }
  s = seed()
  const bank = checkout(s, [ready], { method: 'bank', wrap: 'gift' })
  bank.transfer = { bank: 'Trial Bank', holder: 'Fixture', account: 'Trial-00' }
  assert.match(page(s, 'order/' + bank.id), /Trial Bank/)
  s = seed()
  const domestic = checkout(s, [ready])
  domestic.parcels[0].tracking = 'sample-tracking'
  const tracked = page(s, 'track', { code: domestic.track })
  assert.match(tracked, /sample-tracking/)
  assert.match(tracked, /Payments and actions/)
  assert.ok(!page(s, 'track', { code: domestic.track }, 'en', id()).includes('Payments and actions'))
  page(s, 'account')
})
test('Service case proofs, invoice visibility and quote authorization are revision-bound', () => {
  const d = seed()
  const proof = row(d, 'private', user, { body: 'sample' }, 'private', Date.now() + day)
  const data = {
    sku: ready,
    proof: proof.id,
    proofHash: 'fixture',
    amount: '150',
    version: '2',
    text: 'Fixture',
    response: 'Trial',
    invoice: 'trial-invoice',
    paid: '150000',
  }
  const sample = row(d, 'custom', user, { ...data }, 'quoted', Date.now() + day)
  const team = row(d, 'team', user, { ...data }, 'quoted', Date.now() + day)
  const requests = () => page(d, 'account', { view: 'requests' })
  assert.match(requests(), /Review quote/)
  page(d, 'quote/' + team.link)
  assert.match(requests(), /trial-invoice/)
  const approval = { key: sample.id, version: '2', confirmed: 'yes' }
  act(d, 'accept', approval)
  assert.equal(sample.state, 'proof')
  assert.match(requests(), /Supplier proof/)
  assert.throws(() => act(d, 'approve', { ...approval, version: '1' }))
  act(d, 'approve', approval)
  assert.equal(sample.state, 'approved')
  const expired = row(d, 'custom', user, { ...data, proof: 'expired' }, 'proof', Date.now() + day)
  assert.match(requests(), /Proof expired/)
  assert.throws(() => act(d, 'approve', { ...approval, key: expired.id }))
})

test('Small collections, missing options, inactive styles and opt-in indexing', () => {
  const d = seed(),
    p = get(d, user),
    v = d.variants[ready]
  p.preferredSize = v.size
  const alt = structuredClone(v)
  Object.assign(alt, {
    id: 'ALTERNATE',
    model: 'Alternate',
    size: '61',
    crown: 'cream',
    media: ['/p/look1.webp'],
  })
  v.media = ['/p/0.webp']
  d.variants = { [ready]: v, [alt.id]: alt }
  assert.match(page(d, 'product/' + ready), /Preferred size saved/)
  alt.team = v.team = 'Sample team'
  alt.league = v.league = 'Sample league'
  page(d, 'teams')
  page(d, 'color')
  page(d, 'studio')
  page(d, 'collections')
  assert.ok(ctx(d, 'shop', {}, '', 'ar').color('unlisted'))
  alt.media = ['/p/8.webp']
  page(d, 'studio')
  page(d, 'collections')
  page(d, 'match')
  d.cfg.authority = 'center'
  d.cfg.searchIndex = 'on'
  v.publication = 'published'
  Object.assign(process.env, {
    NODE_ENV: 'production',
    CV021_MODE: 'live',
    CV021_RELEASE: 'approved',
    CV021_STOREFRONT_ORIGIN: 'https://shop.example.invalid',
  })
  try {
    assert.match(page(d, 'product/' + ready), /rel="canonical"/)
  } finally {
    clearEnv()
  }
  p.member = false
  assert.match(page(d, 'club'), /Join 021 Club/)
  add(d, user, ready, 1)
  assert.match(page(d, 'gift'), /Save other bag items/)
  d.cfg.gift = '0'
  assert.ok(!page(d, 'discover').includes('href="/en/advisor"'))
  page(d, 'gift')
  d.variants = {}
  p.bag = []
  page(d, 'studio')
  page(d, 'match')
})
test('Advisor rankings reflect travel, court and tonal preferences without user history', async () => {
  const { rank } = await import('../../src/discovery.ts')
  const d = seed(),
    p = get(d, user)
  for (const v of all(d.variants)) {
    v.closure = 'Adjustable'
    v.height = 'High'
    v.thread = v.brim = v.crown
  }
  for (const [occasion, look] of [
    ['travel', 'pattern'],
    ['daily', 'tonal'],
    ['court', 'contrast'],
  ]) {
    const q = { occasion, look, color: 'navy', q: 'navy' }
    assert.ok(rank(d, p, q).length)
    const html = page(d, 'match', q)
    if (look === 'pattern') {
      assert.match(html, /Tonal stitching/)
      assert.match(html, /Adjustable for travel/)
    }
    page(d, 'finder', q)
  }
})
test('Complimentary delivery remains free after a gift claim and bank differences post once', async () => {
  const { settleGift } = await import('../../src/service.ts')
  const { proof } = await import('../../src/commerce.ts')
  for (const free of [true, false]) {
    const d = seed(),
      recipient = id()
    if (free) d.cfg.freeShipTier = '0'
    d.routes.Benghazi.rate = 21000
    const o = checkout(d, [ready], { wrap: 'gift', method: 'bank' })
    proof(d, user, o.id, 'proof')
    assert.match(page(d, 'order/' + o.id), /Under review/)
    admin(d, 'verify', o.id, { reference: 'proof' })
    assert.match(page(d, 'gift'), /Gift message/)
    act(d, 'gift', { order: o.id, message: 'Sample' })
    const gift = last(d, 'gift')
    d.variants[ready].available = 0
    page(d, 'gift/' + gift.link, {}, 'en', recipient)
    act(
      d,
      'claim',
      { code: gift.link, sku: ready, city: 'Benghazi', address: 'Test drive', phone: '0911234567' },
      recipient,
    )
    if (free) {
      assert.equal(gift.data.delta, '0')
      assert.equal(o.shipping, 0)
    } else {
      const amount = gift.data.delta
      assert.ok(Number(amount) > 0)
      settleGift(d, user, gift.id, amount, id() + id())
      assert.ok(all(d.posts).some((x) => x.debit === 'Bank' && x.amount === Number(amount)))
      assert.throws(() => settleGift(d, user, gift.id, amount, id() + id()))
    }
  }
})
test('Paid deliveries preserve a historical passport when a product chart was not recorded', async () => {
  const d = seed(),
    p = get(d, user)
  join(d, user)
  const o = paid(d)
  const drop = program(d, 'drop', { member: 'yes' })
  p.likes = [ready]
  assert.match(page(d, 'account'), /Track delivery/)
  ship(d, o)
  const pass = last(d, 'passport')
  delete pass.data.batch
  delete pass.data.chart
  o.parcels[0].history.push({ at: Date.now(), stage: 'inspection', note: '' })
  assert.match(page(d, 'passport/' + pass.link, {}, 'ar'), /inspection/)
  pass.state = 'returned'
  page(d, 'account', { view: 'collection' })
  const ref = share(d, user, 'referral', [])
  assert.match(page(d, 'shared/' + ref.link, { kind: 'referral' }), /Copy this private URL/)
  act(d, 'case', {
    kind: 'support',
    order: o.id,
    confirmed: 'yes',
    request: 'return',
    text: 'Sample',
    cause: 'condition',
  })
  assert.equal(last(d, 'support').data.cause, 'condition')
  assert.equal(drop.state, 'approved')
  assert.ok(p.member)
})
test('Split shipping, international duties and historical balance displays stay distinct', async () => {
  const { due } = await import('../../src/service.ts')
  const d = seed(),
    p = get(d, user)
  assert.equal(due(row(d, 'team', user, { amount: '10' }, 'approved')), 10000)
  add(d, user, pre, 1)
  assert.match(page(d, 'checkout', { city: 'London', method: 'card' }), /Import charges may apply/)
  d.cfg.freeShipTier = '0'
  d.cfg.tax = '0'
  const display = page(d, 'checkout', { method: 'bank', schedule: 'split', second: 'cod' })
  assert.ok(!display.includes('Includes delivery'))
  p.bag = []
  const international = checkout(d, [pre], { method: 'card', city: 'London', deposit: 'yes' })
  const receipt = () => page(d, 'order/' + international.id)
  assert.match(receipt(), /Test decline/)
  callback(d, {
    order: international.id,
    event: id(),
    reference: id(),
    status: 'paid',
    currency: international.currency,
    amount: international.due,
  })
  assert.match(receipt(), /Approve test payment/)
  international.method = 'bank'
  international.transfer = { bank: 'Archived bank', holder: 'Fixture', account: 'Trial' }
  assert.match(receipt(), /Archived bank/)
})
test('Matched phones reject self-referrals and prior customers. Accruals avoid duplicate reversal entries', async () => {
  const { reverse } = await import('../../src/commerce.ts')
  for (const self of [true, false]) {
    const d = seed(),
      owner = id()
    const previous = paid(d, [ready], {}, self ? owner : id())
    const next = paid(d)
    previous.at = next.at - 100
    ship(d, next)
    const source = share(d, owner, 'referral', [])
    const r = row(d, 'attribution', user, { source: source.id, order: next.id }, 'pending')
    rewards(d)
    assert.equal(r.state, 'rejected')
    const collab = program(d, 'collab', {
      finance: 'trial',
      contract: 'trial',
      reviewer: 'trial',
      percent: '10',
      sku: pre,
    })
    const empty = row(d, 'attribution', user, { source: collab.id, order: next.id }, 'pending')
    rewards(d)
    assert.equal(empty.data.amount, '0')
    const line = post(d, next.id, 'Partner', 'Partner payable', 1000)
    reverse(d, line.id)
    const corrected = row(
      d,
      'attribution',
      user,
      { source: collab.id, order: next.id, post: line.id },
      'reversed',
    )
    rewards(d)
    assert.equal(corrected.state, 'corrected')
    assert.equal(all(d.posts).filter((p) => p.reverses === line.id).length, 1)
  }
})

test('An empty brand directory offers the finder when no special-request brands are configured', async () => {
  const { taxonomy } = await import('../../src/model.ts')
  const { directory } = await import('../../src/listing.ts')
  const d = seed()
  d.variants = {}
  const defaults = taxonomy.brands
  try {
    taxonomy.brands = []
    const result = directory(ctx(d, 'brands'), false)
    assert.match(result, /Looking for a particular cap/)
    assert.ok(!result.includes('class="linkRow"'))
  } finally {
    taxonomy.brands = defaults
  }
})
