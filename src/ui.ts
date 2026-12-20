import { browseActions } from './environment.ts'
import { restricted, listed } from './releases.ts'
import { metadata, publicOrigin } from './contracts.ts'
import { copy } from './content.ts'
import { all, get, stock, shades, format, type Data, type Dict, type Variant } from './model.ts'
const shapes: Dict<string> = {
  menu: 'M3 8h18M3 16h14',
  search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  bag: 'M4 7Q12 9 20 7l1 14Q12 23 3 21ZM8 8V6a4 4 0 0 1 8 0v2',
  heart: 'M12 21 4 13C-3 5 7 0 12 7 17 0 27 5 20 13Z',
  account: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  close: 'M5 5l14 14M19 5 5 19',
  next: 'M3 12h17m-6-6 6 6-6 6',
  prev: 'M21 12H4m6-6-6 6 6 6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  zoom: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  fit: 'M2 8h20v8H2zM6 8v4m4-4v2m4-2v4m4-4v2',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  filter: 'M3 7h5m4 0h9M8 4v6m-5 7h12m0-3v6m4-3h2',
}
export const e = (s: unknown = '') =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const icon = (key: string, title = '', on = false) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55" fill="${on ? 'currentColor' : 'none'}" ${title ? 'role="img" aria-label="' + e(title) + '"' : 'aria-hidden="true"'}><path d="${shapes[key]}"/></svg>`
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
) =>
  `<label>${e(label)}<select name="${name}" ${attrs}>${Object.entries(
    Array.isArray(options) ? Object.fromEntries(options.map((x) => [x, x])) : options,
  )
    .map(([k, v]) => `<option value="${e(k)}" ${chosen === k ? 'selected' : ''}>${e(v)}</option>`)
    .join('')}</select></label>`
export const tick = (name: string, label: string, checked = false, required = false) =>
  `<label class="row"><input type="checkbox" name="${name}" value="yes" ${checked ? 'checked' : ''} ${required ? 'required' : ''}>${e(label)}</label>`
export const fold = (name: string, body: string, open = false) =>
  `<details ${open ? 'open' : ''}><summary>${e(name)}</summary>${body}</details>`
export const styles: Dict<string> = {
  Fitted: 'مقاس ثابت',
  Adjustable: 'قابل للتعديل',
  'Dad Cap': 'كاب منخفض',
  Trucker: 'شبكي',
  Snapback: 'سناب باك',
  Bucket: 'قبعة صيد',
  Beanie: 'قبعة صوف',
}
export const img = (src: string, alt: string, cls = '', priority = false) =>
  `<img src="${e(src)}" alt="${e(alt)}" class="${cls}" ${cls === 'alt' ? 'fetchpriority="low"' : ''} ${priority ? 'fetchpriority="high"' : 'loading="lazy"'} width="418" height="418">`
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
    v.mode === 'soon'
      ? t('Coming soon', 'قريباً')
      : v.mode === 'restock'
        ? t('Restocking', 'في الطريق')
        : stock(v) < 1
          ? t('Out of stock', 'نفد')
          : v.mode === 'pre'
            ? t('Pre-order', 'طلب مسبق')
            : t('In stock', 'متوفر')
  const name = (v: Variant) => e(v.name[L])
  const color = (v: string) => e(ar ? shades[v]?.[1] || v : v)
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
  const card = (v: Variant, index = 9) =>
    `<article class="card"><div class="save">${heart(v)}</div>${a('product/' + v.id, `<div class="images">${img(v.media[0], name(v), '', index < 2 && ['shop', 'new', 'search', 'styles', 'ready'].includes(path))}${img(v.media[1], '', 'alt')}</div><div class="between"><b>${name(v)}</b>${money(v.price.LYD)}</div><small><i aria-hidden="true" class="tone s${Object.keys(shades).indexOf(v.crown)}"></i>${color(v.crown)} · ${state(v)}</small>`)}<button type="button" class="flip" aria-label="${t('Another angle', 'زاوية ثانية')} ${name(v)}">••</button></article>`
  const grid = (vs: Variant[]) =>
    vs.filter(Boolean).length
      ? '<div class="grid">' + vs.filter(Boolean).map(card).join('') + '</div>'
      : '<p>' + t('No matches.', 'ما فيش نتائج.') + '</p>'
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
export function shell(c: Ctx, title: string, html: string, home = false) {
  const { path, t, ar, a, lang, p, q } = c
  const change = '/' + (ar ? 'en' : 'ar') + '/' + path + '?' + new URLSearchParams(q)
  const langLink = `<a lang="${ar ? 'en' : 'ar'}" class="lang" href="${e(change)}">${ar ? 'English' : 'العربية'}</a>`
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
    ['story', 'Our story', 'عنّا'],
  ]
  const links = (items: string[][]) => items.map(([k, en, arabic]) => a(k, t(en, arabic))).join('')
  const group = (title: string, items: string[][]) =>
    '<details class="footGroup" open><summary>' +
    title +
    '</summary><div>' +
    links(items) +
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
    ) +
    group(t('About 021', 'عن 021'), [
      ...service.filter((x) => ['story', 'policies'].includes(x[0])),
      primary[3],
    ]) +
    group(t('Account', 'الحساب'), [
      primary[4],
      ...more.filter((x) => ['account', 'favorites', 'orders', 'finder', 'compare'].includes(x[0])),
    ]) +
    group(t('Social', 'المجتمع'), [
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
    `<title>${e(title)} · 021</title><meta name="description" content="${e(title)} · ${e(product?.description?.[c.L] || copy(c.d, 'seo', lang, c.d.cfg.authority === 'center' ? title : t('Private sample store', 'نسخة تجريبية خاصة'), c.preview))}"><meta property="og:image" content="${product?.media[0] ? e(domain + product.media[0]) : c.d.cfg.authority === 'center' ? '/logo.png' : '/p/hero-sm.webp'}">`
  return `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="${canonical ? 'index,follow' : 'noindex,nofollow'}"><link rel="icon" href="/favicon.png"><link rel="preload" as="font" href="/${ar ? 'arabic' : 'latin'}.woff2" crossorigin>${meta}<link rel="stylesheet" href="/style.css"><script src="/app.js" defer></script></head><body>
<a href="#main" class="skip">${t('Skip to content', 'تجاوز إلى المحتوى')}</a>
<header>${c.d.cfg.authority === 'demo' ? `<small data-browse-only style="position:absolute;inset-inline:0;bottom:2px;line-height:1.1;text-align:center;pointer-events:none">${t('Demo · No sales', 'عرض تجريبي · بدون بيع')}</small>` : ''}<div class="row"><button class="menu" data-open="drawer" aria-label="${t('Menu', 'القائمة')}">${icon('menu')}</button><nav>${links(primary.slice(0, 3))}</nav></div>
${a('', '<img class="logo" width="112" height="30" src="/logo.png" alt="021">', 'mark')}
<div class="row utilities"><nav>${links(primary.slice(3))}${langLink}</nav><button data-open="search" aria-label="${t('Search', 'بحث')}">${icon('search')}</button><nav>${nav('account', 'account', 'Account', 'حسابي')}${nav('favorites', 'heart', 'Favorites', 'المفضلة')}</nav>${a('bag', icon('bag', t('Bag', 'السلة')) + (p.bag.length ? '<b>' + p.bag.reduce((s, i) => s + i.qty, 0) + '</b>' : ''), 'ico bag')}</div></header>
<dialog id="drawer">${close}${langLink}${links([...primary, ...more, ...service])}</dialog>
<dialog id="search"><div class="between"><strong>${t('Search', 'بحث')}</strong>${close}</div><form action="/${lang}/search" class="row"><input autofocus name="q" aria-label="${t('Search caps', 'ابحث عن كاب')}" value="${e(q.q)}"><button>${icon('search', t('Search', 'بحث'))}</button></form><div class="row">${a('finder', t('Find a cap', 'دور على كاب'))}${a('visual', t('Search by photo', 'بحث بصورة'))}</div></dialog>
<div id="message" role="status" hidden></div>
${c.preview ? '<aside class="row">' + a('cv?tab=content', t('Preview · Back to publishing', 'معاينة · ارجع للنشر'), 'chip') + '</aside>' : ''}
<main id="main"  class="${home ? 'home' : 'page'}">${home ? '' : '<h1>' + e(title) + '</h1>'}${html}</main>
<footer><div><img src="/reverse.png" width="147" height="40" alt="021"><p>${c.d.cfg.authority === 'center' ? t('IT’S ALWAYS 021.', 'ديما 021.') : c.d.cfg.authority === 'demo' ? t('Sample products and prices · Browsing only', 'منتجات وأسعار تجريبية · للتصفّح فقط') : t('Private studio · Sandbox only', 'تجربة خاصة · بدون بيع حقيقي')}</p>${langLink}</div>${footer}</footer></body></html>`
}
