import sharp from 'sharp'
import fs from 'node:fs'
const {
  data,
  info: { width, height },
} = await sharp('brand/source/021-logo-original.webp')
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
const histogram = {}
for (let i = 0; i < data.length; i += 3) {
  const k = data.toString('hex', i, i + 3)
  histogram[k] = (histogram[k] || 0) + 1
}
const top = Object.entries(histogram).sort((a, b) => b[1] - a[1])
const [cream, navy] = [top[0][0], top.find(([k]) => parseInt(k.slice(0, 2), 16) < 10)[0]]
let l = width,
  r = 0,
  t = height,
  b = 0
for (const [name, hex] of [
  ['logo', navy],
  ['reverse', cream],
]) {
  const raw = Buffer.alloc(width * height * 4)
  for (let i = 0; i < data.length / 3; i++) {
    const x = i % width,
      y = Math.floor(i / width)
    const a = Math.max(0, Math.min(255, Math.round(((237 - data[3 * i + 1]) * 255) / 218)))
    if (a < 19) continue
    Buffer.from(hex, 'hex').copy(raw, i * 4)
    raw[i * 4 + 3] = a > 241 ? 255 : a
    l = Math.min(l, x)
    r = Math.max(r, x)
    t = Math.min(t, y)
    b = Math.max(b, y)
  }
  await sharp(raw, { raw: { width, height, channels: 4 } })
    .extract({ left: l, top: t, width: r - l + 1, height: b - t + 1 })
    .png()
    .toFile('public/' + name + '.png')
}
const tokens = {
  navy: '#' + navy,
  cream: '#' + cream,
  ink: '#061226',
  ivory: '#faf8f3',
  fonts: ['DM Sans', 'Noto Sans Arabic'],
  bounds: [l, t, r, b],
  modes: top.slice(0, 6),
}
fs.writeFileSync('brand/tokens.json', JSON.stringify(tokens, null, 2))
for (const [size, name] of [
  [64, 'favicon'],
  [1080, 'avatar'],
  [512, 'touch'],
]) {
  const mark = await sharp('public/reverse.png')
    .resize(Math.floor(size * 0.77))
    .png()
    .toBuffer()
  await sharp({ create: { width: size, height: size, channels: 3, background: tokens.navy } })
    .composite([{ input: mark }])
    .png()
    .toFile('public/' + name + '.png')
}
for (const [name, subset] of [
  ['dm-sans', 'latin'],
  ['noto-sans-arabic', 'arabic'],
]) {
  const base = 'node_modules/@fontsource-variable/' + name
  fs.copyFileSync(base + '/LICENSE', 'brand/' + name + '-OFL.txt')
  fs.copyFileSync(
    base + '/files/' + name + '-' + subset + '-wght-normal.woff2',
    'public/' + subset + '.woff2',
  )
}
console.log(tokens)
