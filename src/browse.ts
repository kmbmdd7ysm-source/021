import { applyCollection } from './collection.ts'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import type { Request, Response } from 'express'
import { type Data, type Profile, type Row, check, day, id, profile, seed } from './model.ts'
import { sign } from './commerce.ts'
import { browseActions } from './environment.ts'

// The demo never reads or writes the operational tenant. Only reversible, device-local
// selections survive requests. Even a valid Center Vision cookie grants no demo privileges.
const cookie = '__Host-021-browse'
type Selections = { u: string; until: number; p: Profile; rows: Row[] }

export function browseRoute(method: string, path: string) {
  if (method === 'POST') {
    const match = path.match(/^\/(?:ar|en)\/do\/([a-z-]+)$/)
    return !!match && browseActions.has(match[1])
  }
  if (!['GET', 'HEAD'].includes(method)) return false
  return (
    path === '/api/v1/catalog' ||
    /^\/(?:ar|en)(?:\/(?!cv(?:\/|$)|do(?:\/|$))(?:account\/export\.json|[a-z0-9-]+(?:\/[\w-]+){0,2})?)?\/?$/.test(
      path,
    )
  )
}

export function browseVisit(req: Request, res: Response, secret: string) {
  const key = Buffer.from(sign('021/browse/v1', secret), 'hex')
  const token = req.get('cookie')?.match(/(?:^|;\s*)__Host-021-browse=([\w-]{40,3800})(?:;|$)/)?.[1]
  function read(): Selections | undefined {
    if (!token) return
    try {
      const data = Buffer.from(token, 'base64url')
      const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
      decipher.setAuthTag(data.subarray(12, 28))
      const compressed = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()])
      const state: Selections = JSON.parse(
        inflateRawSync(compressed, { maxOutputLength: 65536 }).toString(),
      )
      if (state.until > Date.now()) return state
    } catch {
      // A stale, malformed or untrusted cookie simply starts a new visit.
    }
  }
  const saved = read()
  const state = saved ?? { u: id(), until: Date.now() + day, p: profile(), rows: [] }
  const u = state.u,
    csrf = sign('021/browse/csrf/' + u, secret)
  const options = { secure: true, httpOnly: true, sameSite: 'lax' as const, path: '/' }
  const previous = JSON.stringify(state)
  function persist() {
    const plain = JSON.stringify(state)
    if (saved && plain === previous) return
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const body = Buffer.concat([cipher.update(deflateRawSync(plain)), cipher.final()])
    const value = Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
    check(value.length <= 3800)
    res.cookie(cookie, value, { ...options, expires: new Date(state.until) })
  }
  return {
    session: { u, csrf, options, role: '', staff: '' },
    clear: () => res.clearCookie(cookie, options),
    async tx<T>(fn: (d: Data) => T) {
      const d = seed()
      d.cfg.authority = 'demo'
      applyCollection(d)
      d.profiles[u] = state.p
      for (const row of state.rows) d.rows[row.id] = row
      const result = fn(d)
      const p = d.profiles[u]
      state.p = { ...p, address: '', phone: '', birthday: '', attr: '', ref: '' }
      state.rows = Object.values(d.rows)
        .filter((r) => r.owner === u && ['taste', 'watch', 'reminder', 'wardrobe'].includes(r.kind))
        .slice(-16)
      persist()
      return result
    },
  }
}
