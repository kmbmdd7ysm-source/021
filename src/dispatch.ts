import { supportEmail } from './support-email.ts'
import { all, check, hash, type Data, type Row } from './model.ts'
import { loginFor } from './customers.ts'
import { allow, audit } from './operations.ts'
import { eligibleNotice, renderNotice } from './notices.ts'
import { centerMailEnabled, mailEnabled, sendOrderEmail } from './transactional-mail.ts'

type Tx = <T>(fn: (d: Data) => T) => Promise<T>
const lifetime = 23 * 3600000
const automatic = '021-mail'
const retryMinutes = [1, 5, 20, 60, 180, 360]

// Claim inside the store transaction. The provider call must happen outside:
// Center Vision can replay a transaction when another operator saves a change.
function claim(d: Data, j: Row, staff: string, reason: string, now: number) {
  const buyer = d.profiles[j.owner]
  const order = d.orders[j.data.order]
  if (
    d.cfg.authority !== 'center' ||
    j.kind !== 'notice' ||
    j.data.superseded ||
    !buyer?.member ||
    (buyer.channel || 'email') !== 'email' ||
    order?.owner !== j.owner ||
    !eligibleNotice(d, j)
  )
    return
  const email = loginFor(d, j.owner)?.data.email
  if (!email || (j.data.mailTarget && j.data.mailTarget !== hash(j.id + '\n' + email))) return
  if (j.data.channel && j.data.channel !== 'email') return
  if (order.status === 'holding' && order.expires <= now) return
  const language = buyer.language || 'ar'
  const text = renderNotice(d, j, 'email', language)
  const replyTo = supportEmail(d)
  const fingerprint = hash(email + '\n' + text + (replyTo ? '\n' + replyTo : ''))
  const provider = centerMailEnabled() ? 'center' : 'resend'
  if (j.state === 'sending') {
    if (
      j.data.fingerprint !== fingerprint ||
      (j.data.provider || 'resend') !== provider ||
      !(now - Number(j.data.sending) < lifetime)
    )
      return
  } else {
    j.data.sending = String(now)
    j.data.provider = provider
    j.data.fingerprint = fingerprint
    j.data.channel = 'email'
    audit(d, staff, 'send notice', j.id, reason, j.state, 'sending')
    j.state = 'sending'
  }
  return { input: { email, text, jobId: j.id, replyTo, language }, fingerprint }
}

type Pending = NonNullable<ReturnType<typeof claim>>
function accept(d: Data, item: Pending, id: string, actor: string, reason: string) {
  const job = item.input.jobId
  const j = d.jobs[job]
  check(j && j.data.fingerprint === item.fingerprint && /^[\w-]{6,100}$/.test(id))
  if (j.state === 'accepted' && j.data.external === id) return
  check(j.state === 'sending' && !all(d.jobs).some((x) => x.data.external === id))
  j.state = 'accepted'
  j.data.external = id
  delete j.data.retryAt
  audit(d, actor, 'notice accepted', job, reason, 'sending', 'accepted')
}

// Authorized operators can retry the same job, never re-issue a payment or credit.
export async function sendNotice(tx: Tx, staff: string, role: string, job: string, reason: string) {
  check(mailEnabled() && !!staff && allow(role, 'content') && reason?.trim().length >= 3)
  const item = await tx((d) => {
    const j = d.jobs[job]
    check(j && ['draft', 'sending'].includes(j.state))
    const pending = claim(d, j, staff, reason, Date.now())
    check(pending)
    return pending
  })
  const id = await sendOrderEmail(item.input)
  await tx((d) => accept(d, item, id, staff, reason))
}

// Transactional updates only. Promotions stay in the separate opt-in draft flow.
// Lease a small batch before I/O. An interrupted run can resume by the same job ID
// through Center Vision's durable deduplication, never a different transport.
export async function drainNotices(tx: Tx): Promise<void> {
  if (!centerMailEnabled()) return
  const reason = 'Automatic order update'
  try {
    const batch = await tx((d) => {
      if (d.cfg.authority !== 'center') return []
      const now = Date.now()
      const items: Pending[] = []
      for (const j of all(d.jobs).sort((a, b) => a.at - b.at)) {
        const attempt = Number(j.data.attempt)
        if (
          j.kind !== 'notice' ||
          !j.data.mailTarget ||
          j.data.superseded ||
          !['queued', 'draft', 'sending'].includes(j.state) ||
          !(j.at <= now && now - j.at < lifetime) ||
          j.until > now ||
          Number(j.data.retryAt || '0') > now ||
          !retryMinutes[attempt]
        )
          continue
        const item = claim(d, j, automatic, reason, now)
        if (!item) {
          // A revoked channel or address must not come back to life on a later
          // preference change. The update remains visible in the account.
          j.data.superseded = 'yes'
          continue
        }
        j.data.attempt = String(attempt + 1)
        j.data.retryAt = String(now + retryMinutes[attempt] * 60000)
        items.push(item)
        if (items.length === 3) break
      }
      return items
    })
    await Promise.all(
      batch.map(async (item) => {
        try {
          const id = await sendOrderEmail(item.input)
          await tx((d) => accept(d, item, id, automatic, reason))
        } catch {
          // Never log addresses, provider responses or order details. Keep the job
          // for its next bounded retry or for a manual retry in Center Vision.
          console.warn('021 order email pending')
        }
      }),
    )
  } catch {
    // The order is already committed. A delivery outage cannot undo the sale.
    console.warn('021 order email queue unavailable')
  }
}
