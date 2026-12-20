import fs from 'node:fs'
import express from 'express'

import { chromium } from 'playwright'
import { calendar, cards, portraits, events, note } from '../brand/campaigns.mjs'
const save = (name, text) => fs.writeFileSync('brand/' + name, text)
const folder = 'brand/social'
fs.mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
const p = await browser.newPage()
const server = express()
  .use('/brand', express.static('brand'))
  .use('/public', express.static('public'))
  .listen(0, '127.0.0.1')
server.unref()
await new Promise((resolve) => server.once('listening', resolve))
const url = (name) => 'http://127.0.0.1:' + server.address().port + '/brand/' + name
const logo = (r = false) => '<img class="logo" src="../public/' + (r ? 'reverse' : 'logo') + '.png">'
const ar = (s) => '<span dir="rtl" lang="ar">' + s + '</span>'
const pair = (en, arabic) =>
  '<div class="pair"><p>' + en + '</p><p dir="rtl" lang="ar">' + arabic + '</p></div>'
const base = `@font-face{font-family:DM;src:url(../public/latin.woff2);font-weight:100 900}@font-face{font-family:Arab;src:url(../public/arabic.woff2);font-weight:100 900}@font-face{font-family:Display;src:url(../public/display.woff2)}*{box-sizing:border-box}body{margin:0;background:#faeddd;color:#01133f;font:16px/1.45 DM,Arab,sans-serif}img{width:100%;display:block}h1,h2,h3,p{margin:0}.logo{width:118px}h1,h2{font-family:Display,Arab,serif;font-weight:500;line-height:1.06;letter-spacing:-.04em}h1{font-size:76px}h2{font-size:52px;margin-bottom:15px}h3{font-size:24px;font-weight:550}[lang=ar]{font-family:Arab,DM,sans-serif;letter-spacing:0;line-height:1.65}`
const css =
  base +
  `@page{size:A4;margin:0}section{width:210mm;height:296.8mm;padding:17mm;position:relative;break-after:page;overflow:hidden}section:last-child{break-after:auto}header,footer,.line{display:flex;align-items:center;justify-content:space-between;font-weight:550;font-size:13px}header{margin-bottom:58px}footer{position:absolute;bottom:12mm;left:17mm;right:17mm;font-size:11px;letter-spacing:.08em}section.dark,.dark{background:#01133f;color:#faeddd}.ink{background:#061226;color:#faeddd}section>h3{margin-bottom:30px}.pair,.two{display:grid;grid-template-columns:1fr 1fr;gap:26px}.pair{border-top:1px solid #01133f35;padding-block:15px}.dark .pair,.ink .pair{border-color:#faeddd70}.hero{max-height:444px;object-fit:contain;margin:34px auto}.swatch{height:160px;padding:18px;border:1px solid #01133f20}.mark{width:440px;margin:32px auto;padding:45px;border:1px dotted}.tile{margin-bottom:28px}.tile img{margin-bottom:8px}.small{font-size:13px}.sleeve{display:grid;grid-template-columns:repeat(2,85mm);gap:5mm}.insert{width:85mm;height:55mm;position:relative;padding:5mm;font-size:12px;display:flex;flex-direction:column;justify-content:space-between;outline:1px dotted #766d68}.insert .logo{width:70px}.insert b{font-size:14px}.insert img.qr{width:27mm;position:absolute;right:4mm;top:5mm}.insert small{font-size:10px}.white{background:#faf8f3}.line{border-top:1px solid #01133f44;padding:14px 0}.line strong{font-size:18px}.split{display:grid;grid-template-columns:245px 1fr;gap:28px;margin-block:20px}.split>img{height:334px;object-fit:cover}.split .pair{display:block;font-size:14px;margin-top:12px}.split p{margin-bottom:8px}.split strong{font-size:18px}code{font-size:12px}.tall{max-height:520px;object-fit:cover}`
const html = (s, style = css) =>
  '<!doctype html><meta charset="utf-8"><title>021 · Private proof</title><style>' +
  style +
  '</style>' +
  s
async function render(name, pages) {
  const data = pages
    .map(
      ([k, en, arabic, body, mode = ''], i) =>
        `<section class="${mode}"><header>${logo(['dark', 'ink'].includes(mode))}<span>${k}</span></header><h2>${en}</h2><h3>${ar(arabic)}</h3>${body}<footer>PRIVATE PROOF · 021   /   ${ar('نموذج خاص غير معتمد للإنتاج')}<span>${String(i + 1).padStart(2, '0')}   /   ${pages.length}</span></footer></section>`,
    )
    .join('')
  save(name + '.html', html(data))
  await p.goto(url(name + '.html'))
  await p.evaluate(() => document.fonts.ready)
  const issues = await p.evaluate(() =>
    [...document.querySelectorAll('section')]
      .map((s, i) => [
        i + 1,
        s.querySelector('footer').getBoundingClientRect().top -
          s.querySelector('footer').previousElementSibling.getBoundingClientRect().bottom,
      ])
      .filter((x) => x[1] < 5),
  )
  console.log(name, pages.length, issues)
  await p.pdf({ path: 'brand/' + name + '.pdf', preferCSSPageSize: true, printBackground: true })
}
const preview = (file, cls = 'hero') => '<img class="' + cls + '" src="' + file + '">'
const kit = JSON.parse(fs.readFileSync('brand/pack/assets.json'))
const guide = [
  [
    'FIELD GUIDE     /     01',
    'IT’S ALWAYS 021.',
    'ديما 021.',
    preview('../public/p/hero.webp') +
      pair(
        'A quiet cap gallery. Give the silhouette room to speak before details and price.',
        'معرض هادي للكابات. خلّي شكل الكاب يبان قبل التفاصيل والسعر.',
      ),
  ],
  [
    'IDENTITY     /     02',
    'The original mark',
    'العلامة الأصلية',
    '<div class="mark">' +
      preview('../public/logo.png', '') +
      '</div>' +
      pair(
        'X equals the full numeral height. Leave at least ½X on all sides. Keep its 910 × 244 ratio, counter shapes and lean. Always left to right.',
        'اعتبر ارتفاع الرقم وحدة قياس. اترك نصف وحدة حوله. حافظ على النسبة والفراغات والميل، ومن اليسار لليمين دايماً.',
      ) +
      pair(
        'Minimum 72 CSS pixels or 20 mm in print. Use the supplied square icon in small browser contexts. Never trace, stretch, typeset, outline or rotate.',
        'أقل عرض 72 بكسل أو 20 مم للطباعة. استعمل الأيقونة المربعة للمتصفح. ما تتمدّش العلامة وما تتعاودش كتابتها.',
      ) +
      '<div class="mark dark">' +
      preview('../public/reverse.png', '') +
      '</div>',
  ],
  [
    'COLOR     /     03',
    'Warm ground. Deep ink.',
    'أرضية دافئة وحبر غامق',
    '<div class="two">' +
      ['#FAEDDD', '#01133F', '#FAF8F3', '#061226']
        .map(
          (x, i) =>
            '<div class="swatch ' +
            (i % 2 ? 'dark' : '') +
            '" style="background:' +
            x +
            '">' +
            x +
            '<br>' +
            ['Canvas', 'Identity', 'Paper', 'Black edition'][i] +
            '</div>',
        )
        .join('') +
      '</div><br>' +
      pair(
        'The two primary colors are the modal cream and dark pixels of the approved original. Aim for 85% cream and 15% navy outside photography.',
        'اللونين الأساسيين من أكثر ألوان الأصل تكراراً. نستهدف 85٪ كريمي و15٪ كحلي خارج الصور.',
      ) +
      pair(
        'Proof on dyed wrap and uncoated stock. Require a physical press drawdown before naming a spot ink.',
        'جرّب اللون على ورق التغليف والورق الطبيعي قبل تحديد الحبر النهائي.',
      ),
  ],
  [
    'TYPE     /     04',
    'Find your fit',
    'اختار اللي يناسبك',
    '<h1>One city.<br>Every style.</h1><h3 dir="rtl" lang="ar" style="font-size:44px">مدينة وحدة، وكل الأذواق.</h3>' +
      pair(
        'Bodoni Moda for display, DM Sans for product and service. Noto Sans Arabic carries headings and text. OFL licenses travel with the fonts.',
        'بودوني للعناوين اللاتينية ودي إم سانس للنصوص. نوتو سانس عربي للعناوين والتفاصيل. الرخص مرفقة.',
      ) +
      pair(
        'Start at 16 px. Use 22 px gutters, 76 px mobile and 140 px desktop section gaps. Keep Arabic letter spacing natural.',
        'ابدأ من 16 بكسل. الهوامش 22 بكسل والفراغ بين الأقسام 76 للموبايل و140 للكمبيوتر. خلي الحروف العربية بطبيعتها.',
      ) +
      pair(
        'Campaign options • Find Your Fit / The Cap Destination / From the City. For Every City / One City. Every Style.',
        'خطوط الحملة • اعرف مقاسك / وجهتك للكابات / من المدينة لكل مدينة / مدينة وحدة وكل الأذواق.',
      ),
  ],
  [
    'IMAGE     /     05',
    'Two cities, one light',
    'مدينتين، ضي واحد',
    '<div class="two">' +
      preview('../public/p/look0.webp', 'tall') +
      preview('../public/p/look1.webp', 'tall') +
      '</div><br>' +
      pair(
        'Private generated studies only. For release use permissioned portraits, soft side light and a level 50 mm lens. Match front, back and brim height across products.',
        'صور تجريبية مولّدة. للنشر استعمل صور بإذن، ضي جانبي وعدسة 50 مم. ثبّت ارتفاع الحافة والزوايا لكل قطعة.',
      ) +
      pair(
        '180–220 ms transitions. Never start sound. Hold still under reduced motion or slow data. Shoot crown stitching, lining, underside, clasp and size on wearer.',
        'الحركة 180–220 مللي ثانية. بدون صوت تلقائي. ثبّت الصورة مع تقليل الحركة أو بطء الشبكة. صوّر الغرز والبطانة والحافة والقفل والمقاس.',
      ),
  ],
  [
    'PACKING     /     06',
    'The unboxing sequence',
    'ترتيب التغليف',
    preview('pack/single.png', 'hero') +
      pair(
        'Plain shipper and carrier label outside. Protect all corners. Raise the cream mark on a matte navy rigid box. Cream lining, small navy IT’S ALWAYS 021. inside lid.',
        'كرتونة شحن بسيطة وملصق خارجي وحماية الزوايا. علبة كحلي مطفية، علامة كريمية بارزة وبطانة فاتحة والجملة داخل الغطاء.',
      ) +
      pair(
        'Place supported crown in patterned tissue. Keep pressure off the brim. Seal, add the note and passport, verify order, then close without adhesive on the retail box.',
        'ثبّت التاج في الورق المنقوش بدون ضغط على الحافة. اقفل بالختم وحط الرسالة والجواز. راجع الطلب واقفل بدون لاصق على العلبة.',
      ),
  ],
]
for (let i = 0; i < kit.length; i += 4)
  guide.push([
    'PROTOTYPES     /     ' + (7 + i / 4),
    'Object studies',
    'نماذج التغليف',
    '<div class="two">' +
      kit
        .slice(i, i + 4)
        .map(
          ([k, en, arabic]) =>
            '<div class="tile small">' +
            preview('pack/' + k + '.png', '') +
            en +
            '<br>' +
            ar(arabic) +
            '</div>',
        )
        .join('') +
      '</div>',
  ])
guide.push([
  'CONVERSION     /     12',
  'Fold & display',
  'الطي والعرض',
  preview('pack/stand.png') +
    pair(
      'Lift out the insert. Fold its rear panel back along both scores into a triangle. Seat the tongue in the base slot. Stand the lid beneath as a plinth.',
      'طلّع الدعامة. اطوِ الخلف على الخطين لمثلث. ركّب اللسان في فتحة القاعدة وحط الغطاء تحته.',
    ) +
    pair(
      'Set the crown on the raised saddle. Check brim clearance. Return the insert flat before stacking closed boxes. Test locking tabs and slip before loading.',
      'حط التاج فوق الدعامة وتأكد إن الحافة حرة. رجّعها مسطحة قبل الرص وجرّب ثبات اللسان.',
    ),
])
guide.push([
  'HANDOFF     /     13',
  'Measure before tooling',
  'قيس قبل التصنيع',
  ...[
    pair(
      'Trial envelope 200 × 260 × 132 mm. Allow 12 mm each side, 2 mm board, 10 mm between cavities. Rebuild nets after measuring the largest stocked size.',
      'الأبعاد التجريبية 200 × 260 × 132 مم. اترك 12 مم حول القطعة ولوح 2 مم وفاصل 10 مم. أعد الرسم بعد قياس أكبر مقاس.',
    ) +
      pair(
        'Separate layers for cut, fold, bleed, safe zone, print and finish. Score valleys, lift walls, tape outer corners before wrapping. Confirm lid slip and wrap turn-ins with supplier.',
        'طبقات منفصلة للقص والطي والنزف والأمان والطباعة والتشطيب. اثنِ الجدران وثبّت الزوايا قبل التغليف. راجع خلوص الغطاء مع المورد.',
      ) +
      pair(
        'Black edition uses blind deboss, encapsulated magnets, cotton dust bag and numbered card. Verify magnet retention and NFC clearance. Standard uses raised cream foil.',
        'النسخة الداكنة بحفر غائر ومغناطيس مغلّف وكيس قطني وبطاقة مرقمة. تأكد من ثبات المغناطيس وبعده عن الشريحة.',
      ) +
      pair(
        'Sample plan • 10 packed units per size. Measure scuff after 50 rubs, humidity at 80% RH for 24 h, five-high compression for 48 h, and 76 cm face, edge and corner drops.',
        'خطة العينات • عشر علب لكل مقاس. فحص بعد 50 مسحة ورطوبة 80٪ ليوم ورص خمس علب ليومين وسقوط 76 سم على الوجه والحافة والزاوية.',
      ) +
      pair(
        'Reject torn seams, detached magnets, unreadable codes, pigment transfer or deformed brims. Photograph before and after. No physical tests performed.',
        'ارفض التمزق أو المغناطيس المفكوك أو الرمز غير المقروء أو انتقال اللون أو تغيّر الحافة. وثّق قبل وبعد. الاختبارات الفعلية ما صارتش.',
      ),
  ],
])
await render('Guide', guide)
const card = (title, body, mode = 'dark') =>
  '<div class="insert ' + mode + '">' + logo(mode !== 'white') + '<b>' + title + '</b>' + body + '</div>'
const wrap = (data) => '<div class="sleeve">' + data.join('') + '</div>'
const proof = [
  [
    'PRINT    /    01',
    'Cards & inserts',
    'البطاقات والمرفقات',
    wrap([
      card('021 Studio', ar('بطاقة أعمال') + '<small>CAP GALLERY    /    PRIVATE SAMPLE</small>'),
      card('Care   /   ' + ar('العناية'), 'Air dry in shade. ' + ar('جفّف في الظل.'), 'white'),
      card('021 Club', 'MEMBER   /   ' + ar('عضو') + '   0001', 'ink'),
      card('Passport', '<img class="qr" src="pack/qr.png">LAB    /    0001', 'white'),
      card('Tap or scan', '<img class="qr" src="pack/qr.png">' + ar('قرّب تلفونك'), 'white'),
      card('Thank you', ar('نورتنا. أول كاب بطريقتك.')),
    ]),
  ],
  [
    'PERSONAL    /    02',
    'Personal notes',
    'رسائل شخصية',
    wrap(
      [1, 5, 3, 0].map((n) => {
        const [en, arabic] = note(n, n === 0)
        return card(en, ar(arabic), n === 5 ? 'dark' : 'white')
      }),
    ),
  ],
]
for (let i = 0; i < 7; i += 6)
  proof.push([
    'COLLECT    /    03',
    'Collector cards',
    'بطاقات المجموعة',
    wrap(
      cards
        .slice(i, i + 6)
        .map(([name, en, arabic], j) =>
          card(
            '0' + (i + j + 1) + ' / 07     ' + name,
            en + '<br>' + ar(arabic),
            j % 2 ? 'white' : 'dark',
          ),
        ),
    ),
  ])
for (const [i, [en, arabic]] of [
  ['Invoice', 'فاتورة بيع'],
  ['Receipt', 'إيصال'],
  ['Purchase order', 'طلب شراء'],
  ['Return', 'مرتجع'],
  ['Credit note', 'إشعار دائن'],
  ['Statement', 'كشف حساب'],
  ['Sales offer', 'عرض سعر'],
  ['Packing slip', 'قائمة التغليف'],
  ['Carrier label', 'ملصق شحن'],
].entries()) {
  const lines = [
    ['Document', 'المستند', 'LAB–00' + (i + 1)],
    ['Channel', 'القناة', '021 / LAB'],
    ['Item', 'القطعة', 'C1-58 × 1'],
    ['Size', 'المقاس', '58 cm'],
    ['Color', 'اللون', 'Navy / كحلي'],
    ['Location', 'الموقع', 'LY-LAB'],
    ...(i < 7
      ? [
          ['Subtotal', 'المجموع', i === 2 ? '100.000 LYD' : '285.000 LYD'],
          ['Delivery', 'الشحن', '12.000 LYD'],
          ['Total', 'الإجمالي', i === 2 ? '112.000 LYD' : '297.000 LYD'],
        ]
      : []),
  ]
  proof.push([
    'LAB DOCUMENT    /    ' + (i + 1),
    en,
    arabic,
    lines
      .map(
        ([l, r, v]) =>
          '<div class="line"><span>' + l + ' · ' + ar(r) + '</span><strong>' + v + '</strong></div>',
      )
      .join('') +
      '<div style="width:160px;margin:22px auto">' +
      preview('pack/barcode.svg', '') +
      '</div>' +
      pair(
        'Illustrative data only. No fiscal or transport validity.',
        'بيانات تجريبية فقط. غير صالح للدفع أو الشحن.',
      ),
  ])
}
await render('Print', proof)

const csv = (keys, rows) =>
  [keys, ...rows]
    .map((r) =>
      r
        .map((v) => (typeof v === 'number' ? String(v) : '"' + String(v).replaceAll('"', '""') + '"'))
        .join(','),
    )
    .join('\n')
const launchDate = process.env.LAUNCH_DAY
const dayOf = (n) =>
  launchDate ? new Date(Date.parse(launchDate + 'T19:00:00Z') + n * 86400000).toISOString() : ''
save(
  'Calendar.csv',
  csv(
    [
      'Offset days',
      'UTC when anchored',
      'Local time',
      'Slug',
      'Hook EN',
      'Hook AR',
      'Caption EN',
      'Caption AR',
      'CTA EN',
      'CTA AR',
      'Shot sequence',
      'Asset',
      'Attribution',
      'Status',
    ],
    calendar.map(([n, k, ...other]) => [
      n,
      dayOf(n),
      '21:00 Africa/Tripoli',
      k,
      ...other,
      '?src=' + k,
      'HOLD',
    ]),
  ),
)
save(
  'Portraits.csv',
  csv(
    [
      'Number',
      'Role',
      'Action',
      'Styling',
      'Invitation',
      'Talent release',
      'Location permit',
      'Credit',
      'Media',
      'Removal',
    ],
    portraits.map((r, i) => [i + 1, ...r, 'Unsent', 'Needed', 'Needed', '', '', '']),
  ),
)
const places = [
  'Times Square',
  'Brooklyn',
  'Court',
  'Tripoli street',
  'Seaside',
  'Campus',
  'Café',
  'Airport',
]
save(
  'Spotted.csv',
  csv(
    ['Place', 'Establish', 'Action', 'Product', 'Clearance', 'Review'],
    places.map((x, i) => [
      x,
      [
        'Crosswalk',
        'Brownstone',
        'Sideline',
        'Archway',
        'Horizon',
        'Steps',
        'Tabletop',
        'Viewing window',
      ][i],
      [
        'Look up',
        'Turn corner',
        'Tie lace',
        'Walk into sun',
        'Follow wind',
        'Meet friends',
        'Lift cup',
        'Carry case',
      ][i],
      '50 mm / eye level / brim at upper third',
      'Model + location + visible marks',
      'Blocked',
    ]),
  ),
)
const drafts = events.flatMap(([key, en, arabic]) =>
  ['email', 'WhatsApp'].flatMap((channel) =>
    ['en', 'ar'].map((locale) => {
      const rtl = locale === 'ar',
        content = rtl ? arabic : en
      return {
        key,
        channel,
        locale,
        subject: '021 · ' + content.split('.')[0],
        body:
          (channel === 'email' ? (rtl ? 'مرحباً،\n' : 'Hello,\n') : '') +
          content +
          '\n' +
          (rtl ? 'التفاصيل الخاصة' : 'Private details') +
          ' {{secure_link}}\n' +
          (rtl ? 'إدارة الإشعارات' : 'Manage updates') +
          ' {{preferences}}',
        status: 'draft',
        dedup: ['021', key, channel, locale, '{{event_id}}'].join('/'),
      }
    }),
  ),
)
save('Messages.json', JSON.stringify(drafts, null, 2))
save(
  'Messages.html',
  html(
    drafts
      .map(
        (r) =>
          '<article style="padding:8mm;border-bottom:1px solid" dir="' +
          (r.locale === 'ar' ? 'rtl' : 'ltr') +
          '"><b>' +
          r.channel +
          ' / ' +
          r.subject +
          '</b><p>' +
          r.body.replaceAll('\n', '<br>') +
          '</p></article>',
      )
      .join(''),
    base,
  ),
)
const campaign = [
  [
    'LAUNCH    /    01',
    'From the city.',
    'من المدينة لكل مدينة.',
    preview('../public/p/hero.webp') +
      pair(
        'Work back from an approved launch day in Tripoli. D−14 teaser, D−7 waitlist, D−1 fit reminder. Optional member window begins 20:39. Public release 21:00 only when configured.',
        'نبدأ من تاريخ إطلاق معتمد بتوقيت طرابلس. التشويق قبل أسبوعين والقائمة قبل أسبوع. تذكير المقاس قبل يوم. دخول مبكر اختياري 20:39 والإطلاق 21:00 بعد التفعيل.',
      ),
  ],
]
for (const [i, [n, k, en, arabic, caption, capAr, cta, ctAr, shots, asset]] of calendar.entries()) {
  const blocks = []
  for (const [type, w, h] of [
    ['post', 1080, 1350],
    ['story', 1080, 1920],
    ...(i === 1 || i === 4 ? [['cover', 1640, 624]] : []),
  ]) {
    const cover = type === 'cover',
      dark = i % 4 === 0,
      portrait = asset.startsWith('look')
    const page = `<main><div><header>${logo(dark)}<small>PRIVATE STUDY  /  ${String(i + 1).padStart(2, '0')}</small></header><article><h1>${en}</h1><h3 lang="ar" dir="rtl">${arabic}</h3></article></div><img class="scene" src="../public/p/${asset}.webp"><footer>${cta}<span lang="ar" dir="rtl">${ctAr}</span></footer></main>`
    const styles =
      base +
      `main{width:${w}px;height:${h}px;position:relative;background:${dark ? '#01133f' : '#faeddd'};color:${dark ? '#faeddd' : '#01133f'};padding:${cover ? '49px 76px' : '80px 78px'};overflow:hidden}header,footer{display:flex;align-items:center;justify-content:space-between;font:500 27px DM;letter-spacing:1px}.logo{width:164px}h1{font-size:${cover ? 79 : 98}px;line-height:1.06}small{letter-spacing:4px;font-size:17px}h3{font-size:${cover ? 40 : 50}px;font-weight:500;margin-top:14px;text-align:left}article{margin-top:${cover ? 54 : type === 'post' ? 82 : 140}px;width:${cover ? '690px' : '100%'}}.scene{position:absolute;width:${cover ? 620 : 924}px;height:${cover ? 436 : type === 'post' ? 610 : 1000}px;object-fit:${portrait ? 'cover' : 'contain'};object-position:${portrait ? '50% 25%' : 'center'};bottom:${cover ? 86 : type === 'post' ? 158 : 254}px;right:78px}footer{position:absolute;left:78px;right:78px;bottom:${cover ? 36 : 70}px;font-size:34px;letter-spacing:0}`
    const fname = k + '-' + type
    save('social/' + fname + '.html', html(page, styles).replaceAll('../public/', '../../public/'))
    await p.setViewportSize({ width: w, height: h })
    await p.goto(url('social/' + fname + '.html'))
    await p.evaluate(() => document.fonts.ready)
    const overlap = await p.evaluate(
      () =>
        document.querySelector('.scene').getBoundingClientRect().top -
        document.querySelector('article').getBoundingClientRect().bottom,
    )
    if (!cover && overlap < 10) console.log('overlap', fname, overlap)
    await p.screenshot({ path: folder + '/' + fname + '.jpg', quality: 92, type: 'jpeg' })
    blocks.push(fname)
  }
  const body = `<div class="split"><img src="social/${k}-post.jpg"><div><strong>D${n >= 0 ? '+' : ''}${n} · ${k}</strong>${pair(caption, capAr)}<b>${cta} · ${ar(ctAr)}</b></div></div>`
  if (i % 2 === 0)
    campaign.push(['CAMPAIGN    /    ' + (i + 1), 'Launch sequence', 'تسلسل الحملة', body])
  else campaign.at(-1)[3] += body
}
campaign.push([
  'FILM     /     01',
  'A cut between cities',
  'من نيويورك لطرابلس',
  pair(
    '0–3 s • NYC concept. Fingers follow the visor. Cut on the arc to a matching silhouette in a Tripoli shop window. Keep the star on the upper third.',
    '0–3 ثواني • اليد تتبع انحناءة الحافة. نفس الانحناءة في واجهة بطرابلس. خلّي النجمة في الثلث العلوي.',
  ) +
    pair(
      '3–7 s • Selection screen, size checked, hand lowers cap into tissue. Match the circle of the seal to the top button.',
      '3–7 ثواني • اختيار المقاس، نزول الكاب في الورق. دائرة الختم تتحول لزر الكاب.',
    ) +
    pair(
      '7–12 s • Closed shipper crosses frame. Match to a hand receiving the package. Only film a real shipment with documented origin, carrier events and release.',
      '7–12 ثانية • علبة الشحن تعدّي للكادر التالي واليد تستلمها. صوّر مسار حقيقي موثّق فقط وبعد الإذن.',
    ) +
    pair(
      '12–18 s • Lift the lid, read the note and close on the mirror portrait. Silent master, open captions, 9:16 and 4:5 safe crops.',
      '12–18 ثانية • يفتح الغطاء ويقرا الرسالة ونختم بلقطة المراية. نسخة صامتة بعناوين ومقاسات 9:16 و4:5.',
    ),
])
campaign.push([
  'PRODUCTION     /     02',
  'Creator brief',
  'توجيه التصوير',
  pair(
    'One consenting adult, an approved location, a clean lens. Send a 15 s Reel and three stills. Log usage term, creator ID, release, music rights and takedown contact before approval.',
    'شخص بالغ موافق ومكان معتمد وعدسة نظيفة. ريل 15 ثانية وثلاث صور. سجّل المدة والهوية والإذن وحقوق الموسيقى وطلب الإزالة قبل الموافقة.',
  ) +
    pair(
      'Unboxing • show the plain carton with label hidden, lift by the sides, pause on the lid, break the seal and show the crown support. Say “Start with the fit.” Close on a side profile.',
      'فتح العلبة • خبّي الملصق وارفع العلبة من الجوانب. وقفة على الغطاء، افتح الختم وورّي الدعامة. قول «ابدأ بالمقاس». اختم بلقطة جانبية.',
    ) +
    pair(
      'Reels and TikTok • 0–2 s hook, 2–6 s wear, 6–10 s hardware, 10–15 s action. For posts and stories use the matching slug in social/.',
      'ريلز وتيك توك • ثانيتين للبداية، أربع للبس، أربع للتفاصيل وخمس للدعوة. ملفات الستوري والمنشور بنفس اسم الحملة.',
    ) +
    pair(
      'Concept palette • Tripoli sea navy, Benghazi limestone, Misrata steel, Sabha sand, Zawiya olive, Derna terracotta. No manufacturing or affiliation claims.',
      'ألوان مقترحة • طرابلس كحلي البحر، بنغازي حجري، مصراتة فولاذي، سبها رملي، الزاوية زيتوني، درنة طيني. أفكار فقط.',
    ),
])
await render('Launch', campaign)
await browser.close()
