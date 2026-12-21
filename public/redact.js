export function redact(file, raw, node, button) {
  const photo = new Image()
  photo.onload = () => {
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 1100 / Math.max(photo.width, photo.height))
    canvas.width = photo.width * ratio
    canvas.height = photo.height * ratio
    const ctx = canvas.getContext('2d')
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height)
    const area = file.form
    area.querySelectorAll('canvas,.redaction').forEach((x) => x.remove())
    const hint = document.createElement('p')
    hint.className = 'redaction'
    hint.textContent =
      document.documentElement.lang === 'ar'
        ? 'اسحب فوق الملصق لإخفائه قبل الإرسال. لإعادة المحاولة، اختر الصورة مجدداً.'
        : 'Drag over labels to cover them. Select the file again to reset.'
    file.parentNode.after(hint, canvas)
    const xy = (e) => [
      (e.offsetX * canvas.width) / canvas.clientWidth,
      (e.offsetY * canvas.height) / canvas.clientHeight,
    ]
    let start
    canvas.onpointerdown = (e) => {
      e.preventDefault()
      canvas.setPointerCapture(e.pointerId)
      start = xy(e)
    }
    canvas.onpointerup = (e) => {
      if (!start) return
      const [x, y] = xy(e)
      ctx.fillStyle = '#061226'
      ctx.fillRect(start[0], start[1], x - start[0], y - start[1])
      node.value = canvas.toDataURL('image/jpeg', 0.88)
      start = null
    }
    node.value = canvas.toDataURL('image/jpeg', 0.88)
    button.disabled = false
  }
  photo.src = raw
}
