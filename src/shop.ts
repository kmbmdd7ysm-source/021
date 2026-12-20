import { asset } from './studio.ts'
import { silhouettes } from './silhouette.ts'
import { balances, wallet, choice } from './credit.ts'
import { layout } from './content.ts'
import { all, check, id, own, stock, type Dict, type Order, type Quote } from './model.ts'
import { prices, fingerprint, tier } from './commerce.ts'
import { e, field, fold, icon, img, select, shell, styles, tick, type Ctx } from './ui.ts'
function spin(c: Ctx, product?: Ctx['models'][number]) {
  const { t } = c
  const mesh = asset(product, 'mesh')
  if (mesh)
    return `<button data-rotate aria-label="${t('Rotate product', 'دوّر المنتج')}">3D</button><dialog id="spin" data-mesh="${e(mesh)}"><button data-close>${icon('close', t('Close', 'إغلاق'))}</button><p>${t('Drag to rotate', 'اسحب للتدوير')}</p><canvas width="900" height="600"></canvas>${field('angle', t('Rotation', 'زاوية العرض'), '325', 'range', 'min="0" max="360"')}</dialog>`
  const options = silhouettes(c, 'shade', product)
  if (!options) return ''
  return `<button data-rotate aria-label="${t('Rotate 3D sample', '3D · دوّر النموذج الثلاثي الأبعاد')}">3D</button><dialog id="spin"><button data-close>${icon('close', t('Close', 'إغلاق'))}</button><p>${t('Studio model · drag to rotate', 'نموذج تجريبي · اسحب للتدوير')}</p><canvas width="900" height="600"></canvas>${field('angle', t('Rotation', 'زاوية العرض'), '325', 'range', 'min="0" max="360"')}${options}</dialog>`
}
export function home(c: Ctx) {
  const { a, t, ar, d, models, grid, card } = c
  const operational = d.cfg.authority === 'center'
  if (operational && !models.length)
    return shell(
      c,
      t('021 is coming', 'قريباً 021'),
      '<p>' +
        t('The next collection is being prepared.', 'نجهزوا في التشكيلة الجديدة.') +
        '</p>' +
        a('contact', t('Contact us', 'تواصل معنا'), 'btn'),
    )
  const heading = (label: string, path: string) =>
    `<div class="between"><h2>${label}</h2>${a(path, t('View all', 'شوف الكل') + icon('next'), 'row')}</div>`
  const slot = (k: string) => layout(d, k, c.preview)
  const title = (k: string, def: string) => e(slot(k)?.[c.lang] || def)
  const link = (k: string, def: string) => slot(k)?.link || def
  const picks = (k: string, def: number[]) =>
    slot(k)?.sequence
      ? slot(k)!
          .sequence.split(',')
          .map((id) => d.variants[id])
          .filter(Boolean)
      : operational
        ? models.slice(0, def.length)
        : def.map((i) => models[i]).filter(Boolean)
  const artwork = (k: string, def: string) =>
    slot(k)?.image
      ? (operational ? '/catalog/' : '/p/') + e(slot(k)!.image)
      : operational
        ? (models[1] || models[0]).media[0]
        : def
  const poster = slot('poster')
  const heroItem = poster?.showcase ? d.variants[poster.showcase] : undefined
  const heroVideo = asset(heroItem, 'film')
  const line = ar ? d.cfg.hero_ar : d.cfg.hero
  return shell(
    c,
    t('Cap gallery', 'معرض الكابات'),
    `<section class="hero">
<div class="copy"><div class="eyebrow">${operational ? e(models[0].collection) : t('Studio collection', 'تشكيلة الاستوديو')} <span></span> 01</div>
<h1>${line === 'IT’S ALWAYS 021.' ? 'IT’S <br>ALWAYS <br>021.' : e(line)}</h1>
${a(d.cfg.link || 'shop', t('Shop Now', 'تسوّق توا') + icon('next'), 'btn')}</div>
<div class="show">${
      heroVideo
        ? `<video class="campaignFilm" controls muted playsinline preload="none" crossorigin="anonymous" poster="${artwork('poster', '')}" src="${e(heroVideo)}" aria-label="${title('poster', '')}"></video>`
        : poster
          ? poster.film
            ? '<video class="campaignFilm" controls muted playsinline preload="none" poster="' +
              artwork('poster', '') +
              '" src="/p/' +
              poster.film +
              '" aria-label="' +
              title('poster', '') +
              '"></video>'
            : '<img id="hero" width="1536" height="1024" fetchpriority="high" alt="' +
              title('poster', '') +
              '" src="' +
              artwork('poster', '') +
              '">'
          : operational
            ? img(models[0].media[0], models[0].name[c.L], '', true)
            : `<img id="hero" src="/p/hero.webp" srcset="/p/hero-sm.webp 768w,/p/hero.webp 1536w" sizes="(max-width:700px) 95vw,55vw" fetchpriority="high" width="1536" height="1024" alt="${t('Navy Meridian cap', 'كاب ميريديان كحلي')}">
<div class="row switch"><button data-frame="-1" aria-label="${t('Previous view', 'السابقة')}">${icon('prev')}</button><span data-caption>${t('Meridian · Midnight', 'ميريديان · كحلي')}</span><button data-frame="1" aria-label="${t('Next view', 'التالية')}">${icon('next')}</button>${spin(c, d.variants['C1-56'])}</div>`
    }${heroItem && asset(heroItem, 'mesh') ? '<div class="row switch">' + spin(c, heroItem) + '</div>' : ''}</div></section>
<section>${heading(title('arrivals', t('New Arrivals', 'وصل حديثاً')), link('arrivals', 'new'))}${grid(picks('arrivals', [1, 2, 3, 0]))}</section>
<section>${heading(title('styles', t('Shop by Style', 'تسوّق حسب النوع')), link('styles', 'styles'))}<div class="grid">${picks(
      'styles',
      [0, 4, 6, 1],
    )
      .map((v) => {
        if (!v) return ''
        return a(
          'shop?style=' + encodeURIComponent(v.style),
          img(v.media[0], '') + '<h3>' + t(v.style, styles[v.style]) + '</h3>',
        )
      })
      .join('')}</div></section>
<section class="duo">${img(artwork('featured', '/p/look0.webp'), operational ? models[0].name[c.L] : t('Coast study', 'تجربة الساحل'), 'portrait')}<div><small>${t('Featured collection', 'تشكيلة مختارة')}</small><h2>${title('featured', operational ? models[0].collection : t('The Coast', 'الساحل'))}</h2><p>${slot('featured') || operational ? '' : t('Sea air, sun-washed cotton and a deep navy crown.', 'نسمة بحر، قطن مغسول وكحلي غامق.')}</p>${a(link('featured', 'shop?collection=' + (operational ? encodeURIComponent(models[0].collection) : 'Coast')), t('Shop the collection', 'تسوّق التشكيلة') + icon('next'), 'row')}</div></section>
<section>${heading(title('edit', t('The 021 Edit', 'اختيارات 021')), link('edit', 'edit'))}<div class="duo edit"><div>${picks(
      'edit',
      [1],
    )
      .slice(0, 1)
      .map((v) => card(v))
      .join(
        '',
      )}</div>${a(link('edit', 'edit'), img(artwork('edit', '/p/look1.webp'), operational ? models[0].name[c.L] : t('The court edit', 'اختيارات الملعب'), 'portrait'))}</div></section>`,
    true,
  )
}
import { hostedPayment } from './stripe.ts'
import { documents } from './documents.ts'
import { addressPanel, served } from './shipping.ts'
import { specs } from './catalog.ts'
export function commerce(c: Ctx) {
  const {
    q,
    p,
    t,
    d,
    a,
    path,
    form,
    ar,
    money,
    name,
    color,
    state,
    heart,
    grid,
    models,
    variants,
    u,
    lang,
  } = c
  const [page, key] = path.split('/'),
    v = d.variants[key],
    display = (title: string, html: string) => shell(c, title, html)
  const serviceable = all(d.routes).filter(
    (x) =>
      x.active &&
      (page === 'product'
        ? served(x, key)
        : !['bag', 'checkout'].includes(page) || p.bag.every((i) => served(x, i.sku))),
  )
  if (['bag', 'checkout'].includes(page) && !serviceable.length)
    return display(
      t('Delivery unavailable', 'التوصيل غير متاح'),
      a('support', t('Contact us', 'تواصل معنا')),
    )
  const city =
      serviceable.find((x) => x.city === q.city)?.city ||
      serviceable.find((x) => x.city === 'Tripoli')?.city ||
      serviceable[0]?.city ||
      '',
    route = d.routes[city]
  const routes = select(
    'city',
    t('Destination', 'الوجهة'),
    Object.fromEntries(serviceable.map((x) => [x.city, ar ? x.ar : x.city])),
    city,
  )
  const bag = p.bag
  const cart = bag
    .map((i) => {
      const b = d.variants[i.sku]
      return `<div class="line">${a('product/' + i.sku, img(b.media[0], name(b)))}<div>${name(b)} · ${b.size}<br>${state(b)}${b.size !== 'OS' ? fold(t('Edit size or color', 'تعديل المقاس أو اللون'), form('reselect', select('target', t('Selection', 'اختيار'), Object.fromEntries(variants.filter((x) => x.name[0] === b.name[0]).map((x) => [x.id, color(x.crown) + ' · ' + x.size + ' · ' + state(x)])), b.id), { current: b.id }, t('Apply', 'تطبيق'), 'chip')) : ''}<div class="row">${form('bag', '', { sku: i.sku, n: '-1' }, icon('minus', t('Remove', 'انقص')), '')}${i.qty}${form('bag', '', { sku: i.sku, n: '1' }, icon('plus', t('Add', 'زيد')), '')}</div></div>${money(i.qty * b.price[route?.currency || 'LYD'], route?.currency)}</div>`
    })
    .join('')
  if (page === 'product') {
    check(v)
    const available = served(route, key)
    const currency = route?.currency || 'LYD'
    const eta = (route?.days || 0) + (v.mode === 'pre' ? +d.cfg.days : 0)
    const gallery = v.media
      .map(
        (src, i) =>
          `<button aria-pressed="${!i}" data-pic="${i}" aria-label="${t('View', 'صورة')} ${i + 1}">${img(src, '')}</button>`,
      )
      .join('')
    return shell(
      c,
      v.name[c.L],
      `<div class="duo product"><div><button class="picture" data-open="zoom" aria-label="${t('Zoom', 'تكبير')}">${img(v.media[0], name(v), 'primary', true)}${icon('zoom')}</button><div class="row thumbs">${gallery}${spin(c, v)}</div>${asset(v, 'film') ? `<video class="campaignFilm" controls muted playsinline crossorigin="anonymous" preload="none" poster="${e(v.media[0])}" src="${e(asset(v, 'film'))}" aria-label="${name(v)}"></video>` : ''}
<dialog id="zoom"><button data-close>${icon('close', t('Close', 'إغلاق'))}</button>${img(v.media[0], name(v), 'primary')}<div class="row thumbs">${gallery}</div></dialog></div>
<div class="stack"><div class="between"><b>${money(v.price[currency], currency)}</b>${heart(v)}</div>
<div class="row">${t(e(v.style), styles[v.style] || ({ travel: 'سفر', storage: 'تخزين', care: 'عناية' } as Dict<string>)[v.style] || e(v.style))} · ${color(v.crown)} ${models
        .filter((x) => x.name[0] === v.name[0] && x.model !== v.model)
        .map((x) => a('product/' + x.id + '?city=' + city, color(x.crown), 'chip'))
        .join('')}</div>
${v.description ? '<p>' + e(v.description[c.L]) + '</p>' : ''}${specs(c, v)}<div class="between">${t('Size', 'المقاس')} ${v.equipment ? '' : a('fit?model=' + v.model, icon('fit') + t('Find my fit', 'شن مقاسي؟'), 'row')}</div>
<div class="row sizes">${variants
        .filter((b) => b.model === v.model)
        .map((b) =>
          a(
            'product/' + b.id + '?city=' + city,
            e(b.size === 'OS' ? b.fit : b.size + (b.chart.startsWith('Studio sample') ? ' cm' : '')) +
              (!stock(b) ? '<small>' + state(b) + '</small>' : ''),
            b.id === key ? 'chip active' : 'chip',
          ),
        )
        .join('')}</div>
${
  available
    ? `<form class="row">${routes}<button>${t('Update', 'تحديث')}</button></form>
<p class="eta">${state(v)} ${stock(v) ? ' · ' + eta + t(' est. days · ', ' يوم تقريباً · ') + money(route.rate, route.currency) : ''}</p>
${stock(v) ? form('add', '', { sku: key }, t('Add to Bag', 'أضف للسلة') + icon('bag')) : form('remind', '', { sku: key }, t('Save restock reminder', 'ذكّرني لما يتوفر'))}`
    : '<p class="eta" role="status">' +
      t('Delivery unavailable. Ordering is paused.', 'التوصيل غير متاح. الطلب متوقف توا.') +
      '</p>'
}
<div class="row">${form('compare', '', { sku: key }, t('Compare', 'قارن'), 'chip')}${v.equipment ? '' : a('mirror/' + key, t('Mirror', 'المراية'), 'chip')}${v.equipment ? '' : a('match', t('Style it', 'نسّقه'), 'chip') + a('equipment?base=' + key, t('Compatible accessories', 'ملحقات مناسبة'), 'chip')}</div>
${fold(t('Details & care', 'التفاصيل والعناية'), '<p>' + [v.material, v.height, v.closure, v.curve, v.fit, v.sku].map(e).join(' · ') + '</p>' + e(v.care[c.L]))}
${fold(
  t('Verified reviews', 'تقييمات المشترين'),
  all(d.rows)
    .filter((r) => r.kind === 'review' && r.state === 'approved' && r.data.sku === key)
    .map((r) => e(r.data.text))
    .join('<br>') || t('No reviews yet.', 'ما فيش تقييمات توا.'),
)}</div></div>
<h2>${t('More to explore', 'اختيارات ثانية')}</h2>${grid([...new Set([...(v.related || []).map((k) => d.variants[k]).filter(Boolean), ...models.filter((x) => x.model !== v.model && stock(x) > 0)])].slice(0, 4))}
${p.recent.length ? '<h2>' + t('Recently viewed', 'شفتها مؤخراً') + '</h2>' + grid(p.recent.map((k) => d.variants[k])) : ''}`,
    )
  }
  function totals(x: Quote, receipt = false) {
    const m = (n: number) => money(n, x.currency)
    return `<dl>${[
      [t('Items', 'المنتجات'), x.lines.reduce((n, l) => n + l.price * l.qty, 0)],
      [t('Discount', 'الخصم'), -x.discount],
      [t('Shipping', 'الشحن'), x.shipping],
      [t('Wrapping', 'التغليف'), x.pack],
      [t('Known tax', 'الضريبة المعروفة'), x.tax],
      [t('Total', 'المجموع'), x.total],
      [receipt ? t('Collected', 'المقبوض') : t('Due now', 'المطلوب توا'), x.due],
      [t('Balance', 'الباقي'), x.total - x.due],
    ]
      .map(([k, v]) => '<div class="between"><dt>' + k + '</dt><dd>' + m(+v) + '</dd></div>')
      .join('')}</dl>`
  }
  if (page === 'bag' || page === 'checkout') {
    const bagTitle = t('Your bag', 'سلّتك')
    const current = all(d.orders).find((o) => o.owner === u && o.status === 'holding')
    if (current)
      return display(
        bagTitle,
        a('order/' + current.id, t('Resume or cancel payment', 'كمّل الدفع أو ألغِ الحجز'), 'btn'),
      )
    if (!bag.length)
      return display(
        bagTitle,
        '<p>' +
          t('Your bag is empty.', 'سلتك فاضية.') +
          '</p>' +
          a('shop', t('Shop now', 'تسوّق توا'), 'btn'),
      )
    check(route?.active)
    const pre = bag.some((x) => d.variants[x.sku].mode === 'pre'),
      mixed = pre && bag.some((x) => d.variants[x.sku].mode === 'ready')
    const methods: Dict<string> = {
      card: 'Visa / Mastercard',
      ...(p.member && wallet(d, u, route.currency) > 0
        ? { credit: t('Store credit · full amount', 'رصيد المتجر · المبلغ كامل') }
        : {}),
      ...(route.currency === 'LYD'
        ? {
            local: t('Libyan card', 'بطاقة محلية'),
            bank: t('Bank transfer', 'تحويل مصرفي'),
            ...(route.cod && !pre ? { cod: t('Cash on delivery', 'الدفع عند الاستلام') } : {}),
          }
        : { apple: 'Apple Pay', google: 'Google Pay' }),
    }
    for (const option in methods)
      if (
        option !== 'credit' &&
        (!d.cfg.methods.split(',').includes(option) ||
          (d.cfg.authority === 'center' && !['bank', 'cod'].includes(option)))
      )
        delete methods[option]
    if (!Object.keys(methods).length)
      return display(
        bagTitle,
        cart +
          '<p role="status">' +
          t(
            'Payment is unavailable for this destination. Your bag is saved.',
            'الدفع مش متاح للوجهة هذي توا. سلّتك محفوظة.',
          ) +
          '</p>' +
          a('support', t('Contact us', 'تواصل معنا')),
      )
    if (!q.method) q.method = Object.keys(methods)[0]
    const count = bag.reduce((n, i) => n + i.qty, 0)
    const packs = {
      standard: t('Signature', 'عادي'),
      ...(count === 1 && !pre && !d.variants[bag[0].sku].equipment && Number(d.cfg.gift) > 0
        ? { gift: t('Gift wrap', 'تغليف هدية') }
        : {}),
      ...([2, 3].includes(count) &&
      bag.every(
        (i) => !d.variants[i.sku].equipment && !['Bucket', 'Beanie'].includes(d.variants[i.sku].style),
      )
        ? { box: t('Box of 2 or 3 · save ', 'علبة قطعتين أو ثلاثة · وفّر ') + d.cfg.percent + '%' }
        : {}),
      ...(tier(d, u) === 3 && count === 1 && !d.variants[bag[0].sku].equipment && Number(d.cfg.black) > 0
        ? { black: '021 Black' }
        : {}),
    }
    const options = `<form class="stack" action="/${lang}/checkout">${routes}${select('method', t('Payment method', 'طريقة الدفع'), Object.fromEntries(Object.entries(methods).filter(([k]) => k === 'credit' || d.cfg.methods.split(',').includes(k))), q.method)}
${select('wrap', t('Packaging', 'العلبة'), packs, q.wrap)}<button type="button" data-preview>${t('Preview box', 'معاينة العلبة')}</button><img hidden id="boxlook" src="/pack/single.png" alt="${t('Packaging prototype', 'نموذج علبة')}" data-size="${
      ['single', 'double', 'triple'][
        Math.min(
          3,
          bag.reduce((s, x) => s + x.qty, 0),
        ) - 1
      ]
    }">${mixed ? select('plan', t('Dispatch', 'الإرسال'), { all: t('Wait for all', 'شحنة وحدة'), split: t('Ready first', 'الجاهز أولاً') }, q.plan) : ''}
${pre && +d.cfg.deposit ? tick('deposit', d.cfg.deposit + t('% advance', '٪ عربون'), !!q.deposit) : ''}
${field('coupon', t('Coupon', 'كود خصم'), q.coupon, 'text', 'maxlength="24"')}<button class="btn">${page === 'bag' ? t('Guest checkout', 'شراء كضيف') : t('Update quote', 'حدّث الحساب')}</button></form>`
    let x: Quote
    try {
      x = prices(d, q, bag, u)
    } catch {
      return display(
        bagTitle,
        cart +
          '<p role="alert">' +
          t(
            'Check availability, route, coupon and packaging.',
            'راجع التوفر والوجهة والكوبون والتغليف.',
          ) +
          '</p>' +
          options,
      )
    }
    const first = d.variants[bag[0].sku]
    const suggested = models
      .filter(
        (v) =>
          v.mode === 'ready' &&
          stock(v) > 0 &&
          !['Bucket', 'Beanie'].includes(v.style) &&
          !bag.some((i) => d.variants[i.sku].model === v.model) &&
          v.crown !== first.crown,
      )
      .sort(
        (a, b) =>
          Number(b.thread === first.crown || b.crown === first.thread) -
          Number(a.thread === first.crown || a.crown === first.thread),
      )
      .slice(0, 2)
    const pair =
      page === 'bag' &&
      !['Bucket', 'Beanie'].includes(first.style) &&
      bag.reduce((s, l) => s + l.qty, 0) < 3
        ? fold(
            t('Build your box · pairing colors', 'كوّن علبتك · ألوان متناسقة'),
            '<p>' +
              t(
                'Match the embroidery or try a contrasting crown. Select Box to see savings.',
                'نسّق مع التطريز أو جرّب لون مختلف. اختار العلبة وشوف التوفير.',
              ) +
              '</p>' +
              grid(suggested),
          )
        : ''
    const review = `<p>${x.parcelDays.join(' / ')} ${t('estimated days', 'يوم تقريباً')} · ${e(x.route.carrier)}</p>
${
  mixed
    ? ['all', 'split']
        .map((plan, i) => {
          const r = prices(d, { ...q, plan, wrap: 'standard' }, bag, u)
          return (
            '<p>' +
            [t('Together', 'مع بعض'), t('Ready first', 'الجاهز أولاً')][i] +
            ' · ' +
            money(r.shipping, r.currency) +
            ' · ' +
            r.parcelDays
              .map((n) => new Date(Date.now() + 86400000 * n).toLocaleDateString(lang))
              .join(' / ') +
            '</p>'
          )
        })
        .join('')
    : ''
}
${totals(x)}<small>${x.currency === 'USD' ? t('Import charges may apply.', 'قد تنطبق رسوم جمركية.') : ''} ${pre ? d.cfg.days + t(' supplier days from ', ' يوم توريد من ') + (x.start === 'payment' ? t('payment', 'الدفع') : t('supplier confirmation', 'تأكيد المورّد')) + ' + ' + route.days + t(' local days. Balance before dispatch. If sourcing fails, full refund.', ' يوم للتوصيل. الباقي قبل الشحن. لو التوريد فشل نرجعوا المبلغ كامل.') : ''}</small>`
    const saved = addressPanel(c, city)
    const details =
      '<h2>' +
      t('Delivery details', 'بيانات التوصيل') +
      '</h2>' +
      field(
        'address',
        t('Delivery address', 'عنوان التوصيل'),
        saved.address,
        'text',
        'required minlength="5" maxlength="300" autocomplete="street-address"',
      ) +
      '<button type="button" class="chip" data-pin>' +
      t('Use my location', 'أضف موقعي') +
      '</button><small id="pin-status" role="status"></small>' +
      field(
        'phone',
        t('Phone with country code', 'الهاتف بمفتاح الدولة'),
        saved.phone,
        'tel',
        'required maxlength="25" inputmode="tel" autocomplete="tel" data-local="' +
          (x.currency === 'LYD') +
          '"',
      ) +
      '<small data-checkout-help role="alert"></small>' +
      tick('remember', t('Remember on this device', 'احفظ على الجهاز')) +
      tick(
        'confirmed',
        d.cfg.authority === 'center'
          ? t('I reviewed this order and the total.', 'راجعت الطلب والمبلغ الإجمالي.')
          : t('I reviewed this test order. No real charges.', 'راجعت الطلب التجريبي. مافيش دفع حقيقي.'),
        false,
        true,
      )
    return display(
      page === 'bag' ? bagTitle : t('Checkout', 'تأكيد الطلب'),
      `<div class="duo start checkout"><div>${cart}${pair}${a('gift', t('Let them choose their size', 'خلّيهم يختاروا المقاس'), 'row')}${page === 'checkout' ? fold(t('Change delivery or payment', 'غيّر التوصيل أو الدفع'), options) : options}</div><div class="summary"><h2>${t('Order summary', 'ملخص الطلب')}</h2>${balances(c)}${review}${page === 'checkout' ? saved.list + form('hold', details, { ...q, quote: fingerprint(x), key: id() }, d.cfg.authority === 'center' ? t('Confirm order', 'تأكيد الطلب') : t('Confirm test order', 'تأكيد الطلب التجريبي')) : ''}</div></div>`,
    )
  }
  if (page === 'orders') {
    return display(
      t('Your orders', 'طلباتك'),
      `<form action="/${lang}/track" class="row">${field('code', t('Private tracking code', 'رمز التتبّع الخاص'))}<button class="btn">${t('Track', 'تتبّع')}</button></form>` +
        all(d.orders)
          .filter((o) => o.owner === u)
          .map((o) => a('order/' + o.id, o.id + ' · ' + e(o.status), 'line'))
          .join(''),
    )
  }
  if (page === 'order' || page === 'track') {
    let o: Order
    if (page === 'track') {
      const found = all(d.orders).find((x) => x.track === q.code && Date.now() < x.at + 90 * 86400000)
      check(found, 'Link expired / انتهت صلاحية الرابط')
      o = found
    } else o = own(d.orders[key], u)
    const labels: Dict<string> = {
      received: 'استلمنا الطلب',
      packing: 'التجهيز',
      inbound: 'في الطريق لليبيا',
      arrived: 'وصل ليبيا',
      supplier: 'تأكيد المورد',
      warehouse: 'المخزن',
      courier: 'مع المندوب',
      delivered: 'تم التوصيل',
      paid: 'مدفوع',
      confirmed: 'مؤكد',
      holding: 'محجوز',
      pending: 'بانتظار الدفع',
      expired: 'انتهى',
      cancelled: 'ملغي',
      cod: 'عند الاستلام',
      complete: 'مكتمل',
      deposit: 'عربون',
      review: 'قيد المراجعة',
      delay: 'تأخير',
      tracking: 'تتبّع',
      failed: 'تعذّر التسليم',
      retry: 'إعادة المحاولة',
      returning: 'راجع للمخزن',
      returned: 'استلام المرتجع',
    }
    const tr = (s: string) => e(ar ? labels[s] || s : s)
    const timeline = o.parcels
      .map(
        (x, i) =>
          '<h3>' +
          t('Parcel ', 'شحنة ') +
          (i + 1) +
          ' · ' +
          new Date(x.eta).toLocaleDateString(lang) +
          '</h3><ol>' +
          x.history
            .map(
              (h) =>
                '<li>' +
                new Date(h.at).toLocaleDateString(lang) +
                ' · ' +
                tr(h.stage) +
                ' ' +
                e(h.note) +
                '</li>',
            )
            .join('') +
          '</ol>',
      )
      .join('')
    if (page === 'track') return display(o.id, tr(o.status) + timeline)
    const bank = o.method === 'bank',
      pay = o.status === 'holding' || (o.status === 'confirmed' && ['deposit', 'review'].includes(o.pay))
    const details = { order: o.id }
    return display(
      t('Order receipt', 'إيصال الطلب'),
      `<div class="duo start"><div><bdi>${o.id}</bdi> · ${tr(o.status)} · ${tr(o.pay)}
${o.lines.map((l, i) => '<p>' + name(d.variants[l.sku]) + ' · ' + l.sku + ' × ' + l.qty + ' · ' + (l.parcel + 1) + '</p>' + (o.status === 'confirmed' && l.phase === 'allocated' && o.lines.length > 1 ? form('cancel', '', { ...details, index: String(i) }, t('Cancel line', 'ألغِ القطعة'), 'chip') : '')).join('')}
${totals({ ...o, due: Math.max(0, o.paid - o.refunded) }, true)}
${bank && pay && o.transfer ? '<section class="transfer"><h2>' + t('Bank transfer', 'تحويل مصرفي') + '</h2><p>' + e(o.transfer.bank) + ' · ' + e(o.transfer.holder) + '</p><bdi>' + e(o.transfer.account) + '</bdi><p>' + money(o.status === 'holding' ? o.due : o.total - o.paid, o.currency) + '</p></section>' : ''}
${pay ? (hostedPayment(o) ? form('hosted', '', details, t('Open Stripe test checkout', 'الدفع التجريبي عبر Stripe')) : bank ? (o.receipt ? t('Under review', 'قيد المراجعة') : form('proof', field('photo', t('Private receipt · JPEG or PNG', 'إيصال خاص'), '', 'file', 'required accept="image/jpeg,image/png"'), details, t('Submit for review', 'أرسل للمراجعة'))) : `<p>${e(o.method)} · ${t('Sandbox', 'تجريبي')} · ${money(o.status === 'holding' ? o.due : o.total - o.paid, o.currency)}</p>${form('sandbox', '', details, t('Approve test payment', 'وافق على الدفع التجريبي'))} ${o.status === 'holding' ? form('sandbox', '', { ...details, fail: '1' }, t('Test decline', 'جرّب الرفض'), 'chip') : ''}`) : ''}
${o.status === 'holding' ? '<p data-time="' + o.expires + '"></p>' : ''}
${['holding', 'confirmed'].includes(o.status) && o.parcels.every((x) => x.stage === 'received') ? form('cancel', '', details, t('Cancel order', 'إلغاء الطلب'), 'chip') : ''}
<details><summary>${t('Private tracking code', 'رمز التتبّع الخاص')}</summary><code>${o.track}</code></details>
<button data-print>${t('Print receipt', 'اطبع الإيصال')}</button> · ${a('support?order=' + o.id, t('Get help', 'المساعدة'))}
${documents(c, o)}${choice(c, o)}${balances(c)}
${form('reorder', '', details, t('Reorder', 'إعادة الطلب'), 'chip')}</div><div>${timeline}${all(d.rows)
        .filter(
          (r) =>
            r.kind === 'packing' && r.data.order === o.id && r.state === 'published' && r.owner === u,
        )
        .map((r) => img('/private/' + r.id, t('Packing', 'التغليف')))
        .join('')}</div></div>`,
    )
  }
}
