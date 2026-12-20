import type { AccessClass } from './requests.ts'
import { catalogFromCells } from './projection.ts'
import { check, hash, type Data, type Row } from './model.ts'
import { evolve, type Cell } from './store.ts'
export function edgeAdapter(origin: string, token: string, metadataOnly = false) {
  check(/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin) && /^[a-f0-9]{72}$/.test(token))
  async function rpc(payload: unknown) {
    const r = await fetch(origin + '/functions/v1/cv021-store', {
      redirect: 'error',
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    })
    if (r.status === 409) return null
    if (!r.ok) {
      const error = await r.json().catch(() => ({}))
      throw new Error(
        'Preview storage HTTP ' + r.status + ' ' + (/^[A-Z0-9]{5}$/.test(error.code) ? error.code : ''),
      )
    }
    return (await r.json()) as {
      ok?: boolean
      cells: Cell[]
      version: string
      retry?: number
      asset?: string
    }
  }
  return {
    async admit(bucket: { category: AccessClass; digest: string }) {
      const result = await rpc({ action: 'admit', category: bucket.category, digest: bucket.digest })
      const retry = result?.retry
      check(typeof retry === 'number' && Number.isSafeInteger(retry) && retry >= 0 && retry <= 60)
      return retry
    },
    async health() {
      return (await rpc({ action: 'health' }))?.ok === true
    },
    async catalog(subject: string) {
      const r = await rpc({ action: 'catalog', subject })
      check(r && Array.isArray(r.cells))
      return catalogFromCells(r.cells, subject)
    },
    async media(authorize: (d: Data) => Row) {
      for (let i = 0; i < 3; i++) {
        const snap = await rpc({ action: 'read', metadataOnly: true })
        check(
          snap &&
            snap.cells.some((c) => c.kind === 'cfg' && c.id === 'preview' && c.body === 'isolated'),
        )
        const { result: ref } = evolve(snap.cells, authorize, false)
        const digest = ref.data.assetHash
        check(/^[a-f0-9]{64}$/.test(digest))
        const reply = await rpc({ action: 'asset', id: ref.id, digest, version: snap.version })
        if (!reply) continue
        check(reply.asset && hash(reply.asset) === digest)
        return reply.asset
      }
      throw new Error('File changed during access')
    },
    async tx<T>(fn: (d: Data) => T, tenant = '021'): Promise<T> {
      check(tenant === '021')
      for (let i = 0; i < 6; i++) {
        const snap = await rpc({ action: 'read', metadataOnly })
        check(snap && snap.cells.some((x) => x.kind === 'cfg'))
        const { updates, deletes, result } = evolve(snap.cells, fn, false)
        if (!updates.length && !deletes.length) return result
        const ok = await rpc({ action: 'apply', updates, deletes, version: snap.version })
        if (ok?.ok) return result
        await new Promise((r) => setTimeout(r, 30 * 2 ** i + Math.random() * 40))
      }
      throw Error('Concurrent updates')
    },
    async authorized(grant: string, staff: string, sid: string, role: string) {
      return (await rpc({ action: 'grant', grant, staff, sid, role }))?.ok === true
    },
    async close() {},
  }
}
