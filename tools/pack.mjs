import fs from 'node:fs'
import sharp from 'sharp'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import bwip from 'bwip-js'
import assert from 'node:assert/strict'
const folder = 'brand/pack'
fs.mkdirSync(folder, { recursive: true })
const config = JSON.parse(fs.readFileSync('brand/packaging.json'))
const { envelope: v, clearance: c, board: b, bleed, safe, lidLip, gap } = config
const file = (name, text) => fs.writeFileSync(folder + '/' + name, text)
const mark = (x) => 'data:image/png;base64,' + fs.readFileSync('public/' + x + '.png').toString('base64')
const navy = '#01133f',
  black = '#061226',
  cream = '#faeddd',
  white = '#faf8f3'
const logo = (x, y, w, rev = true) =>
  `<image href="${mark(rev ? 'reverse' : 'logo')}" x="${x}" y="${y}" width="${w}" height="${(w * 244) / 910}"/>`
const rect = (x, y, w, h, color = 'none', extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" ${extra}/>`
const path = (d, color, stroke = 'none', sw = 1) =>
  `<path d="${d}" fill="${color}" stroke="${stroke}" stroke-width="${sw}"/>`
const text = (x, y, s, size = 16, fill = navy) =>
  `<text x="${x}" y="${y}" font-family="Arial,sans-serif" fill="${fill}" font-size="${size}">${s}</text>`
const poly = (p, f) => `<polygon points="${p}" fill="${f}"/>`
function svg(w, h, content, unit = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}${unit}" height="${h}${unit}" viewBox="0 0 ${w} ${h}">${content}</svg>`
}
const index = []
async function graphic(key, en, ar, art, w = 960, h = 700) {
  const raw = svg(w, h, art)
  file(key + '.svg', raw)
  await sharp(Buffer.from(raw))
    .resize(900)
    .png()
    .toFile(folder + '/' + key + '.png')
  index.push([key, en, ar])
}
const bill = []
function net(key, w, d, h, finish) {
  const margin = 20,
    x = h + margin,
    y = h + margin,
    W = w + 2 * x,
    H = d + 2 * y + 15
  const die = `M${x} ${margin}h${w}v${h}h${h}v${d}h-${h}v${h}h-${w}v-${h}h-${h}v-${d}h${h}Z`
  const layout = `<g id="print" opacity=".11">${path(die, finish)}</g><g id="bleed" fill="none" stroke="#23ad67" stroke-width=".25"><path d="${die}" stroke-width="${bleed * 2}" opacity=".18"/></g><g id="cut">${path(die, 'none', '#d73567', 0.26)}</g><g id="fold" stroke="#006cba" stroke-width=".25" stroke-dasharray="3 2">${rect(x, y, w, d)}</g><g id="safe-zone" stroke="#22a363" stroke-width=".22" stroke-dasharray="1 1">${rect(x + safe, y + safe, w - safe * 2, d - safe * 2)}</g><g id="finish">${key.startsWith('PK-SHIPPER') || !key.endsWith('-LID') ? '' : logo(x + w * 0.32, y + d * 0.46, w * 0.36, finish !== black)}</g><g id="dimensions">${text(10, 10, key + '   /   PROVISIONAL    ' + [w, d, h].join(' × ') + ' mm    /    DO NOT TOOL', 4)}${text(12, H - 12, 'CUT  magenta      SCORE  blue      SAFE  green      BLEED  ' + bleed + ' mm     /     board ' + b + ' mm     1:1', 3.7)}${text(x + 10, y + 16, 'INSIDE    ' + w + ' × ' + d + '     /    ' + h + ' wall', 4)}</g>`
  file(key + '-net.svg', svg(W, H, layout, 'mm'))
}
const plan = []
for (const [i, key] of ['single', 'double', 'triple', 'gift', 'black', 'shipper'].entries()) {
  const n = i < 3 ? i + 1 : 1
  const w = (v.width + 2 * c) * n + (n - 1) * (gap + b) + 2 * b + (i === 5 ? 44 : 0),
    d = v.depth + 2 * c + 2 * b + (i === 5 ? 44 : 0),
    h = v.height + 2 * c + b + (i === 5 ? 44 : 0)
  const shade = i === 4 ? black : i === 5 ? '#b49471' : navy
  const sku = 'PK-' + key.toUpperCase()
  bill.push([
    sku,
    n,
    w,
    d,
    h,
    i === 5 ? 'E flute + corner pads' : '2 mm greyboard + dyed wrap',
    i === 4 ? 'blind deboss + magnets' : i === 5 ? 'plain' : 'raised warm foil',
  ])
  net(sku, w, d, h, i === 5 ? white : shade)
  net(sku + '-LID', w + b * 2 + 2, d + b * 2 + 2, lidLip, shade)
  const len = 435 + 88 * (n - 1),
    left = (960 - len - 245) / 2,
    y = 295
  const top = poly(`0,0 ${len},95 ${len + 245},-60 245,-155`, shade)
  const symbol =
    i === 5
      ? `<g transform="matrix(1 ${95 / len} -.71 .45 340 -75)">${rect(0, 0, 155, 146, '#fff')}${text(15, 26, 'LAB  /  TEST', 14)}${Array.from({ length: 38 }, (_, j) => rect(15 + 3 * j, 50, j % 2 ? 1 : 2, 66, black)).join('')}</g>`
      : `<g transform="matrix(1 ${95 / len} -.85 .538 ${len * 0.33 + 140} ${-155 + 68 + 31})" opacity="${i === 4 ? 0.24 : 1}">${logo(0, 0, len * 0.34)}</g>`
  const illustration = `<g transform="translate(${left},${y})"><ellipse cx="380" cy="238" rx="335" ry="43" fill="#775026" opacity=".12"/>${poly(`0,0 ${len},95 ${len},290 0,195`, shade)}${poly(`${len},95 ${len + 245},-60 ${len + 245},135 ${len},290`, shade)}${poly(`${len},95 ${len + 245},-60 ${len + 245},135 ${len},290`, '#01091d66')}${top}${poly(`0,0 ${len},95 ${len + 245},-60 245,-155`, '#ffffff0f')}${symbol}${path(`M0 38l${len} 95 245 -155`, 'none', '#00061d', 4)}${i === 3 ? poly('72,16 108,24 353,-131 317,-139', cream) + poly('72,16 108,24 108,219 72,211', cream) : ''}${i === 4 ? rect(173, 132, 76, 4, '#a28567') : ''}</g>`
  await graphic(
    key,
    sku + '  /  ' + w + ' × ' + d + ' × ' + h + ' mm',
    ['علبة فردية', 'علبة ثنائية', 'علبة ثلاثية', 'هدية', 'الإصدار الداكن', 'الشحن الخارجي'][i],
    rect(0, 0, 960, 700, white) +
      illustration +
      text(45, 55, '021    /    PRIVATE PROTOTYPE', 14) +
      text(45, 655, sku + '     ' + n + ' × CAP', 17) +
      text(684, 655, w + ' × ' + d + ' × ' + h + ' mm', 17),
  )
  plan.push(key)
}
const pattern = `<defs><pattern id="stitch" width="108" height="75" patternUnits="userSpaceOnUse" patternTransform="rotate(-15)">${path('M5 23Q45 9 86 23M5 30Q45 16 86 30', 'none', navy, 1.4)}</pattern></defs>`
const seal = `<circle cx="480" cy="347" r="76" fill="${navy}"/>${logo(432, 334, 96)}`
const parts = [
  [
    'tissue',
    'Visor tissue',
    'ورق حريري',
    pattern +
      rect(80, 80, 800, 540, cream) +
      rect(80, 80, 800, 540, 'url(#stitch)', 'opacity=".16"') +
      seal,
  ],
  [
    'seal',
    'Seal + stickers',
    'ختم وملصقات',
    [-240, 0, 240].map((x) => `<g transform="translate(${x},0)">${seal}</g>`).join(''),
  ],
  [
    'tape',
    'Paper tape',
    'شريط ورقي',
    pattern + rect(45, 270, 870, 150, navy) + [110, 365, 630].map((x) => logo(x, 320, 184)).join(''),
  ],
  [
    'bag',
    'Retail bag',
    'كيس تسوق',
    path('M380 200V150a100 82 0 0 1 200 0v50', 'none', navy, 10) +
      rect(243, 188, 474, 430, navy) +
      logo(368, 378, 224),
  ],
  [
    'dust',
    'Cotton dust bag',
    'كيس قماش',
    path('M265 90Q465 125 695 90L730 590Q490 650 230 590Z', cream, '#cbb899', 3) +
      logo(379, 315, 202, false) +
      path('M180 180 Q270 160 324 159 L638 159 Q760 210 790 345', 'none', navy, 6),
  ],
  [
    'support',
    'Ventilated crown support',
    'دعامة التاج',
    path('M220 475Q255 57 480 80Q705 57 740 475Q480 556 220 475Z', '#d9c09f') +
      path('M480 80Q340 120 365 498 M480 80Q620 120 595 498', 'none', '#907354', 3) +
      rect(464, 177, 32, 92, white),
  ],
  [
    'stand',
    'Fold-up display stand',
    'قاعدة عرض',
    poly('195,472 605,565 835,427 423,334', navy) +
      poly('320,500 440,145 700,242 634,524', cream) +
      poly('440,145 700,242 820,412 570,355', navy) +
      poly('195,472 605,565 605,615 195,522', black) +
      logo(345, 523, 94),
  ],
  [
    'mailer',
    'Protective mailer',
    'غلاف الشحن',
    poly('167,114 793,114 793,595 167,595', '#c7ae8b') +
      poly('167,114 265,240 695,240 793,114', '#af9271') +
      rect(503, 295, 206, 212, white) +
      text(525, 349, 'LAB  /  HOLD', 20),
  ],
  [
    'travel',
    'Hard shell travel case',
    'حافظة سفر',
    rect(160, 160, 640, 384, navy, 'rx="170"') +
      logo(382, 249, 196) +
      path('M160 369H800', 'none', cream, 5) +
      rect(442, 377, 50, 26, cream),
  ],
  [
    'storage',
    'Clear stack · cream base',
    'حافظة شفافة',
    [85, 334]
      .map(
        (y) =>
          rect(231, y, 498, 250, '#e9f1f6', 'stroke="#82909b" stroke-width="4"') +
          rect(231, y + 211, 498, 39, navy) +
          logo(439, y + 219, 82),
      )
      .join(''),
  ],
  [
    'barber',
    'Counter display · mirror + sample riser',
    'عرض الحلاق',
    rect(125, 75, 330, 465, '#c2d2df', 'rx="165" stroke="#01133f" stroke-width="8"') +
      rect(155, 507, 660, 72, navy) +
      logo(390, 523, 150) +
      rect(495, 369, 258, 139, cream) +
      text(551, 418, 'TRY YOUR FIT', 19),
  ],
]
for (const [key, en, ar, art] of parts) {
  await graphic(
    key,
    en,
    ar,
    rect(0, 0, 960, 700, white) + art + text(44, 652, '021   /   ' + en.toUpperCase(), 18),
  )
  bill.push(['PK-' + key.toUpperCase(), 1, '', '', '', 'Supplier sample required', 'Visual prototype'])
}
// A folded triangular support with a tongue and slot, proportioned to the measured crown.
for (const [n, label] of [
  [2, 'DOUBLE'],
  [3, 'TRIPLE'],
]) {
  const key = 'PK-SHIPPER-' + label
  const w = (v.width + 2 * c) * n + (n - 1) * (gap + b) + 2 * b + 44,
    d = v.depth + 2 * c + 2 * b + 44,
    h = v.height + 2 * c + b + 44
  net(key, w, d, h, white)
  net(key + '-LID', w + 2 * b + 2, d + 2 * b + 2, lidLip, white)
  bill.push([key, n, w, d, h, 'E flute + corner pads', 'plain'])
}
{
  const w = Math.floor(v.width * 0.74),
    tab = Math.round(w * 0.36),
    a = Math.round(v.depth * 0.3),
    m = 16
  const L = m + (w - tab) / 2,
    R = L + tab,
    base = m + a * 3
  const cut = `M${m} ${m}h${w}v${3 * a}H${R}v12H${L}v-12H${m}Z`
  const insert = `<g id="print">${text(m + 10, m + 22, 'SADDLE     /     A', 4)}${text(m + 10, m + a + 22, 'FOLD IN     /     B', 4)}${text(m + 10, m + 2 * a + 22, 'LOCK     /     C', 4)}</g>
 <g id="cut">${path(cut, 'none', '#d73567', 0.26)}${rect(L - 1, m + 6, tab + 2, b + 0.5, 'none', 'stroke="#d73567" stroke-width=".24"')}</g>
 <g id="fold">${[1, 2, 3].map((i) => path('M' + (i === 3 ? L : m) + ' ' + (m + i * a) + 'h' + (i === 3 ? tab : w), 'none', '#006cba', 0.25)).join('')}</g>
 <g id="bleed">${path(cut, 'none', '#23ad6730', bleed * 2)}</g>
 <g id="safe-zone">${rect(m + safe, m + safe, w - 2 * safe, 3 * a - 2 * safe, 'none', 'stroke="#22a363" stroke-width=".2" stroke-dasharray="1 1"')}</g>
 <g id="finish">${text(L + 1, base + 6, 'TUCK', 3)}</g>${text(m, 9, 'PK-STAND  /  PROVISIONAL  /  mm  /  HAND SAMPLE ONLY', 3.5)}`
  const raw = svg(w + m * 2, base + 12 + m, insert, 'mm')
  file('PK-STAND-net.svg', raw)
  await sharp(Buffer.from(raw), { density: 144 })
    .png()
    .toFile(folder + '/PK-STAND-net.png')
  const row = bill.find((x) => x[0] === 'PK-STAND')
  row.splice(2, 5, w, a * 3 + 12, b, 'Scored folding board', 'locking tab')
}

const qrText = '021:LAB:NONPERSONAL:DEMO'
const qr = await QRCode.toBuffer(qrText, { width: 600, errorCorrectionLevel: 'H', margin: 4 })
const { data, info } = await sharp(qr).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
assert.equal(jsQR(new Uint8ClampedArray(data), info.width, info.height).data, qrText)
file('qr.png', qr)
file('barcode.svg', bwip.toSVG({ bcid: 'code128', text: '02100000000', includetext: true, height: 12 }))
file('assets.json', JSON.stringify(index, null, 2))
file(
  'costs.csv',
  'SKU,Capacity,W_mm,D_mm,H_mm,Material,Finish,Unit_LYD,Qty,Setup_LYD,Freight_LYD,Total_LYD\n' +
    bill
      .map(
        (a, i) =>
          a.join(',') +
          ',,1,,,"=IF(COUNT(H' +
          (i + 2) +
          ':K' +
          (i + 2) +
          ')=4,H' +
          (i + 2) +
          '*I' +
          (i + 2) +
          '+J' +
          (i + 2) +
          '+K' +
          (i + 2) +
          ',"""")"',
      )
      .join('\n'),
)
console.log(
  'Digital QR round trip verified.',
  index.length,
  'objects',
  plan.length * 2 + 5,
  'layered SVG nets',
)
