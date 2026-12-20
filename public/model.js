import * as T from '/vendor/three.js'
export function build(cap, occlude = true) {
  const group = new T.Group()
  const fabric = new T.MeshStandardMaterial({ roughness: 0.92, side: T.DoubleSide }),
    brim = fabric.clone(),
    thread = fabric.clone()
  const mesh = (g, m) => {
    const o = new T.Mesh(g, m)
    group.add(o)
    return o
  }
  const crown = mesh(new T.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.51), fabric)
  crown.scale.set(1, 0.92, 1.09)
  const button = mesh(new T.SphereGeometry(0.084, 24, 16), fabric)
  button.position.y = 0.919
  button.scale.y = 0.55
  const band = mesh(new T.CylinderGeometry(1, 0.996, 0.13, 64, 1, true), fabric)
  band.scale.z = 1.09
  band.position.y = -0.024
  const bill = new T.PlaneGeometry(1.91, 1.1, 45, 14),
    positions = bill.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      v = positions.getY(i)
    const t = v / 1.1 + 0.5,
      root = 1.065 * Math.sqrt(1 - x * x),
      edge = 1.72 - 0.67 * x * x - 0.21 * x ** 8
    positions.setXYZ(i, x, -0.012 - 0.08 * t - 0.19 * x * x * t, root * (1 - t) + edge * t)
  }
  bill.computeVertexNormals()
  mesh(bill, brim)
  for (let i = 0; i < 6; i++) {
    const points = []
    for (let j = 0; j <= 20; j++) {
      const angle = (j * Math.PI) / 40,
        theta = (i * Math.PI) / 3
      points.push(
        new T.Vector3(
          1.002 * Math.sin(theta) * Math.cos(angle),
          0.921 * Math.sin(angle),
          1.092 * Math.cos(theta) * Math.cos(angle),
        ),
      )
    }
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 24, 0.007, 5), fabric)
  }
  const star = new T.Shape()
  for (let i = 0; i <= 8; i++) {
    const r = i % 2 ? 0.042 : 0.17
    star[i ? 'lineTo' : 'moveTo'](Math.sin((i * Math.PI) / 4) * r, Math.cos((i * Math.PI) / 4) * r)
  }
  const badge = mesh(new T.ExtrudeGeometry(star, { depth: 0.008, bevelEnabled: false }), thread)
  badge.position.set(0, 0.409, 0.993)
  badge.rotation.x = -0.5
  const occlusion = mesh(
    new T.SphereGeometry(0.925, 40, 32),
    new T.MeshBasicMaterial({ colorWrite: false }),
  )
  occlusion.scale.set(0.95, 1.24, 0.97)
  occlusion.position.set(0, -0.78, -0.04)
  occlusion.renderOrder = -2
  occlusion.visible = occlude
  function paint() {
    crown.scale.y = cap.value === '1' ? 0.78 : 0.92
    button.position.y = crown.scale.y
    for(const m of group.children) if(m.geometry.type==='TubeGeometry')m.scale.y=crown.scale.y/0.92
    badge.position.y = 0.445*crown.scale.y
    fabric.color.set(['#172445', '#f5e6d3', '#153a9b'][+cap.value])
    brim.color.set(['#14203b', '#174838', '#123789'][+cap.value])
    thread.color.set(cap.value === '1' ? '#174838' : '#ffedd9')
  }
  cap.onchange = paint
  paint()
  return group
}
