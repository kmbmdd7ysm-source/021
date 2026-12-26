import { createHmac } from 'node:crypto'
import { check } from './model.ts'

export function centerMailEnabled() {
  const env = process.env
  return (
    env.CV021_MODE === 'live' &&
    env.CV021_RELEASE === 'approved' &&
    env.CV021_API_ORIGIN === 'https://api.centervision1.com' &&
    env.CV021_MAIL_ORIGIN === env.CV021_API_ORIGIN &&
    /^[a-f0-9]{72}$/.test(env.CV021_MAIL_SECRET || '') &&
    (!env.VERCEL || env.VERCEL_ENV === 'production')
  )
}

export function mailEnabled() {
  if (process.env.CV021_MAIL_ORIGIN || process.env.CV021_MAIL_SECRET) return centerMailEnabled()
  return (
    !!process.env.CV021_RESEND_KEY &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(process.env.CV021_MAIL_FROM || '')
  )
}

async function submit(payload: Record<string, string>, legacy: Record<string, unknown>, job?: string) {
  check(mailEnabled())
  const center = centerMailEnabled()
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  const body = JSON.stringify(center ? payload : legacy)
  if (center) {
    const stamp = String(Date.now())
    headers['x-021-mail'] =
      stamp +
      '.' +
      createHmac('sha256', process.env.CV021_MAIL_SECRET!)
        .update('021/send/v1.' + stamp + '.' + body)
        .digest('hex')
  } else {
    headers.authorization = 'Bearer ' + process.env.CV021_RESEND_KEY
    if (job) headers['Idempotency-Key'] = '021-order-' + job
  }
  // Never fail over to another sender on a timeout. The first provider may
  // already have delivered this message.
  const result = await fetch(
    center
      ? process.env.CV021_MAIL_ORIGIN + '/api/v1/communications/021/transactional'
      : 'https://api.resend.com/emails',
    {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      headers,
      body,
      signal: AbortSignal.timeout(center ? 10500 : 8000),
    },
  )
  check(result.ok, 'Email delivery unavailable / تعذّر إرسال البريد')
  const { id } = await result.json()
  check(typeof id === 'string' && (job || center ? /^[\w-]{6,100}$/.test(id) : !!id))
  return id as string
}

export async function sendAccountEmail(email: string, code: string, language: string, reset: boolean) {
  const ar = language === 'ar'
  const subject = reset
    ? ar
      ? 'تغيير كلمة مرور 021'
      : 'Reset your 021 password'
    : ar
      ? 'تأكيد بريدك في 021'
      : 'Verify your 021 email'
  await submit(
    { kind: reset ? 'reset' : 'verify', email, code, language: ar ? 'ar' : 'en' },
    {
      from: process.env.CV021_MAIL_FROM,
      to: [email],
      subject,
      text:
        (ar
          ? 'الرمز صالح لمدة 15 دقيقة. لا تشاركه مع أي شخص.'
          : 'Your single-use code expires in 15 minutes. Do not share it.') +
        '\n' +
        code,
    },
  )
}

export function sendOrderEmail({
  email,
  jobId,
  text,
  replyTo,
  language,
}: {
  email: string
  jobId: string
  text: string
  replyTo?: string
  language: string
}) {
  return submit(
    {
      kind: 'order',
      email,
      jobId,
      text,
      language: language === 'ar' ? 'ar' : 'en',
      ...(replyTo ? { replyTo } : {}),
    },
    {
      from: process.env.CV021_MAIL_FROM,
      to: [email],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: '021 · Order / طلب',
      text,
    },
    jobId,
  )
}
