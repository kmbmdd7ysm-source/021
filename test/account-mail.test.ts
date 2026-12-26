import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { accountAction, loginFor, sessionOwner } from '../src/customers.ts'
import { signIn, securityControls } from '../src/customer-view.ts'
import { context } from '../src/ui.ts'
import { seed, id, all, hash, type Data, type Dict } from '../src/model.ts'

function environment(t: TestContext, options: Dict<string>) {
  for (const [key, value] of Object.entries(options)) {
    const before = process.env[key]
    t.after(() => {
      if (before === undefined) delete process.env[key]
      else process.env[key] = before
    })
    process.env[key] = value
  }
}

function fixture(t: TestContext) {
  const d = seed()
  d.cfg.authority = 'center'
  environment(t, {
    CV021_RESEND_KEY: id(),
    CV021_MAIL_FROM: 'sender@example.invalid',
    CV021_MAIL_ORIGIN: '',
    CV021_MAIL_SECRET: '',
  })
  const out: string[] = []
  let offline = false
  let committed = false
  const tx = async <T>(f: (data: Data) => T) => {
    committed = false
    // A lost optimistic-write race should never send the discarded code.
    f(structuredClone(d))
    const result = f(d)
    committed = true
    return result
  }
  t.mock.method(globalThis, 'fetch', async (url: string, opts: RequestInit) => {
    assert.equal(url, 'https://api.resend.com/emails')
    assert.equal(committed, true)
    const payload = JSON.parse(String(opts.body))
    assert.deepEqual(payload.to, ['buyer+021@example.invalid'])
    const code = payload.text.split('\n').at(-1)
    assert.ok(all(d.rows).some((r) => r.kind === 'email code' && r.data.digest === hash(code)))
    if (offline) throw Error('offline')
    out.push(code)
    return Response.json({ id: id() })
  })
  const guest = (action: string, fields: Dict<string>) =>
    accountAction(tx, id(), '', action, fields, 'ar')
  const credentials = { username: 'buyer-' + id(), password: id(), email: 'Buyer+021@example.invalid' }
  const register = async () => {
    const result = await guest('register-account', credentials)
    const owner = sessionOwner(d, result.token)!
    assert.ok(owner)
    const member = (action: string, fields: Dict<string>) =>
      accountAction(tx, owner, result.token, action, fields, 'en')
    return { ...result, owner, member }
  }
  return {
    d,
    guest,
    register,
    credentials,
    out,
    fail: (on: boolean) => {
      offline = on
    },
  }
}

test('Registration sends after commit, verifies only once and allows recovery only after verification', async (t) => {
  const { d, guest, register, credentials, out } = fixture(t)
  const { email } = credentials
  await assert.rejects(
    guest('register-account', {
      ...credentials,
      email: 'bad@example.invalid\r\nBCC:other@example.invalid',
    }),
  )
  assert.equal(
    all(d.rows).some((x) => x.kind === 'identity'),
    false,
  )
  const { owner, token, member, path } = await register()
  assert.match(path, /verify=1/)
  assert.equal(out.length, 1)
  assert.equal(loginFor(d, owner)?.data.email, undefined)
  assert.equal(JSON.stringify(d.rows).includes(out[0]), false)
  await member('send-code', { email })
  const before = await guest('forgot', { email })
  assert.equal(out.length, 1)
  await member('verify-email', { code: ' ' + out[0] + ' ' })
  await assert.rejects(member('verify-email', { code: out[0] }))
  assert.equal(loginFor(d, owner)?.data.email, email.toLowerCase())
  const after = await guest('forgot', { email })
  assert.deepEqual(after, before)
  await guest('forgot', { email })
  assert.equal(out.length, 2)
  const password = id()
  await guest('reset-password', { code: out[1], password })
  assert.equal(sessionOwner(d, token), undefined)
  await assert.rejects(guest('reset-password', { code: out[1], password }))
  assert.equal(sessionOwner(d, (await guest('login', { username: email, password })).token), owner)
})

test('A mail outage preserves sign-in, retry cooldown, a single usable code and a private reset response', async (t) => {
  const {
    d,
    register,
    guest,
    out,
    fail,
    credentials: { email },
  } = fixture(t)
  fail(true)
  const { owner, member, path } = await register()
  assert.match(path, /verify=retry/)
  const pending = all(d.rows).find((r) => r.kind === 'email code')!
  fail(false)
  await member('send-code', { email })
  assert.equal(out.length, 0)
  pending.at -= 61000
  await member('send-code', { email })
  assert.equal(out.length, 1)
  assert.equal(d.rows[pending.id], undefined)
  await member('verify-email', { code: out[0] })
  fail(true)
  assert.deepEqual(
    await guest('forgot', { email }),
    await guest('forgot', { email: 'other@example.invalid' }),
  )
  assert.equal(loginFor(d, owner)?.data.email, email.toLowerCase())
})

test('Both locales offer registration email, verification and reset without showing codes', async (t) => {
  const { d, register, out } = fixture(t)
  const { owner } = await register()
  for (const lang of ['ar', 'en']) {
    const guest = signIn(context(d, id(), lang, 'account', { forgot: 'sent' }, ''))
    const signup = guest.split('/do/register-account"')[1].split('</form>')[0]
    assert.match(signup, /name="email" type="email"[^>]*required/)
    assert.match(guest, /do\/forgot/)
    assert.match(guest, /15/)
    const view = securityControls(context(d, owner, lang, 'account', { view: 'security' }, ''))
    assert.match(view, /<details open>/)
    assert.match(view, /autocomplete="one-time-code"/)
    assert.match(view, /buyer\+021@example.invalid/)
    assert.equal((view + guest).includes(out[0]), false)
  }
})

test('A second registration cannot spam an address or verify with another account’s code', async (t) => {
  const { d, register, credentials, out } = fixture(t)
  const first = await register()
  credentials.username = 'other-' + id()
  const second = await register()
  assert.equal(out.length, 1)
  await assert.rejects(second.member('verify-email', { code: out[0] }))
  await first.member('verify-email', { code: out[0] })
  await second.member('send-code', { email: credentials.email })
  assert.equal(out.length, 1)
  assert.equal(loginFor(d, second.owner)?.data.email, undefined)
})

test('Center Vision receives the right transactional email and locale for each account action', async (t) => {
  const origin = 'https://api.centervision1.com'
  environment(t, {
    CV021_MODE: 'live',
    CV021_RELEASE: 'approved',
    NODE_ENV: 'production',
    VERCEL_ENV: 'production',
    CV021_API_ORIGIN: origin,
    CV021_MAIL_ORIGIN: origin,
    CV021_MAIL_SECRET: randomBytes(36).toString('hex'),
  })
  const d = seed()
  d.cfg.authority = 'center'
  const tx = async <T>(f: (data: Data) => T) => f(d)
  const email = 'buyer@example.invalid'
  const messages: { url: string; body: Dict<string> }[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, opts: RequestInit) => {
    messages.push({ url, body: JSON.parse(String(opts.body)) })
    return Response.json({ id: 'test123456' })
  })
  const registered = await accountAction(
    tx,
    id(),
    '',
    'register-account',
    { username: 'shopper', password: id(), email },
    'ar',
  )
  const owner = sessionOwner(d, registered.token)!
  const code = messages[0].body.code
  await accountAction(tx, owner, registered.token, 'verify-email', { code }, 'ar')
  await accountAction(tx, id(), '', 'forgot', { email }, 'en')
  assert.deepEqual(
    messages.map(({ url, body }) => [url, body.kind, body.language, body.email]),
    [
      [origin + '/api/v1/communications/021/transactional', 'verify', 'ar', email],
      [origin + '/api/v1/communications/021/transactional', 'reset', 'en', email],
    ],
  )
  assert.notEqual(code, messages[1].body.code)
  assert.equal(JSON.stringify(messages).includes(registered.token), false)
  assert.equal(JSON.stringify(d).includes(messages[1].body.code), false)
})
