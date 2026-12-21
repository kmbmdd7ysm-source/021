import { randomBytes, createHash } from 'node:crypto'
export const id = () => randomBytes(18).toString('base64url')
export const hash = (v: string) => createHash('sha256').update(v).digest('hex')
export const day = 86400000
export function check(condition: unknown, message = 'Unavailable / غير متاح'): asserts condition {
  if (!condition) throw new Problem(message)
}
export class Problem extends Error {}
export type Dict<T> = Record<string, T>
export type Currency = 'LYD' | 'USD'
export type Label = [string, string]
export const shades: Dict<[string, string]> = {
  navy: ['#141d36', 'كحلي'],
  forest: ['#174838', 'أخضر غامق'],
  burgundy: ['#762638', 'عنابي'],
  chocolate: ['#55332a', 'بني'],
  stone: ['#bba789', 'حجري'],
  'washed black': ['#343438', 'أسود مغسول'],
  cream: ['#f6e4c8', 'كريمي'],
  blue: ['#1738a0', 'أزرق'],
}
// Separate from the palette offered for custom orders.
export const displayShades: Dict<[string, string]> = {
  ...shades,
  black: ['#171719', 'أسود'],
  white: ['#fafafa', 'أبيض'],
  red: ['#c02031', 'أحمر'],
  orange: ['#ed772f', 'برتقالي'],
  yellow: ['#f8c628', 'أصفر'],
  pink: ['#ebabc5', 'وردي'],
  grey: ['#989a9d', 'رمادي'],
  gold: ['#c69d46', 'ذهبي'],
  sky: ['#90c8e6', 'سماوي'],
  camo: ['#746d4e', 'مموّه'],
  teal: ['#269d95', 'فيروزي'],
  tan: ['#d4b48e', 'جملي'],
  green: ['#187548', 'أخضر'],
  olive: ['#686836', 'زيتي'],
}
export const taxonomy = {
  teams: ['Yankees', 'Dodgers', 'Bulls', 'Celtics', 'Lakers', 'Nets', 'Heat'],
  models: ['59FIFTY', '9FORTY', '9FIFTY'],
  brands: ['New Era'],
  styles: ['Fitted', 'Snapback', 'Trucker', 'Dad Cap', 'Adjustable', 'Beanie', 'Bucket'],
}
export type PickQuantity = { place: string; qty: number }
export type Variant = {
  bins?: PickQuantity[]
  studio?: { film: string; mesh: string; rights: string }
  publication?: 'draft' | 'published' | 'archived' | 'display'
  galleryFolder?: string
  sequence?: number
  publishedAt?: number
  unitsSold?: number
  description?: Label
  related?: string[]
  id: string
  model: string
  name: Label
  style: string
  brand: string
  team: string
  league: string
  collection: string
  sku: string
  barcode: string
  supplier: string
  batch: string
  media: string[]
  crown: string
  brim: string
  thread: string
  material: string
  closure: string
  curve: string
  height: string
  fit: string
  size: string
  cm: number[]
  smallLogo?: boolean
  frontLogo?: boolean
  equipment?: {
    type: 'care' | 'travel' | 'storage'
    capacity: number
    dimensions: string
    materials: string[]
    styles: string[]
    reference: string
  }
  chart: string
  care: Label
  price: Record<Currency, number>
  cost: number
  limited: boolean
  mode: 'ready' | 'pre' | 'soon' | 'restock'
  available: number
  held: number
  allocated: number
  incoming: number
  damaged: number
  returned: number
  location: string
  threshold: number
}
export type Item = { sku: string; qty: number }
export type Line = Item & {
  picks?: PickQuantity[]
  price: number
  cost: number
  parcel: number
  pre: boolean
  issuedCost?: number
  issuedLYD?: number
  undelivered?: boolean
  creditTax?: number
  phase: 'held' | 'allocated' | 'cancelled' | 'delivered' | 'returned'
  refund: number
}
export type Route = {
  city: string
  ar: string
  country?: string
  exclude?: string[]
  expense?: number
  carrier: string
  currency: Currency
  days: number
  rate: number
  cod: boolean
  active: boolean
}
export type Profile = {
  name?: string
  language?: 'en' | 'ar'
  currency?: Currency
  channel?: string
  bag: Item[]
  likes: string[]
  passes: string[]
  compare: string[]
  recent: string[]
  saved: string[]
  later?: Item[]
  preferredSize?: string
  giftDraft?: { sku: string; message: string }
  cm: number
  fitChoice?: number
  feedback: Dict<number>
  address: string
  phone: string
  consent: boolean
  personal: boolean
  member: boolean
  birthday: string
  attr: string
  ref: string
  created: number
}
export function profile(now = Date.now()): Profile {
  return {
    bag: [],
    likes: [],
    passes: [],
    compare: [],
    recent: [],
    saved: [],
    cm: 0,
    feedback: {},
    address: '',
    phone: '',
    consent: false,
    personal: true,
    member: false,
    birthday: '',
    attr: '',
    ref: '',
    created: now,
  }
}
export type Parcel = {
  stage: string
  tracking?: string
  exception?: string
  eta: number
  history: { at: number; stage: string; note: string }[]
}
export type Portion = {
  when: 'now' | 'delivery'
  parcel: number
  method: string
  amount: number
  allocation: Dict<number>
}
export type Installment = Portion & {
  id: string
  order: string
  currency: Currency
  created: number
  confirmed?: number
  reference?: string
  staff?: string
  receipt?: string
  digest?: string
  settlement?: string
  reviewed?: { staff: string; reference: string; at: number }
  revision: number
  status: 'pending' | 'review' | 'paid' | 'failed' | 'cancelled'
  refunds: { at: number; amount: number; job: string }[]
}
export type Quote = {
  schedule?: {
    percent: number
    shippingNow: boolean
    parts: Portion[]
    collection: string
    cashMode: string
    expiry: number
    depositChecks: string
    bankChecks: string
    balanceWindow: string
  }
  transfer?: { bank: string; holder: string; account: string }
  lines: Line[]
  route: Route
  shipping: number
  discount: number
  tax: number
  taxRate?: number
  pack: number
  packCost?: number
  total: number
  due: number
  currency: Currency
  fx: number
  parcelDays: number[]
  method: string
  wrap: string
  coupon: string
  start: string
}
export type Order = Quote & {
  installments?: Installment[]
  id: string
  owner: string
  track: string
  address: string
  phone: string
  at: number
  expires: number
  status: 'holding' | 'confirmed' | 'cancelled' | 'expired' | 'complete'
  pay: string
  paid: number
  refunded: number
  parcels: Parcel[]
  attr: string
  channel: string
  location: string
  receipt: string
  returnState: string
  token: string
}
export type Posting = {
  id: string
  at: number
  doc: string
  ref: string
  debit: string
  credit: string
  amount: number
  currency: Currency
  fx: number
  reverses: string
}
export type Row = {
  id: string
  owner: string
  kind: string
  state: string
  at: number
  until: number
  data: Dict<string>
  link: string
}
export type Data = {
  variants: Dict<Variant>
  profiles: Dict<Profile>
  orders: Dict<Order>
  posts: Dict<Posting>
  audit: Dict<Row>
  events: Dict<Row>
  rows: Dict<Row>
  jobs: Dict<Row>
  routes: Dict<Route>
  cfg: Dict<string>
}
export function row(
  d: Data,
  kind: string,
  owner: string,
  data: Dict<string> = {},
  state = 'open',
  until = 0,
  bucket: 'rows' | 'events' | 'audit' | 'jobs' = 'rows',
  at = Date.now(),
) {
  const r = { id: id(), owner, kind, state, data, at, until, link: id() }
  d[bucket][r.id] = r
  return r
}
export function seed(): Data {
  const d: Data = {
    variants: {},
    profiles: {},
    orders: {},
    posts: {},
    audit: {},
    events: {},
    rows: {},
    jobs: {},
    routes: {},
    cfg: {
      days: '15',
      start: 'payment',
      deposit: '50',
      cashMode: 'point',
      cashInstructions: 'Demo only · نقطة تجريبية فقط',
      coupon: 'PAIR',
      percent: '5',
      fx: '5000',
      tax: '0',
      hold: '600',
      points: '1',
      expiry: '365',
      returns: '14',
      wrap: '6000',
      black: '3',
      cost_black: '15000',
      cost_gift: '6000',
      cost_standard: '3000',
      blackMargin: '50000',
      gift: '30',
      standard: '120',
      threshold: '25',
      tiers: '0,100,500,1000',
      freeShipTier: '4',
      perkMargin: '50000',
      methods: 'card,local,bank,cod,apple,google',
      quiet: '21,9',
      valuation: 'FIFO',
      closed: '0',
      launch: '',
      hero: 'IT’S ALWAYS 021.',
      hero_ar: 'ديما 021.',
      location: 'LY-LAB',
      zone: 'Africa/Tripoli',
      lineOptions:
        'Find Your Fit|From the City. For Every City|The Cap Destination|One City. Every Style',
    },
  }
  const models = [
    ['Meridian', 'ميريديان', 'Fitted', 'navy', 'navy', 'cream', 'Wool', 285],
    ['Field Club', 'فيلد كلوب', 'Adjustable', 'cream', 'forest', 'forest', 'Cotton', 235],
    ['Atlas', 'أطلس', 'Dad Cap', 'burgundy', 'burgundy', 'cream', 'Cotton', 215],
    ['Night Shift', 'ليل', 'Dad Cap', 'washed black', 'washed black', 'cream', 'Cotton', 245],
    ['Transit', 'ترانزيت', 'Trucker', 'chocolate', 'chocolate', 'chocolate', 'Mesh', 210],
    ['Court', 'الملعب', 'Snapback', 'forest', 'forest', 'forest', 'Wool', 260],
    ['Dune', 'كثيب', 'Bucket', 'stone', 'stone', 'stone', 'Cotton', 190],
    ['Harbour', 'الميناء', 'Beanie', 'navy', 'navy', 'navy', 'Knit', 180],
    ['Meridian', 'ميريديان', 'Fitted', 'blue', 'blue', 'cream', 'Wool', 295],
  ] as const
  models.forEach(([name, ar, style, crown, brim, thread, material, value], i) => {
    const sizes = style === 'Fitted' ? ['56', '58', '60'] : ['OS']
    sizes.forEach((size, j) => {
      const key = 'C' + (i + 1) + '-' + size
      d.variants[key] = {
        id: key,
        model: 'C' + (i + 1),
        name: [name, ar],
        style,
        brand: 'Studio sample',
        team: '',
        league: '',
        collection: i % 2 ? 'After Hours' : 'Coast',
        sku: 'LAB-' + key,
        barcode: '02100000' + i + '0' + j,
        supplier: 'LAB',
        batch: 'B1',
        media: ['/p/' + i + '.webp', '/p/' + i + 'b.webp', ...(i < 2 ? ['/p/look' + i + '.webp'] : [])],
        crown,
        brim,
        thread,
        material,
        closure:
          size !== 'OS' ? 'Closed' : ['Bucket', 'Beanie'].includes(style) ? 'Slip-on' : 'Adjustable',
        curve: i === 5 ? 'Flat' : i === 7 ? '—' : 'Curved',
        height: i === 2 || i === 3 ? 'Low' : 'High',
        fit: size === 'OS' ? '54–61 cm' : size + ' cm',
        size,
        cm: size === 'OS' ? [54, 61] : [+size - 1, +size + 1],
        chart: 'Studio sample 1.0',
        care: ['Spot clean. Air dry away from heat.', 'نظّف البقعة بلطف وجفّف بعيد عن الحرارة.'],
        price: { LYD: value * 1000, USD: value * 20 },
        cost: value * 410,
        smallLogo: [0, 1, 2, 3, 8].includes(i),
        frontLogo: [0, 1, 2, 3, 8].includes(i),
        limited: false,
        mode: i === 2 ? 'pre' : i === 7 ? 'soon' : i === 5 ? 'restock' : 'ready',
        available: [2, 5, 7].includes(i) || (i === 8 && j === 2) ? 0 : 5,
        held: 0,
        allocated: 0,
        incoming: i === 2 ? 10 : 0,
        damaged: 0,
        returned: 0,
        location: 'LY-LAB/A1',
        threshold: 2,
      }
    })
  })
  for (const [
    i,
    s,
  ] of 'Tripoli طرابلس,Benghazi بنغازي,Misrata مصراتة,Sabha سبها,Zawiya الزاوية,Derna درنة,Tobruk طبرق,Sirte سرت,Khoms الخمس,Zliten زليتن,Gharyan غريان,Bayda البيضاء,Ajdabiya أجدابيا,Kufra الكفرة,Ghat غات,Murzuq مرزق,Zuwara زوارة,Nalut نالوت,Ghadames غدامس,London لندن,Rome روما,Tunis تونس,Dubai دبي'
    .split(',')
    .entries()) {
    const [city, ar] = s.split(' '),
      ly = i < 19
    d.routes[city] = {
      city,
      ar,
      carrier: ly ? 'Local lab' : 'Air lab',
      currency: ly ? 'LYD' : 'USD',
      days: i === 0 ? 2 : ly ? 4 : 8,
      rate: i === 0 ? 12000 : ly ? 20000 : 2500,
      cod: ly,
      active: true,
    }
  }
  return d
}
export const stock = (v: Variant) =>
  v.publication === 'display' ? 0 : v.mode === 'ready' ? v.available : v.mode === 'pre' ? v.incoming : 0
export const all = <T>(x: Dict<T>) => Object.values(x)
export function own<T extends { owner: string }>(r: T | undefined, user: string) {
  check(r && r.owner === user, 'Private / خاص')
  return r
}
export const get = (d: Data, user: string) => d.profiles[user] ?? (d.profiles[user] = profile())
export function format(n: number, c: Currency, ar = false) {
  check(Number.isSafeInteger(n))
  const scale = c === 'LYD' ? 3 : 2
  const raw = String(Math.abs(n)).padStart(scale + 1, '0')
  const fraction = raw.slice(-scale).replace(/0+$/, '')
  return (
    (n < 0 ? '-' : '') +
    raw.slice(0, -scale) +
    (fraction ? '.' + fraction.padEnd(2, '0') : '') +
    ' ' +
    (ar && c === 'LYD' ? 'د.ل' : c)
  )
}
export function roundedRatio(n: number, m: number, d: number) {
  check([n, m, d].every(Number.isSafeInteger) && d > 0)
  const a = BigInt(n) * BigInt(m),
    b = BigInt(d)
  const value = Number((a < 0n ? -1n : 1n) * (((a < 0n ? -a : a) + b / 2n) / b))
  check(Number.isSafeInteger(value))
  return value
}
export const base = (n: number, c: Currency, fx: number) => (c === 'LYD' ? n : roundedRatio(n, 100, fx))
