import fs from 'node:fs'
const prod = process.env.VERCEL_ENV === 'production'
const out = '.deployment'
fs.mkdirSync(out, { recursive: true })
fs.copyFileSync('dist/public/glb-loader.js', out + '/glb-loader.js')
// Approved catalog media accompanies the showcase, connected catalog and authorized launch.
const browse =
  prod &&
  (['browse', 'catalog'].includes(process.env.CV021_MODE) ||
    (process.env.CV021_MODE === 'live' && process.env.CV021_RELEASE === 'approved'))
const review =
  process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_GIT_COMMIT_REF === 'refine/021-storefront'
if (browse) {
  const { default: sharp } = await import('sharp')
  const root = out + '/p/'
  fs.cpSync('public/p/caps', root + 'caps', { recursive: true })
  fs.mkdirSync(root + 'small', { recursive: true })
  // Lightweight cards and thumbnails. Details and zoom use the full file.
  const photos = fs.readdirSync(root + 'caps').filter((file) => file.endsWith('.webp'))
  for (let i = 0; i < photos.length; i += 4)
    await Promise.all(
      photos.slice(i, i + 4).map((file) =>
        sharp(root + 'caps/' + file)
          .resize(520, 520, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 88 })
          .toFile(root + 'small/' + file),
      ),
    )
  // Existing campaign pages use these fixed image slots.
  const aliases = { hero: '01-1', 'hero-sm': '01-1', look0: '82-8', look1: '75-4' }
  for (const [i, folder] of ['01', '73', '66', '22', '82', '87', '60', '27', '23'].entries()) {
    aliases[i] = folder + '-1'
    aliases[i + 'b'] = folder + '-2'
  }
  for (const [alias, image] of Object.entries(aliases))
    fs.copyFileSync(root + 'caps/' + image + '.webp', root + alias + '.webp')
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
