import { retailUnits, tillReport } from './till.ts'
import { all, check, day, type Data, type Dict, type Variant } from './model.ts'
import { balance, allow } from './operations.ts'
import { e, field, select, type Ctx } from './ui.ts'
import { mediaOrigin } from './studio.ts'
import { licensedPhoto } from './gallery.ts'
import { register } from './catalog.ts'

export function publishProduct(d: Data, v: Variant, b: Dict<string>) {
  check(
    v &&
      (['published', 'draft', 'archived'].includes(b.state) ||
        (v.publication === 'display' && b.state === 'display')),
  )
  if (b.state === 'published') {
    check(
      v.media.length >= 2 &&
        v.media[0] !== v.media[1] &&
        v.name.every((x) => x.trim()) &&
        v.cost > 0 &&
        v.price.LYD > 0,
      'Add two licensed views and a price / أضف صورتين مرخّصتين والسعر',
    )
    if (d.cfg.authority === 'center')
      check(
        v.media.every(
          (link) =>
            licensedPhoto(v, link) ||
            (link.startsWith('/catalog/') &&
              all(d.rows).some(
                (r) =>
                  r.kind === 'catalog image' &&
                  r.state === 'approved' &&
                  r.data.sku === v.id &&
                  r.data.rights &&
                  '/catalog/' + r.link === link,
              )),
        ),
      )
  }
  if (b.state === 'published') v.publishedAt ??= Date.now()
  v.publication = b.state as Variant['publication']
}
export function duplicateProduct(d: Data, v: Variant, b: Dict<string>) {
  check(
    v &&
      /^[A-Za-z0-9][\w-]{1,59}$/.test(b.next) &&
      !d.variants[b.next] &&
      /^\d{8,14}$/.test(b.barcode) &&
      /^[A-Za-z0-9_-]{2,60}$/.test(b.sku) &&
      /^[\w.-]{1,20}$/.test(b.size),
  )
  check(
    !all(d.variants).some(
      (x) => x.sku === b.sku || x.barcode === b.barcode || (x.model === v.model && x.size === b.size),
    ),
  )
  return (d.variants[b.next] = {
    ...structuredClone(v),
    id: b.next,
    sku: b.sku,
    barcode: b.barcode,
    fit: b.size,
    size: b.size,
    chart: '',
    cm: [],
    media: [],
    bins: [],
    studio: undefined,
    publication: 'draft',
    available: 0,
    incoming: 0,
    allocated: 0,
    held: 0,
    returned: 0,
    damaged: 0,
  })
}
export function importProducts(d: Data, json: string, staff: string) {
  let items: unknown
  try {
    items = JSON.parse(json)
  } catch {
    check(false, 'Check JSON / راجع صيغة الملف')
  }
  check(Array.isArray(items) && items.length && items.length <= 50)
  const keys = []
  for (const fields of items) {
    check(
      fields &&
        typeof fields === 'object' &&
        !Array.isArray(fields) &&
        Object.values(fields).every((x) => typeof x === 'string'),
    )
    keys.push(register(d, { ...fields, draft: 'yes' }, staff).id)
  }
  return keys
}
export function exportProducts(d: Data) {
  return all(d.variants).map((v) => ({
    key: v.id,
    sku: v.sku,
    model: v.model,
    barcode: v.barcode,
    ...(v.galleryFolder ? { barcodeType: 'internal-code128' } : {}),
    kind: v.equipment?.type || 'cap',
    size: v.size,
    style: v.equipment ? 'Fitted' : v.style,
    brand: v.brand,
    team: v.team,
    league: v.league,
    en: v.name[0],
    ar: v.name[1],
    supplier: v.supplier,
    location: v.location,
    collection: v.collection,
    batch: v.batch,
    crown: v.crown,
    brim: v.brim,
    thread: v.thread,
    material: v.material,
    curve: v.curve,
    closure: v.closure,
    height: v.height,
    care: v.care[0],
    careAr: v.care[1],
    cost: String(v.cost),
    lyd: String(v.price.LYD),
    usd: String(v.price.USD),
    limited: v.limited ? 'yes' : '',
    small: v.smallLogo ? 'yes' : '',
    logo: v.frontLogo ? 'yes' : '',
    rights: all(d.rows).find((x) => x.kind === 'license' && x.data.sku === v.id)?.data.rights || '',
    ...(v.equipment
      ? {
          materials: v.equipment.materials.join(','),
          styles: v.equipment.styles.join(','),
          dimensions: v.equipment.dimensions,
          capacity: String(v.equipment.capacity),
          reference: v.equipment.reference,
        }
      : {}),
  }))
}
type Control = (op: string, key: string, fields: string, label: string) => string
export function edits(c: Ctx, v: Variant, action: Control) {
  const { t } = c
  return (
    (v.galleryFolder &&
    (v.publication !== 'published' || (c.role === 'owner' && c.d.cfg.authority === 'center'))
      ? action(
          'unitCost',
          v.id,
          field(
            'n',
            t('Verified unit cost in LYD thousandths', 'تكلفة القطعة المؤكدة بألف الدينار'),
            String(v.cost),
            'number',
            'min="1" required',
          ),
          c.d.cfg.authority === 'center'
            ? t(
                'Correct remaining stock cost and record the difference',
                'تصحيح تكلفة المخزون المتبقي وتسجيل فرق القيمة',
              )
            : t('Save cost', 'حفظ التكلفة'),
        )
      : '') +
    action(
      'publication',
      v.id,
      select(
        'state',
        t('Visibility', 'الظهور'),
        {
          ...(v.publication === 'display' ? { display: t('Display only', 'للعرض فقط') } : {}),
          draft: t('Draft', 'مسودة'),
          published: t('Published', 'منشور'),
          archived: t('Archived', 'مؤرشف'),
        },
        v.publication || 'published',
      ),
      t('Publish, hide or archive', 'نشر أو إخفاء أو أرشفة'),
    ) +
    (mediaOrigin() || v.studio
      ? action(
          'studio',
          v.id,
          '<p>' +
            e(mediaOrigin() + '/021/') +
            '</p>' +
            field('mesh', t('3D model · GLB', 'نموذج ثلاثي الأبعاد · GLB'), v.studio?.mesh, 'url', '') +
            field(
              'film',
              t('Silent film · MP4 or WebM', 'مقطع صامت · MP4 أو WebM'),
              v.studio?.film,
              'url',
              '',
            ) +
            field('rights', t('License reference', 'مرجع الترخيص'), v.studio?.rights, 'text', '') +
            (v.studio
              ? '<label><input type="checkbox" name="remove" value="yes">' +
                t('Remove both media references', 'إزالة الرابطين') +
                '</label>'
              : ''),
          t('Product video and model', 'فيديو ومجسّم المنتج'),
        )
      : '') +
    action(
      'duplicate',
      v.id,
      field('next', t('New identifier', 'معرّف جديد')) +
        field('sku', 'SKU') +
        field('barcode', t('Barcode', 'الباركود')) +
        field('size', t('New size', 'المقاس الجديد')),
      t('Duplicate to a new size', 'نسخ لمقاس جديد'),
    ) +
    action(
      'details',
      v.id,
      field('en', 'English', v.description?.[0]) +
        field('ar', 'العربية', v.description?.[1]) +
        field(
          'n',
          t('Display order', 'ترتيب العرض'),
          String(v.sequence || 0),
          'number',
          'min="0" max="10000" required',
        ) +
        field(
          'related',
          t('Related IDs, comma separated', 'المعرّفات المرتبطة بفاصلة إنجليزية'),
          v.related?.join(','),
          'text',
          '',
        ),
      t('Descriptions and related products', 'الوصف والمنتجات المرتبطة'),
    )
  )
}
export function overview(c: Ctx, native = false) {
  const { d, t, money, role } = c
  const orders = all(d.orders),
    stock = all(d.variants)
  const tiles = (items: [string, string | number][], tab = 'orders') =>
    '<dl class="stats">' +
    items
      .map(
        ([title, value]) =>
          '<div><dt>' +
          title +
          '</dt><dd>' +
          (native ? '<button type="button" data-section="' + tab + '">' + value + '</button>' : value) +
          '</dd></div>',
      )
      .join('') +
    '</dl>'
  const units = (k: 'available' | 'incoming' | 'held' | 'allocated') =>
    stock.reduce((s, v) => s + v[k], 0)
  const tally = (status: string) => orders.filter((o) => o.status === status).length
  const stats: [string, string | number][] = [
    [t('Orders', 'الطلبات'), orders.length],
    [t('Awaiting payment', 'في انتظار الدفع'), tally('holding')],
    [t('Confirmed', 'مؤكدة'), tally('confirmed')],
    [t('Completed', 'مكتملة'), tally('complete')],
    [t('Cancelled', 'ملغية'), tally('cancelled')],
    [t('Expired', 'انتهت المهلة'), tally('expired')],
    [
      t('Pre-orders', 'طلبات مسبقة'),
      orders.filter((o) => ['confirmed', 'holding'].includes(o.status) && o.lines.some((l) => l.pre))
        .length,
    ],
    [
      t('Bank review', 'حوالات للمراجعة'),
      orders.filter((o) =>
        o.installments
          ? o.installments.some((p) => p.status === 'review' && p.method === 'bank')
          : o.pay === 'review',
      ).length,
    ],
  ]
  const retail = tillReport(d)
  let html = tiles(stats)
  if (allow(role, 'cost') && d.cfg.authority === 'center') {
    html +=
      '<h2>' +
      t('Point of sale', 'نقطة البيع') +
      '</h2>' +
      tiles(
        [
          [t('Receipts', 'الإيصالات'), retail.count],
          [t('Units sold', 'القطع المباعة'), retail.units],
          [t('Cash', 'كاش'), money(retail.cash)],
          [t('Bank transfers', 'الحوالات'), money(retail.bank)],
          [t('Sales', 'المبيعات'), money(retail.revenue)],
          [t('Profit after packaging', 'الربح بعد التغليف'), money(retail.profit)],
        ],
        'till',
      )
  }
  if (allow(role, 'inventory') || allow(role, 'cost'))
    html +=
      '<h2>' +
      t('Inventory', 'المخزون') +
      '</h2>' +
      tiles(
        [
          [t('Available', 'متوفر'), units('available')],
          [t('Reserved', 'محجوز'), units('held')],
          [t('Allocated', 'مخصّص'), units('allocated')],
          [t('Incoming', 'وارد'), units('incoming')],
          [t('Below threshold', 'دون الحد'), stock.filter((v) => v.available <= v.threshold).length],
          [
            t('Active products', 'قطع منشورة'),
            stock.filter((v) => !v.publication || v.publication === 'published').length,
          ],
        ],
        'stock',
      )
  if (allow(role, 'cost')) {
    const now = new Date(),
      zone = d.cfg.zone || 'Africa/Tripoli'
    const period = new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
    })
    const current = period.format(now)
    for (const [title, prefix] of [
      [t('This month', 'هذا الشهر'), current],
      [t('This year', 'هذه السنة'), current.slice(0, 4)],
      [t('All periods', 'كل الفترات'), ''],
    ]) {
      const b = balance({
        ...d,
        posts: Object.fromEntries(
          Object.entries(d.posts).filter(([, p]) => period.format(p.at).startsWith(prefix)),
        ),
      })
      const value = (key: string, sign = 1) => money((b.accounts[key] || 0) * sign)
      html +=
        '<h2>' +
        title +
        '</h2>' +
        tiles(
          [
            [t('Sales', 'المبيعات'), value('Revenue', -1)],
            [t('Gross profit', 'مجمل الربح'), money(b.gross)],
            [t('Contribution', 'هامش المساهمة'), money(b.contribution)],
            [t('Net result', 'صافي النتيجة'), money(b.net)],
            [t('Expenses', 'المصاريف'), value('Expenses')],
            [t('Returns', 'المرتجعات'), value('Returns')],
            [t('Delivery receivables', 'ذمم شركات التوصيل'), value('COD receivable')],
            [t('Deposit liability', 'دفعات العملاء'), value('Advances', -1)],
          ],
          'journal',
        )
    }
  }
  if (allow(role, 'reports')) {
    const counter = retailUnits(d)
    const sold = new Map(stock.map((v) => [v.id, counter.get(v.id) || 0]))
    for (const o of orders.filter((o) => o.status === 'complete' && o.at > Date.now() - 30 * day))
      for (const l of o.lines)
        if (l.phase === 'delivered') sold.set(l.sku, (sold.get(l.sku) || 0) + l.qty)
    const ranked = [...sold.entries()].sort((a, b) => b[1] - a[1])
    html +=
      '<h2>' +
      t('Demand · 30 days', 'الطلب خلال 30 يوم') +
      '</h2>' +
      tiles(
        ranked.filter((_, i) => i < 4 || i >= ranked.length - 4).map(([sku, n]) => [e(sku), n]),
        'stock',
      )
  }
  return html
}
