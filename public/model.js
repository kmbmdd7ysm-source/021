import * as T from '/vendor/three.js'
const tau = 2 * Math.PI
// Studio patterns in head-radius units. The live transform is managed by the camera.
function pattern(group, { style, colors, flat, badge }) {
  const [c, b, t] = colors.split(',')
  const cloth = (color) => new T.MeshStandardMaterial({ roughness: 0.92, side: T.DoubleSide, color })
  const fabric = cloth(c),
    brim = cloth(b)
  const mesh = (g, m = fabric) => {
    const part = new T.Mesh(g, m)
    group.add(part)
    return part
  }
  const stitch = (fn, n = 36, r = 0.006, material = fabric, closed = false) => {
    const pts = Array.from({ length: n + (closed ? 0 : 1) }, (_, i) => fn(i / n))
    return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed), n, r, 5, closed), material)
  }
  const ring = (profile, m = fabric, sides = 80) => {
    const part = mesh(
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        sides,
      ),
      m,
    )
    part.scale.z = 1.09
    return part
  }
  if (style === 'Bucket') {
    ring([
      [1, -0.04],
      [1, 0.08],
      [0.9, 0.72],
      [0.872, 0.748],
      [0.84, 0.75],
      [0, 0.75],
    ])
    ring([
      [0.99, 0.08],
      [1, 0.14],
      [1.005, 0.16],
      [0.987, 0.21],
    ])
    ring(
      [
        [0.997, 0.018],
        [1.1, -0.012],
        [1.36, -0.18],
        [1.45, -0.25],
        [1.44, -0.273],
        [1.3, -0.178],
        [0.99, -0.04],
      ],
      brim,
    )
    for (let i = 0; i < 5; i++) {
      const r = 1.13 + 0.068 * i
      stitch(
        (k) => new T.Vector3(r * Math.sin(k * tau), -0.027 - i * 0.045, 1.09 * r * Math.cos(k * tau)),
        72,
        0.006,
        brim,
        true,
      )
    }
    return
  }
  if (style === 'Beanie') {
    const body = ring(
      [
        [0.98, -0.05],
        [1, 0.25],
        [0.99, 0.49],
        [0.94, 0.72],
        [0.81, 0.9],
        [0.62, 1.04],
        [0.31, 1.13],
        [0.08, 1.16],
        [0, 1.13],
      ],
      fabric,
      192,
    )
    const cuff = ring(
      [
        [0.95, -0.07],
        [1.039, -0.064],
        [1.06, -0.02],
        [1.047, 0.266],
        [1.03, 0.3],
        [0.979, 0.303],
      ],
      brim,
      192,
    )
    for (const part of [body, cuff]) {
      const p = part.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        const factor = 1 + 0.012 * Math.cos(64 * Math.atan2(p.getX(i), p.getZ(i)))
        p.setXYZ(i, p.getX(i) * factor, p.getY(i), p.getZ(i) * factor)
      }
      part.geometry.computeVertexNormals()
    }
    return
  }
  const trucker = style === 'Trucker',
    dad = style === 'Dad Cap',
    snap = style === 'Snapback',
    closed = style === 'Fitted'
  const h = dad ? 0.738 : trucker ? 1.01 : snap ? 0.972 : closed ? 0.92 : 0.82
  const roll = dad ? 1.07 : snap || trucker ? 0.63 : closed ? 0.8 : 0.92
  function point(phi, k) {
    let angle = (k * Math.PI) / 2
    const radius = Math.pow(Math.max(0, Math.cos(angle)), roll)
    const rear = closed ? 0 : Math.sqrt(Math.max(0, 1 - (Math.abs(phi - Math.PI) / 0.375) ** 2))
    const y = -0.027 + (h + 0.027) * Math.sin(angle) + 0.33 * rear * (1 - k) ** 3
    return new T.Vector3(radius * Math.sin(phi), y, 1.09 * radius * Math.cos(phi))
  }
  const panel = new T.PlaneGeometry(1, 1, 96, 26)
  const p = panel.attributes.position
  for (let i = 0; i < p.count; i++) {
    const phi = tau * (0.5 + p.getX(i)),
      k = 0.5 + p.getY(i)
    const v = point(phi, k)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  if (trucker) {
    // Cut open the mesh on the back panels. Front panels stay opaque.
    const idx = []
    for (let j = 0; j < 26; j++)
      for (let i = 0; i < 96; i++) {
        if (i > 16 && i < 79 && i % 2 === 0 && j > 3 && j % 2 === 0) continue
        const a = j * 97 + i
        idx.push(a, a + 97, a + 1, a + 97, a + 98, a + 1)
      }
    panel.setIndex(idx)
  }
  panel.computeVertexNormals()
  mesh(panel)
  for (let i = 0; i < 6; i++) {
    if (trucker && i === 0) continue
    stitch((k) => point((i * tau) / 6, k), 30, 0.008)
  }
  const button = mesh(new T.SphereGeometry(0.078, 22, 10))
  button.position.y = h
  button.scale.y = 0.51
  ring([
    [0.981, -0.026],
    [0.986, -0.077],
    [1, -0.08],
    [1, 0.003],
  ])
  if (!closed) {
    const strap = mesh(new T.BoxGeometry(0.73, 0.088, 0.026), brim)
    strap.position.set(0, -0.024, -1.073)
    if (snap || trucker)
      for (let i = -3; i <= 3; i++) {
        const stud = mesh(new T.SphereGeometry(0.021, 10, 8), brim)
        stud.position.set(i * 0.076, -0.023, -1.091)
      }
  }
  const bill = new T.PlaneGeometry(2, 1, 56, 13)
  const vertex = bill.attributes.position
  const edge = (x, k) => {
    const z0 = 1.069 * Math.sqrt(1 - 0.915 * x * x)
    const z1 = (snap ? 1.81 : 1.75) - 0.65 * x * x - 0.26 * x ** 8
    return new T.Vector3(
      x * (0.941 + (snap ? 0.06 : 0) * k),
      -0.026 -
        (flat === 'true' ? 0.03 : 0.076) * k -
        (flat === 'true' ? 0.016 : dad ? 0.36 : 0.22) * x * x * k,
      z0 + (z1 - z0) * k,
    )
  }
  for (let i = 0; i < vertex.count; i++) {
    const v = edge(vertex.getX(i), 0.5 + vertex.getY(i))
    vertex.setXYZ(i, v.x, v.y, v.z)
  }
  bill.computeVertexNormals()
  mesh(bill, brim)
  stitch((k) => edge(k * 2 - 1, 1), 56, 0.021, brim)
  for (const inset of [0.81, 0.895]) stitch((k) => edge(k * 1.93 - 0.965, inset), 56, 0.006, brim)
  if (badge === 'true') {
    const shape = new T.Shape()
    for (let i = 0; i <= 8; i++) {
      const r = i % 2 ? 0.047 : 0.156
      shape[i ? 'lineTo' : 'moveTo'](Math.sin((i * Math.PI) / 4) * r, Math.cos((i * Math.PI) / 4) * r)
    }
    const patch = mesh(new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }), cloth(t))
    patch.position.copy(point(0, 0.293))
    patch.position.z += 0.015
    const tangent = point(0, 0.31).sub(point(0, 0.27))
    patch.rotation.x = Math.atan2(tangent.z, tangent.y)
  }
}
export function build(selector, occlude = true) {
  const group = new T.Group(),
    cap = new T.Group()
  group.add(cap)
  if (occlude) {
    const head = new T.Mesh(
      new T.SphereGeometry(0.925, 40, 32),
      new T.MeshBasicMaterial({ colorWrite: false }),
    )
    head.scale.set(0.95, 1.24, 0.97)
    head.position.set(0, -0.78, -0.04)
    head.renderOrder = -2
    group.add(head)
  }
  function choose() {
    const materials = new Set()
    for (const obj of cap.children) {
      obj.geometry.dispose()
      materials.add(obj.material)
    }
    materials.forEach((m) => m.dispose())
    cap.clear()
    pattern(cap, selector.selectedOptions[0].dataset)
  }
  selector.onchange = choose
  choose()
  return group
}
