import { all, check, row, shades, taxonomy, type Data, type Dict, type Variant } from './model.ts'
import { e, field, select, tick, type Ctx } from './ui.ts'
import { mediaFiles } from './content.ts'

const names: Dict<[string, string]> = {
  key: ['Internal SKU', 'رقم القطعة'],
  sku: ['Manufacturer SKU', 'كود المصنّع'],
  barcode: ['Barcode', 'الباركود'],
  model: ['Model ID', 'الموديل'],
  size: ['Size label', 'المقاس'],
  en: ['Name', 'الاسم بالإنجليزي'],
  ar: ['Arabic name', 'الاسم بالعربي'],
  brand: ['Brand', 'العلامة'],
  team: ['Team', 'الفريق'],
  league: ['League', 'الدوري'],
  collection: ['Collection', 'التشكيلة'],
  supplier: ['Supplier', 'المورّد'],
  batch: ['Batch', 'الدفعة'],
  location: ['Bin', 'الرف'],
  material: ['Material', 'الخامة'],
  closure: ['Closure', 'الإغلاق'],
  curve: ['Brim', 'الحافة'],
  height: ['Height', 'الارتفاع'],
  care: ['Care in English', 'العناية بالإنجليزي'],
  careAr: ['Care in Arabic', 'العناية بالعربي'],
  rights: ['Image license reference', 'مرجع ترخيص الصور'],
}
const isID = (s: string) => /^[A-Za-z0-9][\w-]{1,59}$/.test(s) && !(s in Object.prototype)
const amount = (s: string) => {
  check(/^[1-9]\d{0,7}$/.test(s))
  return Number(s)
}
const split = (value: string) =>
  value
    ?.split(',')
    .map((x) => x.trim())
    .filter(Boolean) || []
export function register(d: Data, b: Dict<string>, staff: string) {
  const { key, model, barcode, sku, brand, size, style, crown, thread, brim, kind } = b
  check(isID(key) && isID(model) && /^[0-9]{8,14}$/.test(barcode) && !d.variants[key])
  check(
    !all(d.variants).some(
      (v) =>
        v.barcode === barcode ||
        v.sku === sku ||
        (v.model === model &&
          (v.size === size || v.brand !== brand || v.style !== style || v.crown !== crown)),
    ),
  )
  for (const k of Object.keys(names))
    if (!['team', 'league'].includes(k)) check(b[k]?.trim() && b[k].length < 160 && !/[<>]/.test(b[k]))
  check(
    [crown, thread, brim].every((k) => Object.hasOwn(shades, k)) &&
      ['cap', 'care', 'travel', 'storage'].includes(kind),
  )
  const draft = d.cfg.authority === 'center' || !!b.draft
  if (!draft) check([b.front, b.rear].every((n) => mediaFiles.includes(n)) && b.front !== b.rear)
  check(taxonomy.styles.includes(style))
  let equipment: Variant['equipment']
  if (kind === 'care' || kind === 'travel' || kind === 'storage') {
    const materials = split(b.materials),
      styles = split(b.styles),
      capacity = amount(b.capacity)
    check(
      materials.length &&
        styles.length &&
        styles.every((k) => taxonomy.styles.includes(k)) &&
        capacity <= 100 &&
        /^[1-9]\d{0,3}x[1-9]\d{0,3}x[1-9]\d{0,3}$/.test(b.dimensions) &&
        b.reference?.length >= 4,
    )
    equipment = {
      type: kind,
      materials,
      styles,
      capacity,
      dimensions: b.dimensions,
      reference: b.reference,
    }
  }
  const v: Variant = {
    id: key,
    sku,
    model,
    size,
    style: equipment ? kind : style,
    brand,
    barcode,
    name: [b.en, b.ar],
    team: b.team || '',
    league: b.league || '',
    collection: b.collection,
    supplier: b.supplier,
    batch: b.batch,
    location: b.location,
    material: b.material,
    closure: b.closure,
    curve: b.curve,
    height: b.height,
    fit: equipment ? equipment.dimensions + ' mm' : size,
    care: [b.care, b.careAr],
    chart: '',
    cm: [],
    mode: 'soon',
    available: 0,
    allocated: 0,
    incoming: 0,
    held: 0,
    returned: 0,
    damaged: 0,
    threshold: 0,
    crown,
    thread,
    brim,
    limited: !!b.limited,
    media: draft ? [] : ['/p/' + b.front, '/p/' + b.rear],
    publication: draft ? 'draft' : 'published',
    ...(!draft ? { publishedAt: Date.now() } : {}),
    cost: amount(b.cost),
    price: { LYD: amount(b.lyd), USD: amount(b.usd) },
    equipment,
    smallLogo: !!b.small,
    frontLogo: !!b.logo,
  }
  d.variants[key] = v
  row(d, 'license', staff, { sku: key, rights: b.rights, files: v.media.join(',') }, 'recorded')
  return v
}
export function attachImage(c: Ctx, b: Dict<string>) {
  const v = c.d.variants[b.key],
    file = c.d.rows[b.media]
  check(
    v &&
      file?.kind === 'private' &&
      file.owner === c.u &&
      b.rights?.length >= 4 &&
      ['front', 'back', 'extra'].includes(b.slot),
  )
  file.kind = 'catalog image'
  file.data = { ...file.data, sku: v.id, rights: b.rights }
  file.state = 'approved'
  file.until = 0
  const i = b.slot === 'front' ? 0 : b.slot === 'back' ? 1 : v.media.length
  check(i < 20 && i <= v.media.length)
  const prior = v.media[i]
  v.media[i] = '/catalog/' + file.link
  if (prior?.startsWith('/catalog/')) {
    const old = all(c.d.rows).find((r) => r.kind === 'catalog image' && r.link === prior.slice(9))
    if (old) {
      old.state = 'withdrawn'
      delete old.data.body
    }
  }
  return { sku: v.id, media: v.media }
}
export function compatible(item: Variant, cap: Variant, count = 1) {
  const a = item.equipment
  return (
    !!a &&
    !cap.equipment &&
    count >= 1 &&
    a.capacity >= count &&
    a.styles.includes(cap.style) &&
    a.materials.includes(cap.material)
  )
}
export function equipmentShelf(c: Ctx) {
  const { q, variants, t, grid } = c,
    caps = variants.filter((x) => !x.equipment),
    items = variants.filter((x) => x.equipment)
  if (!items.length) return ''
  const cap = c.d.variants[q.base]
  const selected = items.filter(
    (v) =>
      (!q.type || v.equipment!.type === q.type) &&
      (!q.base || (!!cap && compatible(v, cap, Number(q.quantity || 1)))),
  )
  return (
    '<form class="stack">' +
    select(
      'type',
      t('Accessory', 'النوع'),
      { '': '—', care: t('Care', 'عناية'), travel: t('Travel', 'سفر'), storage: t('Storage', 'تخزين') },
      q.type,
    ) +
    select(
      'base',
      t('Match a cap', 'اختر قبعة'),
      { '': '—', ...Object.fromEntries(caps.map((v) => [v.id, v.name[c.L] + ' · ' + v.size])) },
      q.base,
    ) +
    field(
      'quantity',
      t('Capacity', 'السعة'),
      q.quantity || '1',
      'number',
      'min="1" max="100" required',
    ) +
    '<button class="btn">' +
    t('Check compatibility', 'تأكد من التوافق') +
    '</button></form>' +
    grid(selected)
  )
}
export function registerPanel(c: Ctx) {
  const { t, form } = c
  const numeric = (name: string, label: string) => field(name, label, '', 'number', 'min="1" required')
  return form(
    'cv',
    select('kind', t('Product type', 'نوع المنتج'), {
      cap: t('Cap', 'كاب'),
      care: t('Care', 'عناية'),
      travel: t('Travel', 'سفر'),
      storage: t('Storage', 'تخزين'),
    }) +
      Object.entries(names)
        .map(([k, l]) =>
          field(
            k,
            t(...l),
            '',
            'text',
            ['team', 'league'].includes(k) ? '' : 'required maxlength="159"',
          ),
        )
        .join('') +
      select('style', t('Silhouette for caps', 'شكل الكاب'), taxonomy.styles) +
      ['crown', 'brim', 'thread']
        .map((k, i) => select(k, t(k, ['التاج', 'الحافة', 'الخيط'][i]), Object.keys(shades)))
        .join('') +
      (c.d.cfg.authority === 'center'
        ? '<p>' +
          t(
            'Saved as a draft. Add licensed front and back photographs in Stock, then publish.',
            'يُحفظ كمسودة. أضف صور الوجه والظهر المرخّصة من المخزون ثم انشر.',
          ) +
          '</p>'
        : tick('draft', t('Create an unpublished draft', 'احفظ مسودة بدون نشر')) +
          select('front', t('Licensed front', 'الصورة الأمامية'), mediaFiles) +
          select('rear', t('Licensed alternate', 'الصورة الثانية'), mediaFiles)) +
      numeric('cost', t('Cost · LYD thousandths', 'التكلفة بالدرهم')) +
      numeric('lyd', t('LYD thousandths', 'السعر بالدرهم')) +
      numeric('usd', t('USD cents', 'السعر بالسنت')) +
      tick('limited', t('Limited', 'محدود')) +
      tick('small', t('Small mark', 'شعار صغير')) +
      tick('logo', t('Front mark', 'شعار أمامي')) +
      '<details><summary>' +
      t('Required for accessories', 'مطلوب للملحقات') +
      '</summary>' +
      ['capacity', 'dimensions', 'materials', 'styles', 'reference']
        .map((k, i) =>
          field(
            k,
            t(
              [
                'Capacity',
                'LxWxH mm',
                'Compatible materials, comma separated',
                'Compatible styles, comma separated',
                'Compatibility approval',
              ][i],
              [
                'السعة',
                'الأبعاد بالملم LxWxH',
                'الخامات المتوافقة بفاصلة إنجليزية',
                'الأنواع المتوافقة بفاصلة إنجليزية',
                'مرجع اعتماد التوافق',
              ][i],
            ),
            '',
            'text',
            '',
          ),
        )
        .join('') +
      '</details>' +
      field('reason', t('Reason', 'السبب')),
    { op: 'register' },
    t('Register without stock', 'حفظ بدون مخزون'),
  )
}
export function specs(c: Ctx, v: Variant) {
  const a = v.equipment
  return a
    ? '<p>' +
        c.t('Capacity', 'السعة') +
        ' · ' +
        a.capacity +
        ' · ' +
        e(a.dimensions) +
        ' mm</p><p>' +
        c.t('Compatible with', 'يتوافق مع') +
        ' · ' +
        e(a.styles.join(', ') + ' · ' + a.materials.join(', ')) +
        '</p>'
    : ''
}
