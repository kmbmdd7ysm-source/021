// Dedicated local PostgreSQL only. Never inherit a project URL. A new DB is archived on every run.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { Client } from 'pg'
import { adapter } from '../src/store.ts'
import { all, id } from '../src/model.ts'
import { balance } from '../src/operations.ts'
import { drift } from '../src/commerce.ts'
const root = process.env.CV021_TEST_REPO
const port = +process.env.CV021_TEST_PG_PORT
assert(port > 1024 && port < 65536 && root && !process.env.CV021_STAGE_URL && !process.env.DATABASE_URL)
const local =
  'postgresql://trial:' +
  encodeURIComponent(readFileSync(process.env.CV021_TEST_PG_PASSWORD_FILE, 'utf8').trim()) +
  '@127.0.0.1:' +
  port +
  '/'
const name = 'trial021_' + randomBytes(6).toString('hex')
const admin = new Client(local + 'postgres')
await admin.connect()
await admin.query('CREATE DATABASE ' + name)
await admin.query('ALTER DATABASE ' + name + " SET cv021.environment='stage'")
const uri = local + name
const db = new Client(uri)
await db.connect()
const cv = createRequire(root + '/package.json')
const { PrismaService } = cv('./apps/api/dist/database/prisma.service.js')
const { Cv021Controller } = cv('./apps/api/dist/modules/cv021/cv021.module.js')
const { JwtStrategy } = cv('./apps/api/dist/modules/auth/jwt.strategy.js')
const { PermissionsGuard } = cv('./apps/api/dist/common/guards/permissions.guard.js')
const { Reflector } = cv('@nestjs/core')
process.env.DATABASE_URL = uri
process.env.CV021_BRIDGE_SECRET = id() + id()
const prisma = new PrismaService()
let child
try {
  const schema = execFileSync(
    root + '/node_modules/.bin/prisma',
    [
      'migrate',
      'diff',
      '--from-empty',
      '--to-schema-datamodel',
      root + '/packages/database/prisma/schema.prisma',
      '--script',
    ],
    { encoding: 'utf8', maxBuffer: 8000000 },
  )
  await db.query(schema)
  await db.query(`insert into "Currency"(code,name,"decimalPlaces","updatedAt") values('LYD','Trial',3,now());
 insert into "LegalEntity"(id,"publicId",code,name,"legalName","countryCode","functionalCurrencyCode","updatedAt") values('trial','trial','TRIAL','Trial','Trial','LY','LYD',now());
 insert into "BusinessUnit"(id,"publicId",code,name,"legalEntityId","updatedAt") values('sentinel','sentinel','SENTINEL','Sentinel','trial',now());
 set cv021.entity='trial';`)
  const sentinel = async () =>
    (await db.query(`select * from "BusinessUnit" where code='SENTINEL'`)).rows
  const before = await sentinel()
  const sql = (k) => db.query(readFileSync('sql/' + k + '.sql', 'utf8'))
  for (const k of ['up', 'integrity', 'attach', 'guard']) await sql(k)
  const tx = adapter(async (fn) => {
    await db.query('begin')
    try {
      const result = await fn(db)
      await db.query('commit')
      return result
    } catch (e) {
      await db.query('rollback')
      throw e
    }
  }, true)
  await tx((d) => assert.equal(all(d.variants).length, 13))
  const user = await prisma.user.create({
    data: {
      publicId: 'staff-021',
      email: 'staff@example.invalid',
      status: 'ACTIVE',
      firstName: 'A',
      lastName: 'B',
      mfaEnabled: true,
    },
  })
  const session = await prisma.session.create({
    data: { userId: user.id, refreshTokenHash: id(), expiresAt: new Date(Date.now() + 600000) },
  })
  await prisma.userRole.create({
    data: { brandId: 'cv021-brand', roleId: 'cv021-owner', userId: user.id, scopeKey: 'isolated' },
  })
  const actor = await new JwtStrategy({ getOrThrow: () => id() + id() }, prisma).validate({
    typ: 'access',
    sub: user.id,
    sid: session.id,
  })
  const controller = new Cv021Controller(prisma)
  const guard = new PermissionsGuard(new Reflector(), prisma)
  const allowed = (brand) =>
    guard.canActivate({
      getHandler: () => controller.ticket,
      getClass: () => Cv021Controller,
      switchToHttp: () => ({
        getRequest: () => ({ user: actor, header: (k) => (k === 'x-cv-brand-id' ? brand : undefined) }),
      }),
    })
  assert(await allowed('BR-021'))
  await assert.rejects(() => allowed('foreign'))
  console.log(
    'PASS local PostgreSQL · latest CV Prisma schema, attach, JWT strategy session lookup, scope guard, foreign denial.',
  )
  const base = 'http://127.0.0.1:3166'
  child = spawn(process.execPath, ['src/server.ts'], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: '3166',
      CV021_STAGE_URL: uri,
      CV021_ADMIN_ORIGIN: 'https://cv.example.invalid',
      CV021_SESSION_SECRET: id() + id(),
      CV021_HOOK_SECRET: id() + id(),
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(() => {
      throw Error('Storefront did not start')
    }),
  ])
  function browser() {
    const cookies = new Map()
    return async (path, form, status = form ? 303 : 200) => {
      const res = await fetch(base + path, {
        redirect: 'manual',
        headers: { cookie: [...cookies].map((a) => a.join('=')).join('; ') },
        ...(form ? { method: 'POST', body: new URLSearchParams(form) } : {}),
      })
      for (const h of res.headers.getSetCookie()) {
        const [k, v] = h.split(';')[0].split('=')
        cookies.set(k, v)
      }
      assert.equal(res.status, status, path + ' HTTP ' + res.status)
      return res.status === 303 ? res.headers.get('location') : res.text()
    }
  }
  const adminTab = browser(),
    buyer = browser(),
    other = browser()
  const field = (html, k) => html.match(new RegExp('name="' + k + '" value="([^"]+)"'))?.[1]
  const url = new URL(await adminTab('/en/cv/start', null, 303))
  const { ticket } = await controller.ticket(actor, 'BR-021', url.searchParams.get('challenge'))
  const csrf = field(await adminTab('/en/cv/finish'), 'csrf')
  await other('/en/do/ticket', { ticket, csrf: field(await other('/en/cv/finish'), 'csrf') }, 400)
  await adminTab('/en/do/ticket', { ticket, csrf })
  await adminTab('/en/do/ticket', { ticket, csrf }, 400)
  const act = (op, key, values) =>
    adminTab('/en/do/cv', { op, key, csrf, reason: 'Test record', back: 'cv', ...values })
  assert.match(await adminTab('/ar/cv'), /عمليات 021/)
  console.log('PASS browser challenge binding, handoff, ticket replay denial, Arabic staff access.')
  if (process.env.CV021_TEST_BROWSER === '1')
    await (
      await import('./handoff.mjs')
    ).handoff({ root, base, issuer: (challenge) => controller.ticket(actor, 'BR-021', challenge) })
  const key = 'TRIAL-58'
  const catalog = async () =>
    JSON.parse(await buyer('/api/v1/catalog')).variants.find((v) => v.id === key)
  await act('register', key, {
    kind: 'cap',
    model: 'TEST',
    sku: 'TT-58',
    brand: 'Trial',
    barcode: '2345678901234',
    style: 'Fitted',
    size: '58',
    crown: 'navy',
    thread: 'cream',
    brim: 'navy',
    en: 'Coast study',
    ar: 'اختبار',
    collection: 'Test',
    supplier: 'Trial',
    batch: 'A',
    location: 'A',
    material: 'Cotton',
    closure: 'Fixed',
    curve: 'Flat',
    height: 'High',
    care: 'Dry',
    careAr: 'جاف',
    rights: 'fixture',
    lyd: '211000',
    usd: '3200',
    cost: '78000',
    front: '0.webp',
    rear: '0b.webp',
  })
  await act('product', key, {
    mode: 'ready',
    en: 'Coast study',
    ar: 'اختبار',
    collection: 'Test',
    n: '0',
  })
  await act('stock', key, { n: '2' })
  assert.equal((await catalog()).price.LYD, 211000)
  assert.equal((await catalog()).available, 2)
  assert.deepEqual((await catalog()).media, ['/p/0.webp', '/p/0b.webp'])
  await act('price', key, { n: '201000', currency: 'LYD' })
  assert.equal((await catalog()).price.LYD, 201000)
  const product = await buyer('/ar/product/' + key)
  assert.match(product, /اختبار/)
  const token = field(product, 'csrf')
  await buyer('/ar/do/add', { csrf: token, sku: key })
  const review = await buyer('/ar/checkout?method=card&city=Tripoli')
  const payload = {
    csrf: token,
    quote: field(review, 'quote'),
    key: field(review, 'key'),
    city: 'Tripoli',
    method: 'card',
    address: 'TRIAL ROAD',
    phone: '0911234567',
    confirmed: 'yes',
  }
  const [receipt, same] = await Promise.all([
    buyer('/ar/do/hold', payload),
    buyer('/ar/do/hold', payload),
  ])
  assert.equal(receipt, same)
  const order = receipt.split('/').at(-1)
  assert.equal((await catalog()).available, 1)
  assert.match(await adminTab('/en/cv?tab=orders'), new RegExp(order))
  await tx((d) => {
    assert.equal(all(d.orders).length, 1)
    assert.equal(d.variants[key].held, 1)
  })
  await buyer('/ar/do/sandbox', { csrf: token, order })
  await tx((d) => {
    assert.equal(d.variants[key].allocated, 1)
    assert.equal(balance(d).accounts.Advances, -213000)
    assert(!balance(d).accounts.Revenue)
  })
  assert.match(await buyer(receipt), /فاتورة/)
  await other('/ar/order/' + order, null, 400)
  console.log(
    'PASS CV catalog creation, image, price update, storefront order twice → one hold, payment, advances, invoice, owner isolation.',
  )
  for (const stage of ['packing', 'courier', 'delivered']) {
    if (stage === 'courier')
      await act('parcel', order, { n: 0, event: 'tracking', reference: 'DEMO-021' })
    await act('ship', order, { n: 0, stage })
  }
  assert.match(await buyer(receipt), /DEMO-021/)
  await act('return', order, { n: 0 })
  await tx((d) => assert.equal(d.variants[key].returned, 1))
  await act('inspection', key, { n: 1 })
  const job = await tx((d) => all(d.jobs).find((r) => r.kind === 'refund').id)
  await act('refund', job, {})
  await tx((d) => {
    assert.equal(balance(d).check, 0)
    assert.equal(balance(d).accounts.Advances, 0)
    assert.equal(balance(d).accounts['Refund payable'], 0)
    assert.equal(d.orders[order].refunded, 201000)
    assert.equal(d.variants[key].available, 2)
    assert.deepEqual(drift(d), [])
  })
  console.log(
    'PASS parcel, tracking, delivery, financial recognition, refund, quarantine, release after inspection, zero journal and stock drift.',
  )
  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } })
  await act('stock', key, { n: 3 }).then(
    () => assert.fail('revocation failed'),
    (e) => assert.match(e.message, /HTTP 400/),
  )
  assert.equal((await catalog()).available, 2)
  await sql('detach')
  await sql('down')
  await sql('recover')
  assert.deepEqual(await sentinel(), before)
  console.log(
    'PASS immediate session revocation, unchanged unrelated sentinel, detach, archive and recover. Local isolated clone only. No external CV sign-in, provider or deploy.',
  )
} finally {
  child?.kill()
  await prisma.$disconnect()
  await db.end()
  await admin.query('ALTER DATABASE ' + name + ' ALLOW_CONNECTIONS false')
  await admin.end()
}
