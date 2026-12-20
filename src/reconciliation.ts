import { all, check, row, type Data, type Dict, type Order } from './model.ts'
import { post, settle } from './commerce.ts'

export function openStatement(d: Data, o: Order) {
  const matches = all(d.rows).filter((x) => x.kind === 'statement' && x.data.order === o.id)
  const amount = (kind: string) =>
    matches.filter((x) => x.data.kind === kind).reduce((s, x) => s + Number(x.data.amount), 0)
  const activity = all(d.posts).filter((p) => p.ref === o.id && p.currency === o.currency)
  const processor = activity.reduce(
    (s, p) => s + (Number(p.debit === 'Processor') - Number(p.credit === 'Processor')) * p.amount,
    0,
  )
  return {
    currency: o.currency,
    processor,
    bankToMatch:
      (o.installments
        ? o.installments
            .filter((p) => p.method === 'bank' && p.status === 'paid')
            .reduce((n, p) => n + p.amount, 0)
        : o.method === 'bank'
          ? o.paid
          : 0) - amount('bank'),
    codToCollect: o.installments
      ? o.installments
          .filter(
            (p) => p.method === 'cod' && p.when === 'delivery' && p.status === 'paid' && !p.settlement,
          )
          .reduce((n, p) => n + p.amount, 0)
      : o.method === 'cod' && o.status === 'complete' && !o.paid
        ? o.total
        : 0,
    chargebacks: amount('chargeback'),
    refunds: o.refunded,
    matched: matches.length,
  }
}
export function reconcile(d: Data, o: Order, b: Dict<string>, staff: string) {
  check(o && b.currency === o.currency && /^[a-zA-Z0-9_-]{5,70}$/.test(b.reference))
  check(!all(d.rows).some((x) => x.kind === 'statement' && x.data.reference === b.reference))
  const n = Number(b.amount),
    fee = Number(b.fee)
  check(Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(fee) && fee >= 0 && fee < n)
  const summary = openStatement(d, o)
  const entry = (dr: string, cr: string, value: number) => post(d, o.id, dr, cr, value, o.currency, o.fx)
  switch (b.kind) {
    case 'card':
      check(n <= summary.processor)
      entry('Bank', 'Processor', n - fee)
      entry('Fees', 'Processor', fee)
      break
    case 'bank':
      check(n === summary.bankToMatch)
      entry('Fees', 'Bank', fee)
      break
    case 'cod':
      if (o.installments) {
        const parts = o.installments.filter(
          (p) =>
            p.method === 'cod' &&
            p.when === 'delivery' &&
            p.status === 'paid' &&
            !p.settlement &&
            (!b.installment || p.id === b.installment),
        )
        check(staff && n === parts.reduce((a, p) => a + p.amount, 0))
        for (const p of parts) p.settlement = b.reference
        entry('Bank', 'Carrier cash', n - fee)
        entry('Fees', 'Carrier cash', fee)
      } else {
        check(n === summary.codToCollect)
        settle(d, o, fee)
      }
      break
    case 'refund':
      check(!fee && n <= -summary.processor)
      entry('Processor', 'Bank', n)
      break
    case 'chargeback':
      check(
        o.status === 'complete' &&
          (o.installments
            ? n + summary.chargebacks <=
              o.installments
                .filter((p) => p.status === 'paid' && ['card', 'local'].includes(p.method))
                .reduce((a, p) => a + p.amount - p.refunds.reduce((s, x) => s + x.amount, 0), 0)
            : !['bank', 'cod', 'credit'].includes(o.method)) &&
          n <= o.paid - o.refunded - summary.chargebacks,
      )
      entry('Chargeback', 'Bank', n)
      entry('Fees', 'Bank', fee)
      for (const r of all(d.rows))
        if (r.kind === 'attribution' && r.data.order === o.id) r.state = 'reversed'
      break
    default:
      check(false)
  }
  return row(
    d,
    'statement',
    staff,
    {
      reference: b.reference,
      order: o.id,
      currency: o.currency,
      amount: String(n),
      fee: String(fee),
      kind: b.kind,
    },
    'matched',
  )
}
