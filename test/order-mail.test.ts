import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { add, fingerprint, hold, note, prices, proof } from '../src/commerce.ts'
import { all, day, get, id, row, seed, type Data } from '../src/model.ts'
import { drainNotices, sendNotice } from '../src/dispatch.ts'
import { prepareNotice } from '../src/notices.ts'

const origin = 'https://api.centervision1.com'

function transport(t: TestContext) {
  Object.assign(process.env, {
    CV021_MODE: 'live',
    CV021_RELEASE: 'approved',
    CV021_MAIL_SECRET: randomBytes(36).toString('hex'),
    CV021_MAIL_ORIGIN: origin,
    CV021_API_ORIGIN: origin,
    NODE_ENV: 'production',
    VERCEL: '1',
    VERCEL_ENV: 'production',
  })
  const requests: { target: string; body: Record<string, string> }[] = []
  const receipt = id()
  let failing = false
  t.mock.method(globalThis, 'fetch', async (target: string, init: RequestInit) => {
    requests.push({ target: String(target), body: JSON.parse(String(init.body)) })
    return failing ? new Response(null, { status: 503 }) : Response.json({ id: receipt })
  })
  return {
    requests,
    receipt,
    fail: (state: boolean) => {
      failing = state
    },
  }
}

const buyer = 'buyer@example.invalid'
function order(method = 'cod', verified = true, channel = 'email') {
  const d = seed()
  const user = id()
  const sku = 'C1-56'
  Object.assign(d.cfg, {
    authority: 'center',
    methods: 'cod,bank',
    bankFlow: 'request',
    bankName: 'Test bank',
    bankAccount: 'TEST-123456',
    bankHolder: 'Test holder',
    fx: '9000',
    location: '021',
    supportEmail: 'support@example.com',
  })
  const identity = row(d, 'identity', user, { username: 'fixture' }, 'active')
  if (verified) identity.data.email = buyer
  const p = get(d, user)
  Object.assign(p, { member: true, language: 'ar', channel })
  d.variants[sku].publication = 'published'
  add(d, user, sku, 1)
  const values = { method, city: 'Tripoli' }
  const o = hold(d, user, {
    ...values,
    key: id(),
    address: 'Test road',
    phone: '0911234567',
    quote: fingerprint(prices(d, values, p.bag, user)),
  })
  const latest = () =>
    all(d.jobs)
      .filter((r) => r.kind === 'notice')
      .at(-1)!
  const tx = async <T>(fn: (d: Data) => T) => fn(d)
  return { d, user, identity, p, o, latest, tx }
}

test('COD confirmation mails one current update, even if two workers run simultaneously', async (t) => {
  const { requests, receipt } = transport(t)
  const { d, latest, tx, o } = order()
  const j = latest()
  assert.equal(j.data.state, 'cod')
  prepareNotice(d, j)
  await Promise.all([drainNotices(tx), drainNotices(tx)])
  await drainNotices(tx)
  assert.equal(requests.length, 1)
  const { target, body } = requests[0]
  assert.equal(target, origin + '/api/v1/communications/021/transactional')
  assert.equal(body.kind, 'order')
  assert.equal(body.jobId, j.id)
  assert.equal(body.language, 'ar')
  assert.equal(body.email, buyer)
  assert.equal(body.replyTo, 'support@example.com')
  assert.ok(body.text.includes(o.id))
  assert.match(body.text, /الدفع عند الاستلام/)
  assert.equal(j.state, 'accepted')
  assert.equal(j.data.external, receipt)
  assert.ok(!JSON.stringify([d.audit, d.jobs]).includes(buyer))
  assert.equal(all(d.audit).filter((a) => a.kind === 'notice accepted').length, 1)
  await assert.rejects(sendNotice(tx, id(), 'owner', j.id, 'retry'))
})

test('An uploaded receipt is acknowledged in the chosen language without a payment or bank data', async (t) => {
  const { requests } = transport(t)
  const { d, user, p, o, tx } = order('bank')
  p.language = 'en'
  proof(d, user, o.id, 'fixture')
  await drainNotices(tx)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].body.language, 'en')
  assert.match(requests[0].body.text, /Receipt received for review/)
  assert.doesNotMatch(
    JSON.stringify(requests),
    /TEST-123456|Test bank|Test holder|0911234567|Test road|fixture/,
  )
  assert.equal(o.paid, 0)
  assert.equal(all(d.posts).length, 0)
})

test('No backfill, promotions, mismatched ownership, unverified or non-email recipients', async (t) => {
  const { requests } = transport(t)
  for (const scenario of [
    'guest',
    'unverified',
    'sms',
    'address',
    'channel',
    'old',
    'account',
    'tenant',
    'owner',
    'expired',
    'promotion',
    'historical',
  ]) {
    const { d, user, o, tx, identity, p, latest } = order(
      'cod',
      scenario !== 'unverified',
      scenario === 'sms' ? 'sms' : 'email',
    )
    const j = latest()
    if (scenario === 'guest') p.member = false
    if (scenario === 'unverified') identity.data.email = buyer
    if (scenario === 'sms') p.channel = 'email'
    if (scenario === 'address') identity.data.email = 'changed@example.invalid'
    if (scenario === 'channel') p.channel = 'whatsapp'
    if (scenario === 'old') j.at -= day
    if (scenario === 'account') identity.state = 'revoked'
    if (scenario === 'tenant') d.cfg.authority = 'unrelated'
    if (scenario === 'owner') o.owner = id()
    if (scenario === 'expired') j.state = 'suppressed'
    if (scenario === 'promotion') {
      p.consent = true
      j.kind = 'newsletter'
    }
    if (scenario === 'historical') {
      j.state = 'accepted'
      row(d, 'notice', user, { order: o.id, state: 'cod', attempt: '0' }, 'draft', 0, 'jobs')
    }
    await drainNotices(tx)
    assert.equal(requests.length, 0, scenario)
  }
})

test('Transient failure waits for the lease, retries by the same ID and honors superseding updates', async (t) => {
  const { requests, fail } = transport(t)
  t.mock.method(console, 'warn', () => {})
  const { d, o, tx, latest } = order()
  const j = latest()
  fail(true)
  await drainNotices(tx)
  assert.equal(j.state, 'sending')
  assert.ok(+j.data.retryAt > Date.now())
  assert.equal(j.data.external, undefined)
  fail(false)
  await drainNotices(tx)
  assert.equal(requests.length, 1)
  j.data.retryAt = '0'
  await drainNotices(tx)
  assert.deepEqual(
    requests.map((r) => r.body.jobId),
    [j.id, j.id],
  )
  assert.equal(j.state, 'accepted')
  note(d, o, 'packing')
  const previous = latest()
  note(d, o, 'courier')
  const current = latest()
  assert.equal(previous.data.superseded, 'yes')
  assert.equal(current.data.superseded, undefined)
  await assert.rejects(sendNotice(tx, id(), 'owner', previous.id, 'retry'))
})

test('Preference reversal never replays old updates, but later orders can still notify', async (t) => {
  const { requests } = transport(t)
  const { d, p, o, tx, latest } = order()
  const original = latest()
  p.channel = 'sms'
  await drainNotices(tx)
  p.channel = 'email'
  await drainNotices(tx)
  assert.equal(requests.length, 0)
  assert.equal(original.data.superseded, 'yes')
  note(d, o, 'packing')
  await drainNotices(tx)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].body.jobId, latest().id)
})

test('A lost local acknowledgment resumes by the stable remote job ID only', async (t) => {
  const { requests, receipt } = transport(t)
  const { d, tx, latest } = order()
  const j = latest()
  t.mock.method(console, 'warn', () => {})
  let calls = 0
  await drainNotices(async (fn) => {
    if (++calls === 2) throw Error('An isolated save failed')
    return fn(d)
  })
  assert.equal(j.state, 'sending')
  j.data.retryAt = '0'
  await drainNotices(tx)
  assert.deepEqual(
    requests.map((r) => r.body.jobId),
    [j.id, j.id],
  )
  assert.equal(j.data.external, receipt)
  assert.equal(all(d.audit).filter((a) => a.kind === 'notice accepted').length, 1)
})

test('Preview, unsigned configuration and expired bank holds cannot auto-send', async (t) => {
  const { requests } = transport(t)
  const { tx, o, latest } = order('bank')
  process.env.VERCEL_ENV = 'preview'
  await drainNotices(tx)
  assert.equal(latest().state, 'queued')
  process.env.VERCEL_ENV = 'production'
  const secret = process.env.CV021_MAIL_SECRET!
  delete process.env.CV021_MAIL_SECRET
  await drainNotices(tx)
  assert.equal(latest().state, 'queued')
  process.env.CV021_MAIL_SECRET = secret
  o.expires = Date.now() - 1
  await drainNotices(tx)
  assert.equal(requests.length, 0)
})

test('Changed payload cannot retry a previous job and staff cannot send the superseded step', async (t) => {
  const { requests, fail } = transport(t)
  const { d, tx, o, latest } = order()
  const j = latest()
  fail(true)
  t.mock.method(console, 'warn', () => {})
  await drainNotices(tx)
  assert.equal(requests.length, 1)
  j.data.retryAt = '0'
  d.cfg['template-email-notice-ar'] = 'تحديث جديد {state}'
  fail(false)
  await drainNotices(tx)
  await assert.rejects(sendNotice(tx, id(), 'owner', j.id, 'retry'))
  assert.equal(requests.length, 1)
  note(d, o, 'courier')
  await drainNotices(tx)
  assert.equal(requests.length, 2)
  assert.notEqual(requests[1].body.jobId, j.id)
  assert.match(requests[1].body.text, /تحديث جديد/)
})

test('customer and Center Vision writes wake mail only after commit, never on conflict or acknowledgment', async (t) => {
  const { centerAdapter } = await import('../src/center.ts')
  let wakeups = 0,
    committed = 0,
    conflict = true
  const adapter = centerAdapter('https://center.invalid', id(), 'live', () => {
    assert.ok(committed > 0)
    wakeups++
  })
  t.mock.method(globalThis, 'fetch', async (_: string, opts: RequestInit) => {
    const request = JSON.parse(String(opts.body))
    if (request.action === 'read')
      return Response.json({ version: '5', cells: [{ kind: 'cfg', id: 'authority', body: 'center' }] })
    assert.equal(request.action, 'apply')
    if (conflict) {
      conflict = false
      return Response.json({ conflict: true })
    }
    committed++
    return Response.json({ ok: true })
  })
  const note = (d: Data) => row(d, 'notice', 'fixture', { mailTarget: 'bound' }, 'queued', 0, 'jobs')
  assert.ok('conflict' in (await adapter.revise('5', note)))
  assert.equal(wakeups, 0)
  await adapter.revise('5', note)
  assert.equal(wakeups, 1)
  conflict = true
  await adapter.tx(note)
  assert.equal(wakeups, 2)
  await adapter.tx((d) => row(d, 'notice', 'fixture', { mailTarget: 'bound' }, 'accepted', 0, 'jobs'))
  assert.equal(wakeups, 2)
})
