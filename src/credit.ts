import { all, check, get, row, type Data, type Order, type Currency } from './model.ts'
import { post } from './commerce.ts'
import { tick, type Ctx } from './ui.ts'
export function wallet(d: Data, u: string, currency: Currency) {
  return all(d.rows)
    .filter((r) => r.owner === u && r.kind === 'store credit' && r.data.currency === currency)
    .reduce((n, r) => n + Number(r.data.amount), 0)
}
export function storeCredit(d: Data, o: Order, amount: number) {
  check(
    get(d, o.owner).member &&
      Number.isSafeInteger(amount) &&
      amount !== 0 &&
      wallet(d, o.owner, o.currency) + amount >= 0,
  )
  const entry =
    amount > 0
      ? post(d, o.id, 'Refund payable', 'Store credit', amount, o.currency, o.fx)
      : post(d, o.id, 'Store credit', 'Advances', -amount, o.currency, o.fx)
  row(
    d,
    'store credit',
    o.owner,
    { amount: String(amount), currency: o.currency, order: o.id, posting: entry!.id },
    amount > 0 ? 'issued' : 'redeemed',
  )
}
export function elect(d: Data, u: string, key: string) {
  const task = d.jobs[key]
  check(
    task?.owner === u &&
      task.kind === 'refund' &&
      task.state === 'queued' &&
      !task.data.exception &&
      !task.data.external &&
      task.data.attempt === '0',
  )
  const o = d.orders[task.data.order]
  check(
    o.owner === u &&
      ['bank', 'cod'].includes(task.data.method || o.method) &&
      Number(task.data.amount) > 0,
  )
  storeCredit(d, o, Number(task.data.amount))
  task.data.destination = 'store credit'
  task.state = 'done'
  if (!all(d.jobs).some((x) => x.kind === 'refund' && x.data.order === o.id && x.state !== 'done'))
    o.pay = o.status === 'confirmed' ? (o.paid - o.refunded < o.total ? 'deposit' : 'paid') : 'refunded'
}
export function balances({ d, p, t, u, money }: Ctx) {
  if (!p.member) return ''
  const rows = (['LYD', 'USD'] as const)
    .map((cur) => {
      const n = wallet(d, u, cur)
      return n ? t('Store credit', 'رصيد المتجر') + ' · ' + money(n, cur) : ''
    })
    .filter(Boolean)
  return rows.length ? '<p>' + rows.join(' / ') + '</p>' : ''
}
export function choice(c: Ctx, o: Order) {
  const { t, d, p, u, form, money } = c
  if (o.owner !== u || !p.member) return ''
  return all(d.jobs)
    .filter(
      (j) =>
        j.owner === u &&
        j.kind === 'refund' &&
        ['bank', 'cod'].includes(j.data.method || o.method) &&
        j.state === 'queued' &&
        j.data.order === o.id &&
        !j.data.exception &&
        j.data.attempt === '0',
    )
    .map((j) =>
      form(
        'credit',
        tick(
          'consent',
          t(
            'I choose non-transferable store credit for full orders in this currency. This replaces the pending cash refund.',
            'أختار رصيداً شخصياً في المتجر بقيمة المبلغ كاملاً وبالعملة نفسها بدلاً من استرداده نقداً.',
          ),
          false,
          true,
        ),
        { key: j.id },
        t('Accept store credit', 'اقبل رصيد المتجر') + ' · ' + money(+j.data.amount, o.currency),
      ),
    )
    .join('')
}
