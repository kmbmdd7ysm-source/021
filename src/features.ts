import { silhouettes } from './silhouette.ts'
import { balances, elect } from './credit.ts'
import { adjustment, chartNotes } from './charts.ts'
import { due } from './service.ts'
import { all, check, day, own, row, shades, stock, taxonomy, type Dict, type Variant } from './model.ts'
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
import { shell, e, field, select, tick, fold, img, icon, icons, styles, type Ctx } from './ui.ts'
import { stories } from './stories.ts'
export function extra(c: Ctx) {
  const { t, d, u, path, q, p, form, a, name, grid, models, variants, money, color, lang, state } = c
  const [page, code] = path.split('/'),
    show = (title: string, html: string) => shell(c, title, html)
  const mine = all(d.rows).filter((r) => r.owner === u)
  const orders = all(d.orders).filter((o) => o.owner === u)
  const passes = mine.filter((r) => r.kind === 'passport'),
    owned = passes.filter((r) => r.state === 'owned')
  const options = (arr: Variant[]) =>
    Object.fromEntries(arr.map((v) => [v.id, [v.name[c.L], color(v.crown), v.size].join(' · ')]))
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
  const find = a('finder', t('Ask Finder', 'اسألنا على كاب'), 'chip')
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
  const empty = t('Nothing saved yet.', 'ما حفظتش شي توا.')
  const filter = `<div class="filters">${field('q', t('Search', 'ابحث'), q.q, 'search', 'maxlength="140"')}${stylesField}${sel('crown', t('Crown', 'التاج'), cNames)}${sel('thread', t('Embroidery', 'التطريز'), cNames)}${sel('brim', t('Brim', 'الحافة'), cNames)}${field('min', t('From · LYD', 'من · د.ل'), q.min, 'number', 'min="0"')}${field('max', t('Up to · LYD', 'إلى · د.ل'), q.max, 'number', 'min="0"')}${select('sort', t('Sort', 'الترتيب'), { new: t('Newest', 'الأحدث'), low: t('Lowest price', 'الأرخص'), high: t('Highest price', 'الأغلى') }, q.sort)}
${tick('ready', t('Ready now', 'متوفر توا'), !!q.ready)}${tick('pre', t('Pre-order', 'طلب مسبق'), !!q.pre)}${p.cm ? tick('fit', t('My size', 'مقاسي'), !!q.fit) : a('fit', t('Find my fit', 'اعرف مقاسي'))}
${sel('collection', t('Collection', 'التشكيلة'), { Coast: t('Coast', 'الساحل'), 'After Hours': t('After Hours', 'بعد الدوام') })}</div>`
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
    const links =
      page === 'collections'
        ? ['Coast', 'After Hours']
            .map((x) => a('shop?collection=' + encodeURIComponent(x), x, 'chip'))
            .join('')
        : page === 'styles'
          ? Object.entries(styleList)
              .map(([k, v]) => a('shop?style=' + encodeURIComponent(k), v, 'chip'))
              .join('')
          : ''
    if (page === 'teams' || page === 'brands')
      return show(
        title[page],
        '<p>' +
          t(
            'Sourcing requests only. No affiliation or stock implied.',
            'للطلب الخاص بس. التوفر يحتاج تأكيد.',
          ) +
          '</p><div class="row">' +
          (page === 'teams' ? taxonomy.teams : taxonomy.brands.concat(taxonomy.models))
            .map((k) => a('finder?q=' + encodeURIComponent(k), k, 'chip'))
            .join('') +
          '</div>',
      )
    const results = search(d, p, {
      sort: page === 'new' ? 'new' : '',
      ...q,
      ...(page === 'ready' ? { ready: '1' } : {}),
    })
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
      `<div class="row">${links}${
        page === 'color'
          ? Object.keys(shades)
              .map((x, i) =>
                a(
                  'color?crown=' + encodeURIComponent(x),
                  '<i class="sw s' + i + '"></i>' + color(x),
                  'chip',
                ),
              )
              .join('')
          : ''
      }</div>
<div data-tools class="between"><form class="refine">${fold(t('Filters & sort', 'تصفية وترتيب'), filter + '<button class="btn">' + t('Apply', 'تطبيق') + '</button> ' + a(page, t('Clear', 'مسح')), page === 'color' || page === 'search')}</form><div class="row">${[t('Gallery', 'معرض'), t('Grid', 'شبكة'), t('Compact', 'مصغّر')].map((s, i) => `<button data-layout="${i}">${s}</button>`).join('')}</div></div>
<p>${results.length} ${t('styles', 'موديلات')} · ${d.cfg.authority === 'center' ? t('021 collection', 'تشكيلة 021') : t('Test catalog', 'كتالوج تجريبي')}</p>${grid(results.slice(offset, offset + 8))}
<div class="row">${offset ? jump(offset - 8) : ''}${results.length > offset + 8 ? jump(offset + 8) : ''}${!results.length ? a('shop', t('Remove all constraints', 'إلغاء القيود'), 'chip') : ''}${find}${a('visual', t('Search by image', 'بحث بالصورة'), 'chip')}</div>`,
    )
  }
  if (page === 'fit') {
    const matches = variants.filter(
      (v) => fit(v, p.cm, adjustment(p, v)) && (!q.model || q.model === v.model),
    )
    return show(
      t('021 Fit', 'مقاسك مع 021'),
      `<div class="duo start"><div><p>${t('Measure level around the head just above both ears. Between sizes? Try both. Trial ranges are estimates.', 'قيس محيط راسك فوق الأذنين بشوية. بين مقاسين؟ جرّب الاثنين. الجداول التجريبية تقديرية.')}</p>${form('fit', field('cm', t('Circumference', 'المحيط'), String(p.cm || ''), 'number', 'step=".01" min="1"') + select('unit', t('Unit', 'الوحدة'), ['cm', 'in']) + select('known', t('Or a size you own', 'أو مقاس عندك'), { '': '—', ...options(variants.filter((v) => !!v.chart && v.size !== 'OS')) }) + select('choice', t('Fit preference', 'طريقة اللبس'), { auto: t('Use fit memory', 'حسب تجربتي السابقة'), '0': t('Exact measurement', 'القياس نفسه'), '-1': t('Closer', 'أضيق'), '1': t('Roomier', 'أوسع') }, String(p.fitChoice ?? 'auto')), {}, t('Recommend', 'اعرف مقاسي'))}</div><div>${chartNotes(c, matches)}${p.cm ? '<b>' + p.cm + ' cm</b>' + grid(matches) + a('shop?fit=yes', t('Shop my size', 'تسوّق مقاسي'), 'btn') : ''}</div></div>`,
    )
  }
  if (page === 'compare') {
    const list = p.compare.map((k) => d.variants[k])
    const attrs = [
      ['style', 'Silhouette', 'الشكل'],
      ['fit', 'Fit', 'المقاس'],
      ['height', 'Crown', 'التاج'],
      ['curve', 'Brim', 'الحافة'],
      ['material', 'Fabric', 'الخامة'],
    ]
    return show(
      t('Side by side', 'قارن'),
      `<div data-tools class="row"><button data-view="0">${t('Front', 'الأمام')}</button><button data-view="1">${t('Back', 'الخلف')}</button>${browse}</div><div class="comparison">${list.map((v) => '<div>' + img(v.media[0], name(v), 'sync') + '<h3>' + name(v) + '</h3>' + attrs.map(([k, en, ar]) => '<p>' + t(en, ar) + '<br><b>' + e(v[k as keyof Variant]) + '</b></p>').join('') + money(v.price.LYD) + '<p>' + state(v) + '</p>' + a('product/' + v.id, t('Details', 'التفاصيل')) + form('compare', '', { sku: v.id }, icon('close', t('Remove', 'احذف')), '') + '</div>').join('')}</div><p>${t('Fitted has a fixed circumference. Adjustable and snapback allow fine tuning. Select two or three from product pages.', 'المقاس الثابت ما يتعدّلش. السناب باك يتوسّع ويتضيّق. اختار اثنين أو ثلاثة من صفحة المنتج.')}</p>`,
    )
  }
  if (['discover', 'favorites', 'account', 'club', 'orders-more'].includes(page)) {
    const links = (ls: string[][]) =>
      '<div class="row">' + ls.map(([k, en, ar]) => a(k, t(en, ar), 'chip')).join('') + '</div>'
    if (page === 'discover') {
      const v = models.find((x) => stock(x) && !p.passes.includes(x.id) && !p.likes.includes(x.id))
      return show(
        t('Discover', 'اكتشف'),
        links([
          ['color', 'Color Room', 'غرفة الألوان'],
          ['stylist', 'Stylist', 'منسّقك'],
          ['match', 'Match', 'نسّق'],
          ['visual', 'Visual search', 'بحث بصري'],
          ['compare', 'Compare', 'قارن'],
          ['advisor', 'Gift advisor', 'هدايا'],
          ['battle', 'Style battle', 'التصويت'],
        ]) +
          `<div data-tools class="focus">${v ? c.card(v) + ['pass', 'save'].map((act, i) => form('taste', '', { sku: v.id, act }, i ? t('Like', 'عجبني') : t('Pass', 'تخطّي'), 'chip ' + act)).join('') : browse}${form('taste', '', { act: 'undo' }, t('Undo', 'تراجع'), 'chip')}</div>${p.likes.length + p.passes.length >= 3 ? '<h2>' + t('For you', 'ليك') + '</h2>' + grid(rank(d, p, {})) : ''}`,
      )
    }
    const shared = mine
      .filter(
        (r) => ['vote', 'collection', 'year', 'referral'].includes(r.kind) && r.state !== 'revoked',
      )
      .map(
        (r) =>
          a('shared/' + r.link + '?kind=' + r.kind, e(r.kind) + ' ↗', 'chip') +
          form('remove', '', { key: r.id }, t('Revoke', 'إلغاء المشاركة'), 'chip'),
      )
      .join('')
    if (page === 'favorites')
      return show(
        t('Favorites', 'المفضلة'),
        grid(p.likes.map((k) => d.variants[k])) +
          `<h2>${t('Ask your friends', 'اسأل أصحابك')}</h2>${p.likes.length >= 2 ? form('share', '', { kind: 'vote' }, t('Create a 7-day poll', 'تصويت لمدة أسبوع')) : t('Save at least two.', 'احفظ اثنين على الأقل.')}${shared}
<h2>${t('Price watch', 'مراقبة السعر')}</h2>${form('watch', select('sku', choose, options(variants)) + select('currency', t('Currency', 'العملة'), ['LYD', 'USD']) + field('value', t('Target', 'الهدف'), '', 'number', 'min="0.001" step="0.001" required') + tick('consent', t('Notify me once', 'نبّهني مرة وحدة'), false, true), {}, t('Watch', 'راقب السعر'))}${mine
            .filter((r) => r.kind === 'watch')
            .map(
              (r) =>
                e(r.data.sku) +
                ' ' +
                r.state +
                form('remove', '', { key: r.id }, t('Stop', 'إيقاف'), 'chip'),
            )
            .join('')}`,
      )
    const levels = ['Member', 'Insider', 'VIP', '021 Black']
    if (page === 'club')
      return show(
        '021 Club',
        '<h2>' +
          levels[tier(d, u)] +
          ' · ' +
          points(d, u) +
          '</h2>' +
          d.cfg.tiers
            .split(',')
            .map((n, i) => '<p>' + levels[i] + ' · ' + n + ' +</p>')
            .join('') +
          (p.member
            ? t('Joined', 'مشترك')
            : form(
                'join',
                '',
                {},
                d.cfg.authority === 'center'
                  ? t('Join 021 Club', 'انضم لنادي 021')
                  : t('Join free in sandbox', 'اشترك في التجربة'),
              )) +
          links([
            ['account', 'My collection', 'مجموعتي'],
            ['drops', 'Secret drops', 'الإصدارات الخاصة'],
            ['hunt', 'The 021 Hunt', 'تحدّي 021'],
          ]) +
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
    const gaps = Object.keys(shades).filter(
      (k) => !owned.some((r) => d.variants[r.data.sku].crown === k),
    )
    return show(
      t('Private Room', 'مساحتك'),
      balances(c) +
        links([
          ['orders', 'Orders', 'طلباتي'],
          ['favorites', 'Favorites', 'المفضلة'],
          ['fit', 'Fit', 'مقاسي'],
          ['wardrobe', 'Wardrobe', 'خزانتي'],
          ['club', 'Club', 'النادي'],
          ['support', 'Support', 'الدعم'],
          ['drops', 'Drops', 'إصدارات'],
        ]) +
        (p.member
          ? form('logout', '', {}, t('Sign out', 'خروج'), 'chip')
          : fold(
              t('Member sign in', 'دخول الأعضاء'),
              form(
                'login',
                field(
                  'access',
                  t(
                    'Private key · signing in merges this bag and your orders',
                    'رمز خاص · الدخول يدمج سلّتك وطلباتك',
                  ),
                  '',
                  'password',
                ),
                {},
                t('Sign in', 'دخول'),
              ) + a('club', t('Create account', 'فتح حساب'), 'chip'),
            )) +
        fold(
          t('Privacy & recovery', 'الخصوصية والاسترجاع'),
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
                )),
        ) +
        fold(
          t('Preferences', 'تفضيلاتي'),
          form(
            'settings',
            field('address', t('Saved address', 'عنوان محفوظ'), p.address, 'text', '') +
              field(
                'birthday',
                t('Birthday · optional', 'عيد الميلاد · اختياري'),
                p.birthday,
                'date',
                '',
              ) +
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
          ) + form('reset', '', {}, t('Clear preferences', 'مسح التفضيلات'), 'chip'),
        ) +
        '<h2>' +
        t('My 021', 'مجموعتي') +
        '</h2>' +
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
          : empty) +
        '<p>' +
        t('Missing colors', 'الألوان الناقصة') +
        ' · ' +
        gaps.map(color).join(' / ') +
        '</p>' +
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
        shared +
        '<h2>' +
        t('Your requests', 'طلبات الخدمة') +
        '</h2>' +
        mine
          .filter((r) =>
            [
              'finder',
              'custom',
              'team',
              'support',
              'reminder',
              'waitlist',
              'exchange',
              'restore',
            ].includes(r.kind),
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
                            new Date(x.at).toLocaleDateString(lang) +
                              ' · ' +
                              x.stage +
                              ' · ' +
                              x.reference,
                          ) +
                          '</li>',
                      )
                      .join('') +
                    '</ol>'
                  : '') +
                (r.state === 'quoted'
                  ? a('quote/' + r.link, t('Review quote', 'راجع العرض'), 'btn')
                  : '') +
                (['approved', 'deposit'].includes(r.state) && r.data.amount
                  ? form(
                      'payquote',
                      tick('confirmed', t('Confirm sandbox payment', 'تأكيد دفع تجريبي'), false, true),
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
          .join('') +
        (p.personal
          ? '<h2>' +
            t('For your size', 'لمقاسك') +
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
            grid(p.recent.map((k) => d.variants[k]))
          : ''),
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
    return show(
      t('Gift', 'هدية'),
      '<p>' +
        t(
          'Choose gift wrap and pay for one style in full. Use your billing address. Share a private link valid for 14 days. We hold dispatch for size, address and shipping differences.',
          'اختار تغليف هدية وادفع كامل قيمة موديل واحد. اكتب عنوانك وشارك رابط خاص صالح لأسبوعين. الشحن بعد تأكيد المقاس والعنوان وفرق التوصيل.',
        ) +
        '</p>' +
        a('bag', t('Bag', 'السلة'), 'chip') +
        eligible
          .map((o) =>
            form('gift', field('message', t('Gift message', 'رسالة الهدية')), { order: o.id }, o.id),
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
                  tick('confirmed', t('Confirm in the sandbox', 'تأكيد التجربة'), false, true),
                  { key: r.id, amount: r.data.delta },
                  n > 0 ? t('Pay difference', 'ادفع الفرق') : t('Accept refund', 'قبول الاسترجاع'),
                ) +
                a('order/' + o.id, t('View or cancel', 'عرض الطلب أو إلغاؤه'), 'chip')
              )
            }
            if (r.until <= Date.now())
              return '<p>' + e(o.id) + ' · ' + t('Expired', 'انتهت الصلاحية') + '</p>'
            return a('gift/' + r.link, e(r.state) + ' ↗', 'chip')
          })
          .join(''),
    )
  }
  if (page === 'mirror') {
    const v = code ? d.variants[code] : models.find((x) => !x.equipment)
    const options = v && silhouettes(c, 'cap', v)
    if (!v || !options) return show(t('Mirror', 'المراية'), a('shop', t('Choose a cap', 'اختار كاب')))
    return show(
      t('Mirror', 'المراية'),
      `<div data-mirror class="duo"><div><video hidden playsinline muted></video><canvas width="640" height="480" hidden></canvas>${img(v.media[0], v.name[c.L], 'portrait example')}</div><div class="stack"><p>${t('Studio shapes approximate the look. Camera and photos stay on your device until you share. Adjust the width at your temples. This does not measure size.', 'النماذج تقريبية للشكل بس. التصوير على جهازك والمشاركة باختيارك. عدّل العرض على الصدغين. التجربة ما تقيسش المقاس.')}</p>${options}${field('width', t('Calibrate width', 'ضبط العرض'), '112', 'range', 'min="80" max="145"')}${field('height', t('Hair and glasses clearance', 'مسافة للشعر والنظارات'), '0', 'range', 'min="-15" max="30"')}<button class="btn" data-start>${t('Allow camera', 'شغّل الكاميرا')}</button><p role="status" id="cameraState"></p><div hidden id="capture"><button data-stop>${t('Stop', 'وقّف')}</button><button data-snap disabled>${t('Capture', 'صوّر')}</button><button data-share disabled>${t('Share latest', 'شارك الأخيرة')}</button></div><button data-clear hidden>${t('Delete captures', 'امسح الصور')}</button><div class="comparison" id="shots"></div>${a('compare', t('Compare stills', 'قارن الصور'), 'chip')}</div></div>`,
    )
  }
  if (['match', 'visual', 'wardrobe', 'stylist', 'advisor', 'finder'].includes(page)) {
    const title: Dict<string> = {
      match: t('Match', 'نسّق'),
      visual: t('Visual search', 'بحث بالصورة'),
      wardrobe: t('Wardrobe', 'خزانتي'),
      stylist: t('AI Stylist', 'منسّقك'),
      advisor: t('Gift advisor', 'مستشار الهدايا'),
      finder: t('Finder', 'دور على كاب'),
    }
    const pool =
      page === 'finder'
        ? search(d, p, { ...q, crown: q.color }).filter(stock)
        : rank(d, p, q, page === 'stylist')
    const image = ['match', 'visual', 'wardrobe', 'finder'].includes(page)
      ? `<div data-tools class="stack"><p>${t('Choose a photo to process locally. Drag over one item to sample its palette, then correct the color below.', 'اختار صورة للتحليل على جهازك. حدّد القطعة بالسحب وعدّل اللون تحت.')}</p>${field('local', t('Local image', 'صورة على جهازك'), '', 'file', 'accept="image/png,image/jpeg,image/webp"')}<canvas width="500" height="300" hidden></canvas><output id="palette"></output><div id="likely" aria-live="polite" data-catalog="${e(JSON.stringify(models.filter(stock).map((v) => ({ src: v.media[0], views: v.media.slice(0, 2), name: v.name[c.L], href: c.url('product/' + v.id) }))))}"></div></div>`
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
      page === 'visual'
        ? '<h3>' +
          t('Possible matches · color only, unverified', 'تطابق محتمل حسب اللون فقط') +
          '</h3>' +
          grid(pool.filter((v) => v.crown === q.color)) +
          '<h3>' +
          t('Similar', 'شبيه') +
          '</h3>' +
          grid(pool.filter((v) => v.crown !== q.color))
        : grid(pool) +
          pool
            .map(
              (v) =>
                '<p>' +
                name(v) +
                ' · ' +
                color(v.crown) +
                ' · ' +
                v.fit +
                ' · ' +
                e(v.material) +
                ' · ' +
                state(v) +
                '<br>' +
                explain(v) +
                '</p>',
            )
            .join('')
    return show(
      title[page],
      `<div class="duo start"><div>${image}<form class="stack">${fields}<button class="btn">${t('Find matches', 'دور على المناسب')}</button></form></div><div>${q.age === 'child' ? t('No approved child chart. Ask Finder for help.', 'ما فيش جدول أطفال معتمد. اطلب مساعدة.') : ''}${page === 'stylist' ? '<p>' + t('Selection total', 'مجموع الاختيارات') + ' · ' + money(pool.reduce((s, v) => s + v.price.LYD, 0)) + '</p>' : ''}${results}${page === 'advisor' ? a('gift', t('Send a gift', 'ابعث هدية'), 'chip') : find}</div></div>` +
        (page === 'finder'
          ? fold(
              t('Request sourcing', 'طلب توفير'),
              form(
                'case',
                field('text', t('Describe the cap and size', 'وصف الكاب والمقاس'), q.q) +
                  field('url', t('Reference link', 'رابط مرجعي'), '', 'url', '') +
                  upload,
                { kind: 'finder' },
                t('Send to staff', 'اطلب من الفريق'),
              ),
              true,
            )
          : '') +
        (page === 'wardrobe'
          ? form(
              'wardrobe',
              field('text', t('Item', 'القطعة')) +
                select('shade', choose, cNames, q.color) +
                tick('consent', t('Save color only for 30 days', 'احفظ اللون بس لمدة شهر'), false, true),
              {},
              t('Save', 'احفظ'),
            ) +
            mine
              .filter((r) => r.kind === 'wardrobe')
              .map(
                (r) =>
                  '<p>' +
                  e(r.data.text) +
                  ' · ' +
                  color(r.data.shade) +
                  ' · ' +
                  models.filter((v) => v.crown === r.data.shade || v.brim === r.data.shade).length +
                  '</p>' +
                  a(
                    'match?color=' + encodeURIComponent(r.data.shade),
                    t('Match this color', 'نسّق اللون'),
                    'chip',
                  ) +
                  form('remove', '', { key: r.id }, t('Delete', 'امسح'), 'chip'),
              )
              .join('')
          : ''),
    )
  }
  if (page === 'custom' || page === 'team-orders') {
    const group = page === 'team-orders'
    const inputs =
      select('sku', t('Base', 'الموديل'), options(variants.filter(stock))) +
      select('fabric', t('Fabric', 'القماش'), cNames) +
      select('thread', t('Thread', 'الخيط'), cNames, 'cream') +
      field('text', t('Name', 'الاسم'), '', 'text', 'required maxlength="12"') +
      field('number', t('Number', 'الرقم'), '', 'text', 'maxlength="2"') +
      select('placement', t('Placement', 'المكان'), {
        front: t('Front', 'قدّام'),
        back: t('Back', 'ورا'),
        side: t('Side', 'جنب'),
      }) +
      (group ? field('roster', t('Sizes and counts · 56=2,58=3', 'المقاسات والعدد · 56=2,58=3')) : '') +
      upload
    return show(
      t(group ? 'Team orders' : 'Custom', 'تطريز ' + (group ? 'الفرق' : 'خاص')),
      `<div data-tools class="duo"><div>${form('case', inputs, { kind: group ? 'team' : 'custom' }, t('Request proof', 'اطلب عيّنة'))}</div><div><canvas width="480" height="340" id="design" data-prices="${e(JSON.stringify(Object.fromEntries(variants.map((v) => [v.id, v.price.LYD]))))}"></canvas><output id="estimate"></output></div></div>`,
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
      p.cm = measure(d, b)
      p.fitChoice = !b.choice || b.choice === 'auto' ? undefined : +b.choice
      return back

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
      return 'account'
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
      return back
    case 'claim':
      claim(d, u, b)
      return back
    case 'case': {
      const kind = b.kind
      check(['finder', 'custom', 'team', 'support', 'submission', 'restore'].includes(kind) && b.text)
      if (b.url) check(/^https:\/\/[a-z0-9.-]+\//i.test(b.url))
      if (b.order) own(d.orders[b.order], u)
      if (kind === 'support') {
        check(
          b.confirmed &&
            ['question', 'address', 'return', 'exchange'].includes(b.request) &&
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
      return 'account'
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
