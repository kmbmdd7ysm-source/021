import { createHmac, randomUUID } from 'node:crypto'
import { check, hash, type Data, type Row } from './model.ts'
import type { AccessClass } from './requests.ts'
import { evolve, type Cell } from './store.ts'
import { catalogFromCells } from './projection.ts'

type ResponseData = {
  ok?: boolean
  mode?: string
  retry?: number
  conflict?: boolean
  cells?: Cell[]
  next?: number
  version: string
  asset?: string
}
export function centerAdapter(origin: string, secret: string, expected: string, onNotice?: () => void) {
  // Wake the queue only after Center Vision committed a new order notice.
  // Never schedule on a conflict, a read, or a delivery-status write.
  function committed(updates: Cell[]) {
    if (!onNotice) return
    for (const cell of updates) {
      if (cell.kind !== 'jobs') continue
      const j = cell.body as Row
      if (
        j.kind === 'notice' &&
        j.data.mailTarget &&
        !j.data.superseded &&
        ['queued', 'draft'].includes(j.state)
      ) {
        onNotice()
        break
      }
    }
  }
  async function call(request: Record<string, unknown>, nonce: string = randomUUID()) {
    const body = JSON.stringify({ ...request, tenant: '021' })
    const prefix = Date.now() + '.' + nonce
    const proof = createHmac('sha256', secret)
      .update('cv021/v1.' + prefix + '.' + body)
      .digest('hex')
    const response = await fetch(origin + '/api/v1/cv021/operations', {
      method: 'POST',
      redirect: 'error',
      headers: { 'content-type': 'application/json', 'x-021-proof': prefix + '.' + proof },
      body,
      signal: AbortSignal.timeout(8500),
    })
    if (!response.ok) throw new Error('Center Vision unavailable')
    return (await response.json()) as ResponseData
  }
  async function read(action: string, subject?: string, id?: string) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const cells: Cell[] = []
      let version: string | undefined,
        cursor = 0
      for (;;) {
        const part: ResponseData = await call({ action, subject, id, version, cursor })
        if (part.conflict) break
        check(part.cells && (!version || version === part.version))
        cells.push(...part.cells)
        version = part.version
        if (!part.next) {
          check(
            action === 'order' ||
              cells.some((x) => x.kind === 'cfg' && x.id === 'authority' && x.body === 'center'),
          )
          return { cells, version }
        }
        check(part.next > cursor)
        cursor = part.next
      }
    }
    throw new Error('Busy operation')
  }
  return {
    async health() {
      const r = await call({ action: 'health' })
      return r.ok === true && r.mode === expected
    },
    async admit(bucket: { category: AccessClass; digest: string }) {
      const { retry } = await call({ action: 'admit', ...bucket })
      check(typeof retry === 'number' && Number.isInteger(retry) && retry >= 0 && retry <= 60)
      return retry
    },
    async authorized(grant: string, staff: string, sid: string, role: string, nonce?: string) {
      return (await call({ action: 'grant', grant, staff, sid, role }, nonce)).ok === true
    },
    async inspect<T>(fn: (d: Data) => T) {
      const { cells, version } = await read('read')
      return { value: evolve(cells, fn, false).result, version }
    },
    // Owner forms are optimistic edits. Never reapply an old form to a newer snapshot.
    async revise<T>(expectedVersion: string, fn: (d: Data) => T) {
      const { cells, version } = await read('read')
      if (version !== expectedVersion) return { conflict: true } as const
      const { updates, deletes, result } = evolve(cells, fn, false)
      const saved = await call({ action: 'apply', version, updates, deletes })
      if (saved.conflict) return { conflict: true } as const
      check(saved.ok)
      committed(updates)
      return { ok: true, result } as const
    },
    async catalog(subject: string) {
      return catalogFromCells(
        (await read('catalog', subject)).cells.filter((c) => c.kind !== 'routes'),
        subject,
      )
    },
    async projection<T>(subject: string, fn: (d: Data) => T, id?: string) {
      const { cells } = await read(id ? 'order' : 'browse', subject, id)
      check(cells.length)
      return evolve(cells, fn, false).result
    },
    async media(select: (d: Data) => Row) {
      const { cells, version } = await read('read')
      const ref = evolve(cells, select, false).result
      const digest = ref.data.assetHash
      check(/^[a-f0-9]{64}$/.test(digest))
      const { asset } = await call({ action: 'asset', id: ref.id, digest, version })
      check(asset && hash(asset) === digest)
      return asset
    },
    async tx<T>(fn: (d: Data) => T, tenant = '021') {
      check(tenant === '021')
      for (let i = 0; i < 5; i++) {
        const { cells, version } = await read('read')
        const { updates, deletes, result } = evolve(cells, fn, false)
        if (!updates.length && !deletes.length) return result
        const r = await call({ action: 'apply', version, updates, deletes })
        if (r.ok) {
          committed(updates)
          return result
        }
        check(r.conflict)
        await new Promise((resolve) => setTimeout(resolve, 25 * 2 ** i + Math.random() * 30))
      }
      throw new Error('Revision conflict')
    },
    async close() {},
  }
}
