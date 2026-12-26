import { ownerCommand } from './center-office.ts'
import { openingDecision } from './opening.ts'
import { receiptPage } from './receipt.ts'
import { intent, startDinar, verifyDinar } from './dinar.ts'
import { dinarMerchant } from './merchant.ts'
import { switchMethod, part, collectable, outstanding, payable } from './payments.ts'
import { waitUntil } from '@vercel/functions'
import { drainNotices, sendNotice } from './dispatch.ts'
import { centerMailEnabled } from './transactional-mail.ts'
import { accountAction, accountActions, sessionOwner } from './customers.ts'
import { publishedPhoto, edition } from './gallery.ts'
import { browseRoute, browseVisit } from './browse.ts'
import { mediaOrigin } from './studio.ts'
import { hostedPayment, stripe, stripeAccount, testAccount } from './stripe.ts'
import { requestBucket } from './requests.ts'
import { catalog } from './projection.ts'
import { allow, audit } from './operations.ts'
import { edgeAdapter } from './remote.ts'
import { tap, visiblePhoto } from './field.ts'
import { visible } from './releases.ts'
import { payQuote, reselect, settleGift } from './service.ts'
import { join, merge, backupKey, recover, publicOrigin, publicProducts, sitemap } from './contracts.ts'
import { pgAdapter } from './pg.ts'
import express from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import fs from 'node:fs'
import sharp from 'sharp'
import { z } from 'zod'
import { Secret, TOTP } from 'otpauth'
import { store } from './store.ts'
import {
  all,
  check,
  day,
  format,
  hash,
  id,
  own,
  Problem,
  row,
  profile,
  type Data,
  type Row,
} from './model.ts'
import { add, callback, cancel, expire, hold, proof, sign, signed } from './commerce.ts'
import { home, commerce } from './shop.ts'
import { context, emptyState, icon, e, shell, field } from './ui.ts'
import { extra, action } from './features.ts'
import bwip from 'bwip-js'
import { notify, rewards, rotate } from './operations.ts'
import { office, operate } from './office.ts'
import QRCode from 'qrcode'
import { exportProducts } from './desk.ts'
import { mode, launchPage } from './environment.ts'
import { centerAdapter } from './center.ts'
const {
  hosted,
  production,
  prelaunch,
  live,
  showcase,
  catalogOnly,
  center,
  edge,
  remote: stage,
} = mode(process.env)
const connected = center
  ? centerAdapter(center, process.env.CV021_SERVICE_SECRET!, live ? 'live' : 'prelaunch', () => {
      if (centerMailEnabled()) waitUntil(drainNotices(tx))
    })
  : undefined
const customers = new WeakMap<express.Request, { owner: string; token: string }>()
const root = process.env.TEST_LAB === '1' ? 'runtime/test' : 'runtime/021'
if (!stage) fs.mkdirSync(root, { recursive: true, mode: 0o700 })
function secret(name: string, value: string) {
  if (production && !center) return value
  if (stage) {
    const v = name === 'session' ? process.env.CV021_SESSION_SECRET : process.env.CV021_HOOK_SECRET
    check(v && v.length >= 32 && process.env.CV021_SESSION_SECRET !== process.env.CV021_HOOK_SECRET)
    return v
  }
  const f = root + '/' + name
  if (!fs.existsSync(f)) fs.writeFileSync(f, value, { mode: 0o600 })
  return fs.readFileSync(f, 'utf8').trim()
}
const key = secret('session', id() + id()),
  hook = secret('provider', id() + id())
const otp = stage
  ? null
  : new TOTP({
      issuer: 'CV 021 LAB',
      label: 'Owner',
      secret: secret('otp', new Secret().base32),
    })
const gateway =
  connected ?? (edge ? edgeAdapter(edge, process.env.CV021_STORE_KEY || '', true) : undefined)
const database =
  gateway ??
  (process.env.CV021_STAGE_URL
    ? pgAdapter(process.env.CV021_STAGE_URL)
    : production
      ? null
      : await store(root + '/data'))
async function tx<T>(work: (d: Data) => T) {
  check(database)
  return database.tx(work)
}
function authorizedImage(select: (d: Data) => Row) {
  return gateway ? gateway.media(select) : tx((d) => select(d).data.body)
}
const visits = new WeakMap<express.Request, ReturnType<typeof browseVisit>>()
const app = express()
export default app
if (hosted) app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (req.get('x-cv-brand-id') && !['021', 'BR-021'].includes(req.get('x-cv-brand-id')!))
    return res.sendStatus(403)
  next()
})
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'upgrade-insecure-requests': null,
        'img-src': ["'self'", 'data:', 'blob:'],
        'media-src': ["'self'", 'blob:', ...[mediaOrigin()].filter(Boolean)],
        'connect-src': ["'self'", 'blob:', ...[mediaOrigin()].filter(Boolean)],
        'worker-src': ["'self'", 'blob:'],
        'form-action': [
          "'self'",
          ...(stripeAccount() ? ['https://checkout.stripe.com'] : []),
          ...['local', 'jawwal'].flatMap((k) => {
            const m = dinarMerchant(k)
            return m ? [m.checkout] : []
          }),
        ],
        'script-src': ["'self'", "'wasm-unsafe-eval'"],
      },
    },
    strictTransportSecurity: stage ? { maxAge: 31536000 } : false,
    referrerPolicy: { policy: 'same-origin' },
  }),
)
app.use((_req, res, next) => {
  res
    .set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(self)')
    .set('X-Robots-Tag', 'noindex, nofollow')
  next()
})
function parcelLabel(d: Data, order: string, i: number, ar: boolean) {
  const o = d.orders[order],
    p = o?.parcels[i]
  check(o && Number.isInteger(i) && p && o.status === 'confirmed')
  const gift =
    o.wrap === 'gift'
      ? all(d.rows).find((r) => r.kind === 'recipient' && r.data.order === o.id && r.state === 'ready')
      : undefined
  if (o.wrap === 'gift') check(gift && gift.until > Date.now())
  const dest = gift?.data || o
  const route = gift ? d.routes[gift.data.city] : o.route
  check(route)
  const assign = all(d.rows).find(
    (x) =>
      x.kind === 'dispatch' &&
      x.state === 'assigned' &&
      x.data.order === o.id &&
      x.data.parcel === String(i),
  )
  return [
    o.id + ' · ' + (i + 1) + ' / ' + o.parcels.length,
    gift ? gift.data.carrier : o.route.carrier,
    assign?.data.driver || '',
    ar ? route.ar : route.city,
    dest.address,
    dest.phone,
    p.tracking || '',
    collectable(o, i) ? 'COD · ' + format(collectable(o, i), o.currency, ar) : '',
  ]
    .filter(Boolean)
    .map((x) => '<p dir="auto">' + e(x) + '</p>')
    .join('')
}
async function ownerRefund(staff: string, role: string, b: Record<string, string>) {
  const cfg = stripeAccount()
  check(cfg)
  check(staff && allow(role, 'refund') && b.reason?.trim().length >= 3)
  const task = await tx((d) => {
    const task = d.jobs[b.key]
    check(
      task &&
        hostedPayment(d.orders[task.data.order]) &&
        task.state === 'queued' &&
        task.until <= Date.now() &&
        all(d.events).some(
          (r) =>
            r.state === 'paid' && r.data.order === task.data.order && r.data.reference === b.reference,
        ),
    )
    return task
  })
  const commit = await stripe(cfg).refund(task, b.reference)
  await tx((d) => {
    commit(d)
    audit(d, staff, 'stripe refund', b.key, b.reason, task, d.jobs[b.key])
  })
}
// A scheduled, signed wake-up can only process the existing queue. No recipient
// or content is accepted from this request.
app.post('/api/v1/center-mail/drain', async (req, res) => {
  res.set('Cache-Control', 'private,no-store')
  const proof = /^(\d{13})\.([a-f0-9]{64})$/.exec(req.get('x-021-mail') || '')
  if (
    !production ||
    !connected ||
    !live ||
    !centerMailEnabled() ||
    req.get('origin') ||
    req.get('cookie') ||
    !proof ||
    Math.abs(Date.now() - Number(proof[1])) > 30000
  )
    return res.sendStatus(403)
  try {
    signed('021/drain/v1.' + proof[1], proof[2], process.env.CV021_MAIL_SECRET!)
  } catch {
    return res.sendStatus(403)
  }
  await drainNotices(tx)
  res.sendStatus(204)
})
// Signed, short-lived server requests only. Never accept the buyer or staff cookie here.
app.post(
  '/api/v1/center-office',
  express.raw({ type: 'application/json', limit: '4mb' }),
  async (req, res) => {
    res.set('Cache-Control', 'private,no-store')
    if (
      !production ||
      !connected ||
      !live ||
      req.get('origin') ||
      req.get('cookie') ||
      !Buffer.isBuffer(req.body)
    )
      return res.sendStatus(403)
    const reply = await ownerCommand(
      connected,
      process.env.CV021_SERVICE_SECRET || '',
      req.body.toString(),
      req.get('x-021-office') || '',
      { safeImage, parcelLabel, ownerRefund },
    )
    res.status(reply.status).json(reply.data)
  },
)
if (!production)
  app.get('/glb-loader.js', (_, res) => res.sendFile('glb-loader.js', { root: 'dist/public' }))
if (!production) app.use(express.static('public', { maxAge: '1h', index: false }))
else {
  if (!hosted) app.use(express.static('.deployment', { index: false }))
  app.use((req, res, next) => {
    const url = req.path
    const browsing =
      connected &&
      req.method === 'GET' &&
      hasGrant(req) &&
      /^\/(ar|en)\/(?:shop|product\/[\w-]+|styles|new|collections|edit|ready|care|contact|story|policies|shipping|brands|teams|search)?\/?$/.test(
        url,
      )
    if (browsing && prelaunch) {
      res.locals.staffPreview = true
      return next()
    }
    res.set('Cache-Control', 'private, no-store')
    if (
      url.startsWith('/p/') ||
      (prelaunch && url.startsWith('/pack/')) ||
      (/^\/api\/v1\/(events|stripe)/.test(url) &&
        !(live && url === '/api/v1/stripe' && stripeAccount()?.live)) ||
      (/\/do\/(sandbox|staff|payquote|gift-difference|hosted)/.test(url) &&
        !(live && url.endsWith('/do/hosted') && stripeAccount()?.live))
    )
      return res.sendStatus(404)
    if (url.startsWith('/api/v1/lyd/')) {
      const method = url.match(/^\/api\/v1\/lyd\/(local|jawwal)$/)?.[1]
      if (live && method && req.method === 'POST' && dinarMerchant(method)) return next()
      return res.sendStatus(404)
    }
    if (live && url === '/api/v1/stripe' && req.method === 'POST' && stripeAccount()?.live) return next()
    if (
      req.method === 'POST' &&
      (req.get('origin') !== process.env.CV021_STOREFRONT_ORIGIN || !req.get('origin'))
    )
      return res.sendStatus(403)
    if (catalogOnly) {
      const read = ['GET', 'HEAD'].includes(req.method)
      if (read && url === '/') return res.redirect(302, '/ar/')
      if (read && (browseRoute(req.method, url) || /^\/(catalog|private|community)\/[\w-]+$/.test(url)))
        return next()
      const command = url.match(/^\/(ar|en)\/do\/([a-z-]+)$/)?.[2]
      if (
        req.method === 'POST' &&
        command &&
        (accountActions.has(command) ||
          [
            'like',
            'compare',
            'taste',
            'prefer-size',
            'fit',
            'wardrobe',
            'settings',
            'reset',
            'watch',
            'remind',
            'remove',
            'backup',
            'forget-address',
            'save-address',
            'case',
            'waitlist',
            'share',
            'vote',
            'refer',
            'access',
            'add',
            'bag',
            'later',
            'restore-item',
          ].includes(command))
      )
        return next()
    }
    if (showcase && url === '/' && ['GET', 'HEAD'].includes(req.method)) return res.redirect(302, '/ar/')
    if (showcase && browseRoute(req.method, url)) {
      visits.set(req, browseVisit(req, res, key))
      return next()
    }
    if (prelaunch) {
      if (url === '/api/v1/health' && !connected)
        return res.json({ ready: true, mode: 'prelaunch', connected: false })
      if (['GET', 'HEAD'].includes(req.method) && /^\/(?:ar|en)?\/?$/.test(url))
        return res.send(launchPage(url.startsWith('/ar') || url === '/'))
      if (url === '/robots.txt') return res.type('txt').send('User-agent: *\nDisallow: /')
      if (!connected) return res.sendStatus(404)
      const read = req.method === 'GET' || req.method === 'HEAD'
      if (read && /^\/(ar|en)\/cv\/$/.test(url)) return res.redirect(303, url.slice(0, -1))
      const open = read
        ? /^\/(en|ar)\/cv(?:\/(start|finish))?$/.test(url) || url === '/api/v1/health'
        : req.method === 'POST' && /^\/(en|ar)\/do\/(ticket|exit)$/.test(url)
      if (!open) {
        const restricted = read
          ? /^\/(catalog|private|barcode|code|qr)\//.test(url) ||
            /^\/(en|ar)\/cv\/(products\.json|label\/[\w-]+\/\d+)$/.test(url)
          : req.method === 'POST' && /^\/(en|ar)\/do\/cv$/.test(url)
        // Reject anonymous media and exports before rate accounting or any metadata read.
        if (!restricted || !hasGrant(req)) return res.sendStatus(404)
        res.locals.staffOnly = true
      }
    }
    next()
  })
}
// Owner review uses the existing isolated storefront, never the transactional staging tenant.
if (
  hosted &&
  process.env.VERCEL_ENV === 'preview' &&
  process.env.VERCEL_GIT_COMMIT_REF === 'refine/021-storefront'
) {
  app.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    if (req.path === '/' && req.method === 'GET') return res.redirect('/ar/')
    if (req.path === '/robots.txt') return res.type('text').send('User-agent: *\nDisallow: /')
    if (req.path === '/api/v1/health' && req.method === 'GET')
      return res.json({ ready: true, storefront: 'browse', commerce: false })
    if (!browseRoute(req.method, req.path)) return res.sendStatus(404)
    if (req.method === 'POST' && req.get('origin') !== 'https://' + req.get('host'))
      return res.sendStatus(403)
    visits.set(req, browseVisit(req, res, key))
    next()
  })
}
app.get('/', (_, res) => res.redirect('/en/'))
app.use(
  rateLimit({ limit: 300, windowMs: 60000 }),
  async (req, res, next) => {
    if (gateway && !visits.has(req)) {
      try {
        const retry = await gateway.admit(requestBucket(req.ip || '', req.method, req.path, key))
        if (retry)
          return res.set('Retry-After', String(retry)).set('Cache-Control', 'no-store').sendStatus(429)
      } catch {
        return res
          .set('Cache-Control', 'no-store')
          .set('Retry-After', '10')
          .status(503)
          .json({ ready: false })
      }
    }
    next()
  },
  express.urlencoded({ extended: false, limit: '5mb', parameterLimit: 90 }),
)
const schema = z.record(z.string().regex(/^[\w-]{1,50}$/), z.string().max(4200))
const event = z.strictObject({
  installment: z.string().optional(),
  revision: z.number().int().nonnegative().optional(),
  method: z.enum(['card', 'local']).optional(),
  event: z.string().min(1),
  reference: z.string().min(1),
  order: z.string(),
  currency: z.enum(['LYD', 'USD']),
  amount: z.number().int().positive(),
  status: z.enum(['paid', 'pending', 'failed']),
})
app.post(
  '/api/v1/lyd/:method',
  express.text({ type: 'application/json', limit: '16kb' }),
  async (req, res) => {
    check(production && live)
    const apply = await verifyDinar(
      String(req.params.method),
      req.body,
      req.get('x-021-time') || '',
      req.get('x-021-signature') || '',
    )
    await tx(apply)
    res.sendStatus(204)
  },
)
app.post(
  '/api/v1/stripe',
  express.text({ type: 'application/json', limit: '128kb' }),
  async (req, res) => {
    const cfg = stripeAccount()
    check(cfg)
    const apply = await stripe(cfg).verify(req.body, req.get('stripe-signature') || '')
    if (apply) await tx(apply)
    res.sendStatus(204)
  },
)
app.post(
  '/api/v1/events',
  express.text({ type: 'application/json', limit: '16kb' }),
  async (req, res) => {
    check(!production && !testAccount())
    signed(req.body, req.get('x-signature') || '', hook)
    const ev = event.parse(JSON.parse(req.body))
    await tx((d) => callback(d, ev))
    res.sendStatus(204)
  },
)
app.get(['/robots.txt', '/sitemap.xml'], async (req, res) => {
  res.set('Cache-Control', 'no-store')
  const robots = req.path === '/robots.txt'
  const render = (d?: Data) => {
    const site = d ? publicOrigin(d) : ''
    if (robots)
      return site
        ? 'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /private/\nDisallow: /*/cv\nDisallow: /*/account\nDisallow: /*/order\nDisallow: /*/bag\nDisallow: /*/checkout\nSitemap: ' +
            site +
            '/sitemap.xml\n'
        : 'User-agent: *\nDisallow: /'
    return sitemap(
      site,
      site && d
        ? [
            '',
            'shop',
            'ready',
            'new',
            'collections',
            'care',
            'fit',
            'shipping',
            'story',
            ...publicProducts(d),
          ]
        : [],
      !!site,
    )
  }
  res
    .type(robots ? 'txt' : 'xml')
    .send(live && connected ? await connected.projection(id(), render) : render())
})
const roleSet = new Set([
  'owner',
  'marketing',
  'finance',
  'warehouse',
  'purchasing',
  'service',
  'fulfillment',
  'partner',
])
const pending = new WeakMap<express.Request, { role: string; staff: string; binding: string }>()
const cookie = 'cv021'
function hasGrant(req: express.Request) {
  const raw = req.get('cookie') || ''
  const pair = raw.match(/(?:^|;\s*)cv021grant=([\w-]+)\.([a-f0-9]{64})(?:;|$)/)
  if (!pair || !/(?:^|;\s*)cv021staff=/.test(raw)) return false
  try {
    signed(pair[1], pair[2], key)
    return true
  } catch {
    return false
  }
}
function session(req: express.Request, res: express.Response) {
  const visit = visits.get(req)
  if (visit) return visit.session
  const cookies = Object.fromEntries(
    (req.get('cookie') || '').split(';').map((x) => x.trim().split('=')),
  )
  const customer = customers.get(req)
  if (customer)
    return {
      u: customer.owner,
      csrf: sign('customer-csrf:' + customer.token, key),
      role: '',
      staff: '',
      options: { secure: true, httpOnly: true, sameSite: 'lax' as const, path: '/' },
    }
  const [who, mac] = (cookies[cookie] || '').split('.')
  const u = who && mac === sign(who, key) ? who : id()
  const secure = hosted || req.secure || req.get('x-forwarded-proto') === 'https'
  const options = { secure, httpOnly: true, sameSite: 'lax' as const, path: '/' }
  if (u !== who) res.cookie(cookie, u + '.' + sign(u, key), { ...options, maxAge: 30 * day })
  const [role, staff, exp, signature] = (cookies.cv021staff || '').split('.')
  const valid =
    (!(database && 'authorized' in database) ||
      (pending.get(req)?.role === role && pending.get(req)?.staff === staff)) &&
    roleSet.has(role) &&
    Number(exp) > Date.now() &&
    signature === sign([u, role, staff, exp].join(':'), key)
  res.set('Cache-Control', 'private, no-store')
  return { u, role: valid ? role : '', staff: valid ? staff : '', csrf: sign('csrf:' + u, key), options }
}
app.use(async (req, res, next) => {
  if (visits.has(req)) return next()
  if (catalogOnly || live) {
    const token = req.get('cookie')?.match(/(?:^|;\s*)cv021=member-([\w-]{48})(?:;|$)/)?.[1]
    if (token) {
      const owner = await tx((d) => sessionOwner(d, token))
      if (owner) customers.set(req, { owner, token })
    }
  }
  const staffCookie = req.get('cookie')
  if (database && 'authorized' in database && staffCookie?.includes('cv021staff=')) {
    const cookies = Object.fromEntries(staffCookie.split(';').map((x) => x.trim().split('=')))
    const [raw, sig] = (cookies.cv021grant || '').split('.')
    if (raw && sig === sign(raw, key)) {
      const { grant, sub, sid, role, until, user } = JSON.parse(Buffer.from(raw, 'base64url').toString())
      if (
        until > Date.now() &&
        user === cookies[cookie]?.split('.')[0] &&
        (await database.authorized(grant, sub, sid, role))
      )
        pending.set(req, { role, staff: sub, binding: hash('021-launch-v1/' + sid) })
    }
    if (!pending.has(req)) {
      res.clearCookie('cv021staff')
      res.clearCookie('cv021grant')
    }
  }
  if (res.locals.staffOnly && !session(req, res).role) return res.sendStatus(404)
  next()
})
app.get('/:lang/cv/label/:order/:parcel', async (req, res) => {
  const { role, staff } = session(req, res)
  check(staff && allow(role, 'ship') && ['ar', 'en'].includes(req.params.lang))
  const ar = req.params.lang === 'ar',
    i = Number(req.params.parcel)
  const label = await tx((d) => parcelLabel(d, req.params.order, i, ar))
  res.send(
    `<!doctype html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>021</title><link rel="stylesheet" href="/style.css"><main class="label"><img class="logo" src="/logo.png" alt="021">${label}<button data-print>${ar ? 'طباعة' : 'Print'}</button></main><script src="/app.js" defer></script></html>`,
  )
})
app.get('/:lang/account/export.json', async (req, res) => {
  const { u } = session(req, res)
  const data = await (visits.get(req)?.tx ?? tx)((d) => ({
    profile: d.profiles[u] ?? null,
    addresses: all(d.rows)
      .filter((r) => r.owner === u && r.kind === 'delivery address')
      .map((r) => r.data),
    orders: all(d.orders)
      .filter((o) => o.owner === u)
      .map((o) => ({
        id: o.id,
        at: o.at,
        status: o.status,
        total: o.total,
        currency: o.currency,
        paid: o.paid,
        refunded: o.refunded,
        outstanding: outstanding(o),
        installments: o.installments?.map(
          ({ id, amount, method, status, when, parcel, confirmed, receipt, refunds }) => ({
            id,
            amount,
            method,
            status,
            when,
            parcel,
            confirmed,
            receipt,
            refunds: refunds.map(({ amount, at }) => ({ amount, at })),
          }),
        ),
        items: o.lines.map((l) => ({ sku: l.sku, qty: l.qty, price: l.price })),
      })),
  }))
  res.attachment('021-account.json').json(data)
})
app.get('/:lang/cv/products.json', async (req, res) => {
  const { role, staff } = session(req, res)
  check(staff && allow(role, 'admin'))
  res.attachment('021-products.json').json(await tx(exportProducts))
})
app.get('/:lang/cv/start', (req, res) => {
  const { lang } = req.params,
    origin = process.env.CV021_ADMIN_ORIGIN
  check(origin && /^https:\/\/[a-zA-Z0-9.-]+$/.test(origin) && ['ar', 'en'].includes(lang))
  const { options, u, csrf } = session(req, res)
  if (customers.has(req)) {
    const ar = lang === 'ar'
    return res
      .type('html')
      .send(
        `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Center Vision · 021</title><link rel="stylesheet" href="/style.css"><main><h1>Center Vision · 021</h1><form method="post" action="/${lang}/do/logout"><input type="hidden" name="csrf" value="${csrf}"><input type="hidden" name="office" value="yes"><button class="btn">${ar ? 'سجّل الخروج من حساب الزبون لدخول الإدارة' : 'Sign out of your customer account to continue to the office'}</button></form></main></html>`,
      )
  }
  const challenge = sign(u + ':' + id(), key)
  res.cookie('cv021challenge', challenge + '.' + sign(u + challenge, key), {
    ...options,
    maxAge: 120000,
  })
  res.redirect(303, origin + '/' + lang + '/app/021?challenge=' + challenge)
})
app.get('/:lang/cv/finish', (req, res) => {
  const { lang } = req.params
  check(['ar', 'en'].includes(lang))
  const { csrf } = session(req, res)
  res.send(
    `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>021</title><form action="/${lang}/do/ticket" method="post"><input type="hidden" name="ticket"><input type="hidden" name="csrf" value="${csrf}"></form><a href="/${lang}/cv/start">${lang === 'ar' ? 'إعادة الدخول' : 'Restart sign-in'}</a><script src="/handoff.js"></script></html>`,
  )
})
app.get('/pack/:image', (req, res) => {
  check(/^(single|double|triple|black|gift)\.png$/.test(req.params.image))
  res.sendFile(req.params.image, { root: 'brand/pack' })
})
app.get('/barcode/:value', (req, res) => {
  check(/^\d{6,18}$/.test(req.params.value))
  res
    .type('svg')
    .send(bwip.toSVG({ bcid: 'code128', text: req.params.value, includetext: true, height: 12 }))
})
app.get('/catalog/:code', async (req, res) => {
  const { u, role } = session(req, res)
  if (prelaunch && !catalogOnly) check(role)
  const staticPhoto = publishedPhoto('/catalog/' + req.params.code)
  if (staticPhoto && (catalogOnly || live)) return res.redirect(302, staticPhoto)
  const pic = await authorizedImage((d) => {
    const r = all(d.rows).find(
      (x) => x.kind === 'catalog image' && x.state === 'approved' && x.link === req.params.code,
    )
    check(r && visible(d, u, 'shop').variants[r.data.sku]?.media.includes('/catalog/' + r.link))
    return r
  })
  res.type('image/webp').send(Buffer.from(pic, 'base64'))
})
app.get('/tap/:code', async (req, res) => {
  const code = await tx((d) => tap(d, req.params.code))
  res
    .set('Cache-Control', 'private,no-store')
    .redirect(303, '/' + (req.acceptsLanguages('ar', 'en') || 'en') + '/passport/' + code)
})
app.get('/code/:kind/:token', async (req, res) => {
  const { role, staff } = session(req, res)
  const { kind, token } = req.params
  check(['tag', 'partner', 'hunt'].includes(kind) && /^[\w-]{24}$/.test(token))
  await tx((d) => {
    const r = all(d.rows).find((x) => x.kind === kind && x.link === token && x.until > Date.now())
    check(
      r &&
        (role === 'owner' ||
          (kind === 'tag'
            ? role === 'warehouse'
            : role === 'marketing' || (role === 'partner' && staff === r.owner))),
    )
    check(kind === 'tag' ? r.state !== 'revoked' : r.state === 'approved')
  })
  const origin = process.env.CV021_PASSPORT_ORIGIN || ''
  check(!origin || (new URL(origin).protocol === 'https:' && new URL(origin).origin === origin))
  res.type('png').send(
    await QRCode.toBuffer(origin + (kind === 'tag' ? '/tap/' : '/en/' + kind + '/') + token, {
      width: 384,
      margin: 4,
    }),
  )
})
app.get('/community/:code', async (req, res) => {
  const { u } = session(req, res)
  const pic = await authorizedImage((d) => {
    const r = all(d.rows).find(
      (r) =>
        r.link === req.params.code &&
        r.kind === 'submission' &&
        r.state === 'approved' &&
        r.until > Date.now(),
    )
    check(r && r.data.rights && r.data.confirmed && visiblePhoto(visible(d, u, 'community'), r))
    const f = d.rows[r.data.media]
    check(f?.kind === 'private' && f.owner === r.owner && f.until > Date.now())
    return f
  })
  res.set('Cache-Control', 'no-store').type('image/webp').send(Buffer.from(pic, 'base64'))
})
app.get('/private/:id', async (req, res) => {
  const { u, role } = session(req, res)
  const img = await authorizedImage((d) => {
    const r = d.rows[req.params.id]
    check(
      r &&
        r.until > Date.now() &&
        (r.kind === 'packing'
          ? r.owner === u && r.state === 'published'
          : r.kind === 'private' &&
            (r.owner === u ||
              role === 'owner' ||
              role === r.data.role ||
              (role === 'purchasing' && r.data.quote === 'yes'))),
    )
    return r
  })
  res.type('image/webp').send(Buffer.from(img, 'base64'))
})
app.get('/qr/:code', async (req, res) => {
  const code = req.params.code
  check(/^[A-Za-z0-9_-]{24}$/.test(code))
  const base = process.env.CV021_PASSPORT_ORIGIN || ''
  if (base) check(new URL(base).origin === base && new URL(base).protocol === 'https:')
  res
    .set('Cache-Control', 'no-store')
    .type('png')
    .send(await QRCode.toBuffer(base + '/en/passport/' + code, { width: 384, margin: 4 }))
})
app.get('/api/v1/health', async (_req, res) => {
  res.set('Cache-Control', 'private, no-store')
  try {
    const ready = gateway ? await gateway.health() : await tx((d) => Object.keys(d.cfg).length > 0)
    res.status(ready ? 200 : 503).json({
      ready,
      ...(production ? { mode: live ? 'live' : 'prelaunch', connected: ready } : {}),
      ...(showcase ? { storefront: 'browse', commerce: false } : {}),
      ...(catalogOnly ? { storefront: 'catalog', commerce: false, accounts: true } : {}),
    })
  } catch {
    console.error('021 health check failed')
    res.status(503).json({ ready: false })
  }
})
app.get('/api/v1/catalog', async (req, res) => {
  const { u } = session(req, res)
  check(!req.get('x-cv-brand-id') || req.get('x-cv-brand-id') === '021')
  const visit = visits.get(req)
  if (visit) return res.json({ demo: true, commerce: false, ...(await visit.tx((d) => catalog(d, u))) })
  if (live && connected) check(await connected.health())
  const data = gateway ? await gateway.catalog(u) : await tx((d) => catalog(d, u))
  res.json(catalogOnly || live ? { ...data, demo: false, commerce: live } : data)
})
app.get('/api/v1/orders/:id', async (req, res) => {
  const s = session(req, res)
  const project = (d: Data) => {
    const o = own(d.orders[req.params.id], s.u)
    return {
      id: o.id,
      status: o.status,
      payment: o.pay,
      currency: o.currency,
      total: o.total,
      paid: o.paid,
      refunded: o.refunded,
      outstanding: outstanding(o),
      installments: o.installments?.map(
        ({ id, amount, method, status, when, parcel, confirmed, receipt, refunds }) => ({
          id,
          amount,
          method,
          status,
          when,
          parcel,
          confirmed,
          receipt,
          refunds: refunds.map(({ amount, at }) => ({ amount, at })),
        }),
      ),
      items: o.lines.map(({ sku, qty, price, phase, parcel }) => ({ sku, qty, price, phase, parcel })),
      parcels: o.parcels.map(({ stage, eta, history, tracking, exception }) => ({
        tracking,
        exception,
        stage,
        eta,
        history: history.map(({ at, stage }) => ({ at, stage })),
      })),
    }
  }
  res.json(connected ? await connected.projection(s.u, project, req.params.id) : await tx(project))
})
app.get(/^\/(en|ar)(?:\/(.*))?$/, async (req, res) => {
  const { u, csrf, role, staff } = session(req, res),
    lang = req.params[0],
    path = req.params[1] || '',
    q = schema.parse(req.query)
  if (prelaunch && path === 'cv' && !role) return res.redirect(303, '/' + lang + '/cv/start')
  if (
    res.locals.staffPreview &&
    !['owner', 'marketing', 'purchasing', 'warehouse', 'finance', 'service', 'fulfillment'].includes(
      role,
    )
  )
    return res.send(launchPage(lang === 'ar'))
  const browse =
    !!connected &&
    !role &&
    !q.src &&
    /^(|shop|new|styles|collections|ready|search|brands|teams)$/.test(path)
  const memory = req
    .get('cookie')
    ?.match(/(?:^|;\s*)city021=([A-Za-z%0-9-]{1,144})(?:;|$)/)?.[1]
    ?.replaceAll('%20', ' ')
  const render = (d: Data) => {
    if (
      !q.city &&
      memory &&
      d.routes[memory]?.active &&
      /^(product\/|shop$|ready$|new$|styles$|search$|bag$|checkout$|payments$)/.test(path)
    )
      q.city = memory
    if (
      !role &&
      d.cfg.displayMode &&
      d.cfg.displayMode !== 'normal' &&
      !/^(cv|account|orders?|track|support|returns|policies|contact|pay|payments|invoice)(\/|$)/.test(
        path,
      )
    ) {
      if (d.cfg.displayMode === 'maintenance') res.status(503).set('Retry-After', '900')
      return launchPage(lang === 'ar', d.cfg.displayMode === 'maintenance')
    }
    if (catalogOnly) check(d.cfg.gallery === edition && d.cfg.authority === 'center')
    if (!browse) expire(d)
    if (hosted && !browse) {
      notify(d)
      rewards(d)
    }
    if (!browse) rotate(d)
    const c = context(
      path === 'cv' && role ? d : visible(d, u, path),
      u,
      lang,
      path,
      q,
      csrf,
      role,
      staff,
    )
    if (q.src && /^[a-z0-9-]{1,48}$/.test(q.src) && !c.p.ref && !d.rows[c.p.attr] && !d.rows[q.src]) {
      const campaign = all(d.rows).find(
        (r) =>
          r.kind === 'collab' &&
          r.data.slug === q.src &&
          r.state === 'approved' &&
          r.at <= Date.now() &&
          r.until > Date.now(),
      )
      d.profiles[u].attr = campaign?.id || q.src
    }
    if (!path) return home(c)
    if (path === 'cv')
      return role
        ? office(c)
        : shell(
            c,
            'Center Vision · 021',
            stage
              ? process.env.CV021_ADMIN_ORIGIN
                ? c.a('cv/start', c.t('Sign in with Center Vision', 'الدخول من سنتر فيجن'), 'btn')
                : c.t(
                    'The preview is private. Staff access requires the connected Center Vision workspace.',
                    'هذه تجربة خاصة. يتطلب دخول الموظفين الربط بمساحة عمل سنتر فيجن.',
                  )
              : c.form(
                  'staff',
                  field('otp', c.t('Sandbox authenticator code', 'رمز التحقق التجريبي')),
                  {},
                  c.t('Continue', 'متابعة'),
                ),
          )
    const html = commerce(c) ?? extra(c)
    if (path.startsWith('product/') && c.d.variants[path.slice(8)] && c.p.personal)
      c.p.recent = [path.slice(8), ...c.p.recent.filter((x) => x !== path.slice(8))].slice(0, 4)
    if (html) return html
    res.status(404)
    return shell(
      c,
      c.t('Page not found', 'الصفحة غير موجودة'),
      emptyState(
        'compass',
        c.t('This link is unavailable.', 'هذا الرابط غير متاح.'),
        c.a('shop', c.t('Browse caps', 'تسوّق القبعات'), 'btn'),
      ),
    )
  }
  const visit = visits.get(req)
  const output = visit
    ? await visit.tx(render)
    : browse && connected
      ? await connected.projection(u, render)
      : await tx((d) => {
          const fresh = catalogOnly && !role && !d.profiles[u]
          const html = render(d)
          const guest = d.profiles[u]
          if (fresh && guest && JSON.stringify(guest) === JSON.stringify(profile(guest.created)))
            delete d.profiles[u]
          return html
        })
  if (
    live &&
    !role &&
    res.statusCode === 200 &&
    output.includes('<meta name="robots" content="index,follow">')
  )
    res.set('X-Robots-Tag', 'index, follow')
  res.send(output)
})
export async function safeImage(data: string) {
  check(/^data:image\/(png|jpeg|webp);base64,/.test(data) && data.length < 4000000)
  const file = sharp(Buffer.from(data.split(',')[1], 'base64'), {
    limitInputPixels: 16000000,
    failOn: 'warning',
  })
  const info = await file.metadata()
  check(info.format && data.startsWith('data:image/' + info.format + ';base64,') && !info.pages)
  return (
    await file.rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).webp().toBuffer()
  ).toString('base64')
}
app.post('/:lang/do/:action', rateLimit({ limit: 70, windowMs: 60000 }), async (req, res) => {
  const s = session(req, res),
    { u, role, staff, csrf } = s,
    lang = String(req.params.lang),
    act = String(req.params.action)
  check(
    ['ar', 'en'].includes(lang) && req.body.csrf === csrf && req.get('sec-fetch-site') !== 'cross-site',
  )
  if (production) {
    check(
      !['staff', 'sandbox', 'payquote', 'gift-difference'].includes(act) &&
        (act !== 'hosted' || (live && stripeAccount()?.live)),
    )
    if (act === 'cv')
      check(req.body.op !== 'pos' && (req.body.op !== 'stripeRefund' || (live && stripeAccount()?.live)))
  }
  const visit = visits.get(req)
  if (visit) {
    check(browseRoute(req.method, req.path) && !req.body.photo && !req.body.media)
    if (act === 'logout') {
      visit.clear()
      return res.redirect(303, '/' + lang + '/')
    }
    if (act === 'join') {
      await visit.tx((d) => {
        d.profiles[u].member = true
      })
      return res.redirect(303, '/' + lang + '/club')
    }
  }
  const file = req.body.photo
  delete req.body.photo
  const batch = act === 'cv' && req.body.op === 'import' && role === 'owner' ? req.body.data : undefined
  if (batch !== undefined) delete req.body.data
  const b = schema.parse(req.body)
  if (batch !== undefined) b.data = z.string().min(2).max(120000).parse(batch)
  delete b.csrf
  delete b.media
  check(!b.back || /^[a-zA-Z0-9/?_&=+%.-]*$/.test(b.back))
  const back = b.back || ''
  delete b.back
  if ((catalogOnly || live) && accountActions.has(act) && !(act === 'login' && b.access && live)) {
    const token = customers.get(req)?.token || ''
    const result = await accountAction(tx, u, token, act, b, lang)
    if (result.token !== token || act === 'logout') {
      if (result.token) res.cookie(cookie, 'member-' + result.token, { ...s.options, maxAge: 30 * day })
      else res.clearCookie(cookie)
      res.clearCookie('cv021staff')
      res.clearCookie('cv021grant')
    }
    if (act === 'logout' && b.office === 'yes') return res.redirect(303, '/' + lang + '/cv/start')
    const locale =
      'language' in result && result.language === 'ar'
        ? 'ar'
        : 'language' in result && result.language === 'en'
          ? 'en'
          : lang
    return res.redirect(303, '/' + locale + '/' + result.path)
  }
  if (catalogOnly || live) check(act !== 'join')
  if (catalogOnly) check(act !== 'hold' && act !== 'recover')
  if (act === 'cv' && b.op === 'dispatchNotice') {
    check(production && live)
    await sendNotice(tx, staff, role, b.key, b.reason)
    return res.redirect(303, '/' + lang + '/cv?tab=notices')
  }
  if (act === 'dinar') {
    check(production && live)
    const start = await tx((d) => intent(d, u, b.order, b.installment))
    return res.redirect(303, await startDinar(start, lang))
  }
  if (act === 'hosted' || (act === 'cv' && b.op === 'stripeRefund')) {
    const cfg = stripeAccount()
    check(cfg)
    if (act === 'hosted') {
      const order = await tx((d) => own(d.orders[b.order], u))
      check(hostedPayment(order))
      return res.redirect(303, await stripe(cfg).start(order, lang))
    }
    await ownerRefund(staff, role, b)
    return res.redirect(303, '/' + lang + '/cv?tab=finance')
  }
  if (act === 'join' || act === 'backup' || act === 'recover') {
    const { owner, access: privateKey } = await tx((d) =>
      act === 'recover'
        ? recover(d, u, b.access)
        : { owner: u, access: act === 'backup' ? backupKey(d, u) : join(d, u) },
    )
    if (act === 'recover') {
      res.cookie(cookie, owner + '.' + sign(owner, key), { ...s.options, maxAge: 30 * day })
      res.clearCookie('cv021staff')
      res.clearCookie('cv021grant')
    }
    res.type('html').send(
      await tx((d) => {
        const c = context(d, owner, lang, 'account', {}, owner === u ? csrf : sign('csrf:' + owner, key))
        return shell(
          c,
          act === 'backup'
            ? c.t('Single-use recovery code · 90 days', 'رمز استرجاع لمرة واحدة · 90 يوم')
            : c.t('Your private access key', 'رمز الدخول الخاص'),
          '<p>' +
            c.t(
              'Save this once. Anyone with it can access your account.',
              'احفظ الرمز الآن ولا تشاركه مع أحد. يمكن لمن يملكه الدخول إلى حسابك.',
            ) +
            '</p><code>' +
            privateKey +
            '</code><p>' +
            c.a('account', c.t('Continue', 'متابعة'), 'btn') +
            '</p>',
        )
      }),
    )
    return
  }
  if (act === 'logout') {
    res.clearCookie(cookie)
    res.clearCookie('cv021staff')
    res.clearCookie('cv021grant')
    return res.redirect(303, '/' + lang + '/')
  }
  if (act === 'login') {
    const owner = await tx((d) => merge(d, u, b.access))
    res.cookie(cookie, owner + '.' + sign(owner, key), { ...s.options, maxAge: 30 * day })
    res.clearCookie('cv021staff')
    return res.redirect(303, '/' + lang + '/account')
  }
  if (act === 'staff' || act === 'ticket') {
    let r = 'owner',
      name = 'lab-owner',
      exp = Date.now() + 1800000
    if (act === 'staff') {
      check(otp && !stage)
      check(otp.validate({ token: b.otp, window: 0 }) === 0)
      await tx((d) => {
        check(d.cfg.lastOtp !== hash(b.otp))
        d.cfg.lastOtp = hash(b.otp)
      })
    } else {
      check(!customers.has(req))
      const [raw, sig] = b.ticket.split('.')
      signed(raw, sig, process.env.CV021_BRIDGE_SECRET || '')
      const ticket = JSON.parse(Buffer.from(raw, 'base64url').toString())
      check(
        ticket.tenant === '021' &&
          ticket.exp > Date.now() &&
          roleSet.has(ticket.role) &&
          /^[\w-]+$/.test(ticket.sub),
      )
      const ticketCookie = req.get('cookie')
      check(ticketCookie)
      const value = ticketCookie
        .split(';')
        .map((x) => x.trim())
        .find((x) => x.startsWith('cv021challenge='))
        ?.slice(15)
      check(
        value === ticket.challenge + '.' + sign(u + ticket.challenge, key) &&
          ticket.nonce &&
          ticket.sid &&
          ticket.grant &&
          ticket.exp <= Date.now() + 61000,
      )
      check(
        database &&
          'authorized' in database &&
          (await database.authorized(ticket.grant, ticket.sub, ticket.sid, ticket.role)),
      )
      await tx((d) => {
        check(!Object.hasOwn(d.cfg, 'used-' + ticket.nonce))
        for (const k in d.cfg) if (k.startsWith('used-') && +d.cfg[k] < Date.now()) delete d.cfg[k]
        d.cfg['used-' + ticket.nonce] = String(ticket.exp)
      })
      const grant = Buffer.from(
        JSON.stringify({ ...ticket, until: Date.now() + 300000, user: u }),
      ).toString('base64url')
      res.clearCookie('cv021challenge')
      res.cookie('cv021grant', grant + '.' + sign(grant, key), {
        ...s.options,
        maxAge: 300000,
        sameSite: 'strict',
      })
      r = ticket.role
      name = ticket.sub
      exp = Date.now() + 5 * 60000
    }
    res.cookie('cv021staff', [r, name, exp, sign([u, r, name, exp].join(':'), key)].join('.'), {
      ...s.options,
      sameSite: 'strict',
      maxAge: exp - Date.now(),
    })
    return res.redirect(303, '/' + lang + '/cv')
  }
  if (act === 'exit') {
    res.clearCookie('cv021staff')
    res.clearCookie('cv021grant')
    return res.redirect(303, '/' + lang + '/')
  }
  let body = ''
  if (file) {
    check(typeof file === 'string' && file.length < 4000000)
    if (act === 'proof') {
      await tx((d) => {
        const o = own(d.orders[b.order], u)
        const p = o.installments && part(o, b.installment)
        check(p ? p.method === 'bank' && payable(o, p) && p.status !== 'review' : o.method === 'bank')
      })
    }
    body =
      act === 'proof' && file.startsWith('data:application/pdf;')
        ? await receiptPage(file)
        : await safeImage(file)
  }
  if (live && act === 'hold' && connected) check(await connected.health())
  const dest = await (visit?.tx ?? tx)((d) => {
    expire(d)
    if (hosted) {
      notify(d)
      rewards(d)
    }
    rotate(d)
    const c = context(d, u, lang, back, {}, csrf, role, staff),
      p = c.p
    if (body) {
      check(
        act === 'case' ||
          act === 'proof' ||
          (act === 'cv' && ['modelPhoto', 'catalogImage', 'capture', 'quote'].includes(b.op)),
      )
      const file = row(
        d,
        'private',
        u,
        { body, role: act === 'proof' ? 'finance' : 'service' },
        'private',
        Date.now() + 30 * day,
      )
      b.media = file.id
      if (b.kind === 'submission') file.data.role = 'marketing'
      if (['finder', 'custom', 'team', 'restore'].includes(b.kind) && act === 'case')
        file.data.quote = 'yes'
    }
    if (act === 'gift-difference') {
      check(b.confirmed)
      settleGift(d, u, b.key, b.amount, hook)
      return 'gift'
    }
    if (act === 'payquote') {
      check(b.confirmed)
      payQuote(d, u, b.key, b.version, hook)
      return 'account'
    }
    if (act === 'reselect') {
      reselect(d, u, b)
      return 'bag'
    }
    if (act === 'cv') {
      if (b.op === 'openingConsent') {
        check(catalogOnly && pending.get(req)?.staff === staff && pending.get(req)?.role === 'owner')
        openingDecision(c, b, pending.get(req)?.binding)
      } else operate(c, b)
      return back
    }
    if (act === 'like' || act === 'compare') {
      check(d.variants[b.sku])
      const items = act === 'like' ? p.likes : p.compare
      if (items.includes(b.sku)) items.splice(items.indexOf(b.sku), 1)
      else {
        check(act === 'like' || items.length < 3)
        items.push(b.sku)
      }
      return act === 'compare' ? 'compare' : back
    }
    if (act === 'gift-bag') {
      const v = d.variants[b.sku]
      check(
        d.cfg.showGifts !== 'off' &&
          v?.mode === 'ready' &&
          !v.equipment &&
          ['gift', 'standard'].includes(b.wrap) &&
          Number(d.cfg[b.wrap]) > 0,
      )
      if (p.bag.length && (p.bag.length !== 1 || p.bag[0].sku !== b.sku || p.bag[0].qty !== 1)) {
        check(b.save === 'yes')
        const saved = new Map((p.later || []).map((x) => [x.sku, x.qty]))
        for (const item of p.bag) saved.set(item.sku, (saved.get(item.sku) || 0) + item.qty)
        check(saved.size <= 12 && [...saved.values()].every((n) => n <= 12))
        p.later = [...saved].map(([sku, qty]) => ({ sku, qty }))
        p.bag = []
      }
      if (!p.bag.length) add(d, u, b.sku, 1)
      if (!visit && b.message && b.wrap === 'gift')
        p.giftDraft = { sku: b.sku, message: b.message.trim().slice(0, 200) }
      else delete p.giftDraft
      return 'checkout?wrap=' + b.wrap
    }
    if (act === 'later' || act === 'restore-item') {
      p.later ??= []
      if (act === 'later') {
        const item = p.bag.find((x) => x.sku === b.sku)
        check(item)
        p.later = [{ ...item }, ...p.later.filter((x) => x.sku !== b.sku)].slice(0, 12)
        add(d, u, b.sku, -item.qty)
      } else {
        const item = p.later.find((x) => x.sku === b.sku)
        check(item)
        if (!b.remove) add(d, u, item.sku, item.qty)
        p.later = p.later.filter((x) => x.sku !== b.sku)
      }
      return 'bag'
    }
    if (act === 'prefer-size') {
      const v = d.variants[b.sku]
      check(v && !v.equipment)
      p.preferredSize = v.size
      if (v.chart && v.cm.length === 2) p.cm = (v.cm[0] + v.cm[1]) / 2
      return 'product/' + v.id
    }
    if (act === 'add' || act === 'bag') {
      add(d, u, b.sku, act === 'add' ? 1 : Number(b.n))
      return 'bag'
    }
    if (act === 'hold') {
      check(b.confirmed)
      return 'order/' + hold(d, u, b).id
    }
    if (['cancel', 'sandbox', 'proof', 'reorder', 'payment-method'].includes(act)) {
      const o = own(d.orders[b.order], u)
      if (act === 'payment-method') switchMethod(d, u, o, b.installment, b.method)
      if (act === 'cancel') cancel(d, o, b.index === undefined ? -1 : +b.index)
      if (act === 'reorder') {
        for (const l of o.lines) {
          const v = d.variants[l.sku]
          check(
            v && Number.isSafeInteger(v.price[o.currency]) && v.price[o.currency] > 0,
            'Review availability / راجع توفر القطع',
          )
          add(d, u, l.sku, l.qty)
        }
        check(p.bag.reduce((s, x) => s + x.qty, 0) <= 12)
        return 'bag?city=' + encodeURIComponent(o.route.city)
      }
      if (act === 'proof') {
        check(body)
        proof(d, u, o.id, hash(body), b.installment)
        d.rows[b.media].data.order = o.id
        d.rows[b.media].data.receipt = hash(body)
      }
      if (act === 'sandbox') {
        check(!hostedPayment(o))
        const inst = o.installments ? part(o, b.installment) : undefined
        check(
          inst
            ? payable(o, inst) && ['card', 'local'].includes(inst.method)
            : o.method !== 'cod' &&
                o.method !== 'bank' &&
                (o.status === 'holding' || o.pay === 'deposit'),
        )
        const ev = event.parse({
          event: id(),
          ...(inst ? { installment: inst.id, method: inst.method, revision: inst.revision } : {}),
          reference: inst ? inst.id + '-' + inst.revision : o.token + '-' + o.paid,
          order: o.id,
          amount: inst ? inst.amount : o.status === 'holding' ? o.due : o.total - o.paid,
          currency: o.currency,
          status: b.fail ? 'failed' : 'paid',
        })
        const raw = JSON.stringify(ev)
        signed(raw, sign(raw, hook), hook)
        callback(d, ev)
      }
      return 'order/' + o.id
    }
    return action(c, act, b, back)
  })
  if (act === 'hold' && req.get('accept') === 'application/json')
    return res.json({ path: '/' + lang + '/' + dest })
  res.redirect(303, '/' + lang + '/' + dest)
})
app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.set('Cache-Control', 'private, no-store')
  const ar = req.path.startsWith('/ar')
  if (!(err instanceof Problem) && !(err instanceof z.ZodError))
    console.error('021 request failure', err instanceof Error ? err.name : 'unknown')
  if (visits.has(req) && req.get('accept') !== 'application/json') {
    const expired = /\/(?:track|shared|passport|quote|order|gift)(?:\/|$)/.test(req.path)
    const title = expired
      ? ar
        ? 'الرابط منتهي أو غير صالح'
        : 'Link expired or unavailable'
      : ar
        ? 'تعذّر إكمال الطلب'
        : 'We couldn’t complete this request'
    return res
      .status(400)
      .send(
        `<!doctype html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>021</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/shopper.css"><body class="store"><main class="page"><div class="emptyState">${icon('warning')}<h1>${title}</h1><a class="btn" href="/${ar ? 'ar' : 'en'}/${expired ? 'orders' : 'shop'}">${expired ? (ar ? 'تتبّع طلبك' : 'Track an order') : ar ? 'ارجع للمتجر' : 'Return to shop'}</a></div></main></body></html>`,
      )
  }
  if (prelaunch && !catalogOnly && /\/(?:do|cv)\//.test(req.path)) {
    const lang = ar ? 'ar' : 'en'
    return res
      .status(400)
      .send(
        `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>021</title><link rel="stylesheet" href="/style.css"><main class="page"><h1>${ar ? 'تعذّر إكمال الطلب' : 'Could not complete this request'}</h1>${res.locals.staffOnly && err instanceof Problem ? '<p>' + e(err.message) + '</p>' : ''}<a class="btn" href="/${lang}/cv">${ar ? 'العودة إلى إدارة 021' : 'Return to 021 operations'}</a></main></html>`,
      )
  }
  if (req.get('accept') === 'application/json' && req.path.endsWith('/do/hold'))
    return res.status(400).json({
      message:
        err instanceof Problem
          ? err.message
          : ar
            ? 'راجع البيانات وعاود المحاولة'
            : 'Check details and retry',
    })
  res
    .status(400)
    .send(
      `<!doctype html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>021</title><link rel="stylesheet" href="/style.css"><main class="page"><h1>${ar ? 'راجع البيانات' : 'Check details'}</h1><p>${e(err instanceof Problem ? err.message : 'Please retry / عاود المحاولة')}</p><a class="btn" href="/${ar ? 'ar' : 'en'}/bag">${ar ? 'السلة' : 'Bag'}</a> <a href="/">021</a></main></html>`,
    )
})
if (!hosted) {
  if (!production)
    setInterval(
      () =>
        tx((d) => {
          expire(d)
          notify(d)
          rewards(d)
          rotate(d)
        }).catch(() => console.error('021 worker failed')),
      30000,
    ).unref()
  if (!production) await tx((d) => expire(d))
  const server = app.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0', () =>
    console.log(production ? '021 · ' + (live ? 'live' : 'prelaunch') : '021 isolated sandbox'),
  )

  for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.on(signal, () =>
      server.close(async () => {
        if (!database) return process.exit(0)
        if ('db' in database) await database.db.close()
        else await database.close()
        process.exit(0)
      }),
    )
}
