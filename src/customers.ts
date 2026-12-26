import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { all, check, day, get, hash, id, row, type Data, type Dict } from './model.ts'
import { mergeCustomer } from './contracts.ts'
import { outstanding } from './payments.ts'
import { mailEnabled, sendAccountEmail } from './transactional-mail.ts'

export { mailEnabled }

type Tx = <T>(fn: (d: Data) => T) => Promise<T>
const denied = 'Check your sign-in details / راجع بيانات الدخول'
const normalize = (v: string) => v?.trim().toLowerCase() || ''
const identities = (d: Data) =>
  all(d.rows).filter((r) => r.kind === 'identity' && r.state === 'active' && r.data.username)
export const loginFor = (d: Data, u: string) => identities(d).find((x) => x.owner === u)
const lookup = (d: Data, login: string) =>
  identities(d).find((r) => r.data.username === login || (login && r.data.email === login))
const sessionKind = 'customer session'
export function sessionOwner(d: Data, token: string) {
  const r = d.rows[hash(token)]
  if (r?.kind === sessionKind && r.until > Date.now() && d.profiles[r.owner]?.member) return r.owner
}
function invalidate(d: Data, u: string) {
  for (const r of all(d.rows))
    if (r.owner === u && [sessionKind, 'recovery', 'email code'].includes(r.kind)) delete d.rows[r.id]
}
function open(d: Data, owner: string) {
  const token = id() + id()
  const r = row(d, sessionKind, owner, {}, 'active', Date.now() + 30 * day)
  delete d.rows[r.id]
  r.id = hash(token)
  d.rows[r.id] = r
  const sessions = all(d.rows)
    .filter((x) => x.kind === sessionKind && x.owner === owner && x.id !== r.id)
    .sort((a, b) => b.at - a.at)
  sessions.forEach((x, i) => {
    if (i >= 7 || x.until <= Date.now()) delete d.rows[x.id]
  })
  return token
}
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  )
}
async function createSecret(password: string) {
  check(
    password?.length >= 12 && password.length <= 128 && password.trim().length >= 10,
    'Use 12 to 128 characters / استخدم من 12 إلى 128 حرفاً',
  )
  const salt = randomBytes(24).toString('base64url')
  return { salt, passwordHash: (await derive(password, salt)).toString('hex') }
}
function address(value: string) {
  const email = normalize(value)
  check(
    email.length <= 254 &&
      /^[a-z0-9_+%.'-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) &&
      !email.includes('..') &&
      !email.startsWith('.') &&
      !email.includes('.@'),
    'Enter a valid email address / أدخل بريداً إلكترونياً صحيحاً',
  )
  return email
}

// Reserve the code in the same transaction as the new account. Network calls must
// happen only after commit because Center Vision may replay a transaction.
function reserveCode(d: Data, owner: string, email: string, reset: boolean) {
  const purpose = reset ? 'password' : 'verify'
  const prior = all(d.rows).filter(
    (x) =>
      x.kind === 'email code' &&
      x.data.purpose === purpose &&
      (x.owner === owner || x.data.email === email),
  )
  const now = Date.now()
  if (prior.some((x) => x.at > now - 60000)) return
  if (!reset && lookup(d, email)) return
  for (const item of prior) if (item.owner === owner || item.until <= now) delete d.rows[item.id]
  const code = id()
  row(d, 'email code', owner, { purpose, email, digest: hash(code) }, 'active', now + 900000)
  return code
}

async function deliverCode(email: string, code: string | undefined, lang: string, reset: boolean) {
  if (code) {
    try {
      await sendAccountEmail(email, code, lang, reset)
    } catch {
      // Keep the just-created session usable even during provider outages. The
      // recovery response must not expose whether this address has an account.
      if (!reset) return 'account?view=security&verify=retry'
    }
  }
  return reset ? 'account?forgot=sent' : 'account?view=security&verify=1'
}

export const accountActions = new Set([
  'register-account',
  'login',
  'logout',
  'change-password',
  'reset-password',
  'close-account',
  'send-code',
  'verify-email',
  'forgot',
])
export async function accountAction(
  tx: Tx,
  u: string,
  token: string,
  act: string,
  b: Dict<string>,
  lang: string,
) {
  const login = normalize(b.username)
  const account = 'account'
  const security = 'account?view=security'
  const authenticated = (d: Data) => {
    check(token && sessionOwner(d, token) === u, denied)
    const r = loginFor(d, u)
    check(r, denied)
    return r
  }
  if (act === 'logout') {
    if (token)
      await tx((d) => {
        if (sessionOwner(d, token) === u) delete d.rows[hash(token)]
      })
    return { path: '', token: '' }
  }
  if (act === 'register-account') {
    check(
      !token && /^[\p{L}\d][\p{L}\d_.-]{2,39}$/u.test(login),
      'Choose a unique username / اختر اسم مستخدم فريداً',
    )
    const email = mailEnabled() && b.email !== undefined ? address(b.email) : ''
    const credentials = await createSecret(b.password)
    const registered = await tx((d) => {
      check(!lookup(d, login) && !get(d, u).member, 'Choose another username / اختر اسم مستخدم آخر')
      const owner = id()
      const p = get(d, owner)
      p.member = true
      p.language = lang === 'ar' ? 'ar' : 'en'
      p.currency = 'LYD'
      row(d, 'identity', owner, { username: login, ...credentials }, 'active')
      mergeCustomer(d, u, owner)
      return { token: open(d, owner), code: email ? reserveCode(d, owner, email, false) : undefined }
    })
    const path = email ? await deliverCode(email, registered.code, lang, false) : security
    return { path, token: registered.token }
  }
  if (act === 'send-code' || act === 'forgot') {
    const reset = act === 'forgot'
    check(mailEnabled())
    const email = address(b.email)
    const code = await tx((d) => {
      const identity = reset ? lookup(d, email) : authenticated(d)
      if (!identity || (reset && identity.data.email !== email)) return
      return reserveCode(d, identity.owner, email, reset)
    })
    return { path: await deliverCode(email, code, lang, reset), token }
  }
  if (act === 'verify-email')
    return tx((d) => {
      const r = authenticated(d)
      const code = all(d.rows).find(
        (x) =>
          x.owner === u &&
          x.kind === 'email code' &&
          x.data.purpose === 'verify' &&
          x.state === 'active' &&
          x.data.digest === hash(b.code?.trim() || '') &&
          x.until > Date.now(),
      )
      check(code && !lookup(d, code.data.email), denied)
      r.data.email = code.data.email
      for (const x of all(d.rows)) if (x.owner === u && x.kind === 'email code') delete d.rows[x.id]
      return { path: security, token }
    })
  if (act === 'reset-password') {
    check(!token && !!b.code, denied)
    const credentials = await createSecret(b.password)
    return tx((d) => {
      const code = all(d.rows).find(
        (x) =>
          (x.kind === 'recovery' || (x.kind === 'email code' && x.data.purpose === 'password')) &&
          x.state === 'active' &&
          x.data.digest === hash(b.code.trim()) &&
          x.until > Date.now(),
      )
      check(code, denied)
      const r = loginFor(d, code.owner)
      check(
        r && (code.kind === 'recovery' || (r.data.email && r.data.email === code.data.email)),
        denied,
      )
      Object.assign(r.data, credentials)
      invalidate(d, r.owner)
      return { path: 'account?reset=1', token: '' }
    })
  }
  const signingIn = act === 'login'
  check(signingIn ? !token : !!token, denied)
  const stored = await tx((d) => (signingIn ? lookup(d, login) : authenticated(d))?.data)
  check(b.password?.length > 0 && b.password.length <= 128, denied)
  const candidate = await derive(b.password, stored?.salt || id())
  check(
    stored?.passwordHash && timingSafeEqual(candidate, Buffer.from(stored.passwordHash, 'hex')),
    denied,
  )
  const changed = act === 'change-password' ? await createSecret(b.newPassword) : null
  return tx((d) => {
    const r = signingIn ? lookup(d, login) : authenticated(d)
    check(r && r.data.passwordHash === stored.passwordHash && get(d, r.owner).member, denied)
    if (signingIn) {
      mergeCustomer(d, u, r.owner)
      return { path: account, token: open(d, r.owner), language: d.profiles[r.owner].language }
    }
    if (changed) {
      Object.assign(r.data, changed)
      invalidate(d, u)
      return { path: security, token: open(d, u) }
    }
    check(act === 'close-account' && b.confirmed === 'yes')
    check(
      !all(d.orders).some(
        (o) =>
          o.owner === u &&
          (!['cancelled', 'expired', 'complete'].includes(o.status) ||
            (o.status === 'complete' && outstanding(o) > 0)),
      ),
      'Resolve open orders first / أكمل الطلبات المفتوحة أولاً',
    )
    check(
      !all(d.rows).some((x) => x.owner === u && x.kind === 'support' && x.state === 'open'),
      'Resolve open requests first / أكمل الطلبات المفتوحة أولاً',
    )
    invalidate(d, u)
    for (const x of all(d.rows))
      if (
        x.owner === u &&
        [
          'identity',
          'delivery address',
          'taste',
          'wardrobe',
          'watch',
          'reminder',
          'waitlist',
          'search',
        ].includes(x.kind)
      )
        delete d.rows[x.id]
    for (const j of all(d.jobs))
      if (
        j.owner === u &&
        ['draft', 'queued'].includes(j.state) &&
        ['notice', 'restock', 'price', 'newsletter'].includes(j.kind)
      )
        j.state = 'suppressed'
    delete d.profiles[u]
    row(d, 'account closed', u, {}, 'closed', 0, 'audit')
    return { path: '', token: '' }
  })
}
