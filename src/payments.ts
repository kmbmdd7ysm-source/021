import {
  all,
  check,
  id,
  own,
  roundedRatio,
  row,
  type Data,
  type Dict,
  type Installment,
  type Line,
  type Order,
  type Portion,
  type Route,
} from './model.ts'
import { dinarEnabled } from './merchant.ts'
import { confirm, note, post, refund } from './commerce.ts'

export const methods = ['card', 'local', 'bank', 'cod']
export function validLibyanIban(account: string) {
  if (!/^LY\d{23}$/.test(account)) return false
  // ISO 13616: move LY00 to the end, with L = 21 and Y = 34.
  return BigInt(account.slice(2, 4)) === 98n - (BigInt(account.slice(4) + '213400') % 97n)
}
export const depositRate = (d: Data) => Number(d.cfg.deposit) || 50
export const schedules = (d: Data) => ({
  split: d.cfg.splitPayment !== 'off',
  full: d.cfg.fullPayment !== 'off',
})
const listed = (s: string | undefined, key: string) =>
  s === undefined ||
  s
    .split(',')
    .map((x) => x.trim())
    .includes(key)
export function options(d: Data, r: Route, kind: 'initial' | 'balance' | 'ready') {
  const a = d.cfg
  return (a.authority === 'center' ? [...methods, 'jawwal'] : methods).filter((m) => {
    if (!listed(a.methods, m) || !listed(kind === 'balance' ? a.balanceMethods : a.firstMethods, m))
      return false
    if (r.currency !== 'LYD' || !r.active || (r.country && r.country !== 'LY')) return false
    if (m === 'cod') {
      if (
        (a.cashCities && !listed(a.cashCities, r.city)) ||
        (a.cashCarriers && !listed(a.cashCarriers, r.carrier)) ||
        !r.carrier?.trim()
      )
        return false
      return kind === 'initial'
        ? (a.cashMode === 'point' || (a.cashMode === 'courier' && r.cod)) && !!a.cashInstructions?.trim()
        : r.cod && a.deliveryCash !== 'off'
    }
    // The signed Center adapter accepts only supported live methods. Demo credentials never unlock it.
    if (a.authority === 'center')
      return m === 'bank'
        ? a.bankFlow === 'request' ||
            !!(a.bankName && a.bankAccount && (a.bankHolder || validLibyanIban(a.bankAccount)))
        : dinarEnabled(d, m)
    return true
  })
}
export function plan(
  d: Data,
  r: Route,
  lines: Line[],
  v: Dict<string>,
  shipping: number,
  tax: number,
  pack: number,
) {
  const pre = lines.some((l) => l.pre),
    ready = lines.some((l) => !l.pre),
    mixed = pre && ready
  const split = pre && (v.schedule === 'split' || (!v.schedule && v.deposit === 'yes'))
  check(
    !pre || (split ? schedules(d).split : schedules(d).full),
    'Schedule unavailable / جدول الدفع غير متاح',
  )
  const percent = split ? depositRate(d) : 100
  check(Number.isInteger(percent) && percent > 0 && (!split || percent < 100))
  const first = v.method || 'card',
    balance = v.second || first,
    available = options(d, r, 'ready')
  const stockMethod = mixed
    ? v.readyMethod || (split && available.includes('cod') ? 'cod' : first)
    : first
  const unavailable = 'Choose an eligible method for this destination / اختر وسيلة دفع متاحة لهذه الوجهة'
  if (pre) check(options(d, r, 'initial').includes(first), unavailable)
  if (split) check(options(d, r, 'balance').includes(balance), unavailable)
  if (ready) check(available.includes(stockMethod), unavailable)
  const shippingNow =
    (!split || d.cfg.shippingTiming === 'now') && !(ready && !pre && stockMethod === 'cod')
  const parts: Portion[] = []
  function allocate(when: Portion['when'], parcel: number, method: string, key: string, n: number) {
    check(Number.isSafeInteger(n) && n >= 0)
    if (!n) return
    let p = parts.find(
      (x) => x.when === when && (when === 'now' || x.parcel === parcel) && x.method === method,
    )
    if (!p) {
      p = { when, parcel, method, amount: 0, allocation: {} }
      parts.push(p)
    }
    p.amount += n
    p.allocation[key === 'shipping' && when === 'now' ? 'ship' + parcel : key] = n
  }
  // Round once on the cumulative discounted value. Each line owns both sides of its split.
  let net = 0
  for (const [i, l] of lines.entries()) {
    if (l.pre) {
      const now = roundedRatio(net + l.refund, percent, 100) - roundedRatio(net, percent, 100)
      net += l.refund
      allocate('now', l.parcel, first, String(i), now)
      allocate('delivery', l.parcel, balance, String(i), l.refund - now)
    } else
      allocate(stockMethod === 'cod' ? 'delivery' : 'now', l.parcel, stockMethod, String(i), l.refund)
  }
  const parcels = 1 + Math.max(...lines.map((l) => l.parcel))
  for (let i = 0; i < parcels; i++) {
    const hasPre = lines.some((l) => l.pre && l.parcel === i)
    const later = split ? !shippingNow : !hasPre && stockMethod === 'cod'
    const feeMethod = later
      ? hasPre || stockMethod !== 'cod'
        ? balance
        : stockMethod
      : hasPre || stockMethod === 'cod'
        ? first
        : stockMethod
    allocate(later ? 'delivery' : 'now', i, feeMethod, 'shipping', shipping / parcels)
  }
  for (const [key, value] of [
    ['tax', tax],
    ['pack', pack],
  ] as const)
    allocate(!pre && first === 'cod' ? 'delivery' : 'now', parcels - 1, first, key, value)
  const cash = parts.some((x) => x.when === 'now' && x.method === 'cod')
  const expiry = Number(
    d.cfg.paymentExpiry ||
      (parts.some((x) => x.when === 'now' && ['cod', 'bank'].includes(x.method)) ? 86400 : d.cfg.hold),
  )
  check(Number.isSafeInteger(expiry) && expiry > 0)
  return {
    percent,
    shippingNow,
    depositChecks: d.cfg.depositChecks || 'single',
    bankChecks: d.cfg.bankChecks || 'single',
    balanceWindow: d.cfg.balanceWindow || 'arrival',
    parts: parts.sort(
      (a, b) => Number(a.when === 'delivery') - Number(b.when === 'delivery') || a.parcel - b.parcel,
    ),
    collection: cash ? d.cfg.cashInstructions : '',
    cashMode: cash ? d.cfg.cashMode : '',
    expiry,
  }
}
export function issueParts(o: Order) {
  if (!o.schedule) return
  o.installments = o.schedule.parts.map((p) => ({
    ...structuredClone(p),
    id: id(),
    order: o.id,
    currency: o.currency,
    created: o.at,
    revision: 0,
    status: 'pending',
    refunds: [],
  }))
  if (o.schedule.percent < 100)
    for (const [i, p] of o.parcels.entries())
      if (o.lines.some((l) => l.pre && l.parcel === i))
        p.history.push({ stage: 'awaiting', at: o.at, note: '' })
}
export const unpaid = (p: Installment) => p.status !== 'paid' && p.status !== 'cancelled'
export const outstanding = (o: Order) =>
  o.installments
    ? o.installments.reduce((n, p) => n + (unpaid(p) ? p.amount : 0), 0)
    : Math.max(0, o.total - o.paid)
export function collectable(o: Order, i: number) {
  if (!o.installments) return o.method === 'cod' && !o.paid ? o.total : 0
  return o.installments
    .filter((p) => p.parcel === i && p.method === 'cod' && p.when === 'delivery' && unpaid(p))
    .reduce((n, p) => n + p.amount, 0)
}
export function payable(o: Order, p: Installment, at = Date.now()) {
  if (!unpaid(p)) return false
  if (p.when === 'now') return o.status === 'holding' && o.expires > at
  const stage = o.parcels[p.parcel].stage
  return p.method === 'cod'
    ? ['courier', 'delivered'].includes(stage) && ['confirmed', 'complete'].includes(o.status)
    : o.status === 'confirmed' &&
        (stage === 'packing' || (stage === 'arrived' && o.schedule?.balanceWindow !== 'packing'))
}
export function paymentStage(o: Order, p: Installment) {
  const pre = o.lines.some((l, i) => p.allocation[i] && l.pre)
  if (p.when === 'delivery')
    return pre || (!o.lines.some((_, i) => p.allocation[i]) && o.schedule?.percent !== 100)
      ? 'balance'
      : 'ready'
  return pre ? 'initial' : 'ready'
}
export function alternatives(d: Data, o: Order, p: Installment) {
  if (
    !['holding', 'confirmed'].includes(o.status) ||
    !unpaid(p) ||
    p.status === 'review' ||
    p.reviewed ||
    (o.status === 'holding' && o.expires <= Date.now()) ||
    ['courier', 'delivered', 'returned', 'cancelled'].includes(o.parcels[p.parcel].stage)
  )
    return []
  const r = d.routes[o.route.city]
  if (!r || o.route.carrier !== r.carrier || r.currency !== o.currency) return []
  const pre = o.lines.some((l, i) => p.allocation[i] && l.pre)
  const hasReady = o.lines.some((l, i) => p.allocation[i] && !l.pre)
  return options(d, r, paymentStage(o, p)).filter(
    (m) =>
      m !== p.method &&
      (!hasReady || options(d, r, 'ready').includes(m)) &&
      (m !== 'cod' || p.when === 'delivery' || !pre || !hasReady),
  )
}
export function part(o: Order, key: string) {
  const p = o.installments?.find((x) => x.id === key)
  check(p && p.order === o.id && p.currency === o.currency)
  return p
}
export function switchMethod(d: Data, u: string, o: Order, key: string, m: string) {
  own(o, u)
  const p = part(o, key)
  check(alternatives(d, o, p).includes(m))
  row(
    d,
    'payment change',
    u,
    { order: o.id, installment: key, previous: p.method, method: m },
    'changed',
    0,
    'events',
  )
  p.method = m
  p.revision++
  p.status = 'pending'
  if (m === 'cod' && p.when === 'now' && !o.lines.some((l, i) => p.allocation[i] && l.pre)) {
    p.when = 'delivery'
    if (p.allocation.ship0) {
      p.allocation.shipping = p.allocation.ship0
      delete p.allocation.ship0
    }
    o.due -= p.amount
    if (!o.installments!.some((i) => unpaid(i) && i.when === 'now')) confirm(d, o, Date.now())
  }
  if (m === 'cod' && p.when === 'now') {
    o.schedule!.collection = d.cfg.cashInstructions
    o.schedule!.cashMode = d.cfg.cashMode
  }
  if (m === 'bank' && d.cfg.bankAccount && !o.transfer)
    o.transfer = { bank: d.cfg.bankName, account: d.cfg.bankAccount, holder: d.cfg.bankHolder }
}
export function awaitingBank(o: Order) {
  if (
    o.transfer ||
    !['holding', 'confirmed'].includes(o.status) ||
    (o.status === 'holding' && o.expires <= Date.now())
  )
    return false
  return o.installments
    ? o.installments.some((p) => p.method === 'bank' && unpaid(p) && p.status !== 'review')
    : o.method === 'bank' && !o.receipt && o.paid < o.total
}
export function needsDetails(d: Data, o: Order) {
  return d.cfg.authority === 'center' && d.cfg.bankFlow === 'request' && !o.transfer
}
export function submitProof(d: Data, o: Order, key: string, digest: string) {
  check(!needsDetails(d, o))
  const p = part(o, key)
  check(
    p.method === 'bank' &&
      payable(o, p) &&
      p.status !== 'review' &&
      digest &&
      !all(d.events).some((x) => x.data.digest === digest),
  )
  row(
    d,
    'receipt',
    o.owner,
    { order: o.id, installment: key, digest, amount: String(p.amount) },
    'review',
    0,
    'events',
  )
  p.status = 'review'
  p.digest = digest
  if (o.status === 'holding') o.pay = 'review'
}
export function record(d: Data, o: Order, p: Installment, reference: string, staff: string, at: number) {
  check(
    payable(o, p, at) &&
      p.amount > 0 &&
      p.amount <= outstanding(o) &&
      reference.trim() &&
      (!['cod', 'bank'].includes(p.method) || staff.trim()),
  )
  check(
    !all(d.events).some(
      (x) => x.state === 'paid' && x.data.reference?.toUpperCase() === reference.toUpperCase(),
    ),
  )
  const delivery = p.method === 'cod' && p.when === 'delivery'
  const debit = delivery
    ? 'Carrier cash'
    : p.method === 'cod'
      ? 'Cash'
      : p.method === 'bank'
        ? 'Bank'
        : 'Processor'
  const credit = delivery && o.parcels[p.parcel].stage === 'delivered' ? 'COD receivable' : 'Advances'
  const receipt = post(d, o.id, debit, credit, p.amount, o.currency, o.fx, '', at)!
  p.status = 'paid'
  p.receipt = receipt.doc
  p.staff = staff
  p.reference = reference
  p.confirmed = at
  o.paid += p.amount
  row(
    d,
    'collection',
    o.owner,
    {
      order: o.id,
      installment: p.id,
      amount: String(p.amount),
      method: p.method,
      staff,
      reference,
      receipt: p.receipt,
    },
    'paid',
    0,
    'events',
    at,
  )
  if (o.status === 'holding' && !o.installments!.some((x) => x.when === 'now' && unpaid(x)))
    confirm(d, o, at)
  else {
    o.pay = o.status === 'holding' ? 'pending' : outstanding(o) ? 'deposit' : 'paid'
    note(d, o, o.pay === 'paid' ? 'balance paid' : 'payment received', at)
  }
}
export function verifyPart(d: Data, o: Order, b: Dict<string>, staff: string, at = Date.now()) {
  const p = part(o, b.installment)
  check(
    staff &&
      payable(o, p, at) &&
      ['bank', 'cod'].includes(p.method) &&
      (!!b.reject || Number(b.n) === p.amount),
  )
  if (p.reviewed)
    check(p.reviewed.staff !== staff && (!!b.reject || p.reviewed.reference === b.reference))
  let evidence = ''
  if (p.method === 'bank') {
    const proof = all(d.events).find(
      (e) =>
        e.kind === 'receipt' &&
        e.owner === o.owner &&
        e.data.order === o.id &&
        e.data.installment === p.id &&
        e.data.digest === b.digest &&
        e.state === 'review',
    )
    check(
      p.status === 'review' && p.digest === b.digest && proof && Number(proof.data.amount) === p.amount,
    )
    evidence = proof.id
  } else
    check(
      p.when === 'delivery' ||
        (o.schedule?.collection && ['point', 'courier'].includes(o.schedule.cashMode)),
    )
  if (!b.reject) {
    check(
      /^[a-zA-Z0-9_-]{5,90}$/.test(b.reference) &&
        !all(d.events).some(
          (e) => e.state === 'paid' && e.data.reference?.toUpperCase() === b.reference.toUpperCase(),
        ),
    )
    check(
      !all(d.orders).some((other) =>
        other.installments?.some(
          (i) => i.id !== p.id && i.reviewed?.reference.toUpperCase() === b.reference.toUpperCase(),
        ),
      ),
    )
    if (
      !p.reviewed &&
      ((p.method === 'bank' && o.schedule?.bankChecks === 'dual') ||
        (p.when === 'now' && o.schedule?.depositChecks === 'dual'))
    ) {
      p.reviewed = { staff, reference: b.reference, at }
      p.status = 'review'
      if (o.status === 'holding') o.pay = 'review'
      row(
        d,
        'collection review',
        o.owner,
        { order: o.id, installment: p.id, staff, reference: b.reference },
        'pending',
        0,
        'events',
        at,
      )
      return
    }
  }
  if (evidence)
    row(
      d,
      'proof decision',
      o.owner,
      { order: o.id, installment: p.id, proof: evidence, staff },
      b.reject ? 'rejected' : 'verified',
      0,
      'events',
      at,
    )
  if (b.reject) {
    const customerReason = b.customerReason?.trim() || ''
    if (d.cfg.authority === 'center' && d.cfg.gallery && p.method === 'bank')
      check(
        customerReason.length >= 3 && customerReason.length <= 300,
        'Explain the correction / وضّح سبب رفض الإيصال',
      )
    delete p.reviewed
    p.status = 'failed'
    p.revision++
    delete p.digest
    o.pay = o.status === 'holding' ? 'pending' : 'deposit'
    row(
      d,
      'collection',
      o.owner,
      { order: o.id, installment: p.id, method: p.method, staff, customerReason },
      'rejected',
      0,
      'events',
      at,
    )
    note(d, o, 'payment rejected', at)
    return
  }
  record(d, o, p, b.reference, staff, at)
}
export function reverseParts(d: Data, o: Order, indices: number[], tax: number, returned = false) {
  const parcels = new Set(indices.map((i) => o.lines[i].parcel))
  for (const p of o.installments!) {
    if (p.status === 'cancelled') continue
    const a = p.allocation
    let cut = 0
    for (const i of indices) {
      cut += a[i] || 0
      delete a[i]
    }
    if (a.tax && tax) {
      const delta = Math.min(tax, a.tax)
      cut += delta
      a.tax -= delta
      tax -= delta
    }
    if (!returned)
      for (const index of parcels)
        if (!o.lines.some((l) => l.parcel === index && l.phase !== 'cancelled' && !l.undelivered)) {
          cut += a['ship' + index] || 0
          delete a['ship' + index]
        }
    if (
      !returned &&
      parcels.has(p.parcel) &&
      !o.lines.some((l) => l.parcel === p.parcel && l.phase !== 'cancelled' && !l.undelivered)
    ) {
      cut += (a.shipping || 0) + (a.pack || 0)
      delete a.shipping
      delete a.pack
    }
    if (!cut) continue
    if (p.status === 'paid') refund(d, o, cut, returned ? 'Returns' : 'Advances', p)
    else {
      check(!returned && cut <= p.amount)
      if (p.digest) {
        const review = all(d.events).find(
          (e) => e.kind === 'receipt' && e.data.digest === p.digest && e.state === 'review',
        )
        if (review)
          row(
            d,
            'proof decision',
            o.owner,
            { order: o.id, installment: p.id, proof: review.id },
            'superseded',
            0,
            'events',
          )
        delete p.digest
      }
      delete p.reviewed
      p.amount -= cut
      p.revision++
      p.status = p.amount ? 'pending' : 'cancelled'
    }
  }
  check(!tax)
}
