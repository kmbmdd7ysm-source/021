import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { seed, check, type Data } from './model.ts'
type Cell = { kind: keyof Data; id: string; body: unknown }
export async function store(path?: string) {
  const db = new PGlite(path)
  await db.exec(readFileSync('sql/up.sql', 'utf8'))
  await db.exec(readFileSync('sql/integrity.sql','utf8'))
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
      check(fixtures || cells.length > 0)
      const s = seed(),
        prior = new Map<string, string>()
      if (cells.length) {
        for (const k of Object.keys(s) as (keyof Data)[]) s[k] = {}
        for (const { kind, id, body } of cells) {
          check(Object.hasOwn(s,kind)&&!(id in Object.prototype))
          Object.assign(s[kind], { [id]: body })
          if(kind==='variants' && s.variants[id].smallLogo===undefined && s.variants[id].brand==='Studio sample'){
           const v=s.variants[id]; v.smallLogo=v.frontLogo=['C1','C2','C3','C4','C9'].includes(v.model)
          }
          prior.set(kind + '/' + id, JSON.stringify(body))
        }
      }
      const result = fn(s)
      const changes: Cell[] = []
      for (const [kind, values] of Object.entries(s))
        for (const [id, body] of Object.entries(values)) {
          const key = kind + '/' + id
          if (prior.get(key) !== JSON.stringify(body)) {
            if (kind === 'posts')
              await q.query('INSERT INTO cv021.postings(id,body) VALUES ($1,$2::jsonb)', [
                id,
                JSON.stringify(body),
              ])
            else changes.push({ kind: kind as keyof Data, id, body })
          }
          prior.delete(key)
        }
      if (changes.length)
        await q.query(
          `INSERT INTO cv021.records(kind,id,body) SELECT kind,id,body FROM jsonb_to_recordset($1::jsonb) AS x(kind text,id text,body jsonb) ON CONFLICT(tenant,kind,id) DO UPDATE SET body=excluded.body,updated=now()`,
          [JSON.stringify(changes)],
        )
      for (const key of prior.keys()) {
        const i = key.indexOf('/')
        check(!key.startsWith('posts/'))
        await q.query("delete from cv021.records where tenant='021' and kind=$1 and id=$2", [
          key.slice(0, i),
          key.slice(i + 1),
        ])
      }
      return result
    })
  }
}
