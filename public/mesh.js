import * as T from '/vendor/three.js'

// Only static GLB 2.0 with embedded buffers and images. No secondary host requests.
export async function readModel(url, signal) {
  const response = await fetch(url, {
    signal,
    mode: 'cors',
    redirect: 'error',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  const length = Number(response.headers.get('content-length'))
  if (!response.ok || !(length > 20 && length <= 12582912)) throw Error('Model size unavailable')
  const buffer = await response.arrayBuffer(),
    data = new DataView(buffer)
  if (
    buffer.byteLength !== length ||
    data.getUint32(0, true) !== 0x46546c67 ||
    data.getUint32(4, true) !== 2 ||
    data.getUint32(8, true) !== length ||
    data.getUint32(16, true) !== 0x4e4f534a ||
    data.getUint32(12, true) > 524288
  )
    throw Error('Unsupported model')
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, data.getUint32(12, true))))
  if (
    !info.meshes?.length ||
    info.buffers?.length !== 1 ||
    info.buffers[0].uri ||
    info.extensionsUsed?.length ||
    info.animations?.length ||
    info.skins?.length ||
    info.nodes?.length > 180 ||
    info.meshes.length > 80 ||
    info.images?.length > 8 ||
    info.images?.some(
      (x) =>
        x.uri ||
        !Number.isInteger(x.bufferView) ||
        !['image/png', 'image/jpeg', 'image/webp'].includes(x.mimeType),
    ) ||
    info.accessors?.some(
      (x) =>
        x.sparse || !Number.isInteger(x.count) || x.count > 900000 || !Number.isInteger(x.bufferView),
    ) ||
    info.accessors?.reduce((total, x) => total + x.count, 0) > 2500000
  )
    throw Error('Use a static self-contained model')
  const manager = new T.LoadingManager()
  manager.setURLModifier((src) => {
    if (!src.startsWith('blob:')) throw Error('External texture blocked')
    return src
  })
  const { GLTFLoader } = await import('/glb-loader.js')
  const { scene } = await new GLTFLoader(manager).parseAsync(buffer, '')
  const bounds = new T.Box3().setFromObject(scene)
  const span = bounds.getSize(new T.Vector3()).length()
  if (!Number.isFinite(span) || !span) {
    release(scene)
    throw Error('Empty mesh')
  }
  const group = new T.Group()
  scene.position.sub(bounds.getCenter(new T.Vector3()))
  group.add(scene)
  group.scale.setScalar(2.17 / span)
  group.position.y = 0.25
  return group
}
export function release(group) {
  const resources = new Set()
  group.traverse((x) => {
    if (x.geometry) resources.add(x.geometry)
    if (x.material)
      for (const m of [x.material].flat()) {
        resources.add(m)
        for (const value of Object.values(m)) if (value?.isTexture) resources.add(value)
      }
  })
  for (const x of resources) {
    if (x.isTexture) x.image?.close?.()
    x.dispose()
  }
}
