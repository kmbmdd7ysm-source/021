import { reverseParts } from './payments.ts'
import {
  all,
  roundedRatio,
  check,
  row,
  type Data,
  type Order,
  type Line,
  type Row,
  type Dict,
} from './model.ts'
import { issue } from './lots.ts'
import { post, refund, finish, note } from './commerce.ts'

export function isolate(d: Data, ref: string, sku: string, qty: number, issued?: number, source = '') {
  const v = d.variants[sku]
  const tracked = all(d.rows).some((r) => r.kind === 'lot' && r.data.sku === sku)
  const value = issued ?? (tracked ? issue(d, sku, qty) : v.cost * qty)
  check(value >= 0 && Number.isSafeInteger(value) && qty > 0)
  v.returned += qty
  post(d, ref, 'Quarantine', issued === undefined ? 'Inventory' : 'COGS', value)
  return row(
    d,
    'inspection',
    '021',
    { ref, sku, qty: String(qty), value: String(value), source },
    'pending',
  )
}
export function inspect(d: Data, sku: string, n: number, damaged = false) {
  const v = d.variants[sku]
  const q = all(d.rows)
    .filter((r) => r.kind === 'inspection' && r.data.sku === sku && r.state === 'pending')
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
  check(n > 0 && n <= v.returned && n <= q.reduce((s, r) => s + Number(r.data.qty), 0))
  for (const r of q) {
    const { ref, source } = r.data
    const count = Math.min(n, Number(r.data.qty))
    const cost = roundedRatio(Number(r.data.value), count, Number(r.data.qty))
    r.data.value = String(Number(r.data.value) - cost)
    r.data.qty = String(Number(r.data.qty) - count)
    if (!Number(r.data.qty)) {
      r.state = damaged ? 'damaged' : 'released'
      if (source && d.rows[source]?.kind === 'sample') d.rows[source].state = r.state
    }
    post(d, ref, damaged ? 'Return expense' : 'Inventory', 'Quarantine', cost)
    v.returned -= count
    if (damaged) v.damaged += count
    else {
      if (all(d.rows).some((x) => x.kind === 'lot' && x.data.sku === sku))
        row(
          d,
          'lot',
          '021',
          {
            ref: r.id,
            sku,
            remaining: String(count),
            value: String(cost),
            ordinal: String(all(d.rows).length + 1),
          },
          'open',
        )
      v.available += count
    }
    row(
      d,
      'inspection result',
      '021',
      { ref, sku, source: r.id, count: String(count), value: String(cost) },
      damaged ? 'damaged' : 'released',
    )
    if (
      d.orders[ref] &&
      !q.some((x) => x.data.ref === ref && x.state === 'pending') &&
      !all(d.rows).some((x) => x.kind === 'inspection' && x.data.ref === ref && x.state === 'pending')
    )
      d.orders[ref].returnState = 'inspected'
    n -= count
    if (!n) break
  }
}
export function failParcel(
  d: Data,
  o: Order,
  lines: Line[],
  index: number,
  staff: string,
  reference: string,
) {
  const p = o.parcels[index]
  const goods = lines.reduce((s, l) => s + l.refund, 0)
  for (const l of lines) {
    d.variants[l.sku].allocated -= l.qty
    isolate(d, o.id, l.sku, l.qty)
    l.phase = 'returned'
    l.undelivered = true
  }
  p.stage = 'returned'
  o.returnState = 'inspection'
  const other = o.lines.some((l) => !l.undelivered && l.phase !== 'cancelled')
  const newTax = other
    ? roundedRatio(
        o.lines
          .filter((l) => !l.undelivered && l.phase !== 'cancelled')
          .reduce((s, l) => s + l.refund, 0) + o.pack,
        o.taxRate || 0,
        10000,
      )
    : 0
  const ship = other ? Math.min(o.shipping, o.route.rate) : o.shipping
  const credit = other ? goods + ship + o.tax - newTax : o.total
  const previous = o.tax
  o.tax = newTax
  o.total -= credit
  o.shipping -= ship
  o.discount = o.lines
    .filter((l) => l.phase !== 'cancelled' && !l.undelivered)
    .reduce((s, l) => s + l.qty * l.price - l.refund, 0)
  if (!other) o.pack = 0
  o.due = Math.min(o.due, o.total)
  if (o.installments)
    reverseParts(
      d,
      o,
      lines.map((l) => o.lines.indexOf(l)),
      previous - newTax,
    )
  else refund(d, o, Math.max(0, o.paid - o.refunded - o.total))
  if (!other) {
    o.status = 'cancelled'
    if (o.method === 'cod' && !o.paid) o.pay = 'void'
  } else if (o.method !== 'cod' && o.paid - o.refunded < o.total) o.pay = 'deposit'
  const expense = o.route.expense ?? o.route.rate
  post(d, o.id, 'Delivery expense', 'Carrier payable', expense, o.currency, o.fx)
  post(d, o.id, 'Packaging', 'Supplies', o.packCost ?? 0, o.currency, o.fx)
  row(
    d,
    'failed delivery',
    staff,
    { order: o.id, parcel: String(index), reference, credit: String(credit) },
    'awaiting finance',
  )
  if (other) finish(d, o, Date.now())
  note(d, o, 'returned')
}
export function returnCost(d: Data, r: Row, b: Dict<string>, staff: string) {
  check(
    r?.kind === 'failed delivery' &&
      r.state === 'awaiting finance' &&
      /^\d{1,8}$/.test(b.n) &&
      /^[\w-]{4,60}$/.test(b.document),
  )
  check(!all(d.rows).some((x) => x.kind === 'failed delivery' && x.data.document === b.document))
  const o = d.orders[r.data.order]
  post(d, o.id, 'Return expense', 'Carrier payable', +b.n, o.currency, o.fx)
  Object.assign(r.data, { cost: b.n, document: b.document, reviewer: staff })
  r.state = 'reconciled'
  return r
}
export function blackCheck(d: Data, o: Order, b: Dict<string>, staff: string) {
  check(
    o?.wrap === 'black' &&
      o.status === 'confirmed' &&
      o.parcels[0]?.stage === 'packing' &&
      o.lines[0].sku === b.sku,
  )
  check(/^[A-Z0-9-]{4,32}$/.test(b.serial) && b.verified && b.padded && b.magnets)
  check(
    !all(d.rows).some(
      (r) => r.kind === 'black qc' && (r.data.serial === b.serial || r.data.order === o.id),
    ),
  )
  return row(
    d,
    'black qc',
    staff,
    { order: o.id, serial: b.serial, sku: b.sku, magnet: 'contained', insert: 'held', crown: 'clear' },
    'passed',
  )
}
