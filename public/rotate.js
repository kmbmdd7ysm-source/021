import * as T from '/vendor/three.js'
import { build } from './model.js'
import { readModel, release } from './mesh.js'
export async function view(dialog) {
  const canvas = dialog.querySelector('canvas'),
    selector = dialog.querySelector('select'),
    slider = dialog.querySelector('[type=range]')
  const cap = dialog.dataset.mesh
    ? await readModel(dialog.dataset.mesh, AbortSignal.timeout(11000))
    : build(selector, false)
  let renderer
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, canvas })
  } catch (err) {
    release(cap)
    throw err
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1.5, 0.1, 30)
  camera.position.set(0, 1.45, 4.7)
  camera.lookAt(0, 0.25, 0)
  scene.add(cap, new T.HemisphereLight(0xfff8ee, 0xe8d7c4, 1.5))
  const light = new T.DirectionalLight(0xfffdf8, 2.05)
  light.position.set(-3, 6, 4)
  scene.add(light)
  const spin = () => {
    cap.rotation.y = (Number(slider.value) * Math.PI) / 180
    renderer.render(scene, camera)
  }
  slider.oninput = spin
  if (selector) {
    const paint = selector.onchange
    selector.onchange = () => {
      paint()
      spin()
    }
  }
  let x
  canvas.onpointerdown = (e) => {
    x = e.clientX
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (x === undefined) return
    slider.value = (Number(slider.value) + (e.clientX - x) * 0.8 + 360) % 360
    x = e.clientX
    spin()
  }
  canvas.onpointerup = canvas.onpointercancel = () => {
    x = undefined
  }
  const dispose = () => {
    dialog.onclose = null
    removeEventListener('pagehide', dispose)
    release(cap)
    if (selector) selector.onchange = null
    renderer.dispose()
    canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onpointermove =
      canvas.onpointerdown =
      slider.oninput =
        null
  }
  dialog.onclose = dispose
  addEventListener('pagehide', dispose, { once: true })
  spin()
}
