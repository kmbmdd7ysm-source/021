import { supportEmail } from './support-email.ts'
import { all, check, hash, type Data } from './model.ts'
import { loginFor, mailEnabled } from './customers.ts'
import { allow, audit } from './operations.ts'
import { eligibleNotice, renderNotice } from './notices.ts'

type Tx = <T>(fn: (d: Data) => T) => Promise<T>

// Explicit staff send, keyed to the existing job. Never post a second payment or
// interpret acceptance by a mail service as successful delivery to the inbox.
export async function sendNotice(tx: Tx, staff: string, role: string, job: string, reason: string) {
  check(mailEnabled() && !!staff && allow(role, 'content') && reason?.trim().length >= 3)
  const pending = await tx((d) => {
    const j = d.jobs[job]
    check(
      d.cfg.authority === 'center' &&
        j &&
        ['draft', 'sending'].includes(j.state) &&
        j.kind === 'notice' &&
        eligibleNotice(d, j),
    )
    const buyer = d.profiles[j.owner],
      email = loginFor(d, j.owner)?.data.email
    check(email && (buyer.channel || 'email') === 'email' && d.orders[j.data.order]?.owner === j.owner)
    const text = renderNotice(d, j, 'email', buyer.language || 'ar')
    const replyTo = supportEmail(d)
    const fingerprint = hash(email + '\n' + text + (replyTo ? '\n' + replyTo : ''))
    if (j.state === 'sending')
      check(j.data.fingerprint === fingerprint && Date.now() - Number(j.data.sending) < 23 * 3600000)
    else {
      j.data.sending = String(Date.now())
      j.data.fingerprint = fingerprint
      j.state = 'sending'
      audit(d, staff, 'send notice', job, reason, 'draft', 'sending')
    }
    return { text, email, fingerprint, replyTo }
  })
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: {
      authorization: 'Bearer ' + process.env.CV021_RESEND_KEY,
      'content-type': 'application/json',
      'Idempotency-Key': '021-order-' + job,
    },
    body: JSON.stringify({
      from: process.env.CV021_MAIL_FROM,
      to: [pending.email],
      ...(pending.replyTo ? { reply_to: pending.replyTo } : {}),
      subject: '021 · Order / طلب',
      text: pending.text,
    }),
  })
  check(res.ok)
  const { id } = await res.json()
  check(typeof id === 'string' && /^[\w-]{6,100}$/.test(id))
  await tx((d) => {
    const j = d.jobs[job]
    check(j && j.data.fingerprint === pending.fingerprint)
    if (j.state === 'accepted' && j.data.external === id) return
    check(j.state === 'sending' && !all(d.jobs).some((x) => x.data.external === id))
    j.state = 'accepted'
    j.data.external = id
    audit(d, staff, 'notice accepted', job, reason, 'sending', 'accepted')
  })
}
