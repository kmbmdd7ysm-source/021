import postgres from 'npm:postgres@3.4.7'
import { timingSafeEqual } from 'node:crypto'
const db = postgres(Deno.env.get('SUPABASE_DB_URL')!, {
  max: 1,
  prepare: false,
  idle_timeout: 10,
  connect_timeout: 5,
})
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'cache-control': 'private, no-store' } })
const allowed = [
  'variants',
  'orders',
  'routes',
  'cfg',
  'profiles',
  'audit',
  'events',
  'rows',
  'jobs',
  'posts',
]
Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') return reply({}, 405)
    const token = req.headers.get('authorization') || ''
    if (!/^Bearer [a-f0-9]{72}$/.test(token)) return reply({}, 401)
    const digest = new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token.slice(7))),
    )
    const [auth] = await db`select verifier from cv021.gateway where id='preview'`
    if (
      !auth ||
      !timingSafeEqual(
        digest,
        Uint8Array.from(auth.verifier.match(/../g), (s: string) => parseInt(s, 16)),
      )
    )
      return reply({}, 403)
    if (Number(req.headers.get('content-length')) > 5000000) return reply({}, 413)
    const b = await req.json()
    return await db.begin(async (sql) => {
      await sql`SET LOCAL ROLE cv021_runtime`
      await sql`SET LOCAL statement_timeout = '6s'`
      const [gate] = await sql`select id from cv021.environment where id='isolated-preview'`
      if (!gate) return reply({}, 403)
      if (b.action === 'admit') {
        if (
          !['auth', 'write', 'read'].includes(b.category) ||
          typeof b.digest !== 'string' ||
          !/^[a-f0-9]{64}$/.test(b.digest)
        )
          return reply({}, 400)
        const [entry] = await sql`select cv021.admit(${b.digest},${b.category}) as retry`
        return reply({ retry: entry.retry })
      }
      if (b.action === 'health') {
        const [cfg] =
          await sql`select 1 from cv021.records where tenant='021' and kind='cfg' and id='preview' and body='"isolated"'::jsonb`
        return reply({ ok: !!cfg })
      }
      if (b.action === 'catalog') {
        if (typeof b.subject !== 'string' || !/^[A-Za-z0-9_-]{24}$/.test(b.subject))
          return reply({}, 400)
        const cells = await sql`select kind,id,body from cv021.catalog_cells(${b.subject})`
        return reply({ cells })
      }
      if (b.action === 'grant') {
        const rows =
          await sql`select 1 from cv021.active_grants where grant_id=${b.grant} and staff=${b.staff} and session_id=${b.sid} and role=${b.role}`
        return reply({ ok: rows.length === 1 })
      }
      if (b.action === 'asset') {
        if (
          !/^[a-zA-Z0-9_-]{24}$/.test(b.id) ||
          !/^[a-f0-9]{64}$/.test(b.digest) ||
          !/^\d+$/.test(b.version)
        )
          return reply({}, 400)
        const [v] =
          await sql`select cv021.fetch_asset(${b.id},${b.digest},${b.version}::bigint) as asset`
        if (!v?.asset) return reply({}, 409)
        return reply({ asset: v.asset })
      }
      if (b.action === 'read') {
        const [r] = await sql`select version from cv021.revision where tenant='021' for share`
        const cells =
          b.metadataOnly === true
            ? await sql`select kind,id,body from cv021.records where tenant='021' union all select 'posts',id,body from cv021.postings where tenant='021'`
            : await sql`select kind,id,body from cv021.recovery_cells()`
        return reply({ cells, version: String(r.version) })
      }
      if (
        b.action !== 'apply' ||
        !Array.isArray(b.updates) ||
        !Array.isArray(b.deletes) ||
        ![...b.updates, ...b.deletes].every(
          (x) => allowed.includes(x.kind) && typeof x.id === 'string' && x.id.length <= 160,
        ) ||
        b.deletes.some((x) => ['audit', 'events', 'posts'].includes(x.kind))
      )
        return reply({}, 400)
      const changed =
        await sql`update cv021.revision set version=version+1 where tenant='021' and version=${b.version} returning version`
      if (!changed.length) return reply({}, 409)
      const data = JSON.stringify(b.updates)
      await sql`insert into cv021.postings(id,body) select id,body from jsonb_to_recordset(${data}::text::jsonb) as r(id text,kind text,body jsonb) where kind='posts'`
      await sql`insert into cv021.records(kind,id,body) select kind,id,body from jsonb_to_recordset(${data}::text::jsonb) as r(id text,kind text,body jsonb) where kind<>'posts' on conflict(tenant,kind,id) do update set body=excluded.body,updated=now()`
      if (b.deletes.length)
        await sql`delete from cv021.records s using jsonb_to_recordset(${JSON.stringify(b.deletes)}::text::jsonb) r(id text,kind text) where s.tenant='021' and s.kind=r.kind and s.id=r.id`
      return reply({ ok: true })
    })
  } catch (e) {
    const code = String(e?.code || '')
    return reply({ error: 'Request rejected', code: /^[0-9A-Z]{5}$/.test(code) ? code : 'failed' }, 422)
  }
})
