import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'

test('Browse publication preserves full photos, bounds card files and restricts production output', async (t) => {
  const dir = fs.mkdtempSync(join(tmpdir(), '021-publish-'))
  const root = process.cwd()
  const vars = ['VERCEL_ENV', 'VERCEL_GIT_COMMIT_REF', 'CV021_MODE']
  const before = new Map(vars.map((k) => [k, process.env[k]]))
  t.after(() => {
    process.chdir(root)
    for (const [k, v] of before)
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    fs.rmSync(dir, { recursive: true, force: true })
  })
  process.chdir(dir)
  const caps = 'public/p/caps/'
  fs.mkdirSync(caps, { recursive: true })
  fs.mkdirSync('dist/public', { recursive: true })
  fs.mkdirSync('brand')
  fs.symlinkSync(join(root, 'brand/pack'), 'brand/pack')
  for (const id of [
    ...['01', '73', '66', '22', '82', '87', '60', '27', '23'].flatMap((k) => [k + '-1', k + '-2']),
    '82-8',
    '75-4',
  ]) {
    const file = caps + id + '.webp'
    fs.copyFileSync(join(root, file), file)
  }
  fs.writeFileSync('public/app.js', 'original')
  fs.writeFileSync('dist/public/app.js', 'built')
  fs.writeFileSync('dist/public/glb-loader.js', 'loader')
  fs.writeFileSync('public/unlisted.fixture', 'not for production')
  fs.copyFileSync(join(root, 'public/logo.png'), 'public/logo.png')
  const out = '.deployment/'
  const exists = (name) => fs.existsSync(out + name)
  const same = (name, source) =>
    assert.ok(fs.readFileSync(out + name).equals(fs.readFileSync(source)), name)
  process.env.VERCEL_ENV = 'production'
  process.env.CV021_MODE = 'browse'
  await import('../../tools/publish.mjs?browse')
  assert.ok(!exists('unlisted.fixture'))
  same('logo.png', 'public/logo.png')
  same('app.js', 'dist/public/app.js')
  same('glb-loader.js', 'dist/public/glb-loader.js')
  same('p/hero.webp', caps + '01-1.webp')
  same('p/8b.webp', caps + '23-2.webp')
  same('p/look0.webp', caps + '82-8.webp')
  same('p/look1.webp', caps + '75-4.webp')
  same('p/caps/01-1.webp', caps + '01-1.webp')
  const { width, height, format } = await sharp(out + 'p/small/01-1.webp').metadata()
  assert.equal(Math.max(width, height), 520)
  assert.equal(format, 'webp')
  same('pack/gift.png', 'brand/pack/gift.png')
  process.env.CV021_MODE = 'prelaunch'
  await assert.rejects(import('../../tools/publish.mjs?stale-media'), /Preview media/)
  fs.rmSync(out + 'p', { recursive: true })
  await assert.rejects(import('../../tools/publish.mjs?stale-packaging'), /Preview media/)
  fs.rmSync(out + 'pack', { recursive: true })
  await import('../../tools/publish.mjs?closed')
  assert.ok(!exists('pack') && !exists('p') && !exists('unlisted.fixture'))
  process.env.VERCEL_ENV = 'preview'
  process.env.VERCEL_GIT_COMMIT_REF = 'test/preview'
  await import('../../tools/publish.mjs?ordinary-preview')
  assert.ok(!exists('pack'))
  process.env.VERCEL_GIT_COMMIT_REF = 'refine/021-storefront'
  await import('../../tools/publish.mjs?review')
  same('pack/triple.png', 'brand/pack/triple.png')
  assert.ok(!exists('p/small'))
})
