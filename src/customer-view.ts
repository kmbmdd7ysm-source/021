import { loginFor, mailEnabled } from './customers.ts'
import { e, field, fold, select, tick, type Ctx } from './ui.ts'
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
            field('email', t('Verified email', 'البريد المؤكّد'), '', 'email'),
            {},
            t('Request a code', 'طلب رمز'),
          )
        : '') +
        form(
          'reset-password',
          field(
            'code',
            t('One-time recovery code', 'رمز الاسترجاع لمرة واحدة'),
            '',
            'password',
            'required autocomplete="one-time-code"',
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
  const address = mailEnabled()
    ? fold(
        t('Verify email', 'تأكيد البريد الإلكتروني'),
        form(
          'send-code',
          field('email', t('Your email', 'بريدك الإلكتروني'), '', 'email'),
          {},
          t('Send code', 'أرسل الرمز'),
        ) +
          form(
            'verify-email',
            field(
              'code',
              t('Verification code', 'رمز التأكيد'),
              '',
              'text',
              'required autocomplete="one-time-code"',
            ),
            {},
            t('Verify', 'تأكيد'),
          ),
      )
    : ''
  return (
    '<p dir="auto">' +
    e(user.data.username) +
    (user.data.email ? ' · ' + e(user.data.email) : '') +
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
              'حذف بيانات الدخول وتفضيلاتي. تبقى سجلات الطلبات والمحاسبة محفوظة.',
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
