import { restricted, listed } from './releases.ts'
import { all, check, get, hash, id, row, type Data, type Variant, type Dict } from './model.ts'
export type Locale = 'ar' | 'en'
export type Projection = Pick<Variant, 'id' | 'name' | 'price' | 'media' | 'mode' | 'size' | 'available'>
export type CatalogResponse = { tenant: '021'; variants: Projection[] }
export class CVClient {
  private origin: string
  constructor(origin: string) {
    const url = new URL(origin)
    check(['localhost', '127.0.0.1'].includes(url.hostname) || url.protocol === 'https:')
    this.origin = url.origin
  }
  async catalog(): Promise<CatalogResponse> {
    const res = await fetch(this.origin + '/api/v1/catalog', {
      headers: { 'x-cv-brand-id': '021' },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    })
    check(res.ok)
    const data = (await res.json()) as CatalogResponse
    check(data.tenant === '021' && data.variants.every((v) => v.id && Number.isSafeInteger(v.price.LYD)))
    return data
  }
}
export function join(d: Data, u: string) {
  const p = get(d, u)
  check(!p.member)
  p.member = true
  const key = id() + id()
  row(d, 'identity', u, { digest: hash(key) }, 'active')
  return key
}
export function backupKey(d: Data, u: string) {
  check(get(d, u).member)
  for (const r of all(d.rows))
    if (r.kind === 'recovery' && r.owner === u && r.state === 'active') r.state = 'revoked'
  const code = id() + id()
  row(d, 'recovery', u, { digest: hash(code) }, 'active', Date.now() + 90 * 86400000)
  return code
}
export function recover(d: Data, u: string, code: string) {
  const r = all(d.rows).find(
    (x) =>
      x.kind === 'recovery' &&
      x.state === 'active' &&
      x.until > Date.now() &&
      x.data.digest === hash(code),
  )
  check(
    r &&
      r.owner !== u &&
      code.length === 48 &&
      get(d, r.owner).member &&
      !all(d.rows).some((x) => x.kind === 'identity' && x.owner === r.owner && x.data.username),
    'Recovery code unavailable / رمز الاسترجاع غير صالح',
  )
  r.state = 'used'
  for (const key of all(d.rows))
    if (key.kind === 'identity' && key.owner === r.owner) key.state = 'revoked'
  const access = id() + id()
  row(d, 'identity', r.owner, { digest: hash(access) }, 'active')
  return { owner: merge(d, u, access), access }
}
export function merge(d: Data, u: string, key: string) {
  const p = get(d, u),
    record = all(d.rows).find(
      (r) => r.kind === 'identity' && r.data.digest === hash(key) && r.state === 'active',
    )
  check(
    !p.member && record && record.owner !== u && key.length === 48,
    'Check your private key / راجع رمز الدخول',
  )
  check(!all(d.orders).some((o) => o.owner === record.owner && o.status === 'holding'))
  mergeCustomer(d, u, record.owner)
  return record.owner
}
export function mergeCustomer(d: Data, u: string, owner: string) {
  const p = get(d, u),
    buyer = get(d, owner)
  check(!p.member && buyer.member && u !== owner)
  check(!all(d.orders).some((o) => o.owner === u && o.status === 'holding'))
  const quantities: Dict<number> = {}
  for (const { sku, qty } of buyer.bag.concat(p.bag)) quantities[sku] = (quantities[sku] || 0) + qty
  buyer.bag = Object.entries(quantities).map(([sku, qty]) => ({ sku, qty }))
  buyer.likes = [...new Set([...buyer.likes, ...p.likes])]
  p.bag = []
  p.likes = []
  for (const o of all(d.orders)) if (o.owner === u) o.owner = owner
  for (const r of all(d.rows)) if (r.owner === u) r.owner = owner
  buyer.later = [...(buyer.later || []), ...(p.later || [])].slice(0, 12)
  if (!buyer.preferredSize) buyer.preferredSize = p.preferredSize
  if (!buyer.cm) buyer.cm = p.cm
  delete d.profiles[u]
}
export function publicOrigin(d: Data, env = process.env) {
  const origin = env.CV021_STOREFRONT_ORIGIN || ''
  return env.CV021_MODE === 'live' &&
    env.CV021_RELEASE === 'approved' &&
    (env.VERCEL ? env.VERCEL_ENV === 'production' : env.NODE_ENV === 'production') &&
    /^https:\/\/[a-z0-9.-]+$/.test(origin) &&
    d.cfg.authority === 'center' &&
    d.cfg.searchIndex === 'on' &&
    (!d.cfg.displayMode || d.cfg.displayMode === 'normal')
    ? origin
    : ''
}
export function publicProducts(d: Data) {
  return all(d.variants)
    .filter((v) => listed(d, v.id) && !restricted(d, v.id))
    .map((v) => 'product/' + v.id)
}
export function metadata(domain: string, path: string, lang: Locale, v?: Variant, approved = false) {
  const publicPath =
    /^(|shop|ready|new|collections|care|fit|shipping|story|product\/[A-Za-z0-9_-]+)$/.test(path)
  if (!approved || !publicPath) return ''
  const origin = new URL(domain)
  check(origin.protocol === 'https:' && origin.origin === domain)
  const route = (l: string) => domain + '/' + l + '/' + path,
    here = route(lang)
  const links =
    '<link rel="canonical" href="' +
    here +
    '">' +
    ['ar', 'en']
      .map((l) => '<link rel="alternate" hreflang="' + l + '" href="' + route(l) + '">')
      .join('')
  if (!v) return links
  const label = v.name[lang === 'en' ? 0 : 1]
  const offers = ['LYD', 'USD'].map((c) => ({
    '@type': 'Offer',
    url: here,
    priceCurrency: c,
    price: c === 'LYD' ? (v.price.LYD / 1000).toFixed(3) : (v.price.USD / 100).toFixed(2),
    availability:
      'https://schema.org/' +
      (v.mode === 'pre' && v.incoming
        ? 'PreOrder'
        : v.mode === 'ready' && v.available
          ? 'InStock'
          : 'OutOfStock'),
  }))
  return (
    links +
    '<script type="application/ld+json">' +
    JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Product', name: label, sku: v.id, image: domain + v.media[0], offers },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: lang === 'en' ? 'Shop' : 'المتجر',
              item: domain + '/' + lang + '/shop',
            },
            { '@type': 'ListItem', position: 2, name: label, item: here },
          ],
        },
      ],
    }).replaceAll('<', '\\u003c') +
    '</script>'
  )
}
export function sitemap(domain: string, paths: string[], approved = false) {
  const nodes = paths
    .filter((p) => metadata(domain, p, 'en', undefined, approved))
    .flatMap((p) => ['en', 'ar'].map((l) => '<url><loc>' + domain + '/' + l + '/' + p + '</loc></url>'))
  return '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + nodes.join('') + '</urlset>'
}
