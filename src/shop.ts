import {
  estimate,
  waitingInstructions,
  paymentFields,
  breakdown,
  orderETA,
  historyPanel,
  myPayments,
} from './payment-view.ts'
import {
  needsDetails,
  depositRate,
  schedules,
  outstanding,
  options as availablePayments,
} from './payments.ts'
import { styleStrip, labelFor } from './listing.ts'
import { asset } from './studio.ts'
import { silhouettes } from './silhouette.ts'
import { balances, choice } from './credit.ts'
import { layout } from './content.ts'
import { roundedRatio, all, check, id, own, stock, type Dict, type Order, type Quote } from './model.ts'
import { prices, fingerprint, tier } from './commerce.ts'
import {
  days,
  panel,
  emptyState,
  e,
  field,
  fold,
  icon,
  img,
  select,
  shell,
  measuring,
  dismiss,
  tick,
  type Ctx,
} from './ui.ts'
function spin(c: Ctx, product?: Ctx['models'][number]) {
  const { t } = c
  const mesh = asset(product, 'mesh')
  if (mesh)
    return `<button data-rotate aria-label="${t('Rotate product', 'دوّر المنتج')}">${icon('cube')}<span dir="ltr">3D</span></button><dialog id="spin" data-mesh="${e(mesh)}"><button data-close>${icon('close', t('Close', 'إغلاق'))}</button><p>${t('Drag to rotate', 'اسحب للتدوير')}</p><canvas width="900" height="600"></canvas>${field('angle', t('Rotation', 'زاوية العرض'), '325', 'range', 'min="0" max="360"')}</dialog>`
  const options = silhouettes(c, 'shade', product)
  if (!options) return ''
  return `<button data-rotate aria-label="${t('Rotate 3D sample', '3D · دوّر النموذج الثلاثي الأبعاد')}">${icon('cube')}<span dir="ltr">3D</span></button><dialog id="spin"><button data-close>${icon('close', t('Close', 'إغلاق'))}</button><p>${t('Studio model · drag to rotate', 'نموذج تجريبي · اسحب للتدوير')}</p><canvas width="900" height="600"></canvas>${field('angle', t('Rotation', 'زاوية العرض'), '325', 'range', 'min="0" max="360"')}${options}</dialog>`
}
export function home(c: Ctx) {
  const { a, t, ar, d, models, grid, card } = c
  const gallery =
    galleryActive(d) &&
    ['C1-58', 'C9-58', 'P75-OS', 'C5-OS'].every((key) => d.variants[key]?.media.length >= 2)
  const operational = d.cfg.authority === 'center' && !gallery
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
    `<div class="between"><h2>${label}</h2>${a(path, t('View all', 'عرض الكل') + icon('next'), 'row')}</div>`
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
      ? (d.cfg.authority === 'center' ? '/catalog/' : '/p/') + e(slot(k)!.image)
      : operational
        ? (models[1] || models[0]).media[0]
        : def
  const poster = slot('poster')
  const heroItem = poster?.showcase ? d.variants[poster.showcase] : undefined
  const heroVideo = asset(heroItem, 'film')
  const line = ar ? d.cfg.hero_ar : d.cfg.hero
  const frames = gallery
    ? ['C1-58', 'C9-58'].flatMap((id) => {
        const v = d.variants[id]
        return v.media
          .slice(0, 2)
          .map((src) => ({ src: publishedPhoto(src) || src, label: v.name[c.L] }))
      })
    : []
  const arrivals = picks('arrivals', gallery ? [1, 2, 8, 0] : [1, 2, 3, 0]).filter(
    (v) => v.publication === 'display' || stock(v) > 0,
  )
  const looks = slot('styles')?.sequence ? picks('styles', []) : models
  const edit = gallery
    ? [d.variants['P75-OS'], d.variants['C5-OS']]
    : slot('edit')?.sequence
      ? picks('edit', [])
      : models
          .filter((v) => !arrivals.some((x) => v.model === x.model) && !v.equipment && stock(v) > 0)
          .slice(0, 2)
  const feature = models.find((x) => !!x.collection)
  return shell(
    c,
    t('Cap gallery', 'معرض القبعات'),
    `<section class="hero">
<div class="copy"><div class="eyebrow">${operational ? e(models[0].collection) : gallery ? t('021 Collection', 'تشكيلة 021') : t('Studio collection', 'تشكيلة الاستوديو')} <span></span> 01</div>
<h1>${line === 'IT’S ALWAYS 021.' ? 'IT’S <br>ALWAYS <br>021.' : e(line)}</h1>
${a(d.cfg.link || 'shop', t('Shop Now', 'تسوّق الآن') + icon('next'), 'btn')}</div>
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
            : `<a data-hero-link ${gallery ? 'data-frames="' + e(JSON.stringify(frames)) + '"' : ''} href="/${c.lang}/product/C1-58"><img id="hero" src="${frames[0]?.src || '/p/hero.webp'}" ${gallery ? '' : 'srcset="/p/hero-sm.webp 768w,/p/hero.webp 1536w" sizes="(max-width:700px) 95vw,55vw"'} fetchpriority="high" width="1536" height="1024" alt="${gallery ? e(frames[0].label) : t('Navy Meridian cap', 'كاب ميريديان كحلي')}"></a>
<div class="row switch"><button data-frame="-1" aria-label="${t('Previous view', 'السابقة')}">${icon('prev')}</button><span data-caption aria-live="polite">${gallery ? e(frames[0].label) : t('Meridian · Midnight', 'ميريديان · كحلي')}</span><button data-frame="1" aria-label="${t('Next view', 'التالية')}">${icon('next')}</button>${spin(c, d.variants['C1-56'])}</div>`
    }${heroItem && asset(heroItem, 'mesh') ? '<div class="row switch">' + spin(c, heroItem) + '</div>' : ''}</div></section>
${arrivals.length ? `<section>${heading(title('arrivals', t('New Arrivals', 'وصل حديثاً')), link('arrivals', 'new'))}${grid(arrivals)}</section>` : ''}
${looks.some((v) => !v.equipment) ? `<section>${heading(title('styles', t('Shop by Style', 'تسوّق حسب النوع')), link('styles', 'styles'))}${styleStrip(c, looks)}</section>` : ''}
${feature || slot('featured') ? `<section class="duo collectionStory">${img(artwork('featured', '/p/look0.webp'), operational ? (feature || models[0]).name[c.L] : gallery ? e(d.variants['C5-OS'].name[c.L]) : t('Coast study', 'تشكيلة الساحل'), 'portrait')}<div><span class="kicker">${t('Featured collection', 'تشكيلة مختارة')}</span><h2>${title('featured', operational ? feature?.collection || '021' : gallery ? t('Streetwear', 'ستايل الشارع') : t('The Coast', 'الساحل'))}</h2>${slot('featured') || operational ? '' : '<p>' + (gallery ? t('AMIRI, Hellstar and Supreme. Explore the collection by color and fit.', 'أميري وهيلستار وسوبريم. اختار من التشكيلة حسب اللون والقصّة.') : t('Soft, sun-washed cotton in deep navy.', 'نسمة بحر، قطن مغسول وكحلي غامق.')) + '</p>'}${a(link('featured', 'shop?collection=' + (operational ? encodeURIComponent(feature?.collection || '') : gallery ? 'Streetwear' : 'Coast')), t('Shop the collection', 'تسوّق التشكيلة') + icon('next'), 'under')}</div></section>` : ''}
${
  edit.length
    ? `<section>${heading(title('edit', t('The 021 Edit', 'اختيارات 021')), link('edit', 'edit'))}<div class="curated">${a(link('edit', 'edit'), img(artwork('edit', '/p/look1.webp'), operational ? edit[0].name[c.L] : gallery ? e(edit[0].name[c.L]) : t('The court edit', 'اختيارات الملعب'), 'portrait'))}<div class="picks">${edit
        .slice(0, 2)
        .map((v) => card(v))
        .join('')}</div></div></section>`
    : ''
}`,
    true,
  )
}
import { hostedPayment } from './stripe.ts'
import { documents } from './documents.ts'
import { addressPanel, served } from './shipping.ts'
import { galleryActive, publishedPhoto } from './gallery.ts'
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
  if (
    ['bag', 'checkout'].includes(page) &&
    !serviceable.length &&
    !(page === 'bag' && !p.bag.length && d.cfg.gallery)
  )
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
  if (page === 'shared' && q.items) {
    const skus = [...new Set(q.items.split(','))].slice(0, 12)
    const chosen = variants.filter((v) => skus.includes(v.id))
    return display(
      t('Shared picks', 'اختيارات مشتركة'),
      chosen.length
        ? grid(chosen)
        : emptyState(
            'bag',
            t('These items are no longer listed.', 'هذه المنتجات غير متاحة حالياً.'),
            a('shop', t('Shop', 'تسوّق'), 'under'),
          ),
    )
  }
  const later = (p.later || [])
    .map((i) => {
      const v = d.variants[i.sku]
      return `<div class="savedLine">${v ? a('product/' + i.sku, img(v.media[0], name(v))) : ''}<div>${v ? name(v) + ' · ' + labelFor(c, v.size) + ' × ' + i.qty : ''}<div class="row">${v && stock(v) >= i.qty ? form('restore-item', '', { sku: i.sku }, t('Move to bag', 'رجّع للسلة'), 'under') : t('Unavailable', 'غير متاح')}${form('restore-item', '', { sku: i.sku, remove: '1' }, icon('remove', t('Remove', 'حذف')), 'plain')}</div></div></div>`
    })
    .join('')
  const savedPanel = later ? fold(t('Saved for later', 'محفوظة لبعدين'), later, true) : ''
  const shareBag =
    page === 'bag' && bag.length
      ? fold(
          t('Share selected items', 'مشاركة منتجات من السلة'),
          `<div class="shareItems">${bag.map((i) => `<label><input type="checkbox" data-share-item value="${e(i.sku)}">${name(d.variants[i.sku])} · ${labelFor(c, d.variants[i.sku].size)}</label>`).join('')}<small>${t('Only the selected variants are shared.', 'نشاركوا القطع والمقاسات اللي تختارها بس.')}</small><button type="button" class="chip" data-share-bag disabled>${icon('share')}${t('Share', 'مشاركة')}</button></div>`,
        )
      : ''
  const cart = bag
    .map((i) => {
      const b = d.variants[i.sku]
      const alternatives = variants.filter(
        (x) =>
          x.name[0] === b.name[0] && x.brand === b.brand && x.style === b.style && x.height === b.height,
      )
      const edit =
        alternatives.length > 1
          ? fold(
              t('Edit', 'تعديل'),
              form(
                'reselect',
                select(
                  'target',
                  t('Color and size', 'اللون والمقاس'),
                  Object.fromEntries(
                    alternatives.map((x) => [
                      x.id,
                      color(x.crown) + ' · ' + labelFor(c, x.size) + ' · ' + state(x),
                    ]),
                  ),
                  b.id,
                ),
                { current: b.id },
                t('Apply', 'تطبيق'),
                'chip',
              ),
            )
          : ''
      return `<div class="line cartLine" data-qty="${i.qty}">${a('product/' + i.sku, img(b.media[0], name(b)))}<div><div class="between"><b>${name(b)}</b>${money(i.qty * b.price[route?.currency || 'LYD'], route?.currency)}</div><small>${color(b.crown)} · ${labelFor(c, b.size)} · ${state(b)}</small><div class="quantity"><div>${form('bag', '', { sku: i.sku, n: '-1' }, icon('minus', t('Decrease', 'تقليل الكمية')), '')}<bdi>${i.qty}</bdi>${form('bag', '', { sku: i.sku, n: '1' }, icon('plus', t('Increase', 'زيادة الكمية')), '')}</div>${form('bag', '', { sku: i.sku, n: String(-i.qty) }, icon('remove', t('Remove', 'احذف')), '')}</div><div class="between cartActions">${edit}${page === 'bag' ? form('later', '', { sku: i.sku }, t('Save for later', 'احفظ لوقت لاحق'), 'under') : ''}</div></div></div>`
    })
    .join('')
  if (page === 'product') {
    if (!v)
      return display(
        t('Cap unavailable', 'القبعة غير متاحة'),
        emptyState(
          'cap',
          t('This item is no longer available.', 'هذا المنتج غير متاح حالياً.'),
          a('shop', t('All caps', 'جميع القبعات'), 'btn'),
        ),
      )
    const available = v.publication !== 'display' && served(route, key),
      currency = route?.currency || p.currency || 'LYD'
    const reservable =
      available &&
      v.mode === 'pre' &&
      stock(v) > 0 &&
      currency === 'LYD' &&
      schedules(d).split &&
      availablePayments(d, route, 'initial').length &&
      availablePayments(d, route, 'balance').length
    const advance = reservable
      ? money(roundedRatio(v.price[currency], depositRate(d), 100), currency)
      : ''
    const promise =
      v.publication === 'display' && v.mode === 'pre' && d.cfg.preModels?.split(',').includes(v.model)
        ? '<p class="reserveHint">' +
          t(
            'Pre-order only. Sourcing takes ' +
              d.cfg.days +
              ' days after the ' +
              depositRate(d) +
              '% deposit is verified. Reservations are not open yet.',
            'بالحجز فقط. مدة التوريد ' +
              d.cfg.days +
              ' يوماً بعد تأكيد العربون البالغ ' +
              depositRate(d) +
              '٪. لم يبدأ استقبال الحجوزات بعد.',
          ) +
          '</p>'
        : reservable
          ? `<p class="reserveHint">${t('Reserve for ', 'احجز الآن بدفعة قدرها ')}${advance}${t(' and pay the rest on arrival.', ' والباقي عند الاستلام.')}</p>`
          : ''
    const deliveryInfo = available && stock(v) ? estimate(c, route, v.mode === 'pre') : state(v)
    const gallery = v.media
      .map(
        (src, i) =>
          `<button aria-pressed="${!i}" data-pic="${i}" aria-label="${t('View', 'صورة')} ${i + 1}">${img(src, '')}</button>`,
      )
      .join('')
    const sizes = variants.filter((x) => x.model === v.model)
    const colors = models.filter(
      (x) =>
        x.brand === v.brand &&
        x.name[0] === v.name[0] &&
        x.style === v.style &&
        x.closure === v.closure &&
        x.height === v.height &&
        x.team === v.team,
    )
    const itemLink = (id: string) => 'product/' + id + '?city=' + encodeURIComponent(city)
    const guide = t('Fit guide', 'دليل المقاس')
    const summary = `<div class="quickInfo"><div class="kicker">${[v.brand === 'Studio sample' ? '021' : e(v.brand), e(v.team), labelFor(c, v.style)].filter(Boolean).join(' · ')}</div>
    <h1>${name(v)}</h1><div class="between"><strong class="price">${money(v.price[currency], currency)}</strong><small>${state(v)}</small></div>${promise}</div>`
    const options = `<div class="picksInfo">
    <div class="between"><span>${t('Color', 'اللون')} · ${color(v.crown)}</span><div class="swatches">${colors
      .map((x) => {
        const target = variants.find((b) => b.model === x.model && b.size === v.size) || x
        return `<a aria-label="${color(x.crown)}" aria-current="${x.model === v.model}" href="${e(c.url(itemLink(target.id)))}" class="swatchLink ${x.model === v.model ? 'selected' : ''}">${img(target.media[0], color(x.crown))}</a>`
      })
      .join('')}</div></div>
    <div class="between"><span>${t('Size', 'المقاس')}</span>${v.equipment ? '' : `<button class="under" data-open="measure">${icon('fit')}${guide}</button>`}</div>
    <div class="row sizes">${sizes.map((b) => a(itemLink(b.id), '<bdi>' + e(b.size === 'OS' ? b.fit : b.size + (b.chart.startsWith('Studio sample') ? ' cm' : '')) + '</bdi>' + (!stock(b) ? '<small>' + state(b) + '</small>' : ''), b.id === key ? 'chip active' : 'chip')).join('')}</div></div>`
    const reminder = all(d.rows).find(
      (r) =>
        r.owner === u &&
        r.kind === 'reminder' &&
        r.data.sku === key &&
        r.state === 'active' &&
        r.until > Date.now(),
    )
    const add = available
      ? stock(v)
        ? form('add', '', { sku: key }, t('Add to bag', 'أضف إلى السلة') + icon('bag'))
        : reminder
          ? form(
              'remove',
              '',
              { key: reminder.id },
              icon('check') + t('Size alert saved · remove', 'تم تفعيل تنبيه المقاس · إلغاء'),
              'chip',
            )
          : form(
              'remind',
              '',
              { sku: key },
              icon('bell') + t('Notify me for ', 'أبلغني عند توفر المقاس ') + labelFor(c, v.size),
            )
      : emptyState(
          'delivery',
          t('Delivery is unavailable for this item.', 'التوصيل غير متاح لهذا المنتج.'),
          a(
            'support?interest=' + encodeURIComponent(key),
            t('Ask about this size', 'استفسر عن توفر هذا المقاس'),
            'under',
          ),
        )
    const reviews = all(d.rows).filter(
      (r) => r.kind === 'review' && r.state === 'approved' && r.data.sku === key,
    )
    const recent = p.personal
      ? p.recent.map((k) => d.variants[k]).filter((x) => x && x.model !== v.model)
      : []
    const related = [
      ...new Set([
        ...(v.related || []).map((k) => d.variants[k]).filter(Boolean),
        ...models.filter((x) => x.model !== v.model && stock(x) > 0),
      ]),
    ]
      .filter((x) => x.model !== v.model && stock(x) > 0)
      .slice(0, 4)
    const material = [v.material, v.height, v.closure, v.curve]
      .filter((k) => k && k !== '—')
      .map((k) => labelFor(c, k))
      .join(' · ')
    const shipping =
      a('policies', icon('help') + t('Purchase terms', 'شروط الشراء'), 'linkRow') +
      a('shipping', icon('delivery') + t('Delivery details', 'تفاصيل التوصيل'), 'linkRow') +
      a('returns', icon('returns') + t('Returns & exchanges', 'الإرجاع والاستبدال'), 'linkRow')
    const guideBody =
      measuring(c) +
      sizes
        .map(
          (b) =>
            `<div class="between sizeLine"><bdi>${labelFor(c, b.size)}</bdi><bdi>${b.chart && b.cm.length === 2 ? e(b.cm.join('–') + ' cm') : e(b.fit)}</bdi></div>`,
        )
        .join('') +
      a(
        'fit?model=' + encodeURIComponent(v.model),
        icon('measure') + t('Find my size', 'اعرف مقاسي'),
        'btn',
      )
    const fitFacts = [
      [t('Fit', 'القصّة'), v.style],
      [t('Crown', 'ارتفاع التاج'), v.height],
      [t('Brim', 'انحناء الحافة'), v.curve],
      [t('Closure', 'الإغلاق'), v.closure],
      [t('Head circumference', 'محيط الرأس'), v.cm.length ? v.cm.join('–') + ' cm' : v.fit],
    ]
      .filter(([, x]) => x && x !== '—')
      .map(([k, x]) => `<div class="between sizeLine">${k}<bdi>${labelFor(c, x)}</bdi></div>`)
      .join('')
    const faq = fold(
      t('Questions about this cap', 'أسئلة على الكاب'),
      (!v.equipment
        ? fold(
            t('How do I find my size?', 'كيف نعرف مقاسي؟'),
            `<button class="under" data-open="measure">${guide}</button>`,
          )
        : '') +
        (available && stock(v)
          ? fold(t('When will my order arrive?', 'متى يصل طلبي؟'), deliveryInfo)
          : '') +
        (reservable
          ? fold(
              t('Can I pay ' + depositRate(d) + '% now?', 'هل يمكنني دفع ' + depositRate(d) + '% الآن؟'),
              promise +
                t(
                  'We calculate the deposit after discounts and confirm your reservation once we verify payment. Delivery costs extra.',
                  'يُحسب العربون بعد الخصم. يتأكد الحجز بعد التحقق من الدفع. تُحسب رسوم التوصيل بشكل منفصل.',
                ),
            )
          : '') +
        (!v.equipment
          ? fold(
              t('Can I exchange my size?', 'هل يمكنني تغيير المقاس؟'),
              a('returns', t('Check the current exchange policy', 'راجع شروط التبديل الحالية'), 'under'),
            )
          : ''),
    )
    return shell(
      c,
      v.name[c.L],
      `<div class="between productNav"><a data-smart-back href="/${lang}/shop" class="row">${icon('prev')}${t('Shop', 'المتجر')}</a>
    <div class="row">${form('compare', '', { sku: key }, icon('compare', t('Compare', 'قارن')), 'plain')}${heart(v)}<button data-share-product aria-label="${t('Share', 'مشاركة')}">${icon('share')}</button></div></div>
    <div class="duo start product"><div class="productGallery">
    ${v.media.length ? `<button class="picture" data-open="zoom" aria-label="${t('Zoom', 'تكبير')}">${img(v.media[0], name(v), 'primary', true)}${icon('zoom')}</button>` : emptyState('cap', t('Image unavailable', 'الصورة غير متاحة'))}
    <div class="row thumbs">${gallery}</div><div class="galleryTools">${spin(c, v)}${v.equipment ? '' : a('mirror/' + key, icon('mirror') + t('Virtual Mirror', 'المرآة الافتراضية'), 'row')}</div>
    ${asset(v, 'film') ? `<video class="campaignFilm" controls muted playsinline crossorigin="anonymous" preload="none" poster="${e(v.media[0])}" src="${e(asset(v, 'film'))}" aria-label="${name(v)}"></video>` : ''}
    ${v.media.length ? `<dialog id="zoom"><div class="between panelTop"><strong>${name(v)}</strong><div class="row"><button data-magnify aria-label="${t('Zoom', 'تكبير')}" aria-pressed="false">${icon('zoom')}</button>${dismiss(c)}</div></div><div class="zoomStage">${img(v.media[0], name(v), 'primary')}</div><div class="row thumbs">${gallery}</div></dialog>` : ''}</div>
    <div class="detailColumn">${summary}${options}
    ${
      available
        ? `<form class="destination">${routes}<noscript><button>${t('Update', 'تحديث')}</button></noscript>
    <small class="estimate">${stock(v) ? deliveryInfo + ' · ' + money(route.rate, route.currency) : state(v)}</small></form>`
        : ''
    }
    <div class="purchase">${add}</div>
    ${v.description ? fold(t('Description', 'الوصف'), '<p>' + e(v.description[c.L]) + '</p>') : ''}
    ${material || v.equipment ? fold(t('Materials & details', 'الخامة والتفاصيل'), specs(c, v) + '<p>' + material + '</p>') : ''}
    ${!v.equipment ? fold(t('Fit & sizing', 'المقاس والقصّة'), fitFacts + guideBody + (v.size !== 'OS' ? form('prefer-size', '', { sku: key }, p.preferredSize === v.size ? t('Preferred size saved', 'مقاسك محفوظ') : t('Save this size', 'احفظ مقاسي'), 'under') : '')) : ''}
    ${v.care[c.L] ? fold(t('Care', 'العناية'), e(v.care[c.L])) : ''}
    ${fold(t('Shipping & returns', 'التوصيل والإرجاع'), shipping)}
    ${faq}${reviews.length ? fold(t('Verified reviews', 'تقييمات المشترين'), reviews.map((r) => '<p>' + e(r.data.text) + '</p>').join('')) : ''}
    ${!v.equipment ? fold(t('How to style it', 'نسّق إطلالتك'), a('match', icon('match') + t('Style Match', 'نسّق إطلالتك'), 'linkRow') + a('equipment?base=' + key, icon('box') + t('Compatible accessories', 'إكسسوارات مناسبة'), 'linkRow')) : ''}
    </div></div>${!v.equipment ? panel(c, 'measure', guide, guideBody) : ''}
    ${related.length ? fold(t('More to explore', 'اختيارات ثانية'), grid(related), true) : ''}
    ${recent.length ? fold(t('Recently viewed', 'شاهدتها مؤخراً'), grid(recent)) : ''}
    ${available && stock(v) ? `<div hidden class="buyRail"><span>${name(v)} · ${money(v.price[currency], currency)}</span><button class="btn" data-buy>${t('Add to bag', 'أضف إلى السلة')}${icon('bag')}</button></div>` : ''}`,
    )
  }

  function totals(x: Quote, receipt = false) {
    const m = (n: number) => money(n, x.currency)
    return `<dl>${[
      [
        t('Items', 'المنتجات'),
        x.lines
          .filter((l) => l.phase !== 'cancelled' && !l.undelivered)
          .reduce((n, l) => n + l.price * l.qty, 0),
      ],
      [t('Discount', 'الخصم'), -x.discount],
      [t('Shipping', 'الشحن'), x.shipping],
      [t('Wrapping', 'التغليف'), x.pack],
      [t('Known tax', 'الضريبة المعروفة'), x.tax],
      [t('Total', 'المجموع'), x.total],
      [receipt ? t('Collected', 'المقبوض') : t('Due now', 'المستحق الآن'), x.due],
      [t('Balance', 'الباقي'), receipt ? outstanding(x as Order) : x.total - x.due],
    ]
      .filter(
        ([, v], i) =>
          i === 0 ||
          i === 5 ||
          (i >= 6 && x.schedule && !receipt
            ? false
            : i === 6
              ? receipt || x.due !== x.total
              : Number(v) !== 0),
      )
      .map(
        ([k, v]) =>
          '<div class="between' +
          (k === t('Total', 'المجموع') ? ' grandTotal' : '') +
          '"><dt>' +
          k +
          '</dt><dd>' +
          m(+v) +
          '</dd></div>',
      )
      .join('')}</dl>`
  }
  if (page === 'payments') {
    const active = myPayments(c)
    if (active)
      return display(t('My payments', 'مدفوعاتي'), '<div class="paymentHistory">' + active + '</div>')
    if (d.cfg.authority === 'demo' && bag.length && route) {
      q.city = city
      paymentFields(
        c,
        route,
        bag.some((i) => d.variants[i.sku].mode === 'pre'),
        bag.some((i) => d.variants[i.sku].mode === 'ready') &&
          bag.some((i) => d.variants[i.sku].mode === 'pre'),
      )
      try {
        const x = prices(d, q, bag, u)
        return display(
          t('My payments', 'مدفوعاتي'),
          `<section class="statement summary"><h2>${t('Your bag · payment preview', 'سلتك · معاينة الدفعات')}</h2><p>${t('No order or payment has been made.', 'لم يُسجّل أي طلب أو دفعة.')}</p>${totals(x)}${breakdown(c, x)}${a('checkout?' + new URLSearchParams(q), t('Edit your choices', 'عدّل اختياراتك'), 'btn')}</section>`,
        )
      } catch {
        return display(t('My payments', 'مدفوعاتي'), a('bag', t('Review bag', 'راجع سلّتك'), 'btn'))
      }
    }
    return display(
      t('My payments', 'مدفوعاتي'),
      emptyState(
        'wallet',
        t(
          'Your balances, receipts and refunds will appear here.',
          'هنا تجد الدفعات والإيصالات والمبالغ المستردة.',
        ),
        a('orders', t('Track an order', 'تتبّع طلب'), 'under'),
      ),
    )
  }
  if (page === 'bag' || page === 'checkout') {
    const bagTitle = t('Your bag', 'سلّتك')
    const current = all(d.orders).find((o) => o.owner === u && o.status === 'holding')
    if (current)
      return display(
        bagTitle,
        a('order/' + current.id, t('Resume or cancel payment', 'أكمل الدفع أو ألغِ الحجز'), 'btn'),
      )
    if (!bag.length)
      return display(
        bagTitle,
        emptyState(
          'bag',
          t('Your bag is empty.', 'سلتك فاضية.'),
          a('shop', t('Shop now', 'تسوّق الآن'), 'btn'),
        ) +
          `<input type="hidden" data-bag-token value="${e(c.csrf)}">` +
          savedPanel,
      )
    check(route?.active)
    const pre = bag.some((x) => d.variants[x.sku].mode === 'pre'),
      mixed = pre && bag.some((x) => d.variants[x.sku].mode === 'ready')
    q.city = city
    const paymentControls = paymentFields(c, route, pre, mixed)
    if (!paymentControls)
      return display(
        bagTitle,
        cart +
          '<p role="status">' +
          t(
            'We can’t accept payment for this destination yet. Your items are saved.',
            'الدفع غير متاح لهذه الوجهة حالياً. احتفظنا بمحتويات سلتك.',
          ) +
          '</p>' +
          a('support', t('Contact us', 'تواصل معنا')),
      )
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
    const atCheckout = page === 'checkout'
    const preview = d.cfg.authority === 'demo'
    const step = (i: number, key: string, label: string, body: string, open: boolean) =>
      `<details class="step" ${open ? 'open' : ''}><summary><span class="stepNo">${i}</span>${icon(key)}${label}</summary><div class="stack">${body}</div></details>`
    const delivery = (n: number) =>
      step(
        n,
        'delivery',
        t('Delivery method', 'طريقة التوصيل'),
        routes +
          '<span class="routeLabel">' +
          (route.carrier.endsWith(' lab') ? t('Standard delivery', 'توصيل عادي') : e(route.carrier)) +
          ' · ' +
          (mixed && q.plan === 'split'
            ? t('Ready', 'الجاهز') + ' · ' + days(c, route.days) + ' / '
            : '') +
          estimate(c, route, pre) +
          '</span>' +
          (mixed
            ? select(
                'plan',
                t('Dispatch', 'الشحن'),
                { all: t('Together', 'شحنة واحدة'), split: t('Ready first', 'الجاهز أولاً') },
                q.plan,
              )
            : ''),
        !atCheckout,
      )
    const payment = (n: number) =>
      step(n, 'wallet', t('Payment method', 'طريقة الدفع'), paymentControls, atCheckout)
    const packageSize = ['single', 'double', 'triple'][Math.min(3, count) - 1]
    const wrapping = fold(
      t('The 021 Box & gifts', 'علبة 021 والهدايا'),
      select('wrap', t('Packaging', 'التغليف'), packs, q.wrap) +
        `<button class="under" type="button" data-preview>${icon('box')}${t('Preview box', 'معاينة العلبة')}</button><img hidden id="boxlook" loading="lazy" src="/pack/${packageSize}.png" alt="${t('Packaging sample', 'نموذج العلبة')}" data-size="${packageSize}">`,
      !!q.wrap && q.wrap !== 'standard',
    )
    const coupon = fold(
      t('Promo code', 'كود الخصم'),
      field('coupon', t('Enter code', 'أدخل الكود'), q.coupon, 'text', 'maxlength="24"'),
      !!q.coupon,
    )
    const options = `<form class="stack checkoutOptions" action="/${lang}/checkout">${delivery(atCheckout ? 3 : 1)}${payment(atCheckout ? 4 : 2)}${wrapping}${coupon}<button class="btn">${!atCheckout ? (preview ? t('Preview checkout', 'معاينة الطلب') : p.member ? t('Checkout', 'تأكيد الطلب') : t('Guest checkout', 'إتمام الطلب كزائر')) : t('Update total', 'تحديث المجموع')}${icon('next')}</button></form>`

    let x: Quote
    try {
      x = prices(d, q, bag, u)
    } catch {
      return display(
        bagTitle,
        cart +
          '<p role="alert">' +
          t(
            'Check stock, delivery address, discount code and packaging.',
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
      suggested.length > 0 &&
      !['Bucket', 'Beanie'].includes(first.style) &&
      bag.reduce((s, l) => s + l.qty, 0) < 3
        ? fold(
            t('Build your box · pairing colors', 'كوّن علبتك · ألوان متناسقة'),
            '<p>' +
              t(
                'Match the embroidery or try a contrasting crown. Select Box to see savings.',
                'اختر لوناً يناسب التطريز أو لوناً متبايناً. حدّد العلبة لمعرفة قيمة التوفير.',
              ) +
              '</p>' +
              grid(suggested),
          )
        : ''
    const review = `<div class="deliveryEstimate">${x.parcelDays
      .map(
        (_, i) =>
          `<p>${icon('delivery')} ${mixed && x.parcelDays.length > 1 ? (i ? t('Pre-order', 'الحجز') : t('Ready', 'الجاهز')) + ' · ' : ''}${estimate(
            c,
            route,
            x.lines.some((l) => l.pre && l.parcel === i),
          )}</p>`,
      )
      .join('')}</div>
    ${totals(x)}${breakdown(c, x)}${x.currency === 'USD' ? '<small>' + t('Import charges may apply.', 'قد تنطبق رسوم جمركية.') + '</small>' : ''}
    ${pre ? '<small>' + t('A full refund applies if sourcing fails.', 'إذا تعذّر التوريد، نردّ المبلغ كاملاً.') + '</small>' : ''}
    ${preview && atCheckout ? a('payments?' + new URLSearchParams(Object.fromEntries(Object.entries(q).filter(([k]) => ['city', 'wrap', 'plan', 'schedule', 'method', 'second', 'readyMethod', 'coupon'].includes(k)))), icon('wallet') + t('Preview my payments', 'عاين مدفوعاتي'), 'linkRow') : ''}`
    const saved = addressPanel(c, city)
    const attr = ' form="confirmOrder" ' + (preview ? 'disabled ' : '')
    const phone = field(
      'phone',
      t('Phone with country code', 'الهاتف بمفتاح الدولة'),
      saved.phone,
      'tel',
      attr +
        'required maxlength="25" inputmode="tel" autocomplete="tel" data-local="' +
        (x.currency === 'LYD') +
        '"',
    )
    const address =
      field(
        'address',
        d.cfg.libyaRate
          ? t('City, neighborhood and full address', 'المدينة والمنطقة والعنوان بالتفصيل')
          : t('Delivery address', 'عنوان التوصيل'),
        saved.address,
        'text',
        attr + 'required minlength="5" maxlength="300" autocomplete="street-address"',
      ) +
      (preview
        ? ''
        : `<button type="button" class="under" data-pin>${icon('location')}${t('Use my location', 'أضف موقعي')}</button><small id="pin-status" role="status"></small>`)
    const contact =
      step(
        1,
        'account',
        t('Customer information', 'بياناتك'),
        phone +
          (preview
            ? '<small>' +
              t(
                'Personal details stay disabled during the preview.',
                'إدخال البيانات الشخصية مقفول في المعاينة.',
              ) +
              '</small>'
            : ''),
        true,
      ) + step(2, 'location', t('Delivery address', 'عنوان التوصيل'), saved.list + address, !preview)
    const confirm =
      (d.cfg.authority === 'center'
        ? a('policies', t('Sale, payment and cancellation terms', 'شروط البيع والدفع والإلغاء'), 'under')
        : '') +
      '<small data-checkout-help role="alert"></small>' +
      (preview
        ? ''
        : tick('remember', t('Remember on this device', 'احفظ على الجهاز')) +
          tick(
            'confirmed',
            d.cfg.authority === 'center'
              ? t('I reviewed this order and the total.', 'راجعت الطلب والمبلغ الإجمالي.')
              : t(
                  'I reviewed this test order. No real charges.',
                  'راجعت الطلب التجريبي وأفهم أنه لن يُخصم أي مبلغ.',
                ),
            false,
            true,
          ))
    const final = form(
      'hold',
      confirm,
      { ...q, quote: fingerprint(x), key: id() },
      d.cfg.authority === 'center'
        ? t('Confirm order', 'تأكيد الطلب')
        : t('Confirm test order', 'تأكيد الطلب التجريبي'),
    ).replace('<form ', '<form id="confirmOrder" ')
    return display(
      atCheckout ? t('Checkout', 'تأكيد الطلب') : bagTitle,
      `<div class="duo start checkout"><div>${atCheckout ? contact : '<div class="cartLines">' + cart + '</div>' + shareBag + savedPanel + pair + (d.cfg.showGifts !== 'off' && !pre && count === 1 ? a('gift', icon('gift') + t('Let them choose their size', 'خلّيهم يختاروا المقاس'), 'under') : '')}${options}</div>
      <aside class="summary"><h2>${atCheckout ? '<span class="stepNo">5</span> ' + t('Order review', 'مراجعة الطلب') : t('Order summary', 'ملخص الطلب')}</h2>
      ${atCheckout ? fold(t('Your bag', 'سلّتك'), '<div class="cartLines">' + cart + '</div>', true) : ''}
      <div data-totals>${balances(c)}${review}</div>${atCheckout ? final : ''}</aside></div>`,
    )
  }

  if (page === 'orders') {
    return display(
      t('Your orders', 'طلباتك'),
      (all(d.orders).some((o) => o.owner === u)
        ? a('payments', icon('wallet') + t('My payments', 'مدفوعاتي'), 'linkRow')
        : '') +
        `<form action="/${lang}/track" class="row trackForm">${icon('tracking')}${field('code', t('Private tracking code', 'رمز التتبّع الخاص'))}<button class="btn">${t('Track', 'تتبّع')}</button></form>` +
        (!all(d.orders).some((o) => o.owner === u)
          ? emptyState(
              'box',
              t('No previous orders.', 'لا توجد طلبات سابقة.'),
              a('shop', t('Shop caps', 'تسوّق القبعات'), 'under'),
            )
          : '') +
        all(d.orders)
          .filter((o) => o.owner === u)
          .sort((a, b) => Number(!!outstanding(b)) - Number(!!outstanding(a)) || b.at - a.at)
          .map((o) =>
            a(
              'order/' + o.id,
              '<div><bdi>' +
                e(o.id) +
                '</bdi> · ' +
                (ar
                  ? {
                      holding: 'بانتظار الدفع',
                      confirmed: 'مؤكد',
                      complete: 'مكتمل',
                      cancelled: 'ملغي',
                      expired: 'منتهي',
                    }[o.status]
                  : e(o.status)) +
                (outstanding(o)
                  ? ' · ' + t('Remaining ', 'الباقي ') + money(outstanding(o), o.currency)
                  : '') +
                '<small>' +
                o.parcels
                  .map((_, i) => orderETA(c, o, i))
                  .filter(Boolean)
                  .join(' / ') +
                '</small></div>' +
                icon('next'),
              'linkRow',
            ),
          )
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
      'partial cancellation': 'إلغاء جزئي',
      packing: 'التجهيز',
      inbound: 'في الطريق إلى ليبيا',
      arrived: 'وصل إلى ليبيا',
      supplier: 'أكّد المورّد توفر المنتج',
      awaiting: 'بانتظار العربون',
      preconfirmed: 'تأكيد الحجز',
      balance: 'يمكنك سداد المتبقي الآن',
      warehouse: 'المورّد يجهّز القطعة',
      courier: 'مع المندوب',
      delivered: 'تم التوصيل',
      paid: 'مدفوع',
      confirmed: 'مؤكد',
      holding: 'محجوز',
      pending: 'بانتظار الدفع',
      void: 'ملغاة',
      refunded: 'مسترد',
      'refund pending': 'بانتظار الاسترداد',
      settled: 'تمت التسوية',
      expired: 'انتهى',
      cancelled: 'ملغي',
      cod: 'عند الاستلام',
      complete: 'مكتمل',
      deposit: 'تأكيد العربون',
      review: 'قيد المراجعة',
      delay: 'تأخير',
      tracking: 'تتبّع',
      failed: 'تعذّر التسليم',
      retry: 'إعادة المحاولة',
      returning: 'راجع للمخزن',
      returned: 'استلام المرتجع',
    }
    const english: Dict<string> = {
      received: 'Order received',
      awaiting: 'Awaiting deposit',
      deposit: 'Deposit confirmed',
      preconfirmed: 'Pre-order confirmed',
      supplier: 'Product secured',
      warehouse: 'Supplier processing',
      inbound: 'In transit',
      arrived: 'Arrived in Libya',
      packing: 'Preparing for delivery',
      balance: 'Balance available for payment',
      courier: 'Out for delivery',
      delivered: 'Delivered',
      cod: 'Cash on delivery',
    }
    const tr = (s: string) => e((ar ? labels : english)[s] || s)
    const timeline = o.parcels
      .map(
        (x, i) =>
          '<h3>' +
          t('Parcel ', 'شحنة ') +
          (i + 1) +
          ' · ' +
          (orderETA(c, o, i) || tr(x.stage)) +
          (x.tracking ? ' · ' + e(x.tracking) : '') +
          '</h3><ol class="timeline">' +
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
    if (page === 'track')
      return display(
        o.id,
        tr(o.status) +
          (o.owner === u
            ? '<p>' +
              t('Remaining ', 'الباقي ') +
              money(outstanding(o), o.currency) +
              '</p>' +
              a('order/' + o.id, t('Payments and actions', 'الدفعات والإجراءات'), 'linkRow')
            : '') +
          timeline,
      )
    const bank = o.method === 'bank',
      pay =
        !o.installments &&
        (o.status === 'holding' || (o.status === 'confirmed' && ['deposit', 'review'].includes(o.pay)))
    const details = { order: o.id }
    return display(
      t('Order receipt', 'إيصال الطلب'),
      `<div class="duo start"><div><bdi>${o.id}</bdi> · ${tr(o.status)} · ${tr(o.pay)}
${o.lines.map((l, i) => '<p>' + name(d.variants[l.sku]) + ' · ' + color(d.variants[l.sku].crown) + ' · ' + labelFor(c, d.variants[l.sku].size) + ' × ' + l.qty + ' · ' + (l.parcel + 1) + '</p>' + (o.status === 'confirmed' && l.phase === 'allocated' && o.lines.length > 1 ? form('cancel', '', { ...details, index: String(i) }, t('Cancel line', 'ألغِ القطعة'), 'chip') : '')).join('')}
${totals({ ...o, due: Math.max(0, o.paid - o.refunded) }, true)}
${historyPanel(c, o)}${bank && pay && o.transfer ? '<section class="transfer"><h2>' + t('Bank transfer', 'تحويل مصرفي') + '</h2><p>' + e(o.transfer.bank) + ' · ' + e(o.transfer.holder) + '</p><bdi>' + e(o.transfer.account) + '</bdi><p>' + money(o.status === 'holding' ? o.due : o.total - o.paid, o.currency) + '</p></section>' : ''}
${pay ? (hostedPayment(o) ? form('hosted', '', details, d.cfg.authority === 'center' ? t('Pay by card', 'الدفع بالبطاقة') : t('Open Stripe test checkout', 'الدفع التجريبي عبر Stripe')) : bank ? (needsDetails(d, o) ? waitingInstructions(c) : o.receipt ? t('Under review', 'قيد المراجعة') : form('proof', field('photo', t('Private receipt · image or single-page PDF', 'إيصال خاص · صورة أو PDF من صفحة واحدة'), '', 'file', 'required accept="image/jpeg,image/png,image/webp,application/pdf"'), details, t('Submit for review', 'أرسل للمراجعة'))) : `<p>${e(o.method)} · ${t('Sandbox', 'تجريبي')} · ${money(o.status === 'holding' ? o.due : o.total - o.paid, o.currency)}</p>${form('sandbox', '', details, t('Approve test payment', 'وافق على الدفع التجريبي'))} ${o.status === 'holding' ? form('sandbox', '', { ...details, fail: '1' }, t('Test decline', 'جرّب الرفض'), 'chip') : ''}`) : ''}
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
