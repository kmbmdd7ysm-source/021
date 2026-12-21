import { z } from 'zod'
import { callback, sign, signed } from './commerce.ts'
import { all, check, hash, own, row, type Data } from './model.ts'
import { options, part, payable, paymentStage } from './payments.ts'
import { dinarEnabled, dinarMerchant } from './merchant.ts'

type Merchant = NonNullable<ReturnType<typeof dinarMerchant>>
const ref = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/)
const settlement = z.strictObject({
  tenant: z.literal('021'),
  live: z.literal(true),
  merchant: ref,
  method: z.enum(['local', 'jawwal']),
  currency: z.literal('LYD'),
  amount: z.number().int().positive().safe(),
  order: ref,
  installment: ref,
  revision: z.number().int().nonnegative(),
  attempt: ref,
  reference: ref,
  event: ref,
  status: z.enum(['paid', 'failed', 'pending']),
})
async function request(m: Merchant, action: 'start' | 'inquire', payload: object, identity: string) {
  const body = JSON.stringify({ action, ...payload }),
    at = Date.now().toString()
  const res = await fetch(m.api, {
    method: 'POST',
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': '021-' + action + '-' + identity,
      'X-021-Time': at,
      'X-021-Signature': sign('021/lyd/v1/request.' + at + '.' + body, m.key),
    },
  })
  check(res.ok)
  const raw = await res.text()
  check(raw.length <= 16384)
  signed('021/lyd/v1/response.' + at + '.' + raw, res.headers.get('x-021-signature') || '', m.hook)
  return JSON.parse(raw)
}
export function intent(d: Data, owner: string, order: string, installment: string) {
  const o = own(d.orders[order], owner)
  const p = part(o, installment),
    m = dinarMerchant(p.method),
    route = d.routes[o.route.city]
  check(
    m &&
      dinarEnabled(d, p.method) &&
      payable(o, p) &&
      route?.currency === 'LYD' &&
      o.currency === 'LYD' &&
      route.carrier === o.route.carrier &&
      options(d, route, paymentStage(o, p)).includes(p.method),
  )
  const fields = {
    tenant: '021',
    live: true,
    merchant: m.merchant,
    method: p.method,
    currency: 'LYD',
    amount: p.amount,
    order: o.id,
    installment: p.id,
    revision: p.revision,
  }
  const attempt = hash(JSON.stringify(fields))
  if (!d.events[attempt]) {
    const r = row(
      d,
      'hosted request',
      owner,
      {
        order,
        installment,
        method: p.method,
        merchant: m.merchant,
        revision: String(p.revision),
        amount: String(p.amount),
      },
      'requested',
      0,
      'events',
    )
    delete d.events[r.id]
    r.id = attempt
    d.events[attempt] = r
  }
  return { ...fields, attempt }
}
export async function startDinar(fields: ReturnType<typeof intent>, lang: string) {
  const m = dinarMerchant(fields.method)
  check(m && fields.merchant === m.merchant && ['ar', 'en'].includes(lang))
  const result = z.strictObject({ attempt: ref, live: z.literal(true), url: z.string().url() }).parse(
    await request(
      m,
      'start',
      {
        ...fields,
        returnUrl: m.origin + '/' + lang + '/order/' + fields.order,
        notificationUrl: m.origin + '/api/v1/lyd/' + m.method,
        lang,
      },
      fields.attempt,
    ),
  )
  const target = new URL(result.url)
  check(
    result.attempt === fields.attempt &&
      target.origin === m.checkout &&
      !target.username &&
      !target.password,
  )
  return target.href
}
export async function verifyDinar(method: string, raw: string, time: string, signature: string) {
  const m = dinarMerchant(method)
  check(m && /^\d{13}$/.test(time) && Math.abs(Date.now() - Number(time)) <= 300000)
  signed('021/lyd/v1/event.' + time + '.' + raw, signature, m.hook)
  const e = settlement.parse(JSON.parse(raw))
  check(e.method === m.method && e.merchant === m.merchant)
  // Require an independent signed server response for the same transaction.
  const actual = settlement.parse(
    await request(
      m,
      'inquire',
      {
        tenant: '021',
        live: true,
        method,
        merchant: m.merchant,
        attempt: e.attempt,
        reference: e.reference,
        event: e.event,
      },
      e.event,
    ),
  )
  check(JSON.stringify(e) === JSON.stringify(actual))
  return (d: Data) => {
    const entry = d.events[e.attempt]
    check(
      dinarEnabled(d, method) &&
        entry?.kind === 'hosted request' &&
        entry.data.merchant === e.merchant &&
        entry.data.order === e.order &&
        entry.data.installment === e.installment &&
        entry.data.method === e.method &&
        +entry.data.amount === e.amount &&
        +entry.data.revision === e.revision,
    )
    const event = method + '-' + e.event,
      reference = method + '-' + e.reference
    const past = all(d.events).find((x) => x.data.event === event)
    if (past) {
      check(
        past.data.order === e.order &&
          past.data.installment === e.installment &&
          past.data.reference === reference &&
          past.state === e.status,
      )
      return
    }
    if (e.status === 'paid') {
      const previous = all(d.events).find((x) => x.state === 'paid' && x.data.reference === reference)
      if (previous) {
        check(previous.data.order === e.order && previous.data.installment === e.installment)
        return
      }
    }
    callback(d, { ...e, event, reference }, Date.now(), e.attempt)
  }
}
