import { mailEnabled, loginFor } from './customers.ts'
import { centerMailEnabled } from './transactional-mail.ts'
import { all, check, get, hash, type Data, type Row, type Dict } from './model.ts'
import { e, field, select, type Ctx } from './ui.ts'
const templates: Dict<[string, string]> = {
  notice: ['Order {order} · {state}', 'طلبك {order} · {state}'],
  restock: ['Back in stock · {sku}', 'توفر من جديد · {sku}'],
  price: ['The price changed · {sku}', 'تغيّر السعر · {sku}'],
  newsletter: ['New at 021 · {collection}', 'جديد 021 · {collection}'],
}
const channels = ['email', 'sms', 'whatsapp']
export function setTemplate(d: Data, b: Dict<string>) {
  check(Object.hasOwn(templates, b.key) && channels.includes(b.channel))
  for (const lang of ['en', 'ar']) {
    const value = b[lang]?.trim()
    check(
      value &&
        value.length <= 480 &&
        !/[<>]/.test(value) &&
        !/[{}]/.test(value.replace(/\{(order|state|sku|collection)\}/g, '')),
    )
    d.cfg['template-' + b.channel + '-' + b.key + '-' + lang] = value
  }
  return { key: b.key, channel: b.channel, en: b.en, ar: b.ar }
}
export function renderNotice(d: Data, r: Row, channel: string, lang: string) {
  check(channels.includes(channel) && ['ar', 'en'].includes(lang) && Object.hasOwn(templates, r.kind))
  const text =
    d.cfg['template-' + channel + '-' + r.kind + '-' + lang] || templates[r.kind][lang === 'ar' ? 1 : 0]
  const o = d.orders[r.data.order]
  const ar = lang === 'ar'
  const labels: Dict<[string, string]> = {
    received: ['Order received', 'استلمنا طلبك'],
    deposit: ['Deposit confirmed', 'تم تأكيد استلام العربون'],
    paid: ['Paid', 'تم الدفع'],
    cod: ['Order confirmed · Cash on delivery', 'تم تأكيد الطلب · الدفع عند الاستلام'],
    balance: ['Balance available for payment', 'يمكنك سداد المبلغ المتبقي الآن'],
    supplier: ['Product secured', 'أكّد المورّد توفر القطعة'],
    warehouse: ['Supplier processing', 'المورّد يجهّز القطعة'],
    inbound: ['In transit', 'في الطريق'],
    arrived: ['Arrived in Libya', 'وصلت إلى ليبيا'],
    packing: ['Preparing delivery', 'نجهّز طلبك للتوصيل'],
    courier: ['Out for delivery', 'مع المندوب'],
    delivered: ['Delivered', 'تم التوصيل'],
    'balance paid': ['Balance paid', 'تم سداد المبلغ المتبقي'],
    'payment received': ['Payment received', 'تم استلام الدفعة'],
    'payment rejected': ['Payment declined', 'تعذّر اعتماد الدفعة'],
    'receipt review': ['Receipt received for review', 'استلمنا الإيصال وهو قيد المراجعة'],
    'shipping adjusted': ['Delivery details updated', 'تم تحديث تفاصيل التوصيل'],
    'partial cancellation': ['Part of your order was cancelled', 'تم إلغاء جزء من طلبك'],
    delay: ['Delivery delayed', 'تأخر موعد التوصيل'],
    returned: ['Return received', 'استلمنا المرتجع'],
    cancelled: ['Order cancelled', 'تم إلغاء الطلب'],
    expired: ['Reservation expired', 'انتهت مهلة الحجز'],
    settled: ['Payment settled', 'تمت تسوية الدفعة'],
  }
  const eta =
    o && r.kind === 'notice' && o.status === 'confirmed'
      ? o.parcels
          .map((p, i) => {
            if (['cancelled', 'delivered', 'returned'].includes(p.stage)) return ''
            const supplier = o.parcelDays[i] - o.route.days
            return (
              (ar ? 'الشحنة ' : 'Shipment ') +
              (i + 1) +
              ' · ' +
              (supplier
                ? supplier +
                  (ar ? ' توريد + ' : ' supplier + ') +
                  o.route.days +
                  (ar ? ' توصيل · ' : ' local · ')
                : '') +
              (o.parcelDays[i] === 0
                ? ar
                  ? 'توصيل في نفس اليوم'
                  : 'Same-day delivery'
                : o.parcelDays[i] + (ar ? ' يوم' : o.parcelDays[i] === 1 ? ' day' : ' days')) +
              (!p.eta
                ? ar
                  ? ' من تأكيد المورّد'
                  : ' from supplier confirmation'
                : ' · ' + new Date(p.eta).toLocaleDateString(lang, { timeZone: 'Africa/Tripoli' }))
            )
          })
          .filter(Boolean)
          .join(' / ')
      : ''
  return (
    text.replace(/\{(order|state|sku|collection)\}/g, (_, k) =>
      k === 'state' ? labels[r.data.state]?.[ar ? 1 : 0] || r.data.state || '' : r.data[k] || '',
    ) + (eta ? ' · ' + eta : '')
  )
}
// Only new transactional events can enter the automatic queue. A later sign-in
// or email change must never backfill old updates to a different address.
export function bindOrderEmail(d: Data, r: Row) {
  const order = d.orders[r.data.order]
  if (
    d.cfg.authority !== 'center' ||
    order?.channel !== 'online' ||
    order.owner !== r.owner ||
    r.data.state === 'settled'
  )
    return
  // COD checkout can create received and confirmed together. Keep the in-app
  // timeline intact but only mail the latest unsent update for this order.
  for (const prior of all(d.jobs)) {
    if (prior.data.mailTarget && prior.data.order === order.id && prior.state !== 'accepted')
      prior.data.superseded = 'yes'
  }
  const buyer = d.profiles[r.owner]
  if (!buyer?.member || (buyer.channel || 'email') !== 'email') return
  const address = loginFor(d, r.owner)?.data.email
  if (address) r.data.mailTarget = hash(r.id + '\n' + address)
}
export function eligibleNotice(d: Data, r: Row) {
  const p = get(d, r.owner)
  return (r.kind === 'notice' || p.consent) && Object.hasOwn(templates, r.kind)
}
// A provider must acknowledge the existing job ID. An absent provider never counts as delivery.
export function prepareNotice(d: Data, r: Row) {
  if (!eligibleNotice(d, r)) {
    r.state = 'suppressed'
    return
  }
  const channel = get(d, r.owner).channel || 'email'
  r.data.channel = channel
  r.data.en = renderNotice(d, r, channel, 'en')
  r.data.ar = renderNotice(d, r, channel, 'ar')
  r.data.attempt ||= '0'
  r.state = 'draft'
}
export function noticePanel(
  c: Ctx,
  action: (op: string, key: string, fields: string, label: string) => string,
) {
  const { d, t } = c
  const mail = mailEnabled() && process.env.CV021_MODE === 'live' && d.cfg.authority === 'center'
  return (
    '<p>' +
    (mail && centerMailEnabled()
      ? t(
          'Order updates go automatically to verified email addresses.',
          'تُرسل تحديثات الطلبات تلقائيًا إلى عناوين البريد المؤكدة.',
        )
      : mail
        ? t('Email requires a verified address and approval.', 'الإرسال يحتاج بريد مؤكّد واعتماد.')
        : t('Drafts only. External sending is disabled.', 'مسودات بس. الإرسال الخارجي مقفول.')) +
    '</p>' +
    Object.entries(templates)
      .map(([key, copy]) =>
        channels
          .map((channel) =>
            action(
              'template',
              key,
              select('channel', t('Channel', 'القناة'), [channel]) +
                field('en', 'English', d.cfg['template-' + channel + '-' + key + '-en'] || copy[0]) +
                field('ar', 'العربية', d.cfg['template-' + channel + '-' + key + '-ar'] || copy[1]),
              channel + ' · ' + key,
            ),
          )
          .join(''),
      )
      .join('') +
    all(d.jobs)
      .filter(
        (x) => !x.data.superseded && ['draft', 'sending'].includes(x.state) && eligibleNotice(d, x),
      )
      .slice(-20)
      .map(
        (x) =>
          '<p>' +
          e(x.data.channel) +
          ' · ' +
          e(renderNotice(d, x, get(d, x.owner).channel || 'email', c.lang)) +
          '</p>' +
          (mail &&
          x.kind === 'notice' &&
          x.data.channel === 'email' &&
          (d.profiles[x.owner]?.channel || 'email') === 'email' &&
          loginFor(d, x.owner)?.data.email
            ? action('dispatchNotice', x.id, '', t('Send order update', 'إرسال تحديث الطلب'))
            : ''),
      )
      .join('')
  )
}
