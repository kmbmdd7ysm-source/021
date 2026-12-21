import { retailUnits, tickets, saleLines } from './till.ts'
import { locations, pick, putBack } from './locations.ts'
import { prepareNotice } from './notices.ts'
import { issue } from './lots.ts'
import { restricted } from './releases.ts'
import { campaignReport } from './service.ts'
import {
  all,
  check,
  roundedRatio,
  taxonomy,
  day,
  id,
  row,
  type Data,
  type Dict,
  type Row,
} from './model.ts'
import { post, reverse, drift } from './commerce.ts'
export const permission: Dict<string[]> = {
  finance: ['settle', 'verify', 'jobs', 'refund', 'period', 'reverse', 'cost', 'export'],
  warehouse: ['stock', 'receive', 'inventory', 'transfer', 'packaging'],
  purchasing: ['receive', 'supply', 'price', 'quote', 'reports'],
  service: ['service', 'quote', 'return', 'address'],
  fulfillment: ['ship', 'capture', 'return', 'inventory'],
  marketing: ['campaign', 'content', 'review', 'reports'],
  partner: ['partner'],
}
export function allow(role: string, op: string) {
  return role === 'owner' || !!permission[role]?.includes(op)
}
export function units(n: string, limit = 1e8) {
  check(/^\d+$/.test(n) && Number.isSafeInteger(+n) && +n <= limit)
  return +n
}
export function audit(
  d: Data,
  who: string,
  op: string,
  ref: string,
  reason: string,
  before: unknown,
  after: unknown,
) {
  check(reason?.trim().length >= 3 && who)
  const redacted = (x: unknown) =>
    JSON.stringify(x, (_k, v) =>
      [
        'body',
        'assetHash',
        'account',
        'holder',
        'digest',
        'phone',
        'address',
        'track',
        'token',
        'link',
        'email',
      ].includes(_k)
        ? undefined
        : v,
    ) ?? '—'
  row(
    d,
    op,
    who,
    { ref, reason, before: redacted(before), after: redacted(after) },
    'committed',
    0,
    'audit',
  )
}
export function receive(
  d: Data,
  sku: string,
  qty: number,
  total: number,
  freight: number,
  customs: number,
  handling: number,
  ref: string,
  place?: string,
  invoice?: { currency: 'USD' | 'LYD'; fx: number; number: string },
) {
  const v = d.variants[sku]
  check(
    v &&
      qty > 0 &&
      Number.isInteger(qty) &&
      total > 0 &&
      ![total, freight, customs, handling].some((n) => !Number.isSafeInteger(n) || n < 0),
  )
  const fx = invoice?.fx ?? +d.cfg.fx
  const currency = invoice?.currency || 'LYD'
  const supplier = d.rows[ref]?.data.supplier || v.supplier
  if (invoice)
    check(
      ['LYD', 'USD'].includes(currency) &&
        Number.isSafeInteger(fx) &&
        fx > 0 &&
        fx <= 50000 &&
        /^[A-Za-z0-9._/-]{2,70}$/.test(invoice.number) &&
        !all(d.rows).some(
          (x) => x.kind === 'lot' && x.data.supplier === supplier && x.data.invoice === invoice.number,
        ),
      'Check supplier, invoice and exchange rate / راجع المورد والفاتورة وسعر الصرف',
    )
  const purchase = currency === 'USD' ? roundedRatio(total, fx, 100) : total
  const landed = purchase + freight + customs + handling
  check(purchase > 0 && Number.isSafeInteger(landed))
  const preorders = all(d.orders)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
    .flatMap((o) => o.lines)
    .filter((l) => l.sku === sku && l.pre && ['held', 'allocated'].includes(l.phase))
  const waiting = (l: (typeof preorders)[number]) =>
    l.qty - (l.picks || []).reduce((n, p) => n + p.qty, 0)
  const lots = all(d.rows).filter((r) => r.kind === 'lot' && r.data.sku === sku)
  const initial = v.available + v.allocated + v.held - preorders.reduce((n, l) => n + waiting(l), 0)
  check(initial >= 0)
  if (!lots.length && initial > 0)
    row(
      d,
      'lot',
      '021',
      { sku, remaining: String(initial), value: String(initial * v.cost), ref: 'opening' },
      'open',
      0,
      'rows',
      Date.now() - 1,
    )
  const r = row(
    d,
    'lot',
    '021',
    {
      sku,
      received: String(qty),
      place: place || v.location,
      purchase: String(purchase),
      invoice: invoice?.number || '',
      supplier,
      currency,
      fx: String(fx),
      original: String(total),
      freight: String(freight),
      customs: String(customs),
      handling: String(handling),
      remaining: String(qty),
      value: String(landed),
      ordinal: String(lots.length + 1),
      ref,
    },
    'open',
  )
  post(d, r.id, 'Inventory', 'Supplier payable', total, currency, fx)
  post(d, r.id, 'Inventory', 'Freight payable', landed - purchase)
  v.cost = roundedRatio(v.cost * v.available + landed, 1, v.available + qty)
  let free = qty
  for (const l of preorders) {
    const count = Math.min(waiting(l), free)
    if (count > 0) {
      ;(l.picks ??= []).push({ place: place || v.location, qty: count })
      free -= count
    }
    if (!free) break
  }
  r.data.preallocated = String(qty - free)
  if (v.mode === 'pre') v.incoming = Math.max(0, v.incoming - free)
  if (free) putBack(v, free, [{ place: place || v.location, qty: free }])
  return r
}
export { issue } from './lots.ts'
export function balance(d: Data) {
  const accounts: Dict<number> = {}
  for (const p of all(d.posts)) {
    const value = p.currency === 'USD' ? roundedRatio(p.amount, p.fx, 100) : p.amount
    accounts[p.debit] = (accounts[p.debit] || 0) + value
    accounts[p.credit] = (accounts[p.credit] || 0) - value
    check(Number.isSafeInteger(accounts[p.debit]) && Number.isSafeInteger(accounts[p.credit]))
  }
  const sum = (...keys: string[]) => keys.reduce((s, k) => s + (accounts[k] || 0), 0)
  const gross = -sum('Revenue', 'Shipping', 'Wrapping', 'Discounts', 'Returns', 'COGS')
  const contribution =
    gross -
    sum(
      'Packaging',
      'Fees',
      'Subsidy',
      'Campaign',
      'Partner',
      'Chargeback',
      'Delivery expense',
      'Return expense',
    )
  return {
    accounts,
    check: all(accounts).reduce((s, x) => s + x, 0),
    gross,
    contribution,
    net: contribution - sum('Expenses', 'FX', 'Inventory variance'),
  }
}
export function rewards(d: Data, now = Date.now()) {
  for (const r of all(d.rows).filter((r) => r.kind === 'attribution')) {
    const o = d.orders[r.data.order],
      source = d.rows[r.data.source]
    if (
      !source ||
      !['partner', 'referral', 'collab', 'hunt'].includes(source.kind) ||
      o.owner === source.owner
    )
      continue
    if (r.state === 'reversed' && r.data.post) {
      if (!all(d.posts).some((p) => p.reverses === r.data.post)) reverse(d, r.data.post)
      if (
        all(d.rows).some((x) => x.kind === 'remittance' && x.data.item === r.data.post) &&
        !r.data.recovery
      ) {
        const original = d.posts[r.data.post]
        r.data.recovery = post(
          d,
          o.id,
          'Partner receivable',
          'Partner payable',
          original.amount,
          original.currency,
          original.fx,
        )!.id
      }
      r.state = 'corrected'
    }
    if (
      r.state !== 'pending' ||
      now < r.until ||
      o.status !== 'complete' ||
      o.paid !== o.total ||
      o.refunded
    )
      continue
    if (
      source.kind === 'referral' &&
      (all(d.orders).some((x) => x.owner === source.owner && x.phone === o.phone) ||
        all(d.orders).some(
          (x) =>
            x.id !== o.id &&
            x.at < o.at &&
            (x.owner === o.owner || x.phone === o.phone) &&
            ['complete', 'confirmed'].includes(x.status),
        ))
    ) {
      r.state = 'rejected'
      continue
    }
    if (
      source.kind === 'collab' &&
      (!source.data.contract || !source.data.reviewer || !source.data.finance)
    )
      continue
    const eligible =
      source.kind === 'collab'
        ? o.lines
            .filter((l) => l.sku === source.data.sku && l.phase === 'delivered')
            .reduce((s, l) => s + l.refund, 0)
        : o.total
    const amount = Math.floor((eligible * (source.kind === 'referral' ? 2 : +source.data.percent)) / 100)
    check(amount >= 0 && amount <= o.total / 2)
    const charge = post(d, o.id, 'Partner', 'Partner payable', amount, o.currency, o.fx)
    r.data.post = charge?.id || ''
    r.data.amount = String(amount)
    r.data.currency = o.currency
    r.state = 'accrued'
  }
}
export function insight(d: Data, now = Date.now()) {
  const orders = all(d.orders),
    sold = orders.filter((x) => x.status === 'complete'),
    rows = all(d.rows)
  const count = (xs: string[]) =>
    xs.reduce<Dict<number>>((r, x) => {
      r[x] = (r[x] || 0) + 1
      return r
    }, {})
  const lines = sold.flatMap((o) => o.lines).filter((l) => l.phase === 'delivered')
  const shop = retailUnits(d, now)
  const counter = tickets(d).filter((x) => x.state !== 'void')
  const counterSkus = counter.flatMap((r) =>
    saleLines(r).flatMap((l) => Array<string>(l.qty).fill(l.sku)),
  )
  const replenishment = all(d.variants).map((v) => {
    const units = sold
      .filter((o) => o.at > now - 30 * day)
      .flatMap((o) => o.lines)
      .filter((l) => l.sku === v.id && l.phase === 'delivered')
      .reduce((s, l) => s + l.qty, shop.get(v.id) || 0)
    return {
      sku: v.id,
      votesLastWeek: rows.filter(
        (r) =>
          r.kind === 'ballot' &&
          r.at >= now - 7 * day &&
          d.rows[r.data.poll]?.kind === 'battle' &&
          r.data.sku === v.id,
      ).length,
      units30: units,
      coverDays: units ? Math.floor((v.available * 30) / units) : null,
      buy: Math.max(0, Math.ceil((units * +d.cfg.days) / 30) + v.threshold - v.available - v.incoming),
      confidence: units >= 20 ? 'medium' : 'low',
    }
  })
  const since = now - 30 * day
  const cohort = orders.filter((o) => o.at >= since)
  const complete = cohort.filter((o) => o.status === 'complete')
  const confirmed = cohort.filter((o) => o.status === 'complete' || o.status === 'confirmed')
  const intents = rows.filter(
    (r) => r.kind === 'support' && ['return', 'exchange'].includes(r.data.request) && r.at >= since,
  )
  const attempts = rows.filter((r) => r.kind === 'search' && r.at >= since)
  const queries = rows.filter((r) => r.kind === 'finder').map((r) => r.data.text.toLowerCase())
  const displayed = all(d.variants)
    .map((v) => ({
      sku: v.id,
      mentions: queries.filter(
        (q) => q.includes(v.id.toLowerCase()) || v.name.some((t) => q.includes(t.toLowerCase())),
      ).length,
    }))
    .filter((x) => x.mentions)
  const failed = rows.filter((r) => r.kind === 'search' && r.state === 'miss')
  return {
    battles: rows
      .filter((r) => r.kind === 'battle' && r.state === 'approved')
      .map((r) => ({
        pair: r.data.skus,
        ends: r.until,
        counts: count(
          rows.filter((x) => x.kind === 'ballot' && x.data.poll === r.id).map((x) => x.data.sku),
        ),
      })),
    funnel30: {
      held: cohort.length,
      confirmed: confirmed.length,
      delivered: complete.length,
      expired: cohort.filter((o) => o.status === 'expired').length,
      conversion: cohort.length ? complete.length / cohort.length : null,
      searches: attempts.length,
      missRate: attempts.length
        ? attempts.filter((r) => r.state === 'miss').length / attempts.length
        : null,
      serviceByCause: count(intents.map((r) => r.data.cause || 'other')),
      fitRequests: intents.filter((r) => r.data.cause === 'size').length,
    },
    sourcing: { total: queries.length, identified: displayed },
    campaigns: campaignReport(d),
    orders: orders.length + counter.length,
    completed: sold.length + counter.length,
    abandoned: orders.filter((x) => x.status === 'expired').length,
    city: count(orders.map((o) => o.route.city)),
    color: count([
      ...lines.map((l) => d.variants[l.sku].crown),
      ...counterSkus.map((s) => d.variants[s].crown),
    ]),
    size: count([
      ...lines.map((l) => d.variants[l.sku].size),
      ...counterSkus.map((s) => d.variants[s].size),
    ]),
    priceDemand: count(rows.filter((r) => r.kind === 'watch').map((r) => r.data.sku)),
    failed: failed.length,
    requests: count(
      queries.map((q) => taxonomy.teams.find((t) => q.includes(t.toLowerCase())) || 'other'),
    ),
    returns: count(
      rows.filter((r) => r.kind === 'support' && r.data.request).map((r) => r.data.request),
    ),
    repeat: all(count(sold.map((o) => o.owner))).filter((x) => x > 1).length,
    replenishment,
    drift: drift(d),
    queue: all(d.jobs).filter((j) => j.state !== 'done').length,
    alerts: {
      failedJobs: all(d.jobs).filter((j) => j.state === 'failed').length,
      overdueRefunds: all(d.jobs).filter(
        (j) => j.kind === 'refund' && j.state !== 'done' && now - j.at > day,
      ).length,
      pendingCarrier: rows.filter((r) => r.kind === 'failed delivery' && r.state === 'awaiting finance')
        .length,
      pendingInspection: rows.filter((r) => r.kind === 'inspection' && r.state === 'pending').length,
      lowStock: replenishment.filter((r) => r.buy > 0).length,
      overdueHolds: orders.filter((o) => o.status === 'holding' && o.expires <= now).length,
    },
    stuck: orders
      .filter(
        (o) =>
          o.status === 'confirmed' &&
          o.parcels.some(
            (p) => !['delivered', 'returned', 'cancelled'].includes(p.stage) && p.eta > 0 && p.eta < now,
          ),
      )
      .map((x) => x.id),
  }
}
export function bulk(d: Data, s: string, commit = false) {
  const ids = new Set<string>()
  const plan = s
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const [sku, a, ...extra] = line.split(',')
      check(!extra.length && d.variants[sku] && !ids.has(sku))
      ids.add(sku)
      const item = d.variants[sku]
      const after = units(a, 10000)
      check(
        after >= item.available - locations(item)[0].qty,
        'Count each location separately / راجع جرد كل موقع',
      )
      return {
        sku,
        before: item.available,
        after,
        ...(item.bins?.length ? { bins: locations(item) } : {}),
      }
    })
  if (commit) for (const r of plan) d.variants[r.sku].available = r.after
  return plan
}
export function makeProgram(d: Data, b: Dict<string>, owner: string) {
  check(
    ['hunt', 'partner', 'collab', 'drop', 'battle', 'campaign'].includes(b.program) &&
      b.en &&
      b.ar &&
      b.rights &&
      d.variants[b.sku],
  )
  check(
    /^[a-z0-9-]+$/.test(b.slug) && b.sku !== b.other && d.variants[b.other] && units(b.percent, 50) >= 0,
  )
  const starts = Date.parse(b.start + 'Z')
  check(
    ['0', '1', '2', '3', '4'].includes(b.earlyTier || '4') &&
      ['0', '1', '2', '3'].includes(b.minimum || '0'),
  )
  units(b.minutes || '0', 1440)
  if (b.program === 'collab')
    check(
      ['club', 'player', 'artist', 'barber', 'cafe', 'apparel', 'academy'].includes(b.discipline) &&
        /^[a-zA-Z0-9_-]{2,50}$/.test(b.contributor) &&
        Number(b.percent) > 0,
    )
  check(
    !all(d.rows).some(
      (r) => r.kind === b.program && r.data.slug === b.slug && !['rejected', 'closed'].includes(r.state),
    ),
  )
  check(Number.isFinite(starts) && units(b.limit, 10000) > 0)
  const r = row(
    d,
    b.program,
    owner,
    {
      starts: String(starts),
      en: b.en,
      ar: b.ar,
      slug: b.slug,
      sku: b.sku,
      skus: [b.sku, b.other].join(','),
      limit: b.limit,
      percent: b.percent,
      rights: b.rights,
      discipline: b.discipline || '',
      contributor: b.contributor || '',
      member: b.member || '',
      minimum: b.member || Number(b.minimum) > 0 ? b.minimum || '0' : '-1',
      earlyTier: b.earlyTier || '4',
      minutes: b.minutes || '0',
      perk: b.en,
    },
    'draft',
    starts + day * (b.program === 'battle' ? 7 : 30),
  )
  r.at = starts
  return r
}
export function ticket(d: Data, r: Row, b: Dict<string>) {
  check(
    r &&
      [
        'finder',
        'team',
        'custom',
        'support',
        'restore',
        'exchange',
        'review',
        'submission',
        'hunt',
        'partner',
        'collab',
        'campaign',
        'battle',
        'drop',
        'recipient',
      ].includes(r.kind),
  )
  const { next } = b
  if (
    r.kind === 'restore' &&
    ['intake', 'cleaning', 'reshaped', 'returning', 'closed', 'condition'].includes(next)
  ) {
    check(b.response && d.cfg.trained === 'sandbox')
    const previous = JSON.parse(r.data.custody || '[]')
    r.data.custody = JSON.stringify([
      ...previous,
      { at: Date.now(), stage: next, reference: b.response },
    ])
    row(d, 'custody', r.owner, { case: r.id, reference: b.response }, next, 0, 'events')
  }
  if (next === 'quoted') {
    check(
      ['finder', 'team', 'custom', 'restore'].includes(r.kind) &&
        ['open', 'quoted', 'condition', 'proof accepted'].includes(r.state) &&
        b.response &&
        d.variants[b.sku] &&
        units(b.amount) > 0,
    )
    if (r.kind === 'custom' || (r.kind === 'team' && r.data.media))
      check(r.data.proof && d.rows[r.data.proof]?.until > Date.now())
    if (r.kind === 'finder') check(+b.amount * 1000 === d.variants[b.sku].price.LYD)
    row(
      d,
      'quote revision',
      r.owner,
      {
        case: r.id,
        amount: b.amount,
        response: b.response,
        sku: b.sku,
        proofHash: r.data.proofHash || '',
      },
      'issued',
      0,
      'events',
    )
    Object.assign(r.data, {
      deposit: r.kind === 'team' && Number(d.cfg.deposit) > 0 ? d.cfg.deposit : '100',
      amount: b.amount,
      sku: b.sku,
      version: id(),
    })
    r.until = Date.now() + 7 * day
  } else {
    const allowed: Dict<string[]> = {
      open: ['resolved', 'condition', 'proof'],
      moderation: ['approved', 'rejected'],
      draft: ['approved', 'rejected'],
      approved: ['closed'],
      paid: ['production', 'intake'],
      intake: ['cleaning'],
      cleaning: ['reshaped'],
      reshaped: ['returning'],
      returning: ['closed'],
      production: ['shipped'],
      shipped: ['closed'],
      review: ['ready'],
    }
    check(allowed[r.state]?.includes(next))
    check(r.kind !== 'collab' || next !== 'approved')
    if (r.kind === 'drop' && next === 'approved') {
      const v = d.variants[r.data.sku]
      check(
        !restricted(d, v.id) &&
          r.until > Date.now() &&
          v.mode === 'ready' &&
          +r.data.limit <= v.available &&
          !v.held,
      )
    }
    if (next === 'production')
      check(
        ['team', 'custom'].includes(r.kind) &&
          d.cfg.production === 'sandbox' &&
          (!r.data.proof ||
            (r.data.approvedVersion === r.data.version && d.rows[r.data.proof]?.until > Date.now())),
      )
    if (next === 'intake') check(r.kind === 'restore' && d.cfg.trained === 'sandbox')
    if (next === 'proof') {
      check(
        r.kind === 'custom' && b.response && r.data.proof && d.rows[r.data.proof]?.until > Date.now(),
      )
      r.data.version = id()
      r.until = Math.min(d.rows[r.data.proof].until, Date.now() + 7 * day)
    }
    if (next === 'condition') check(r.kind === 'restore')
    check(r.kind !== 'recipient')
  }
  if (next === 'closed' && ['shipped', 'returning'].includes(r.state) && r.data.paid)
    post(d, r.id, 'Advances', 'Revenue', +r.data.paid)
  if (r.kind === 'restore' && ['intake', 'cleaning', 'reshaped', 'returning'].includes(next))
    check(b.response)
  r.data.response = b.response || r.data.response || ''
  r.state = next
}
export function pos(d: Data, staff: string, barcode: string, cash: number) {
  const v = all(d.variants).find((v) => v.barcode === barcode)
  check(v && v.mode === 'ready' && !restricted(d, v.id) && v.available > 0 && cash === v.price.LYD)
  const shift = row(
    d,
    'shift',
    staff,
    { channel: 'POS', location: d.cfg.location, cash: String(cash), sku: v.id, barcode },
    'open',
  )
  shift.data.location = pick(v, 1)[0].place
  post(d, shift.id, 'Cash', 'Revenue', cash)
  post(
    d,
    shift.id,
    'COGS',
    'Inventory',
    all(d.rows).some((r) => r.kind === 'lot' && r.data.sku === v.id) ? issue(d, v.id, 1) : v.cost,
  )
  return shift
}
export function closeShift(d: Data, r: Row, counted: number) {
  check(r.kind === 'shift' && r.state === 'open')
  r.state = counted === +r.data.cash ? 'balanced' : 'investigate'
  r.data.counted = String(counted)
  return balance(d)
}
export function publish(d: Data, en: string, ar: string, link: string, start: number, until: number) {
  check(
    en.trim() &&
      /[\u0600-\u06ff]/.test(ar) &&
      ['shop', 'discover', 'new', 'collections', 'drops', 'ready', 'community', 'teams'].includes(
        link,
      ) &&
      start < until,
  )
  const r = row(d, 'revision', '021', { en, ar, link }, 'scheduled', until)
  r.at = start
  return r
}
export function rotate(d: Data, now = Date.now()) {
  const revision = all(d.rows)
    .filter((r) => r.kind === 'revision' && r.state !== 'withdrawn' && r.at <= now && r.until > now)
    .sort((a, b) => b.at - a.at)[0]
  if (revision) {
    d.cfg.hero = revision.data.en
    d.cfg.hero_ar = revision.data.ar
    d.cfg.link = revision.data.link
    revision.state = 'published'
  } else {
    d.cfg.hero = 'IT’S ALWAYS 021.'
    d.cfg.hero_ar = 'ديما 021.'
    d.cfg.link = 'shop'
  }
}
export function notify(d: Data, now = Date.now()) {
  const hour = (new Date(now).getUTCHours() + 2) % 24,
    [start, end] = d.cfg.quiet.split(',').map(Number)
  if (hour >= start || hour < end) return
  for (const r of all(d.jobs).filter(
    (x) => ['price', 'notice', 'restock'].includes(x.kind) && x.state === 'queued',
  )) {
    prepareNotice(d, r)
  }
}
