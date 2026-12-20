import { locations } from './locations.ts'
import { readFileSync } from 'node:fs'
import { row, all, seed, check, type Data } from './model.ts'
export type Cell = { kind: keyof Data; id: string; body: unknown }
export async function store(path?: string) {
  const { PGlite } = await import('@electric-sql/pglite')
  const db = new PGlite(path)
  await db.exec(readFileSync('sql/up.sql', 'utf8'))
  await db.exec(readFileSync('sql/integrity.sql', 'utf8'))
  const tx = adapter((f) => db.transaction((q) => f(q)), true)
  return { db, tx }
}
export interface Query {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>
}
export function adapter(run: <R>(work: (q: Query) => Promise<R>) => Promise<R>, fixtures: boolean) {
  return async function tx<T>(fn: (s: Data) => T, tenant = '021'): Promise<T> {
    check(tenant === '021')
    return run(async (q) => {
      await q.query('SELECT pg_advisory_xact_lock(21021)')
      const cells = (
        await q.query<Cell>(
          "select kind,id,body from cv021.records where tenant='021' union all select 'posts',id,body from cv021.postings where tenant='021'",
        )
      ).rows
      const { updates, deletes, result } = evolve(cells, fn, fixtures)
      const changes = updates.filter((x) => x.kind !== 'posts')
      for (const p of updates.filter((x) => x.kind === 'posts'))
        await q.query('INSERT INTO cv021.postings(id,body) VALUES ($1,$2::jsonb)', [
          p.id,
          JSON.stringify(p.body),
        ])
      if (changes.length)
        await q.query(
          `INSERT INTO cv021.records(kind,id,body) SELECT kind,id,body FROM jsonb_to_recordset($1::jsonb) AS x(kind text,id text,body jsonb) ON CONFLICT(tenant,kind,id) DO UPDATE SET body=excluded.body,updated=now()`,
          [JSON.stringify(changes)],
        )
      for (const { kind, id } of deletes)
        await q.query("delete from cv021.records where tenant='021' and kind=$1 and id=$2", [kind, id])
      return result
    })
  }
}
export function evolve<T>(cells: Cell[], fn: (d: Data) => T, fixtures: boolean) {
  check(fixtures || cells.length > 0)
  const s: Data =
      !cells.length && fixtures
        ? seed()
        : {
            variants: {},
            profiles: {},
            orders: {},
            posts: {},
            audit: {},
            events: {},
            rows: {},
            jobs: {},
            routes: {},
            cfg: {},
          },
    prior = new Map<string, string>()
  if (cells.length) {
    for (const k of Object.keys(s) as (keyof Data)[]) s[k] = {}
    for (const { kind, id, body } of cells) {
      check(Object.hasOwn(s, kind) && !(id in Object.prototype))
      Object.assign(s[kind], { [id]: body })
      if (
        kind === 'variants' &&
        s.variants[id].smallLogo === undefined &&
        s.variants[id].brand === 'Studio sample'
      ) {
        const v = s.variants[id]
        v.smallLogo = v.frontLogo = ['C1', 'C2', 'C3', 'C4', 'C9'].includes(v.model)
      }
      prior.set(kind + '/' + id, JSON.stringify(body))
    }
  }
  const priorRows = prior
  const counts = (v: Data['variants'][string]) =>
    [v.available, v.held, v.allocated, v.incoming, v.damaged, v.returned].join(',')
  const before = new Map(all(s.variants).map((v) => [v.id, counts(v)]))
  const byBin = new Map(all(s.variants).map((v) => [v.id, JSON.stringify(locations(v))]))
  const result = fn(s)
  for (const v of all(s.variants)) {
    const prior = before.get(v.id),
      after = counts(v)
    const from = byBin.get(v.id) || '[]',
      to = JSON.stringify(locations(v))
    if (prior === after && from === to) continue
    const audit = all(s.audit).filter((x) => !priorRows.has('audit/' + x.id))
    const orders = all(s.orders).filter(
      (o) =>
        o.lines.some((l) => l.sku === v.id) && JSON.stringify(o) !== priorRows.get('orders/' + o.id),
    )
    row(
      s,
      'inventory',
      audit[0]?.owner || 'system',
      {
        sku: v.id,
        fields: 'available,held,allocated,incoming,damaged,returned',
        fromBins: from,
        toBins: to,
        before: prior || '',
        after,
        audit: audit.map((a) => a.id).join(','),
        orders: orders.map((o) => o.id).join(','),
      },
      'posted',
      0,
      'events',
    )
  }
  const changes: Cell[] = []
  for (const [kind, values] of Object.entries(s))
    for (const [id, body] of Object.entries(values)) {
      const key = kind + '/' + id
      if (prior.get(key) !== JSON.stringify(body)) {
        changes.push({ kind: kind as keyof Data, id, body })
      }
      prior.delete(key)
    }
  const deletes = [...prior.keys()].map((key) => {
    const i = key.indexOf('/')
    check(!key.startsWith('posts/'))
    return { kind: key.slice(0, i), id: key.slice(i + 1) }
  })
  return { updates: changes, deletes, result }
}
