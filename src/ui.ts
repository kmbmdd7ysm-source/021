import { publishedPhoto } from './gallery.ts'
import { visiblePhoto } from './field.ts'
import { browseActions } from './environment.ts'
import { restricted, listed } from './releases.ts'
import { metadata, publicOrigin } from './contracts.ts'
import { copy } from './content.ts'
import {
  taxonomy,
  all,
  get,
  stock,
  displayShades as shades,
  format,
  type Data,
  type Dict,
  type Variant,
} from './model.ts'
import { supportEmail } from './support-email.ts'
import { shapes } from './icons.ts'
export const e = (s: unknown = '') =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const icon = (key: string, title = '', on = false) =>
  `<svg class="symbol i-${e(key)}" focusable="false" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55" fill="${on ? 'currentColor' : 'none'}" ${title ? 'role="img" aria-label="' + e(title) + '"' : 'aria-hidden="true"'}><path d="${shapes[key] || shapes.info}"/></svg>`
export const icons = Object.keys(shapes)
export const hidden = (data: Dict<string>) =>
  Object.entries(data)
    .map(([k, v]) => `<input type="hidden" name="${e(k)}" value="${e(v)}">`)
    .join('')
export const field = (name: string, label: string, val = '', type = 'text', attrs = 'required') =>
  `<label>${e(label)}<input name="${name}" type="${type}" value="${e(val)}" ${attrs}></label>`
export const select = (
  name: string,
  label: string,
  options: string[] | Dict<string>,
  chosen = '',
  attrs = '',
  thumbs: Dict<string> = {},
) =>
  `<label>${e(label)}<select name="${name}" ${attrs}>${Object.entries(
    Array.isArray(options) ? Object.fromEntries(options.map((x) => [x, x])) : options,
  )
    .map(
      ([k, v]) =>
        `<option value="${e(k)}" ${thumbs[k] ? `data-src="${e(thumbs[k])}"` : ''} ${chosen === k ? 'selected' : ''}>${e(v)}</option>`,
    )
    .join('')}</select></label>`
export const tick = (name: string, label: string, checked = false, required = false) =>
  `<label class="row"><input type="checkbox" name="${name}" value="yes" ${checked ? 'checked' : ''} ${required ? 'required' : ''}>${e(label)}</label>`
export const fold = (name: string, body: string, open = false) =>
  `<details ${open ? 'open' : ''}><summary>${e(name)}</summary>${body}</details>`
export const dismiss = (c: Ctx) =>
  `<button type="button" data-close aria-label="${c.t('Close', 'إغلاق')}">${icon('close')}</button>`
export const panel = (c: Ctx, id: string, label: string, content: string, cls = '') =>
  `<dialog class="sheet ${cls}" id="${id}" aria-labelledby="${id}-title"><div class="panelTop"><strong id="${id}-title">${e(label)}</strong>${dismiss(c)}</div>${content}</dialog>`
export const emptyState = (key: string, msg: string, action = '') =>
  `<div class="emptyState">${icon(key)}<p>${msg}</p>${action}</div>`
export function days(c: Pick<Ctx, 't'>, n: number) {
  if (n === 0) return c.t('Same day', 'في اليوم نفسه')
  return c.t(
    `About ${n} ${n === 1 ? 'day' : 'days'}`,
    n === 1
      ? 'خلال يوم تقريباً'
      : n === 2
        ? 'خلال يومين تقريباً'
        : `خلال ${n} ${n % 100 >= 3 && n % 100 <= 10 ? 'أيام' : 'يوماً'} تقريباً`,
  )
}
export const styles: Dict<string> = {
  Fitted: 'مقاس ثابت',
  Adjustable: 'قابل للتعديل',
  'Dad Cap': 'قبعة منخفضة',
  Trucker: 'شبكي',
  Snapback: 'سناب باك',
  Bucket: 'قبعة باكت',
  Beanie: 'قبعة شتوية',
}
export const img = (src: string | undefined, alt: string, cls = '', priority = false) => {
  if (!src) return icon('cap', alt)
  src = publishedPhoto(src) || src
  return `<img src="${e(src)}" ${src.startsWith('/p/caps/') && cls !== 'primary' && cls !== 'portrait' ? 'srcset="' + e(src.replace('/caps/', '/small/')) + ' 1x"' : ''} alt="${e(alt)}" class="${cls}" ${cls === 'alt' ? 'fetchpriority="low"' : ''} ${priority ? 'fetchpriority="high"' : 'loading="lazy"'} width="418" height="418">`
}
export function context(
  d: Data,
  u: string,
  lang: string,
  path: string,
  q: Dict<string>,
  csrf: string,
  role = '',
  staff = '',
) {
  const ar = lang === 'ar',
    t = (en: string, arabic: string) => (ar ? arabic : en),
    L = ar ? 1 : 0,
    preview = role === 'marketing' || role === 'owner' ? q.preview || '' : '',
    p = get(d, u)
  const url = (path: string) => '/' + lang + '/' + path
  const a = (path: string, text: string, cls = '') =>
    `<a class="${cls}" href="${e(url(path))}">${text}</a>`
  const form = (act: string, body: string, data: Dict<string>, text: string, cls = 'btn') => {
    if (d.cfg.authority === 'demo') {
      if (!browseActions.has(act)) {
        const note =
          act === 'hold'
            ? t('Preview only · Ordering is closed', 'معاينة فقط · الطلب مقفول')
            : t('Preview only', 'معاينة فقط')
        return `<form method="dialog" class="${body ? 'stack' : 'inline'}" data-preview-only="${act}">${body.replace(/<(input|textarea)\b(?=[^>]*\b(?:type="(?:password|email|tel)"|name="(?:address|phone|access)"))/g, '<$1 disabled')}<button type="button" class="${cls}" disabled>${act === 'hold' ? note : text + ' · ' + note}</button></form>`
      }
      if (act === 'settings')
        body = body.replace(/<input name="(address|birthday)"/g, '<input disabled name="$1"')
    }
    return `<form method="post" action="/${lang}/do/${act}" class="${body ? 'stack' : 'inline'}">${hidden({ ...data, csrf, back: path + (Object.keys(q).length ? '?' + new URLSearchParams(q) : '') })}${body}<button class="${cls}">${text}</button></form>`
  }
  const state = (v: Variant) =>
    v.publication === 'display'
      ? t('Display only', 'للعرض فقط')
      : v.mode === 'soon'
        ? t('Coming soon', 'قريباً')
        : v.mode === 'restock'
          ? t('Restocking', 'في الطريق')
          : stock(v) < 1
            ? t('Out of stock', 'نفد المخزون')
            : v.mode === 'pre'
              ? t('Pre-order', 'طلب مسبق')
              : t('In stock', 'متوفر')
  const name = (v: Variant) => e(v.name[L])
  const color = (v: string) => e(ar ? shades[v]?.[1] || v : v.charAt(0).toUpperCase() + v.slice(1))
  const money = (n: number, c: 'LYD' | 'USD' = 'LYD') => '<bdi dir="ltr">' + format(n, c, ar) + '</bdi>'
  const variants = all(d.variants).sort(
    (a, b) =>
      (a.sequence ?? 999) - (b.sequence ?? 999) ||
      a.model.localeCompare(b.model) ||
      a.size.localeCompare(b.size),
  )
  const models = variants.filter((v, i) => variants.findIndex((x) => x.model === v.model) === i)
  const heart = (v: Variant) =>
    form(
      'like',
      '',
      { sku: v.id },
      icon('heart', t('Save ', 'حفظ ') + name(v), p.likes.includes(v.id)),
      'plain',
    )
  const card = (v: Variant, index = 9) => {
    const alt = v.media[1] && v.media[1] !== v.media[0]
    const route =
      Object.hasOwn(d.routes, q.city) && d.routes[q.city].active
        ? d.routes[q.city]
        : d.routes.Tripoli || all(d.routes).find((r) => r.active)
    const eta =
      route && stock(v) && ['shop', 'new', 'ready', 'search', 'styles', 'collections'].includes(path)
        ? `<small data-stock-eta="${v.mode === 'pre' ? e(d.cfg.days) : 0}">${v.mode === 'pre' && route.days ? d.cfg.days + ' + ' + route.days + ' · ' : ''}${days({ t }, route.days + (v.mode === 'pre' ? +d.cfg.days : 0))}</small>`
        : ''
    const label = t('Quick view', 'نظرة سريعة') + ' · ' + name(v)
    const image = v.media[0]
      ? img(
          v.media[0],
          name(v),
          '',
          index < 2 && ['shop', 'new', 'search', 'styles', 'ready'].includes(path),
        )
      : icon('cap')
    return `<article class="card" data-product="${e(v.id)}"><div class="save">${heart(v)}</div>${a('product/' + v.id, `<div class="images">${image}${alt ? img(v.media[1], '', 'alt') : ''}</div><div class="between"><b>${name(v)}</b>${money(v.price[p.currency || 'LYD'], p.currency)}</div><small><i aria-hidden="true" class="tone s${Object.keys(shades).indexOf(v.crown)}"></i>${color(v.crown)}</small><small class="availability">${state(v)}</small>${eta}`)}${alt ? `<button type="button" class="flip" aria-pressed="false" aria-label="${t('Another angle', 'زاوية ثانية')} ${name(v)}">${icon('angles')}</button>` : ''}<button type="button" data-quick aria-label="${label}" title="${label}">${icon('eye')}</button></article>`
  }
  const grid = (vs: Variant[]) =>
    vs.filter(Boolean).length
      ? '<div class="grid">' + vs.filter(Boolean).map(card).join('') + '</div>'
      : emptyState(
          'search',
          t('No matches yet.', 'لا توجد نتائج حالياً.'),
          a('shop', t('All caps', 'جميع القبعات'), 'under'),
        )
  return {
    d,
    u,
    lang,
    preview,
    path,
    q,
    csrf,
    role,
    staff,
    ar,
    t,
    L,
    p,
    url,
    a,
    form,
    state,
    name,
    color,
    money,
    variants,
    models,
    heart,
    card,
    grid,
  }
}
export type Ctx = ReturnType<typeof context>
export function visibleSection(c: Ctx, path: string) {
  const { d, p } = c
  const current = (kind: string) =>
    all(d.rows).some(
      (r) =>
        r.kind === kind &&
        r.state === 'approved' &&
        r.until > Date.now() &&
        (kind === 'drop' || r.at <= Date.now()),
    )
  switch (path) {
    case 'community':
      return d.cfg.showCommunity !== 'off' && all(d.rows).some((r) => visiblePhoto(d, r))
    case 'drops':
      return (
        d.cfg.showDrops !== 'off' &&
        (+d.cfg.launch > Date.now() ||
          all(d.rows).some(
            (r) =>
              r.kind === 'drop' &&
              r.state === 'approved' &&
              r.until > Date.now() &&
              !r.data.invite &&
              (!r.data.member || p.member),
          ))
      )
    case 'battle':
      return d.cfg.showVoting !== 'off' && current('battle')
    case 'partner':
    case 'partners':
      return d.cfg.showPartners !== 'off' && current('partner')
    case 'hunt':
      return current('hunt')
    case 'compare':
      return !!p.compare.length
    case 'wardrobe':
      return d.cfg.showWardrobe !== 'off' && p.member
    case 'custom':
    case 'team-orders':
      return d.cfg.showCustom !== 'off' && c.models.some(stock)
    case 'gift':
      return (
        d.cfg.showGifts !== 'off' &&
        +d.cfg.gift > 0 &&
        c.models.some((v) => v.mode === 'ready' && stock(v) && !v.equipment)
      )
    case 'finder':
      return d.cfg.showFinder !== 'off'
    case 'payments':
      return p.member || all(d.orders).some((o) => o.owner === c.u)
    default:
      return true
  }
}
export function emailLink(c: Ctx) {
  const email = supportEmail(c.d)
  return email ? `<a href="mailto:${e(email)}" dir="ltr">${e(email)}</a>` : ''
}
export function shell(c: Ctx, title: string, html: string, home = false) {
  const { path, t, ar, a, lang, p, q } = c
  const customer = path !== 'cv' && !path.startsWith('cv/')
  const change =
    '/' + (ar ? 'en' : 'ar') + '/' + path + (Object.keys(q).length ? '?' + new URLSearchParams(q) : '')
  const langLink = `<a lang="${ar ? 'en' : 'ar'}" class="lang" href="${e(change)}">${customer ? icon('language') : ''}${ar ? 'English' : 'العربية'}</a>`
  const primary = [
    ['shop', 'Shop', 'المتجر'],
    ['new', 'New Arrivals', 'وصل حديثاً'],
    ['collections', 'Collections', 'التشكيلات'],
    ['discover', 'Discover', 'اكتشف'],
    ['club', '021 Club', 'نادي 021'],
  ]
  const more = [
    ['gift', 'Gifts', 'الهدايا'],
    ['finder', 'Finder', 'البحث الخاص'],
    ['compare', 'Compare', 'قارن'],
    ['account', 'Account', 'حسابي'],
    ['favorites', 'Favorites', 'المفضلة'],
    ['orders', 'Track order', 'تتبّع طلبك'],
    ['teams', 'Teams', 'الفرق'],
    ['brands', 'Brands', 'الماركات'],
    ['styles', 'Styles', 'الأنواع'],
    ['drops', 'Drops', 'الإصدارات'],
    ['community', 'Community', 'المجتمع'],
    ['ready', 'Ready to ship', 'جاهز للشحن'],
    ['custom', 'Custom', 'تخصيص'],
    ['team-orders', 'Team orders', 'طلبات الفرق'],
  ]
  const service = [
    ['fit', 'Fit guide', 'دليل المقاس'],
    ['care', 'Care', 'العناية'],
    ['shipping', 'Delivery', 'التوصيل'],
    ['returns', 'Returns', 'الإرجاع'],
    ['support', 'Support', 'المساعدة'],
    ['policies', 'Policies', 'السياسات'],
    ['contact', 'Contact', 'تواصل معنا'],
    ['story', 'Our story', 'من نحن'],
  ]
  const links = (items: string[][]) =>
    items
      .filter(([href]) => visibleSection(c, href))
      .map(([k, en, arabic]) => a(k, t(en, arabic)))
      .join('')
  const group = (title: string, items: string[][], extra = '') =>
    '<details class="footGroup" open><summary>' +
    title +
    '</summary><div>' +
    links(items) +
    extra +
    '</div></details>'
  const footer =
    group(t('Shop', 'تسوّق'), [
      ...primary.slice(0, 3),
      ...more.filter((x) =>
        ['gift', 'teams', 'brands', 'styles', 'drops', 'ready', 'custom', 'team-orders'].includes(x[0]),
      ),
    ]) +
    group(
      t('Customer care', 'خدمة العملاء'),
      service.filter((x) => !['story', 'policies'].includes(x[0])),
      customer ? emailLink(c) : '',
    ) +
    group(t('About 021', 'عن 021'), [
      ...service.filter((x) => ['story', 'policies'].includes(x[0])),
      primary[3],
      ['studio', '021 Studio', 'استوديو 021'],
    ]) +
    group(t('Account', 'الحساب'), [
      primary[4],
      ...more.filter((x) => ['account', 'favorites', 'orders', 'finder', 'compare'].includes(x[0])),
    ]) +
    group(visibleSection(c, 'community') ? t('Community', 'المجتمع') : t('Explore', 'استكشف'), [
      ...more.filter((x) => x[0] === 'community'),
      ['edit', 'The 021 Edit', 'اختيارات 021'],
    ])
  const nav = (key: string, z: string, en: string, arb: string) => a(key, icon(z, t(en, arb)), 'ico')
  const close = `<button type="button" data-close aria-label="${t('Close', 'إغلاق')}">${icon('close')}</button>`
  const domain = publicOrigin(c.d)
  const product = path.startsWith('product/') ? c.d.variants[path.slice(8)] : undefined
  const canonical =
    domain &&
    !c.role &&
    !Object.keys(q).length &&
    (!path.startsWith('product/') ||
      (product && listed(c.d, product.id) && !restricted(c.d, product.id)))
      ? metadata(domain, path, ar ? 'ar' : 'en', product, true)
      : ''
  const meta =
    canonical +
    `<title>${e(title)} · 021</title><meta name="description" content="${e(title)} · ${e(product?.description?.[c.L] || copy(c.d, 'seo', lang, c.d.cfg.authority === 'center' ? title : t('021 caps · Preview', 'كابات 021 · معاينة'), c.preview))}"><meta property="og:image" content="${product?.media[0] ? e(domain + product.media[0]) : c.d.cfg.authority === 'center' ? '/logo.png' : '/p/hero-sm.webp'}">`
  return `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content"><meta name="robots" content="${canonical ? 'index,follow' : 'noindex,nofollow'}"><link rel="icon" href="/favicon.png"><link rel="preload" as="font" href="/${ar ? 'arabic' : 'latin'}.woff2" crossorigin>${meta}<link rel="stylesheet" href="/style.css">${customer ? '<link rel="stylesheet" href="/shopper.css"><script src="/shopper.js" defer></script>' : ''}<script src="/app.js" defer></script></head><body ${customer ? `class="store" data-page="${e(path.split('/')[0] || 'home')}"` : ''}>
<a href="#main" class="skip">${t('Skip to content', 'تجاوز إلى المحتوى')}</a>
<header>${c.d.cfg.authority === 'demo' ? `<small data-browse-only>${t('Preview · No sales', 'معاينة · البيع مقفول')}</small>` : ''}<div class="row"><button class="menu" data-open="drawer" aria-label="${t('Menu', 'القائمة')}">${icon('menu')}</button><nav>${links(primary.slice(0, 3))}</nav></div>
${a('', '<img class="logo" width="112" height="30" src="/logo.png" alt="021">', 'mark')}
<div class="row utilities"><nav>${links(primary.slice(3, customer ? 4 : 5))}${langLink}</nav><button data-open="search" aria-label="${t('Search', 'بحث')}">${icon('search')}</button><nav>${nav('account', 'account', 'Account', 'حسابي')}${nav('favorites', 'heart', 'Favorites', 'المفضلة')}</nav>${a('bag', icon('bag', t('Bag', 'السلة')) + (p.bag.length ? '<b>' + p.bag.reduce((s, i) => s + i.qty, 0) + '</b>' : ''), 'ico bag')}</div></header>
${
  customer
    ? navigation(c, langLink, close)
    : `<dialog id="drawer">${close}${langLink}${links([...primary, ...more, ...service])}</dialog>
<dialog id="search"><div class="between"><strong>${t('Search', 'بحث')}</strong>${close}</div><form action="/${lang}/search" class="row"><input autofocus name="q" aria-label="${t('Search caps', 'ابحث عن كاب')}" value="${e(q.q)}"><button>${icon('search', t('Search', 'بحث'))}</button></form><div class="row">${a('finder', t('Find a cap', 'ابحث عن قبعة'))}${a('visual', t('Search by photo', 'بحث بصورة'))}</div></dialog>
`
}
<div id="message" role="status" hidden></div>
${c.preview ? '<aside class="row">' + a('cv?tab=content', t('Preview · Back to publishing', 'معاينة · ارجع للنشر'), 'chip') + '</aside>' : ''}
<main id="main"  class="${home ? 'home' : 'page'}">${home || (customer && product) ? '' : '<h1>' + e(title) + '</h1>'}${html}</main>
<footer><div><img src="/reverse.png" width="147" height="40" alt="021"><p>${c.d.cfg.authority === 'center' ? t('IT’S ALWAYS 021.', 'ديما 021.') : c.d.cfg.authority === 'demo' ? t('Sample products and prices · Browsing only', 'منتجات وأسعار تجريبية · للتصفّح فقط') : t('Preview · No sales', 'معاينة · بدون بيع')}</p>${langLink}</div>${footer}</footer>${customer ? (path === 'account' && q.view === 'settings' ? panel(c, 'resetCheck', t('Clear preferences?', 'هل تريد مسح تفضيلاتك؟'), `<p>${t('This also removes your favorites, size, history and saved addresses.', 'ستُحذف المفضلة والمقاس والسجل والعناوين المحفوظة.')}</p><div class="row"><button type="button" data-close>${t('Keep', 'احتفاظ')}</button><button type="button" data-reset-ok class="btn">${icon('remove')}${t('Clear', 'مسح')}</button></div>`, 'compactSheet') : '') + panel(c, 'miniBag', t('Your bag', 'سلّتك'), '<div data-lines></div>' + a('bag', t('View bag', 'شوف السلّة') + icon('next'), 'btn')) + panel(c, 'choice', t('Choose', 'اختر'), `<label class="searchLine">${icon('search')}<input type="search" aria-label="${t('Search options', 'بحث في الخيارات')}"></label><div data-options></div>`, 'compactSheet') + panel(c, 'inspect', t('Quick view', 'نظرة سريعة'), '<div data-inspect></div>', 'quick') + `<template id="symbols">${['check', 'down', 'location', 'upload', 'forward', 'next'].map((k) => icon(k)).join('')}</template>` : ''}</body></html>`
}

function navigation(c: Ctx, langLink: string, close: string) {
  const { a, t, p, d } = c
  const groups = [
    [
      'bag',
      'Shop',
      'تسوّق',
      [
        ['shop', 'cap', 'All caps', 'جميع القبعات'],
        ['new', 'clock', 'New arrivals', 'وصل حديثاً'],
        ['ready', 'delivery', 'Ready to ship', 'جاهز للشحن'],
        ['shop?pre=yes', 'box', 'Pre-order', 'طلب مسبق'],
        ['collections', 'gallery', 'Collections', 'التشكيلات'],
        ['drops', 'bell', 'Upcoming drops', 'الإصدارات القادمة'],
        ['gift', 'gift', 'Gifts', 'الهدايا'],
      ],
    ],
    [
      'compass',
      'Explore',
      'استكشف',
      [
        ['styles', 'cap', 'By style', 'حسب النوع'],
        ['brands', 'grid', 'By brand', 'حسب الماركة'],
        ['teams', 'match', 'By team', 'حسب الفريق'],
        ['color', 'palette', 'By color', 'حسب اللون'],
        ['discover', 'heart', 'Discover your style', 'اكتشف ذوقك'],
        ['edit', 'gallery', 'The 021 Edit', 'اختيارات 021'],
        ['community', 'account', '021 on you', 'مجتمع 021'],
      ],
    ],
    [
      'cube',
      '021 Studio',
      'استوديو 021',
      [
        ['studio', 'cube', 'All studio tools', 'كل أدوات الاستوديو'],
        ['mirror', 'mirror', 'Virtual Mirror', 'المرآة الافتراضية'],
        ['stylist', 'compass', 'Find your cap', 'اختر قبعتك'],
        ['match', 'match', 'Style Match', 'نسّق إطلالتك'],
        ['visual', 'visual', 'Visual search', 'البحث بصورة'],
        ['color', 'palette', 'Color Room', 'غرفة الألوان'],
        ['custom', 'custom', 'Custom caps', 'تطريز حسب الطلب'],
        ['team-orders', 'box', 'Team orders', 'طلبات الفرق'],
      ],
    ],
    [
      'account',
      'My 021',
      'حسابي في 021',
      [
        ['account', 'account', 'My account', 'حسابي'],
        ['favorites', 'heart', 'Favorites', 'المفضلة'],
        ['orders', 'box', 'Orders & tracking', 'طلباتي والتتبّع'],
        ['payments', 'wallet', 'My payments', 'مدفوعاتي'],
        ['compare', 'compare', 'Compare', 'المقارنة'],
        ['club', 'club', '021 Club', 'نادي 021'],
        ['wardrobe', 'match', 'Wardrobe', 'خزانتي'],
      ],
    ],
    [
      'help',
      'Support',
      'المساعدة',
      [
        ['support', 'help', 'Help', 'مركز المساعدة'],
        ['fit', 'fit', 'Fit guide', 'دليل المقاس'],
        ['finder', 'search', 'Special requests', 'طلب خاص'],
        ['shipping', 'delivery', 'Shipping', 'التوصيل'],
        ['returns', 'returns', 'Returns & exchanges', 'الإرجاع والاستبدال'],
        ['contact', 'contact', 'Contact', 'تواصل معنا'],
        ['care', 'cap', 'Care', 'العناية'],
        ['policies', 'security', 'Policies', 'السياسات'],
        ['story', 'info', 'About 021', 'عن 021'],
      ],
    ],
  ] as const
  const menu = `<dialog id="drawer" aria-label="${t('Menu', 'القائمة')}"><div class="panelTop"><img src="/logo.png" width="88" height="24" alt="021">${close}</div>
 <div data-menu-root>${groups.map(([key, en, arabic], i) => `<button class="linkRow" data-section="${i}" aria-controls="section-${i}" aria-expanded="false">${icon(key)}${t(en, arabic)}${icon('forward')}</button>`).join('')}</div>
 ${groups
   .map(
     ([, en, arabic, items], i) =>
       `<div hidden id="section-${i}" data-level><button data-menu-back>${icon('back')}${t(en, arabic)}</button>${items
         .filter(([href]) => visibleSection(c, href))
         .map(([href, key, x, y]) => a(href, icon(key) + t(x, y), 'linkRow'))
         .join('')}</div>`,
   )
   .join('')}
 <div class="drawerFoot">${langLink}${a('account', icon('account') + t('Account', 'حسابي'), 'row')}</div></dialog>`
  const recent = p.personal
    ? p.recent
        .map((id) => d.variants[id])
        .filter(Boolean)
        .slice(0, 3)
    : []
  const suggestions = `<div class="searchRest" data-personal="${p.personal}"><div data-history></div>${recent.length ? `<h3>${t('Recently viewed', 'شاهدتها مؤخراً')}</h3><div class="recentStrip">${recent.map((v) => a('product/' + v.id, img(v.media[0], c.name(v)) + c.name(v))).join('')}</div>` : ''}
 <h3>${t('Explore', 'استكشف')}</h3><div class="row">${[
   ['new', 'New arrivals', 'وصل حديثاً'],
   ['styles', 'Styles', 'الأنواع'],
   ['brands', 'Brands', 'الماركات'],
   ['teams', 'Teams', 'الفرق'],
   ['ready', 'Ready now', 'جاهز للشحن'],
 ]
   .map(([href, en, arabic]) => a(href, t(en, arabic), 'chip'))
   .join('')}</div>
   ${d.cfg.authority === 'center' || !visibleSection(c, 'finder') ? '' : `<h3>${t('By special request', 'حسب الطلب')}</h3><div class="row sourcing">${[...taxonomy.brands, ...taxonomy.teams.slice(0, 2)].map((k) => a('finder?q=' + encodeURIComponent(k), '<bdi>' + e(k) + '</bdi>' + icon('forward'), 'under')).join('')}</div>`}</div>`
  return (
    menu +
    panel(
      c,
      'search',
      t('Search 021', 'البحث في 021'),
      `<form action="/${c.lang}/search" class="searchLine"><button aria-label="${t('Search', 'بحث')}">${icon('search')}</button><input type="search" name="q" maxlength="140" autocomplete="off" autofocus aria-controls="suggestions" aria-label="${t('Search caps', 'ابحث عن كاب')}" value="${e(c.q.q)}" placeholder="${t('Style, team or color', 'النوع، الفريق أو اللون')}"><button data-erase-search type="button" hidden aria-label="${t('Clear search', 'مسح البحث')}">${icon('close')}</button>${a('visual', icon('camera', t('Search by photo', 'بحث بصورة')), 'ico')}</form>
 <div data-suggestions id="suggestions"><div data-matches aria-live="polite" hidden></div>${suggestions}
 <div class="moreSearch">${a('stylist', icon('compass') + t('Find your cap', 'اختر قبعتك') + icon('forward'), 'linkRow')}${a('finder', icon('visual') + t('Request a specific cap', 'طلب قبعة محددة') + icon('forward'), 'linkRow')}</div></div>`,
      'tall',
    )
  )
}

export function measuring(c: Ctx) {
  const { t } = c
  return `<div class="measuring"><svg width="220" height="170" viewBox="0 0 220 170" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${t('Tape placement above the ears', 'موضع شريط القياس فوق الأذنين')}">
 <path d="M85 155q8-22 1-34C67 98 63 88 63 63c0-57 90-62 94-6l-3 23 8 17q1 4-8 5l-2 7-4 3 2 6-5 11q-3 4-19-1l-1 25M98 96q-9-19 2-18t7 19q-3 6-7 0M137 82l8-2M135 73l11-2"/>
 <path d="M56 58q-6 14 53 12t54-15V44q0 11-54 14T56 47zM66 55v6m10-4v7m11-6v4m10-3v7m10-7v4m10-6v8m10-8v4m10-6v6m10-8v4" fill="var(--cream)"/>
 <path d="M43 60H16m6-5-6 5 6 5m156-15h26m-6-5 6 5-6 5" stroke-dasharray="3 3"/></svg>
 <p>${t('Wrap a soft tape just above your ears and eyebrows. Keep it level and snug, without pulling.', 'لفّ شريط القياس فوق الأذنين والحاجبين بقليل. أبقه مستوياً دون شدّه.')}</p></div>`
}
