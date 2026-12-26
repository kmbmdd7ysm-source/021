import { bindOrderEmail } from './notices.ts'
import { needsDetails } from './payments.ts'
import {
  plan,
  paymentStage,
  issueParts,
  unpaid,
  part,
  record,
  payable,
  submitProof,
  reverseParts,
  collectable,
  outstanding,
  options,
  schedules,
} from './payments.ts'
import { dinarEnabled, canHost } from './merchant.ts'
import { wallet, storeCredit } from './credit.ts'
import { book, served } from './shipping.ts'
import { authorized, eligible, releaseInvites, restricted } from './releases.ts'
import { isolate } from './returns.ts'
import { pick, putBack } from './locations.ts'
import { issue } from './lots.ts'
import {
  all,
  base,
  check,
  day,
  get,
  hash,
  id,
  own,
  roundedRatio,
  row,
  stock,
  type Data,
  type Dict,
  type Currency,
  type Order,
  type Quote,
  type Posting,
  type Installment,
  type Item,
} from './model.ts'
import { createHmac, timingSafeEqual } from 'node:crypto'
export function post(
  d: Data,
  ref: string,
  debit: string,
  credit: string,
  amount: number,
  currency: Currency = 'LYD',
  fx = +d.cfg.fx,
  reverses = '',
  at = Date.now(),
) {
  if (amount === 0) return
  check(
    debit !== credit &&
      Number.isSafeInteger(fx) &&
      (currency === 'LYD' || fx > 0) &&
      Number.isSafeInteger(amount) &&
      amount > 0 &&
      at > +d.cfg.closed,
    'Period or amount / الفترة أو القيمة',
  )
  if (reverses) check(d.posts[reverses] && !all(d.posts).some((x) => x.reverses === reverses))
  const doc = 'J-' + String(all(d.posts).length + 1).padStart(8, '0')
  const v: Posting = { id: id(), doc, ref, debit, credit, amount, currency, fx, reverses, at }
  d.posts[v.id] = v
  return v
}
export function reverse(d: Data, key: string) {
  const p = d.posts[key]
  check(p)
  return post(d, p.ref, p.credit, p.debit, p.amount, p.currency, p.fx, p.id)
}
export function prices(d: Data, v: Dict<string>, bag: Item[], owner: string): Quote {
  check(!d.cfg.displayMode || d.cfg.displayMode === 'normal', 'Checkout paused / الطلبات متوقفة مؤقتاً')
  const route = d.routes[v.city || 'Tripoli']
  check(route?.active && bag.length, 'Check route and bag / راجع العنوان والسلة')
  check(
    bag.every((x) => served(route, x.sku)),
    'Restricted destination / الوجهة غير مدعومة للقطعة',
  )
  const { currency: c } = route,
    fx = +d.cfg.fx
  const pre = bag.some((a) => d.variants[a.sku]?.mode === 'pre'),
    ready = bag.some((a) => d.variants[a.sku]?.mode === 'ready')
  const split = pre && ready && v.plan === 'split'
  const method = v.method || 'card'
  const staged = c === 'LYD' && method !== 'credit' && v.wrap !== 'gift'
  if (d.cfg.authority === 'center') check(Number.isSafeInteger(fx) && fx > 0)
  if (!staged)
    check(
      (method === 'credit' &&
        get(d, owner).member &&
        !v.deposit &&
        v.schedule !== 'split' &&
        (!pre || schedules(d).full)) ||
        (c === 'LYD'
          ? options(d, route, 'ready').includes(method)
          : (d.cfg.authority !== 'center' || canHost(d, method)) &&
            d.cfg.methods.split(',').includes(method) &&
            ['card', 'apple', 'google'].includes(method)),
      'Payment unavailable / وسيلة الدفع غير متاحة',
    )
  const n = bag.reduce((s, i) => s + i.qty, 0),
    coupon = v.coupon?.trim() || '',
    wrap = v.wrap || 'standard'
  check(n <= 12 && ['gift', 'black', 'standard', 'box'].includes(wrap) && n > 0)
  if (coupon) check(coupon === d.cfg.coupon && n >= 2, 'Coupon requires two / الكوبون لقطعتين')
  if (wrap === 'box')
    check(
      [2, 3].includes(n) &&
        bag.every(
          (i) => !d.variants[i.sku].equipment && !['Bucket', 'Beanie'].includes(d.variants[i.sku].style),
        ) &&
        !split,
      'Box fits 2–3 baseball caps / تتسع العلبة لقبعتين أو ثلاث',
    )
  if (wrap === 'gift' || wrap === 'black') check(n === 1 && !split && !d.variants[bag[0].sku].equipment)
  if (wrap === 'gift')
    check(
      n === 1 &&
        !pre &&
        method !== 'cod' &&
        !(d.cfg.authority === 'center' && ['local', 'jawwal'].includes(method)),
      'Gift needs one paid ready cap / اختر قبعة واحدة جاهزة وادفع مسبقاً',
    )
  const lines = bag.map(({ sku, qty }) => {
    const a = d.variants[sku]
    check(a && stock(a) >= qty && Number.isInteger(qty) && qty > 0, 'Size sold out / المقاس نفد')
    check(
      authorized(d, owner, sku) && (!restricted(d, sku) || (qty === 1 && wrap !== 'gift')),
      'Invitation required / تحتاج دعوة',
    )
    const isPre = a.mode === 'pre'
    return {
      sku,
      qty,
      price: a.price[c],
      cost: base(a.cost, c, fx),
      parcel: split && isPre ? 1 : 0,
      pre: isPre,
      phase: 'held' as const,
      refund: 0,
    }
  })
  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0),
    discount = coupon || wrap === 'box' ? Number((BigInt(subtotal) * BigInt(d.cfg.percent)) / 100n) : 0
  let left = discount
  for (const [i, l] of lines.entries()) {
    const part =
      i === lines.length - 1
        ? left
        : Number((BigInt(discount) * BigInt(l.qty) * BigInt(l.price)) / BigInt(subtotal))
    l.refund = l.qty * l.price - part
    left -= part
  }
  check(
    +d.cfg[wrap === 'box' ? 'standard' : wrap] >= (split ? 2 : 1),
    'Packaging unavailable / التغليف غير متاح',
  )
  const packCost = base(Number(d.cfg['cost_' + (wrap === 'box' ? 'standard' : wrap)] || 3000), c, fx)
  if (wrap === 'black')
    check(
      tier(d, owner) === 3 &&
        lines.reduce((s, l) => s + l.refund - l.cost * l.qty, 0) - packCost >=
          base(Number(d.cfg.blackMargin || 50000), c, fx),
    )
  const free =
    tier(d, owner) >= Number(d.cfg.freeShipTier ?? 4) &&
    subtotal - discount - lines.reduce((s, l) => s + l.qty * l.cost, 0) - route.rate * (split ? 2 : 1) >=
      base(Number(d.cfg.perkMargin || 50000), c, fx)
  const shipping = free ? 0 : route.rate * (split ? 2 : 1),
    pack = wrap === 'gift' ? base(+d.cfg.wrap, c, fx) : 0
  const tax = roundedRatio(subtotal - discount + pack, +d.cfg.tax, 10000)
  const total = subtotal - discount + shipping + pack + tax
  if (method === 'credit')
    check(
      wallet(d, owner, c) >= total,
      'Store credit must cover the full order / يجب أن يغطي الرصيد كامل قيمة الطلب',
    )
  const schedule = staged ? plan(d, route, lines, v, shipping, tax, pack) : undefined
  const deposit = pre && c === 'USD' && v.deposit === 'yes'
  if (deposit) check(+d.cfg.deposit > 0 && +d.cfg.deposit < 100)
  const due = schedule
    ? schedule.parts.filter((p) => p.when === 'now').reduce((n, p) => n + p.amount, 0)
    : total -
      (deposit
        ? Math.floor(
            (lines.filter((l) => l.pre).reduce((s, l) => s + l.refund, 0) *
              (100 - Number(d.cfg.deposit))) /
              100,
          )
        : 0)
  check(
    Number.isSafeInteger(total) &&
      total > 0 &&
      (!schedule || schedule.parts.reduce((n, p) => n + p.amount, 0) === total),
  )
  return {
    ...(schedule ? { schedule } : {}),
    ...((method === 'bank' || schedule?.parts.some((p) => p.method === 'bank')) && d.cfg.bankAccount
      ? { transfer: { bank: d.cfg.bankName, holder: d.cfg.bankHolder, account: d.cfg.bankAccount } }
      : {}),
    route: { ...route },
    lines,
    currency: c,
    fx,
    shipping,
    pack,
    packCost,
    discount,
    total,
    due,
    tax,
    taxRate: Number(d.cfg.tax),
    method,
    coupon,
    wrap,
    start: d.cfg.start,
    parcelDays: [
      route.days + (pre && !split ? +d.cfg.days : 0),
      ...(split ? [route.days + +d.cfg.days] : []),
    ],
  }
}
export const fingerprint = (q: Quote) =>
  hash(
    JSON.stringify([
      q.lines,
      q.transfer,
      q.route.city,
      q.route.carrier,
      q.route.country,
      q.packCost,
      q.fx,
      q.currency,
      q.discount,
      q.tax,
      q.taxRate,
      q.wrap,
      q.coupon,
      q.method,
      q.total,
      q.due,
      q.schedule,
      q.start,
      q.parcelDays,
    ]),
  )
export function add(d: Data, u: string, sku: string, delta: number) {
  const b = get(d, u).bag,
    i = b.find((x) => x.sku === sku),
    q = (i?.qty || 0) + delta
  check(
    d.variants[sku] &&
      (delta < 0 || !d.cfg.displayMode || d.cfg.displayMode === 'normal') &&
      delta !== 0 &&
      Number.isInteger(delta) &&
      q >= 0 &&
      (delta < 0 || stock(d.variants[sku]) >= q) &&
      (delta < 0 || (q <= 12 && authorized(d, u, sku) && (!restricted(d, sku) || q === 1))),
  )
  if (!q && i) b.splice(b.indexOf(i), 1)
  else if (i) i.qty = q
  else b.push({ sku, qty: q })
}
export function note(d: Data, o: Order, state: string, at = Date.now()) {
  row(d, 'order', o.owner, { order: o.id }, state, 0, 'events', at)
  const update = row(d, 'notice', o.owner, { order: o.id, state, attempt: '0' }, 'queued', 0, 'jobs', at)
  bindOrderEmail(d, update)
}
export function hold(d: Data, u: string, v: Dict<string>, now = Date.now()) {
  expire(d, now)
  const key = hash(u + ':' + v.key)
  const prev = all(d.orders).find((x) => x.token === key)
  if (prev) return prev
  check(
    v.key?.length >= 12 && !all(d.orders).some((x) => x.owner === u && x.status === 'holding'),
    'Existing hold / لديك حجز قائم',
  )
  const p = get(d, u),
    q = prices(d, v, p.bag, u)
  const program = d.rows[p.attr]
  if (program?.kind === 'drop') {
    const claim = all(d.rows).find(
      (r) =>
        r.kind === 'redemption' &&
        r.owner === u &&
        r.data.source === program.id &&
        r.state === 'claimed',
    )
    check(
      eligible(d, u, program, now) &&
        claim?.state === 'claimed' &&
        q.lines.filter((l) => l.sku === program.data.sku).reduce((s, l) => s + l.qty, 0) === 1,
    )
    claim.state = 'reserved'
    claim.until = Math.min(now + Number(d.cfg.hold) * 1000, program.until)
  }
  check(fingerprint(q) === v.quote, 'Quote changed. Review again / تغيّر السعر، راجع الطلب')
  const phone = v.phone.replace(/[\s-]/g, '').replace(/^0(?=9\d{8}$)/, '+218')
  check(
    (q.currency === 'LYD' ? /^\+2189\d{8}$/ : /^\+[1-9]\d{7,14}$/).test(phone) &&
      v.address.trim().length >= 5,
    'Check phone and address / راجع الهاتف والعنوان',
  )
  const o: Order = {
    ...q,
    id: '021-' + id().slice(0, 12),
    owner: u,
    at: now,
    expires:
      now + (q.schedule ? q.schedule.expiry * 1000 : q.method === 'bank' ? day : +d.cfg.hold * 1000),
    track: id(),
    address: v.address,
    phone,
    token: key,
    status: 'holding',
    pay: 'pending',
    paid: 0,
    refunded: 0,
    parcels: q.parcelDays.map((days, index) => ({
      stage: 'received',
      eta: q.lines.some((l) => l.pre && l.parcel === index) ? 0 : now + days * day,
      history: [{ at: now, stage: 'received', note: '' }],
    })),
    attr:
      program?.kind === 'collab' &&
      (program.state !== 'approved' ||
        program.until <= now ||
        program.at > now ||
        !q.lines.some((l) => l.sku === program.data.sku))
        ? ''
        : p.attr,
    channel: 'online',
    location: d.cfg.location,
    receipt: '',
    returnState: 'none',
  }
  if (program?.kind === 'drop')
    o.expires = Math.min(o.expires, program.until, now + Number(d.cfg.hold) * 1000)
  issueParts(o)
  d.orders[o.id] = o
  for (const l of o.lines) {
    const a = d.variants[l.sku]
    if (l.pre) a.incoming -= l.qty
    else l.picks = pick(a, l.qty)
    a.held += l.qty
  }
  const pack = o.wrap === 'box' ? 'standard' : o.wrap
  d.cfg[pack] = String(+d.cfg[pack] - o.parcels.length)
  note(d, o, 'received', now)
  if (v.remember) {
    book(d, u, o.route.city, v.address, phone)
    p.address = v.address
    p.phone = phone
  }
  if (o.method === 'credit') {
    storeCredit(d, o, -o.total)
    o.paid = o.total
    confirm(d, o, now)
  }
  if (o.due === 0) confirm(d, o, now)
  return o
}
export function confirm(d: Data, o: Order, now: number) {
  check(o.status === 'holding')
  const redemption = all(d.rows).find(
    (r) =>
      r.kind === 'redemption' &&
      r.owner === o.owner &&
      r.data.source === o.attr &&
      r.state !== 'released',
  )
  if (redemption) {
    redemption.state = 'used'
    get(d, o.owner).attr = ''
  }
  if (d.rows[o.attr]?.kind === 'referral') get(d, o.owner).attr = ''
  o.status = 'confirmed'
  o.pay = !o.paid ? 'cod' : o.paid < o.total ? 'deposit' : 'paid'
  const p = get(d, o.owner)
  for (const l of o.lines) {
    l.phase = 'allocated'
    const a = d.variants[l.sku]
    a.held -= l.qty
    a.allocated += l.qty
    const i = p.bag.find((x) => x.sku === l.sku)
    if (i) add(d, o.owner, l.sku, -Math.min(i.qty, l.qty))
  }
  for (const [i, parcel] of o.parcels.entries()) {
    const pre = o.lines.some((l) => l.pre && l.parcel === i)
    if (!pre || o.start === 'payment') parcel.eta = now + o.parcelDays[i] * day
    const milestone = o.installments
      ? pre
        ? o.schedule!.percent < 100
          ? 'deposit'
          : 'paid'
        : collectable(o, i)
          ? 'cod'
          : 'paid'
      : o.pay
    parcel.history.push({ at: now, stage: milestone, note: '' })
    if (pre) parcel.history.push({ at: now, stage: 'preconfirmed', note: '' })
  }
  note(d, o, o.pay, now)
}
export function expire(d: Data, now = Date.now()) {
  for (const o of all(d.orders)) if (o.status === 'holding' && o.expires <= now) cancel(d, o, -1, true)
  releaseInvites(d, now)
  for (const r of all(d.rows))
    if (
      r.until &&
      r.until <= now &&
      ['private', 'wardrobe', 'packing', 'submission', 'search', 'waitlist', 'recipient'].includes(
        r.kind,
      )
    )
      delete d.rows[r.id]
}
export function refund(d: Data, o: Order, n: number, from = 'Advances', p?: Installment) {
  if (!n) return
  check(n > 0 && n <= o.paid - o.refunded)
  o.refunded += n
  o.pay = 'refund pending'
  post(d, o.id, from, 'Refund payable', n, o.currency, o.fx)
  if (o.method === 'credit') {
    storeCredit(d, o, n)
    o.pay = o.status === 'confirmed' ? 'paid' : 'refunded'
  } else {
    check(
      !o.installments ||
        (p && p.status === 'paid' && p.refunds.reduce((a, x) => a + x.amount, 0) + n <= p.amount),
    )
    const task = row(
      d,
      'refund',
      o.owner,
      {
        order: o.id,
        amount: String(n),
        attempt: '0',
        ...(p ? { installment: p.id, method: p.method, reference: p.reference! } : {}),
      },
      'queued',
      0,
      'jobs',
    )
    p?.refunds.push({ at: task.at, job: task.id, amount: n })
  }
}
export function cancel(d: Data, o: Order, index = -1, expired = false) {
  check(o.status === 'holding' || o.status === 'confirmed')
  const active = o.lines.filter((l) => l.phase === 'allocated' || l.phase === 'held')
  const chosen = index < 0 ? active : active.filter((l) => o.lines.indexOf(l) === index)
  check(
    chosen.length &&
      (o.status === 'confirmed' || index === -1) &&
      chosen.every((l) => ['received', 'supplier', 'delay'].includes(o.parcels[l.parcel].stage)),
  )
  const oldTax = o.tax
  let amount = 0
  for (const l of chosen) {
    const v = d.variants[l.sku]
    v[l.phase === 'held' ? 'held' : 'allocated'] -= l.qty
    if (l.pre) {
      const received = (l.picks || []).reduce((n, x) => n + x.qty, 0)
      check(received <= l.qty)
      if (received) putBack(v, received, l.picks)
      v.incoming += l.qty - received
    } else putBack(v, l.qty, l.picks)
    l.phase = 'cancelled'
    amount += l.refund
  }
  const total = o.lines.every((l) => l.phase === 'cancelled' || l.undelivered)
  if (!total) {
    const tax = roundedRatio(
      o.lines
        .filter((l) => l.phase !== 'cancelled' && !l.undelivered)
        .reduce((s, l) => s + l.refund, 0) + o.pack,
      Number(o.taxRate || 0),
      10000,
    )
    if (o.taxRate !== undefined) {
      amount += o.tax - tax
      o.tax = tax
    }
    const parcel = chosen[0].parcel
    if (o.parcels.length > 1 && !o.lines.some((l) => l.parcel === parcel && l.phase !== 'cancelled')) {
      const charges = Math.min(o.route.rate, o.shipping)
      amount += charges
      o.shipping -= charges
      o.parcels[parcel].stage = 'cancelled'
      d.cfg.standard = String(+d.cfg.standard + 1)
    }
  }
  if (total) {
    const redemption = all(d.rows).find(
      (r) =>
        r.kind === 'redemption' &&
        r.owner === o.owner &&
        r.data.source === o.attr &&
        r.state !== 'released',
    )
    if (redemption?.state === 'reserved') redemption.state = 'claimed'
    o.status = expired ? 'expired' : 'cancelled'
    amount = o.total
    const k = o.wrap === 'box' ? 'standard' : o.wrap
    d.cfg[k] = String(
      +d.cfg[k] + o.parcels.filter((p) => !['returned', 'cancelled'].includes(p.stage)).length,
    )
  }
  o.total -= amount
  if (total) {
    o.tax = 0
    o.shipping = 0
    o.pack = 0
  }
  o.discount = o.lines
    .filter((l) => l.phase !== 'cancelled' && !l.undelivered)
    .reduce((s, l) => s + l.qty * l.price - l.refund, 0)
  o.due = Math.min(o.due, o.total)
  if (o.installments)
    reverseParts(
      d,
      o,
      chosen.map((l) => o.lines.indexOf(l)),
      total ? oldTax : oldTax - o.tax,
    )
  else refund(d, o, Math.max(0, o.paid - o.refunded - o.total))
  if (o.installments && total && !o.paid) o.pay = 'void'
  if (!total && o.pay === 'deposit' && o.total === o.paid - o.refunded) o.pay = 'paid'
  if (!total && o.installments)
    for (const index of new Set(chosen.map((l) => l.parcel))) {
      const remaining = o.lines.filter((l) => l.parcel === index && l.phase === 'allocated')
      if (remaining.length && remaining.every((l) => !l.pre) && o.parcelDays[index] > o.route.days) {
        const parcel = o.parcels[index]
        o.parcelDays[index] = o.route.days
        parcel.eta = Date.now() + day * o.route.days
        parcel.history.push({ at: Date.now(), stage: 'partial cancellation', note: '' })
        parcel.stage = 'received'
      }
    }
  if (!total) finish(d, o, Date.now())
  note(d, o, total ? o.status : 'partial cancellation')
}
export type Callback = {
  installment?: string
  revision?: number
  method?: string
  event: string
  order: string
  amount: number
  currency: Currency
  status: 'paid' | 'failed' | 'pending'
  reference: string
}
export const sign = (raw: string, secret: string) =>
  createHmac('sha256', secret).update(raw).digest('hex')
export function signed(raw: string, sig: string, secret: string) {
  check(
    secret.length >= 32 &&
      /^[a-f0-9]{64}$/.test(sig) &&
      timingSafeEqual(Buffer.from(sig), Buffer.from(sign(raw, secret))),
    'Signature',
  )
}
export function callback(d: Data, e: Callback, now = Date.now(), verifiedAttempt = '') {
  expire(d, now)
  const o = d.orders[e.order]
  check(o && o.currency === e.currency && (o.installments || !['cod', 'credit'].includes(o.method)))
  if (
    all(d.events).some(
      (r) => r.data.event === e.event || (r.state === 'paid' && r.data.reference === e.reference),
    )
  )
    return
  if (o.installments) {
    const p = e.installment
      ? part(o, e.installment)
      : o.installments.length === 1
        ? o.installments[0]
        : undefined
    check(
      p &&
        (d.cfg.authority === 'center'
          ? e.method &&
            dinarEnabled(d, e.method) &&
            d.events[verifiedAttempt]?.kind === 'hosted request' &&
            d.events[verifiedAttempt].data.installment === p.id
          : ['card', 'local'].includes(p.method)) &&
        Number.isSafeInteger(e.amount) &&
        e.amount > 0,
    )
    const match =
      (e.revision ?? 0) === p.revision &&
      (!e.method || e.method === p.method) &&
      payable(o, p, now) &&
      e.amount === p.amount
    if (e.status === 'paid' && match) record(d, o, p, e.reference, '', now)
    else if (e.status === 'failed' && match) {
      p.status = 'failed'
      p.revision++
    } else if (e.status === 'paid') {
      post(d, o.id, 'Suspense cash', 'Refund payable', e.amount, o.currency, o.fx)
      row(
        d,
        'refund',
        o.owner,
        {
          order: o.id,
          amount: String(e.amount),
          attempt: '0',
          exception: 'late or unmatched',
          installment: p.id,
          reference: e.reference,
        },
        'queued',
        0,
        'jobs',
      )
    }
    row(
      d,
      'provider',
      o.owner,
      {
        order: o.id,
        event: e.event,
        reference: e.reference,
        installment: p.id,
        amount: String(e.amount),
        method: e.method || p.method,
      },
      e.status,
      0,
      'events',
      now,
    )
    return
  }
  row(
    d,
    'provider',
    o.owner,
    { order: o.id, event: e.event, reference: e.reference },
    e.status,
    0,
    'events',
    now,
  )
  if (e.status !== 'paid') {
    if (e.status === 'failed' && o.status === 'holding') cancel(d, o)
    return
  }
  check(Number.isSafeInteger(e.amount) && e.amount > 0)
  if (
    (o.status === 'holding' && e.amount === o.due) ||
    (o.status === 'confirmed' && e.amount === o.total - o.paid)
  ) {
    o.paid += e.amount
    if (o.method === 'bank') o.receipt = ''
    post(d, o.id, o.method === 'bank' ? 'Bank' : 'Processor', 'Advances', e.amount, o.currency, o.fx)
    if (o.status === 'holding') confirm(d, o, now)
    else {
      o.pay = 'paid'
      note(d, o, 'balance paid', now)
    }
  } else {
    post(d, o.id, 'Suspense cash', 'Refund payable', e.amount, o.currency, o.fx)
    row(
      d,
      'refund',
      o.owner,
      { order: o.id, amount: String(e.amount), attempt: '0', exception: 'late or unmatched' },
      'queued',
      0,
      'jobs',
    )
  }
}
export function proof(d: Data, u: string, order: string, digest: string, key = '') {
  const o = own(d.orders[order], u)
  check(!needsDetails(d, o))
  if (o.installments) {
    const eligible = o.installments.filter(
      (p) => p.method === 'bank' && payable(o, p) && p.status !== 'review',
    )
    submitProof(d, o, key || (eligible.length === 1 ? eligible[0].id : ''), digest)
    return note(d, o, 'receipt review')
  }
  check(
    (o.status === 'holding' || (o.status === 'confirmed' && o.pay === 'deposit' && o.paid < o.total)) &&
      o.method === 'bank' &&
      !o.receipt &&
      !all(d.events).some((r) => r.data.digest === digest),
  )
  row(
    d,
    'receipt',
    u,
    { order, digest, amount: String(o.status === 'holding' ? o.due : o.total - o.paid) },
    'review',
    0,
    'events',
  )
  o.receipt = digest
  o.pay = 'review'
  note(d, o, 'receipt review')
}
export const journey = [
  'received',
  'supplier',
  'warehouse',
  'inbound',
  'arrived',
  'packing',
  'courier',
  'delivered',
]
export function progress(d: Data, o: Order, i: number, stage: string, msg = '', at = Date.now()) {
  const p = o.parcels[i],
    lines = o.lines.filter((l) => l.parcel === i && l.phase === 'allocated')
  check(p && lines.length && o.status === 'confirmed' && !p.exception)
  if (o.wrap === 'gift')
    check(
      all(d.rows).some(
        (r) => r.kind === 'recipient' && r.data.order === o.id && r.state === 'ready' && r.until > at,
      ),
    )
  const route = lines.some((l) => l.pre) ? journey : ['received', 'packing', 'courier', 'delivered']
  if (stage === 'delay') {
    check(msg)
    p.eta += day
    p.history.push({ at, stage, note: msg })
    note(d, o, stage)
    return
  }
  check(route[route.indexOf(p.stage) + 1] === stage)
  if (d.cfg.authority === 'center' && stage === 'packing')
    check(
      lines.every((l) => !l.pre || (l.picks || []).reduce((s, x) => s + x.qty, 0) === l.qty),
      'Receive the outstanding units first / استلم الوارد المحجوز أولاً',
    )
  if (stage === 'courier' && o.wrap === 'black')
    check(
      all(d.rows).some((r) => r.kind === 'black qc' && r.state === 'passed' && r.data.order === o.id),
      'Black QC required / تأكد من فحص العلبة',
    )
  if (stage === 'courier')
    check(
      o.installments
        ? o.installments.every(
            (p) =>
              !unpaid(p) ||
              p.parcel !== i ||
              (p.when === 'delivery' &&
                p.method === 'cod' &&
                o.route.cod &&
                d.routes[o.route.city]?.carrier === o.route.carrier &&
                options(d, d.routes[o.route.city], paymentStage(o, p)).includes('cod')),
          )
        : o.method === 'cod' || o.paid - o.refunded >= o.total || !lines.some((l) => l.pre),
    )
  if (stage === 'supplier' && o.start === 'supplier') p.eta = at + o.parcelDays[i] * day
  p.history.push({ at, stage, note: msg })
  p.stage = stage
  note(d, o, stage)
  if (
    (stage === 'packing' || (stage === 'arrived' && o.schedule?.balanceWindow !== 'packing')) &&
    o.installments?.some((x) => x.parcel === i && unpaid(x) && x.when === 'delivery') &&
    !p.history.some((x) => x.stage === 'balance')
  ) {
    p.history.push({ at, stage: 'balance', note: '' })
    note(d, o, 'balance', at)
  }
  if (stage !== 'delivered') return
  if (o.installments) post(d, o.id, 'COD receivable', 'Advances', collectable(o, i), o.currency, o.fx)
  for (const l of lines) {
    const a = d.variants[l.sku]
    a.allocated -= l.qty
    l.phase = 'delivered'
    a.unitsSold = (a.unitsSold || 0) + l.qty
    const lots = all(d.rows).some((r) => r.kind === 'lot' && r.data.sku === l.sku)
    l.issuedLYD = lots ? issue(d, l.sku, l.qty) : a.cost * l.qty
    l.issuedCost = base(l.issuedLYD, o.currency, o.fx)
    post(d, o.id, 'COGS', 'Inventory', l.issuedLYD)
    post(
      d,
      o.id,
      !o.installments && o.method === 'cod' ? 'COD receivable' : 'Advances',
      'Revenue',
      l.price * l.qty,
      o.currency,
      o.fx,
    )
    post(
      d,
      o.id,
      'Discounts',
      !o.installments && o.method === 'cod' ? 'COD receivable' : 'Advances',
      l.price * l.qty - l.refund,
      o.currency,
      o.fx,
    )
    const reward = row(
      d,
      'points',
      o.owner,
      {
        order: o.id,
        sku: l.sku,
        n: String(Math.floor((l.refund / (o.currency === 'LYD' ? 1000 : 100)) * +d.cfg.points)),
      },
      'earned',
      at + day * +d.cfg.expiry,
    )
    reward.at = at
    for (let i = 0; i < l.qty; i++) {
      const sequence = all(d.rows).filter((r) => r.kind === 'passport').length
      const edition = ['NYC', 'Tripoli', 'Basketball', 'Baseball', 'Summer', 'Winter', 'Drop'][
        sequence % 7
      ]
      const pass = row(
        d,
        'passport',
        o.owner,
        { sku: l.sku, batch: a.batch, chart: a.chart, order: o.id, edition, card: String(sequence + 1) },
        'owned',
        at + day * 730,
      )
      pass.at = at
      const set = new Set(
        all(d.rows)
          .filter((r) => r.kind === 'passport' && r.owner === o.owner && r.state === 'owned')
          .map((r) => r.data.edition),
      )
      if (
        set.size === 7 &&
        !all(d.rows).some((r) => r.kind === 'points' && r.owner === o.owner && r.data.reward === 'set')
      )
        row(
          d,
          'points',
          o.owner,
          { order: o.id, sku: l.sku, n: '21', reward: 'set' },
          'earned',
          at + day * +d.cfg.expiry,
        )
    }
  }
  finish(d, o, at)
}
export function finish(d: Data, o: Order, at: number) {
  if (o.status === 'confirmed' && o.lines.every((l) => l.phase !== 'allocated')) {
    o.status = 'complete'
    for (const [key, n] of [
      ['Shipping', o.shipping],
      ['Tax payable', o.tax],
      ['Wrapping', o.pack],
    ] as const)
      post(
        d,
        o.id,
        !o.installments && o.method === 'cod' ? 'COD receivable' : 'Advances',
        key,
        n,
        o.currency,
        o.fx,
      )
    const sent = o.parcels.filter((p) => p.stage === 'delivered').length
    if (o.route.expense !== undefined || !o.shipping)
      post(
        d,
        o.id,
        o.shipping ? 'Delivery expense' : 'Subsidy',
        'Carrier payable',
        (o.route.expense ?? o.route.rate) * sent,
        o.currency,
        o.fx,
      )
    post(
      d,
      o.id,
      'Packaging',
      'Supplies',
      (o.packCost ?? base(3000, o.currency, o.fx)) * sent,
      o.currency,
      o.fx,
    )
    if (o.attr)
      row(
        d,
        'attribution',
        o.owner,
        { order: o.id, source: o.attr },
        'pending',
        at + day * +d.cfg.returns,
      )
  }
}
export function settle(d: Data, o: Order, fee = 0) {
  check(
    !o.installments &&
      o.status === 'complete' &&
      o.method === 'cod' &&
      !o.paid &&
      fee >= 0 &&
      fee < o.total,
  )
  post(d, o.id, 'Bank', 'COD receivable', o.total - fee, o.currency, o.fx)
  post(d, o.id, 'Fees', 'COD receivable', fee, o.currency, o.fx)
  o.paid = o.total
  o.pay = 'settled'
  note(d, o, 'settled')
}
export function receiveReturn(d: Data, o: Order, i: number, exchange = false) {
  const l = o.lines[i]
  check(
    l.phase === 'delivered' &&
      o.paid >= l.refund &&
      (!o.installments || !outstanding(o)) &&
      Date.now() <= o.parcels[l.parcel].history.at(-1)!.at + day * +d.cfg.returns,
  )
  const taxBase =
    o.lines
      .filter((x) => x.phase !== 'cancelled' && x.phase !== 'returned')
      .reduce((s, x) => s + x.refund, 0) + o.pack
  const tax = (base: number) => roundedRatio(base, o.taxRate || 0, 10000)
  l.creditTax = tax(taxBase) - tax(taxBase - l.refund)
  isolate(
    d,
    o.id,
    l.sku,
    l.qty,
    l.issuedLYD ?? (o.currency === 'LYD' ? l.cost * l.qty : roundedRatio(l.cost * l.qty, o.fx, 100)),
  )
  l.phase = 'returned'
  d.variants[l.sku].unitsSold = Math.max(0, (d.variants[l.sku].unitsSold || 0) - l.qty)
  o.returnState = 'inspection'
  for (const r of all(d.rows).filter((r) => r.data.order === o.id)) {
    if (r.data.sku === l.sku && r.kind === 'points' && !r.data.reward)
      row(d, 'points', o.owner, { ...r.data, n: String(-Number(r.data.n)) }, 'reversal', r.until)
    if (r.data.sku === l.sku && r.kind === 'passport') r.state = 'returned'
    if (r.kind === 'attribution') r.state = 'reversed'
  }
  const awarded = all(d.rows).find(
    (r) => r.owner === o.owner && r.kind === 'points' && r.data.reward === 'set' && r.state === 'earned',
  )
  const remaining = new Set(
    all(d.rows)
      .filter((r) => r.owner === o.owner && r.kind === 'passport' && r.state !== 'returned')
      .map((r) => r.data.edition),
  )
  if (awarded && remaining.size < 7 && !all(d.rows).some((r) => r.data.reverses === awarded.id)) {
    row(
      d,
      'points',
      o.owner,
      { order: o.id, n: String(-Number(awarded.data.n)), reverses: awarded.id },
      'reversal',
      awarded.until,
    )
  }
  post(d, o.id, 'Tax payable', 'Returns', l.creditTax, o.currency, o.fx)
  if (o.installments) reverseParts(d, o, [i], l.creditTax, true)
  else refund(d, o, l.refund + l.creditTax, 'Returns')
  if (exchange) row(d, 'exchange', o.owner, { order: o.id, sku: l.sku }, 'replacement required')
}
export function points(d: Data, u: string, at = Date.now()) {
  return all(d.rows)
    .filter((r) => r.kind === 'points' && r.owner === u && r.until > at)
    .reduce((s, r) => s + +r.data.n, 0)
}
export function tier(d: Data, u: string) {
  return d.cfg.tiers.split(',').filter((n) => points(d, u) >= +n).length - 1
}
export function job(d: Data, key: string, success: boolean, now = Date.now()) {
  const r = d.jobs[key]
  check(r?.state === 'queued' && r.until <= now)
  if (!success) {
    const n = +r.data.attempt + 1
    r.data.attempt = String(n)
    r.until = now + 2 ** n * 1000
    if (n >= 4) r.state = 'failed'
    return
  }
  const o = d.orders[r.data.order]
  if (r.kind === 'refund') {
    post(
      d,
      o.id,
      'Refund payable',
      r.data.exception
        ? 'Suspense cash'
        : ['bank', 'cod'].includes(r.data.method || o.method)
          ? 'Bank'
          : 'Processor',
      +r.data.amount,
      o.currency,
      o.fx,
    )
    if (
      !r.data.exception &&
      !all(d.jobs).some(
        (x) =>
          x.id !== key &&
          x.kind === 'refund' &&
          x.data.order === o.id &&
          x.state !== 'done' &&
          !x.data.exception,
      )
    )
      o.pay =
        o.status === 'confirmed' ? (o.paid - o.refunded < o.total ? 'deposit' : 'paid') : 'refunded'
  }
  r.state = 'done'
}
export function drift(d: Data) {
  return all(d.variants)
    .filter(
      (v) =>
        ['held', 'allocated'].some(
          (k) =>
            v[k as 'held' | 'allocated'] !==
            all(d.orders)
              .flatMap((o) => o.lines)
              .filter((l) => l.sku === v.id && l.phase === k)
              .reduce((a, l) => a + l.qty, 0),
        ) || Math.min(v.available, v.held, v.allocated, v.returned, v.damaged, v.incoming) < 0,
    )
    .map((v) => v.id)
}
