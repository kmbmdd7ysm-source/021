import { search } from './discovery.ts'
import { displayShades as shades, taxonomy, type Variant } from './model.ts'
import { e, icon, img, hidden, panel, styles, emptyState, type Ctx } from './ui.ts'

export function labelFor(c: Ctx, x: string) {
  const arabic: Record<string, string> = {
    ...styles,
    High: 'مرتفع',
    Low: 'منخفض',
    Medium: 'متوسط',
    Mid: 'متوسط',
    Wool: 'صوف',
    Cotton: 'قطن',
    Mesh: 'شبك',
    Knit: 'نسيج محبوك',
    Closed: 'مغلق',
    'Slip-on': 'بدون مشبك',
    Curved: 'منحنية',
    Flat: 'مستقيمة',
    Clubhouse: 'الفرق الرياضية',
    Seasonal: 'الموسمية',
    Streetwear: 'ستايل الشارع',
    Coast: 'الساحل',
    'After Hours': 'بعد الدوام',
    OS: 'مقاس موحّد',
    'Studio sample': 'عيّنة 021',
  }
  return e(
    c.ar
      ? arabic[x] || shades[x]?.[1] || x
      : x === 'OS'
        ? 'One size'
        : x === 'Studio sample'
          ? '021 sample'
          : x,
  )
}
export function matches(c: Ctx, page: string) {
  const { d, p, q } = c
  const keys = ['height', 'material', 'closure'] as const
  const variants =
    q.metric || keys.some((k) => q[k])
      ? Object.fromEntries(
          Object.entries(d.variants).filter(
            ([, v]) =>
              (!q.metric || (v.chart && v.cm.join('–') === q.metric)) &&
              keys.every((k) => !q[k] || q[k] === v[k]),
          ),
        )
      : d.variants
  return search({ ...d, variants }, p, {
    sort: page === 'new' ? 'new' : '',
    ...q,
    ...(page === 'ready' ? { ready: '1' } : {}),
  })
}
export function styleStrip(c: Ctx, vs: Variant[]) {
  const list = vs.filter((x, i) => !x.equipment && vs.findIndex((v) => v.style === x.style) === i)
  return `<div class="styleStrip">${list.map((v) => c.a('shop?style=' + encodeURIComponent(v.style), img(v.media[0], c.name(v)) + '<span>' + labelFor(c, v.style) + '</span>')).join('')}</div>`
}
export function directory(c: Ctx, teams: boolean) {
  const { models, a, t } = c
  const groups: Record<string, string[]> = {}
  const brands = models
    .filter((v) => v.brand !== 'Studio sample')
    .map((v) => v.brand)
    .filter(Boolean)
  const add = (key: string, item: string) => {
    groups[key] ??= []
    if (!groups[key].includes(item)) groups[key].push(item)
  }
  if (teams) {
    for (const v of models) if (v.team) add(v.league || t('Other', 'أخرى'), v.team)
    for (const team of taxonomy.teams)
      if (!models.some((v) => v.team === team))
        add(['Dodgers', 'Yankees'].includes(team) ? 'MLB' : 'NBA', team)
  } else {
    for (const brand of [...brands, ...taxonomy.brands]) add(t('Brands', 'الماركات'), brand)
  }
  const listed = (x: string) => models.some((v) => (teams ? v.team === x : v.brand === x))
  const entries = Object.entries(groups)
    .map(
      ([key, list]) =>
        `<section>${teams ? '<h2>' + e(key) + '</h2>' : ''}${!list.some(listed) ? '<small>' + t('Available by special request', 'متوفرة بطلب خاص') + '</small>' : ''}${list
          .map((x) => {
            const v = models.find((v) => (teams ? v.team === x : v.brand === x))
            const query = encodeURIComponent(x)
            return (
              a(
                v ? 'shop?' + (teams ? 'team' : 'brand') + '=' + query : 'finder?q=' + query,
                (v ? img(v.media[0], '') : icon('search')) +
                  '<span><bdi>' +
                  e(x) +
                  '</bdi>' +
                  (!v && list.some(listed)
                    ? '<small>' + t('Special request', 'طلب خاص') + '</small>'
                    : '') +
                  '</span>' +
                  icon('forward'),
                'linkRow',
              ) +
              (!teams && x === 'New Era'
                ? `<div class="models"><small>${t('Models by request', 'موديلات حسب الطلب')}</small><div class="row">${taxonomy.models.map((m) => a('finder?q=' + encodeURIComponent(x + ' ' + m), e(m), 'chip')).join('')}</div></div>`
                : '')
            )
          })
          .join('')}</section>`,
    )
    .join('')
  return `<div class="directory">${entries || emptyState('search', t('Looking for a particular cap?', 'هل تبحث عن قبعة محددة؟'), a('finder', t('Make a request', 'اطلبه'), 'btn'))}</div>`
}
export function collections(c: Ctx) {
  const { t, a, models } = c
  const list = [...new Set(models.map((v) => v.collection).filter(Boolean))]
  if (!list.length)
    return emptyState(
      'gallery',
      t('No collections yet.', 'لا توجد تشكيلات متاحة حالياً.'),
      a('shop', t('Browse caps', 'تسوّق القبعات'), 'btn'),
    )
  return list
    .map((x, i) => {
      const vs = models.filter((v) => v.collection === x)
      const art = vs.find((v) => v.media.some((src) => src.includes('/look')))
      const copy =
        c.d.cfg.authority !== 'center' && ['Coast', 'After Hours'].includes(x)
          ? x === 'Coast'
            ? t(
                'Deep blues and warm earth tones, from fitted caps to bucket hats.',
                'درجات الأزرق والألوان الترابية في قبعات بمقاس ثابت وقبعات باكت.',
              )
            : t('Soft cotton, dark tones and a flash of green.', 'قطن ناعم ودرجات داكنة بلمسة خضراء.')
          : vs.slice(0, 3).map(c.name).join(' · ')
      return `<section class="collectionStory duo">${img(art?.media.find((src) => src.includes('/look')) || vs[0].media[0], labelFor(c, x), art ? 'portrait' : '', i === 0)}<div><small class="kicker">021 &nbsp; / &nbsp; ${String(i + 1).padStart(2, '0')}</small><h2>${labelFor(c, x)}</h2><p>${copy}</p><div class="recentStrip">${vs
        .slice(0, 3)
        .map((v) => a('product/' + v.id, img(v.media[0], c.name(v))))
        .join(
          '',
        )}</div>${a('shop?collection=' + encodeURIComponent(x), t('Explore collection', 'استكشف التشكيلة') + icon('next'), 'under')}</div></section>`
    })
    .join('')
}
export function toolbar(c: Ctx, page: string, count: number) {
  const { q, a, t, variants, p } = c
  const base = Object.fromEntries(
    Object.entries(q).filter(([key, v]) => v && !['offset', 'preview'].includes(key)),
  )
  const chips: string[] = []
  const values = (key: keyof Variant) =>
    Array.from(new Set(variants.map((v) => String(v[key] || '')).filter(Boolean)))
  const clear = (keys: string[], key: string, label: string) => {
    const rest = { ...base }
    for (const k of keys) delete rest[k]
    chips.push(
      a(
        page + '?' + new URLSearchParams(rest),
        label + icon('close', t('Clear ', 'مسح ') + key),
        'chip',
      ),
    )
  }
  const group = (label: string, content: string, value = '', initial = false) =>
    `<details ${initial ? 'open' : ''}><summary>${label}${value ? '<small>' + value + '</small>' : ''}</summary><div class="choices">${content}</div></details>`
  const choice = (key: string, value: string, label: string, mark = '', kind = '') =>
    `<label class="option ${kind}"><input type="radio" name="${key}" value="${e(value)}" ${q[key] === value ? 'checked' : ''}>${mark}<span>${label}</span></label>`
  const facet = (key: keyof Variant, label: string, kind = '', initial = false) => {
    const list = values(key)
    if (
      !list.length ||
      (list.length === 1 && !q[key] && ['brand', 'height', 'closure', 'material'].includes(key))
    )
      return ''
    if (q[key]) clear([key], label, labelFor(c, q[key]))
    const content = list
      .map((value) => {
        const v = variants.find((x) => x[key] === value)!
        const mark =
          kind === 'swatch'
            ? `<i class="tone s${Object.keys(shades).indexOf(value)}"></i>`
            : kind === 'shape'
              ? img(v.media[0], '')
              : kind === 'height'
                ? icon('cap')
                : ''
        return choice(key, value, labelFor(c, value), mark, kind)
      })
      .join('')
    return group(label, content, q[key] ? labelFor(c, q[key]) : '', initial)
  }
  const ceil = Math.max(1, ...variants.map((v) => Math.ceil(v.price.LYD / 1000)), Number(q.max) || 0)
  const amount = (key: string, name: string, val: number) =>
    `<label>${name}<input type="number" min="0" step=".001" inputmode="decimal" name="${key}" value="${e(q[key])}" placeholder="${val}"><input type="range" aria-label="${name}" min="0" max="${ceil}" data-price="${key}" value="${e(q[key] || val)}"></label>`
  const sort = {
    '': t('021 Selection', 'اختيارات 021'),
    ...(variants.some((v) => v.unitsSold) ? { sales: t('Best sellers', 'الأكثر مبيعاً') } : {}),
    stock: t('Ready stock first', 'الجاهز أولاً'),
    new: t('Newest', 'الأحدث'),
    low: t('Price, low to high', 'السعر من الأقل للأعلى'),
    high: t('Price, high to low', 'السعر من الأعلى للأقل'),
  }
  const sorted = Object.entries(sort)
    .map(([k, label]) =>
      a(
        page + '?' + new URLSearchParams({ ...base, sort: k || 'selection' }),
        label +
          ((q.sort || (page === 'new' ? 'new' : 'selection')) === (k || 'selection')
            ? icon('check')
            : ''),
        'linkRow',
      ),
    )
    .join('')
  const metric = [
    ...new Set(
      variants.filter((v) => v.chart && v.cm.length === 2 && !v.equipment).map((v) => v.cm.join('–')),
    ),
  ]
  if (q.metric) clear(['metric'], 'cm', e(q.metric) + ' cm')
  if (q.q) clear(['q'], '', e(q.q))
  if (q.min || q.max) clear(['min', 'max'], 'LYD', e(q.min || 0) + ' – ' + e(q.max || ceil) + ' LYD')
  const fields =
    facet('style', t('Style', 'النوع'), 'shape', !q.crown && page !== 'color') +
    facet('crown', t('Color', 'اللون'), 'swatch', page === 'color' || !!q.crown) +
    facet(
      'size',
      variants.some((v) => v.chart && /^US\s/i.test(v.size))
        ? t('Size · US', 'المقاس · أمريكي')
        : t('Size', 'المقاس'),
    ) +
    (metric.length
      ? group(
          t('Head circumference · cm', 'محيط الرأس · سم'),
          metric.map((x) => choice('metric', x, '<bdi>' + e(x) + ' cm</bdi>')).join(''),
        )
      : '') +
    (p.cm || p.preferredSize
      ? `<label class="row"><input type="checkbox" name="fit" value="yes" ${q.fit ? 'checked' : ''}>${t('My size', 'مقاسي')}</label>`
      : '') +
    group(
      t('Price · LYD', 'السعر · د.ل'),
      amount('min', t('From', 'من'), 0) + amount('max', t('To', 'إلى'), ceil),
      q.min || q.max ? icon('check') : '',
    ) +
    (page !== 'ready'
      ? group(
          t('Availability', 'التوفّر'),
          [
            ['ready', t('Ready now', 'متاح الآن')],
            ['pre', t('Pre-order', 'طلب مسبق')],
          ]
            .map(([key, text]) => {
              if (q[key]) clear([key], text, text)
              return `<label class="option"><input type="checkbox" name="${key}" value="yes" ${q[key] ? 'checked' : ''}><span>${text}</span></label>`
            })
            .join(''),
          q.pre || q.ready ? icon('check') : '',
        )
      : '') +
    facet('collection', t('Collection', 'التشكيلة')) +
    facet('thread', t('Embroidery', 'التطريز'), 'swatch') +
    facet('brim', t('Brim', 'الحافة'), 'swatch') +
    facet('material', t('Material', 'الخامة')) +
    facet('height', t('Crown height', 'ارتفاع التاج'), 'height') +
    facet('closure', t('Closure', 'الإغلاق')) +
    facet('brand', t('Brand', 'الماركة')) +
    facet('league', t('League', 'الدوري')) +
    facet('curve', t('Brim shape', 'انحناء الحافة')) +
    group(
      t('Model', 'الموديل'),
      c.models
        .filter((v) => !v.equipment)
        .map((v) => choice('model', v.model, c.name(v) + ' · ' + c.color(v.crown)))
        .join(''),
    ) +
    facet('team', t('Team', 'الفريق'))
  if (q.model)
    clear(
      ['model'],
      '',
      c.models.find((v) => v.model === q.model)?.name[c.L]
        ? c.name(c.models.find((v) => v.model === q.model)!)
        : e(q.model),
    )
  if (q.fit) clear(['fit'], '', t('My size', 'مقاسي'))
  const text = t('Filters', 'تصفية'),
    order = t('Sort', 'ترتيب')
  const filter = panel(
    c,
    'filters',
    text,
    `<form class="refine" action="${c.url(page)}">${hidden({ ...(q.sort ? { sort: q.sort } : {}), ...(q.q ? { q: q.q } : {}) })}${fields}<div class="apply"><button type="button" data-clear>${t('Reset all', 'مسح الكل')}</button><button class="btn" aria-live="polite" data-results>${t('Show results', 'عرض النتائج')} (${count})</button></div></form>`,
    'tall',
  )
  const modes = [t('Gallery', 'معرض'), t('Grid', 'شبكة'), t('Compact', 'مصغّر')]
    .map(
      (x, i) =>
        `<button data-layout="${i}" aria-label="${x}" title="${x}" aria-pressed="${i === 1}">${icon(['gallery', 'grid', 'compact'][i])}</button>`,
    )
    .join('')
  const availability =
    page === 'shop'
      ? '<nav class="availabilityTabs">' +
        [
          ['', t('All', 'الكل')],
          ['ready', t('Ready to ship', 'جاهز للتسليم')],
          ['pre', t('Pre-order', 'بالحجز')],
        ]
          .map(([k, label]) => {
            const next = { ...base }
            delete next.ready
            delete next.pre
            if (k) next[k] = 'yes'
            return `<a href="${e(c.url('shop?' + new URLSearchParams(next)))}" aria-current="${(q.ready ? 'ready' : q.pre ? 'pre' : '') === k}">${label}</a>`
          })
          .join('') +
        '</nav>'
      : ''
  return `${availability}<div data-tools class="shopbar"><span data-count="${count}">${count} ${t(count === 1 ? 'style' : 'styles', '')}${c.ar ? (count === 2 ? 'موديلان' : count >= 3 && count <= 10 ? 'موديلات' : 'موديل') : ''}</span><button data-open="filters" aria-label="${text}">${icon('filter')}<span>${text}</span>${chips.length ? '<b>' + chips.length + '</b>' : ''}</button><button data-open="sort" aria-label="${order}">${icon('sort')}<span>${order}</span></button><div class="viewModes">${modes}</div></div>${chips.length ? '<div class="row applied">' + chips.join('') + a(page, t('Clear all', 'مسح الكل'), 'under') + '</div>' : ''}${filter}${panel(c, 'sort', order, `<div data-sort-menu>${sorted}</div>`, 'compactSheet')}`
}
