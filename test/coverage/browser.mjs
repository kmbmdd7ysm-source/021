import { chromium } from 'playwright'
import { randomUUID } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { assert } from './support.mjs'
import { lab } from './lab.mjs'

export async function browser(t) {
  const instrument = process.env.COV_DIR
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  t.after(() => b.close())
  const runtime = await lab(t)
  const { url } = runtime
  async function open(t, path, init, options = {}) {
    const p = await b.newPage({
      viewport: { width: 640, height: 760 },
      reducedMotion: 'reduce',
      ...options,
    })
    const errors = []
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url())
      if (u.origin !== url) return r.abort()
      if (u.pathname === '/glb-loader.js')
        return r.fulfill({ path: 'dist/public/glb-loader.js', contentType: 'application/javascript' })
      if (instrument && /^\/[a-z]+\.js$/.test(u.pathname)) {
        const file = join(instrument, 'code', 'public_' + u.pathname.slice(1) + '.mjs')
        if (existsSync(file)) return r.fulfill({ path: file, contentType: 'application/javascript' })
      }
      return r.continue()
    })
    const save = (hits) => {
      if (hits)
        writeFileSync(
          join(instrument, 'extra', 'browser-' + randomUUID() + '.json'),
          JSON.stringify(hits),
        )
    }
    if (instrument) {
      await p.exposeFunction('savePageHits', (raw) => save(JSON.parse(raw)))
      await p.addInitScript(() => {
        const key = 'test:previousPageCoverage'
        const previous = sessionStorage.getItem(key)
        if (previous) {
          sessionStorage.removeItem(key)
          void globalThis.savePageHits(previous)
        }
        addEventListener('pagehide', () => {
          if (globalThis.__coverage__)
            sessionStorage.setItem(key, JSON.stringify(globalThis.__coverage__))
        })
      })
    }
    const collect = async () => {
      if (instrument && !p.isClosed()) save(await p.evaluate(() => globalThis.__coverage__))
    }
    t.after(async () => {
      try {
        await collect()
      } finally {
        await p.close()
      }
      assert.deepEqual(errors, [])
    })
    if (init) await init(p)
    const go = async (route) => {
      await p.evaluate(() => document.activeViewTransition?.finished.catch(() => {}))
      const res = await p.goto(url + route)
      assert.equal(res.status(), 200, route)
      await p.evaluate(() => document.activeViewTransition?.finished.catch(() => {}))
    }
    await go(path)
    return { p, collect, go }
  }
  return { ...runtime, open }
}
