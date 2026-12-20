// Deny general store credentials. Accept only a short-lived nonce issued by the isolated scheduler.
import postgres from 'npm:postgres@3.4.7'
import { createHash } from 'node:crypto'
import { batch } from './tasks.js'
const db = postgres(Deno.env.get('SUPABASE_DB_URL')!, {
  max: 1,
  prepare: false,
  idle_timeout: 5,
  connect_timeout: 5,
})
const reply = (status: number) =>
  new Response(null, { status, headers: { 'cache-control': 'no-store' } })
Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405)
  const token = req.headers.get('x-021-tick') || ''
  if (!/^[a-f0-9]{64}$/.test(token)) return reply(401)
  const proof = createHash('sha256').update(token).digest('hex')
  try {
    return await db.begin(async (sql) => {
      await sql`SET LOCAL statement_timeout='8s'`
      const [claim] =
        await sql`update cv021.maintenance set proof=null where tenant='021' and active and proof=${proof} and expires>now() returning tenant`
      if (!claim) return reply(403)
      await sql`SET LOCAL ROLE cv021_runtime`
      const [gate] = await sql`select id from cv021.environment where id='isolated-preview'`
      if (!gate) throw Error()
      const [revision] = await sql`select version from cv021.revision where tenant='021' for update`
      if (!revision) throw Error()
      const cells =
        await sql`select kind,id,body from cv021.records where tenant='021' union all select 'posts',id,body from cv021.postings where tenant='021'`
      const { updates, deletes, result } = batch(cells, Date.now())
      if (deletes.some((d: { kind: string }) => d.kind !== 'rows')) throw Error()
      const data = JSON.stringify(updates)
      if (updates.length) {
        await sql`insert into cv021.postings(id,body) select id,body from jsonb_to_recordset(${data}::text::jsonb) r(id text,kind text,body jsonb) where kind='posts'`
        await sql`insert into cv021.records(kind,id,body) select kind,id,body from jsonb_to_recordset(${data}::text::jsonb) r(id text,kind text,body jsonb) where kind<>'posts' on conflict(tenant,kind,id) do update set body=excluded.body,updated=now()`
      }
      if (deletes.length)
        await sql`delete from cv021.records s using jsonb_to_recordset(${JSON.stringify(deletes)}::text::jsonb) r(id text,kind text) where s.tenant='021' and s.kind='rows' and r.kind=s.kind and s.id=r.id`
      if (updates.length || deletes.length)
        await sql`update cv021.revision set version=version+1 where tenant='021'`
      await sql`RESET ROLE`
      await sql`update cv021.maintenance set last_success=now(), failures=0, report=${JSON.stringify(result)}::text::jsonb where tenant='021'`
      return reply(204)
    })
  } catch {
    return reply(503)
  }
})
