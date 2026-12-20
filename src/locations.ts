import { check, type Variant, type PickQuantity } from './model.ts'

// Sellable units in the primary bin are the remainder. Held units keep their pick list on the line.
export function locations(v: Variant) {
  const extra = v.bins || []
  const qty = v.available - extra.reduce((s, b) => s + b.qty, 0)
  const entries = [{ place: v.location, qty }, ...extra]
  check(
    entries.every((b) => Number.isSafeInteger(b.qty) && b.qty >= 0) &&
      new Set(entries.map((b) => b.place)).size === entries.length,
    'Recount the affected locations / راجع جرد المواقع',
  )
  return entries
}
function update(v: Variant, place: string, by: number) {
  check(place.trim() === place && place.length > 0 && place.length < 160 && !/[<>\p{Cc}]/u.test(place))
  const current = locations(v).find((b) => b.place === place)
  const qty = (current?.qty || 0) + by
  check(
    Number.isSafeInteger(qty) &&
      qty >= 0 &&
      Number.isSafeInteger(v.available + by) &&
      v.available + by <= 100000000,
    'Insufficient units at this location / الكمية في الموقع ما تكفيش',
  )
  if (place !== v.location) {
    v.bins = (v.bins || []).filter((b) => b.place !== place)
    if (qty) v.bins.push({ place, qty })
    v.bins.sort((a, b) => a.place.localeCompare(b.place))
  }
  v.available += by
}
export function recount(v: Variant, place: string, qty: number) {
  const before = locations(v).find((b) => b.place === place)?.qty ?? 0
  update(v, place, qty - before)
}
export function transferUnits(v: Variant, from: string, to: string, qty: number) {
  check(from !== to && qty > 0)
  const current = locations(v).find((b) => b.place === from)
  check(current && current.qty >= qty, 'Insufficient units at this location / الكمية في الموقع ما تكفيش')
  const next = structuredClone(v)
  update(next, from, -qty)
  update(next, to, qty)
  v.bins = next.bins
}
export function pick(v: Variant, qty: number, only?: string) {
  check(qty > 0 && Number.isSafeInteger(qty) && qty <= v.available)
  const plan: PickQuantity[] = []
  for (const bin of locations(v)) {
    if (only && bin.place !== only) continue
    const count = Math.min(bin.qty, qty)
    if (count) plan.push({ place: bin.place, qty: count })
    qty -= count
    if (!qty) break
  }
  check(qty === 0, 'Insufficient units at this location / الكمية في الموقع ما تكفيش')
  for (const b of plan) update(v, b.place, -b.qty)
  return plan
}
export function putBack(v: Variant, qty: number, plan?: PickQuantity[]) {
  const units = plan ?? [{ place: v.location, qty }]
  check(units.reduce((s, b) => s + b.qty, 0) === qty)
  for (const b of units) update(v, b.place, b.qty)
}
