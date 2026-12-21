import { check, hash, all, type Data, type Order, type Row } from './model.ts'
import { callback, signed, job } from './commerce.ts'
import { liveMerchant } from './merchant.ts'
import { z } from 'zod'
type Config = { live?: boolean; key: string; webhook: string; origin: string }
export function testAccount(): Config | undefined {
  const {
    CV021_STRIPE_TEST_KEY: key,
    CV021_STRIPE_WEBHOOK: webhook,
    CV021_PAYMENT_ORIGIN: origin,
  } = process.env
  if (!key && !webhook && !origin) return
  check(
    key &&
      key.startsWith('sk_test_') &&
      webhook &&
      webhook.startsWith('whsec_') &&
      webhook.length > 32 &&
      origin &&
      /^https:\/\/[\w.-]+$/.test(origin),
  )
  return { key, webhook, origin }
}
export const stripeAccount = () => liveMerchant() || testAccount()
export const hostedPayment = (o: Order) =>
  !!stripeAccount() && o.currency === 'USD' && ['card', 'apple', 'google'].includes(o.method)
const session = z.object({
  id: z.string(),
  livemode: z.boolean(),
  payment_status: z.string(),
  status: z.string(),
  mode: z.literal('payment'),
  currency: z.literal('usd'),
  amount_total: z.number().int().positive(),
  client_reference_id: z.string(),
  payment_intent: z.string().nullable(),
  metadata: z.object({ order: z.string(), attempt: z.string() }),
  url: z.string().nullable(),
})
const event = z.object({
  livemode: z.boolean(),
  id: z.string().startsWith('evt_'),
  type: z.string(),
  data: z.object({ object: z.object({ id: z.string() }) }),
})
export function stripe(config: Config, send = fetch) {
  const live = config.live === true
  const prefix = live ? 'cs_live_' : 'cs_test_'
  check(config.key.startsWith(live ? 'sk_live_' : 'sk_test_') && config.webhook.startsWith('whsec_'))
  const api = async (path: string, params?: Record<string, string>, key = '') => {
    const r = await send('https://api.stripe.com/v1/' + path, {
      method: params ? 'POST' : 'GET',
      headers: {
        authorization: 'Bearer ' + config.key,
        ...(params
          ? { 'Idempotency-Key': 'cv021-' + key, 'Content-Type': 'application/x-www-form-urlencoded' }
          : {}),
      },
      body: params ? new URLSearchParams(params) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
    })
    check(r.ok, 'Provider unavailable / مزود الدفع غير متاح')
    return r.json()
  }
  return {
    async start(o: Order, lang: string) {
      check(
        o.currency === 'USD' &&
          ['card', 'apple', 'google'].includes(o.method) &&
          ['en', 'ar'].includes(lang) &&
          ((o.status === 'holding' && o.expires > Date.now()) ||
            (o.status === 'confirmed' && o.pay === 'deposit')),
      )
      const amount = o.status === 'holding' ? o.due : o.total - o.paid
      const attempt = hash([o.id, o.paid, amount].join(':'))
      const url = config.origin + '/' + lang + '/order/' + o.id
      const value = session.parse(
        await api(
          'checkout/sessions',
          {
            mode: 'payment',
            'line_items[0][price_data][currency]': 'usd',
            'line_items[0][price_data][product_data][name]': '021 · ' + o.id,
            'line_items[0][price_data][unit_amount]': String(amount),
            'line_items[0][quantity]': '1',
            'payment_method_types[0]': 'card',
            client_reference_id: o.id,
            'metadata[order]': o.id,
            'metadata[attempt]': attempt,
            success_url: url,
            cancel_url: url,
          },
          attempt,
        ),
      )
      check(
        value.livemode === live &&
          value.id.startsWith(prefix) &&
          value.amount_total === amount &&
          value.client_reference_id === o.id &&
          (!live || (value.metadata.order === o.id && value.metadata.attempt === attempt)) &&
          value.url &&
          new URL(value.url).origin === 'https://checkout.stripe.com',
      )
      return value.url
    },
    async verify(raw: string, signature: string, now = Date.now()) {
      const fields = signature.split(','),
        t = fields.find((x) => x.startsWith('t='))?.slice(2)
      check(
        t &&
          /^\d+$/.test(t) &&
          Math.abs(now - Number(t) * 1000) <= 300000 &&
          fields.some((x) => {
            if (!x.startsWith('v1=')) return false
            try {
              signed(t + '.' + raw, x.slice(3), config.webhook)
              return true
            } catch {
              return false
            }
          }),
      )
      const ev = event.parse(JSON.parse(raw))
      check(ev.livemode === live)
      if (
        ![
          'checkout.session.completed',
          'checkout.session.async_payment_succeeded',
          'checkout.session.expired',
        ].includes(ev.type)
      )
        return
      const key = ev.data.object.id
      check(key.startsWith(prefix) && /^cs_(test|live)_\w+$/.test(key))
      const s = session.parse(await api('checkout/sessions/' + key))
      check(s.livemode === live && s.id === key && s.metadata.order === s.client_reference_id)
      if (s.status !== 'complete' || s.payment_status !== 'paid') return
      const ref = s.payment_intent
      check(ref && /^pi_\w+$/.test(ref))
      return (d: Data) => {
        const o = d.orders[s.client_reference_id]
        check(o && ['card', 'apple', 'google'].includes(o.method) && o.currency === 'USD')
        check([0, o.due].some((n) => s.metadata.attempt === hash([o.id, n, s.amount_total].join(':'))))
        if (live)
          check(d.cfg.authority === 'center' && d.cfg.usdCheckout === 'stripe-v1' && o.method === 'card')
        callback(d, {
          order: o.id,
          event: ev.id,
          reference: ref,
          status: 'paid',
          currency: 'USD',
          amount: s.amount_total,
        })
      }
    },
    async refund(r: Row, ref: string) {
      check(r.kind === 'refund' && r.state === 'queued' && +r.data.amount > 0 && /^pi_\w+$/.test(ref))
      const result = z
        .object({
          id: z.string().startsWith('re_'),
          status: z.string(),
          currency: z.literal('usd'),
          amount: z.number().int(),
          payment_intent: z.literal(ref),
        })
        .parse(
          await api(
            'refunds',
            { payment_intent: ref, amount: r.data.amount, 'metadata[order]': r.data.order },
            hash(r.id),
          ),
        )
      check(result.status === 'succeeded' && String(result.amount) === r.data.amount)
      return (d: Data) => {
        const current = d.jobs[r.id]
        if (current?.state === 'done' && current.data.external === result.id) return
        check(
          current?.state === 'queued' &&
            current.data.order === r.data.order &&
            current.data.amount === r.data.amount &&
            all(d.events).some(
              (e) => e.state === 'paid' && e.data.reference === ref && e.data.order === r.data.order,
            ),
        )
        current.data.external = result.id
        job(d, r.id, true)
      }
    },
  }
}
