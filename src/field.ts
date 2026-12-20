import { all, check, day, row, type Data, type Dict, type Row } from './model.ts'
import { e, field, select, tick, type Ctx } from './ui.ts'

export function tags(d: Data, b: Dict<string>, staff: string) {
  const p = d.rows[b.key],
    now = Date.now()
  check(p?.kind === 'passport' && p.state === 'owned' && p.until > now)
  const old = all(d.rows).find((r) => r.kind === 'tag' && r.data.pass === p.id && r.state !== 'revoked')
  if (b.task === 'activate' || b.task === 'revoke') {
    check(old && b.tag === old.id)
    if (b.task === 'activate') check(old.state === 'prepared' && b.confirm === old.link)
    old.state = b.task === 'activate' ? 'active' : 'revoked'
    return old
  }
  check((b.task === 'replace' && old && b.tag === old.id) || (b.task === 'prepare' && !old))
  if (old) old.state = 'revoked'
  return row(d, 'tag', staff, { pass: p.id, replaces: old?.id || '' }, 'prepared', p.until)
}
export function tap(d: Data, token: string) {
  const tag = all(d.rows).find(
    (r) => r.kind === 'tag' && r.state === 'active' && r.link === token && r.until > Date.now(),
  )
  check(tag)
  const pass = d.rows[tag.data.pass]
  check(pass?.kind === 'passport' && pass.state === 'owned' && pass.until > Date.now())
  return pass.link
}
export function tagForm(c: Ctx, p: Row) {
  const { t, d, form } = c
  const old = all(d.rows).find((r) => r.kind === 'tag' && r.data.pass === p.id && r.state !== 'revoked')
  const base = process.env.CV021_PASSPORT_ORIGIN || ''
  const actions: Dict<string> = old
    ? {
        revoke: t('Revoke', 'إلغاء'),
        replace: t('Replace', 'بدّل'),
        ...(old.state === 'prepared'
          ? { activate: t('Activate after readback', 'فعّل بعد قراءة الشريحة') }
          : {}),
      }
    : { prepare: t('Provision tag', 'تجهيز الشريحة') }
  return (
    (old
      ? '<p>' +
        e(old.state) +
        '</p><code dir="ltr">' +
        e(base + '/tap/' + old.link) +
        '</code><img class="barcode" alt="QR" src="/code/tag/' +
        old.link +
        '">'
      : '') +
    form(
      'cv',
      select('task', t('Tag action', 'إجراء الشريحة'), actions) +
        (old?.state === 'prepared'
          ? field(
              'confirm',
              t('Read-back token for activation', 'الرمز المقروء للتفعيل'),
              '',
              'text',
              '',
            )
          : '') +
        field('reason', t('Reason', 'السبب')),
      { op: 'tags', key: p.id, tag: old?.id || '' },
      t('Confirm', 'تأكيد'),
    )
  )
}
export function venue(d: Data, r: Row, b: Dict<string>) {
  check(
    ['partner', 'hunt'].includes(r?.kind) &&
      r.state === 'draft' &&
      b.contract?.trim().length > 3 &&
      b.location &&
      b.locationAr &&
      /^[\w-]{3,65}$/.test(b.partner),
  )
  if (b.lat || b.lng) check(b.lat && b.lng && Math.abs(+b.lat) <= 90 && Math.abs(+b.lng) <= 180)
  check(/^\d{1,3}$/.test(b.points) && +b.points <= 100)
  Object.assign(r.data, {
    location: b.location,
    locationAr: b.locationAr,
    contract: b.contract,
    lat: b.lat || '',
    lng: b.lng || '',
    partner: b.partner,
    points: b.points,
  })
  if (r.kind === 'partner') r.owner = b.partner
  return r
}
import { pick } from './locations.ts'
import { isolate } from './returns.ts'
export function samples(d: Data, r: Row, b: Dict<string>, staff: string) {
  const v = d.variants[b.sku]
  check(r?.kind === 'partner' && r.data.partner && v && ['issue', 'return'].includes(b.task))
  const out = all(d.rows).find(
    (x) => x.kind === 'sample' && x.state === 'out' && x.data.partner === r.id && x.data.sku === v.id,
  )
  if (b.task === 'return') {
    check(out)
    out.state = 'inspection'
    isolate(d, r.id, v.id, 1, undefined, out.id)
    return out
  }
  check(r.state === 'approved' && r.until > Date.now() && !out && v.available > 0)
  pick(v, 1)
  return row(d, 'sample', staff, { partner: r.id, sku: v.id }, 'out')
}
export function venueForm(c: Ctx) {
  const { t } = c
  return (
    field('partner', t('Partner staff ID', 'رمز حساب الشريك')) +
    field('contract', t('Agreement reference', 'مرجع الاتفاق')) +
    field('location', 'Location') +
    field('locationAr', 'المكان') +
    field('lat', t('Public latitude', 'خط العرض'), '', 'number', 'step="any"') +
    field('lng', t('Public longitude', 'خط الطول'), '', 'number', 'step="any"') +
    field(
      'points',
      t('Hunt points per member', 'نقاط التحدّي للعضو'),
      '0',
      'number',
      'min="0" max="100" required',
    )
  )
}
export function venues(c: Ctx, kind: string) {
  return all(c.d.rows)
    .filter(
      (r) =>
        r.kind === kind &&
        r.state === 'approved' &&
        r.at <= Date.now() &&
        r.until > Date.now() &&
        r.data.location &&
        +r.data.limit > 0,
    )
    .map(
      (r) =>
        '<p>' +
        e(r.data[c.lang]) +
        ' · ' +
        e(r.data[c.ar ? 'locationAr' : 'location']) +
        (r.data.lat && r.data.lng
          ? ' <a rel="noreferrer" href="https://www.openstreetmap.org/?mlat=' +
            encodeURIComponent(r.data.lat) +
            '&amp;mlon=' +
            encodeURIComponent(r.data.lng) +
            '">' +
            c.t('Map', 'الخريطة') +
            '</a>'
          : '') +
        (kind === 'hunt' && +r.data.points
          ? ' · ' + e(r.data.points) + c.t(' member points', ' نقطة للعضو')
          : '') +
        '</p>',
    )
    .join('')
}
export function releasePhoto(d: Data, r: Row, b: Dict<string>, actor: string) {
  check(r.kind === 'submission' && r.until > Date.now())
  const file = d.rows[r.data.media]
  if (b.next === 'closed' || b.next === 'rejected') {
    check(r.state === 'approved' || r.state === 'moderation')
    delete d.rows[r.data.media]
    row(d, 'withdrawal', actor, { ref: r.id }, 'removed', 0, 'events')
    delete d.rows[r.id]
    return
  }
  check(
    r.state === 'moderation' &&
      b.next === 'approved' &&
      file?.owner === r.owner &&
      file.kind === 'private' &&
      file.until > Date.now() &&
      r.data.confirmed &&
      r.data.rights &&
      r.data.location &&
      b.license?.trim().length > 3 &&
      b.checked &&
      d.variants[r.data.sku],
  )
  if (b.campaign)
    check(
      d.rows[b.campaign]?.kind === 'campaign' &&
        d.rows[b.campaign].state === 'approved' &&
        d.rows[b.campaign].until > Date.now(),
    )
  r.until = Math.min(r.until, file.until, b.campaign ? d.rows[b.campaign].until : Infinity)
  Object.assign(r.data, { reviewed: actor, license: b.license, campaign: b.campaign || '' })
  r.state = 'approved'
}
export function submissionFields(c: Ctx) {
  return (
    field(
      'license',
      c.t('Rights and location release reference', 'مرجع إذن التصوير والمكان'),
      '',
      'text',
      '',
    ) +
    tick('checked', c.t('Consent and display rights checked', 'تم التحقق من الموافقة وحقوق العرض')) +
    select('campaign', c.t('Approved campaign', 'حملة معتمدة'), {
      '': '—',
      ...Object.fromEntries(
        all(c.d.rows)
          .filter((x) => x.kind === 'campaign' && x.state === 'approved' && x.until > Date.now())
          .map((x) => [x.id, x.data[c.lang]]),
      ),
    })
  )
}
export function modelPhoto(c: Ctx, b: Dict<string>) {
  const { d, staff, u } = c,
    file = d.rows[b.media],
    v = d.variants[b.sku]
  check(
    file?.kind === 'private' &&
      file.owner === u &&
      v &&
      b.credit &&
      b.location &&
      b.text &&
      b.release &&
      b.confirmed,
  )
  file.data.role = 'marketing'
  return row(
    d,
    'submission',
    u,
    {
      source: 'model',
      submitter: staff,
      sku: v.id,
      size: v.size,
      model: v.model,
      rights: b.release,
      media: file.id,
      location: b.location,
      text: b.text,
      credit: b.credit,
      confirmed: 'yes',
    },
    'moderation',
    Math.min(file.until, Date.now() + 30 * day),
  )
}
export function visiblePhoto(d: Data, r: Row) {
  const campaign = d.rows[r.data.campaign]
  return (
    r.kind === 'submission' &&
    r.state === 'approved' &&
    r.until > Date.now() &&
    !!r.data.license &&
    !!d.variants[r.data.sku] &&
    (!r.data.campaign ||
      (campaign?.state === 'approved' && campaign.at <= Date.now() && campaign.until > Date.now()))
  )
}
