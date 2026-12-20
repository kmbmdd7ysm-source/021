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
    window.frameSource = canvas
    window.noFace = false
    const paint = () =>
      window.noFace
        ? canvas.getContext('2d').fillRect(0, 0, canvas.width, canvas.height)
        : canvas.getContext('2d').drawImage(source, 0, 0, 800, 600, 0, 0, 640, 480)
    paint()
    setInterval(paint, 150)
    window.streamTest = canvas.captureStream(8)
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: async () => window.streamTest },
    })
  })
  await page.click('[data-start]')
  await page.waitForSelector('#capture:not([hidden])', { timeout: 25000 })
  await page.waitForSelector('[data-snap]:enabled', { timeout: 25000 })
  await page.click('[data-snap]')
  await page.selectOption('[name=cap]', 'C2')
  await page.waitForSelector('[data-snap]:enabled')
  await page.click('[data-snap]')
  await page.waitForSelector('#shots img:nth-child(2)')
  assert.notEqual(...(await page.locator('#shots img').evaluateAll((els) => els.map((el) => el.alt))))
  assert.equal(await page.isDisabled('[data-share]'), false)
  await page.screenshot({ path: 'evidence/mirror-expanded.jpg', quality: 85, fullPage: true })
  await page.click('[data-clear]')
  assert.equal(await page.locator('#shots img').count(), 0)
  assert(await page.isDisabled('[data-share]'))
  await page.evaluate(() => {
    window.noFace = true
  })
  await page.waitForSelector('[data-snap]:disabled')
  await page.evaluate(() => {
    window.noFace = false
    dispatchEvent(new Event('orientationchange'))
  })
  await page.waitForSelector('[data-snap]:enabled')
  await page.selectOption('[name=cap]', 'C9')
  await page.evaluate(() => window.streamTest.getVideoTracks()[0].dispatchEvent(new Event('ended')))
  await page.waitForSelector('#capture[hidden]', { state: 'attached' })
  assert.equal(await page.locator('video').evaluate((v) => v.srcObject), null)
  await page.evaluate(() => {
    window.streamTest = window.frameSource.captureStream(8)
  })
  await page.click('[data-start]')
  await page.waitForSelector('#capture:not([hidden])')
  await page.click('[data-stop]')
  assert.equal(await page.evaluate(() => window.streamTest.getTracks()[0].readyState), 'ended')
  console.log(
    'F02 PASS · fixture stream only, local model startup, switch, double capture, erase, lost and reacquired landmarks, orientation event, revoked track, restart, stopped track',
  )
} finally {
  await b.close()
}
