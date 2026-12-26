import { tillView, tillReport } from './till.ts'
import { z } from 'zod'
import bwip from 'bwip-js'
import QRCode from 'qrcode'
import type { centerAdapter } from './center.ts'
import { signed, expire } from './commerce.ts'
import { all, check, day, hash, Problem, row, type Data } from './model.ts'
import { officeView, operate } from './office.ts'
import { context } from './ui.ts'
import { notify, rewards, rotate } from './operations.ts'
import { sendNotice } from './dispatch.ts'
import { exportProducts } from './desk.ts'
import { stripeAccount } from './stripe.ts'
import { extra } from './features.ts'
import { home } from './shop.ts'

type Gateway = Pick<
  ReturnType<typeof centerAdapter>,
  'authorized' | 'admit' | 'inspect' | 'revise' | 'media' | 'tx'
>
type Services = {
  safeImage: (value: string) => Promise<string>
  parcelLabel: (d: Data, order: string, i: number, ar: boolean) => string
  ownerRefund: (staff: string, role: string, fields: Record<string, string>) => Promise<void>
}
const identifier = z.string().regex(/^[\w-]{1,100}$/)
const input = z.strictObject({
  action: z.literal('owner'),
  lang: z.enum(['en', 'ar']),
  kind: z.enum(['view', 'run', 'export', 'journal', 'media', 'preview', 'label']),
  tab: identifier.optional(),
  filter: z.string().max(200).optional(),
  at: z.number().int().min(0).max(10000000).optional(),
  counts: z.string().max(4200).optional(),
  asset: z.string().max(200).optional(),
  version: z
    .string()
    .regex(/^\d{1,24}$/)
    .optional(),
  fields: z.record(z.string().regex(/^[\w-]{1,50}$/), z.string().max(120000)).optional(),
  photo: z.string().max(3999999).optional(),
})
const envelope = z.strictObject({
  tenant: z.literal('021'),
  role: z.literal('owner'),
  staff: identifier,
  sid: identifier,
  grant: identifier,
  nonce: z.uuid(),
  expires: z.number().int(),
  input,
})
function reply(status: number, data: unknown = { ok: false }) {
  return { status, data }
}
async function image(gateway: Gateway, path: string) {
  const barcode = path.match(/^\/barcode\/(\d{6,18})$/)
  if (barcode)
    return (
      'data:image/png;base64,' +
      (
        await bwip.toBuffer({ bcid: 'code128', text: barcode[1], includetext: true, height: 12 })
      ).toString('base64')
    )
  const file = path.match(/^\/private\/([\w-]+)$/)
  if (file)
    return (
      'data:image/webp;base64,' +
      (await gateway.media((d) => {
        const r = d.rows[file[1]]
        check(r?.kind === 'private' && r.until > Date.now())
        return r
      }))
    )
  const qr = path.match(/^\/code\/(partner|hunt|tag)\/([\w-]{24})$/)
  check(qr)
  const [, kind, token] = qr
  await gateway.inspect((d) => {
    const r = all(d.rows).find((x) => x.kind === kind && x.link === token && x.until > Date.now())
    check(r && (kind === 'tag' ? r.state !== 'revoked' : r.state === 'approved'))
  })
  const origin = process.env.CV021_PASSPORT_ORIGIN || 'https://www.021brandly.com'
  check(new URL(origin).protocol === 'https:' && new URL(origin).origin === origin)
  return QRCode.toDataURL(origin + (kind === 'tag' ? '/tap/' : '/en/' + kind + '/') + token, {
    width: 384,
    margin: 4,
  })
}

// The owner credential stays at Center Vision. Only a one-use, operation-bound assertion crosses hosts.
export async function ownerCommand(
  gateway: Gateway,
  secret: string,
  raw: string,
  signature: string,
  services: Services,
) {
  try {
    signed('cv021/owner/v1.' + raw, signature, secret)
  } catch {
    return reply(403)
  }
  try {
    const { staff, sid, nonce, grant, expires, input: i } = envelope.parse(JSON.parse(raw))
    if (expires <= Date.now() || expires > Date.now() + 31000) return reply(403)
    // The grant check enters the signed nonce in the existing unique cv021.requests table.
    if (!(await gateway.authorized(grant, staff, sid, 'owner', nonce))) return reply(403)
    const category = i.kind === 'run' ? 'write' : 'read'
    if (await gateway.admit({ category, digest: hash('021-owner/' + category + '/' + staff) }))
      return reply(429)
    const u = hash('021-operator/' + sid).slice(0, 24)
    const ctx = (d: Data, path = 'cv', q: Record<string, string> = {}) => {
      // context builds a temporary shopper for previews. It must never create a customer on save.
      const c = context({ ...d, profiles: { ...d.profiles } }, u, i.lang, path, q, '', 'owner', staff)
      c.d = d
      return c
    }
    if (i.kind === 'media') return reply(200, { image: await image(gateway, i.asset || '') })
    if (i.kind !== 'run') {
      const page = await gateway.inspect((d) => {
        if (i.kind === 'view' && i.tab === 'sales') return tillReport(d)
        if (i.kind === 'export') return exportProducts(d)
        if (i.kind === 'journal') return all(d.posts).sort((a, b) => b.at - a.at)
        if (i.kind === 'label') {
          const match = i.asset?.match(/^cv\/label\/([\w-]+)\/(\d+)$/)
          check(match)
          return services.parcelLabel(d, match[1], Number(match[2]), i.lang === 'ar')
        }
        if (i.kind === 'preview') {
          const match = i.asset?.match(/^(shipping|policies|care|story|contact)?\?preview=([\w-]+)$/)
          check(match && d.rows[match[2]]?.kind === 'layout')
          const c = ctx(d, match[1] || '', { preview: match[2] })
          return match[1] ? extra(c) : home(c)
        }
        const c = ctx(d, 'cv', {
          tab: i.tab || 'dashboard',
          filter: i.filter || '',
          at: String(i.at || 0),
          ...(i.counts ? { data: i.counts } : {}),
        })
        return {
          ...officeView(c, true),
          ...(i.tab === 'till' ? { register: tillView(d) } : {}),
          ...(['orders', 'finance'].includes(i.tab || 'dashboard') ? { sales: tillReport(d) } : {}),
          blocked: ['openingConsent', ...(!stripeAccount()?.live ? ['stripeRefund'] : [])],
        }
      })
      return reply(200, page)
    }
    const b = i.fields
    check(
      b &&
        i.version &&
        b.op &&
        b.reason?.trim().length >= 3 &&
        b.op !== 'openingConsent' &&
        (b.op !== 'pos' || !!b.cart),
    )
    check(
      Object.entries(b).every(
        ([key, value]) =>
          !(key in Object.prototype) &&
          !['csrf', 'back', 'media', 'photo'].includes(key) &&
          (key === 'data' && b.op === 'import' ? value.length >= 2 : value.length <= 4200),
      ),
    )
    if (b.op === 'dispatchNotice' || b.op === 'stripeRefund') {
      if ((await gateway.inspect(() => true)).version !== i.version) return reply(409)
      if (b.op === 'dispatchNotice')
        await sendNotice((fn) => gateway.tx(fn), staff, 'owner', b.key, b.reason)
      else {
        check(stripeAccount()?.live)
        await services.ownerRefund(staff, 'owner', b)
      }
      return reply(200, { ok: true })
    }
    if (i.photo) check(['modelPhoto', 'catalogImage', 'capture', 'quote'].includes(b.op))
    const body = i.photo ? await services.safeImage(i.photo) : ''
    const saved = await gateway.revise(i.version, (d) => {
      check(expires > Date.now())
      expire(d)
      notify(d)
      rewards(d)
      rotate(d)
      if (body)
        b.media = row(d, 'private', u, { body, role: 'service' }, 'private', Date.now() + 30 * day).id
      operate(ctx(d), b)
    })
    return 'conflict' in saved ? reply(409) : reply(200, { ok: true })
  } catch (error) {
    return reply(
      error instanceof Problem || error instanceof z.ZodError || error instanceof SyntaxError
        ? 400
        : 503,
    )
  }
}
