import { e, fold, shell, type Ctx } from './ui.ts'
import { depositRate } from './payments.ts'
import { copy } from './content.ts'

const sections = [
  'terms',
  'sale',
  'reservation',
  'deposit',
  'payment',
  'cancellation',
  'refund',
  'privacy',
  'cookies',
]
export function policyPage(c: Ctx) {
  const { a, d, t, lang, path, preview } = c
  const rate = depositRate(d),
    days = Number(d.cfg.days)
  const labels = [
    t('Terms of use', 'شروط الاستخدام'),
    t('Terms of sale', 'شروط البيع'),
    t('Reservations', 'الحجز'),
    t('Deposits and balances', 'العربون والمبلغ المتبقي'),
    t('Payment information', 'معلومات الدفع'),
    t('Order cancellation', 'إلغاء الطلب'),
    t('Returns, exchanges and refunds', 'الإرجاع والاستبدال واسترداد المبلغ'),
    t('Privacy and data protection', 'الخصوصية وحماية البيانات'),
    t('Cookies and device storage', 'ملفات تعريف الارتباط والتخزين على الجهاز'),
  ]
  const content = [
    t(
      'Keep your contact details up to date and use only your own account. Manage access in your account settings. Never share passwords, private keys or recovery codes.',
      'استخدم حسابك الشخصي وأدخل بيانات تواصل صحيحة. لا تشارك كلمة المرور أو مفاتيح الدخول أو رموز الاسترداد. يمكنك إدارة الوصول من إعدادات الحساب.',
    ),
    t(
      'Items marked for display only are unavailable for purchase. Check the size, currency, delivery fee and total before confirming your order. Saving an item to your favorites or bag does not reserve it.',
      'لا يمكن شراء المنتجات المخصصة للعرض فقط. راجع المقاس والعملة ورسوم التوصيل والإجمالي قبل التأكيد. إضافة المنتج إلى المفضلة أو السلة لا تحجزه.',
    ),
    t(
      `For eligible reservations, allow ${days} days for sourcing after ${d.cfg.start === 'supplier' ? 'supplier confirmation' : 'payment confirmation'}, plus the delivery estimate for your address. The payment deadline is shown on your order. If you miss the payment deadline, the item returns to stock.`,
      `للحجوزات المتاحة، مدة التوريد ${days} يوماً من تاريخ ${d.cfg.start === 'supplier' ? 'تأكيد المورّد' : 'تأكيد الدفع'}، تُضاف إليها مدة التوصيل إلى عنوانك. يُلغى الحجز تلقائياً وتعود القطعة إلى المخزون إذا لم تدفع خلال المهلة الموضحة في طلبك.`,
    ),
    t(
      `For split payments, pay a ${rate}% deposit on reserved items. Your order shows when the remaining ${100 - rate}% is due. Delivery and other charges appear separately. Choose an available payment method for the unpaid balance or pay in full where offered.`,
      `عند الدفع على دفعتين، يبلغ العربون ${rate}% من قيمة القطع المحجوزة ويستحق المبلغ المتبقي (${100 - rate}%) في الموعد الموضح في طلبك. تظهر رسوم التوصيل والرسوم الأخرى بشكل منفصل. اختر وسيلة الدفع المناسبة للرصيد المتبقي، أو ادفع المبلغ كاملاً إذا توفر هذا الخيار.`,
    ),
    t(
      'Follow the payment instructions in your order. We record cash payments after collection. For a bank transfer, use the beneficiary shown, include your order reference and upload the receipt privately. We confirm payment after verifying the transfer.',
      'اتبع تعليمات الدفع في طلبك. نسجّل الدفعات النقدية بعد التحصيل. للتحويل المصرفي، استخدم بيانات المستفيد المعروضة وأدرج رقم الطلب مرجعاً للحوالة. ارفع الإيصال عبر القناة الخاصة. تبقى الحوالة قيد المراجعة حتى التحقق من استلامها.',
    ),
    t(
      'Open your order to cancel an eligible item before fulfillment. If cancellation is unavailable, send the order number to support. A cancellation request alone does not confirm a refund.',
      'لإلغاء قطعة مؤهلة قبل التجهيز، افتح الطلب واختر الإلغاء. إذا لم يظهر الخيار، أرسل رقم الطلب إلى الدعم. طلب الإلغاء لا يضمن استرداد المبلغ.',
    ),
    t(
      'Select your order and reason under Returns & exchanges. Support reviews eligibility and the item condition. Any approved adjustment is recorded against the order. Check payment history for its status.',
      'اختر الطلب وسبب الإرجاع أو الاستبدال. يراجع فريق الدعم أهلية الطلب وحالة القطعة. تظهر التسويات المعتمدة في تفاصيل الطلب وسجل المدفوعات.',
    ),
    t(
      '021 uses the details you provide for your profile, orders, delivery, support and payment review. Receipts are private. Camera previews and color analysis stay on your device. Manage preferences, export your data or close your account in security settings. Order and accounting records are retained separately.',
      'نستخدم بياناتك لإدارة حسابك وطلباتك والتوصيل والدعم ومراجعة المدفوعات. نحتفظ بالإيصالات بشكل خاص. تتم معاينة الكاميرا وتحليل الألوان على جهازك. من إعدادات الأمان يمكنك إدارة تفضيلاتك وتصدير بياناتك وإغلاق حسابك. نحتفظ بسجلات الطلبات والمحاسبة بشكل منفصل.',
    ),
    t(
      'Cookies keep your session and selected destination. This device can remember language, display and search choices. Sign out on shared devices. Clearing cookies can end guest access to saved orders.',
      'تحفظ ملفات تعريف الارتباط جلستك ووجهة التوصيل. قد يحفظ جهازك تفضيلات اللغة والعرض والبحث. سجّل الخروج على الأجهزة المشتركة. قد يؤدي حذف ملفات تعريف الارتباط إلى فقدان الوصول إلى طلبات الزائر.',
    ),
  ]
  const current = sections.indexOf(path)
  if (current < 0 && path !== 'policies') return
  const title = current < 0 ? t('Privacy & terms', 'الخصوصية والشروط') : labels[current]
  const intro = copy(d, 'policies', lang, '', preview)
  return shell(
    c,
    title,
    '<div class="reading">' +
      (intro ? '<p>' + e(intro) + '</p>' : '') +
      sections
        .map((name, i) =>
          fold(labels[i], '<p>' + e(content[i]) + '</p>' + a(name, labels[i], 'under'), current === i),
        )
        .join('') +
      a('returns', t('Returns & exchanges', 'الإرجاع والاستبدال'), 'linkRow') +
      a('shipping', t('Delivery', 'التوصيل'), 'linkRow') +
      a('account?view=security', t('Account security', 'أمان الحساب'), 'linkRow') +
      a('support', t('Contact support', 'تواصل مع الدعم'), 'linkRow') +
      '</div>',
  )
}
