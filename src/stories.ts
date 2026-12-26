import { options as paymentOptions } from './payments.ts'
import { policyPage } from './policies.ts'
import { venues, visiblePhoto } from './field.ts'
import { equipmentShelf } from './catalog.ts'
import { copy as content } from './content.ts'
import { galleryActive } from './gallery.ts'
import { launches } from './campaign-data.ts'
import { all, check, own, type Dict } from './model.ts'
import {
  days,
  emailLink,
  icon,
  fold,
  emptyState,
  e,
  field,
  select,
  shell,
  tick,
  img,
  type Ctx,
} from './ui.ts'
import { resolve } from './discovery.ts'
export function stories(c: Ctx, upload: string) {
  const { t, d, u, path, q, a, form, lang, grid, models } = c
  const [page, code] = path.split('/')
  const show = (title: string, body: string) => shell(c, title, body)
  const gallery = galleryActive(d)
  if (d.cfg.authority === 'center') {
    const policy = policyPage(c)
    if (policy) return policy
  }
  const copy: Dict<[string, string, string, string]> = {
    shipping: [
      'Delivery',
      'التوصيل',
      'Select a city on the product page. Compare a single delivery with ready items first. Imports may incur extra charges.',
      'اختر مدينتك لمعرفة مدة التوصيل وتكلفته. قد تُفرض رسوم استيراد على الشحنات الدولية.',
    ],
    policies: [
      'Privacy & terms',
      'الخصوصية والشروط',
      'Use sample details only in preview. Camera images and color analysis stay on your device. Private uploads expire after 30 days. Manage consent in your account.',
      'استخدم بيانات تجريبية في المعاينة. تبقى صور الكاميرا ونتائج تحليل الألوان على جهازك. تُحذف الصور المرفوعة بعد 30 يوماً. يمكنك تعديل موافقتك من حسابك.',
    ],
    story: [
      'A place for caps',
      'عن 021',
      'Start with the crown. Check the curve in profile, then pick the color you keep coming back to. 021 brings those details into one bilingual gallery.',
      'في 021، يمكنك مقارنة شكل القبعة وارتفاعها وانحناء حافتها، ثم اختيار اللون والمقاس المناسبين لك.',
    ],
    care: [
      'Keep the shape',
      'حافظ على الشكل',
      'Brush wool dry. Patch-test cotton under the brim. Avoid heat and never crush a damp crown.',
      'نظّف الصوف بفرشاة ناعمة وجافة. عند تنظيف القطن، اختبر المنظف أسفل الحافة أولاً. تجنّب الحرارة والضغط على القبعة وهي مبللة.',
    ],
    edit: [
      'The 021 Edit',
      'اختيارات 021',
      gallery
        ? 'Explore two AMIRI trucker caps with a white MA monogram on navy or a silver Pegasus on black.'
        : 'A cream crown pairs with a forest green brim that shades your eyes.',
      gallery
        ? 'قبعتان شبكيتان من أميري. شعار MA أبيض على الكحلي أو حصان فضي مجنّح على الأسود.'
        : 'تاج كريمي يعكس الضوء وحافة خضراء تحجب الشمس.',
    ],
  }
  if (copy[page]) {
    const [en, ar, enText, arText] = copy[page]
    const intro = '<p class="intro">' + e(content(d, page, lang, t(enText, arText), c.preview)) + '</p>'
    const help = a('support', icon('help') + t('Get help', 'مركز المساعدة'), 'under')
    const link = (url: string, key: string, text: string) =>
      a(url, icon(key) + text + icon('forward'), 'linkRow')
    const photo =
      d.cfg.authority === 'center' && !gallery
        ? models[0]?.media[0]
        : page === 'story'
          ? '/p/look0.webp'
          : '/p/look1.webp'
    if (page === 'shipping') {
      const routes = all(d.routes).filter((r) => r.active)
      return show(
        t(en, ar),
        (d.cfg.libyaRate
          ? '<p class="intro">' +
            t('Delivery across Libya costs ', 'رسوم التوصيل في جميع أنحاء ليبيا ') +
            c.money(Number(d.cfg.libyaRate), 'LYD') +
            t(
              ' per parcel. Enter your city and neighborhood in the address.',
              ' لكل شحنة. اكتب المدينة والمنطقة في العنوان.',
            ) +
            '</p>'
          : intro) +
          '<p>' +
          t(
            'Delivery times vary by city. For pre-orders, add ' +
              d.cfg.days +
              ' days for sourcing after ' +
              (d.cfg.start === 'supplier' ? 'supplier confirmation' : 'verified payment') +
              '. Choose a single delivery or have available items sent first. Delivery fees apply to each parcel.',
            'تظهر مدة التوصيل للمنتجات الجاهزة حسب مدينتك. للحجوزات، تُضاف ' +
              d.cfg.days +
              ' يوماً للتوريد من تاريخ ' +
              (d.cfg.start === 'supplier' ? 'تأكيد المورّد' : 'تأكيد الدفع') +
              '. يمكنك جمع المنتجات في شحنة واحدة أو شحن الجاهز أولاً مع احتساب رسوم كل شحنة على حدة.',
          ) +
          '</p><p>' +
          t(
            'Cash on delivery depends on your city and carrier. A cash deposit needs a verified collection point or approved courier.',
            'يعتمد الدفع عند الاستلام على المدينة والمندوب. يتطلب العربون النقدي نقطة تحصيل أو مندوباً معتمداً وتأكيد استلام المبلغ.',
          ) +
          '</p>' +
          `<div class="deliveryList">${routes.length ? routes.map((r) => `<div class="between">${icon('location')}<span>${e(c.ar ? r.ar : r.city)}<small>${t('Ready', 'جاهز')} · ${days(c, r.days)}<br>${t('Pre-order', 'بالحجز')} · ${days(c, r.days + Number(d.cfg.days))}${paymentOptions(d, r, 'ready').includes('cod') ? '<br>' + t('Cash on delivery', 'الدفع عند الاستلام') : ''}</small></span>${c.money(r.rate, r.currency)}</div>`).join('') : emptyState('delivery', t('Delivery is unavailable.', 'التوصيل غير متاح حالياً.'))}</div>` +
          help,
      )
    }
    if (page === 'story' || page === 'edit')
      return show(
        t(en, ar),
        `<div class="duo editorial">${photo ? img(photo, t(en, ar), 'portrait', true) : ''}<div>${intro}${page === 'edit' ? grid(gallery ? [d.variants['P75-OS'], d.variants['C5-OS']] : models.slice(0, 2)) : link('collections', 'cap', t('Explore collections', 'اكتشف التشكيلات'))}${help}</div></div>`,
      )
    return show(
      t(en, ar),
      `<div class="reading">${intro}${page === 'care' ? link('equipment', 'box', t('Care, storage and travel', 'العناية والتخزين والسفر')) : link('account?view=security', 'security', t('Privacy settings', 'إعدادات الخصوصية')) + link('shipping', 'delivery', t('Shipping', 'التوصيل')) + link('returns', 'exchange', t('Returns & exchanges', 'الإرجاع والاستبدال'))}${help}</div>`,
    )
  }
  if (page === 'equipment') {
    return show(
      t('Care, travel & storage', 'العناية والسفر والتخزين'),
      equipmentShelf(c) +
        '<h2>' +
        t('Prototype specifications', 'مواصفات النماذج') +
        '</h2>' +
        [
          ['Soft brush · wool', 'فرشة ناعمة للصوف'],
          ['Lint roller · cotton', 'رول تنظيف للقطن'],
          ['Wash cage · washable cotton only', 'حامي غسيل للقطن القابل للغسيل'],
          ['Patch-tested spray · canvas', 'بخاخ للقماش بعد تجربة'],
          ['Shaper · structured crowns', 'حافظ شكل للكاب الثابت'],
          ['Sweat strip · smooth inner bands', 'شريط عرق للبطانة الناعمة'],
          ['Travel shell · 1 fitted or 3 nested soft caps', 'حافظة سفر لكاب ثابت أو 3 لينة'],
          ['Clear / navy stack · 260 × 230 × 165 mm', 'وحدة تخزين شفافة أو كحلي 260 × 230 × 165 مم'],
        ]
          .map(([en, ar]) => '<p>' + t(en, ar) + '</p>')
          .join('') +
        (d.cfg.trained === 'sandbox'
          ? ''
          : t(
              'Prototypes · Restore is closed pending training.',
              'نماذج تجريبية. تتاح خدمة الصيانة بعد اكتمال التدريب.',
            )) +
        (d.cfg.trained === 'sandbox'
          ? form(
              'case',
              field('text', t('Condition', 'الحالة')) +
                upload +
                tick('confirmed', t('Authorize intake', 'موافقة الاستلام'), false, true),
              { kind: 'restore' },
              t('Request assessment', 'اطلب تقييم'),
            )
          : ''),
    )
  }
  if (['support', 'contact', 'returns'].includes(page)) {
    const orders = all(d.orders).filter((x) => x.owner === u),
      order = q.order ? own(d.orders[q.order], u) : null
    const faq = q.ask || '',
      list = select(
        'order',
        t('Order', 'الطلب'),
        { '': '—', ...Object.fromEntries(orders.map((x) => [x.id, x.id])) },
        q.order,
      )
    const returns = page === 'returns',
      contact = page === 'contact'
    const title = returns
      ? t('Returns & exchanges', 'الإرجاع والاستبدال')
      : contact
        ? t('Contact 021', 'تواصل مع 021')
        : t('How can we help?', 'كيف يمكننا مساعدتك؟')
    const methods = [e(content(d, 'contact', lang, '', c.preview)), emailLink(c)]
      .filter(Boolean)
      .join('<br>')
    const terms = !Number(d.cfg.returns)
      ? t(
          'Contact us to check your order’s return eligibility.',
          'تواصل معنا للتحقق من إمكانية إرجاع طلبك.',
        )
      : (d.cfg.authority !== 'center'
          ? t(
              'Preview example only. Final policy is pending. ',
              'شروط تجريبية للمعاينة. السياسة النهائية ما زالت قيد الاعتماد. ',
            )
          : '') +
        t(
          `Keep the box and tags. Request a return within ${d.cfg.returns} days of delivery.`,
          `احتفظ بالعلبة والبطاقات وقدّم طلب الإرجاع خلال ${d.cfg.returns} يوم من الاستلام.`,
        )
    const nav = (url: string, key: string, label: string) =>
      a(url, icon(key) + label + icon('forward'), 'linkRow')
    const answer = order
      ? e(order.id) + ' · ' + e(order.status) + ' · ' + e(order.pay)
      : /deliver|ship|توصيل|شحن/i.test(faq)
        ? t(copy.shipping[2], copy.shipping[3])
        : /return|exchange|رج|بدل/i.test(faq)
          ? terms
          : faq
            ? t('Send us the details below.', 'أرسل تفاصيل طلبك.')
            : ''
    const ask = `<form class="stack">${field('ask', t('Ask about delivery, returns or an order', 'اسأل عن التوصيل أو الإرجاع أو طلبك'), faq)}${orders.length ? list : ''}<button class="btn">${icon('search')}${t('Search help', 'بحث في المساعدة')}</button></form>${answer ? '<p>' + answer + '</p>' : ''}`
    const request = select(
      'request',
      t('How can we help?', 'نوع الطلب'),
      {
        question: t('Question', 'سؤال'),
        payment: t('Payment issue', 'مشكلة في الدفع'),
        order: t('Order issue', 'مشكلة في الطلب'),
        return: t('Return', 'إرجاع'),
        exchange: t('Exchange', 'استبدال'),
        address: t('Address change', 'تعديل عنوان'),
      },
      returns ? 'return' : 'question',
    )
    const reason = select('cause', t('Reason', 'السبب'), {
      '': '—',
      size: t('Fit', 'المقاس'),
      condition: t('Condition', 'الحالة'),
      color: t('Color', 'اللون'),
      delay: t('Delay', 'تأخير'),
      other: t('Other', 'أخرى'),
    })
    const item =
      page === 'support' && q.interest && Object.hasOwn(d.variants, q.interest) && d.variants[q.interest]
    const inquiry =
      item &&
      models.some((v) => v.model === item.model) &&
      (item.publication === 'display' || item.publication === 'published')
        ? t(
            'Please confirm availability and delivery for ',
            'أرغب في معرفة توفر المنتج وموعد توصيله. ',
          ) +
          item.name[c.L] +
          ' · ' +
          item.size +
          ' (' +
          item.id +
          ')' +
          t(
            '. This inquiry does not reserve stock or place an order.',
            '. هذا استفسار فقط ولا يؤكد طلباً أو حجزاً.',
          )
        : faq
    const detail = `<label>${t('Message', 'الرسالة')}<textarea name="text" required rows="4">${e(inquiry)}</textarea></label>`
    const send = form(
      'case',
      request +
        (returns ? list + reason : fold(t('Order details', 'تفاصيل الطلب'), list + reason, !!order)) +
        detail +
        tick(
          'confirmed',
          t('Share this request with 021', 'أوافق على إرسال الطلب إلى 021'),
          false,
          true,
        ),
      { kind: 'support' },
      returns ? t('Submit request', 'أرسل الطلب') : t('Send message', 'أرسل الرسالة'),
    )
    const links =
      nav('orders', 'tracking', t('Track an order', 'تتبّع طلبك')) +
      nav('shipping', 'delivery', t('Shipping', 'التوصيل')) +
      (returns ? '' : nav('returns', 'exchange', t('Returns & exchanges', 'الإرجاع والاستبدال'))) +
      (contact ? '' : nav('contact', 'contact', t('Contact us', 'تواصل معنا')))
    return show(
      title,
      `<div class="duo start helpArea"><div>${methods ? '<p class="intro">' + methods + '</p>' : ''}${returns ? `<ol class="timeline"><li>${terms}</li><li>${t('Choose your order and reason.', 'اختر الطلب والسبب.')}</li><li>${t('Wait for confirmation before sending it back.', 'انتظر التأكيد قبل إرجاع المنتج.')}</li></ol>` : contact ? icon('contact') : ask}${links}</div><div>${contact || returns ? send : fold(t('Send a request', 'أرسل طلباً'), send, !!inquiry)}${contact || returns ? fold(t('Search help', 'بحث في المساعدة'), ask, !!faq) : ''}</div></div>`,
    )
  }
  if (page === 'community' || page === 'spotted') {
    const rows = all(d.rows).filter((r) => r.kind === 'submission' && r.until > Date.now())
    return show(
      t('021 on the streets', '021 في الشارع'),
      `${rows.some((r) => visiblePhoto(d, r)) ? '' : emptyState('camera', t('No community photos yet.', 'لا توجد صور منشورة حالياً.'), a('edit', t('The 021 Edit', 'اختيارات 021'), 'under'))}<div class="grid">${rows
        .filter((r) => visiblePhoto(d, r))
        .map((r) =>
          a(
            'product/' + r.data.sku,
            img('/community/' + r.link, r.data.credit) +
              '<p>' +
              e(
                [
                  r.data.credit,
                  r.data.location,
                  d.variants[r.data.sku].name[c.L],
                  d.variants[r.data.sku].size,
                ].join(' · '),
              ) +
              ' · ' +
              e(r.data.text) +
              '</p>',
          ),
        )
        .join(
          '',
        )}</div><details><summary>${icon('upload')}${t('Share your look', 'شارك إطلالتك')}</summary>${form(
        'case',
        select(
          'sku',
          t('Model and size', 'الموديل والمقاس'),
          Object.fromEntries(
            c.variants.map((v) => [
              v.id,
              [
                v.name[c.L],
                c.color(v.crown),
                v.size === 'OS' ? t('One size', 'مقاس موحّد') : v.size,
              ].join(' · '),
            ]),
          ),
          '',
          '',
          Object.fromEntries(c.variants.map((v) => [v.id, v.media[0]])),
        ) +
          field('credit', t('Public credit', 'الاسم للنشر')) +
          field('location', t('Location', 'المكان')) +
          field('text', t('Tell us about the fit', 'كيف طلع المقاس؟')) +
          upload +
          tick(
            'confirmed',
            t('All subjects consent to private display.', 'الكل موافق على العرض في المعرض الخاص.'),
            false,
            true,
          ),
        { kind: 'submission' },
        t('Submit for moderation', 'إرسال للمراجعة'),
      )}</details>${rows
        .filter((r) => r.owner === u)
        .map((r) => form('remove', '', { key: r.id }, t('Withdraw', 'سحب الصورة'), 'chip'))
        .join('')}`,
    )
  }
  if (
    [
      'drops',
      'hunt',
      'partner',
      'launch',
      'first-drop',
      'city',
      'people',
      'local',
      'journey',
      'access',
      'barber',
      'teaser',
      'streets',
      'battle-week',
      'waitlist',
      'year',
      'winter',
      'summer',
    ].includes(page)
  ) {
    const k = page === 'drops' ? 'drop' : page === 'hunt' ? 'hunt' : 'partner'
    const campaign = all(d.rows).find(
      (r) =>
        r.kind === 'campaign' &&
        r.state === 'approved' &&
        r.data.slug === page &&
        r.at <= Date.now() &&
        (!r.until || r.until > Date.now()),
    )
    const copyLine = launches[page],
      dest: Dict<string> = {
        launch: 'fit',
        'first-drop': 'shop',
        streets: 'community',
        local: 'contact',
        people: 'community',
        journey: 'edit',
        access: 'club',
        barber: 'partner',
        year: 'account',
        summer: 'shop?style=Bucket',
        winter: 'shop?style=Beanie',
        city: 'color',
      }
    const title =
      campaign?.data[lang] ||
      copyLine?.[c.L] ||
      (
        {
          drops: t('Upcoming drops', 'الإصدارات المقبلة'),
          hunt: 'The 021 Hunt',
          teaser: t('Something is coming', 'في حاجة جاية'),
          city: '021 City Series',
          'first-drop': t('The first drop', 'أول إصدار'),
          streets: t('021 on the streets', '021 في الشارع'),
        } as Dict<string>
      )[page] ||
      t('021 is coming', '021 قريباً')
    const date = Number(d.cfg.launch),
      active = date > 0 && date <= Date.now() + (c.p.member ? 21 * 60000 : 0)
    if (code) check(resolve(d, code, k).state === 'approved')
    if (page === 'drops' && !campaign && !date && !code) {
      const published = all(d.rows).filter(
        (r) =>
          r.kind === 'drop' &&
          r.state === 'approved' &&
          r.until > Date.now() &&
          !r.data.invite &&
          (!r.data.member || c.p.member),
      )
      return show(
        title,
        (published.length
          ? published
              .map(
                (r) =>
                  '<section class="release"><h2>' +
                  e(r.data[lang]) +
                  '</h2><p>' +
                  e(r.data.text) +
                  '</p></section>',
              )
              .join('')
          : emptyState(
              'bell',
              t('No upcoming releases announced.', 'لا توجد إصدارات جديدة معلنة حالياً.'),
              a('new', t('New arrivals', 'وصل حديثاً'), 'btn'),
            )) +
          fold(
            t('Invitations & notifications', 'الدعوات والإشعارات'),
            form(
              'access',
              field('code', t('Invitation code', 'رمز الدعوة')),
              { kind: k },
              t('Redeem', 'استخدم الرمز'),
            ) +
              form(
                'waitlist',
                field('email', t('Email', 'البريد الإلكتروني'), '', 'email') +
                  tick('consent', t('Join the waiting list', 'التسجيل في قائمة الانتظار'), false, true),
                {},
                t('Join waiting list', 'سجّل اهتمامك'),
              ),
          ) +
          a('support', t('Contact support', 'تواصل مع الدعم'), 'under'),
      )
    }
    return show(
      title,
      `<div class="duo">${img('/p/' + (copyLine?.[7] || 'look0') + '.webp', t('Private study', 'تجربة خاصة'), 'portrait')}<div><p>${e(campaign?.data.text || copyLine?.[2 + c.L] || '')}</p>${dest[page] && copyLine ? a(dest[page] + (dest[page].includes('?') ? '&' : '?') + 'src=' + page, e(copyLine[4 + c.L]), 'chip') : ''}
${page === 'city' ? '<p>Tripoli · Benghazi · Misrata · Sabha · Zawiya · Derna</p>' : ''}
${date > Date.now() ? '<b data-time="' + date + '"></b>' : ''}
${active ? a('shop?src=' + page, t('Shop drop', 'تسوّق الإصدار'), 'btn') : form('waitlist', field('email', t('Email', 'البريد'), '', 'email') + tick('consent', t('Private waitlist · no outbound messages', 'قائمة خاصة بدون إرسال فعلي'), false, true), {}, t('Join waitlist', 'سجّل اهتمامك'))}
${['hunt', 'partner'].includes(page) ? venues(c, k) : ''}
${['hunt', 'drops', 'partner'].includes(page) ? form('access', field('code', t('Invitation or partner code', 'رمز الدعوة أو الشريك'), code), { kind: k }, t('Redeem', 'استخدم الرمز')) : ''}${a('support', t('Accessible entry through support', 'مشاركة عن طريق الدعم'), 'chip')}</div></div>`,
    )
  }
}
