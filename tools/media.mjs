import sharp from 'sharp'
import fs from 'node:fs'
fs.mkdirSync('public/p', { recursive: true })
for (const [name, n] of [
  ['front', 3],
  ['back', 3],
  ['hero', 1],
  ['look', 2],
]) {
  const file = 'brand/source/' + name + '.png'
  const { width, height } = await sharp(file).metadata()
  let w = Math.floor(width / n),
    h = n === 2 ? height : Math.floor(height / n)
  for (let i = 0; i < (n === 2 ? 2 : n * n); i++) {
    const src = sharp(file).extract({
      left: (i % n) * w,
      top: Math.floor(i / n) * h,
      width: w,
      height: h,
    })
    if (n === 2) {
      await src.webp({ quality: 86 }).toFile('public/p/look' + i + '.webp')
      continue
    }
    const buf = await src.ensureAlpha().raw().toBuffer()
    const mask = new Uint8Array(w * h),
      q = [0]
    for (let k = 0; k < q.length; k++) {
      const j = q[k]
      if (mask[j]) continue
      mask[j] = 1
      const p = j * 4
      const diff = Math.max(0, 249 - buf[p], 235 - buf[p + 1], 215 - buf[p + 2])
      if (diff > 40) continue
      buf[p + 3] = Math.min(255, Math.max(0, (diff - 9) * 8))
      if (j >= w) q.push(j - w)
      if (j % w > 0) q.push(j - 1)
      if (j % w < w - 1) q.push(j + 1)
      if (j < w * (h - 1)) q.push(j + w)
    }
    const dest = 'public/p/' + (n === 1 ? 'hero' : i + (name === 'back' ? 'b' : ''))
    const out = sharp(buf, { raw: { width: w, height: h, channels: 4 } })
    await out.webp({ quality: 91 }).toFile(dest + '.webp')
    if (n === 1)
      await out
        .resize(768)
        .webp({ quality: 88 })
        .toFile(dest + '-sm.webp')
  }
}
