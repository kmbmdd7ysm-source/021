import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const page = await b.newPage()
  await page.route('**/qa.webp', (r) => r.fulfill({ path: 'test/person.webp' }))
  page.on('pageerror', (e) => console.log('js error', e.message))
  page.on('console', (m) => console.log(m.type(), m.text().slice(0, 160)))
  page.on('response', (r) => {
    if (!r.ok()) console.log(r.url(), r.status())
  })
  await page.goto('http://127.0.0.1:3102/en/mirror/C1-56')
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const source = new Image()
    source.src = '/qa.webp'
    await source.decode()
    const paint = () => canvas.getContext('2d').drawImage(source, 0, 0, 800, 600, 0, 0, 640, 480)
    paint()
    setInterval(paint, 150)
    window.streamTest = canvas.captureStream(8)
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: async () => window.streamTest },
    })
  })
  await page.click('[data-start]')
  await page.waitForSelector('#capture:not([hidden])', { timeout: 25000 })
  await page.waitForTimeout(1300)
  await page.click('[data-snap]')
  await page.selectOption('[name=cap]', '1')
  await page.waitForTimeout(600)
  await page.click('[data-snap]')
  await page.waitForSelector('#shots img:nth-child(2)')
  await page.screenshot({ path: 'evidence/mirror.jpg', quality: 85, fullPage: true })
  await page.click('[data-stop]')
  assert.equal(await page.evaluate(() => window.streamTest.getTracks()[0].readyState), 'ended')
  console.log(
    'F02 PASS · fixture stream only, local model startup, switch, double capture, stopped track',
  )
} finally {
  await b.close()
}
