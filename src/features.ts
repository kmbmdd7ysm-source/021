import { eligibleNotice, renderNotice } from './notices.ts'
import { signIn, securityControls, details, addressForm } from './customer-view.ts'
import { edition } from './gallery.ts'
import { matches, collections, directory, toolbar, styleStrip, labelFor } from './listing.ts'
import { silhouettes } from './silhouette.ts'
import { balances, elect } from './credit.ts'
import { adjustment, chartNotes } from './charts.ts'
import { due } from './service.ts'
import {
  all,
  check,
  day,
  own,
  row,
  shades,
  displayShades,
  stock,
  taxonomy,
  type Dict,
  type Variant,
} from './model.ts'
import {
  fit,
  measure,
  affinity,
  search,
  rank,
  customize,
  share,
  resolve,
  vote,
  issueGift,
  claim,
  access,
} from './discovery.ts'
import { points, tier, add } from './commerce.ts'
import {
  measuring,
  emptyState,
  shell,
  e,
  field,
  select,
  tick,
  fold,
  img,
  icon,
  icons,
  styles,
  type Ctx,
} from './ui.ts'
import { visibleSection } from './ui.ts'
import { outstanding } from './payments.ts'
import { stories } from './stories.ts'
export function extra(c: Ctx) {
  const { t, d, u, path, q, p, form, a, name, grid, models, variants, money, color, lang, state } = c
  const [page, code] = path.split('/'),
    show = (title: string, html: string) => shell(c, title, html)
  if (!code) {
    const flags: Dict<string> = {
      community: 'showCommunity',
      drops: 'showDrops',
      battle: 'showVoting',
      partner: 'showPartners',
      partners: 'showPartners',
      custom: 'showCustom',
      'team-orders': 'showCustom',
      finder: 'showFinder',
      wardrobe: 'showWardrobe',
      gift: 'showGifts',
    }
    if (
      flags[page] &&
      d.cfg[flags[page]] === 'off' &&
      !(page === 'gift' && all(d.orders).some((o) => o.owner === u && o.wrap === 'gift'))
    )
      return show(
        t('Customer care', 'خدمة العملاء'),
        a('support', t('Contact us', 'تواصل معنا'), 'linkRow'),
      )
  }
  const accountsEnabled = d.cfg.authority === 'center' && d.cfg.gallery === edition
  const mine = all(d.rows).filter((r) => r.owner === u)
  const orders = all(d.orders).filter((o) => o.owner === u)
  const passes = mine.filter((r) => r.kind === 'passport'),
    owned = passes.filter((r) => r.state === 'owned')
  const options = (arr: Variant[]) =>
    Object.fromEntries(
      arr.map((v) => [v.id, [v.name[c.L], color(v.crown), labelFor(c, v.size)].join(' · ')]),
    )
  const cNames = Object.fromEntries(Object.keys(shades).map((x) => [x, color(x)]))
  const any = t('Any', 'الكل'),
    choose = t('Choose', 'اختار')
  const styleList = Object.fromEntries(taxonomy.styles.map((x) => [x, t(x, styles[x])]))
  const sel = (k: string, label: string, items: Dict<string>) =>
    select(k, label, { '': any, ...items }, q[k])
  const stylesField = sel('style', t('Style', 'النوع'), styleList)
  const colors = sel('color', t('Color', 'اللون'), cNames)
  const budget = field('budget', t('Budget · LYD', 'الميزانية · د.ل'), q.budget, 'number', 'min="1"')
  const occasion = sel('occasion', t('Occasion', 'المناسبة'), {
    court: t('On court', 'الملعب'),
    travel: t('Travel', 'سفر'),
    daily: t('Everyday', 'يومي'),
  })
  const find = visibleSection(c, 'finder') ? a('finder', t('Ask Finder', 'اسألنا على كاب'), 'chip') : ''
  const browse = a('shop', t('Browse caps', 'تسوّق الكابات'), 'chip')
  const upload =
    field(
      'photo',
      t('Private image · max 2.8 MB', 'صورة خاصة · حد 2.8 ميغا'),
      '',
      'file',
      'accept="image/png,image/webp,image/jpeg"',
    ) +
    tick(
      'rights',
      t(
        'I can share this image for review for 30 days.',
        'نوافق على مراجعة صورتي لمدة 30 يوم وعندي حق استخدامها.',
      ),
    )
  if (
    ['shop', 'new', 'search', 'ready', 'color', 'styles', 'collections', 'brands', 'teams'].includes(
      page,
    )
  ) {
    const title: Dict<string> = {
      shop: t('Shop', 'المتجر'),
      new: t('New Arrivals', 'وصل حديثاً'),
      search: t('Search', 'بحث'),
      ready: t('Ready to ship', 'جاهز للشحن'),
      color: t('Color Room', 'غرفة الألوان'),
      styles: t('By style', 'حسب النوع'),
      collections: t('Collections', 'التشكيلات'),
      brands: t('Brands', 'الماركات'),
      teams: t('Teams', 'الفرق'),
    }
    if (page === 'teams' || page === 'brands') return show(title[page], directory(c, page === 'teams'))
    if (page === 'collections' && !Object.keys(q).length) return show(title[page], collections(c))
    const links =
      page === 'styles'
        ? styleStrip(c, models)
        : page === 'color'
          ? '<div class="colorBar">' +
            Object.keys(displayShades)
              .map((x, i) =>
                models.some((v) => v.crown === x)
                  ? a(
                      'color?crown=' + encodeURIComponent(x),
                      '<i class="sw s' + i + '"></i>' + color(x),
                      q.crown === x ? 'selected' : '',
                    )
                  : '',
              )
              .join('') +
            '</div>'
          : ''
    const results = matches(c, page)
    if (page === 'search' && q.q && p.personal)
      row(
        d,
        'search',
        u,
        { matches: String(results.length), q: q.q.slice(0, 96).replace(/\d{6,}/g, '…') },
        results.length ? 'match' : 'miss',
        Date.now() + 30 * day,
      )
    const offset = Math.max(0, +q.offset || 0)
    const jump = (n: number) =>
      a(
        page + '?' + new URLSearchParams({ ...q, offset: String(n) }),
        n > offset ? t('Next', 'التالي') : t('Previous', 'السابق'),
        'chip',
      )
    return show(
      title[page],
      `${page === 'search' ? `<button class="query" data-open="search">${icon('search')}${e(q.q) || t('Search caps', 'ابحث عن كاب')}${icon('edit')}</button>` : ''}${links}${toolbar(c, page, results.length)}
${results.length ? grid(results.slice(offset, offset + 8)) : emptyState('search', t('No matches. Try a different color or size.', 'ما لقيناش نتيجة. جرّب لون أو مقاس ثاني.'), a('shop', t('Clear filters', 'مسح التصفية'), 'btn'))}
<div class="row pages">${offset ? jump(offset - 8) : ''}${results.length > offset + 8 ? jump(offset + 8) : ''}</div>
${page === 'search' || !results.length ? '<div class="row alternatives">' + find + a('visual', icon('camera') + t('Search by image', 'بحث بصورة'), 'under') + '</div>' : ''}`,
    )
  }
  if (page === 'fit') {
    const matches = variants.filter(
      (v) => fit(v, p.cm, adjustment(p, v)) && (!q.model || q.model === v.model),
    )
    return show(
      t('021 Fit', 'مقاسك مع 021'),
      `<div class="duo start"><div>${measuring(c)}<p>${t('Between sizes? Try both. Trial ranges are estimates.', 'بين مقاسين؟ جرّب الاثنين. الجداول التجريبية تقديرية.')}</p>${form('fit', field('cm', t('Circumference', 'المحيط'), String(p.cm || ''), 'number', 'step=".01" min="1"') + select('unit', t('Unit', 'الوحدة'), ['cm', 'in']) + select('known', t('Or a size you own', 'أو مقاس عندك'), { '': '—', ...options(variants.filter((v) => !!v.chart && v.size !== 'OS')) }) + select('choice', t('Fit preference', 'طريقة اللبس'), { auto: t('Use fit memory', 'حسب تجربتي السابقة'), '0': t('Exact measurement', 'القياس نفسه'), '-1': t('Closer', 'أضيق'), '1': t('Roomier', 'أوسع') }, String(p.fitChoice ?? 'auto')), {}, t('Recommend', 'اعرف مقاسي'))}</div><div>${chartNotes(c, matches)}${p.cm ? '<b>' + p.cm + ' cm</b>' + grid(matches) + a('shop?fit=yes', t('Shop my size', 'تسوّق مقاسي'), 'btn') : ''}</div></div>`,
    )
  }
  if (page === 'compare') {
    const list = p.compare.map((k) => d.variants[k]).filter(Boolean)
    if (!list.length)
      return show(
        t('Compare', 'المقارنة'),
        emptyState(
          'compare',
          t(
            'Choose two or three caps from their product pages.',
            'اختار كابين أو ثلاثة من صفحات المنتجات.',
          ),
          browse,
        ),
      )
    const attrs = [
      ['style', 'Silhouette', 'الشكل'],
      ['fit', 'Fit', 'المقاس'],
      ['height', 'Crown', 'التاج'],
      ['curve', 'Brim', 'الحافة'],
      ['material', 'Fabric', 'الخامة'],
    ]
    return show(
      t('Side by side', 'قارن'),
      `<div data-tools class="row"><button data-view="0" class="chip">${icon('cap')}${t('Front', 'الأمام')}</button><button data-view="1" class="chip">${icon('angles')}${t('Back', 'الخلف')}</button>${browse}</div><div class="comparison">${list.map((v) => '<div>' + img(v.media[0], name(v), 'sync') + '<h3>' + name(v) + '</h3>' + attrs.map(([k, en, ar]) => '<p>' + t(en, ar) + '<br><b>' + labelFor(c, String(v[k as keyof Variant])) + '</b></p>').join('') + money(v.price.LYD) + '<p>' + state(v) + '</p>' + a('product/' + v.id, t('Details', 'التفاصيل')) + form('compare', '', { sku: v.id }, icon('close', t('Remove', 'احذف')), '') + '</div>').join('')}</div><p>${t('Fitted has a fixed circumference. Adjustable and snapback allow fine tuning. Select two or three from product pages.', 'المقاس الثابت ما يتعدّلش. السناب باك يتوسّع ويتضيّق. اختار اثنين أو ثلاثة من صفحة المنتج.')}</p>`,
    )
  }
  if (page === 'studio') {
    const tools = [
      [
        'mirror',
        'mirror',
        'Virtual Mirror',
        'المرآة الافتراضية',
        'Try a shape on camera.',
        'جرّب شكل الكاب بالكاميرا.',
      ],
      [
        'match',
        'match',
        'Style Match',
        'نسّق مع لبستك',
        'Pick shades from an outfit.',
        'اختار الألوان من صورة لبستك.',
      ],
      [
        'stylist',
        'compass',
        'Find your cap',
        'اختار كابك',
        'Start with fit, occasion and budget.',
        'ابدأ بمقاسك والمناسبة والميزانية.',
      ],
      [
        'visual',
        'visual',
        'Visual search',
        'البحث بصورة',
        'Look for a similar cap.',
        'دور على كاب يشبه اللي في الصورة.',
      ],
      [
        'color',
        'palette',
        'Color Room',
        'غرفة الألوان',
        'Explore crown, brim and thread.',
        'اختار ألوان التاج والحافة والتطريز.',
      ],
      [
        'custom',
        'custom',
        'Custom embroidery',
        'تطريز خاص',
        'Preview a name or number.',
        'جرّب اسم أو رقم على الكاب.',
      ],
    ]
    const picture =
      models
        .find((x) => x.media.some((src) => src.includes('look')))
        ?.media.find((src) => src.includes('look')) || models[0]?.media[0]
    return show(
      t('021 Studio', 'استوديو 021'),
      `<div class="duo studio">${picture ? img(picture, t('021 Studio', 'استوديو 021'), 'portrait', true) : ''}<div>${tools
        .filter(([href]) => visibleSection(c, href))
        .map(([href, key, en, ar, desc, arb]) =>
          a(
            href,
            icon(key) +
              '<span>' +
              t(en, ar) +
              '<small>' +
              t(desc, arb) +
              '</small></span>' +
              icon('forward'),
            'linkRow',
          ),
        )
        .join('')}</div></div>`,
    )
  }
  if (['discover', 'favorites', 'account', 'club', 'orders-more'].includes(page)) {
    const link = (href: string, key: string, en: string, ar: string) =>
      visibleSection(c, href) ? a(href, icon(key) + t(en, ar) + icon('forward'), 'accountLink') : ''
    if (page === 'discover') {
      const v = models.find(
        (x) => !x.equipment && stock(x) && !p.passes.includes(x.id) && !p.likes.includes(x.id),
      )
      const undo = mine.some((r) => r.kind === 'taste')
        ? form('taste', '', { act: 'undo' }, icon('returns', t('Undo', 'تراجع')), 'undo')
        : ''
      const picks =
        p.personal && p.likes.length + p.passes.length >= 3
          ? rank(d, p, {})
              .filter((x) => x.id !== v?.id && !p.passes.includes(x.id))
              .slice(0, 4)
          : []
      return show(
        t('Discover your style', 'اكتشف ذوقك'),
        `<div data-tools class="focus">${v ? a('product/' + v.id, img(v.media[0], name(v), 'tryImage', true) + `<h2>${name(v)}</h2><p>${color(v.crown)} · ${labelFor(c, v.style)} · ${money(v.price.LYD)}</p>`) : emptyState('check', t('You’ve seen all the available caps.', 'شفت كل الكابات المتوفرة.'), browse)}
      <div class="swipeActions">${v ? form('taste', '', { sku: v.id, act: 'pass' }, icon('close', t('Skip', 'تخطّي')), 'pass') : ''}${undo}${v ? form('taste', '', { sku: v.id, act: 'save' }, icon('heart', t('Like', 'عجبني')), 'save') : ''}</div>
      ${a('studio', t('021 Studio', 'استوديو 021') + icon('next'), 'under')}</div>
      ${picks.length ? '<h2>' + t('For you', 'اختيارات ليك') + '</h2>' + grid(picks) : ''}
      <div class="row alternatives">${visibleSection(c, 'battle') ? a('battle', icon('compare') + t('Style vote', 'التصويت'), 'under') : ''}${visibleSection(c, 'gift') ? a('advisor', icon('gift') + t('Gift advisor', 'اختار هدية'), 'under') : ''}</div>`,
      )
    }

    const shared = mine
      .filter(
        (r) => ['vote', 'collection', 'year', 'referral'].includes(r.kind) && r.state !== 'revoked',
      )
      .map(
        (r) =>
          a('shared/' + r.link + '?kind=' + r.kind, e(r.kind) + icon('share'), 'chip') +
          form('remove', '', { key: r.id }, t('Revoke', 'إلغاء المشاركة'), 'chip'),
      )
      .join('')
    if (page === 'favorites')
      return show(
        t('Favorites', 'المفضلة'),
        (p.likes.length
          ? grid(p.likes.map((k) => d.variants[k]))
          : emptyState(
              'heart',
              t('Save a cap to find it here.', 'اضغط على القلب باش تلقى الكاب هنا.'),
              browse,
            )) +
          (p.likes.length >= 2 && d.cfg.showVoting !== 'off'
            ? `<details><summary>${icon('share')}${t('Ask your friends', 'اسأل أصحابك')}</summary>${p.likes.length >= 2 ? form('share', '', { kind: 'vote' }, t('Create a 7-day poll', 'تصويت لمدة أسبوع')) : t('Save at least two.', 'احفظ اثنين على الأقل.')}${shared}
</details>`
            : '') +
          (p.likes.length
            ? `<details><summary>${icon('bell')}${t('Price watch', 'مراقبة السعر')}</summary>${form('watch', select('sku', choose, options(variants.filter((v) => p.likes.includes(v.id)))) + select('currency', t('Currency', 'العملة'), ['LYD', 'USD']) + field('value', t('Target', 'الهدف'), '', 'number', 'min="0.001" step="0.001" required') + tick('consent', t('Notify me once', 'نبّهني مرة وحدة'), false, true), {}, t('Watch', 'راقب السعر'))}${mine
                .filter((r) => r.kind === 'watch')
                .map(
                  (r) =>
                    (d.variants[r.data.sku] ? name(d.variants[r.data.sku]) : '') +
                    ' ' +
                    r.state +
                    form('remove', '', { key: r.id }, t('Stop', 'إيقاف'), 'chip'),
                )
                .join('')}</details>`
            : ''),
      )
    const gaps = owned.length
      ? Object.keys(shades).filter((k) => !owned.some((r) => d.variants[r.data.sku]?.crown === k))
      : []
    const levels = ['Member', 'Insider', 'VIP', '021 Black']
    const level = tier(d, u),
      score = points(d, u),
      thresholds = d.cfg.tiers.split(',').map(Number)
    const member = levels[level]
    if (page === 'club') {
      const next = thresholds[level + 1]
      const perks = (i: number) =>
        [
          +d.cfg.points > 0 ? t('Points on delivered caps', 'نقاط على الكابات اللي تستلمها') : '',
          i >= Number(d.cfg.freeShipTier ?? 4)
            ? t('Free shipping on qualifying orders', 'توصيل مجاني للطلبات المؤهلة')
            : '',
          i === 3 && +d.cfg.black > 0
            ? t('Black packaging on eligible orders', 'تغليف بلاك للطلبات المؤهلة')
            : '',
          all(d.rows).some(
            (r) =>
              r.kind === 'drop' &&
              r.state === 'approved' &&
              r.until > Date.now() &&
              r.data.level &&
              +r.data.level <= i,
          )
            ? t('Eligible drop access', 'دخول للإصدارات المؤهلة')
            : '',
        ]
          .filter(Boolean)
          .join(' · ')
      const card = `<div class="membership level${p.member ? level : 0}"><div class="between"><img src="/${p.member && level > 0 ? 'reverse' : 'logo'}.png" alt="021" width="110" height="30"><span class="kicker" dir="ltr">021 CLUB</span></div>
     <div><strong dir="auto">${p.member ? member : t('021 Club', 'نادي 021')}</strong>${p.member ? `<div class="between">${score} ${t('points', 'نقطة')}${next ? '<span dir="ltr">' + levels[level + 1] + ' · ' + next + '</span>' : ''}</div>${next ? `<progress value="${Math.max(0, score - thresholds[level])}" max="${next - thresholds[level]}" aria-label="${levels[level + 1]}"></progress>` : ''}` : ''}</div></div>`
      return show(
        t('021 Club', 'نادي 021'),
        `<div class="duo clubLayout"><div>${card}${balances(c)}</div><div>${p.member ? '' : `<p>${t('Your collection, points and invitations in one place.', 'مجموعتك ونقاطك ودعواتك في مكان واحد.')}</p>${accountsEnabled ? a('account?create=1', t('Create account', 'إنشاء حساب'), 'btn') : form('join', '', {}, d.cfg.authority === 'center' ? t('Join 021 Club', 'انضم لنادي 021') : t('Preview membership', 'جرّب العضوية'))}`}
     ${fold(t('Membership levels', 'مستويات العضوية'), thresholds.map((n, i) => `<div class="between sizeLine"><bdi dir="ltr">${levels[i]}</bdi><span>${n} ${t('points', 'نقطة')}</span></div>${perks(i) ? '<small>' + perks(i) + '</small>' : ''}`).join(''), true)}
     ${owned.length ? link('account?view=collection', 'cap', 'My collection', 'مجموعتي') : ''}${link('drops', 'bell', 'Upcoming drops', 'الإصدارات القادمة')}${link('hunt', 'compass', 'The 021 Hunt', 'تحدّي 021')}
     ${
       p.member
         ? fold(
             t('Invitations & rewards', 'الدعوات والمكافآت'),
             mine
               .filter((r) => r.kind === 'referral')
               .map((r) =>
                 all(d.rows)
                   .filter((x) => x.kind === 'attribution' && x.data.source === r.id && x.data.amount)
                   .map(
                     (x) =>
                       '<p>' +
                       t('Referral credit', 'رصيد الدعوة') +
                       ' · ' +
                       money(Number(x.data.amount), x.data.currency === 'USD' ? 'USD' : 'LYD') +
                       ' · ' +
                       e(x.state) +
                       '</p>',
                   )
                   .join(''),
               )
               .join('') +
               form('share', '', { kind: 'referral' }, t('Create referral', 'رابط دعوة'), 'chip') +
               shared,
           )
         : ''
     }</div></div>`,
      )
    }
    const accounts = mine.filter((r) => r.kind === 'delivery address')
    const saved = accounts
      .map(
        (r) =>
          `<div class="between sizeLine">${icon('location')}${e(r.data.city)} · ${e(r.data.address)}${form('forget-address', '', { key: r.id }, icon('remove', t('Delete', 'حذف')), 'plain')}</div>`,
      )
      .join('')
    const preferences =
      form(
        'settings',
        (accountsEnabled ? details(c) : '') +
          field('address', t('Saved address', 'عنوان محفوظ'), p.address, 'text', '') +
          field('birthday', t('Birthday · optional', 'عيد الميلاد · اختياري'), p.birthday, 'date', '') +
          select(
            'channel',
            t('Preferred channel', 'قناة التحديثات'),
            {
              email: t('Email', 'بريد إلكتروني'),
              sms: t('SMS', 'رسائل قصيرة'),
              whatsapp: t('WhatsApp', 'واتساب'),
            },
            p.channel,
          ) +
          tick('personal', t('Personalize', 'تخصيص'), p.personal) +
          tick('consent', t('Updates', 'التحديثات'), p.consent),
        {},
        t('Save', 'احفظ'),
      ) + form('reset', '', {}, t('Clear preferences', 'مسح التفضيلات'), 'chip')
    const privacy =
      (accountsEnabled ? securityControls(c) : '') +
      a('account/export.json', t('Download my account data', 'تنزيل بيانات حسابي'), 'chip') +
      (p.member
        ? form(
            'backup',
            '<p>' +
              t(
                'This replaces any previous recovery code. Save it offline.',
                'الرمز الجديد يلغي رمز الاسترجاع القديم. احتفظ بيه في مكان آمن.',
              ) +
              '</p>',
            {},
            t('Create recovery code', 'إنشاء رمز استرجاع'),
          )
        : accountsEnabled
          ? a('account?forgot=1', t('Password recovery', 'استرجاع كلمة المرور'), 'chip')
          : form(
              'recover',
              field(
                'access',
                t('One-time recovery code', 'رمز استرجاع لمرة واحدة'),
                '',
                'password',
                'required minlength="48" maxlength="48" autocomplete="off"',
              ),
              {},
              t('Recover and replace key', 'استرجاع وتغيير رمز الدخول'),
            ))
    const collection =
      (passes.length
        ? passes
            .map((r) => {
              const v = d.variants[r.data.sku]
              return fold(
                '#' + r.data.card + ' · ' + e(r.data.edition) + ' · ' + name(v) + ' · ' + r.state,
                a('passport/' + r.link, img('/qr/' + r.link, 'QR'), 'qr') +
                  form(
                    'memory',
                    select('feel', t('Fit', 'الراحة'), {
                      '0': t('Just right', 'مناسب'),
                      '1': t('Tight', 'ضيّق'),
                      '-1': t('Loose', 'واسع'),
                    }),
                    { key: r.id },
                    t('Remember', 'احفظ'),
                  ) +
                  form(
                    'review',
                    field('text', t('Review', 'رأيك')),
                    { key: r.id },
                    t('Submit review', 'إرسال التقييم'),
                  ) +
                  (r.state !== 'returned'
                    ? form(
                        'ownership',
                        '',
                        { key: r.id },
                        t('Change ownership', 'تعديل الملكية'),
                        'chip',
                      )
                    : ''),
              )
            })
            .join('')
        : emptyState('cap', t('Your collection is empty.', 'مجموعتك ما زالت فاضية.'), browse)) +
      (gaps.length
        ? '<p>' + t('Missing colors', 'الألوان الناقصة') + ' · ' + gaps.map(color).join(' / ') + '</p>'
        : '') +
      (owned.length
        ? ['collection', 'year']
            .map((kind) =>
              form(
                'share',
                owned.map((r) => tick('item' + r.id, name(d.variants[r.data.sku]), true)).join(''),
                { kind },
                kind === 'year'
                  ? t('Share Year in Style', 'شارك ملخّص السنة')
                  : t('Share collection', 'شارك المجموعة'),
              ),
            )
            .join('')
        : '') +
      shared
    const requests = mine
      .filter((r) =>
        ['finder', 'custom', 'team', 'support', 'reminder', 'waitlist', 'exchange', 'restore'].includes(
          r.kind,
        ),
      )
      .map((r) =>
        fold(
          e(r.kind) + ' · ' + r.state,
          e(r.data.text || '') +
            ' ' +
            e(r.data.response || '') +
            (r.kind === 'restore' && r.data.custody
              ? '<ol>' +
                JSON.parse(r.data.custody)
                  .map(
                    (x: { at: number; stage: string; reference: string }) =>
                      '<li>' +
                      e(
                        new Date(x.at).toLocaleDateString(lang) + ' · ' + x.stage + ' · ' + x.reference,
                      ) +
                      '</li>',
                  )
                  .join('') +
                '</ol>'
              : '') +
            (r.state === 'quoted' ? a('quote/' + r.link, t('Review quote', 'راجع العرض'), 'btn') : '') +
            (['approved', 'deposit'].includes(r.state) && r.data.amount
              ? form(
                  'payquote',
                  tick('confirmed', t('Confirm preview payment', 'تأكيد دفع تجريبي'), false, true),
                  { key: r.id, version: r.data.version },
                  t('Pay ', 'ادفع ') + money(due(r)),
                )
              : '') +
            (r.data.invoice
              ? '<p>' +
                e(r.data.invoice) +
                ' · ' +
                money(+r.data.paid) +
                '</p><button data-print>' +
                t('Print invoice', 'طباعة الفاتورة') +
                '</button>'
              : '') +
            (r.state === 'proof'
              ? d.rows[r.data.proof]
                ? img('/private/' + r.data.proof, t('Supplier proof', 'عيّنة المورّد'), 'focus') +
                  form(
                    'approve',
                    tick('confirmed', t('Approve this proof', 'نعتمد العيّنة هذي'), false, true),
                    { key: r.id, version: r.data.version },
                    t('Approve proof', 'موافقة'),
                  )
                : t('Proof expired. Contact service.', 'انتهت العيّنة، تواصل معانا.')
              : ''),
        ),
      )
      .join('')
    const recs =
      p.personal && (p.likes.length || p.cm || p.recent.length || p.passes.length)
        ? '<h2>' +
          t('For you', 'اختيارات ليك') +
          '</h2>' +
          grid(rank(d, p, {})) +
          fold(
            t('Your restocks and drops', 'توفّر مقاسك والإصدارات'),
            mine
              .filter((x) => x.kind === 'reminder' && d.variants[x.data.sku])
              .map((x) =>
                a(
                  'product/' + x.data.sku,
                  name(d.variants[x.data.sku]) + ' · ' + state(d.variants[x.data.sku]),
                  'chip',
                ),
              )
              .join('') +
              all(d.rows)
                .filter(
                  (r) =>
                    r.kind === 'drop' &&
                    r.state === 'approved' &&
                    r.until > Date.now() &&
                    !r.data.invite &&
                    (!r.data.member || p.member),
                )
                .map((r) => a('drops', e(r.data[c.lang]), 'chip'))
                .join('') +
              a('drops', t('All upcoming', 'كل الإصدارات'), 'chip'),
          ) +
          (p.recent.length
            ? '<h2>' +
              t('Recently viewed', 'شفتها مؤخراً') +
              '</h2>' +
              grid(p.recent.map((k) => d.variants[k]))
            : '')
        : ''
    const pages: Dict<[string, string]> = {
      addresses: [
        t('Saved addresses', 'عناويني'),
        (accountsEnabled && p.member ? addressForm(c) : '') +
          saved +
          (p.address ? '<p>' + e(p.address) + '</p>' : '') ||
          emptyState(
            'location',
            t('No saved addresses yet.', 'ما عندكش عناوين محفوظة.'),
            a('account?view=settings', t('Manage details', 'إدارة بياناتي'), 'under'),
          ),
      ],
      settings: [t('Profile & preferences', 'بياناتي وتفضيلاتي'), preferences],
      security: [
        t('Privacy & security', 'الخصوصية والأمان'),
        privacy +
          (accountsEnabled ? a('policies', t('Privacy & terms', 'الخصوصية والشروط'), 'linkRow') : ''),
      ],
      requests: [
        t('Service requests', 'طلبات الخدمة'),
        (accountsEnabled
          ? all(d.jobs)
              .filter(
                (x) =>
                  x.owner === u &&
                  ['notice', 'price', 'restock'].includes(x.kind) &&
                  eligibleNotice(d, x) &&
                  !['suppressed', 'cancelled'].includes(x.state),
              )
              .sort((a, b) => b.at - a.at)
              .slice(0, 25)
              .map((x) => '<p>' + e(renderNotice(d, x, 'email', lang)) + '</p>')
              .join('')
          : '') + requests ||
          emptyState(
            'contact',
            t('No open requests.', 'ما عندكش طلبات خدمة.'),
            a('support', t('Get help', 'اطلب مساعدة'), 'under'),
          ),
      ],
      collection: [t('My collection', 'مجموعتي'), collection],
      personal: [
        t('Your style', 'ذوقك'),
        recs ||
          emptyState(
            'heart',
            t(
              'Save the caps you like to shape your selection.',
              'احفظ الكابات اللي تعجبك باش نختارولك منها.',
            ),
            a('discover', t('Discover', 'اكتشف'), 'btn'),
          ),
      ],
    }
    const view = page === 'orders-more' ? 'requests' : q.view
    if (accountsEnabled && !p.member && ['settings', 'addresses'].includes(view))
      return show(t('My 021', 'حسابي في 021'), signIn(c))
    if (Object.hasOwn(pages, view)) {
      const [title, content] = pages[view]
      return show(
        title,
        `<div class="accountView">${a('account', icon('prev') + t('My 021', 'حسابي'), 'under')}${content}</div>`,
      )
    }
    const title = (en: string, ar: string) => '<h2 class="kicker">' + t(en, ar) + '</h2>'
    const auth = p.member
      ? `<div class="memberIntro">${icon('club')}<strong dir="ltr">${member}</strong><span>${score} ${t('points', 'نقطة')}</span></div>${balances(c)}`
      : accountsEnabled
        ? signIn(c)
        : `<div class="guestIntro">${fold(t('Sign in', 'تسجيل الدخول'), form('login', field('access', t('Access code', 'رمز الدخول'), '', 'password', 'required autocomplete="current-password"'), {}, t('Sign in', 'دخول')))}${link('club', 'account', 'Create account', 'إنشاء حساب')}</div>`
    const payments = link('payments', 'wallet', 'My payments', 'مدفوعاتي')
    if (!p.member)
      return show(
        t('My 021', 'حسابي في 021'),
        `<div class="guestHome">${auth}${link('orders', 'tracking', 'Track an order', 'تتبّع طلبك')}${payments}${accountsEnabled ? link('account?view=requests', 'contact', 'Service requests', 'طلبات الخدمة') : ''}${link('favorites', 'heart', 'Favorites on this device', 'المفضلة على جهازك')}${link('support', 'help', 'Help', 'المساعدة')}</div>`,
      )
    const active = orders
      .filter(
        (o) =>
          !['expired', 'cancelled'].includes(o.status) &&
          (o.status !== 'complete' || outstanding(o) > 0),
      )
      .sort((a, b) => b.at - a.at)
    const nextOrder = active
      .slice(0, 2)
      .map((o) =>
        a(
          'order/' + o.id,
          `<bdi>${e(o.id)}</bdi><small>${outstanding(o) ? t('Balance ', 'الباقي ') + money(outstanding(o), o.currency) : t('Track delivery', 'تتبّع الشحنة')}</small>`,
          'between activeOrder',
        ),
      )
      .join('')
    return show(
      t('My 021', 'حسابي في 021'),
      `<div class="accountLayout"><div>${auth}
    ${title('Shopping', 'التسوّق')}${nextOrder}${link('orders', 'tracking', p.member ? 'My orders' : 'Track an order', p.member ? 'طلباتي' : 'تتبّع طلبك')}${payments}${link('favorites', 'heart', 'Favorites', 'المفضلة')}${link('returns', 'returns', 'Returns & exchanges', 'الإرجاع والاستبدال')}${link('account?view=addresses', 'location', 'Saved addresses', 'عناويني')}
    ${title('Personal', 'اختياراتي')}${link('fit', 'fit', 'My size', 'مقاسي')}${owned.length ? link('account?view=collection', 'cap', 'My collection', 'مجموعتي') : ''}${link('wardrobe', 'match', 'Wardrobe', 'خزانتي')}${link('account?view=personal', 'palette', 'My style & recent views', 'ذوقي وآخر مشاهداتي')}</div>
    <div>${title('Membership', 'العضوية')}${link('club', 'club', '021 Club', 'نادي 021')}${p.member ? link('club', 'rewards', 'Rewards & invitations', 'المكافآت والدعوات') : ''}${link('drops', 'bell', 'Upcoming drops', 'الإصدارات القادمة')}
    ${title('Settings', 'الإعدادات')}${link('account?view=settings', 'settings', 'Details & notifications', 'بياناتي والإشعارات')}${link('account?view=security', 'security', 'Privacy & security', 'الخصوصية والأمان')}<a href="/${c.ar ? 'en' : 'ar'}/account" class="accountLink">${icon('language')}${t('العربية', 'English')}${icon('forward')}</a>
    ${link('account?view=requests', 'contact', 'Service requests', 'طلبات الخدمة')}${link('support', 'help', 'Help', 'المساعدة')}${p.member ? form('logout', '', {}, icon('returns') + t('Sign out', 'تسجيل الخروج'), 'under') : ''}</div></div>`,
    )
  }
  if (page === 'shared' || page === 'battle') {
    const kind = page === 'battle' ? 'battle' : q.kind
    check(['battle', 'vote', 'collection', 'year', 'referral'].includes(kind))
    const r =
      page === 'battle'
        ? all(d.rows).find(
            (x) =>
              x.kind === 'battle' &&
              x.state === 'approved' &&
              x.at <= Date.now() &&
              x.until > Date.now(),
          )
        : resolve(d, code, kind)
    if (!r) return show(t('Style Battle', 'تحدي الستايل'), t('Voting is closed.', 'التصويت مسكّر.'))
    const items = r.data.skus
      .split(',')
      .map((x) => d.variants[x])
      .filter(Boolean)
    const voted = all(d.rows).some((x) => x.kind === 'ballot' && x.data.poll === r.id && x.owner === u)
    return show(
      kind === 'year'
        ? t('Year in Style', 'سنتك مع 021')
        : kind === 'battle'
          ? 'Style Battle'
          : t('Shared selection', 'اختيارات مشتركة'),
      (kind === 'referral'
        ? r.owner !== u
          ? form('refer', '', { code }, t('Accept referral', 'قبول الدعوة'))
          : t('Copy this private URL.', 'انسخ الرابط الخاص.')
        : `${kind === 'year' && items.length ? '<h3>' + t('First cap', 'أول كاب') + ' · ' + name(items[0]) + '</h3><p>' + t('Caps this year', 'كابات السنة') + ' · ' + items.length + '</p>' : ''}<p>${items.length} · ${items.map((x) => [name(x), color(x.crown), e(x.team)].join(' ')).join(' / ')}</p><div class="grid">${items.map((v) => '<div>' + c.card(v) + (['vote', 'battle'].includes(kind) ? '<strong>' + all(d.rows).filter((x) => x.data.poll === r.id && x.data.sku === v.id).length + '</strong> ' + (!voted && r.owner !== u ? form('vote', '', { code: r.link, sku: v.id, kind }, t('Vote', 'صوّت'), 'chip') : '') : '') + '</div>').join('')}</div>`) +
        (kind === 'vote' ? '<div data-tools data-poll></div>' : ''),
    )
  }
  if (page === 'passport') {
    const r = resolve(d, code, 'passport'),
      v = d.variants[r.data.sku],
      o = d.orders[r.data.order]
    return show(
      '021 Passport',
      '#' +
        r.data.card +
        ' · ' +
        e(r.data.edition) +
        ' · ' +
        new Date(r.at).toLocaleDateString(lang) +
        '<p>' +
        e(v.care[c.L]) +
        '</p>' +
        t('A QR alone cannot establish authenticity.', 'الرمز بروحه ما يثبتش الأصالة.') +
        grid([v]) +
        a('club', '021 Club', 'chip') +
        (r.owner === u
          ? '<p>' +
            t('Batch', 'الدفعة') +
            ' ' +
            e(r.data.batch || v.batch) +
            ' · ' +
            e(r.data.chart || v.chart) +
            '</p><ol>' +
            o.parcels[o.lines.find((l) => l.sku === v.id)!.parcel].history
              .map(
                (h) =>
                  '<li>' +
                  new Date(h.at).toLocaleDateString(lang) +
                  ' · ' +
                  e(
                    c.ar
                      ? (
                          {
                            received: 'الاستلام',
                            paid: 'الدفع',
                            deposit: 'العربون',
                            cod: 'عند الاستلام',
                            supplier: 'المورّد',
                            warehouse: 'المخزن',
                            inbound: 'الشحن',
                            arrived: 'الوصول',
                            packing: 'التجهيز',
                            courier: 'المندوب',
                            delivered: 'التسليم',
                            delay: 'تأخير',
                          } as Dict<string>
                        )[h.stage] || h.stage
                      : h.stage,
                  ) +
                  '</li>',
              )
              .join('') +
            '</ol>' +
            a('order/' + o.id, t('Receipt and reorder', 'الإيصال وإعادة الطلب'), 'btn') +
            a('returns?order=' + o.id, t('Exchange', 'تبديل'), 'chip') +
            a('account', t('Collection', 'مجموعتي'), 'chip')
          : ''),
    )
  }
  if (page === 'gift') {
    const eligible = orders.filter(
      (o) =>
        o.wrap === 'gift' &&
        o.pay === 'paid' &&
        o.status === 'confirmed' &&
        !mine.some(
          (r) =>
            r.kind === 'gift' &&
            r.data.order === o.id &&
            (r.state !== 'waiting' || r.until > Date.now()),
        ),
    )
    if (code) {
      const r = resolve(d, code, 'gift'),
        v = d.variants[r.data.sku]
      return show(
        t('A gift for you', 'هدية ليك'),
        '<p>' +
          e(r.data.message) +
          '</p>' +
          img(v.media[0], name(v), 'focus') +
          (r.state === 'waiting'
            ? form(
                'claim',
                select(
                  'sku',
                  choose,
                  options(
                    variants.filter(
                      (x) =>
                        x.model === v.model &&
                        x.mode === 'ready' &&
                        x.price[d.orders[r.data.order].currency] ===
                          d.orders[r.data.order].lines[0].price &&
                        (x.available > 0 || x === v),
                    ),
                  ),
                ) +
                  select(
                    'city',
                    t('City', 'المدينة'),
                    all(d.routes)
                      .filter((x) => x.active && x.currency === d.orders[r.data.order].currency)
                      .map((x) => x.city),
                  ) +
                  field('address', t('Your private address', 'عنوانك الخاص')) +
                  field('phone', t('Phone', 'الهاتف')),
                { code },
                t('Accept gift', 'قبول الهدية'),
              )
            : e(r.state)),
      )
    }
    const gifts = variants.filter((v) => v.mode === 'ready' && stock(v) > 0 && !v.equipment)
    const item = gifts.find((v) => v.id === p.bag[0]?.sku) || gifts[0]
    const group = gifts.filter((v, i) => gifts.findIndex((x) => x.model === v.model) === i)
    const catalog = gifts.map((v) => ({
      id: v.id,
      model: v.model,
      label: v.name[c.L] + ' · ' + color(v.crown),
      size: labelFor(c, v.size),
      src: v.media[0],
    }))
    const packed = d.cfg.authority !== 'center'
    const guide =
      item && +d.cfg.gift > 0
        ? `<div class="duo start giftGuide" data-gift-options="${e(JSON.stringify(catalog))}"><div class="giftImages">${img(item.media[0], name(item), 'giftCap', true)}${packed ? img('/pack/gift.png', t('Gift packaging', 'تغليف الهدية'), 'giftPack') : ''}</div>${form(
            'gift-bag',
            select(
              'model',
              t('1 · Choose a cap', '1 · اختار الكاب'),
              Object.fromEntries(group.map((v) => [v.model, v.name[c.L] + ' · ' + color(v.crown)])),
              item.model,
              '',
              Object.fromEntries(group.map((v) => [v.model, v.media[0]])),
            ) +
              select(
                'wrap',
                t('2 · Packaging', '2 · التغليف'),
                { gift: t('Gift box', 'علبة هدية'), standard: t('Standard box', 'علبة عادية') },
                'gift',
              ) +
              field(
                'message',
                t('3 · Gift message', '3 · رسالة الهدية'),
                '',
                'text',
                'maxlength="200"',
              ) +
              select(
                'sku',
                t('4 · Recipient size', '4 · مقاس المستلم'),
                Object.fromEntries(gifts.map((v) => [v.id, v.name[c.L] + ' · ' + labelFor(c, v.size)])),
                item.id,
              ) +
              `<p data-gift-delivery>${t('After full payment, send a private link valid for 14 days. The recipient confirms size, address and delivery before dispatch.', 'بعد الدفع بالكامل، ابعث رابط خاص صالح لأسبوعين. المستلم يأكد المقاس والعنوان والتوصيل قبل الشحن.')}</p><p data-standard-delivery hidden>${t('Confirm the size now and enter the delivery address at checkout.', 'أكد المقاس توا وحدد عنوان التوصيل وقت الطلب.')}</p>` +
              (p.bag.length
                ? tick('save', t('Save other bag items for later', 'احفظ القطع الثانية لبعدين'), true)
                : '') +
              `<div class="giftReview"><b>${t('5 · Review your gift', '5 · راجع هديتك')}</b><p data-review-item></p><small data-review-message></small><small>${t('Packaging and delivery are calculated at checkout.', 'نحسبوا التغليف والتوصيل عند مراجعة الطلب.')}</small></div>`,
            {},
            t('Review at checkout', 'راجع الطلب'),
          )}</div>`
        : browse
    return show(
      t('Gifts', 'الهدايا'),
      guide +
        a('advisor', icon('gift') + t('Help me choose', 'ساعدني نختار'), 'under') +
        eligible
          .map((o) =>
            form(
              'gift',
              field(
                'message',
                t('Gift message', 'رسالة الهدية'),
                p.giftDraft?.sku === o.lines[0].sku ? p.giftDraft.message : '',
              ),
              { order: o.id },
              o.id,
            ),
          )
          .join('') +
        mine
          .filter((r) => r.kind === 'gift')
          .map((r) => {
            const o = d.orders[r.data.order]
            if (o.status === 'cancelled')
              return '<p>' + e(o.id) + ' · ' + t('Cancelled', 'ملغي') + '</p>'
            if (r.state === 'shipping review') {
              const n = Number(r.data.delta)
              return (
                '<p>' +
                e(o.id) +
                ' · ' +
                t('Delivery difference', 'فرق التوصيل') +
                ' ' +
                money(n, o.currency) +
                '</p>' +
                form(
                  'gift-difference',
                  tick('confirmed', t('Confirm preview', 'تأكيد التجربة'), false, true),
                  { key: r.id, amount: r.data.delta },
                  n > 0 ? t('Pay difference', 'ادفع الفرق') : t('Accept refund', 'قبول الاسترجاع'),
                ) +
                a('order/' + o.id, t('View or cancel', 'عرض الطلب أو إلغاؤه'), 'chip')
              )
            }
            if (r.until <= Date.now())
              return '<p>' + e(o.id) + ' · ' + t('Expired', 'انتهت الصلاحية') + '</p>'
            return a('gift/' + r.link, e(r.state) + icon('share'), 'chip')
          })
          .join(''),
    )
  }
  if (page === 'mirror') {
    const v = code ? d.variants[code] : models.find((x) => !x.equipment)
    const options = v && silhouettes(c, 'cap', v)
    if (!v || !options)
      return show(t('Virtual Mirror', 'المرآة الافتراضية'), a('shop', t('Choose a cap', 'اختار كاب')))
    return show(
      t('Virtual Mirror', 'المرآة الافتراضية'),
      `<div data-mirror class="duo"><div><video hidden playsinline muted></video><canvas width="640" height="480" hidden></canvas>${img(v.media[0], v.name[c.L], 'portrait example')}</div><div class="stack"><p>${t('A visual preview, not a size measurement. The camera stays on your device until you share.', 'المعاينة للشكل فقط. صورك تبقى على جهازك لين تختار تشاركها.')}</p>${options}<button class="btn" data-start>${icon('camera')}${t('Start camera', 'شغّل الكاميرا')}</button>${fold(t('Adjust fit', 'ضبط المحاذاة'), field('width', t('Width', 'العرض'), '112', 'range', 'min="80" max="145"') + field('height', t('Hair and glasses clearance', 'مسافة للشعر والنظارات'), '0', 'range', 'min="-15" max="30"'))}<p role="status" id="cameraState"></p><div hidden id="capture"><button data-stop>${t('Stop', 'وقّف')}</button><button data-snap disabled>${icon('camera')}${t('Capture', 'صوّر')}</button><button data-share disabled>${icon('share')}${t('Share latest', 'شارك الأخيرة')}</button></div><button data-clear hidden>${icon('remove')}${t('Delete captures', 'امسح الصور')}</button><div class="comparison" id="shots"></div>${a('compare', t('Compare stills', 'قارن الصور'), 'chip')}</div></div>`,
    )
  }
  if (['match', 'visual', 'wardrobe', 'stylist', 'advisor', 'finder'].includes(page)) {
    const title: Dict<string> = {
      match: t('Style Match', 'نسّق مع لبستك'),
      visual: t('Visual search', 'بحث بالصورة'),
      wardrobe: t('Wardrobe', 'خزانتي'),
      stylist: t('Find your cap', 'اختار كابك'),
      advisor: t('Gift advisor', 'مستشار الهدايا'),
      finder: t('Special requests', 'طلب خاص'),
    }
    const pool =
      page === 'finder'
        ? search(d, p, { ...q, crown: q.color }).filter(stock)
        : rank(d, p, q, page === 'stylist')
    const image = ['match', 'visual', 'wardrobe'].includes(page)
      ? `<div data-tools class="stack"><p>${page === 'visual' ? t('Upload a cap photo. Frame the cap to find similar shapes and colors.', 'ارفع صورة كاب وحدده باش ندوّروا على أشكال وألوان قريبة.') : page === 'match' ? t('Choose an outfit or sneakers. Sample a color to coordinate your cap.', 'اختار صورة لبستك أو حذائك وحدّد لون باش ننسقوا معاه الكاب.') : t('Choose a photo and select the color to save.', 'اختار صورة وحدد اللون اللي تبي تحفظه.')} <small>${t('Processed on this device.', 'التحليل على جهازك.')}</small></p>${field('local', page === 'match' ? t('Outfit photo', 'صورة اللبسة') : page === 'visual' ? t('Cap photo', 'صورة الكاب') : t('Add a photo', 'أضف صورة'), '', 'file', 'accept="image/png,image/jpeg,image/webp"')}<canvas width="500" height="300" hidden></canvas><output id="palette"></output><div id="likely" aria-live="polite" data-catalog="${e(JSON.stringify(models.filter(stock).map((v) => ({ src: v.media[0], views: v.media.slice(0, 2), name: v.name[c.L], href: c.url('product/' + v.id) }))))}"></div></div>`
      : ''
    const fields =
      colors +
      stylesField +
      occasion +
      (page === 'match'
        ? sel('look', t('Outfit style · check the suggestion', 'ستايل اللبسة · راجع الاقتراح'), {
            tonal: t('Tonal', 'درجات متقاربة'),
            contrast: t('Color contrast', 'ألوان متباينة'),
            pattern: t('Busy print', 'نقشة واضحة'),
          })
        : '') +
      budget +
      (page === 'advisor'
        ? sel('age', t('Age group', 'الفئة العمرية'), {
            child: t('Child', 'طفل'),
            teen: t('Teen · adjustable preferred', 'مراهق · يفضّل قابل للتعديل'),
            adult: t('Adult', 'بالغ'),
          }) + sel('team', t('Team', 'الفريق'), Object.fromEntries(taxonomy.teams.map((x) => [x, x])))
        : '') +
      (page === 'finder' ? field('q', t('Model or search', 'الموديل أو الوصف'), q.q, 'search', '') : '')
    const explain = (v: Variant) => {
      const reason = [
        v.crown === q.color ? t('Matches your main color', 'نفس اللون اللي اخترته') : '',
        v.thread === q.color || v.brim === q.color
          ? t('An accent picks up your color', 'تفصيلة بنفس اللون')
          : '',
        q.look === 'tonal' && v.brim === v.crown
          ? t('One color from crown to brim', 'لون واحد للتاج والحافة')
          : '',
        q.look === 'pattern' && v.thread === v.crown
          ? t('Tonal stitching balances a print', 'خيط بنفس اللون يوازن النقشة')
          : '',
        q.look === 'contrast' && v.thread !== v.crown
          ? t('Contrast stitching echoes the outfit', 'التطريز يكرر تباين الألوان')
          : '',
        affinity(d, p, v) > 0.3 ? t('Similar to your saved caps', 'يشبه الكابات اللي حفظتها') : '',
        p.cm ? t('Within your saved fit range', 'ضمن مقاسك المحفوظ') : '',
        q.occasion === 'travel' && v.closure === 'Adjustable'
          ? t('Adjustable for travel', 'سهل التعديل للسفر')
          : '',
        q.occasion === 'daily' && v.material === 'Cotton'
          ? t('Everyday cotton', 'قطن للاستعمال اليومي')
          : '',
        q.occasion === 'court' && v.height === 'High'
          ? t('High court profile', 'ستايل ملعب بتاج مرتفع')
          : '',
        p.personal && p.likes.some((k) => d.variants[k].style === v.style)
          ? t('A shape you saved', 'نفس شكل اختياراتك')
          : '',
      ].filter(Boolean)
      return reason.join(' · ') || t('Available within the selected filters', 'متوفر حسب اختياراتك')
    }
    const results =
      page === 'visual' && q.color
        ? [true, false]
            .map((match) => {
              const list = pool.filter((v) => (v.crown === q.color) === match)
              return list.length
                ? '<h3>' +
                    (match
                      ? t('Possible matches by color', 'نتائج محتملة حسب اللون')
                      : t('Similar', 'كابات مشابهة')) +
                    '</h3>' +
                    grid(list)
                : ''
            })
            .join('')
        : !pool.length
          ? emptyState('search', t('No matching caps.', 'ما فيش كابات مطابقة.'), browse)
          : '<div class="grid suggestions">' +
            pool
              .map(
                (v) =>
                  '<div>' +
                  c.card(v) +
                  fold(
                    t('Why this cap?', 'ليش الكاب هذا؟'),
                    [e(v.fit), labelFor(c, v.material), explain(v)].join(' · '),
                  ) +
                  '</div>',
              )
              .join('') +
            '</div>'
    const controls =
      page === 'finder'
        ? field('q', t('Model or description', 'الموديل أو الوصف'), q.q, 'search', '') +
          fold(
            t('More details', 'تفاصيل إضافية'),
            fields.replace(field('q', t('Model or search', 'الموديل أو الوصف'), q.q, 'search', ''), ''),
          )
        : image
          ? fold(t('Refine suggestions', 'تعديل الاختيارات'), fields, !!q.color)
          : fields
    if (page === 'finder') {
      const request = form(
        'case',
        field('text', t('Cap, model and size', 'الكاب والموديل والمقاس'), q.q || '') +
          field(
            'url',
            t('Product link (optional)', 'رابط المنتج (اختياري)'),
            '',
            'url',
            'placeholder="https://"',
          ) +
          fold(t('Attach a reference photo', 'أرفق صورة مرجعية'), upload),
        { kind: 'finder' },
        t('Request sourcing', 'اطلب توفير الكاب'),
      )
      return show(
        title[page],
        `<div class="duo start matching"><div><p>${t('Looking for a cap outside the catalog? Share a reference for a sourcing quote.', 'تدوّر على كاب مش موجود؟ ابعث رابط أو صورة باش نراجعوا توفره وسعره.')}</p>${request}</div><div>${fold(t('Check the catalog first', 'دوّر في المتجر'), `<form class="stack">${controls}<button class="btn">${t('Search', 'بحث')}</button></form>`, true)}${q.q ? results : ''}</div></div>`,
      )
    }
    if (page === 'wardrobe') {
      const records = mine.filter((r) => r.kind === 'wardrobe' && r.until > Date.now())
      const gallery = records
        .map(
          (r) =>
            `<article><i class="tone s${Object.keys(shades).indexOf(r.data.shade)}"></i><h3>${e(r.data.text)}</h3>${color(r.data.shade)}${a('match?color=' + encodeURIComponent(r.data.shade), t('Match this item', 'نسّق مع القطعة'), 'linkRow')}${form('remove', '', { key: r.id }, icon('remove', t('Remove', 'احذف')), 'plain')}</article>`,
        )
        .join('')
      const picks = models
        .filter(
          (v) => stock(v) && records.some((r) => [v.crown, v.brim, v.thread].includes(r.data.shade)),
        )
        .slice(0, 4)
      const save = form(
        'wardrobe',
        field('text', t('Item', 'القطعة')) +
          select('shade', choose, cNames, q.color) +
          tick('consent', t('Save the color only for 30 days', 'احفظ اللون بس لمدة شهر'), false, true),
        {},
        t('Save', 'احفظ'),
      )
      return show(
        title[page],
        `<div class="duo start"><div>${gallery ? '<div class="closet">' + gallery + '</div>' : emptyState('match', t('Save your clothing and sneaker colors here.', 'احفظ هنا ألوان لبستك وحذائك.'))}</div><div>${fold(t('Add an item', 'أضف قطعة'), fold(t('Sample a photo', 'اختار لون من صورة'), image + '<div hidden>' + colors + '</div>') + save, !gallery)}</div></div>${picks.length ? '<h2>' + t('For your wardrobe', 'يناسب خزانتك') + '</h2>' + grid(picks) : ''}`,
      )
    }
    const styleShot = models.find((v) => v.media.length > 2)?.media[2] || models[0]?.media[0]
    return show(
      title[page],
      `<div class="duo start matching"><div>${image}<form class="stack">${controls}<button class="btn">${page === 'visual' ? t('Find similar caps', 'دوّر على كابات مشابهة') : t('Find matches', 'دور على المناسب')}</button></form></div><div>${q.age === 'child' ? t('No approved child chart. Ask Finder for help.', 'ما فيش جدول أطفال معتمد. اطلب مساعدة.') : ''}${page === 'stylist' ? '<p>' + t('Selection total', 'مجموع الاختيارات') + ' · ' + money(pool.reduce((s, v) => s + v.price.LYD, 0)) + '</p>' : ''}${image && !Object.keys(q).length ? (page === 'visual' ? grid(models.filter(stock).slice(0, 2)) : styleShot ? img(styleShot, t('Style preview', 'معاينة التنسيق'), 'portrait') : '') : results}${page === 'advisor' ? a('gift', t('Send a gift', 'ابعث هدية'), 'chip') : find}</div></div>`,
    )
  }
  if (page === 'custom' || page === 'team-orders') {
    const group = page === 'team-orders'
    const inputs =
      (group
        ? '<p>' +
          t(
            'Request a team quotation by size and quantity. Artwork and unit prices are confirmed in the quote.',
            'اطلب عرض سعر للفريق بالمقاسات والكميات. نعتمد الشعار وسعر القطعة في العرض.',
          ) +
          '</p>' +
          field('roster', t('Sizes and counts · 56=2,58=3', 'المقاسات والعدد · ⁦56=2,58=3⁩'))
        : '') +
      select('sku', t('Base', 'الموديل'), options(variants.filter(stock))) +
      fold(
        t('Fabric & embroidery', 'القماش والتطريز'),
        select('fabric', t('Fabric', 'القماش'), cNames) +
          select('thread', t('Thread', 'الخيط'), cNames, 'cream') +
          field(
            'text',
            group ? t('Team name', 'اسم الفريق') : t('Name', 'الاسم'),
            '',
            'text',
            'required maxlength="12"',
          ) +
          field('number', t('Number', 'الرقم'), '', 'text', 'maxlength="2"') +
          select('placement', t('Placement', 'المكان'), {
            front: t('Front', 'قدّام'),
            back: t('Back', 'ورا'),
            side: t('Side', 'جنب'),
          }),
        !group,
      ) +
      fold(t('Artwork', 'صورة للتطريز'), upload)
    return show(
      t(group ? 'Team orders' : 'Custom', 'تطريز ' + (group ? 'الفرق' : 'خاص')),
      `<div data-tools class="duo bespoke"><div>${form('case', inputs, { kind: group ? 'team' : 'custom' }, group ? t('Request a quote', 'اطلب عرض سعر') : t('Request a sample', 'اطلب عيّنة'))}</div><div class="customView"><h2>${group ? t('Team artwork', 'شعار الفريق') : t('Your design', 'تصميمك')}</h2><canvas width="480" height="340" id="design" data-prices="${e(JSON.stringify(Object.fromEntries(variants.map((v) => [v.id, v.price.LYD]))))}"></canvas><output id="estimate" aria-live="polite"></output></div></div>`,
    )
  }
  if (page === 'quote') {
    const r = own(
      all(d.rows).find((r) => r.link === code),
      u,
    )
    check(r.state === 'quoted' && r.until > Date.now())
    return show(
      t('Private quote', 'عرض خاص'),
      '<p>' +
        name(d.variants[r.data.sku]) +
        ' · ' +
        e(d.variants[r.data.sku].size) +
        ' · ' +
        state(d.variants[r.data.sku]) +
        '</p>' +
        '<p>' +
        t('Valid until', 'صالح لغاية') +
        ' ' +
        new Date(r.until).toLocaleString(lang) +
        '</p>' +
        (r.data.proof && d.rows[r.data.proof]
          ? img('/private/' + r.data.proof, t('Supplier proof', 'عيّنة المورّد'), 'focus')
          : '') +
        (r.data.media && d.rows[r.data.media]
          ? img('/private/' + r.data.media, t('Your reference', 'صورتك المرجعية'), 'focus')
          : '') +
        e(r.data.response) +
        ' · ' +
        e(r.data.amount) +
        ' LYD · ' +
        e(r.data.deposit || '100') +
        '% ' +
        form(
          'accept',
          tick('confirmed', t('Approve this revision', 'موافق على النسخة هذي'), false, true),
          { key: r.id, version: r.data.version },
          t('Approve and continue', 'وافق وكمّل'),
        ),
    )
  }
  if (page === 'showcase')
    return show(
      '021 · UI',
      icons.map((k) => icon(k, k)).join(' ') +
        grid(models.slice(0, 4)) +
        '<button class="btn" disabled>021</button><button class="chip active">021</button>',
    )
  return stories(c, upload)
}

export function action(c: Ctx, act: string, b: Dict<string>, back: string): string {
  const { d, p, u } = c,
    k = b.sku,
    now = Date.now(),
    mine = all(d.rows).filter((r) => r.owner === u)
  const record = () => own(d.rows[b.key], u)
  if (b.media) check(b.rights && own(d.rows[b.media], u).kind === 'private')
  switch (act) {
    case 'credit': {
      check(b.consent === 'yes')
      elect(d, u, b.key)
      return 'order/' + d.jobs[b.key].data.order
    }
    case 'fit':
      check(['-1', '0', '1', 'auto'].includes(b.choice || 'auto'))
      delete p.preferredSize
      p.cm = measure(d, b)
      p.fitChoice = !b.choice || b.choice === 'auto' ? undefined : +b.choice
      return back

    case 'save-address': {
      const address = b.address?.trim(),
        city = b.city?.trim(),
        phone = b.phone?.replace(/[\s-]/g, '')
      check(
        p.member &&
          address?.length >= 5 &&
          address.length <= 300 &&
          city &&
          city.length <= 80 &&
          /^(?:09\d{8}|\+[1-9]\d{7,14})$/.test(phone),
      )
      const saved = mine.filter((r) => r.kind === 'delivery address')
      check(saved.length < 12 && !saved.some((r) => r.data.address === address && r.data.city === city))
      row(d, 'delivery address', u, { address, city, phone }, 'active')
      p.address = address
      p.phone = phone
      return 'account?view=addresses'
    }
    case 'forget-address': {
      const r = record()
      check(r.kind === 'delivery address')
      if (p.address === r.data.address) {
        p.address = ''
        p.phone = ''
      }
      delete d.rows[r.id]
      return 'bag?city=' + encodeURIComponent(r.data.city)
    }
    case 'taste': {
      const last = mine.filter((x) => x.kind === 'taste').sort((a, b) => b.at - a.at)[0]
      if (b.act === 'undo') {
        if (last) {
          const n = last.data.act === 'pass' ? 'passes' : 'likes'
          p[n] = p[n].filter((x) => x !== last.data.sku)
          delete d.rows[last.id]
        }
      } else {
        check(d.variants[k])
        const list = b.act === 'pass' ? p.passes : p.likes
        if (!list.includes(k)) list.push(k)
        row(d, 'taste', u, { sku: k, act: b.act })
      }
      return 'discover'
    }
    case 'settings':
      check(!b.channel || ['email', 'sms', 'whatsapp'].includes(b.channel))
      if (b.currency || b.language) {
        check(p.member && ['LYD', 'USD'].includes(b.currency) && ['ar', 'en'].includes(b.language))
        check(
          (b.name || '').length <= 100 &&
            (!b.phone || /^(?:09\d{8}|\+[1-9]\d{7,14})$/.test(b.phone.replace(/[\s-]/g, ''))),
        )
        p.name = b.name?.trim() || ''
        p.phone = b.phone?.replace(/[\s-]/g, '') || ''
        p.language = b.language === 'ar' ? 'ar' : 'en'
        p.currency = b.currency === 'USD' ? 'USD' : 'LYD'
      }
      p.channel = b.channel || 'email'
      p.personal = !!b.personal
      p.consent = !!b.consent
      p.address = b.address
      p.birthday = b.birthday
      if (!p.consent)
        for (const j of all(d.jobs))
          if (
            j.owner === u &&
            ['price', 'restock', 'newsletter'].includes(j.kind) &&
            ['queued', 'draft'].includes(j.state)
          )
            j.state = 'suppressed'
      if (!p.consent)
        for (const r of mine) if (['reminder', 'waitlist', 'watch'].includes(r.kind)) r.state = 'revoked'
      return 'account'
    case 'reset':
      Object.assign(p, {
        personal: false,
        consent: false,
        feedback: {},
        recent: [],
        likes: [],
        passes: [],
        cm: 0,
        later: [],
        preferredSize: '',
        giftDraft: undefined,
        birthday: '',
        address: '',
        phone: '',
      })
      for (const r of mine)
        if (
          ['delivery address', 'taste', 'wardrobe', 'watch', 'reminder', 'search', 'waitlist'].includes(
            r.kind,
          )
        )
          delete d.rows[r.id]
      return 'account'
    case 'remind':
    case 'waitlist':
      if (k) check(d.variants[k])
      if (act === 'waitlist') check(b.consent && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email))
      p.consent = true
      row(
        d,
        act === 'remind' ? 'reminder' : 'waitlist',
        u,
        { sku: k || '', email: b.email || '' },
        'active',
        now + 90 * day,
      )
      return act === 'remind' && k ? 'product/' + k : 'account'
    case 'watch': {
      check(d.variants[k] && b.consent && ['LYD', 'USD'].includes(b.currency))
      const target = Math.round(+b.value * (b.currency === 'USD' ? 100 : 1000))
      check(target > 0 && target < d.variants[k].price[b.currency as 'LYD' | 'USD'])
      p.consent = true
      row(d, 'watch', u, { sku: k, target: String(target), currency: b.currency }, 'active')
      return back
    }
    case 'wardrobe':
      check(shades[b.shade] && b.consent)
      row(d, 'wardrobe', u, { shade: b.shade, text: b.text }, 'saved', now + 30 * day)
      return back
    case 'share': {
      const items = mine
        .filter(
          (r) =>
            r.kind === 'passport' &&
            r.state === 'owned' &&
            b['item' + r.id] &&
            (b.kind !== 'year' || now - r.at < 365 * day),
        )
        .sort((a, b) => a.at - b.at)
        .map((r) => r.data.sku)
      if (['year', 'collection'].includes(b.kind)) check(items.length)
      const r = share(d, u, b.kind, b.kind === 'vote' ? p.likes.slice(0, 6) : items)
      return 'shared/' + r.link + '?kind=' + b.kind
    }
    case 'remove': {
      const r = record()
      check(
        [
          'vote',
          'collection',
          'year',
          'referral',
          'watch',
          'wardrobe',
          'submission',
          'private',
        ].includes(r.kind),
      )
      if (['wardrobe', 'private', 'submission'].includes(r.kind)) {
        if (r.kind === 'submission' && r.data.media) delete d.rows[r.data.media]
        delete d.rows[r.id]
      } else r.state = 'revoked'
      return back
    }
    case 'memory':
    case 'ownership':
    case 'review': {
      const r = record()
      check(r.kind === 'passport' && r.state !== 'returned')
      if (act === 'memory') {
        check(['0', '1', '-1'].includes(b.feel))
        p.feedback[d.variants[r.data.sku].model] = +b.feel
      }
      if (act === 'ownership') r.state = r.state === 'owned' ? 'archived' : 'owned'
      if (act === 'review') row(d, 'review', u, { sku: r.data.sku, text: b.text }, 'moderation')
      return 'account'
    }
    case 'vote':
      check(['vote', 'battle'].includes(b.kind))
      vote(d, u, b.code, k, b.kind)
      return back
    case 'refer': {
      const r = resolve(d, b.code, 'referral')
      check(r.owner !== u && !p.ref && !all(d.orders).some((x) => x.owner === u))
      p.ref = r.owner
      p.attr = r.id
      return 'club'
    }
    case 'access':
      access(d, u, b.code, b.kind)
      return b.kind === 'drop' ? 'product/' + d.rows[p.attr].data.sku : 'account'
    case 'gift':
      issueGift(d, u, b.order, b.message)
      delete p.giftDraft
      return back
    case 'claim':
      claim(d, u, b)
      return back
    case 'case': {
      const kind = b.kind
      check(
        ['finder', 'custom', 'team', 'support', 'submission', 'restore'].includes(kind) &&
          b.text?.trim(),
      )
      if (b.url) check(/^https:\/\/[a-z0-9.-]+\//i.test(b.url))
      if (b.order) own(d.orders[b.order], u)
      if (kind === 'support') {
        check(
          b.confirmed === 'yes' &&
            ['question', 'payment', 'order', 'address', 'return', 'exchange'].includes(b.request) &&
            (b.request === 'question' || b.order),
        )
        check(!b.cause || ['size', 'condition', 'color', 'delay', 'other'].includes(b.cause))
      }
      if (kind === 'submission') check(b.confirmed && b.media && b.rights && b.credit && d.variants[k])
      if (kind === 'restore') check(d.cfg.trained === 'sandbox' && b.media && b.confirmed)
      const data: Dict<string> = {}
      for (const f of [
        'text',
        'request',
        'cause',
        'order',
        'url',
        'media',
        'sku',
        'fabric',
        'thread',
        'placement',
        'number',
        'roster',
        'rights',
        'credit',
        'location',
        'confirmed',
      ])
        if (b[f]) data[f] = b[f]
      if (kind === 'submission') {
        data.source = 'customer'
        data.size = d.variants[k].size
        data.model = d.variants[k].model
      }
      if (kind === 'custom' || kind === 'team') {
        const amount = customize(d, b)
        let qty = 1
        if (kind === 'team') {
          check(/^((5[68]|60|OS)=[1-9]\d{0,2},)*(5[68]|60|OS)=[1-9]\d{0,2}$/.test(b.roster))
          qty = b.roster.split(',').reduce((s, x) => s + Number(x.split('=')[1]), 0)
          const entries = b.roster.split(',').map((pair) => pair.split('=')[0])
          check(
            qty >= 2 &&
              new Set(entries).size === entries.length &&
              entries.every((size) =>
                all(d.variants).some((item) => item.model === d.variants[k].model && item.size === size),
              ),
          )
        }
        data.estimate = String(qty * amount)
      }
      row(
        d,
        kind,
        u,
        data,
        kind === 'submission' ? 'moderation' : 'open',
        kind === 'submission' ? now + 30 * day : 0,
      )
      return kind === 'support' && d.cfg.authority === 'center' ? 'account?view=requests' : 'account'
    }
    case 'approve':
    case 'accept': {
      const r = record()
      if (act === 'approve') {
        check(
          r.kind === 'custom' &&
            r.state === 'proof' &&
            r.data.version === b.version &&
            r.until > now &&
            b.confirmed &&
            d.rows[r.data.proof]?.until > now,
        )
        r.data.approvedVersion = b.version
        row(
          d,
          'proof approval',
          u,
          { case: r.id, version: b.version, digest: r.data.proofHash },
          'accepted',
          0,
          'events',
        )
        r.state = r.data.amount ? 'approved' : 'proof accepted'
      } else {
        check(b.confirmed && r.state === 'quoted' && r.until > now && r.data.version === b.version)
        if (r.kind === 'finder') {
          check(+r.data.amount * 1000 === d.variants[r.data.sku].price.LYD)
          add(d, u, r.data.sku, 1)
          r.state = 'accepted'
          return 'bag'
        }
        if (r.data.proof) {
          check(d.rows[r.data.proof]?.until > now)
          if (r.kind === 'team') {
            r.data.approvedVersion = b.version
            row(
              d,
              'proof approval',
              u,
              { case: r.id, version: b.version, digest: r.data.proofHash },
              'accepted',
              0,
              'events',
            )
          }
        }
        r.state = r.kind === 'custom' ? 'proof' : 'approved'
      }
      return 'account'
    }
    default:
      check(false)
  }
}
