import { galleryActive } from './gallery.ts'
import { pick, putBack } from './locations.ts'
import { adjustment } from './charts.ts'
import { allocate, restricted } from './releases.ts'
import {
  all,
  base,
  check,
  day,
  get,
  hash,
  row,
  shades,
  stock,
  taxonomy,
  type Data,
  type Dict,
  type Profile,
  type Variant,
} from './model.ts'
export function fit(v: Variant, cm: number, preference = 0) {
  if (!v.chart || v.cm.length !== 2 || !cm) return false
  const n = cm + Math.sign(preference) * 0.6
  return n >= v.cm[0] && n <= v.cm[1]
}
export function measure(d: Data, b: Dict<string>) {
  const known = d.variants[b.known]
  if (b.known)
    check(known?.chart && known.cm.length === 2 && known.size !== 'OS', 'Unknown chart / جدول غير معروف')
  const cm = b.known ? (known.cm[0] + known.cm[1]) / 2 : +b.cm * (b.unit === 'in' ? 2.54 : 1)
  check(cm >= 40 && cm <= 80)
  return Math.round(cm * 100) / 100
}
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ـ/g, '')
    .replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
    .replace(/[\u064b-\u065f]/g, '')
function near(a: string, b: string) {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1 || a.length < 4) return false
  for (let i = 0; i < a.length; i++)
    if (a[i] !== b[i])
      return (
        [a.slice(i + 1), a.slice(i)].includes(b.slice(i + 1)) ||
        a.slice(i + 1) === b.slice(i) ||
        (a[i] + a[i + 1] === b[i + 1] + b[i] && a.slice(i + 2) === b.slice(i + 2))
      )
  return true
}
export function parseQuery(q: string) {
  const x = normalize(q),
    has = (re: RegExp) => re.test(x)
  const color = has(/كحل(?!ي)|اسود|سودا|سوداء|سوده|black|blk|blak/)
    ? 'washed black'
    : has(/كحلي|نيفي|navy|navvy|navi|navie/)
      ? 'navy'
      : has(/اخضر|زيتي|forest|green/)
        ? 'forest'
        : has(/ازرق|\bblue\b(?!\s+jays\b)/)
          ? 'blue'
          : has(/بني|brown|chocolate/)
            ? 'chocolate'
            : has(/عنابي|نبيتي|burgundy|خمري/)
              ? 'burgundy'
              : has(/حجري|بيج|\bstone\b/)
                ? 'stone'
                : has(/ابيض|white|ivory|cream|كريمي/) && !has(/شعار|logo|star/)
                  ? 'cream'
                  : undefined
  const style = has(/شبك|تراكر|تراكرز|truker|trucker|trcker/)
    ? 'Trucker'
    : has(/ثابت|فيتد|فيتيد|fittd|fited/)
      ? 'Fitted'
      : has(/سناپ|سناب|snap ?back/)
        ? 'Snapback'
        : has(/بكت|باكت|bucket/)
          ? 'Bucket'
          : has(/بيني|صوفي|beanie/)
            ? 'Beanie'
            : has(/داد|dad ?cap/)
              ? 'Dad Cap'
              : has(/قابل للتعديل|adjustable/)
                ? 'Adjustable'
                : taxonomy.styles.find((k) => x.includes(k.toLowerCase()))
  const range = x.match(/(?:between|بين|من)\s*(\d+)\s*(?:and|to|و|الي|لـ?|-)\s*(\d+)/)
  const ceiling = x.match(
    /(?:مش فوق|ما ?يفوتش|ما ?تفوتش|ما ?يتخطاش|ما ?يطلعش عن|لحد|بلاش اكثر من|ما ?[يت]زيدش (?:عن|علي)|بالكثير|ميزانيتي|في حدود|ما ?يتعداش|ما ?يتجاوزش|سقف السعر|مش اكثر من|مش اكتر من|no more than|budget(?: of)?|بحد اقصي|تحت|اقل من|under|below|max|up to|within|≤)\s*(\d+)/,
  )?.[1]
  const min =
    range?.[1] ||
    (!ceiling ? x.match(/(?:فوق|اكثر من|at least|above|over|minimum|≥)\s*(\d+)/)?.[1] : undefined)
  const max = range?.[2] || ceiling || (!min ? x.match(/(\d+)\s*(?:دينار|lyd)/)?.[1] : undefined)
  const team =
    taxonomy.teams.find((k) => x.includes(k.toLowerCase())) ||
    Object.entries({
      يانكيز: 'Yankees',
      دودجرز: 'Dodgers',
      ليكرز: 'Lakers',
      بولز: 'Bulls',
      سيلتكس: 'Celtics',
      هيت: 'Heat',
      جاينتس: 'Giants',
      نتس: 'Nets',
    }).find(([key]) => x.includes(key))?.[1]
  const size = x.match(/(?:size|مقاسي|مقاس|قياس|سايز)\s*(\d+\s+\d\/\d|\d+|os)/)?.[1]?.toUpperCase()
  const brand = /نيو ?ايرا/.test(x)
    ? 'New Era'
    : taxonomy.brands.find((k) => x.includes(k.toLowerCase()))
  const model = taxonomy.models.find((k) => x.includes(k.toLowerCase()))
  return {
    color,
    style,
    max,
    min,
    team,
    size,
    brand,
    model,
    pre: has(/pre[ -]?order|طلب مسبق|حجز مسبق/),
    ready: has(
      /توا|توه|هلبا جاهز|في الحين|تو\b|حاضر|مخزون|in-stock|available|متوفر|موجود|جاهز|ready|in stock|now/,
    ),
    light: has(/ابيض|white|cream/) && has(/شعار|logo|star/),
    small: has(/صغير|small/),
    front: has(/قدام|front/),
  }
}
export function search(d: Data, p: Profile, q: Dict<string>) {
  const gallery = galleryActive(d)
  let raw = q.q || ''
  let candidates = all(d.variants)
  // A complete display name identifies the models before interpreting words as facets.
  if (gallery && raw.trim()) {
    const term = normalize(raw.trim())
    const named = candidates.filter((v) => v.name.some((name) => normalize(name) === term))
    if (named.length) {
      candidates = named
      raw = ''
    }
  }
  const x = parseQuery(raw),
    terms = normalize(raw).split(/\s+/)
  const query = normalize(raw)
    .replace(/[^\p{L}\p{N}/.-]+/gu, ' ')
    .trim()
  const facets = (key: 'brand' | 'team' | 'model' | 'collection') => {
    const choices = [
      ...new Set(
        all(d.variants)
          .map((v) => v[key])
          .filter(Boolean),
      ),
    ].sort((a, b) => b.length - a.length)
    const exact = choices.find((k) => (' ' + query + ' ').includes(' ' + normalize(k) + ' '))
    if (exact) return exact
    const candidates = choices.filter(
      (k) =>
        key !== 'model' && k.length >= 5 && terms.some((t) => t.length >= 5 && near(t, normalize(k))),
    )
    return candidates.length === 1 ? candidates[0] : undefined
  }
  x.team ??= facets('team')
  x.brand ??= facets('brand')
  x.model ??= facets('model')
  const palette: Dict<string[]> = {
    'washed black': ['black'],
    forest: ['green', 'olive'],
    blue: ['sky'],
    cream: ['white'],
    stone: ['tan'],
  }
  if (gallery && (!x.color || terms.includes('زيتي'))) {
    const colors = {
      red: 'احمر',
      pink: 'وردي',
      orange: 'برتقالي',
      yellow: 'اصفر',
      grey: 'رمادي',
      olive: 'زيتي',
      teal: 'فيروزي',
      camo: 'مموه',
      sky: 'سماوي',
      tan: 'جملي',
    }
    x.color = Object.entries(colors).find(([key, ar]) => terms.includes(key) || terms.includes(ar))?.[0]
  }
  const byCode = all(d.variants).find((v) =>
    [v.sku, v.id, v.barcode].some((s) => s && terms.includes(normalize(s))),
  )
  const collection = facets('collection')
  const constraints = !!byCode || !!collection || Object.values(x).some(Boolean)
  const filtered = candidates.filter((v) => {
    const tokens = normalize(
      [v.name.join(' '), v.style, v.team, v.material, v.collection, v.id, v.brand, v.crown].join(' '),
    ).split(' ')
    const hit =
      !raw ||
      constraints ||
      terms.some((a) => a.length >= 2 && tokens.some((b) => b.includes(a) || near(a, b))) ||
      /^(كاب|طاقيه|caps?|قبعه)$/.test(terms[0])
    return (
      hit &&
      (!collection || v.collection === collection) &&
      (!byCode || byCode.id === v.id) &&
      (!x.team || v.team === x.team) &&
      (!x.brand ||
        v.brand === x.brand ||
        (gallery && x.brand === 'New Era' && /New Era|59FIFTY|9TWENTY/.test(v.name[0]))) &&
      (!x.model ||
        v.model === x.model ||
        (gallery && (v.name[0].includes(x.model) || (x.model === '59FIFTY' && v.style === 'Fitted')))) &&
      (!x.size || v.size === x.size) &&
      (!x.min || v.price.LYD >= Number(x.min) * 1000) &&
      (!x.color || x.color === v.crown || (gallery && palette[x.color]?.includes(v.crown))) &&
      (!x.style || x.style === v.style) &&
      (!x.light || v.thread === 'cream' || (gallery && v.thread === 'white')) &&
      (!x.small || v.smallLogo) &&
      (!x.front || v.frontLogo) &&
      (!x.max || v.price.LYD <= +x.max * 1000) &&
      (!(x.ready || q.ready) || (v.mode === 'ready' && stock(v) > 0)) &&
      (!(x.pre || q.pre) || (v.mode === 'pre' && stock(v) > 0)) &&
      (!q.min || v.price.LYD >= +q.min * 1000) &&
      (!q.max || v.price.LYD <= +q.max * 1000) &&
      (!q.fit || (p.preferredSize ? v.size === p.preferredSize : fit(v, p.cm, adjustment(p, v)))) &&
      [
        'style',
        'crown',
        'thread',
        'brim',
        'collection',
        'team',
        'size',
        'brand',
        'model',
        'league',
        'curve',
      ].every((k) => !q[k] || v[k as keyof Variant] === q[k])
    )
  })
  const sold = new Map<string, number>()
  if (q.sort === 'sales')
    for (const v of all(d.variants)) sold.set(v.model, (sold.get(v.model) || 0) + (v.unitsSold || 0))
  const cmp = (a: Variant, b: Variant) =>
    Number(!stock(a)) - Number(!stock(b)) ||
    (q.sort === 'stock'
      ? Number(a.mode !== 'ready') - Number(b.mode !== 'ready')
      : q.sort === 'sales'
        ? (sold.get(b.model) || 0) - (sold.get(a.model) || 0)
        : q.sort === 'low'
          ? a.price.LYD - b.price.LYD
          : q.sort === 'high'
            ? b.price.LYD - a.price.LYD
            : q.sort === 'new'
              ? (b.publishedAt || 0) - (a.publishedAt || 0) ||
                b.model.localeCompare(a.model, undefined, { numeric: true })
              : (a.sequence ?? 999) - (b.sequence ?? 999) || a.model.localeCompare(b.model)) ||
    a.id.localeCompare(b.id)
  return filtered.sort(cmp).filter((v, i) => filtered.findIndex((x) => x.model === v.model) === i)
}
// Instance-based recommendation. Only the active buyer's opted-in examples enter the model.
export function affinity(d: Data, p: Profile, candidate: Variant) {
  if (!p.personal) return 0
  const axes = [
    'style',
    'height',
    'material',
    'crown',
    'brim',
    'thread',
    'curve',
    'closure',
    'collection',
  ] as const
  const labels = new Map([
    ...p.passes.map((k) => [k, -1] as const),
    ...p.likes.map((k) => [k, 1] as const),
  ])
  const neighbors = [...labels]
    .flatMap(([key, sign]) => {
      const v = d.variants[key]
      if (!v) return []
      const matches = axes.filter((a) => v[a] === candidate[a]).length
      return [{ weight: (matches / axes.length) ** 2, sign }]
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
  return (
    neighbors.reduce((s, x) => s + x.sign * x.weight, 0) /
    Math.max(
      1,
      neighbors.reduce((s, x) => s + x.weight, 0),
    )
  )
}
export function rank(d: Data, p: Profile, q: Dict<string>, totalBudget = false) {
  const budget = q.budget ? +q.budget * 1000 : 1e9
  const personal = new Map<string, number>()
  if (q.age === 'child') return []
  const pool = search(d, p, { style: q.style, team: q.team, fit: p.cm ? 'yes' : '' }).filter(
    (v) => stock(v) && v.price.LYD <= budget,
  )
  for (const v of pool) personal.set(v.id, affinity(d, p, v))
  const score = (v: Variant) =>
    Number(q.age === 'teen' && v.closure === 'Adjustable') * 4 +
    Number(v.mode === 'ready') * 2 +
    Number(q.color === v.crown) * 6 +
    Number(q.color === v.brim) * 2 +
    Number(q.color === v.thread) +
    Number(
      (q.occasion === 'court' && v.height === 'High') ||
        (q.occasion === 'travel' && v.closure === 'Adjustable') ||
        (q.occasion === 'daily' && v.material === 'Cotton'),
    ) *
      3 +
    (personal.get(v.id) ?? 0) * 3 +
    Number(
      (q.look === 'tonal' && v.crown === v.brim) ||
        (q.look === 'contrast' && v.thread !== v.crown) ||
        (q.look === 'pattern' && v.thread === v.crown && v.crown === v.brim),
    ) *
      3
  let left = budget
  return pool
    .sort((a, b) => score(b) - score(a))
    .filter((v) => {
      if (v.price.LYD > left) return false
      if (totalBudget) left -= v.price.LYD
      return true
    })
    .slice(0, 3)
}
export function customize(d: Data, b: Dict<string>) {
  const v = d.variants[b.sku]
  check(
    v &&
      stock(v) &&
      shades[b.fabric] &&
      shades[b.thread] &&
      /^[\p{L}\d .-]{1,12}$/u.test(b.text) &&
      /^\d{0,2}$/.test(b.number) &&
      ['side', 'front', 'back'].includes(b.placement) &&
      (!b.media || b.rights) &&
      b.thread !== b.fabric,
  )
  const count = Array.from(b.text).length + b.number.length
  check(count <= (b.placement === 'front' ? 14 : 9), 'Embroidery limit / تجاوزت حد التطريز')
  return v.price.LYD + 12000 + count * 1500 + (b.media ? 25000 : 0)
}
export function share(d: Data, u: string, kind: string, skus: string[], now = Date.now()) {
  check(['vote', 'collection', 'year', 'referral'].includes(kind) && skus.every((k) => d.variants[k]))
  if (kind === 'vote') check(skus.length >= 2 && skus.length <= 6)
  return row(
    d,
    kind,
    u,
    { skus: (kind === 'year' ? skus : [...new Set(skus)]).join(',') },
    'shared',
    now + day * (kind === 'vote' ? 7 : 30),
  )
}
export function resolve(d: Data, code: string, kind: string, now = Date.now()) {
  const r = all(d.rows).find((r) => r.link === code && r.kind === kind)
  check(
    r && (!r.until || now < r.until) && !['revoked', 'returned', 'closed'].includes(r.state),
    'Link expired / الرابط منتهي',
  )
  return r
}
export function vote(d: Data, u: string, code: string, sku: string, kind = 'vote') {
  const r = resolve(d, code, kind)
  if (kind === 'battle') check(r.state === 'approved' && r.at <= Date.now())
  check(
    r.data.skus.split(',').includes(sku) &&
      r.owner !== u &&
      !all(d.rows).some((x) => x.kind === 'ballot' && x.owner === u && x.data.poll === r.id),
  )
  row(d, 'ballot', u, { poll: r.id, sku }, 'counted', r.until)
}
export function priceChange(d: Data, sku: string, currency: 'LYD' | 'USD', value: number) {
  const v = d.variants[sku],
    old = v.price[currency]
  check(Number.isSafeInteger(value) && value > 0 && value <= 1e8)
  v.price[currency] = value
  for (const r of all(d.rows))
    if (
      r.kind === 'watch' &&
      r.state === 'active' &&
      r.data.sku === sku &&
      r.data.currency === currency &&
      old > +r.data.target &&
      value <= +r.data.target &&
      get(d, r.owner).consent
    ) {
      row(d, 'price', r.owner, { sku, currency, value: String(value) }, 'queued', 0, 'jobs')
      r.state = 'triggered'
    }
}
export function issueGift(d: Data, u: string, order: string, message: string) {
  const o = d.orders[order]
  check(
    o &&
      o.owner === u &&
      o.pay === 'paid' &&
      o.wrap === 'gift' &&
      o.lines.length === 1 &&
      o.parcels[0].stage === 'received' &&
      o.status === 'confirmed' &&
      !all(d.rows).some(
        (r) =>
          r.data.order === order && r.kind === 'gift' && (r.state !== 'waiting' || r.until > Date.now()),
      ),
  )
  return row(d, 'gift', u, { order, message, sku: o.lines[0].sku }, 'waiting', Date.now() + 14 * day)
}
export function claim(d: Data, u: string, b: Dict<string>) {
  const r = resolve(d, b.code, 'gift'),
    o = d.orders[r.data.order],
    l = o.lines[0],
    v = d.variants[b.sku],
    route = d.routes[b.city]
  check(
    r.state === 'waiting' &&
      o.status === 'confirmed' &&
      o.parcels[0].stage === 'received' &&
      v?.model === d.variants[l.sku].model &&
      v.mode === 'ready' &&
      v.price[o.currency] === l.price &&
      route?.active &&
      route.currency === o.currency &&
      b.address.length >= 5 &&
      /^\+?\d{9,15}$/.test(b.phone),
  )
  if (l.sku !== b.sku) {
    check(v.available >= l.qty && !restricted(d, v.id))
    const old = d.variants[l.sku]
    old.allocated -= l.qty
    putBack(old, l.qty, l.picks)
    l.picks = pick(v, l.qty)
    v.allocated += l.qty
    l.sku = v.id
    l.cost = base(v.cost, o.currency, o.fx)
  }
  const delta = o.shipping === 0 ? 0 : route.rate - o.shipping
  row(
    d,
    'recipient',
    u,
    {
      order: o.id,
      address: b.address,
      phone: b.phone,
      city: b.city,
      delta: String(delta),
      carrier: route.carrier,
      days: String(route.days),
    },
    delta ? 'review' : 'ready',
    Date.now() + 45 * day,
  )
  r.state = delta ? 'shipping review' : 'claimed'
  r.data.delta = String(delta)
  if (!delta) o.parcels[0].eta = Date.now() + route.days * day
}
export function access(d: Data, u: string, code: string, kind: string, at = Date.now()) {
  const r = resolve(d, code, kind, at)
  if (kind === 'drop') return allocate(d, u, r, at)
  check(
    ['drop', 'hunt', 'partner', 'referral'].includes(kind) &&
      r.owner !== u &&
      r.state === 'approved' &&
      Number(r.data.starts) <= at &&
      Number(r.data.limit) > 0 &&
      (!r.data.member || get(d, u).member) &&
      (!r.data.invite || hash(u) === r.data.invite),
  )
  check(!all(d.rows).some((x) => x.kind === 'redemption' && x.owner === u && x.data.source === r.id))
  check(d.rows[get(d, u).attr]?.kind !== 'drop')
  if (kind === 'hunt' && +r.data.points > 0) check(get(d, u).member && +r.data.points <= 100)
  row(
    d,
    'redemption',
    u,
    { source: r.id, sku: r.data.sku || '', perk: r.data.perk || '' },
    'claimed',
    r.until,
  )
  if (kind === 'hunt' && +r.data.points > 0) {
    row(d, 'points', u, { source: r.id, n: r.data.points }, 'earned', at + day * Number(d.cfg.expiry))
  }
  r.data.limit = String(+r.data.limit - 1)
  get(d, u).attr = r.id
}
