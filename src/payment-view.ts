import { all, check, day, type Order, type Quote, type Route, type Dict } from './model.ts'
import {
  alternatives,
  needsDetails,
  depositRate,
  options,
  outstanding,
  payable,
  schedules,
  unpaid,
  validLibyanIban,
} from './payments.ts'
import { days, e, field, fold, icon, select, type Ctx } from './ui.ts'
import { canHost, dinarEnabled } from './merchant.ts'
import { wallet } from './credit.ts'
import { documents } from './documents.ts'

export function estimate(c: Ctx, r: Route, pre: boolean) {
  const { t, d, lang } = c,
    n = r.days + (pre ? +d.cfg.days : 0)
  const result = days(c, n)
  const start =
    d.cfg.start === 'supplier'
      ? t('from supplier confirmation', 'من تأكيد المورّد')
      : t('from payment confirmation', 'من تأكيد الدفع')
  const date = new Date(Date.now() + day * n).toLocaleDateString(lang, {
    day: 'numeric',
    month: 'long',
    timeZone: 'Africa/Tripoli',
  })
  return (
    (pre
      ? r.days
        ? d.cfg.days +
          t(' supplier days + ', ' يوماً للتوريد + ') +
          r.days +
          t(' local · ', ' للتوصيل · ')
        : t('Delivery on arrival · ', 'التوصيل يوم وصول المنتج · ')
      : '') +
    result +
    (pre ? ' ' + start : '') +
    ' · ' +
    date
  )
}
export function methodName({ t }: Ctx, m: string, cashNow = false) {
  const labels: Dict<string> = {
    card: 'Visa / Mastercard',
    jawwal: t('Jawwal Libya', 'جوال ليبيا'),
    local: t('Libyan bank card', 'بطاقة مصرفية ليبية'),
    bank: t('Bank transfer', 'حوالة مصرفية'),
    cod: cashNow ? t('Cash deposit', 'عربون نقدي') : t('Cash on delivery', 'الدفع عند الاستلام'),
    credit: t('Store credit', 'رصيد المتجر'),
    apple: 'Apple Pay',
    google: 'Google Pay',
  }
  return labels[m] || ''
}
export function paymentFields(c: Ctx, r: Route, pre: boolean, mixed: boolean) {
  const { d, t, p, q, u } = c,
    local = r.currency === 'LYD',
    rate = depositRate(d),
    rules = schedules(d)
  const credit = p.member && wallet(d, u, r.currency) > 0
  const first = local
    ? options(d, r, pre ? 'initial' : 'ready')
    : ['card', 'apple', 'google'].filter(
        (m) => (d.cfg.authority !== 'center' || canHost(d, m)) && d.cfg.methods.split(',').includes(m),
      )
  const second = options(d, r, 'balance'),
    stock = options(d, r, 'ready')
  const canSplit = pre && local && rules.split && first.length && second.length
  const choices =
    pre && local ? [...(rules.full ? ['full'] : []), ...(canSplit ? ['split'] : [])] : ['full']
  if (q.wrap === 'gift')
    for (const m of ['cod', ...(d.cfg.authority === 'center' ? ['local', 'jawwal'] : [])])
      if (first.includes(m)) first.splice(first.indexOf(m), 1)
  if (!choices.length || (!first.length && !credit)) return ''
  if (!choices.includes(q.schedule)) q.schedule = choices.at(-1)!
  const split = q.schedule === 'split'
  if (credit && !split) first.push('credit')
  if (!first.length) return ''
  if (!first.includes(q.method))
    q.method = d.cfg.bankFlow === 'request' && first.includes('cod') ? 'cod' : first[0]
  if (!second.includes(q.second)) q.second = second.includes('cod') ? 'cod' : second[0]
  if (!stock.includes(q.readyMethod))
    q.readyMethod =
      split && stock.includes('cod') ? 'cod' : stock.includes(q.method) ? q.method : stock[0]
  const radio = (name: string, title: string, values: string[], initial = false) =>
    `<fieldset class="methodGroup ${name}"><legend>${title}</legend><div>${values
      .map((value) => {
        const label =
          name === 'schedule'
            ? value === 'full'
              ? t('Pay in full', 'الدفع بالكامل')
              : t(
                  'Pay ' + rate + '% now and the rest on arrival',
                  'ادفع ' + rate + '% الآن والباقي عند الاستلام',
                )
            : value === 'cod' && initial && !split
              ? t('Cash before confirmation', 'الدفع نقداً قبل تأكيد الطلب')
              : methodName(c, value, initial)
        return `<label><input type="radio" name="${name}" value="${value}" ${q[name] === value ? 'checked' : ''}><span>${label}</span></label>`
      })
      .join('')}</div></fieldset>`
  let body = pre && local ? radio('schedule', t('Payment schedule', 'جدول الدفع'), choices) : ''
  body += radio(
    'method',
    split
      ? t('First payment', 'الدفعة الأولى')
      : pre
        ? t('Pre-order payment', 'دفع الحجز')
        : t('Pay with', 'طريقة الدفع'),
    first,
    pre,
  )
  const hint = (text: string) => '<small class="payHint">' + text + '</small>'
  if (pre && local && q.method === 'cod')
    body += hint(
      d.cfg.authority === 'demo'
        ? t(
            'Preview only. A staff member must verify collection before confirmation.',
            'للمعاينة فقط. يتأكد الحجز بعد التحقق من استلام المبلغ نقداً.',
          )
        : e(d.cfg.cashInstructions) +
            ' · ' +
            t('Confirmed after staff verification.', 'يتأكد الحجز بعد تحقق الموظف من استلام المبلغ.'),
    )
  if (pre && local && !first.includes('cod'))
    body += hint(
      t(
        'Upfront cash requires an approved collection point or courier here.',
        'يتطلب الدفع النقدي المسبق نقطة تحصيل أو مندوباً معتمداً في منطقتك.',
      ),
    )
  if (split) body += radio('second', t('Balance on arrival', 'المتبقي عند وصول الطلب'), second)
  if (split && q.second !== 'cod')
    body += hint(
      d.cfg.balanceWindow === 'packing'
        ? t(
            'Pay the balance from My payments once packing starts.',
            'سدّد المتبقي من «مدفوعاتي» عند بدء تجهيز الشحنة.',
          )
        : t(
            'Pay the balance from My payments when your cap arrives in Libya.',
            'سدّد المتبقي من «مدفوعاتي» عند وصول القبعة إلى ليبيا.',
          ),
    )
  if (local && mixed && q.method !== 'credit')
    body += radio('readyMethod', t('Ready items', 'القطع الجاهزة'), stock)
  if (
    local &&
    ((split && !second.includes('cod')) ||
      ((!pre || mixed) && !stock.includes('cod')) ||
      q.wrap === 'gift')
  )
    body += hint(
      q.wrap === 'gift'
        ? t('Gift orders require prepayment.', 'طلب الهدية يحتاج دفع مسبق.')
        : t(
            'Cash on delivery is unavailable with this route or carrier.',
            'الدفع عند الاستلام غير متاح لهذه الوجهة أو مع هذا المندوب.',
          ),
    )
  if (local) {
    if (first.includes('bank') && d.cfg.bankFlow === 'request' && !d.cfg.bankAccount)
      body += hint(
        t(
          'Bank transfer: wait for the account details on your order page before sending funds. Upload the receipt there for review.',
          'للحوالة المصرفية، انتظر ظهور بيانات الحساب في صفحة طلبك قبل التحويل، ثم ارفع الإيصال فيها للمراجعة.',
        ),
      )
    const missing = ['card', 'local', 'bank'].filter(
      (m) => !first.includes(m) || (split && !second.includes(m)) || (mixed && !stock.includes(m)),
    )
    if (missing.length)
      body += hint(
        missing.map((m) => methodName(c, m)).join(' · ') +
          t(' — not enabled for every stage on this route.', ' · غير مفعّلة لكل مراحل الدفع في وجهتك.'),
      )
    if (pre && q.second && !split) body += `<input type="hidden" name="second" value="${e(q.second)}">`
  }
  if (!local && pre && +d.cfg.deposit)
    body += `<label><input type="checkbox" name="deposit" value="yes" ${q.deposit === 'yes' ? 'checked' : ''}>${d.cfg.deposit}% ${t('advance', 'عربون')}</label>`
  for (const k of Object.keys(q)) if (q[k] === undefined) delete q[k]
  return '<div class="paymentFields">' + body + '</div>'
}
export function breakdown(c: Ctx, x: Quote) {
  const { t, money } = c
  if (!x.schedule) return ''
  const m = (n: number) => money(n, x.currency),
    parts = x.schedule.parts
  const row = (title: string, n: number, info: string) =>
    `<div class="dueLine"><div class="between"><strong>${title}</strong>${m(n)}</div><small>${info}</small></div>`
  const now = parts.filter((p) => p.when === 'now')
  const methods = (list: typeof parts) =>
    list
      .map(
        (p) =>
          (p.method === 'cod' && p.when === 'now' && x.schedule?.percent === 100
            ? t('Cash before confirmation', 'الدفع نقداً قبل التأكيد')
            : methodName(c, p.method, p.when === 'now')) + (list.length > 1 ? ' · ' + m(p.amount) : ''),
      )
      .join(' / ')
  const balance = parts
    .filter((p) => p.when === 'delivery')
    .reduce((n, p) => n + p.amount - (p.allocation.shipping || 0) - (p.allocation.tax || 0), 0)
  return `<section class="dueList" aria-live="polite">${row(t('Due now', 'المطلوب الآن'), x.due, methods(now))}${balance && x.schedule.percent < 100 ? `<small class="between">${t('Remaining merchandise', 'باقي قيمة القطع')} ${m(balance)}</small>` : ''}${x.parcelDays
    .map((_, i) => {
      const list = parts.filter((p) => p.when === 'delivery' && p.parcel === i),
        fee = list.reduce((s, p) => s + (p.allocation.shipping || 0), 0)
      return list.length
        ? row(
            x.parcelDays.length === 1
              ? list.every((p) => p.method === 'cod')
                ? t('Due on delivery', 'عند الاستلام')
                : t('Due on arrival', 'عند الوصول')
              : i
                ? t('Second delivery', 'الشحنة الثانية')
                : t('First delivery', 'الشحنة الأولى'),
            list.reduce((n, p) => n + p.amount, 0),
            methods(list) + (fee ? t(' · Includes delivery ', ' · يشمل توصيل ') + m(fee) : ''),
          )
        : ''
    })
    .join('')}</section>`
}
export function orderETA(c: Ctx, o: Order, i: number) {
  const { t, lang } = c,
    parcel = o.parcels[i],
    pre = o.lines.some((l) => l.pre && l.parcel === i && l.phase !== 'cancelled')
  if (
    ['expired', 'cancelled'].includes(o.status) ||
    ['cancelled', 'returned', 'delivered'].includes(parcel.stage)
  )
    return ''
  const start =
    o.start === 'supplier'
      ? t('from supplier confirmation', 'من تأكيد المورّد')
      : t('from confirmation', 'من تأكيد الحجز')
  return (
    (pre
      ? o.parcelDays[i] -
        o.route.days +
        t(' supplier + ', ' توريد + ') +
        o.route.days +
        t(' local · ', ' توصيل · ')
      : '') +
    days(c, o.parcelDays[i]) +
    ' · ' +
    (o.status === 'holding' || (pre && o.start === 'supplier' && parcel.stage === 'received')
      ? start
      : new Date(parcel.eta).toLocaleDateString(lang, { timeZone: 'Africa/Tripoli' }))
  )
}
export const waitingInstructions = ({ t }: Ctx) =>
  '<p role="status">' +
  t(
    'Waiting for bank details. Reopen this order to see the instructions. Transfer only when the account is shown here, then upload the receipt.',
    'بانتظار بيانات المصرف. افتح طلبك مجددًا للاطّلاع على التعليمات. حوّل المبلغ بعد ظهور الحساب هنا، ثم ارفع الإيصال للمراجعة.',
  ) +
  '</p>'
export function bankInstructions({ u, t }: Ctx, o: Order) {
  check(o.owner === u && o.transfer)
  const { bank, holder, account } = o.transfer
  const copy = validLibyanIban(account)
    ? ` <button type="button" class="under" data-copy-iban hidden>${t('Copy IBAN', 'نسخ الآيبان')}</button>`
    : ''
  return `<p>${e(bank)}${holder ? ' · ' + e(holder) : ''}</p><bdi dir="ltr">${e(account)}</bdi>${copy}`
}
export function historyPanel(c: Ctx, o: Order) {
  const { d, u, t, lang, form, money } = c
  check(o.owner === u)
  const m = (n: number) => money(n, o.currency)
  const date = (at: number) =>
    new Date(at).toLocaleDateString(lang, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Africa/Tripoli',
    })
  return (o.installments || [])
    .map((p) => {
      const now = p.when === 'now',
        available = payable(o, p),
        details = { order: o.id, installment: p.id }
      const title = now
        ? o.schedule!.percent < 100 && o.lines.some((l, i) => p.allocation[i] && l.pre)
          ? t('Deposit', 'العربون')
          : t('At confirmation', 'عند التأكيد')
        : t('Delivery ', 'الشحنة ') + (p.parcel + 1)
      const state =
        p.status === 'paid'
          ? t('Paid', 'تم الدفع')
          : p.status === 'cancelled'
            ? t('Cancelled', 'ملغاة')
            : p.status === 'failed'
              ? t('Unsuccessful · retry', 'تعذّر الدفع، حاول من جديد')
              : p.status === 'review'
                ? t('Under review', 'قيد المراجعة')
                : p.method === 'cod'
                  ? t('Awaiting collection', 'بانتظار التحصيل')
                  : available
                    ? t('Due now', 'مطلوبة الآن')
                    : t('Due on arrival', 'عند الوصول')
      const change = alternatives(d, o, p)
      const history = all(d.events)
        .filter(
          (r) =>
            r.owner === o.owner &&
            r.data.order === o.id &&
            r.data.installment === p.id &&
            ['changed', 'failed', 'rejected'].includes(r.state),
        )
        .sort((a, b) => a.at - b.at)
        .map(
          (r) =>
            '<p>' +
            date(r.at) +
            ' · ' +
            (r.state === 'changed'
              ? t('Method changed', 'تغيّرت وسيلة الدفع')
              : t('Unsuccessful attempt', 'محاولة غير مكتملة')) +
            ' · ' +
            methodName(c, r.data.method, now) +
            (r.data.customerReason ? ' · ' + e(r.data.customerReason) : '') +
            '</p>',
        )
        .join('')
      let actions = history ? fold(t('Payment history', 'سجل الدفع'), history) : ''
      if (p.status === 'review' && p.reviewed)
        actions += '<small>' + t('Waiting for second approval.', 'بانتظار الاعتماد الثاني.') + '</small>'
      if (unpaid(p) && p.method === 'cod' && now)
        actions +=
          '<p>' +
          e(o.schedule!.collection) +
          ' · ' +
          t(
            'Keep your receipt until staff confirm collection.',
            'احتفظ بالإيصال حتى تأكيد استلام المبلغ.',
          ) +
          '</p>'
      if (available && p.method === 'bank' && p.status !== 'review') {
        if (o.transfer) actions += bankInstructions(c, o)
        actions += needsDetails(d, o)
          ? waitingInstructions(c)
          : form(
              'proof',
              field(
                'photo',
                t(
                  'Private transfer receipt · image or single-page PDF',
                  'إيصال الحوالة الخاص · صورة أو PDF من صفحة واحدة',
                ),
                '',
                'file',
                'required accept="image/jpeg,image/png,image/webp,application/pdf"',
              ),
              details,
              t('Submit for review', 'أرسل للمراجعة'),
            )
      }
      if (available && dinarEnabled(d, p.method))
        actions += form(
          'dinar',
          '',
          details,
          t('Pay securely', 'ادفع بأمان') + ' · ' + methodName(c, p.method),
        )
      if (available && ['card', 'local'].includes(p.method) && d.cfg.authority !== 'center')
        actions +=
          form('sandbox', '', details, t('Test payment', 'دفع تجريبي')) +
          form('sandbox', '', { ...details, fail: '1' }, t('Test decline', 'تجربة الرفض'), 'under')
      if (change.length)
        actions += fold(
          t('Change payment method', 'تغيير وسيلة الدفع'),
          form(
            'payment-method',
            select(
              'method',
              t('New method', 'الوسيلة الجديدة'),
              Object.fromEntries(change.map((k) => [k, methodName(c, k, now)])),
            ),
            details,
            t('Save', 'حفظ'),
            'chip',
          ),
        )
      return `<section class="payEntry"><div class="between"><b>${title}</b>${m(p.amount)}</div><p>${p.method === 'cod' && now && o.schedule?.percent === 100 ? t('Cash before confirmation', 'الدفع نقداً قبل التأكيد') : methodName(c, p.method, now)} · ${state}</p><small>${date(p.confirmed || p.created)}${p.receipt ? ' · ' + t('Receipt ', 'إيصال ') + e(p.receipt) : ''}</small>${p.refunds.map((r) => '<p>' + t('Refund', 'استرداد') + ' · ' + m(r.amount) + ' · ' + date(r.at) + ' · ' + (d.jobs[r.job]?.state === 'done' ? t('Completed', 'مكتمل') : t('Pending', 'قيد المعالجة')) + '</p>').join('')}${actions}</section>`
    })
    .join('')
}
export function myPayments(c: Ctx) {
  const { t, a, d, u, money } = c
  return all(d.orders)
    .filter((o) => o.owner === u)
    .sort((a, b) => Number(!!outstanding(b)) - Number(!!outstanding(a)) || b.at - a.at)
    .map((o) => {
      const m = (n: number) => money(n, o.currency)
      const dates = o.parcels.map((_, i) => orderETA(c, o, i)).filter(Boolean)
      return `<section class="statement"><h2>${a('order/' + o.id, e(o.id) + ' ' + icon('next'), 'row')}</h2>${o.lines.some((l) => l.pre && ['held', 'allocated'].includes(l.phase)) ? t('Active pre-order', 'حجز نشط') : ''}<p>${dates.join(' / ')}</p><div class="between">${t('Total', 'الإجمالي')} ${m(o.total)}</div><div class="between">${t('Paid', 'المدفوع')} ${m(o.paid)}</div>${o.refunded ? '<div class="between">' + t('Refunds', 'الاسترداد') + m(o.refunded) + '</div>' : ''}<div class="between"><b>${t('Remaining', 'الباقي')}</b> ${m(outstanding(o))}</div>${historyPanel(c, o)}${fold(t('Invoices & receipts', 'الفواتير والإيصالات'), documents(c, o))}</section>`
    })
    .join('')
}
