import { all, check, roundedRatio, type Data } from './model.ts'
export function issue(d: Data, sku: string, n: number) {
  const lots = all(d.rows)
    .filter((r) => r.kind === 'lot' && r.data.sku === sku && +r.data.remaining)
    .sort((a, b) => a.at - b.at || Number(a.data.ordinal || 0) - Number(b.data.ordinal || 0))
  check(n > 0 && Number.isInteger(n) && lots.reduce((s, r) => s + +r.data.remaining, 0) >= n)
  if (d.cfg.valuation === 'WEIGHTED') {
    const value = lots.reduce((s, r) => s + +r.data.value, 0),
      qty = lots.reduce((s, r) => s + +r.data.remaining, 0)
    const part = roundedRatio(value, n, qty)
    let count = qty - n,
      worth = value - part
    for (const lot of lots) {
      const used = Math.min(count, +lot.data.remaining),
        cost = count ? roundedRatio(worth, used, count) : 0
      lot.data.remaining = String(used)
      lot.data.value = String(cost)
      count -= used
      worth -= cost
    }
    return part
  }
  let total = 0,
    remaining = n
  for (const r of lots) {
    const qty = +r.data.remaining,
      used = Math.min(qty, remaining)
    const part = roundedRatio(+r.data.value, used, qty)
    total += part
    remaining -= used
    r.data.remaining = String(qty - used)
    r.data.value = String(+r.data.value - part)
    if (!remaining) break
  }
  return total
}
