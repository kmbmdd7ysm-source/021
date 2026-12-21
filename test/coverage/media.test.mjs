import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// The media library enumerates local filenames once, when the module is loaded.
// Use an isolated directory to validate access to metadata only, without opening media.
test('Marketing can select a local silent clip only for a licensed poster', async (t) => {
  const root = process.cwd(),
    dir = mkdtempSync(join(tmpdir(), '021-licensed-'))
  t.after(() => {
    process.chdir(root)
    rmSync(dir, { recursive: true, force: true })
  })
  process.chdir(dir)
  delete process.env.CV021_API_ORIGIN
  delete process.env.VERCEL_ENV
  mkdirSync('public/p', { recursive: true })
  for (const file of ['trial.webm', 'poster.webp', 'foreign.txt']) writeFileSync('public/p/' + file, '')
  const { draft, films } = await import('../../src/content.ts')
  const { seed, user, ctx } = await import('./support.mjs')
  const { office } = await import('../../src/office.ts')
  const d = seed()
  assert.deepEqual(films, ['trial.webm'])
  const data = {
    slot: 'poster',
    en: 'Trial',
    ar: 'تجريبي',
    start: '2026-01-01T00:00',
    end: '2028-01-01T00:00',
    link: 'shop',
    image: 'poster.webp',
    film: 'trial.webm',
  }
  for (const patch of [
    {},
    { slot: 'story', rights: 'license' },
    { film: 'unlisted.mp4', rights: 'license' },
  ])
    assert.throws(() => draft(d, user, { ...data, ...patch }))
  const revision = draft(d, user, { ...data, rights: 'license' })
  assert.equal(revision.data.film, 'trial.webm')
  const panel = office(ctx(d, 'cv', { tab: 'content' }, 'marketing'))
  assert.match(panel, /Silent clip/)
  assert.match(panel, /trial\.webm/)
})
