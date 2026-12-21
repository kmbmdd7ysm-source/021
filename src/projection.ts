import { all, check, profile, type Data, type Variant } from './model.ts'
import { visible } from './releases.ts'
import type { Cell } from './store.ts'

type Card = Pick<Variant, 'id' | 'name' | 'price' | 'media' | 'mode' | 'size' | 'available'>
export function catalog(d: Data, u: string) {
  if (d.cfg.displayMode && d.cfg.displayMode !== 'normal') return { tenant: '021', variants: [] }
  const variants: Card[] = all(visible(d, u, 'catalog').variants).map(
    ({ id, name, price, media, mode, size, available, publication }) => ({
      id,
      name,
      price,
      media,
      mode,
      size,
      available: publication === 'display' ? 0 : available,
    }),
  )
  return { tenant: '021', variants }
}
// Dedicated read projection. No call to evolve(), fixture seeding or writeback.
export function catalogFromCells(cells: Cell[], subject: string) {
  check(/^[A-Za-z0-9_-]{24}$/.test(subject))
  const d: Data = {
    variants: {},
    cfg: {},
    rows: {},
    profiles: {},
    routes: {},
    events: {},
    audit: {},
    orders: {},
    posts: {},
    jobs: {},
  }
  for (const { kind, id, body } of cells) {
    check(['cfg', 'profiles', 'variants', 'rows'].includes(kind) && !(id in Object.prototype))
    if (kind === 'profiles') {
      check(id === subject)
      d.profiles[id] = Object.assign(profile(), body)
    } else Object.assign(d[kind], { [id]: body })
  }
  check(
    (d.cfg.preview === 'isolated' || d.cfg.authority === 'center') && typeof d.cfg.tiers === 'string',
  )
  return catalog(d, subject)
}
