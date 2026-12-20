import { build } from './model.js'
import * as T from '/vendor/three.js'
const $ = (s) => document.querySelector(s)
const ar = document.documentElement.lang === 'ar',
  t = (a, b) => (ar ? b : a)
const stage = $('canvas'),
  video = $('video'),
  ctx = stage.getContext('2d'),
  width = $('[name=width]'),
  cap = $('[name=cap]')
const live = $('[data-start]'),
  label = $('#cameraState')
let renderer,
  detector,
  stream,
  frame,
  latest,
  run = 0
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-320, 320, 240, -240, 0.1, 2000),
  hat = build(cap)
camera.position.z = 1000
const sun = new T.DirectionalLight(0xfff9f0, 2.2)
sun.position.set(-2, 5, 3)
scene.add(sun, new T.HemisphereLight(0xffffff, 0xb0a090, 1.8), hat)
function stop() {
  run++
  cancelAnimationFrame(frame)
  stream?.getTracks().forEach((track) => track.stop())
  video.srcObject = null
  detector?.close()
  detector = null
  renderer?.dispose()
  renderer = null
  stage.hidden = true
  $('.example').hidden = false
  $('#capture').hidden = true
  live.disabled = false
}
addEventListener('pagehide', stop)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop()
})
$('[data-stop]').onclick = stop
live.onclick = async () => {
  const ticket = ++run
  live.disabled = true
  label.textContent = t('Align your face in the center.', 'خلي وجهك في النص.')
  try {
    const feed = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false,
    })
    if (ticket !== run) {
      feed.getTracks().forEach((t) => t.stop())
      return
    }
    stream = feed
    video.srcObject = feed
    await video.play()
    const { FilesetResolver, FaceLandmarker } = await import('/vendor/vision.mjs')
    const model = await FaceLandmarker.createFromOptions(
      await FilesetResolver.forVisionTasks('/vendor'),
      { baseOptions: { modelAssetPath: '/vendor/face.task' }, runningMode: 'VIDEO', numFaces: 1 },
    )
    if (ticket !== run) {
      model.close()
      return
    }
    detector = model
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(640, 480)
    stage.hidden = false
    $('.example').hidden = true
    $('#capture').hidden = false
    const tick = () => {
      try {
        const lm = detector.detectForVideo(video, performance.now()).faceLandmarks[0]
        ctx.drawImage(video, 0, 0, 640, 480)
        if (lm) {
          const r = lm[454],
            l = lm[234],
            d = Math.hypot((r.x - l.x) * 640, (r.y - l.y) * 480, (r.z - l.z) * 640)
          hat.position.set(((l.x + r.x) / 2 - 0.5) * 640, (0.5 - lm[10].y) * 480 - d * 0.045, 0)
          hat.scale.setScalar(d * 0.0057 * +width.value)
          hat.rotation.set(
            0.17 + (lm[1].y - lm[168].y - 0.09) * 2,
            Math.atan2(r.z - l.z, r.x - l.x),
            -Math.atan2((r.y - l.y) * 480, (r.x - l.x) * 640),
            'ZXY',
          )
          renderer.render(scene, camera)
          ctx.drawImage(renderer.domElement, 0, 0)
        }
        frame = requestAnimationFrame(tick)
      } catch {
        stop()
      }
    }
    tick()
  } catch {
    stop()
    label.textContent = t(
      'Camera unavailable. Use the studio look below.',
      'الكاميرا مش متاحة. شوف الصورة التجريبية.',
    )
  }
}
$('[data-snap]').onclick = () => {
  stage.toBlob((blob) => {
    latest = new File([blob], '021-preview.png', { type: 'image/png' })
    const el = new Image()
    el.src = URL.createObjectURL(blob)
    el.alt = '021'
    $('#shots').append(el)
    if ($('#shots').children.length > 2) $('#shots').firstChild.remove()
  })
}
$('[data-share]').onclick = async () => {
  if (!latest) return
  if (navigator.canShare?.({ files: [latest] })) {
    try {
      await navigator.share({ files: [latest] })
    } catch {
      return
    }
  } else {
    const a = document.createElement('a')
    a.download = latest.name
    a.href = URL.createObjectURL(latest)
    a.click()
  }
}
