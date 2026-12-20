import fs from 'node:fs'
import assert from 'node:assert/strict'
const root = 'brand/pack/'
const read = (x) => fs.readFileSync(root + x, 'utf8')
const {
  envelope: v,
  clearance: c,
  board: b,
  bleed,
  safe,
  gap,
  lidLip,
} = JSON.parse(read('../packaging.json'))
assert(
  [v.width, v.depth, v.height, c, b, bleed, safe, gap, lidLip].every(
    (x) => typeof x === 'number' && x > 0 && Number.isFinite(x),
  ),
)
assert(c > b && gap > b && safe >= bleed && c >= safe)
const tray = (n) => [
  (v.width + 2 * c) * n + (gap + b) * (n - 1) + 2 * b,
  v.depth + 2 * c + 2 * b,
  v.height + 2 * c + b,
]
const rows = [
  [
    'Drawing',
    'Flat sheet W mm',
    'Flat sheet H mm',
    'Panel W mm',
    'Panel D mm',
    'Wall or board mm',
    'Stock',
    'Release status',
  ],
]
function inspect(code, w, h, W, D, H, part) {
  const svg = read('PK-' + code + '-net.svg')
  for (const id of ['cut', 'fold', 'bleed', 'safe-zone', 'print', 'finish'])
    assert(svg.includes('id="' + id + '"'), code + ' ' + id)
  const [, width, height] = svg.match(/width="([\d.]+)mm" height="([\d.]+)mm"/)
  assert(Math.abs(+width - w) < 0.001 && Math.abs(+height - h) < 0.001, code)
  rows.push([code, width, height, W, D, H, part, 'HOLD FOR SAMPLE'])
}
for (const [code, n] of Object.entries({
  SINGLE: 1,
  DOUBLE: 2,
  TRIPLE: 3,
  BLACK: 1,
  GIFT: 1,
  SHIPPER: 1,
  'SHIPPER-DOUBLE': 2,
  'SHIPPER-TRIPLE': 3,
})) {
  const outer = code.startsWith('SHIPPER')
  const [W, D, H] = tray(n).map((x) => x + (outer ? 44 : 0))
  for (const lid of [false, true]) {
    const w = W + (lid ? b * 2 + 2 : 0),
      d = D + (lid ? b * 2 + 2 : 0),
      h = lid ? lidLip : H
    inspect(
      code + (lid ? '-LID' : ''),
      w + 2 * h + 40,
      d + 2 * h + 55,
      w,
      d,
      h,
      outer ? 'E flute candidate' : 'Wrapped greyboard',
    )
  }
}
const stand = Math.floor(v.width * 0.74),
  panel = Math.round(v.depth * 0.3),
  tongue = Math.round(stand * 0.36)
assert(stand + 2 * safe < tray(1)[0] && panel * 3 + 12 + 2 * safe < tray(1)[1])
assert(tongue + 2 + safe * 2 < stand && b + 0.5 < 12)
inspect('STAND', stand + 32, panel * 3 + 44, stand, panel * 3 + 12, b, 'Scored board')
const net = read('PK-STAND-net.svg')
assert(net.includes('width="' + (tongue + 2) + '" height="' + (b + 0.5) + '"'))
const dims = rows.map((r) => r.join(',')).join('\n') + '\n'
fs.writeFileSync(root + 'engineering.csv', dims)
const height = tray(1)[2] - b - safe,
  depth = tray(1)[1] - 2 * b - safe,
  foot = gap / 2,
  W = depth + 40,
  H = height + foot + 40
const vector = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">
<g id="dimensions" font-family="sans-serif" fill="#01133f" font-size="3.4"><text x="20" y="11">021 / INTERNAL DIVIDER · ${depth} × ${height} mm + ${foot} mm tab · HAND SAMPLE</text><text x="20" y="${H - 9}">90° inward · one per gap · bare board · check liner and visor clearance</text></g>
<g id="cut" stroke="#d73567" fill="none" stroke-width=".25"><rect x="20" y="20" width="${depth}" height="${height + foot}"/></g>
<g id="fold" stroke="#006cba" stroke-width=".25"><path d="M20 ${20 + height}h${depth}"/></g>
<g id="safe-zone" stroke="#22a363" stroke-width=".2" stroke-dasharray="1 1" fill="none"><rect x="${20 + safe}" y="${20 + safe}" width="${depth - safe * 2}" height="${height - safe * 2}"/></g></svg>`
fs.writeFileSync(root + 'divider.svg', vector + '\n')
console.log(
  'PASS ·',
  rows.length - 1,
  'dimensioned layered tray, lid and stand drawings. Divider flat sheet',
  W,
  '×',
  H,
  'mm. Nominal stand tongue',
  tongue,
  'mm, slot',
  tongue + 2,
  '×',
  b + 0.5,
  'mm. Physical release held.',
)
