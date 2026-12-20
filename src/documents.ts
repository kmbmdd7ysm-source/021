import { outstanding } from './payments.ts'
import { all, check, type Order } from './model.ts'
import { e, type Ctx } from './ui.ts'
import { allow } from './operations.ts'
export function purchaseDoc(c: Ctx, order: string) {
  const { d, t } = c
  const po = d.rows[order]
  check(allow(c.role, 'receive') && po?.kind === 'PO')
  const lots = all(d.rows).filter((x) => x.kind === 'lot' && x.data.ref === order)
  const data = lots
    .map((x) => {
      const { purchase, freight, customs, handling, received } = x.data
      const confirmed = [purchase, freight, customs, handling].every((v) => v !== undefined)
      return (
        '<p>' +
        e(x.id) +
        ' · ' +
        e(received || '—') +
        '</p>' +
        (x.data.invoice
          ? '<p>' +
            e(x.data.invoice) +
            ' · ' +
            c.money(+x.data.original, x.data.currency === 'USD' ? 'USD' : 'LYD') +
            ' · ' +
            t('FX', 'الصرف') +
            ' ' +
            c.money(+x.data.fx) +
            ' · ' +
            e(x.data.place) +
            '</p>'
          : '') +
        (confirmed
          ? '<dl>' +
            [
              t('Acquisition', 'الشراء'),
              t('Freight', 'النقل'),
              t('Customs', 'الجمارك'),
              t('Handling', 'المناولة'),
              t('Landed', 'التكلفة الكلية'),
            ]
              .map(
                (label, i) =>
                  '<div class="between"><dt>' +
                  label +
                  '</dt><dd>' +
                  c.money(
                    [
                      +purchase,
                      +freight,
                      +customs,
                      +handling,
                      +purchase + +freight + +customs + +handling,
                    ][i],
                  ) +
                  '</dd></div>',
              )
              .join('') +
            '</dl>'
          : t('See original journal', 'راجع القيود الأصلية'))
      )
    })
    .join('')
  return (
    '<section class="paper"><h2>' +
    t('Purchase order', 'أمر شراء') +
    ' · ' +
    e(order) +
    '</h2><p>' +
    t('Supplier', 'المورّد') +
    ' ' +
    e(po.data.supplier) +
    ' · ' +
    e(po.data.sku) +
    ' × ' +
    e(po.data.qty) +
    ' · ' +
    t('Remaining', 'المتبقي') +
    ' ' +
    e(po.data.left) +
    '</p>' +
    data +
    '<button data-print>' +
    t('Print purchase record', 'طباعة مستند الشراء') +
    '</button></section>'
  )
}
export function documents(c: Ctx, o: Order) {
  const { t, d, money, lang } = c
  check(c.u === o.owner || allow(c.role, 'settle') || allow(c.role, 'ship'))
  const price = (x: number) => money(x, o.currency)
  const list = all(d.posts)
    .filter((x) => x.ref === o.id)
    .sort((a, b) => a.doc.localeCompare(b.doc))
  const events = list
    .map((x) => {
      const kind =
        x.credit === 'Store credit'
          ? t('Store credit', 'رصيد المتجر')
          : x.credit === 'Refund payable'
            ? t('Credit note', 'إشعار دائن')
            : x.debit === 'Refund payable'
              ? t('Refund receipt', 'إيصال استرداد')
              : (x.credit === 'Advances' && !['Discounts', 'COD receivable'].includes(x.debit)) ||
                  (x.credit === 'COD receivable' && x.debit === 'Carrier cash')
                ? t('Payment receipt', 'إيصال دفع')
                : x.credit === 'COD receivable' && x.debit === 'Bank'
                  ? t('Cash settlement', 'تسوية نقدية')
                  : ''
      if (!kind) return ''
      return (
        '<p>' +
        kind +
        ' · ' +
        e(x.doc) +
        ' · ' +
        new Date(x.at).toLocaleDateString(lang) +
        ' · ' +
        price(x.amount) +
        '</p>'
      )
    })
    .join('')
  const confirmed = ['confirmed', 'complete'].includes(o.status)
  return (
    '<section class="paper"><h2>' +
    (confirmed ? t('Invoice', 'فاتورة') : t('Order statement', 'كشف الطلب')) +
    ' · <bdi>' +
    e(o.id) +
    '</bdi></h2><p>' +
    new Date(o.at).toLocaleDateString(lang) +
    ' · ' +
    e(o.currency) +
    ' · FX ' +
    o.fx +
    '</p>' +
    o.lines
      .map(
        (l) =>
          '<p>' +
          e(l.sku) +
          ' × ' +
          l.qty +
          ' · ' +
          price(l.price * l.qty) +
          ' · ' +
          e(l.phase) +
          '</p>',
      )
      .join('') +
    '<p>' +
    t('Net items', 'صافي القطع') +
    ' ' +
    price(
      o.lines.filter((l) => l.phase !== 'cancelled' && !l.undelivered).reduce((s, l) => s + l.refund, 0),
    ) +
    ' · ' +
    t('Shipping', 'الشحن') +
    ' ' +
    price(o.shipping) +
    ' · ' +
    t('Tax', 'ضريبة') +
    ' ' +
    price(o.tax) +
    ' · ' +
    t('Wrap', 'التغليف') +
    ' ' +
    price(o.pack) +
    '</p>' +
    '<b>' +
    t('Order total', 'إجمالي الطلب') +
    ' ' +
    price(o.total) +
    '</b>' +
    events +
    '<p>' +
    t('Outstanding', 'الباقي') +
    ' ' +
    price(outstanding(o)) +
    ' · ' +
    t('Credits issued', 'ائتمانات صادرة') +
    ' ' +
    price(o.refunded) +
    '</p><button data-print>' +
    t('Print documents', 'طباعة المستندات') +
    '</button></section>'
  )
}
