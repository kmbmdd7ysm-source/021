import fs from 'node:fs'
const prod = process.env.VERCEL_ENV === 'production'
const out = '.deployment'
fs.mkdirSync(out, { recursive: true })
fs.copyFileSync('dist/public/glb-loader.js', out + '/glb-loader.js')
// Only explicitly enabled demo releases carry the approved display assets.
const browse = prod && process.env.CV021_MODE === 'browse'
const review =
  process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_GIT_COMMIT_REF === 'refine/021-storefront'
if (browse) {
  fs.mkdirSync(out + '/p', { recursive: true })
  for (const name of [
    'hero',
    'hero-sm',
    'look0',
    'look1',
    ...Array.from({ length: 9 }, (_, i) => [String(i), i + 'b']).flat(),
  ]) {
    fs.copyFileSync('public/p/' + name + '.webp', out + '/p/' + name + '.webp')
  }
}
if (browse || review) {
  fs.mkdirSync(out + '/pack', { recursive: true })
  for (const name of ['single', 'double', 'triple', 'gift', 'black'])
    fs.copyFileSync('brand/pack/' + name + '.png', out + '/pack/' + name + '.png')
}
for (const name of fs.readdirSync('public')) {
  if (
    prod &&
    !/^(?:logo|reverse|favicon|touch)\.png$|^(?:display|latin|arabic)\.woff2$|^(?:(?:style|shopper)\.css|(?:shopper|app|handoff|office|tools|redact|model|mesh|rotate|mirror)\.js|vendor)$/.test(
      name,
    )
  )
    continue
  const file = fs.existsSync('dist/public/' + name) ? 'dist/public/' + name : 'public/' + name
  fs.cpSync(file, out + '/' + name, { recursive: true })
}
if (prod && !browse && (fs.existsSync(out + '/p') || fs.existsSync(out + '/pack')))
  throw Error('Preview media in production output')
