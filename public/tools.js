const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)]
const colors = {
  navy: '#141d36',
  forest: '#174838',
  burgundy: '#762638',
  chocolate: '#55332a',
  stone: '#bba789',
  'washed black': '#343438',
  cream: '#f6e4c8',
  blue: '#1738a0',
}
const ar = document.documentElement.lang === 'ar'
function layout(n) {
  for (const g of $$('main .grid')) g.className = 'grid ' + ['gallery', '', 'compact'][n]
  for (const b of $$('[data-layout]')) b.setAttribute('aria-pressed', String(b.dataset.layout === n))
}
if ($('[data-layout]')) {
  layout(localStorage.getItem('021:layout') || '1')
  for (const b of $$('[data-layout]'))
    b.onclick = () => {
      localStorage.setItem('021:layout', b.dataset.layout)
      layout(b.dataset.layout)
    }
}
for (const b of $$('[data-view]'))
  b.onclick = () =>
    $$('.sync').forEach(
      (img) => (img.src = img.src.replace(/b?\.webp$/, b.dataset.view === '1' ? 'b.webp' : '.webp')),
    )
if ($('.focus .pass')) {
  let x
  $('.focus').addEventListener('touchstart', (e) => (x = e.touches[0].clientX))
  $('.focus').addEventListener('touchend', (e) => {
    const distance = x - e.changedTouches[0].clientX
    if (Math.abs(distance) > 70) $(distance > 0 ? '.pass' : '.focus button.save').click()
  })
}
if ($('[data-poll]'))
  setInterval(async () => {
    if (document.hidden) return
    try {
      const res = await fetch(location.href),
        doc = new DOMParser().parseFromString(await res.text(), 'text/html')
      if (!doc.querySelector('[data-poll]')) return location.reload()
      $$('main strong').forEach(
        (el, i) => (el.textContent = doc.querySelectorAll('main strong')[i].textContent),
      )
    } catch {
      /* Retain last confirmed vote count while offline. */
    }
  }, 5000)
const local = $('[name=local]'),
  cn = $('canvas')
if (local) {
  const ctx = cn.getContext('2d', { willReadFrequently: true })
  let start, original
  const xy = (e) => [
    Math.max(0, Math.floor((e.offsetX * cn.width) / cn.clientWidth)),
    Math.max(0, Math.floor((e.offsetY * cn.height) / cn.clientHeight)),
  ]
  function detect(x, y, w, h) {
    if (!w || !h) return
    if (w < 0) {
      x += w
      w = -w
    }
    if (h < 0) {
      y += h
      h = -h
    }
    w = Math.min(w, cn.width - x)
    h = Math.min(h, cn.height - y)
    if (w < 1 || h < 1) return
    if (document.body.dataset.page === 'visual') nearest(vector(cn, x, y, w, h))
    const pixels = ctx.getImageData(x, y, w, h).data,
      counts = {}
    const refs = Object.entries(colors).map(([name, h]) => [
      name,
      ...h
        .slice(1)
        .match(/../g)
        .map((n) => parseInt(n, 16)),
    ])
    for (let i = 0; i < pixels.length; i += 28) {
      const [r, g, b, a] = pixels.slice(i, i + 4)
      if (a < 100) continue
      let hit = '',
        dist = Infinity
      for (const [name, cr, cg, cb] of refs) {
        const delta = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2
        if (delta < dist) {
          dist = delta
          hit = name
        }
      }
      counts[hit] = (counts[hit] || 0) + 1
    }
    const sorted = Object.keys(counts).sort((a, b) => counts[b] - counts[a])
    const style = $('[name=look]')
    if (style && sorted.length) {
      let edges = 0,
        total = 0
      for (let row = 0; row < h; row += 3)
        for (let col = 3; col < w; col += 3) {
          const at = (row * w + col) * 4
          if (pixels[at + 3] < 100 || pixels[at - 9] < 100) continue
          total++
          if (
            Math.abs(pixels[at] - pixels[at - 12]) +
              Math.abs(pixels[at + 1] - pixels[at - 11]) +
              Math.abs(pixels[at + 2] - pixels[at - 10]) >
            160
          )
            edges++
        }
      const dominant = counts[sorted[0]] / Object.values(counts).reduce((a, b) => a + b, 0)
      style.value =
        edges / Math.max(1, total) > 0.12 ? 'pattern' : dominant > 0.68 ? 'tonal' : 'contrast'
    }
    const field = $('[name=color]')
    field.value = sorted[0] || ''
    $('#palette').textContent = sorted
      .slice(0, 3)
      .map((x) => [...field.options].find((o) => o.value === x)?.text)
      .join(' · ')
    if ($('[name=shade]')) $('[name=shade]').value = field.value
    for (const input of [field, style, $('[name=shade]')]) input?.dispatchEvent(new Event('change'))
    if (field.closest('details')) field.closest('details').open = true
  }
  const clearFile = () => {
    epoch++
    original = null
    start = null
    cn.hidden = true
    cn.width = 500
    $('#likely').replaceChildren()
    $('#palette').textContent = ''
  }
  const forget = document.createElement('button')
  forget.type = 'button'
  forget.className = 'chip'
  forget.textContent = ar ? 'مسح الصورة من الذاكرة' : 'Clear local image'
  forget.onclick = () => {
    local.value = ''
    clearFile()
    forget.hidden = true
  }
  forget.hidden = true
  cn.after(forget)
  window.addEventListener('pagehide', () => forget.click())
  local.onchange = async () => {
    clearFile()
    forget.hidden = true
    const f = local.files[0]
    try {
      if (!f || f.size > 6000000 || !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))
        throw Error()
      const photo = await createImageBitmap(f)
      if (local.files[0] !== f) {
        photo.close()
        return
      }
      if (photo.width * photo.height > 24000000) {
        photo.close()
        throw Error()
      }
      forget.hidden = false
      cn.hidden = false
      cn.height = Math.min(800, (cn.width * photo.height) / photo.width)
      ctx.drawImage(photo, 0, 0, cn.width, cn.height)
      photo.close()
      original = ctx.getImageData(0, 0, cn.width, cn.height)
      detect(0, 0, cn.width, cn.height)
    } catch {
      cn.hidden = true
      $('#palette').textContent = ar ? 'اختر اللون يدوياً' : 'Choose a color manually.'
    }
  }
  cn.onpointerdown = (e) => {
    start = xy(e)
    cn.setPointerCapture(e.pointerId)
  }
  cn.onpointermove = (e) => {
    if (start) {
      ctx.putImageData(original, 0, 0)
      const [x, y] = xy(e)
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 3
      ctx.strokeRect(...start, x - start[0], y - start[1])
    }
  }
  cn.onpointerup = (e) => {
    if (!start) return
    const [x, y] = xy(e)
    ctx.putImageData(original, 0, 0)
    detect(start[0], start[1], x - start[0] || 1, y - start[1] || 1)
    start = null
  }
}
if ($('#design')) {
  const ctx = cn.getContext('2d'),
    form = $('main form'),
    base = JSON.parse(cn.dataset.prices)
  let artwork
  const input = form.querySelector('input[type=file]')
  input.addEventListener('change', async () => {
    artwork?.close()
    artwork = undefined
    const f = input.files[0]
    if (f && f.size <= 2800000 && ['image/webp', 'image/jpeg', 'image/png'].includes(f.type)) {
      try {
        const image = await createImageBitmap(f)
        if (input.files[0] === f) artwork = image
        else image.close()
      } catch {
        input.value = ''
      }
    }
    draw()
  })
  const draw = () => {
    const v = Object.fromEntries(new FormData(form))
    ctx.clearRect(0, 0, 480, 340)
    ctx.fillStyle = colors[v.fabric]
    ctx.strokeStyle = '#01133f'
    ctx.beginPath()
    ctx.moveTo(60, 230)
    ctx.bezierCurveTo(55, -50, 425, -50, 420, 230)
    ctx.quadraticCurveTo(240, 195, 60, 230)
    ctx.fill()
    ctx.stroke()
    if (v.placement !== 'back') {
      ctx.beginPath()
      ctx.moveTo(60, 230)
      ctx.bezierCurveTo(15, 370, 465, 370, 420, 230)
      ctx.quadraticCurveTo(240, 195, 60, 230)
      ctx.fill()
      ctx.stroke()
    }
    // Show the panel seams, top button and stitched brim on the embroidery proof.
    ctx.save()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = ['cream', 'stone'].includes(v.fabric) ? '#01133f65' : '#faeddd66'
    ctx.fillStyle = ctx.strokeStyle
    ctx.beginPath()
    ctx.ellipse(240, 19, 12, 4, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.setLineDash([4, 3])
    for (const dir of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(240, 22)
      ctx.quadraticCurveTo(240 + dir * 96, 45, 240 + dir * 102, 218)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(240 + dir * 125, 116, 4, 5, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (v.placement !== 'back')
      for (const inset of [0, 7, 14]) {
        ctx.beginPath()
        ctx.moveTo(67 + inset, 232)
        ctx.bezierCurveTo(34 + inset, 357 - inset, 446 - inset, 357 - inset, 413 - inset, 232)
        ctx.stroke()
      }
    ctx.restore()
    if (artwork) {
      const scale = Math.min(90 / artwork.width, 48 / artwork.height)
      const w = artwork.width * scale,
        h = artwork.height * scale
      ctx.drawImage(artwork, (v.placement === 'side' ? 145 : 240) - w / 2, 80 - h / 2, w, h)
    }
    ctx.fillStyle = colors[v.thread]
    ctx.textAlign = 'center'
    ctx.save()
    ctx.globalAlpha = 0.28
    ctx.setLineDash([2, 3])
    ctx.strokeStyle = colors[v.thread]
    ctx.strokeRect(v.placement === 'side' ? 76 : 144, 98, v.placement === 'side' ? 130 : 192, 86)
    ctx.restore()
    ctx.font = 'bold 26px DM,Noto'
    ctx.fillText(v.text, v.placement === 'side' ? 140 : 240, 138, 210)
    ctx.fillText(v.number, 240, 177)
    if (v.roster !== undefined) {
      const counts = v.roster.split(',').map((line) => /^\s*[\w./ -]+\s*=\s*(\d+)\s*$/.exec(line)?.[1])
      const qty = counts.every(Boolean) ? counts.reduce((n, x) => n + Number(x), 0) : 0
      $('#estimate').textContent =
        (qty ? qty + (ar ? ' قطعة · ' : ' units · ') : '') +
        (ar ? 'التسعير بعد مراجعة الفريق' : 'Pricing follows a team quote')
      return
    }
    $('#estimate').textContent =
      (base[v.sku] +
        12000 +
        (v.text.length + v.number.length) * 1500 +
        (form.querySelector('[type=file]').files.length ? 25000 : 0)) /
        1000 +
      (ar ? ' د.ل / ' : ' LYD / ') +
      (ar ? 'قطعة' : 'unit')
  }
  form.oninput = draw
  draw()
}

// Compare coarse color blocks and edge gradients locally. Never upload the crop.
let epoch = 0
const previews = new Map()
function vector(src, x, y, w, h, background = '#faeddd') {
  const c = document.createElement('canvas')
  c.width = c.height = 16
  const brush = c.getContext('2d', { willReadFrequently: true })
  brush.fillStyle = background
  brush.fillRect(0, 0, 16, 16)
  brush.imageSmoothingQuality = 'high'
  brush.drawImage(src, x, y, w, h, 0, 0, 16, 16)
  const data = brush.getImageData(0, 0, 16, 16).data,
    values = []
  for (let p = 0; p < data.length; p += 4) {
    const row = p >= 64 ? data[p - 64] : data[p],
      col = p % 64 ? data[p - 4] : data[p]
    values.push(data[p], data[p + 1], data[p + 2], Math.abs(data[p] - row), Math.abs(data[p] - col))
  }
  return values
}
async function nearest(crop) {
  const output = $('#likely')
  if (!output) return
  const token = ++epoch,
    candidates = JSON.parse(output.dataset.catalog)
  const background =
    'rgb(' +
    [0, 1, 2]
      .map((i) => [0, 15, 240, 255].map((c) => crop[c * 5 + i]).sort((a, b) => a - b)[1])
      .join(',') +
    ')'
  const scores = await Promise.all(
    candidates.map(async (item) => {
      try {
        const scores = await Promise.all(
          (item.views || [item.src]).map(async (src) => {
            try {
              if (!previews.has(src)) {
                const i = new Image()
                const url = new URL(src, location.origin)
                if (url.origin !== location.origin) return Infinity
                i.src = url.href
                await i.decode()
                previews.set(src, i)
              }
              const photo = previews.get(src)
              const fv = vector(photo, 0, 0, photo.naturalWidth, photo.naturalHeight, background)
              const luminance = (vec) => vec.reduce((s, v, i) => (i % 5 < 3 ? s + v : s), 0)
              const gain = Math.max(0.74, Math.min(1.32, luminance(crop) / Math.max(1, luminance(fv))))
              const distance = (mirror) => {
                let diff = 0
                for (let p = 0; p < 256; p++) {
                  const cell = mirror ? p + 15 - 2 * (p % 16) : p
                  for (let ch = 0; ch < 5; ch++) {
                    const expected =
                      ch === 4 && mirror
                        ? fv[(cell + Number(cell % 16 !== 15)) * 5 + ch]
                        : fv[cell * 5 + ch]
                    diff += (crop[p * 5 + ch] - Math.min(255, gain * expected)) ** 2
                  }
                }
                return Math.sqrt(diff / crop.length)
              }
              return Math.min(distance(false), distance(true))
            } catch {
              return Infinity
            }
          }),
        )
        return { ...item, d: Math.min(...scores) }
      } catch {
        return { ...item, d: Infinity }
      }
    }),
  )
  if (epoch !== token) return
  output.replaceChildren()
  const list = scores.filter((x) => Number.isFinite(x.d)).sort((a, b) => a.d - b.d)
  const contrast = crop.some((v, i) => i % 5 >= 3 && v > 32)
  const strong = contrast && list[0]?.d < 25 && list[1]?.d > list[0].d + 6
  if (!list.length) return
  const title = document.createElement('p')
  title.textContent = strong
    ? ar
      ? 'تطابق مرجّح، راجع الموديل'
      : 'Likely match · verify model'
    : ar
      ? 'تعذّر تحديد اللون بدقة. جرّب صورة أوضح.'
      : 'Uncertain. Try a closer crop.'
  output.append(title)
  for (const [i, v] of list.slice(0, 3).entries()) {
    if (i === (strong ? 1 : 0)) {
      const label = document.createElement('p')
      label.textContent = ar ? 'شبيه حسب اللون والشكل' : 'Similar color and shape'
      output.append(label)
    }
    const a = document.createElement('a')
    a.href = v.href
    a.className = 'chip'
    a.textContent = v.name
    output.append(a)
  }
}
