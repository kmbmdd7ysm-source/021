import { z } from 'zod'
import {
  all,
  check,
  day,
  id,
  row,
  type Data,
  type Dict,
  type Row,
  type PickQuantity,
  type Variant,
} from './model.ts'
import { pick, putBack } from './locations.ts'
import { restricted } from './releases.ts'
import { issue } from './lots.ts'
import { post, reverse } from './commerce.ts'

const basket = z
  .array(
    z.strictObject({ sku: z.string().regex(/^[\w-]{1,120}$/), qty: z.number().int().min(1).max(12) }),
  )
  .min(1)
  .max(12)
type SaleLine = {
  sku: string
  barcode: string
  name: string[]
  size: string
  qty: number
  price: number
  cost: number
  picks: PickQuantity[]
  lots: { id: string; qty: number; value: number }[]
}
export const saleLines = (r: Row): SaleLine[] => JSON.parse(r.data.lines || '[]')
export const tickets = (d: Data) =>
  all(d.rows)
    .filter((r) => r.kind === 'shift' && r.data.channel === 'POS' && r.data.lines)
    .sort((a, b) => b.at - a.at)
export function retailUnits(d: Data, now = Date.now()) {
  const counts = new Map<string, number>()
  for (const r of tickets(d))
    if (r.state !== 'void' && r.at > now - 30 * day)
      for (const l of saleLines(r)) counts.set(l.sku, (counts.get(l.sku) || 0) + l.qty)
  return counts
}
export function tillReport(d: Data) {
  const active = tickets(d).filter((r) => r.state !== 'void')
  const total = (key: string) => active.reduce((s, r) => s + Number(r.data[key]), 0)
  return {
    count: active.length,
    units: total('units'),
    revenue: total('amount'),
    cash: total('cash'),
    bank: total('bank'),
    cost: total('cost'),
    packs: total('packaging'),
    profit: total('profit'),
    open: active.filter((r) => r.state === 'open').length,
  }
}
const eligible = (d: Data, v: Variant) =>
  v.publication === 'published' &&
  v.mode === 'ready' &&
  v.available > 0 &&
  v.price.LYD > 0 &&
  !restricted(d, v.id)
export function tillView(d: Data) {
  const selection = all(d.variants)
    .filter((v) => eligible(d, v))
    .map((v) => ({
      key: v.id,
      sku: v.sku,
      name: v.name,
      barcode: v.barcode,
      size: v.size,
      available: v.available,
      price: v.price.LYD,
    }))
  return {
    key: id(),
    selection,
    report: tillReport(d),
    packs: Number(d.cfg.standard),
    packCost: Number(d.cfg.cost_standard),
    bankAllowed: d.cfg.bankChecks !== 'dual',
  }
}
export function recordSale(d: Data, staff: string, b: Dict<string>) {
  check(staff && d.cfg.authority === 'center' && Number(d.cfg.tax) === 0)
  check(
    /^[\w-]{24}$/.test(b.key) && !all(d.rows).some((r) => r.kind === 'shift' && r.data.key === b.key),
  )
  const cart = basket.parse(JSON.parse(b.cart))
  const units = cart.reduce((s, l) => s + l.qty, 0)
  check(new Set(cart.map((l) => l.sku)).size === cart.length && units <= 12)
  const pack = Number(d.cfg.cost_standard),
    packs = Number(d.cfg.standard)
  check(Number.isSafeInteger(pack) && pack >= 0 && Number.isSafeInteger(packs) && packs >= 1)
  const amount = cart.reduce((sum, l) => {
    const v = d.variants[l.sku]
    check(v && eligible(d, v) && l.qty <= v.available && Number.isSafeInteger(v.price.LYD))
    const qty = all(d.rows)
      .filter((x) => x.kind === 'lot' && x.data.sku === l.sku)
      .reduce((n, x) => n + Number(x.data.remaining), 0)
    check(qty >= l.qty + v.held + v.allocated)
    return sum + v.price.LYD * l.qty
  }, 0)
  check(Number.isSafeInteger(amount) && String(amount) === b.n && b.received === 'yes')
  const bank = b.method === 'bank',
    reference = bank ? b.reference?.trim().toUpperCase() : ''
  check(bank || b.method === 'cash')
  if (bank) {
    check(d.cfg.bankChecks !== 'dual' && /^[A-Z0-9_-]{5,90}$/.test(reference || ''))
    check(
      !all(d.events).some((x) => x.state === 'paid' && x.data.reference?.toUpperCase() === reference),
    )
    check(
      !all(d.orders).some((o) =>
        o.installments?.some(
          (p) =>
            p.reviewed?.reference.toUpperCase() === reference ||
            p.reference?.toUpperCase() === reference,
        ),
      ),
    )
  }
  const lines: SaleLine[] = cart.map(({ sku, qty }) => {
    const v = d.variants[sku]
    const lots = all(d.rows)
      .filter((r) => r.kind === 'lot' && r.data.sku === sku && +r.data.remaining > 0)
      .map((r) => ({ id: r.id, qty: +r.data.remaining, value: +r.data.value }))
    const cost = issue(d, sku, qty)
    check(Number.isSafeInteger(cost) && cost > 0)
    const changes = lots
      .map((x) => ({
        id: x.id,
        qty: x.qty - Number(d.rows[x.id].data.remaining),
        value: x.value - Number(d.rows[x.id].data.value),
      }))
      .filter((x) => x.qty || x.value)
    v.unitsSold = (v.unitsSold || 0) + qty
    return {
      sku,
      qty,
      price: v.price.LYD,
      barcode: v.barcode,
      name: [...v.name],
      size: v.size,
      cost,
      picks: pick(v, qty),
      lots: changes,
    }
  })
  const cost = lines.reduce((s, l) => s + l.cost, 0)
  d.cfg.standard = String(packs - 1)
  const sale = row(
    d,
    'shift',
    staff,
    {
      channel: 'POS',
      key: b.key,
      sku: lines.map((l) => l.sku).join(', '),
      location: d.cfg.location,
      lines: JSON.stringify(lines),
      method: b.method,
      reference,
      units: String(units),
      amount: String(amount),
      cash: String(bank ? 0 : amount),
      bank: String(bank ? amount : 0),
      cost: String(cost),
      packaging: String(pack),
      profit: String(amount - cost - pack),
      valuation: d.cfg.valuation,
    },
    bank ? 'balanced' : 'open',
  )
  post(d, sale.id, bank ? 'Bank' : 'Cash', 'Revenue', amount)
  post(d, sale.id, 'COGS', 'Inventory', cost)
  post(d, sale.id, 'Packaging', 'Supplies', pack)
  row(
    d,
    'POS payment',
    staff,
    { sale: sale.id, method: b.method, reference: reference || sale.id, amount: String(amount) },
    'paid',
    0,
    'events',
  )
  return sale
}

// Never remove posted entries or reprice old sales. Restore the same bins and the original cost.
export function voidSale(d: Data, staff: string, b: Dict<string>) {
  const sale = d.rows[b.key]
  check(
    staff &&
      sale?.kind === 'shift' &&
      sale.data.lines &&
      sale.data.channel === 'POS' &&
      sale.state !== 'void' &&
      b.confirm === sale.id &&
      b.returned === 'yes',
  )
  const entries = all(d.posts).filter((p) => p.ref === sale.id)
  check(
    entries.length === (+sale.data.packaging > 0 ? 3 : 2) &&
      entries.every((p) => !p.reverses && p.at > Number(d.cfg.closed)),
  )
  for (const line of saleLines(sale)) {
    const v = d.variants[line.sku]
    check(v && Number(v.unitsSold) >= line.qty)
    putBack(v, line.qty, line.picks)
    v.unitsSold = Number(v.unitsSold) - line.qty
    if (sale.data.valuation === 'FIFO') {
      for (const x of line.lots) {
        const lot = d.rows[x.id]
        check(lot?.kind === 'lot' && lot.data.sku === line.sku && x.qty >= 0 && x.value >= 0)
        lot.data.remaining = String(Number(lot.data.remaining) + x.qty)
        lot.data.value = String(Number(lot.data.value) + x.value)
      }
    } else
      row(
        d,
        'lot',
        '021',
        { sku: line.sku, remaining: String(line.qty), value: String(line.cost), ref: sale.id },
        'open',
      )
  }
  d.cfg.standard = String(Number(d.cfg.standard) + 1)
  for (const p of entries) reverse(d, p.id)
  sale.state = 'void'
  sale.data.voidedBy = staff
  sale.data.voidedAt = String(Date.now())
  row(d, 'POS void', staff, { sale: sale.id, amount: sale.data.amount }, 'void', 0, 'events')
  return sale
}

// Recounts and verified corrections affect the value still on hand, never a posted sale or cash.
export function adjustStock(d: Data, staff: string, v: Variant, difference: number, cost?: number) {
  if (d.cfg.authority !== 'center' || (!difference && cost === undefined)) return
  const sku = v.id
  let delta = 0
  const adj = row(d, 'stock adjustment', staff, { sku, change: String(difference) }, 'posted')
  if (cost !== undefined) {
    check(cost > 0 && !v.held && !v.allocated && !v.damaged && !v.returned)
    const lots = all(d.rows).filter(
      (r) => r.kind === 'lot' && r.data.sku === sku && Number(r.data.remaining) > 0,
    )
    check(lots.reduce((n, l) => n + Number(l.data.remaining), 0) === v.available)
    for (const lot of lots) {
      const worth = cost * Number(lot.data.remaining)
      delta += worth - Number(lot.data.value)
      lot.data.value = String(worth)
    }
    v.cost = cost
  } else if (difference > 0) {
    check(v.cost > 0)
    delta = v.cost * difference
    row(
      d,
      'lot',
      '021',
      { sku, ref: adj.id, remaining: String(difference), value: String(delta) },
      'open',
    )
  } else delta = -issue(d, sku, -difference)
  check(Number.isSafeInteger(delta))
  adj.data.value = String(delta)
  post(
    d,
    adj.id,
    delta > 0 ? 'Inventory' : 'Inventory variance',
    delta > 0 ? 'Inventory variance' : 'Inventory',
    Math.abs(delta),
  )
}
