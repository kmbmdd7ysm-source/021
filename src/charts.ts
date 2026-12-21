import { all, check, row, type Data, type Dict, type Profile, type Variant } from './model.ts'
import { e, field, select, tick, type Ctx } from './ui.ts'
type Size = { size: string; min: number; max: number }
export function publishChart(d: Data, b: Dict<string>, staff: string) {
  const { key, source, version, unit } = b
  const variant = d.variants[key]
  check(
    variant &&
      b.verified &&
      source?.trim().length >= 4 &&
      /^[\w.-]{1,40}$/.test(version) &&
      ['cm', 'in'].includes(unit),
  )
  const { brand, model } = variant
  const targets = all(d.variants).filter((x) => x.brand === brand && x.model === model)
  const versions = all(d.rows).filter(
    (x) => x.kind === 'chart' && x.data.brand === brand && x.data.model === model,
  )
  check(!versions.some((x) => x.data.version === version), 'Version already issued / الإصدار مستخدم')
  const rows: Size[] = b.data
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const cols = line.split(',').map((x) => x.trim())
      check(cols.length === 3 && cols.slice(1).every((x) => /^\d{1,2}(\.\d{1,3})?$/.test(x)))
      const [size, lo, hi] = cols,
        scale = unit === 'in' ? 2.54 : 1,
        min = +lo * scale,
        max = +hi * scale
      check(
        min >= 40 && max <= 80 && min <= max && targets.some((x) => x.size === size),
        'Check chart size or range / راجع المقاس أو النطاق',
      )
      return { size, min: +min.toFixed(3), max: +max.toFixed(3) }
    })
  check(new Set(rows.map((x) => x.size)).size === rows.length)
  for (const old of versions) if (old.state === 'current') old.state = 'superseded'
  const revision = row(
    d,
    'chart',
    staff,
    { brand, model, source, version, unit, input: b.data, sizes: JSON.stringify(rows) },
    'current',
  )
  for (const v of targets) {
    const r = rows.find((x) => x.size === v.size)
    v.cm = r ? [r.min, r.max] : []
    v.chart = r ? [brand, model, version].join(' · ') : ''
    v.fit = r ? r.min + '–' + r.max + ' cm' : '—'
  }
  return revision
}
export function adjustment(p: Profile, v: Variant) {
  return p.fitChoice === undefined ? p.feedback[v.model] || 0 : p.fitChoice
}
export function chartPanel(c: Ctx) {
  const { t, d, form, variants } = c
  return (
    form(
      'cv',
      select(
        'key',
        t('Manufacturer and model', 'المصنّع والموديل'),
        Object.fromEntries(
          variants.filter((v) => !v.equipment).map((v) => [v.id, v.name[c.L] + ' · ' + v.size]),
        ),
      ) +
        field('source', t('Manufacturer publication reference', 'مرجع المصنّع')) +
        field('version', t('New version', 'إصدار جديد')) +
        select('unit', t('Chart units', 'وحدة الجدول'), ['cm', 'in']) +
        '<label>' +
        t(
          'One size,minimum,maximum per line. Omitted sizes lose guidance.',
          'أدخل المقاس والحدين الأدنى والأعلى في كل سطر. يلزم إدخال جميع المقاسات لتفعيل التوصيات.',
        ) +
        '<textarea dir="ltr" required name="data" rows="5"></textarea></label>' +
        tick(
          'verified',
          t('I verified this source and the complete size list', 'راجعت المصدر وكل المقاسات'),
          false,
          true,
        ) +
        field('reason', t('Reason', 'السبب')),
      { op: 'chart' },
      t('Publish chart', 'نشر الجدول'),
    ) +
    all(d.rows)
      .filter((r) => r.kind === 'chart')
      .map(
        (r) =>
          '<p>' +
          e([r.data.brand, r.data.model, r.data.version, r.state, r.data.source].join(' · ')) +
          '</p><pre>' +
          e(r.data.input) +
          '</pre>',
      )
      .join('')
  )
}
export function chartNotes(c: Ctx, matches: Variant[]) {
  const { variants, t, p, q } = c
  const scope = variants.filter((v) => !v.equipment && (!q.model || q.model === v.model))
  const unknown = scope.filter((v) => !v.chart).map((v) => v.name[c.L] + ' · ' + v.size)
  return (
    (unknown.length
      ? '<p>' + t('Chart unavailable', 'الجدول غير متوفر') + ' · ' + e(unknown.join(', ')) + '</p>'
      : '') +
    (p.cm
      ? matches
          .map(
            (v) =>
              '<p>' +
              e(
                v.name[c.L] +
                  ' · ' +
                  v.size +
                  ' · ' +
                  v.fit +
                  (v.chart.startsWith('Studio sample') ? '' : ' · ' + v.chart),
              ) +
              (matches.some(
                (x) => x !== v && x.brand === v.brand && x.model === v.model && x.size !== v.size,
              )
                ? t(' · Between sizes. Check both.', ' · بين مقاسين. جرّب الاثنين.')
                : '') +
              '</p>',
          )
          .join('')
      : '')
  )
}
