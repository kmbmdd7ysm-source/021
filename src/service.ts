import { authorized } from './releases.ts'
import {
  roundedRatio,
  all,
  check,
  day,
  get,
  hash,
  own,
  row,
  type Data,
  type Dict,
  type Row,
} from './model.ts'
import { post, refund, note, sign, signed } from './commerce.ts'
export function due(r: Row) {
  const amount = Number(r.data.amount) * 1000,
    paid = Number(r.data.paid || 0)
  return r.state === 'approved' && r.kind === 'team' && !paid
    ? Math.ceil((amount * Number(r.data.deposit || 100)) / 100)
    : amount - paid
}
export function payQuote(d: Data, user: string, key: string, revision: string, secret: string) {
  const r = own(d.rows[key], user)
  check(
    ['team', 'custom', 'restore'].includes(r.kind) &&
      ['approved', 'deposit'].includes(r.state) &&
      r.until > Date.now() &&
      r.data.version === revision,
  )
  const n = due(r)
  check(n > 0)
  const ref = hash(key + revision + (r.data.paid || '0')),
    raw = JSON.stringify({ ref, n, key, revision })
  signed(raw, sign(raw, secret), secret)
  check(!all(d.events).some((e) => e.data.ref === ref))
  row(d, 'quote payment', user, { ref, key, amount: String(n) }, 'sandbox', 0, 'events')
  const document = post(d, key, 'Processor', 'Advances', n)
  r.data.paid = String(n + Number(r.data.paid || 0))
  r.data.invoice = r.data.invoice || '021-Q-' + document!.doc
  r.state = +r.data.paid === +r.data.amount * 1000 ? 'paid' : 'deposit'
}
export function campaignReport(d: Data) {
  const sources = [
    ...new Set(
      all(d.orders)
        .map((o) => o.attr)
        .filter(Boolean),
    ),
  ]
  return sources.map((source) => {
    const orders = all(d.orders).filter((o) => o.attr === source && o.status === 'complete')
    const ledger = all(d.posts).filter((x) => x.ref === source || orders.some((o) => o.id === x.ref))
    const impact = (keys: string[]) =>
      ledger.reduce(
        (s, x) =>
          s +
          (x.currency === 'LYD' ? x.amount : roundedRatio(x.amount, x.fx, 100)) *
            (Number(keys.includes(x.credit)) - Number(keys.includes(x.debit))),
        0,
      )
    const cost = -impact(['Campaign'])
    const acquired = orders.filter(
      (x) => !all(d.orders).some((o) => o.owner === x.owner && o.status === 'complete' && o.at < x.at),
    ).length
    return {
      source,
      orders: orders.length,
      refunds: -impact(['Returns']),
      acquired,
      cac: acquired ? Math.round(cost / acquired) : null,
      contribution: impact([
        'Revenue',
        'Shipping',
        'Wrapping',
        'Returns',
        'Fees',
        'Discounts',
        'Campaign',
        'Partner',
        'COGS',
        'Packaging',
        'Delivery expense',
        'Return expense',
        'Subsidy',
      ]),
    }
  })
}
export function inspectImage(d: Data, b: Dict<string>, u: string) {
  const f = own(d.rows[b.media], u)
  check(f.kind === 'private' && b.rights && f.until > Date.now())
}
export function reselect(d: Data, u: string, b: Dict<string>) {
  const p = get(d, u),
    target = d.variants[b.target],
    source = d.variants[b.current],
    i = p.bag.find((l) => l.sku === b.current)
  check(authorized(d, u, b.target) && source && target && i && target.name[0] === source.name[0])
  const same = p.bag.find((l) => l.sku === b.target)
  if (same && same !== i) {
    same.qty += i.qty
    p.bag = p.bag.filter((l) => l !== i)
  } else i.sku = b.target
}

// A gift only carries the difference. Delivery details stay in a separate, expiring record.
export function settleGift(d: Data, owner: string, key: string, amount: string, secret: string) {
  const link = own(d.rows[key], owner)
  check(link.kind === 'gift' && link.state === 'shipping review' && link.data.delta === amount)
  const o = own(d.orders[link.data.order], owner)
  const recipient = all(d.rows).find((r) => r.kind === 'recipient' && r.data.order === o.id)
  check(
    o.status === 'confirmed' &&
      o.wrap === 'gift' &&
      o.parcels[0].stage === 'received' &&
      recipient &&
      recipient.state === 'review' &&
      recipient.data.delta === amount &&
      recipient.until > Date.now(),
  )
  const route = d.routes[recipient.data.city],
    delta = Number(amount)
  check(
    route?.active &&
      route.currency === o.currency &&
      route.rate === delta + o.shipping &&
      route.carrier === recipient.data.carrier &&
      +recipient.data.days === route.days &&
      Number.isSafeInteger(delta) &&
      delta !== 0,
    'Delivery changed. Contact service / تغيّر التوصيل، تواصل معانا',
  )
  const reference = hash('gift-' + key)
  check(!all(d.events).some((r) => r.data.reference === reference))
  const payload = JSON.stringify({ reference, delta, currency: o.currency })
  signed(payload, sign(payload, secret), secret)
  row(d, 'shipping difference', owner, { reference, order: o.id, amount }, 'sandbox', 0, 'events')
  if (delta > 0) {
    post(d, o.id, o.method === 'bank' ? 'Bank' : 'Processor', 'Advances', delta, o.currency, o.fx)
    o.paid += delta
  } else refund(d, o, -delta)
  o.total += delta
  o.due += delta
  o.shipping += delta
  o.parcels[0].eta = Date.now() + route.days * day
  recipient.state = 'ready'
  link.state = 'claimed'
  note(d, o, 'shipping adjusted')
}
