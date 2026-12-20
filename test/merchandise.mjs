import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { seed } from '../src/model.ts'
import { context } from '../src/ui.ts'
import { commerce, home } from '../src/shop.ts'
import { operate } from '../src/office.ts'

const origin = 'https://media.example.invalid'
process.env.CV021_MEDIA_ORIGIN = origin
const d = seed(),
  key = 'C1-56'
d.variants[key].publication = 'published'
const admin = context(d, 'user', 'en', 'cv', {}, 'csrf', 'owner', 'staff')
const bind = {
  op: 'studio',
  key,
  reason: 'License test',
  rights: 'internal trial',
  film: origin + '/021/shoot/look.mp4',
  mesh: origin + '/021/shoot/cap.glb',
}
assert.throws(() => operate({ ...admin, role: 'warehouse' }, bind))
for (const mesh of [
  origin + '/unrelated.glb',
  origin + '/021/../a.glb',
  origin + '.other.invalid/021/b.glb',
  origin + '/021/b.glb?user=1',
])
  assert.throws(() => operate(admin, { ...bind, mesh }))
operate(admin, bind)
operate(admin, {
  op: 'layout',
  key: 'slots',
  slot: 'poster',
  showcase: key,
  reason: 'Trial content',
  link: 'shop',
  image: '0.webp',
  en: 'Studio',
  ar: 'استوديو',
  start: '2024-01-01T00:00',
  end: '2099-01-01T00:00',
})
const draft = Object.values(d.rows).find((x) => x.kind === 'layout' && x.data.showcase === key)
operate(admin, { op: 'schedule', key: draft.id, reason: 'Review assets' })
const render = () => commerce(context(d, 'buyer', 'en', 'product/' + key, {}, 'csrf'))
const html = render()
assert(html.includes(bind.film) && html.includes(bind.mesh) && !html.includes(bind.rights))
assert(home(context(d, 'buyer', 'ar', '', {}, 'csrf')).includes(bind.mesh))
operate(admin, { ...bind, remove: 'yes' })
assert(!render().includes(bind.mesh))
const json = Buffer.from(
  JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [
      { componentType: 5126, count: 3, type: 'VEC3', bufferView: 0, min: [-1, 0, 0], max: [1, 1, 0] },
    ],
  }),
)
const size = Math.ceil(json.length / 4) * 4
const file = Buffer.alloc(28 + size + 36, 32)
for (const [at, x] of [
  [0, 0x46546c67],
  [4, 2],
  [8, file.length],
  [12, size],
  [16, 0x4e4f534a],
  [20 + size, 36],
  [24 + size, 0x004e4942],
])
  file.writeUInt32LE(x, at)
json.copy(file, 20)
Buffer.from(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 1, 0]).buffer).copy(file, 28 + size)
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.name))
  let requested = 0
  await page.route('**/*', (r) => {
    const url = new URL(r.request().url())
    if (url.href === bind.mesh) {
      requested++
      return r.fulfill({
        body: file,
        contentType: 'model/gltf-binary',
        headers: { 'access-control-allow-origin': '*', 'content-length': String(file.length) },
      })
    }
    if (url.origin !== 'https://shop.example.invalid') return r.abort()
    if (url.pathname === '/en/product/' + key) return r.fulfill({ body: html, contentType: 'text/html' })
    if (
      ['/glb-loader.js', '/mesh.js', '/app.js', '/rotate.js', '/model.js', '/vendor/three.js'].includes(
        url.pathname,
      )
    )
      return r.fulfill({
        body: readFileSync((url.pathname.includes('vendor') ? 'public' : 'dist/public') + url.pathname),
        contentType: 'text/javascript',
      })
    return r.fulfill({ status: 404 })
  })
  await page.goto('https://shop.example.invalid/en/product/' + key)
  assert.equal(requested, 0)
  await page.locator('[data-rotate]').click()
  await page.locator('#spin[open]').waitFor({ timeout: 8000 })
  assert.equal(requested, 1)
  await page.locator('#spin input').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#spin input').inputValue(), '326')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.activeElement === document.querySelector('[data-rotate]'))
  assert.deepEqual(errors, [])
  console.log(
    'PASS scoped video and GLB references, rights, publish, revoke, delayed local GLB rendering, rotation, Escape and focus',
  )
} finally {
  await browser.close()
}
