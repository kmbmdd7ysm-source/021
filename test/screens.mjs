import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import fs from 'node:fs'
import sharp from 'sharp'
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
const base = process.env.BASE || 'http://127.0.0.1:3102'
const dir = 'evidence/screens'
fs.mkdirSync(dir, { recursive: true })
const issues = [],
  results = [],
  errors = []
const langs = ['en', 'ar'],
  widths = [320, 390, 430, 768, 1024, 1440, 1920]
const urls = [
  '',
  'shop',
  'product/C1-58',
  'bag',
  'checkout',
  'discover',
  'account',
  'search',
  'fit',
  'orders',
  'compare',
  'club',
  'gift',
  'favorites',
  'custom',
  'mirror/C1-56',
  'finder',
  'match',
  'wardrobe',
  'team-orders',
  'styles',
  'teams',
  'edit',
  'community',
  'support',
  'care',
  'shipping',
  'color',
  'returns',
  'contact',
  'policies',
  'story',
  'drops',
  'launch',
  'advisor',
  'visual',
  'stylist',
  'equipment',
  'showcase',
  'collections',
  'brands',
  'ready',
  'new',
  'cv',
  'hunt',
  'battle',
  'access',
  'barber',
  'local',
  'people',
  'journey',
  'teaser',
  'streets',
  'city',
  'first-drop',
]
try {
  for (const lang of langs) {
    const context = await b.newContext({
      viewport: { width: 390, height: 850 },
      reducedMotion: 'reduce',
    })
    const p = await context.newPage()
    p.on('pageerror', (err) => errors.push(err.message))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()])
    })
    await p.goto(base + '/' + lang + '/product/C1-58')
    await p.locator('[action$="/add"] button').click()
    for (const path of urls) {
      const target = base + '/' + lang + '/' + path
      const res = await p.goto(target)
      if (res.status() !== 200) continue
      await p.evaluate(async () => {
        for (const i of document.images) i.loading = 'eager'
        await document.fonts.ready
        await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
      })
      const name = path.replace('/', '-') || 'home'
      const sample = urls.indexOf(path) < 6
      if (sample || path === 'custom' || path === 'cv' || path === 'search') {
        const ax = await new AxeBuilder({ page: p })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
        for (const v of ax.violations)
          issues.push([lang, path, v.id, v.nodes.slice(0, 2).map((n) => n.target)])
      }
      for (const width of sample ? widths : [320, 1440]) {
        await p.setViewportSize({ width, height: width > 1024 ? 970 : 844 })
        const state = await p.evaluate(() => [
          document.documentElement.scrollWidth,
          document.querySelectorAll('img.missing').length,
          document.querySelectorAll('main>section').length,
        ])
        if (state[0] > width || state[1] || (path === '' && state[2] !== 5))
          issues.push([lang, path, width, state])
        results.push([lang, name, width, ...state])
        if (sample) {
          const jpg = await p.screenshot({ fullPage: true, type: 'jpeg', quality: 84 })
          await sharp(jpg).toFile(dir + '/' + lang + '-' + name + '-' + width + '.jpg')
        }
      }
    }
    await context.close()
    console.log(lang, results.length, issues.length, errors.length)
  }
} finally {
  await b.close()
  fs.writeFileSync('evidence/screens.json', JSON.stringify({ results, issues, errors }, null, 1))
  console.log(JSON.stringify({ issues, errors }).slice(0, 1500))
}
