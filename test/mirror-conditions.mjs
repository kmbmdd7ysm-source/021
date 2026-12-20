import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(18000)
  const errors = [],
    requests = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => requests.push([r.method(), r.url()]))
  await p.route('**/camera-qa.webp', (r) => r.fulfill({ path: 'test/person.webp' }))
  await p.goto('http://127.0.0.1:3102/ar/mirror/C5-OS')
  await p.waitForFunction(() => !!document.querySelector('[data-start]').onclick)
  await p.evaluate(async () => {
    const src = new Image()
    src.src = '/camera-qa.webp'
    await src.decode()
    const stream = document.createElement('canvas')
    stream.width = 640
    stream.height = 480
    const pen = stream.getContext('2d')
    window.angle = 0
    window.offset = 0
    window.brightness = 1
    const draw = () => {
      pen.save()
      pen.fillStyle = 'black'
      pen.fillRect(0, 0, 640, 480)
      pen.translate(window.offset + 320, 240)
      pen.rotate(window.angle)
      pen.filter = 'brightness(' + window.brightness + ')'
      pen.drawImage(src, 0, 0, 800, 600, -320, -240, 640, 480)
      pen.restore()
    }
    draw()
    setInterval(draw, 125)
    window.inits = []
    window.shared = []
    window.tracks = []
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async (opts) => {
          window.inits.push(opts)
          const feed = stream.captureStream(8)
          window.tracks.push(feed.getTracks()[0])
          if (window.defer) await new Promise((r) => (window.complete = r))
          return feed
        },
      },
    })
    Object.defineProperty(navigator, 'canShare', { value: ({ files }) => files.length === 1 })
    Object.defineProperty(navigator, 'share', {
      value: async ({ files }) => {
        window.shared.push([files[0].type, files[0].size])
        throw new DOMException('Cancelled', 'AbortError')
      },
    })
  })
  assert.equal(await p.evaluate(() => window.inits.length), 0)
  await p.click('[data-start]')
  await p.waitForSelector('[data-snap]:enabled')
  assert.equal(await p.evaluate(() => window.inits[0].video.facingMode), 'user')
  assert.equal(await p.evaluate(() => window.inits[0].audio), false)
  await p.evaluate(() => {
    document.querySelector('[name=width]').value = 105
    document.querySelector('[name=height]').value = 9
  })
  for (const [offset, angle, brightness, cap] of [
    [-61, -0.12, 0.7, 'C7'],
    [57, 0.135, 1.24, 'C8'],
  ]) {
    await p.evaluate(
      ([x, a, n]) => {
        window.offset = x
        window.angle = a
        window.brightness = n
        dispatchEvent(new Event('orientationchange'))
      },
      [offset, angle, brightness],
    )
    await p.selectOption('[name=cap]', cap)
    await p.waitForTimeout(850)
    await p.waitForSelector('[data-snap]:enabled')
    await p.click('[data-snap]')
  }
  await p.waitForSelector('#shots img:nth-child(2)')
  assert.equal(await p.evaluate(() => window.shared.length), 0)
  await p.click('[data-share]')
  const shared = await p.evaluate(() => window.shared)
  assert(shared.length === 1 && shared[0][0] === 'image/png' && shared[0][1] > 2000)
  assert.equal(await p.locator('#shots img').count(), 2)
  console.log(
    'PASS · Arabic 390 px emulation, explicit front camera without audio, two shifted and tilted fixture positions under 70% and 124% light, calibration, two captures and simulated cancellation of opt-in file sharing',
  )
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  assert.equal(await p.locator('#shots img').count(), 0)
  assert.equal(await p.evaluate(() => window.tracks[0].readyState), 'ended')
  assert.equal(await p.evaluate(() => window.inits.length), 1)
  await p.evaluate(() => {
    window.defer = true
  })
  await p.click('[data-start]')
  await p.waitForFunction(() => !!window.complete)
  await p.click('[data-stop]')
  await p.evaluate(() => window.complete())
  await p.waitForFunction(() => window.tracks[1].readyState === 'ended')
  assert.equal(await p.locator('video').evaluate((v) => v.srcObject), null)
  assert.deepEqual(errors, [])
  assert(
    !requests.some(([method, url]) => method !== 'GET' || !url.startsWith('http://127.0.0.1:3102/')),
  )
  console.log(
    'PASS · simulated background and foreground clear captures without automatic restart, late permission after stop releases track, no media uploads or external requests',
  )
} finally {
  await b.close()
}
