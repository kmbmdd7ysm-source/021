import { build } from 'esbuild'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
export async function handoff({ root, base, scope, issuer }) {
  const cv = 'https://cv.example.invalid',
    shop = 'https://shop.example.invalid'
  assert.equal(base, 'http://127.0.0.1:3166')
  const bundle = await build({
    stdin: {
      contents: `import {createRoot} from 'react-dom/client';import Page from './app/[locale]/app/021/page.tsx';localStorage.setItem('cv.scope',JSON.stringify(${JSON.stringify(scope)}));createRoot(document.getElementById('root')).render(<Page />)`,
      resolveDir: root + '/apps/web',
      loader: 'tsx',
    },
    bundle: true,
    platform: 'browser',
    write: false,
    jsx: 'automatic',
    define: {
      'process.env.NEXT_PUBLIC_CV021_ORIGIN': JSON.stringify(shop),
      'process.env.NEXT_PUBLIC_API_BASE_URL': JSON.stringify(cv + '/api'),
      'process.env.NODE_ENV': '"production"',
    },
    plugins: [
      {
        name: 'scoped-fixture',
        setup(b) {
          b.onResolve(
            { filter: /^(next\/navigation|@\/components\/(auth-provider|scope-context))$/ },
            () => ({ path: 'test', namespace: 'trial' }),
          )
          b.onResolve({ filter: /^@\/lib\/api$/ }, () => ({ path: root + '/apps/web/lib/api.ts' }))
          b.onLoad({ filter: /.*/, namespace: 'trial' }, () => ({
            contents:
              "export function useAuth(){return {accessToken:'local-fixture'}} export function useScope(){return {activeScope:{brandPublicId:'BR-021',brandCode:'021',businessUnitCode:'021',legalEntityCode:'021'}}} export function useParams(){return {locale:location.pathname.split('/')[1]}}",
          }))
        },
      },
    ],
  })
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
  try {
    for (const lang of ['ar', 'en']) {
      const page = await browser.newPage()
      page.setDefaultTimeout(8000)
      const errors = []
      let invoked = 0
      page.on('pageerror', (e) => errors.push(e.name))
      await page.route('**/*', async (r) => {
        const req = r.request(),
          url = new URL(req.url())
        if (url.origin === shop) {
          const headers = await req.allHeaders()
          if (req.method() === 'POST') assert.equal(headers.origin, shop)
          const ret = await fetch(base + url.pathname + url.search, {
            method: req.method(),
            body: req.postDataBuffer(),
            redirect: 'manual',
            headers: {
              cookie: headers.cookie || '',
              origin: headers.origin || '',
              'content-type': headers['content-type'] || '',
              'x-forwarded-proto': 'https',
              'sec-fetch-site': headers['sec-fetch-site'] || 'none',
            },
          })
          const out = Object.fromEntries(ret.headers)
          if (ret.headers.has('set-cookie')) out['set-cookie'] = ret.headers.getSetCookie().join('\n')
          if (out.location?.startsWith('/')) out.location = shop + out.location
          return r.fulfill({
            status: ret.status,
            headers: out,
            body: Buffer.from(await ret.arrayBuffer()),
          })
        }
        if (url.origin !== cv) return r.abort()
        if (url.pathname === '/bundle.js')
          return r.fulfill({ contentType: 'application/javascript', body: bundle.outputFiles[0].text })
        if (url.pathname === '/' + lang + '/app/021')
          return r.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><div id="root"></div><script src="/bundle.js"></script>',
          })
        if (url.pathname === '/api/v1/cv021/ticket') {
          assert.equal(req.method(), 'POST')
          assert.equal(req.headers()['authorization'], 'Bearer local-fixture')
          assert.equal(req.headers()['x-cv-brand-id'], 'BR-021')
          assert.equal(req.headers()['x-cv-legal-entity-id'], scope.legalEntityPublicId)
          assert.equal(req.headers()['x-cv-business-unit-id'], scope.businessUnitPublicId)
          assert.equal(req.headers()['x-cv-location-id'], undefined)
          invoked++
          return r.fulfill({ json: await issuer(req.postDataJSON().challenge) })
        }
        return r.fulfill({ status: 404 })
      })
      await page.goto(cv + '/' + lang + '/app/021')
      await page.locator('a').click()
      await page.locator('[data-office]').waitFor()
      assert.equal(page.url(), shop + '/' + lang + '/cv')
      assert.equal(invoked, 1)
      assert.deepEqual(errors, [])
      assert(
        (await page.context().cookies(shop)).filter(
          (c) =>
            ['cv021grant', 'cv021staff'].includes(c.name) &&
            c.secure &&
            c.httpOnly &&
            c.sameSite === 'Strict',
        ).length === 2,
      )
      await page.close()
      console.log(
        'PASS',
        lang,
        'Chromium · merged CV React page and authorizedFetch, browser challenge, Nest issuer, automatic fragment clearance, form submission, secure staff cookies and office. In-process routing with fixture session.',
      )
    }
  } finally {
    await browser.close()
  }
}
