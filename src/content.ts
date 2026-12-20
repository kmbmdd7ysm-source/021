import { asset } from './studio.ts'
import { readdirSync } from 'node:fs'
import { all, check, row, type Data, type Dict, type Label } from './model.ts'
export const slots: Dict<Label> = {
  arrivals: ['New arrivals', 'وصل حديثاً'],
  styles: ['Shop by style', 'الأنواع'],
  featured: ['Featured collection', 'التشكيلة المختارة'],
  edit: ['The 021 Edit', 'اختيارات 021'],
  shipping: ['Shipping policy', 'سياسة الشحن'],
  policies: ['Terms and privacy', 'الشروط والخصوصية'],
  care: ['Care', 'العناية'],
  story: ['Our story', 'قصتنا'],
  contact: ['Contact details', 'بيانات التواصل'],
  seo: ['Store description', 'وصف المتجر'],
  poster: ['Hero image and alternative text', 'صورة الغلاف والوصف'],
}
const library =
  process.env.CV021_API_ORIGIN || process.env.VERCEL_ENV === 'production' ? [] : readdirSync('public/p')
export const mediaFiles = library.filter((k) => /^[\w-]+\.webp$/.test(k))
export const films = library.filter((k) => /^[\w-]+\.(webm|mp4)$/.test(k))
export const destinations = [
  'shop',
  'new',
  'collections',
  'community',
  'discover',
  'drops',
  'ready',
  'styles',
  'edit',
  'teams',
  'contact',
  'support',
  'shipping',
  'policies',
  'care',
  'fit',
  'story',
  'club',
  'finder',
]
export function draft(d: Data, staff: string, b: Dict<string>) {
  const start = Date.parse(b.start + 'Z'),
    end = Date.parse(b.end + 'Z')
  check(
    Object.hasOwn(slots, b.slot) &&
      /[a-zA-Z]/.test(b.en) &&
      /[\u0621-\u064A]/.test(b.ar) &&
      b.en.length <= 600 &&
      b.ar.length <= 600 &&
      start < end &&
      destinations.includes(b.link),
  )
  check(
    !b.image ||
      (d.cfg.authority === 'center'
        ? all(d.rows).some(
            (r) =>
              r.kind === 'catalog image' &&
              r.state === 'approved' &&
              r.link === b.image &&
              d.variants[r.data.sku]?.publication === 'published',
          )
        : mediaFiles.includes(b.image)),
  )
  check(!b.film || (b.slot === 'poster' && films.includes(b.film) && b.rights))
  check(b.slot !== 'poster' || b.image)
  if (b.showcase) {
    const v = d.variants[b.showcase]
    check(
      b.slot === 'poster' &&
        !b.film &&
        v?.publication === 'published' &&
        (asset(v, 'film') || asset(v, 'mesh')),
    )
  }
  const skus = b.sequence ? b.sequence.split(',').map((x) => x.trim()) : []
  check(
    skus.length <= 8 &&
      new Set(skus).size === skus.length &&
      skus.every((k) => Object.hasOwn(d.variants, k)),
  )
  return row(
    d,
    'layout',
    staff,
    {
      slot: b.slot,
      en: b.en,
      ar: b.ar,
      link: b.link,
      image: b.image || '',
      film: b.film || '',
      showcase: b.showcase || '',
      rights: b.rights || '',
      sequence: skus.join(','),
    },
    'draft',
    end,
    'rows',
    start,
  )
}
export function layout(d: Data, slot: string, preview = '', now = Date.now()) {
  const rows = all(d.rows).filter((x) => x.kind === 'layout' && x.data.slot === slot)
  const r =
    rows.find((x) => preview && x.id === preview) ||
    rows
      .filter((x) => x.state === 'scheduled' && x.at <= now && x.until > now)
      .sort((a, b) => b.at - a.at)[0]
  return r?.data
}
export function copy(d: Data, slot: string, lang: string, fallback: string, preview = '') {
  return layout(d, slot, preview)?.[lang] || fallback
}
