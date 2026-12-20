import { venues, visiblePhoto } from './field.ts'
import { equipmentShelf } from './catalog.ts'
import { copy as content } from './content.ts'
import { launches } from './campaign-data.ts'
import { all, check, own, type Dict } from './model.ts'
import { e, field, select, shell, tick, img, type Ctx } from './ui.ts'
import { resolve } from './discovery.ts'
export function stories(c: Ctx, upload: string) {
  const { t, d, u, path, q, a, form, lang, grid, models } = c
  const [page, code] = path.split('/')
  const show = (title: string, body: string) => shell(c, title, body)
  const copy: Dict<[string, string, string, string]> = {
    shipping: [
      'Delivery',
      'التوصيل',
      'Select a city on the product page. Compare a single delivery with ready items first. Imports may incur extra charges.',
      'اختار مدينتك وقارن بين شحنة وحدة وشحن الجاهز أولاً. ممكن تدفع رسوم استيراد عند الوصول.',
    ],
    policies: [
      'Privacy & terms',
      'الخصوصية والشروط',
      'Private trial only. Use invented details. Camera and palette stay in your browser. Private uploads expire in 30 days. Withdraw consent in your account.',
      'تجربة خاصة ببيانات وهمية فقط. الكاميرا والألوان على جهازك. الصور تتمسح بعد شهر. تقدر تلغي الموافقة من حسابك.',
    ],
    story: [
      'A place for caps',
      'مكان للكابات',
      'Start with the crown. Check the curve in profile, then pick the color you keep coming back to. 021 brings those details into one bilingual gallery.',
      'ابدأ بارتفاع الكاب، شوف انحناءة الحافة من الجنب واختار اللون اللي ترجع له ديما. في 021 جمعنا التفاصيل هذي في مكان واحد بلغتين.',
    ],
    care: [
      'Keep the shape',
      'حافظ على الشكل',
      'Brush wool dry. Patch-test cotton under the brim. Avoid heat and never crush a damp crown.',
      'نظّف الصوف بفرشة ناعمة وجافة. جرّب على القطن تحت الحافة. ابعده عن السخونة وما تضغطش عليه وهو مبلول.',
    ],
    edit: [
      'The 021 Edit',
      'اختيارات 021',
      'From court to coast. A cream crown catches the light. A forest brim keeps it out of your eyes.',
      'من الملعب للبحر. لون كريمي يعكس الضوء وحافة خضراء تظلّل عيونك.',
    ],
  }
  if (copy[page]) {
    const [en, ar, enText, arText] = copy[page]
    return show(
      t(en, ar),
      '<p>' +
        e(content(d, page, lang, t(enText, arText), c.preview)) +
        '</p>' +
        (page === 'edit'
          ? '<div class="duo">' +
            img('/p/look1.webp', t('Studio portrait', 'صورة تجريبية'), 'portrait') +
            grid([models[1], models[0]]) +
            '</div>'
          : page === 'care'
            ? a('equipment', t('Care, storage and travel', 'العناية والتخزين والسفر'), 'chip')
            : a('support', t('Get help', 'تواصل معانا'), 'chip')),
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
              'نماذج تجريبية · الصيانة مسكّرة لين يكمل التدريب.',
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
    return show(
      t('How can we help?', 'كيف نقدروا نساعدوك؟'),
      '<p>' +
        e(content(d, 'contact', lang, '', c.preview)) +
        '</p>' +
        `<div class="duo start"><div><form class="stack">${field('ask', t('Returns, delivery or order', 'الإرجاع أو التوصيل أو طلبك'), faq)}${list}<button class="btn">${t('Ask', 'اسأل')}</button></form>
<p>${order ? e(order.id) + ' · ' + e(order.status) + ' · ' + e(order.pay) : /deliver|ship|توصيل|شحن/i.test(faq) ? t(copy.shipping[2], copy.shipping[3]) : /return|exchange|رج|بدل/i.test(faq) || page === 'returns' ? d.cfg.returns + t(' trial days after delivery. Keep tags and box for inspection.', ' يوم تجريبي بعد التوصيل. خلّي العلبة والبطاقة للفحص.') : t('Open a ticket for staff review. Changes require confirmation.', 'افتح طلب للفريق. أي تغيير يحتاج موافقة.')}</p></div>
${form('case', select('request', t('Request', 'نوع الطلب'), { question: t('Question', 'سؤال'), return: t('Return', 'إرجاع'), exchange: t('Exchange', 'تبديل'), address: t('Address change', 'تعديل عنوان') }, page === 'returns' ? 'return' : 'question') + list + select('cause', t('Return or exchange reason', 'سبب الإرجاع أو التبديل'), { '': '—', size: t('Fit', 'المقاس'), condition: t('Condition', 'الحالة'), color: t('Color', 'اللون'), delay: t('Delay', 'تأخير'), other: t('Other', 'أخرى') }) + field('text', t('Details', 'التفاصيل'), faq) + tick('confirmed', t('Confirm staff review', 'تأكيد إحالة الطلب للفريق'), false, true), { kind: 'support' }, t('Open ticket', 'افتح طلب'))}</div>`,
    )
  }
  if (page === 'community' || page === 'spotted') {
    const rows = all(d.rows).filter((r) => r.kind === 'submission' && r.until > Date.now())
    return show(
      t('021 on the streets', '021 في الشارع'),
      `<div class="grid">${rows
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
        .join('')}</div><h2>${t('On People', 'على الناس')}</h2>${form(
        'case',
        select(
          'sku',
          t('Model and size', 'الموديل والمقاس'),
          c.variants.map((v) => v.id),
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
      )}${rows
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
          drops: t('Upcoming drops', 'الإصدارات الجاية'),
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
