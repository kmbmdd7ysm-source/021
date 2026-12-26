import test from 'node:test'
import { assert } from './support.mjs'
import { browser } from './browser.mjs'

// Deterministic, non-identifying landmark fixtures. Only the camera and the vision provider
// are simulated. The real video element, capture, transformations and Three.js renderer run.
async function fixtures(p) {
  await p.route('**/vendor/vision.mjs', (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: `
 export const FilesetResolver={forVisionTasks:async base=>base}
 export const FaceLandmarker={async createFromOptions(base,options){
 if(base!=='/vendor'||options.runningMode!=='VIDEO')throw Error('invalid detector settings')
 if(window.pause==='detector')await new Promise(r=>window.unblock=r)
 return {close(){window.closedModels++},detectForVideo(){
 window.samples++
 if(window.pose==='throw')throw Error('lost feed')
 const lm=Array.from({length:455},()=>({x:.5,y:.4,z:0}))
 lm[10].y=.25;lm[1].y=.55;lm[234].x=.3;lm[454].x=window.pose==='far'?.34:.7
 return {faceLandmarks:window.pose==='absent'?[]:[lm]}
 }}
 }}`,
    }),
  )
  await p.addInitScript(() => {
    window.closedModels = 0
    window.samples = 0
    window.pose = 'absent'
    window.files = []
    window.tracks = []
    const raf = window.requestAnimationFrame
    window.requestAnimationFrame = (fn) => {
      if (fn.name === 'tick') window.lastTick = fn
      return raf.call(window, fn)
    }
    const revoke = URL.revokeObjectURL
    URL.revokeObjectURL = (url) => {
      window.revoked = (window.revoked || 0) + 1
      return revoke.call(URL, url)
    }
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl2') window.surface = this
      return get.call(this, type, ...args)
    }
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) window.files.push(this.download)
    }
    navigator.canShare = () => window.sharing
    navigator.share = async ({ files }) => {
      if (window.sharing === 'declined') throw new Error('closed')
      window.files.push([files[0].name, files[0].type, files[0].size > 100])
    }
    const play = HTMLVideoElement.prototype.play
    HTMLVideoElement.prototype.play = async function () {
      if (window.pause === 'play') return new Promise((r) => (window.unblock = r))
      return play.call(this)
    }
    navigator.mediaDevices.getUserMedia = async ({ video, audio }) => {
      if (audio || video.facingMode !== 'user' || window.denied) throw Error('denied')
      const c = document.createElement('canvas')
      c.width = 320
      c.height = 240
      const g = c.getContext('2d')
      g.fillStyle = 'navy'
      const timer = setInterval(() => g.fillRect(0, 0, 320, 240), 65)
      const stream = c.captureStream(12)
      const track = stream.getTracks()[0]
      window.tracks.push(track)
      const stop = track.stop.bind(track)
      track.stop = () => {
        clearInterval(timer)
        stop()
      }
      if (window.pause === 'media')
        await new Promise((resolve, reject) => {
          window.unblock = resolve
          window.deny = () => {
            track.stop()
            reject(Error('permission'))
          }
        })
      return stream
    }
  })
}
test('Local graphics and privacy lifecycle', async (t) => {
  const { open } = await browser(t)
  await t.test(
    'Landmarks, changing styles, bounded captures, share, interruption and disposal',
    async (t) => {
      const { p } = await open(t, '/en/mirror/C3-OS', fixtures)
      await p.waitForFunction(() => !!document.querySelector('[data-start]').onclick)
      const action = (key) =>
        p.evaluate((k) => document.querySelector('[data-' + k + ']').onclick(), key)
      const status = (txt) =>
        p.waitForFunction((s) => document.getElementById('cameraState').textContent.includes(s), txt)
      const tracksStopped = async () =>
        assert.equal(await p.evaluate(() => window.tracks.every((x) => x.readyState === 'ended')), true)
      await p.evaluate(() => dispatchEvent(new Event('orientationchange')))
      await action('snap')
      await action('share')
      await action('start')
      await status('light')
      await p.evaluate(() => (window.pose = 'far'))
      await status('closer')
      await p.evaluate(() => (window.pose = 'good'))
      await status('Tracking')
      await p.evaluate(() => {
        dispatchEvent(new Event('orientationchange'))
        window.samples = 0
      })
      await p.waitForFunction(() => window.samples >= 3)
      const options = await p.locator('[name=cap] option').count()
      assert.ok(options > 1)
      for (let i = 0; i < options; i++) await p.locator('[name=cap]').selectOption({ index: i })
      await p.waitForFunction(() => !document.querySelector('[data-snap]').disabled)
      for (let i = 0; i < 3; i++) {
        const last = await p.locator('#shots').evaluate((s) => s.lastChild?.src)
        await action('snap')
        await p.waitForFunction((last) => document.querySelector('#shots').lastChild?.src !== last, last)
      }
      assert.equal(await p.locator('#shots img').count(), 2)
      for (const state of [false, 'accepted', 'declined']) {
        await p.evaluate((x) => (window.sharing = x), state)
        await action('share')
      }
      assert.deepEqual(await p.evaluate(() => window.files), [
        '021-preview.png',
        ['021-preview.png', 'image/png', true],
      ])
      await p.evaluate(() => {
        const c = document.querySelector('canvas')
        c.toBlob = (cb) => (window.deliver = cb)
        document.querySelector('[data-snap]').onclick()
        document.querySelector('[data-clear]').click()
        window.deliver(new Blob(['late']))
      })
      assert.equal(await p.locator('#shots img').count(), 0)
      await p.evaluate(() => {
        window.oldMute = window.tracks.at(-1).onmute
        window.oldMute()
        window.oldMute()
        window.lastTick?.()
      })
      await status('interrupted')
      await tracksStopped()
      await p.setViewportSize({ width: 950, height: 720 })
      await action('start')
      await p.evaluate(() =>
        window.surface.dispatchEvent(new Event('webglcontextlost', { cancelable: true })),
      )
      await status('Graphics interrupted')
      await tracksStopped()
      await action('start')
      await p.evaluate(() => (window.pose = 'throw'))
      await status('Camera off')
      await tracksStopped()
      await p.evaluate(() => (window.pose = 'absent'))
      await action('start')
      await p.evaluate(() => {
        for (const hidden of [false, true]) {
          Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
          document.dispatchEvent(new Event('visibilitychange'))
        }
      })
      await tracksStopped()
      assert.equal(await p.evaluate(() => window.closedModels), 4)
      await p.waitForFunction(() => window.revoked >= 4)
      await p.evaluate(() => dispatchEvent(new Event('pagehide')))
    },
  )
  await t.test(
    'Late media, play, and detector results cannot reactivate a stopped Arabic preview',
    async (t) => {
      const { p } = await open(t, '/ar/mirror/C1-58', fixtures)
      await p.waitForFunction(() => !!document.querySelector('[data-start]').onclick)
      for (const stage of ['media', 'play', 'detector', 'reject']) {
        await p.evaluate((step) => {
          window.pause = step === 'reject' ? 'media' : step
          window.unblock = null
          window.pending = document.querySelector('[data-start]').onclick()
        }, stage)
        await p.waitForFunction(() => !!window.unblock)
        const result = await p.evaluate(async (step) => {
          document.querySelector('[data-stop]').click()
          if (step === 'reject') window.deny()
          else window.unblock()
          await window.pending
          return [
            document.querySelector('video').srcObject,
            document.querySelector('#capture').hidden,
            window.tracks.at(-1).readyState,
          ]
        }, stage)
        assert.deepEqual(result, [null, true, 'ended'])
      }
      assert.equal(await p.evaluate(() => window.closedModels), 1)
      await p.evaluate(async () => {
        window.denied = true
        await document.querySelector('[data-start]').onclick()
      })
      assert.match(await p.locator('#cameraState').innerText(), /الكاميرا غير متاحة\. يمكنك تجربة الصورة النموذجية\./)
    },
  )

  await t.test('GLB validation, embedded texture bounds, fallback and rotation gestures', async (t) => {
    const { p } = await open(t, '/en/')
    const bytes = await p.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = c.height = 2
      return c.toDataURL().split(',')[1]
    })
    const image = Buffer.from(bytes, 'base64')
    const points = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])
    const bin = Buffer.concat([
      Buffer.from(points.buffer),
      image,
      Buffer.alloc((4 - (image.length % 4)) % 4),
    ])
    const descriptor = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
      materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
      textures: [{ source: 0 }],
      images: [{ bufferView: 1, mimeType: 'image/png' }],
      buffers: [{ byteLength: bin.length }],
      bufferViews: [
        { buffer: 0, byteLength: 36 },
        { buffer: 0, byteOffset: 36, byteLength: image.length },
      ],
      accessors: [
        { bufferView: 0, count: 3, componentType: 5126, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
      ],
    }
    const make = (overrides = {}) => {
      const s = JSON.stringify({ ...descriptor, ...overrides })
      const json = Buffer.from(s.padEnd(Math.ceil(s.length / 4) * 4))
      const header = (...chunks) => Buffer.from(new Uint32Array(chunks).buffer)
      return Buffer.concat([
        header(0x46546c67, 2, 28 + bin.length + json.length, json.length, 0x4e4f534a),
        json,
        header(bin.length, 0x004e4942),
        bin,
      ])
    }
    const cases = {
      good: make(),
      tiny: Buffer.alloc(2),
      invalid: Buffer.alloc(40),
      empty: make({ scenes: [{ nodes: [] }] }),
      external: make({ images: [{ uri: 'external.png' }] }),
      invalidImage: make({ images: [{ bufferView: 1, mimeType: 'text/html' }] }),
      sparse: make({ accessors: [{ sparse: {} }] }),
      excess: make({ accessors: Array(3).fill({ count: 850000, bufferView: 0 }) }),
      active: make({ animations: [{}] }),
    }
    await p.route('**/*.glb', (r) => {
      const which = new URL(r.request().url()).pathname.slice(1, -4)
      const body = cases[which]
      return body
        ? r.fulfill({
            body,
            headers: { 'Content-Length': String(body.length), 'Content-Type': 'model/gltf-binary' },
          })
        : r.fulfill({ status: 404 })
    })
    const checks = await p.evaluate(
      async (names) => {
        const { readModel, release } = await import('/mesh.js')
        return Promise.all(
          names.map(async (x) => {
            try {
              const group = await readModel('/' + x + '.glb')
              const info = [group.scale.x.toFixed(2), group.position.y]
              release(group)
              return info
            } catch (e) {
              return e.message
            }
          }),
        )
      },
      [...Object.keys(cases), 'missing'],
    )
    assert.deepEqual(checks, [
      ['1.53', 0.25],
      'Model size unavailable',
      'Unsupported model',
      'Empty mesh',
      ...Array(5).fill('Use a static self-contained model'),
      'Model size unavailable',
    ])
    const spin = p.locator('#spin')
    await p
      .locator('[data-rotate]')
      .first()
      .evaluate((b) => {
        b.click()
        b.click()
      })
    await spin.waitFor()
    await spin.locator('select').selectOption({ index: 1 })
    const range = spin.locator('input[type=range]')
    const before = await range.inputValue()
    const box = await spin.locator('canvas').boundingBox()
    await p.mouse.move(box.x + 20, box.y + 20)
    await p.mouse.down()
    await p.mouse.move(box.x + 70, box.y + 20)
    await p.mouse.up()
    assert.notEqual(await range.inputValue(), before)
    await spin.evaluate((d) => d.close())
    await p.waitForFunction(() => !document.querySelector('#spin canvas').onpointerdown)
    const outcome = await p.evaluate(async () => {
      const { view } = await import('/rotate.js')
      const d = document.querySelector('#spin')
      d.querySelector('select').remove()
      d.dataset.mesh = '/good.glb'
      await view(d)
      dispatchEvent(new Event('pagehide'))
      const cleaned = d.querySelector('input[type=range]').oninput === null
      d.querySelector('canvas').getContext = () => null
      try {
        await view(d)
      } catch {
        return cleaned
      }
      return false
    })
    assert.ok(outcome)
  })
})
