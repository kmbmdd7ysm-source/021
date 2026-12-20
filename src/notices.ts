import { all, check, get, type Data, type Row, type Dict } from './model.ts'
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
  return text.replace(/\{(order|state|sku|collection)\}/g, (_, k) => r.data[k] || '')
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
  return (
    '<p>' +
    t('Drafts only. External sending is disabled.', 'مسودات بس. الإرسال الخارجي مقفول.') +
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
      .filter((x) => x.state === 'draft' && eligibleNotice(d, x))
      .slice(-20)
      .map(
        (x) =>
          '<p>' +
          e(x.data.channel) +
          ' · ' +
          e(renderNotice(d, x, get(d, x.owner).channel || 'email', c.lang)) +
          '</p>',
      )
      .join('')
  )
}
