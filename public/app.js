const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)]
const ar = document.documentElement.lang === 'ar',
  t = (a, b) => (ar ? b : a)
const message = (msg) => {
  const el = $('#message')
  if (window.shopMessage) return window.shopMessage(msg)
  el.hidden = false
  el.textContent = msg
}
for (const el of $$('[data-open]'))
  el.onclick = () => {
    const dlg = document.getElementById(el.dataset.open)
    if (window.shopDialog) return window.shopDialog(dlg, el)
    dlg.showModal()
    dlg.addEventListener('close', () => el.focus(), { once: true })
  }
for (const el of $$('[data-close]')) el.onclick = () => el.closest('dialog').close()
for (const el of $$('[data-print]'))
  el.onclick = () => {
    const doc = el.closest('section') || el.closest('details')
    if (doc) {
      doc.classList.add('printing')
      addEventListener('afterprint', () => doc.classList.remove('printing'), { once: true })
    }
    window.print()
  }
for (const el of $$('[data-pic]'))
  el.onclick = () => {
    $$('[data-pic]').forEach((p) =>
      p.setAttribute('aria-pressed', String(p.dataset.pic === el.dataset.pic)),
    )
    $$('.primary').forEach((pic) => (pic.src = el.querySelector('img').src))
  }
for (const el of $$('.flip')) el.onclick = () => el.closest('article').classList.toggle('turn')
for (const el of $$('img')) {
  const fallback = () => {
    el.alt = t('Image unavailable', 'الصورة غير متاحة')
    el.classList.add('missing')
  }
  el.onerror = fallback
  if (el.complete && !el.naturalWidth) fallback()
}
let n = 0
function rotate(delta) {
  n = (n + 4 + delta) % 4
  const i = $('#hero')
  if (!i) return
  const model = $('#spin select')
  if (model && [...model.options].some((o) => o.value === (n < 2 ? 'C1' : 'C9')))
    model.value = n < 2 ? 'C1' : 'C9'
  if (!i.closest('[data-hero-link]')) return
  const link = i.closest('a')
  link.href =
    '/' + document.documentElement.lang + '/product/' + (n < 2 ? 'C1' : 'C9') + '-58' + link.search
  i.removeAttribute('srcset')
  const frame = link.dataset.frames && JSON.parse(link.dataset.frames)[n]
  i.src = frame?.src || '/p/' + ['hero', '0b', '8', '8b'][n] + '.webp'
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    i.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 280 })
  i.alt = $('[data-caption]').textContent =
    frame?.label ||
    t('Meridian · ', 'ميريديان · ') +
      (n < 2 ? t('Midnight', 'كحلي') : t('Blue', 'أزرق')) +
      (n % 2 ? t(' / Back', ' / خلف') : '')
}
for (const el of $$('[data-frame]')) el.onclick = () => rotate(+el.dataset.frame)
for (const el of $$('.show,.images,#zoom,.picture')) {
  let start
  el.onpointerdown = (ev) => {
    start = ev
  }
  el.ondragstart = () => false
  el.onpointerup = (ev) => {
    if (!start) return
    const dx = start.clientX - ev.clientX
    if (el.id === 'zoom' && ev.clientY - start.clientY > 85) el.close()
    if (Math.abs(dx) > 45) {
      el.addEventListener(
        'click',
        (event) => {
          event.preventDefault()
          event.stopImmediatePropagation()
        },
        { once: true, capture: true },
      )
      if (el.classList.contains('show')) rotate((ar ? -1 : 1) * Math.sign(dx))
      else if (el.closest('.card')) el.closest('.card').classList.toggle('turn')
      else {
        const pics = $$('.product .thumbs:first-of-type [data-pic]')
        if (pics.length)
          pics[
            (pics.findIndex((b) => b.firstChild.src === $('.primary').src) +
              pics.length +
              (ar ? -1 : 1) * Math.sign(dx)) %
              pics.length
          ].click()
      }
    }
    start = null
  }
}
if ($('#zoom')) $('#zoom img').onclick = () => $('#zoom').classList.toggle('big')
for (const el of $$('[data-time]')) {
  const update = () => {
    const s = Math.max(0, Math.ceil((Number(el.dataset.time) - Date.now()) / 1000))
    el.textContent = s ? Math.floor(s / 60) + 'm ' + (s % 60) + 's' : t('Time elapsed', 'انتهى الوقت')
  }
  update()
  setInterval(update, 1000)
}
for (const el of $$('form'))
  el.addEventListener('submit', (event) => {
    if (event.defaultPrevented) return
    if (el.hasAttribute('aria-busy')) {
      event.preventDefault()
      return
    }
    if (el.matches('form[action$="/do/hold"]')) {
      event.preventDefault()
      void placeOrder(el)
      return
    }
    el.setAttribute('aria-busy', 'true')
    setTimeout(() => message(t('Still working…', 'يرجى الانتظار…')), 2500)
    if (el.method === 'post') localStorage.setItem('021:sync', Date.now())
  })
onstorage = (ev) => {
  if (ev.key === '021:sync' && !$('input:focus')) setTimeout(() => location.reload(), 550)
}
onoffline = () =>
  message(t('Offline. Check your connection and retry.', 'لا يوجد اتصال بالإنترنت. تحقق من الشبكة وأعد المحاولة.'))
ononline = () => location.reload()
onpageshow = (ev) => {
  if (ev.persisted) location.reload()
}
const loc = location.pathname.slice(3) + location.search
addEventListener('pagehide', () => sessionStorage.setItem('021:' + loc, scrollY))
if (
  performance.getEntriesByType('navigation')[0]?.type === 'back_forward' ||
  sessionStorage.getItem('021:restore') === loc
) {
  sessionStorage.removeItem('021:restore')
  scrollTo(0, Number(sessionStorage.getItem('021:' + loc)))
}
for (const a of $$('.lang')) a.onclick = () => sessionStorage.setItem('021:restore', loc)
for (const file of ['tools', 'mirror', 'office'])
  if ($('[data-' + file + ']'))
    import('/' + file + '.js').catch(() =>
      message(t('Unavailable. Try the manual options.', 'استخدم الخيارات اليدوية.')),
    )

for (const file of $$('input[name=photo]')) {
  file.removeAttribute('name')
  file.onchange = async () => {
    const blob = file.files[0]
    file.form.querySelector('input[type=hidden][name=photo]')?.remove()
    if (!blob) return
    const receipt = file.form.matches('form[action$="/do/proof"]')
    if (
      blob.size > 2800000 ||
      (!(receipt && blob.type === 'application/pdf') && !/^image\/(png|jpeg|webp)$/.test(blob.type))
    ) {
      file.value = ''
      message(
        receipt
          ? t(
              'Use a single-page PDF or image up to 2.8 MB.',
              'أرفق صورة أو PDF من صفحة واحدة حتى 2.8 ميغا.',
            )
          : t('Use a smaller JPEG, PNG or WebP.', 'اختر صورة أصغر حجماً.'),
      )
      return
    }
    const reader = new FileReader(),
      node = document.createElement('input')
    node.type = 'hidden'
    node.name = 'photo'
    file.form.append(node)
    const btn = file.form.querySelector('button:not([type=button])') || file.form.querySelector('button')
    if (file.form.hasAttribute('data-preview-only')) return
    btn.disabled = true
    reader.onload = () => {
      if (file.form.querySelector('[name=redacted]')) {
        import('/redact.js').then((m) => m.redact(file, reader.result, node, btn))
        return
      }
      node.value = reader.result
      btn.disabled = false
    }
    reader.onerror = () => {
      file.value = ''
      btn.disabled = false
    }
    reader.readAsDataURL(blob)
  }
}

for (const b of $$('[data-pin]'))
  b.onclick = () => {
    const status = $('#pin-status')
    if (!navigator.geolocation) {
      status.textContent = t('Enter the address manually', 'اكتب العنوان يدوياً')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const input = $('[name=address]')
        input.value =
          input.value.replace(/\s*\[GPS .+?\]$/, '') +
          ' [GPS ' +
          coords.latitude.toFixed(5) +
          ', ' +
          coords.longitude.toFixed(5) +
          ']'
        status.textContent = t(
          'Coordinates added. Edit the address to remove them.',
          'أُضيف الموقع إلى العنوان. يمكنك حذفه في أي وقت.',
        )
      },
      () => (status.textContent = t('Use manual address entry.', 'اكتب العنوان يدوياً.')),
      { timeout: 10000 },
    )
  }
for (const b of $$('[data-preview]'))
  b.onclick = () => {
    const panel = $('#boxlook'),
      sel = $('select[name=wrap]')
    if (!sel || !panel) return
    panel.hidden = false
    panel.src =
      '/pack/' +
      (sel.value === 'standard' || sel.value === 'box' ? panel.dataset.size : sel.value) +
      '.png'
  }
if ($('[name=wrap]'))
  $('[name=wrap]').addEventListener('change', () => {
    $('[data-preview]')?.click()
  })

for (const el of $$('[data-rotate]'))
  el.addEventListener('click', async () => {
    const dlg = $('#spin')
    if (el.disabled || dlg.open) return
    el.disabled = true
    try {
      const m = await import('/rotate.js')
      await m.view(dlg)
      if (window.shopDialog) return window.shopDialog(dlg, el)
      dlg.showModal()
      dlg.addEventListener('close', () => el.focus(), { once: true })
    } catch {
      message(
        t('Use front and back stills on this device.', 'استخدم الصور الأمامية والخلفية على جهازك.'),
      )
    } finally {
      el.disabled = false
    }
  })
const footerQuery = matchMedia('(max-width: 780px)')
function groupFooter() {
  for (const item of $$('.footGroup')) item.open = !footerQuery.matches
}
groupFooter()
footerQuery.addEventListener('change', groupFooter)
async function placeOrder(form) {
  const help = form.querySelector('[data-checkout-help]')
  const phone = form.elements.phone
  const normalized = phone.value.replace(/[\s-]/g, '').replace(/^0(?=9\d{8}$)/, '+218')
  const valid = (phone.dataset.local === 'true' ? /^\+2189\d{8}$/ : /^\+[1-9]\d{7,14}$/).test(normalized)
  phone.setAttribute('aria-invalid', String(!valid))
  if (!valid) {
    help.textContent = t('Check the phone number and country code.', 'راجع رقم الهاتف ومفتاح الدولة.')
    phone.focus()
    return
  }
  help.textContent = t('Confirming your order…', 'جاري تأكيد طلبك…')
  form.setAttribute('aria-busy', 'true')
  const btn = form.querySelector('button:not([type=button])')
  btn.disabled = true
  try {
    const result = await fetch(form.action, {
      method: 'POST',
      redirect: 'error',
      headers: { accept: 'application/json' },
      body: new URLSearchParams(new FormData(form)),
      signal: AbortSignal.timeout(24000),
    })
    const reply = await result.json()
    if (result.ok && /^\/(ar|en)\/order\/021-[\w-]+$/.test(reply.path)) {
      try {
        localStorage.setItem('021:sync', Date.now())
      } catch {
        // The current checkout still completes if the browser blocks cross-tab storage.
      }
      location.assign(reply.path)
      return
    }
    help.textContent =
      reply.message || t('Review delivery and payment and retry.', 'راجع التوصيل وطريقة الدفع وعاود.')
  } catch {
    help.textContent = t(
      'Could not confirm. Your details are still here. Retry this order.',
      'تعذّر تأكيد الطلب. بياناتك محفوظة، أعد المحاولة بالطلب نفسه.',
    )
  }
  btn.disabled = false
  form.removeAttribute('aria-busy')
}
