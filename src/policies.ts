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
    t('Deposits and balances', 'العربون والباقي'),
    t('Payment information', 'معلومات الدفع'),
    t('Order cancellation', 'إلغاء الطلب'),
    t('Returns, exchanges and refunds', 'الإرجاع والاستبدال واسترداد المبلغ'),
    t('Privacy and data protection', 'الخصوصية وحماية البيانات'),
    t('Cookies and device storage', 'ملفات تعريف الارتباط والتخزين على الجهاز'),
  ]
  const content = [
    t(
      'Use your own account and accurate contact details. Keep your password, private keys and recovery codes to yourself. You can manage access from your account.',
      'استعمل حسابك وبيانات تواصل صحيحة. حافظ على سرية كلمة المرور ومفاتيح الدخول ورموز الاسترجاع. تقدر تدير الدخول من حسابك.',
    ),
    t(
      'Display items cannot be purchased. For available items, check the size, currency, delivery fee and total before confirming. Saving a favorite or adding to the bag does not reserve stock.',
      'القطع المعروضة فقط ما تتباعش. للقطع المتاحة، راجع المقاس والعملة والتوصيل والإجمالي قبل التأكيد. الحفظ في المفضلة أو السلة ما يحجزش القطعة.',
    ),
    t(
      `For eligible reservations, allow ${days} supplier days from ${d.cfg.start === 'supplier' ? 'supplier confirmation' : 'payment confirmation'}, plus the delivery estimate for your address. The payment deadline is shown on your order. An expired unpaid hold releases the item.`,
      `للحجوزات المتاحة، مدة التوريد ${days} يوم من ${d.cfg.start === 'supplier' ? 'تأكيد المورّد' : 'تأكيد الدفع'}، ويضاف لها وقت التوصيل لعنوانك. تلقى مهلة الدفع في الطلب. بعد انتهاء مهلة الحجز غير المدفوع ترجع القطعة للمخزون.`,
    ),
    t(
      `When split payment is offered, the deposit is ${rate}% of the reservable merchandise and the remaining ${100 - rate}% is due as shown on the order. Delivery and other charges appear separately. Choose an available payment method for the unpaid balance or pay in full where offered.`,
      `لما يتوفر الدفع على دفعتين، العربون ${rate}% من قيمة القطع المحجوزة والباقي ${100 - rate}% حسب الموعد في طلبك. التوصيل وباقي الرسوم تظهر منفصلة. تقدر تختار وسيلة متاحة للباقي أو تدفع كامل المبلغ لو الخيار متاح.`,
    ),
    t(
      'Use only the methods and instructions on your order. Cash is recorded after collection. For transfers, use the beneficiary shown on the order and include its reference. Upload your receipt privately. The transfer stays under review until verified.',
      'استعمل وسائل وتعليمات الدفع الظاهرة في طلبك بس. الكاش يتسجل بعد التحصيل. للحوالة، استعمل بيانات المستفيد في الطلب وأضف مرجع الطلب. ارفع إيصالك بشكل خاص. الحوالة تبقى تحت المراجعة لين يتم التحقق منها.',
    ),
    t(
      'Open your order to cancel an eligible item before fulfillment. If cancellation is unavailable, send the order number to support. A cancellation request alone does not confirm a refund.',
      'افتح الطلب لإلغاء القطعة المؤهلة قبل التجهيز. لو الإلغاء مش متاح، ابعث رقم الطلب للدعم. طلب الإلغاء وحده ما يأكدش استرداد المبلغ.',
    ),
    t(
      'Select your order and reason under Returns & exchanges. Support reviews eligibility and the item condition. Any approved adjustment is recorded against the order. Check payment history for its status.',
      'اختار الطلب والسبب من الإرجاع والاستبدال. الدعم يراجع الأهلية وحالة القطعة. أي تسوية معتمدة تتسجل على الطلب. راجع حالتها في سجل الدفع.',
    ),
    t(
      '021 uses the details you provide for your profile, orders, delivery, support and payment review. Receipts are private. Camera previews and color analysis stay on your device. Manage preferences, export your data or close your account in security settings. Order and accounting records are retained separately.',
      'نستخدم بياناتك لإدارة حسابك وطلباتك والتوصيل والدعم ومراجعة الدفع. الإيصالات خاصة. معاينة الكاميرا وتحليل الألوان يبقوا على جهازك. تقدر تغيّر تفضيلاتك وتنزّل بياناتك أو تحذف الحساب من إعدادات الأمان. سجلات الطلبات والمحاسبة تبقى محفوظة بشكل منفصل.',
    ),
    t(
      'Cookies keep your session and selected destination. This device can remember language, display and search choices. Sign out on shared devices. Clearing cookies can end guest access to saved orders.',
      'ملفات الارتباط تحفظ الجلسة والوجهة المختارة. الجهاز يقدر يحفظ اللغة وطريقة العرض والبحث. سجّل خروجك من الأجهزة المشتركة. مسح ملفات الارتباط ممكن ينهي وصول الزائر لطلباته.',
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
