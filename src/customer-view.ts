import { loginFor, mailEnabled } from './customers.ts'
import { all } from './model.ts'
import { e, field, fold, select, tick, type Ctx } from './ui.ts'
const emailField = (label: string, value = '') =>
  field(
    'email',
    label,
    value,
    'email',
    'required dir="ltr" maxlength="254" autocomplete="email" autocapitalize="none"',
  )
const codeAttrs =
  'required dir="ltr" autocomplete="one-time-code" autocapitalize="none" spellcheck="false"'

const password = (c: Ctx, name = 'password', fresh = false) =>
  field(
    name,
    fresh
      ? c.t('New password · at least 12 characters', 'كلمة مرور جديدة · 12 حرفاً على الأقل')
      : c.t('Password', 'كلمة المرور'),
    '',
    'password',
    'required maxlength="128" autocomplete="' +
      (fresh ? 'new-password" minlength="12"' : 'current-password"'),
  )
export function signIn(c: Ctx) {
  const { t, form, q, a } = c
  const login = t('Sign in', 'تسجيل الدخول'),
    create = t('Create account', 'إنشاء حساب')
  const reset = t('Forgot password', 'نسيت كلمة المرور')
  return (
    '<div class="guestIntro">' +
    fold(
      login,
      form(
        'login',
        field(
          'username',
          t('Username or verified email', 'اسم المستخدم أو البريد المؤكّد'),
          '',
          'text',
          'required autocomplete="username"',
        ) + password(c),
        {},
        login,
      ),
      !!q.reset,
    ) +
    fold(
      create,
      form(
        'register-account',
        field(
          'username',
          t('Username · letters, numbers, . _ -', 'اسم المستخدم · حروف وأرقام و . _ -'),
          '',
          'text',
          'required minlength="3" maxlength="40" autocomplete="username"',
        ) +
          (mailEnabled() ? emailField(t('Email address', 'البريد الإلكتروني')) : '') +
          password(c, 'password', true) +
          a('policies', t('Privacy & terms', 'الخصوصية والشروط'), 'under'),
        {},
        create,
      ),
      !!q.create,
    ) +
    fold(
      reset,
      (mailEnabled()
        ? form(
            'forgot',
            emailField(t('Verified email', 'البريد المؤكّد')),
            {},
            t('Request a code', 'طلب رمز'),
          )
        : '') +
        (q.forgot === 'sent' && mailEnabled()
          ? '<p role="status">' +
            t(
              'If this email is verified, check your inbox for a code valid for 15 minutes. You can request another in one minute.',
              'إذا كان البريد مؤكّداً، راجع صندوق الوارد. رمز الاسترجاع صالح لمدة 15 دقيقة، ويمكنك طلب رمز جديد بعد دقيقة.',
            ) +
            '</p>'
          : '') +
        form(
          'reset-password',
          field(
            'code',
            t('One-time recovery code', 'رمز الاسترجاع لمرة واحدة'),
            '',
            'password',
            codeAttrs,
          ) + password(c, 'password', true),
          {},
          t('Reset password', 'تعيين كلمة مرور جديدة'),
        ),
      !!q.forgot,
    ) +
    '</div>'
  )
}
export function securityControls(c: Ctx) {
  const { d, u, form, t } = c
  const user = loginFor(d, u)
  if (!user) return ''
  const pending = all(d.rows).find(
    (x) =>
      x.owner === u &&
      x.kind === 'email code' &&
      x.data.purpose === 'verify' &&
      x.state === 'active' &&
      x.until > Date.now(),
  )
  const verifying = !!(pending || c.q.verify)
  const send = form(
    'send-code',
    emailField(t('Your email', 'بريدك الإلكتروني'), pending?.data.email),
    {},
    verifying ? t('Resend code', 'إعادة إرسال الرمز') : t('Send code', 'أرسل الرمز'),
  )
  const verify = form(
    'verify-email',
    field('code', t('Verification code', 'رمز التأكيد'), '', 'text', codeAttrs),
    {},
    t('Verify', 'تأكيد'),
  )
  const prompt =
    c.q.verify === 'retry'
      ? t(
          'We couldn’t confirm delivery. Request a new code in one minute.',
          'تعذّر تأكيد الإرسال. اطلب رمزاً جديداً بعد دقيقة.',
        )
      : t(
          'Check your inbox. Enter the code within 15 minutes. If it hasn’t arrived, check the address and try again after one minute.',
          'راجع بريدك وأدخل رمز التأكيد خلال 15 دقيقة. إذا لم يصلك الرمز، تأكّد من العنوان وأعد المحاولة بعد دقيقة.',
        )
  const address = mailEnabled()
    ? fold(
        t('Verify email', 'تأكيد البريد الإلكتروني'),
        verifying ? '<p role="status">' + prompt + '</p>' + verify + send : send + verify,
        verifying,
      )
    : ''
  return (
    '<p dir="auto">' +
    e(user.data.username) +
    (user.data.email
      ? ' · ' + t('Verified email', 'البريد المؤكّد') + ' <bdi dir="ltr">' + e(user.data.email) + '</bdi>'
      : '') +
    '</p>' +
    address +
    fold(
      t('Change password', 'تغيير كلمة المرور'),
      form(
        'change-password',
        password(c) + password(c, 'newPassword', true),
        {},
        t('Save and sign out other devices', 'حفظ وتسجيل خروج الأجهزة الأخرى'),
      ),
    ) +
    fold(
      t('Delete account', 'حذف الحساب'),
      form(
        'close-account',
        password(c) +
          tick(
            'confirmed',
            t(
              'Delete my sign-in and personal preferences. Order and accounting records are retained.',
              'حذف بيانات الدخول والتفضيلات. نحتفظ بسجلات الطلبات والمحاسبة.',
            ),
            false,
            true,
          ),
        {},
        t('Delete account', 'حذف الحساب'),
      ),
    )
  )
}
export function details(c: Ctx) {
  const { t, p, lang } = c
  return (
    field('name', t('Name', 'الاسم'), p.name || '', 'text', 'autocomplete="name" maxlength="100"') +
    field('phone', t('Phone', 'الهاتف'), p.phone, 'tel', 'autocomplete="tel" maxlength="24"') +
    select(
      'language',
      t('Preferred language', 'اللغة المفضلة'),
      { ar: 'العربية', en: 'English' },
      p.language || lang,
    ) +
    select('currency', t('Display currency', 'عملة العرض'), ['LYD', 'USD'], p.currency || 'LYD')
  )
}
export function addressForm(c: Ctx) {
  const { form, t, p } = c
  return form(
    'save-address',
    field('city', t('City', 'المدينة'), '', 'text', 'required maxlength="80"') +
      field(
        'address',
        t('Delivery address', 'عنوان التوصيل'),
        '',
        'text',
        'required minlength="5" maxlength="300"',
      ) +
      field('phone', t('Phone', 'الهاتف'), p.phone, 'tel'),
    {},
    t('Save address', 'حفظ العنوان'),
  )
}
