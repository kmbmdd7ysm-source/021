import { all, check, get, hash, row, stock, type Data, type Row } from './model.ts'

export function level(d: Data, u: string, now = Date.now()) {
  const n = all(d.rows)
    .filter((x) => x.owner === u && x.kind === 'points' && x.until > now)
    .reduce((s, x) => s + Number(x.data.n), 0)
  return d.cfg.tiers.split(',').filter((t) => n >= Number(t)).length - 1
}
export function eligible(d: Data, u: string, r: Row, now = Date.now()) {
  const p = get(d, u)
  const rank = p.member ? level(d, u, now) : -1
  const early = rank >= Number(r.data.earlyTier ?? 4) ? Number(r.data.minutes || 0) * 60000 : 0
  return (
    r.kind === 'drop' &&
    r.state === 'approved' &&
    r.until > now &&
    now >= r.at - early &&
    rank >= Number(r.data.minimum ?? (r.data.member ? '0' : '-1')) &&
    (!r.data.invite || r.data.invite === hash(u))
  )
}
export const restricted = (d: Data, sku: string) =>
  all(d.rows).find((r) => r.kind === 'drop' && r.state === 'approved' && r.data.sku === sku)
export function authorized(d: Data, u: string, sku: string, now = Date.now()) {
  if (!listed(d, sku)) return false
  const r = restricted(d, sku)
  if (!r) return true
  return (
    eligible(d, u, r, now) &&
    get(d, u).attr === r.id &&
    all(d.rows).some(
      (x) =>
        x.kind === 'redemption' &&
        x.owner === u &&
        x.data.source === r.id &&
        ['claimed', 'reserved'].includes(x.state) &&
        x.until > now,
    )
  )
}
export function releaseInvites(d: Data, now = Date.now()) {
  for (const claim of all(d.rows)) {
    if (claim.kind !== 'redemption' || claim.state !== 'claimed') continue
    const r = d.rows[claim.data.source]
    if (r?.kind !== 'drop' || (claim.until > now && r.state === 'approved')) continue
    claim.state = 'released'
    r.data.limit = String(+r.data.limit + 1)
    const p = get(d, claim.owner)
    if (p.attr === r.id) p.attr = ''
  }
}
export function allocate(d: Data, u: string, r: Row, now = Date.now()) {
  releaseInvites(d, now)
  check(r.owner !== u && eligible(d, u, r, now) && +r.data.limit > 0)
  const current = all(d.rows).filter(
    (x) => x.kind === 'redemption' && x.data.source === r.id && x.state !== 'released',
  )
  check(
    !current.some((x) => x.owner === u) &&
      !all(d.rows).some(
        (x) =>
          x.owner === u &&
          x.kind === 'redemption' &&
          d.rows[x.data.source]?.kind === 'drop' &&
          ['claimed', 'reserved'].includes(x.state),
      ),
  )
  check(stock(d.variants[r.data.sku]) > current.filter((x) => x.state === 'claimed').length)
  row(
    d,
    'redemption',
    u,
    { source: r.id, sku: r.data.sku },
    'claimed',
    Math.min(r.until, now + Number(d.cfg.hold) * 1000),
    'rows',
    now,
  )
  r.data.limit = String(+r.data.limit - 1)
  get(d, u).attr = r.id
}
export function listed(d: Data, sku: string) {
  const v = d.variants[sku]
  return (
    !!v &&
    (v.publication === 'display' ||
      v.publication === 'published' ||
      (!v.publication && d.cfg.authority !== 'center'))
  )
}
// Read projection only. Owned documents still render original SKUs under their own access checks.
export function visible(d: Data, u: string, path: string) {
  if (
    all(d.variants).every((v) => listed(d, v.id)) &&
    !all(d.rows).some((r) => r.kind === 'drop' && r.state === 'approved')
  )
    return d
  const p = get(d, u)
  const owned = new Set(
    all(d.orders)
      .filter((o) => o.owner === u)
      .flatMap((o) => o.lines.map((l) => l.sku)),
  )
  const variants = Object.fromEntries(
    Object.entries(d.variants).filter(
      ([key]) =>
        authorized(d, u, key) ||
        ((path.startsWith('order/') ||
          path === 'account' ||
          path === 'payments' ||
          path.startsWith('passport/')) &&
          owned.has(key)),
    ),
  )
  const show = (k: string) => !!variants[k]
  const view = {
    ...p,
    bag: p.bag.filter((i) => show(i.sku)),
    likes: p.likes.filter(show),
    recent: p.recent.filter(show),
    compare: p.compare.filter(show),
  }
  return { ...d, variants, profiles: { ...d.profiles, [u]: view } }
}
