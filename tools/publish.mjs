import fs from 'node:fs'
const prod = process.env.VERCEL_ENV === 'production'
const out = '.deployment'
fs.mkdirSync(out, { recursive: true })
fs.copyFileSync('dist/public/glb-loader.js', out + '/glb-loader.js')
// Deploy a separate static root. Never expose the preview catalog through the CDN.
for (const name of fs.readdirSync('public')) {
  if (
    prod &&
    !/^(?:logo|reverse|favicon|touch)\.png$|^(?:display|latin|arabic)\.woff2$|^(?:style\.css|(?:app|handoff|office|tools|redact|model|mesh|rotate|mirror)\.js|vendor)$/.test(
      name,
    )
  )
    continue
  const file = fs.existsSync('dist/public/' + name) ? 'dist/public/' + name : 'public/' + name
  fs.cpSync(file, out + '/' + name, { recursive: true })
}
if (prod && fs.existsSync(out + '/p')) throw Error('Preview media in production output')
