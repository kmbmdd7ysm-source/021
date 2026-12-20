import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ viewport: { width: 1024, height: 880 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(9000)
  const requests = []
  p.on('request', (r) => requests.push(r.url()))
  await p.goto((process.env.BASE || 'http://127.0.0.1:3102') + '/en/')
  assert.ok(!requests.some((x) => /face.task|three.js/.test(x)))
  await p.locator('[data-rotate]').click()
  await p.waitForSelector('#spin[open]')
  await p.locator('#spin [type=range]').focus()
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.inputValue('#spin [type=range]'), '326')
  await p.screenshot({ path: 'evidence/rotate.jpg', quality: 90 })
  await p.keyboard.press('Escape')
  assert.ok(await p.locator('[data-rotate]').evaluate((el) => el === document.activeElement))
  await p.locator('[data-open=drawer]').click()
  await p.keyboard.press('Escape')
  assert.ok(await p.locator('[data-open=drawer]').evaluate((el) => el === document.activeElement))
  console.log('PASS · delayed 3D load, keyboard rotation, Escape handling, menu and dialog focus return')
} finally {
  await b.close()
}
