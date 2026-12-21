import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { all, check, day, get, hash, id, row, type Data, type Dict } from './model.ts'
import { mergeCustomer } from './contracts.ts'
import { outstanding } from './payments.ts'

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
function invalidate(d: Data, u: string, reset = false) {
  for (const r of all(d.rows))
    if (
      r.owner === u &&
      (r.kind === sessionKind || (reset && ['recovery', 'email code'].includes(r.kind)))
    )
      delete d.rows[r.id]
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
    'Use 12 to 128 characters / استخدم من 12 إلى 128 حرف',
  )
  const salt = randomBytes(24).toString('base64url')
  return { salt, passwordHash: (await derive(password, salt)).toString('hex') }
}
export function mailEnabled() {
  return (
    !!process.env.CV021_RESEND_KEY &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(process.env.CV021_MAIL_FROM || '')
  )
}
async function sendCode(email: string, code: string, language: string, reset: boolean) {
  const ar = language === 'ar'
  const subject = reset
    ? ar
      ? 'تغيير كلمة مرور 021'
      : 'Reset your 021 password'
    : ar
      ? 'تأكيد بريدك في 021'
      : 'Verify your 021 email'
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + process.env.CV021_RESEND_KEY,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.CV021_MAIL_FROM,
      to: [email],
      subject,
      text: ar
        ? 'رمزك صالح لمدة 15 دقيقة. ما تشاركه مع حد.\n' + code
        : 'Your single-use code expires in 15 minutes. Do not share it.\n' + code,
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  check(
    result.ok && typeof (await result.json()).id === 'string',
    'Email delivery unavailable / تعذّر إرسال البريد',
  )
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
      'Choose a unique username / اختار اسم مستخدم خاص بيك',
    )
    const credentials = await createSecret(b.password)
    return tx((d) => {
      check(!lookup(d, login) && !get(d, u).member, 'Choose another username / اختار اسم مستخدم ثاني')
      const owner = id()
      const p = get(d, owner)
      p.member = true
      p.language = lang === 'ar' ? 'ar' : 'en'
      p.currency = 'LYD'
      row(d, 'identity', owner, { username: login, ...credentials }, 'active')
      mergeCustomer(d, u, owner)
      return { path: security, token: open(d, owner) }
    })
  }
  if (act === 'send-code' || act === 'forgot') {
    const reset = act === 'forgot'
    check(mailEnabled())
    const email = normalize(b.email)
    check(email.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))
    const code = id(),
      purpose = reset ? 'password' : 'verify'
    const deliver = await tx((d) => {
      const identity = reset ? lookup(d, email) : authenticated(d)
      if (!identity || (!reset && lookup(d, email))) return false
      const owner = identity.owner
      const prior = all(d.rows).filter(
        (x) => x.owner === owner && x.kind === 'email code' && x.data.purpose === purpose,
      )
      if (prior.some((x) => x.at > Date.now() - 60000)) return false
      for (const item of prior) delete d.rows[item.id]
      row(d, 'email code', owner, { purpose, email, digest: hash(code) }, 'active', Date.now() + 900000)
      return true
    })
    if (deliver) await sendCode(email, code, lang, reset)
    return { path: reset ? 'account?forgot=1' : security, token }
  }
  if (act === 'verify-email')
    return tx((d) => {
      const r = authenticated(d)
      const code = all(d.rows).find(
        (x) =>
          x.owner === u &&
          x.kind === 'email code' &&
          x.data.purpose === 'verify' &&
          x.data.digest === hash(b.code || '') &&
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
      check(r, denied)
      Object.assign(r.data, credentials)
      invalidate(d, r.owner, true)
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
      invalidate(d, u, true)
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
    invalidate(d, u, true)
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
