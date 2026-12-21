import {
  all,
  roundedRatio,
  check,
  day,
  own,
  row,
  type Data,
  type Order,
  type Route,
  type Dict,
} from './model.ts'
import { e, field, fold, select, type Ctx } from './ui.ts'
import { failParcel } from './returns.ts'
import { post } from './commerce.ts'
export const served = (route: Route | undefined, sku: string) =>
  !!route?.active && !route.exclude?.includes(sku)
export function book(d: Data, user: string, city: string, address: string, phone: string) {
  const list = all(d.rows).filter((r) => r.owner === user && r.kind === 'delivery address')
  if (list.some((r) => r.data.city === city && r.data.address === address && r.data.phone === phone))
    return
  check(list.length < 12, 'Remove an old address first / احذف عنواناً سابقاً أولاً')
  row(d, 'delivery address', user, { city, address, phone }, 'saved')
}
export function addressPanel(c: Ctx, city: string) {
  const { q, d, u, t, form, p } = c
  const rows = all(d.rows).filter(
    (r) => r.owner === u && r.kind === 'delivery address' && r.data.city === city,
  )
  const r = q.addressId ? own(d.rows[q.addressId], u) : null
  check(!r || rows.includes(r))
  const current = r?.data || p
  const params = { ...q }
  delete params.addressId
  const list = rows.length
    ? fold(
        t('Saved addresses', 'عناويني'),
        rows
          .map(
            (x) =>
              '<div class="row">' +
              c.a(
                'checkout?' + new URLSearchParams({ ...params, addressId: x.id }),
                e(x.data.address),
                'chip',
              ) +
              form('forget-address', '', { key: x.id }, t('Delete', 'مسح'), 'chip') +
              '</div>',
          )
          .join(''),
      )
    : ''
  return { list, address: current.address, phone: current.phone }
}
export function parcelEvent(d: Data, o: Order, b: Dict<string>, staff: string) {
  const p = o?.parcels[+b.n]
  check(
    p &&
      o.status === 'confirmed' &&
      ['tracking', 'failed', 'retry', 'returning', 'returned'].includes(b.event),
  )
  check(b.reference?.length >= 4 && /^[\w.-]{4,70}$/.test(b.reference))
  if (b.event === 'tracking') {
    check(
      ['packing', 'courier'].includes(p.stage) &&
        !p.tracking &&
        !all(d.orders).some((x) => x.parcels.some((y) => y.tracking === b.reference)),
    )
    p.tracking = b.reference
  } else {
    check(p.stage === 'courier')
    const states: Dict<string[]> = {
      active: ['failed'],
      failed: ['retry', 'returning'],
      returning: ['returned'],
    }
    check(states[p.exception || 'active']?.includes(b.event))
    p.exception = b.event === 'retry' ? '' : b.event
    if (b.event === 'retry') {
      check(+b.days >= 1 && +b.days <= 60 && Number.isInteger(+b.days))
      p.eta = Date.now() + Number(b.days) * day
    }
    if (b.event === 'returned') {
      const lines = o.lines.filter((x) => x.parcel === +b.n && x.phase === 'allocated')
      check(lines.length)
      failParcel(d, o, lines, +b.n, staff, b.reference)
    }
  }
  p.history.push({ at: Date.now(), stage: b.event, note: b.reference })
  row(
    d,
    'parcel event',
    staff,
    { order: o.id, parcel: b.n, reference: b.reference },
    b.event,
    0,
    'events',
  )
}
export function deliveryForm(c: Ctx) {
  const { t } = c
  return (
    field('n', t('Parcel index from 0', 'رقم الشحنة من صفر'), '0', 'number', 'min="0" required') +
    select('event', t('Event', 'الحركة'), {
      tracking: t('Tracking number', 'رقم التتبع'),
      failed: t('Delivery failed', 'تعذّر التسليم'),
      retry: t('Reattempt', 'إعادة المحاولة'),
      returning: t('Return in progress', 'راجع للمخزن'),
      returned: t('Warehouse received', 'استلام المخزن'),
    }) +
    field('reference', t('Public carrier reference', 'مرجع الناقل الظاهر للزبون')) +
    field('days', t('New ETA in days for retry', 'أيام إعادة المحاولة'), '1', 'number')
  )
}
export function payLiability(d: Data, b: Dict<string>, staff: string) {
  const liability = d.posts[b.key]
  check(
    liability &&
      liability.debit !== 'Partner receivable' &&
      ['Supplier payable', 'Freight payable', 'Carrier payable', 'Partner payable'].includes(
        liability.credit,
      ),
  )
  check(
    !all(d.posts).some((p) => p.reverses === b.key) &&
      !all(d.rows).some(
        (r) => r.kind === 'remittance' && (r.data.item === b.key || r.data.reference === b.reference),
      ),
  )
  check(
    /^[a-zA-Z0-9_-]{5,70}$/.test(b.reference) &&
      Number.isSafeInteger(+b.fx) &&
      +b.fx >= 1 &&
      +b.fx <= 50000,
  )
  const paid = post(
    d,
    liability.ref,
    liability.credit,
    'Bank',
    liability.amount,
    liability.currency,
    liability.fx,
  )
  if (liability.currency === 'USD') {
    const diff =
      roundedRatio(liability.amount, +b.fx, 100) - roundedRatio(liability.amount, liability.fx, 100)
    post(d, liability.ref, diff > 0 ? 'FX' : 'Bank', diff > 0 ? 'Bank' : 'FX', Math.abs(diff))
  }
  return row(
    d,
    'remittance',
    staff,
    { item: b.key, reference: b.reference, fx: b.fx, posting: paid!.id },
    'paid',
  )
}
