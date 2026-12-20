import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
const files = [
  'README.md',
  'docs/INTEGRATION.md',
  'docs/RUNBOOK.md',
  'docs/VERIFICATION.md',
  'brand/INDEX.md',
  'brand/pack/ASSEMBLY.md',
  'RESUME.md',
]
let count = 0
for (const key of files)
  for (const m of fs.readFileSync(key, 'utf8').matchAll(/\]\(([^)]+)\)/g)) {
    if (!m[1].startsWith('http')) {
      assert.ok(fs.existsSync(path.resolve(path.dirname(key), m[1])), key + ' ' + m[1])
      count++
    }
  }
console.log('PASS · ' + count + ' internal documentation links resolve')
const logo = fs.readFileSync('brand/source/021-logo-original.webp')
assert.equal(
  createHash('sha256').update(logo).digest('hex'),
  'bc539e6ed334f29897ced5ebd6a6df92b4968afb8b3f78bf7c57f6d2ac77b12c',
)
console.log('PASS · original logo digest')
const data = JSON.parse(fs.readFileSync('evidence/screens.json'))
assert.equal(data.results.length, 280)
assert.equal(data.issues.length + data.errors.length, 0)
assert.equal(fs.readdirSync('evidence/screens').filter((f) => f.endsWith('.jpg')).length, 84)
console.log('PASS · 280 measurements, no recorded issues or route errors, 84 captures')
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 } })
  const source = fs
    .readFileSync('MATRIX.html', 'utf8')
    .replace(
      /public\/(?:logo\.png|latin\.woff2|arabic\.woff2)/g,
      (key) =>
        'data:' +
        (key.endsWith('.png') ? 'image/png' : 'font/woff2') +
        ';base64,' +
        fs.readFileSync(key).toString('base64'),
    )
  await page.setContent(source)
  assert.equal(await page.locator('details').count(), 58)
  await page.locator('#query').fill('F49')
  assert.ok(await page.locator('details[data-id=F49]').isVisible())
  await page.locator('#query').fill('')
  await page.locator('#status').selectOption('verified local')
  const expected = Object.entries(JSON.parse(fs.readFileSync('docs/matrix.json'))).filter(
    ([k, v]) => k.startsWith('F') && v.state === 'verified local',
  ).length
  assert.equal(await page.locator('details:visible').count(), expected)
  await page.locator('#toggle').click()
  assert.equal(await page.locator('details[open]').count(), expected)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  console.log(
    'PASS · offline record filters, ' +
      expected +
      ' feature rows verified locally, 58 rows total, mobile view',
  )
} finally {
  await b.close()
}
