import { all, check, row, type Data, type Dict, type Variant } from './model.ts'
import { post } from './commerce.ts'
import { units } from './operations.ts'
import { publishProduct } from './desk.ts'
import { e, field, select, tick, type Ctx } from './ui.ts'
import { edition } from './gallery.ts'

const planId = 'opening-021-v1'
const marker = (model: string) => planId + '-' + model
function items(d: Data, model: string) {
  return all(d.variants)
    .filter((x) => x.model === model)
    .sort((a, b) => a.size.localeCompare(b.size))
}
function untouched(d: Data, v: Variant) {
  return (
    v.location === '021' &&
    v.galleryFolder &&
    v.publication === 'display' &&
    ![v.available, v.held, v.allocated, v.incoming, v.returned, v.damaged].some(Boolean) &&
    !all(d.events).some((x) => x.kind === 'inventory' && x.data.sku === v.id) &&
    !all(d.rows).some((x) => x.kind === 'lot' && x.data.sku === v.id) &&
    !all(d.orders).some((o) => o.lines.some((l) => l.sku === v.id))
  )
}
// Called only in an authenticated office transaction. The deterministic audit key and the
// database revision lock make retries safe even after subsequent sales or returns.
export function confirmOpening(c: Ctx, b: Dict<string>) {
  const { d, staff, role } = c
  const model = b.key,
    key = marker(model),
    plan = d.audit[planId]
  check(
    role === 'owner' &&
      staff &&
      d.cfg.authority === 'center' &&
      d.cfg.gallery === edition &&
      d.cfg.location === '021' &&
      plan?.kind === 'opening proposal' &&
      plan.state === 'proposed' &&
      b.confirmed === 'yes',
  )
  const prior = d.audit[key]
  if (prior) {
    check(prior.kind === 'opening inventory' && prior.state === 'committed')
    return
  }
  const variants = items(d, model)
  check(
    ['OS', '56,58,60'].includes(variants.map((v) => v.size).join(',')) &&
      variants.every((v) => plan.data[v.id] && untouched(d, v)),
    'Reconcile existing movements first / راجع الحركات السابقة قبل الجرد',
  )
  const ref = b.source?.trim(),
    supplier = b.supplier?.trim()
  check(
    ref &&
      ref.length >= 3 &&
      ref.length <= 96 &&
      supplier &&
      supplier.length <= 120 &&
      ['ready', 'pre'].includes(b.basis) &&
      b.reason?.trim().length >= 3,
  )
  const pending = b.basis === 'pre'
  if (d.cfg.preModels)
    check(
      pending === d.cfg.preModels.split(',').includes(model),
      'Check the approved reservation list / راجع قائمة موديلات الحجز',
    )
  const lines = variants.map((v) => {
    const qty = units(b['qty' + v.size], 5),
      cost = units(b['cost' + v.size])
    check(cost > 0 && (!v.cost || v.cost === cost), 'Verify the landed unit cost / راجع تكلفة القطعة')
    return { v, qty, cost }
  })
  check(lines.reduce((n, l) => n + l.qty, 0) === 5, 'Reconcile the five units / راجع مجموع القطع الخمس')
  if (!pending) check(['Opening equity', 'Supplier payable'].includes(b.counterpart) && +d.cfg.fx > 0)
  const data: Dict<string> = { reason: b.reason, ref, model, supplier, basis: b.basis }
  for (const { v, qty, cost } of lines) {
    v.mode = pending ? 'pre' : 'ready'
    v.cost = cost
    v.supplier = supplier
    data[v.id] = String(qty)
    data['cost' + v.size] = String(cost)
    if (pending) v.incoming = qty
    else if (qty) {
      v.available = qty
      const amount = qty * cost
      const lot = row(
        d,
        'lot',
        '021',
        {
          sku: v.id,
          ref: key,
          place: v.location,
          supplier,
          received: String(qty),
          remaining: String(qty),
          value: String(amount),
          source: ref,
        },
        'open',
      )
      post(d, lot.id, 'Inventory', b.counterpart, amount)
      data.counterpart = b.counterpart
    }
    if (b.publish === 'yes' && qty) publishProduct(d, v, { state: 'published' })
  }
  d.audit[key] = {
    id: key,
    kind: 'opening inventory',
    state: 'committed',
    owner: staff,
    at: Date.now(),
    until: 0,
    link: '',
    data,
  }
}
export function openingForm(
  c: Ctx,
  v: Variant,
  action: (op: string, key: string, fields: string, label: string) => string,
) {
  const { t, d } = c
  const plan = d.audit[planId]
  if (c.role !== 'owner' || !plan?.data[v.id] || d.audit[marker(v.model)]) return ''
  const family = items(d, v.model)
  if (family[0] !== v) return ''
  if (!family.every((x) => untouched(d, x)))
    return '<p>' + t('Reconcile prior stock activity.', 'راجع حركات المخزون السابقة.') + '</p>'
  return action(
    'opening',
    v.model,
    '<p>' +
      e(v.model) +
      t(
        ' · Five units in total. Enter verified counts.',
        ' · خمس قطع بالمجموع. أدخل العدد المتحقق منه.',
      ) +
      '</p>' +
      select(
        'basis',
        t('Source', 'المصدر'),
        {
          '': '—',
          ready: t('Counted on hand', 'جرد فعلي'),
          pre: t('Confirmed supplier reservation', 'حجز مؤكّد من المورّد'),
        },
        d.cfg.preModels ? (d.cfg.preModels.split(',').includes(v.model) ? 'pre' : 'ready') : '',
      ) +
      field('source', t('Count or supply document', 'مرجع محضر الجرد أو التوريد')) +
      field('supplier', t('Supplier', 'المورّد')) +
      family
        .map(
          (x) =>
            field(
              'qty' + x.size,
              x.size + t(' · proposed ', ' · المقترح ') + plan.data[x.id],
              d.cfg.preModels ? plan.data[x.id] : '',
              'number',
              'min="0" max="5" required',
            ) +
            field(
              'cost' + x.size,
              t('Landed unit cost in LYD thousandths', 'تكلفة القطعة الواصلة بألف الدينار') +
                ' · ' +
                x.size,
              x.cost ? String(x.cost) : '',
              'number',
              'min="1" required',
            ),
        )
        .join('') +
      select('counterpart', t('Verified offset for physical stock', 'الحساب المقابل للمخزون الفعلي'), {
        '': '—',
        'Opening equity': t('Opening equity', 'حقوق الملكية الافتتاحية'),
        'Supplier payable': t('Supplier payable', 'ذمم الموردين'),
      }) +
      tick(
        'confirmed',
        t('Counts, documents and values verified', 'راجعت الكميات والمستندات والقيم'),
        false,
        true,
      ) +
      tick('publish', t('Publish verified sizes after photo review', 'نشر المقاسات بعد مراجعة الصور')),
    t('Opening inventory', 'المخزون الافتتاحي'),
  )
}

// Reuse the verified model transaction for the owner's complete opening count.
export function approveBatch(c: Ctx, b: Dict<string>) {
  const { d } = c
  const proposal = d.audit[planId]
  check(
    c.role === 'owner' &&
      c.staff &&
      b.confirmed === 'yes' &&
      d.cfg.targetMargin === '30' &&
      d.cfg.preModels === 'C3,P40,P46' &&
      proposal?.kind === 'opening proposal',
  )
  const pack = units(d.cfg.cost_standard)
  check(
    pack > 0 && units(d.cfg.standard) > 0 && +d.cfg.fx > 0,
    'Set the verified packaging cost and quantity first / أدخل تكلفة التغليف وعدد العبوات أولاً',
  )
  const models = new Set(
    Object.keys(proposal.data)
      .filter((k) => k !== 'reason')
      .map((k) => d.variants[k]?.model || ''),
  )
  check(models.size === 92 && !models.has(''))
  for (const model of models) {
    const family = items(d, model)
    const fields: Dict<string> = {
      ...b,
      key: model,
      basis: d.cfg.preModels.split(',').includes(model) ? 'pre' : 'ready',
      publish:
        b.publish === 'yes' && family.every((x) => x.media.length >= 2 && x.media[0] !== x.media[1])
          ? 'yes'
          : '',
    }
    for (const x of family) {
      fields['qty' + x.size] = proposal.data[x.id]
      // Allocate the standard package once, separately from unit inventory cost.
      fields['cost' + x.size] = String(Math.round((x.price.LYD * 70) / 100) - pack)
    }
    confirmOpening(c, fields)
  }
}

// Only the authenticated owner may bind a launch decision to a verified CV session.
// The deployment step is separate and continues to require the existing SQL controls.
export function openingDecision(c: Ctx, b: Dict<string>, proof?: string) {
  const { d, staff, role } = c
  check(role === 'owner' && staff && proof && b.consent === 'yes' && b.confirmed === 'yes')
  check(
    d.cfg.methods === 'cod' &&
      d.cfg.authority === 'center' &&
      d.cfg.location === '021' &&
      !d.audit['commercial-release-021-v1'],
  )
  check(
    d.cfg.standard === b.packCount &&
      b.packCount === '500' &&
      d.cfg.cost_standard === b.packCost &&
      b.packCost === '15000',
  )
  check(
    d.cfg.fx === '9000' && d.cfg.libyaRate === '20000' && d.cfg.days === '15' && d.cfg.deposit === '50',
  )
  const prior = all(d.audit).filter((r) => r.kind === 'opening inventory')
  if (!prior.length) {
    approveBatch(c, {
      key: planId,
      source: '021-owner-count-20261221',
      supplier: '021',
      basis: 'ready',
      counterpart: 'Opening equity',
      confirmed: 'yes',
      publish: 'yes',
      reason: 'Owner confirmed initial inventory and fully paid capital',
    })
  }
  const variants = all(d.variants)
  check(
    all(d.audit).filter((r) => r.kind === 'opening inventory' && r.state === 'committed').length === 92,
  )
  check(
    variants.reduce((n, v) => n + v.available, 0) === 445 &&
      variants.reduce((n, v) => n + v.incoming, 0) === 15,
  )
  check(variants.every((v) => v.cost + Number(b.packCost) === Math.round(v.price.LYD * 0.7)))
  const available = variants
    .filter((v) => v.publication === 'published')
    .reduce((n, v) => n + v.available + v.incoming, 0)
  check(available === 450)
  const suppliesRef = '021-opening-packaging-v1'
  if (!all(d.posts).some((p) => p.ref === suppliesRef)) {
    check(!all(d.posts).some((p) => p.debit === 'Supplies'))
    post(d, suppliesRef, 'Supplies', 'Opening equity', Number(b.packCost) * Number(b.packCount))
  }
  if (
    !all(d.audit).some(
      (r) => r.kind === 'commercial consent' && r.owner === staff && r.data.binding === proof,
    )
  )
    row(
      d,
      'commercial consent',
      staff,
      {
        binding: proof,
        methods: 'cod',
        units: String(available),
        packCount: b.packCount,
        packCost: b.packCost,
        reason: 'Owner approves 021 cash launch after stock validation',
      },
      'approved',
      0,
      'audit',
    )
}

export function launchPanel(c: Ctx) {
  const { d, t, role, form, money } = c
  if (
    role !== 'owner' ||
    d.cfg.authority !== 'center' ||
    d.cfg.methods !== 'cod' ||
    d.cfg.targetMargin !== '30' ||
    !d.audit[planId] ||
    d.audit['commercial-release-021-v1']
  )
    return ''
  const count = d.cfg.standard,
    pack = d.cfg.cost_standard
  if (count !== '500' || pack !== '15000') return ''
  const approved = all(d.audit).some((r) => r.kind === 'commercial consent' && r.owner === c.staff)
  return (
    '<section><h2>' +
    t('021 launch approval', 'اعتماد افتتاح 021') +
    '</h2>' +
    (approved
      ? '<p>' +
        t(
          'Approval recorded. Sales remain closed until deployment.',
          'سُجّلت الموافقة. يبقى البيع مغلقاً حتى نشر التفعيل.',
        ) +
        '</p>'
      : '') +
    '<p>' +
    t(
      '445 units on hand and 15 pre-orders. The 10 units of P85 and P96 remain on display only.',
      '445 قطعة جاهزة و15 بالحجز. تبقى 10 قطع من P85 وP96 للعرض فقط.',
    ) +
    '</p>' +
    '<p>' +
    t(
      'Owner-supplied stock paid from opening capital. The 70% cost includes packaging. Packages available ',
      'البضاعة من المالك ومدفوعة من رأس المال. التكلفة 70٪ شاملة التغليف. عدد العبوات ',
    ) +
    e(count) +
    t(' at ', '، تكلفة الواحدة ') +
    money(+pack, 'LYD') +
    t(' per order, totaling ', ' للطلب، بإجمالي ') +
    money(+pack * +count, 'LYD') +
    '</p>' +
    '<p>' +
    t(
      'Cash only. Delivery across Libya is LYD 20 per parcel. Pre-orders require a 50% deposit and 15 days for sourcing.',
      'الدفع نقداً فقط. التوصيل في ليبيا بـ20 د.ل للشحنة. الحجز بعربون 50٪ ومدة توريد 15 يوماً.',
    ) +
    '</p>' +
    form(
      'cv',
      tick(
        'confirmed',
        t('I confirm the inventory, cost and capital entries', 'أعتمد الجرد والتكاليف وقيود رأس المال'),
        false,
        true,
      ) +
        tick(
          'consent',
          t(
            'I authorize live cash orders for the 450 eligible units',
            'أوافق على فتح الطلبات النقدية للقطع الـ450 المستوفية للشروط',
          ),
          false,
          true,
        ),
      { op: 'openingConsent', packCount: count, packCost: pack },
      t('Confirm launch approval', 'تأكيد اعتماد الافتتاح'),
    ) +
    '</section>'
  )
}
