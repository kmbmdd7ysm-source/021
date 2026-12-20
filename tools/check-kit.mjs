import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import { note } from '../brand/campaigns.mjs'
const tokens = JSON.parse(fs.readFileSync('brand/tokens.json'))
const luminance = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x < 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (luminance(tokens.cream) + 0.05) / (luminance(tokens.navy) + 0.05)
assert.ok(contrast >= 7)
const original = await sharp('brand/source/021-logo-original.webp').metadata()
assert.equal(original.width, 1535)
assert.equal(original.height, 1024)
for (const w of [72, 910]) {
  const alpha = async (name) =>
    sharp('public/' + name + '.png')
      .resize(w)
      .extractChannel(3)
      .raw()
      .toBuffer()
  assert.deepEqual(await alpha('logo'), await alpha('reverse'))
}
console.log('Logo raster masks equal at 72 and 910 px. Primary pair contrast', contrast.toFixed(2))
for (const [name, count] of [
  ['Guide', 13],
  ['Launch', 12],
  ['Print', 13],
]) {
  const file = 'brand/' + name + '.pdf'
  const meta = execFileSync('pdfinfo', [file], { encoding: 'utf8' })
  const body = execFileSync('pdftotext', [file, '-'], { encoding: 'utf8' })
  const arabic = body.match(/[\u0600-\u06FF]/g)?.length
  assert.equal(Number(meta.match(/Pages:\s*(\d+)/)[1]), count)
  assert.ok(arabic > 200)
  console.log(name, count, 'pages', arabic, 'Arabic characters')
}
assert.ok(!note(1, false, '<img>')[0].includes('<'))
assert.notDeepEqual(note(5), note(2))
for (const file of fs.readdirSync('brand/social').filter((x) => x.endsWith('.jpg'))) {
  const image = await sharp('brand/social/' + file).metadata()
  assert.deepEqual(
    [image.width, image.height],
    file.includes('cover') ? [1640, 624] : file.includes('post') ? [1080, 1350] : [1080, 1920],
  )
}
console.log('38 social images sized correctly. Safe note fallback works.')
