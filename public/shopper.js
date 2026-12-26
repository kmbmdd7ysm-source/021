// Progressive enhancements for the customer shell only.
;(() => {
  const $ = (s, root = document) => root.querySelector(s),
    $$ = (s, root = document) => [...root.querySelectorAll(s)]
  const lang = document.documentElement.lang,
    ar = lang === 'ar',
    t = (a, b) => (ar ? b : a),
    path = '/' + lang + '/'
  const sym = (k) => $('.i-' + k, $('#symbols').content).cloneNode(true)
  const el = (tag, cls = '', txt = '') => {
    const item = document.createElement(tag)
    item.className = cls
    item.textContent = txt
    return item
  }
  const storage = (k, val) => {
    try {
      if (k === 'destination' && val !== undefined)
        document.cookie =
          'city021=' +
          encodeURIComponent(val || '') +
          '; Path=/; SameSite=Lax; Secure; Max-Age=' +
          (val ? 2592000 : 0)
      if (val !== undefined) sessionStorage.setItem('021:' + k, JSON.stringify(val))
      else return JSON.parse(sessionStorage.getItem('021:' + k) || 'null')
    } catch {
      return null
    }
  }
  const load = async (url, signal) => {
    const target = new URL(url, location.href)
    if (target.origin !== location.origin) throw Error()
    const r = await fetch(target, { signal, credentials: 'same-origin' })
    if (!r.ok || !r.headers.get('content-type')?.includes('text/html')) throw Error()
    const template = document.createElement('template')
    template.innerHTML = await r.text()
    return template.content
  }
  const failure = t(
    'Couldn’t load this. Check your connection and try again.',
    'تعذّر التحميل. تحقق من اتصالك وأعد المحاولة.',
  )
  let timer
  function message(text, action) {
    const msg = $('#message')
    clearTimeout(timer)
    msg.replaceChildren(text)
    if (action) msg.append(action)
    msg.hidden = false
    timer = setTimeout(() => (msg.hidden = true), action ? 5400 : 3200)
  }
  window.shopMessage = message
  for (const button of $$('[data-copy-iban]')) {
    const iban = button.previousElementSibling
    button.hidden = false
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(iban.textContent)
        message(t('IBAN copied', 'تم نسخ الآيبان'))
      } catch {
        window.getSelection()?.selectAllChildren(iban)
        message(t('Copy the selected IBAN manually.', 'انسخ الآيبان المحدد يدويًا.'))
      }
    }
  }
  const undo = (text, run) => {
    const button = el('button', '', t('Undo', 'تراجع'))
    button.onclick = () => {
      button.disabled = true
      run()
    }
    message(text, button)
  }
  for (const image of $$('img[loading=lazy]')) {
    if (image.complete) image.classList.add('loaded')
    else image.addEventListener('load', () => image.classList.add('loaded'), { once: true })
  }
  let active,
    switching = false
  const panels = []
  function show(record) {
    active = record
    const { dlg } = record
    if (!dlg.open) dlg.showModal()
    dlg.hidden = false
    dlg.scrollTop = record.scroll || 0
    if (record.focus?.isConnected) record.focus.focus({ preventScroll: true })
    else if (dlg.id === 'search') $('input', dlg).focus()
    else if (dlg.id === 'inspect') $('[data-close]', dlg).focus()
  }
  function open(dlg, from) {
    if (!dlg || dlg.open || switching) return
    if (active?.dlg.open) {
      active.scroll = active.dlg.scrollTop
      active.focus = from
      panels.push(active)
      // Suspend the underlying viewer without tearing down its WebGL renderer.
      active.dlg.hidden = true
      active = undefined
    }
    history.pushState({ panel: dlg.id }, '', location.href)
    show({ dlg, from })
  }
  window.shopDialog = open
  function pop() {
    if (!active) return
    const { dlg, from } = active
    active = undefined
    if (dlg.open) dlg.close()
    if (panels.length) show(panels.pop())
    else from?.focus({ preventScroll: true })
  }
  window.addEventListener('popstate', () => {
    switching = false
    pop()
  })
  for (const dlg of $$('dialog')) {
    dlg.addEventListener('close', () => {
      if (active?.dlg !== dlg || dlg.open) return
      if (history.state?.panel === dlg.id) {
        switching = true
        history.back()
      } else pop()
    })
    dlg.addEventListener('click', (ev) => {
      if (ev.target === dlg) {
        const r = dlg.getBoundingClientRect()
        if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
          dlg.close()
      }
    })
    let touch
    dlg.addEventListener(
      'touchstart',
      (ev) => {
        touch = ev.target.closest('.panelTop') ? ev.touches[0] : null
      },
      { passive: true },
    )
    dlg.addEventListener('touchend', (ev) => {
      if (touch && ev.changedTouches[0].clientY - touch.clientY > 80 && dlg.scrollTop < 4) dlg.close()
      touch = null
    })
    const heading = $('.panelTop strong', dlg)
    if (!heading && !dlg.hasAttribute('aria-label'))
      dlg.setAttribute(
        'aria-label',
        dlg.id === 'zoom'
          ? t('Product photographs', 'صور المنتج')
          : dlg.id === 'spin'
            ? t('Interactive 3D view', 'عرض ثلاثي الأبعاد')
            : document.title,
      )
  }
  document.addEventListener('keydown', (ev) => {
    const target = ev.target.closest('[data-options], [data-suggestions], [data-sort-menu]')
    if (target && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) {
      const choices = $$('button:not(:disabled),a', target).filter((it) => !it.hidden && it.offsetWidth)
      if (!choices.length) return
      ev.preventDefault()
      const i = choices.indexOf(document.activeElement)
      choices[
        ev.key === 'Home'
          ? 0
          : ev.key === 'End'
            ? choices.length - 1
            : (i + (ev.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length
      ].focus()
    }
  })
  function installSelect(select) {
    if (select.multiple || select.closest('.nativeChoice,[data-office]')) return
    const label = select.closest('label')
    const name =
      label?.firstChild?.textContent?.trim() || select.getAttribute('aria-label') || t('Choose', 'اختر')
    const button = el('button', 'picker')
    button.type = 'button'
    button.setAttribute('aria-haspopup', 'dialog')
    const city = select.name === 'city'
    const swatch = (option) => {
      if (!option) return null
      if (option.dataset.src) {
        const img = el('img', 'selectPicture')
        img.alt = ''
        img.src = option.dataset.src
        return img
      }
      if (!['fabric', 'crown', 'shade', 'color', 'brim', 'thread'].includes(select.name)) return null
      const i = [
        'navy',
        'forest',
        'burgundy',
        'chocolate',
        'stone',
        'washed black',
        'cream',
        'blue',
      ].indexOf(option.value)
      return i < 0 ? null : el('i', 'tone s' + i)
    }
    const update = () => {
      button.replaceChildren()
      const mark = swatch(select.selectedOptions[0])
      if (mark) button.append(mark)
      if (city) button.append(sym('location'))
      const title = select.selectedOptions[0]?.textContent || t('Choose', 'اختر')
      button.append(el('span', '', title), sym('down'))
      button.disabled = select.disabled
      button.setAttribute('aria-label', name + ' · ' + title)
    }
    select.classList.add('nativeChoice')
    select.tabIndex = -1
    select.setAttribute('aria-hidden', 'true')
    select.after(button)
    update()
    select.addEventListener('change', update)
    select.addEventListener('invalid', (evt) => {
      evt.preventDefault()
      button.focus()
      message(t('Choose an option', 'اختر من القائمة'))
    })
    new MutationObserver(update).observe(select, { childList: true, attributes: true, subtree: true })
    button.onclick = () => {
      const sheet = $('#choice'),
        list = $('[data-options]', sheet),
        search = $('input', sheet)
      $('#choice-title').textContent = name
      search.value = ''
      search.placeholder = city
        ? t('Search cities', 'ابحث عن مدينة')
        : t('Search options', 'ابحث في الخيارات')
      search.parentElement.hidden = !(city || select.options.length > 6)
      const build = () => {
        list.replaceChildren()
        for (const option of select.options) {
          if (
            option.hidden ||
            !(option.textContent + ' ' + (city ? option.value : ''))
              .toLowerCase()
              .includes(search.value.trim().toLowerCase())
          )
            continue
          const entry = el('button', 'linkRow')
          entry.type = 'button'
          entry.disabled = option.disabled
          if (option.dataset.example) {
            const thumb = el('img')
            thumb.src = option.dataset.example
            thumb.alt = ''
            entry.append(thumb)
          }
          const sample = swatch(option)
          if (sample) entry.append(sample)
          entry.append(option.textContent)
          entry.setAttribute('aria-pressed', String(option.selected))
          if (option.selected) entry.append(sym('check'))
          entry.onclick = () => {
            select.value = option.value
            update()
            window.addEventListener(
              'popstate',
              () => {
                select.dispatchEvent(new Event('input', { bubbles: true }))
                select.dispatchEvent(new Event('change', { bubbles: true }))
              },
              { once: true },
            )
            sheet.close()
          }
          list.append(entry)
        }
        if (!list.children.length)
          list.append(
            el('p', 'muted', t('No matches. Try another name.', 'لا توجد نتائج. جرّب اسماً آخر.')),
          )
      }
      search.oninput = build
      search.onkeydown = (ev) => {
        if (ev.key === 'ArrowDown') $('button', list)?.focus()
      }
      build()
      open(sheet, button)
      if (search.parentElement.hidden) $('[aria-pressed=true]', list)?.focus()
    }
  }
  for (const select of $$('select')) installSelect(select)
  for (const label of $$('label:has(input[type=file])')) label.prepend(sym('upload'))
  document.addEventListener(
    'invalid',
    (ev) => {
      for (const d of $$('details:not([open])')) if (d.contains(ev.target)) d.open = true
    },
    true,
  )
  document.addEventListener(
    'submit',
    (ev) => {
      if (ev.target.matches('[data-preview-only]')) ev.preventDefault()
      if (!navigator.onLine) {
        ev.preventDefault()
        message(failure)
      }
    },
    true,
  )
  for (const a of $$('a[data-smart-back]'))
    a.onclick = (ev) => {
      if (
        document.referrer.startsWith(location.origin + path) &&
        /\/(shop|new|collections|styles|favorites|search|ready|discover|color)(\?|$)/.test(
          document.referrer,
        )
      ) {
        ev.preventDefault()
        history.back()
      }
    }

  const header = $('header')
  let lastPosition = scrollY
  window.addEventListener(
    'scroll',
    () => {
      if (Math.abs(scrollY - lastPosition) < 12) return
      header.classList.toggle('hideBar', scrollY > lastPosition && scrollY > 130)
      lastPosition = scrollY
    },
    { passive: true },
  )
  const reset = $('form[action$="/do/reset"]')
  if (reset && $('#resetCheck')) {
    let sure = false
    reset.addEventListener('submit', (ev) => {
      if (!sure) {
        ev.preventDefault()
        open($('#resetCheck'), $('button', reset))
      }
    })
    $('[data-reset-ok]').onclick = () => {
      sure = true
      storage('searches', [])
      reset.requestSubmit()
    }
  }
  const drawer = $('#drawer'),
    root = $('[data-menu-root]'),
    sections = $$('[data-section]')
  function closeLevel() {
    const opener = $('[data-section][aria-expanded=true]')
    if (!opener) return
    $('#' + opener.getAttribute('aria-controls')).hidden = true
    opener.setAttribute('aria-expanded', 'false')
    root.hidden = false
    if (drawer.open) opener.focus()
  }
  for (const entry of sections)
    entry.onclick = () => {
      const level = $('#' + entry.getAttribute('aria-controls'))
      entry.setAttribute('aria-expanded', 'true')
      root.hidden = true
      level.hidden = false
      drawer.scrollTop = 0
      $('[data-menu-back]', level).focus()
    }
  for (const back of $$('[data-menu-back]')) back.onclick = closeLevel
  drawer.addEventListener('close', closeLevel)
  drawer.addEventListener('cancel', (ev) => {
    if (root.hidden) {
      ev.preventDefault()
      closeLevel()
    }
  })

  const search = $('#search'),
    query = $('input[name=q]', search),
    matches = $('[data-matches]'),
    rest = $('.searchRest')
  const past = $('[data-history]')
  if (rest.dataset.personal === 'false') storage('searches', [])
  const clearQuery = $('[data-erase-search]')
  clearQuery.hidden = !query.value
  clearQuery.onclick = () => {
    query.value = ''
    query.oninput()
    query.focus()
  }
  const memory = () => storage('searches') || []
  const renderHistory = () => {
    past.replaceChildren()
    if (!memory().length) return
    const header = el('div', 'between'),
      clear = el('button', 'under', t('Clear', 'مسح'))
    clear.onclick = () => {
      storage('searches', [])
      renderHistory()
    }
    header.append(el('h3', '', t('Recent searches', 'آخر عمليات البحث')), clear)
    const row = el('div', 'row')
    for (const text of memory()) {
      const item = el('a', 'chip', text)
      item.href = path + 'search?q=' + encodeURIComponent(text)
      row.append(item)
    }
    past.append(header, row)
  }
  renderHistory()
  function remember() {
    const text = query.value.trim().slice(0, 70)
    if (rest.dataset.personal === 'true' && text && !/[@]|\d{6}/.test(text))
      storage('searches', [text, ...memory().filter((x) => x !== text)].slice(0, 4))
  }
  query.form.addEventListener('submit', remember)
  matches.addEventListener('click', remember)
  function delayed(run, ms) {
    let wait, controller
    return () => {
      clearTimeout(wait)
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      wait = setTimeout(
        () =>
          run(signal).catch(() => {
            if (!signal.aborted) message(failure)
          }),
        ms,
      )
    }
  }
  const suggest = delayed(async (signal) => {
    const text = query.value.trim()
    if (text.length < 2) return
    const url = path + 'shop?q=' + encodeURIComponent(text)
    matches.setAttribute('aria-busy', 'true')
    try {
      const doc = await load(url, signal)
      if (signal.aborted) return
      matches.replaceChildren()
      const results = $$('.grid article.card', doc).slice(0, 4)
      for (const card of results) {
        const a = el('a', 'linkRow'),
          pic = $('.images img', card).cloneNode()
        pic.alt = ''
        a.href = $('a[href*="/product/"]', card).getAttribute('href')
        a.append(pic, $('.between b', card), $('bdi', card), sym('forward'))
        matches.append(a)
      }
      if (!results.length)
        matches.append(
          el(
            'p',
            'muted',
            t(
              'No matching caps. Try a style or send a request.',
              'لم نجد قبعة مطابقة. جرّب اسم الطراز أو أرسل طلباً خاصاً.',
            ),
          ),
        )
      const all = el(
        'a',
        'under',
        t('View results', 'عرض النتائج') + ' (' + ($('[data-count]', doc)?.dataset.count || 0) + ')',
      )
      all.href = path + 'search?q=' + encodeURIComponent(text)
      all.append(sym('next'))
      matches.append(all)
    } catch {
      if (!signal.aborted) matches.replaceChildren(failure)
    } finally {
      if (!signal.aborted) matches.removeAttribute('aria-busy')
    }
  }, 280)
  query.oninput = () => {
    clearQuery.hidden = !query.value
    const ready = query.value.trim().length >= 2
    rest.hidden = ready
    matches.hidden = !ready
    matches.removeAttribute('aria-busy')
    matches.replaceChildren()
    if (ready) matches.append(el('p', 'muted', t('Searching…', 'جاري البحث…')))
    suggest()
  }
  query.onkeydown = (ev) => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault()
      $$('#suggestions a')
        .find((a) => a.offsetWidth)
        ?.focus()
    }
  }
  search.addEventListener('close', () => {
    query.value = ''
    query.oninput()
    renderHistory()
  })
  const refine = $('.refine')
  if (document.body.dataset.page === 'shop' && refine) {
    const query = new URLSearchParams(location.search)
    const allowed = [...$$('input[name]', refine).map((x) => x.name), 'sort']
    storage(
      'shopFilters',
      new URLSearchParams(
        [...query].filter(([k, v]) => allowed.includes(k) && k !== 'q' && !!v),
      ).toString(),
    )
  } else if (storage('shopFilters')) {
    for (const a of $$('header a, #drawer a, footer a, a[data-smart-back]')) {
      const target = new URL(a.href)
      if (target.pathname === path + 'shop' && !target.search) {
        target.search = storage('shopFilters')
        a.href = target.href
      }
    }
  }
  if (refine) {
    const results = $('[data-results]'),
      count = $('[data-count]').dataset.count
    const params = () => new URLSearchParams([...new FormData(refine)].filter(([, v]) => v))
    const print = (n) => {
      results.textContent = t('Show results', 'عرض النتائج') + ' (' + n + ')'
      results.removeAttribute('aria-busy')
    }
    const recalc = delayed(async (signal) => {
      if (!$('#filters').open) return
      try {
        const listing = document.body.dataset.page === 'search' ? path + 'shop' : location.pathname
        const doc = await load(listing + '?' + params(), signal)
        if (signal.aborted || !$('#filters').open) return
        print($('[data-count]', doc).dataset.count)
      } catch {
        if (!signal.aborted) {
          results.removeAttribute('aria-busy')
          results.textContent = t('Apply filters', 'تطبيق التصفية')
        }
      }
    }, 190)
    const refresh = () => {
      for (const d of $$('details', refine)) {
        const head = $('summary', d)
        let tag = $('small', head)
        if (!tag) head.append((tag = el('small')))
        const checked = $('input:checked', d)
        tag.textContent = checked
          ? checked.parentElement.textContent
          : $$('[type=number]', d).some((x) => x.value)
            ? t('Selected', 'محدّد')
            : ''
      }
    }
    let checked
    for (const input of $$('[type=radio]', refine)) {
      input.parentElement.addEventListener('pointerdown', () => (checked = input.checked))
      input.onkeydown = (ev) => {
        checked = ev.key === ' ' && input.checked
      }
      input.onclick = () => {
        if (checked) {
          input.checked = false
          input.dispatchEvent(new Event('input', { bubbles: true }))
        }
        checked = false
      }
    }
    refine.oninput = (ev) => {
      const input = ev.target
      if (input.dataset.price) refine.elements[input.dataset.price].value = input.value
      if (input.type === 'number')
        $('[data-price=' + input.name + ']').value = input.value || input.placeholder
      if (input.checked && ['ready', 'pre'].includes(input.name))
        refine.elements[input.name === 'pre' ? 'ready' : 'pre'].checked = false
      refresh()
      results.setAttribute('aria-busy', 'true')
      recalc()
    }
    $('[data-clear]').onclick = () => {
      for (const input of $$('input', refine)) {
        if (input.type === 'range') input.value = input.dataset.price === 'min' ? 0 : input.max
        else if (['checkbox', 'radio'].includes(input.type)) input.checked = false
        else input.value = ''
      }
      refresh()
      recalc()
    }
    refine.onsubmit = (ev) => {
      ev.preventDefault()
      location.assign(location.pathname + '?' + params())
    }
    $('#filters').addEventListener('close', () => {
      refine.reset()
      refresh()
      print(count)
    })
  }

  const inspect = $('#inspect'),
    spot = $('[data-inspect]')
  let inspectRequest
  async function quick(url, button) {
    inspectRequest?.abort()
    inspectRequest = new AbortController()
    const { signal } = inspectRequest
    if (!inspect.open) open(inspect, button)
    spot.setAttribute('aria-busy', 'true')
    if (!spot.children.length) spot.append(el('div', 'photoLoading', t('Loading…', 'جاري التحميل…')))
    try {
      const doc = await load(url, signal)
      if (signal.aborted) return
      const item = $('.product', doc)
      if (!item) throw Error()
      const hero = $('.picture img', item)
      const picks = $('.picksInfo', item),
        buy = $('.purchase', item),
        info = $('.quickInfo', item)
      for (const a of $$('a', picks)) {
        a.onclick = (ev) => {
          ev.preventDefault()
          quick(a.href, a)
        }
      }
      $('[data-open]', picks)?.remove()
      const full = el('a', 'under', t('Product details', 'تفاصيل المنتج'))
      full.href = url
      full.append(sym('next'))
      spot.replaceChildren(...[hero, info, picks, $('.estimate', item), buy, full].filter(Boolean))
      if (button?.closest?.('#inspect') || !button?.isConnected)
        $(button?.closest('.sizes') ? '.sizes .active' : '.swatchLink.selected', spot)?.focus({
          preventScroll: true,
        })
    } catch {
      if (!signal.aborted) spot.replaceChildren(failure)
    } finally {
      if (!signal.aborted) spot.removeAttribute('aria-busy')
    }
  }
  inspect.addEventListener('close', () => {
    inspectRequest?.abort()
    spot.replaceChildren()
  })
  for (const btn of $$('[data-quick]'))
    btn.onclick = () => {
      const url = new URL($('a[href*="/product/"]', btn.closest('.card')).href)
      if (storage('destination')) url.searchParams.set('city', storage('destination'))
      quick(url.href, btn)
    }
  for (const btn of $$('.flip')) {
    const card = btn.closest('.card')
    new MutationObserver(() =>
      btn.setAttribute('aria-pressed', String(card.classList.contains('turn'))),
    ).observe(card, { attributes: true, attributeFilter: ['class'] })
  }
  const zoom = $('#zoom')
  if (zoom) {
    const toggle = () => {
      zoom.classList.toggle('big')
      $('[data-magnify]').setAttribute('aria-pressed', String(zoom.classList.contains('big')))
    }
    $('[data-magnify]').onclick = toggle
    zoom.addEventListener('close', () => {
      if (zoom.classList.contains('big')) toggle()
    })
    zoom.addEventListener('click', (ev) => {
      if (ev.target.matches('img.primary'))
        $('[data-magnify]').setAttribute('aria-pressed', String(zoom.classList.contains('big')))
    })
    const share = $('[data-share-product]')
    share.onclick = async () => {
      const url = location.origin + location.pathname
      try {
        if (navigator.share) await navigator.share({ url, title: document.title })
        else {
          await navigator.clipboard.writeText(url)
          message(t('Link copied', 'تم نسخ الرابط'))
        }
      } catch (err) {
        if (err.name !== 'AbortError') message(url)
      }
    }
  }
  const buy = $('.buyRail')
  if (buy) {
    const primary = $('.purchase form[action$="/do/add"]')
    new IntersectionObserver(([entry]) => {
      buy.hidden = entry.isIntersecting || entry.boundingClientRect.bottom > 0
    }).observe(primary)
    $('[data-buy]').onclick = () => primary.requestSubmit()
  }
  const gifts = $('[data-gift-options]')
  if (gifts) {
    const catalog = JSON.parse(gifts.dataset.giftOptions)
    const { model, sku, wrap, message: note } = $('form', gifts).elements
    const summary = () => {
      const item = catalog.find((v) => v.id === sku.value)
      if (!item) return
      const gift = wrap.value === 'gift'
      note.closest('label').hidden = !gift
      $('[data-gift-delivery]').hidden = !gift
      $('[data-standard-delivery]').hidden = gift
      const image = $('.giftCap', gifts),
        box = $('.giftPack', gifts)
      image.src = item.src
      image.alt = item.label
      if (box) box.src = gift ? '/pack/gift.png' : '/pack/single.png'
      $('[data-review-item]').textContent = [
        item.label,
        item.size,
        wrap.selectedOptions[0].textContent,
      ].join(' · ')
      $('[data-review-message]').textContent = gift ? note.value : ''
    }
    const sizes = () => {
      const selected = sku.value
      sku.replaceChildren(
        ...catalog
          .filter((x) => x.model === model.value)
          .map((x) => new Option(x.size, x.id, false, x.id === selected)),
      )
      sku.dispatchEvent(new Event('change', { bubbles: true }))
    }
    model.addEventListener('change', sizes)
    gifts.addEventListener('change', summary)
    note.addEventListener('input', summary)
    if ($('[data-browse-only]')) note.removeAttribute('name')
    sizes()
  }
  const shareBag = $('[data-share-bag]')
  if (shareBag) {
    const picked = () => $$('[data-share-item]:checked').map((input) => input.value)
    for (const item of $$('[data-share-item]'))
      item.onchange = () => {
        shareBag.disabled = !picked().length
      }
    shareBag.onclick = async () => {
      const url = new URL(path + 'shared', location.origin)
      url.searchParams.set('items', picked().join(','))
      try {
        if (navigator.share) await navigator.share({ url: url.href, title: '021' })
        else {
          await navigator.clipboard.writeText(url.href)
          message(t('Link copied', 'تم نسخ الرابط'))
        }
      } catch (err) {
        if (err.name !== 'AbortError') message(url.href)
      }
    }
  }
  const city = $('.destination select')
  const alias = new URLSearchParams(location.search).get('city')
  if (alias && [city, $('.checkoutOptions [name=city]')].some((s) => s && s.value === alias))
    storage('destination', alias)
  if (storage('destination')) {
    for (const a of $$(
      'a[href*="/product/"],a[href$="/bag"],a[href$="/checkout"],a[href$="/shop"],a[href*="/shop?"],a[href$="/new"],a[href$="/ready"]',
    )) {
      const product = new URL(a.href)
      if (!product.searchParams.has('city')) {
        product.searchParams.set('city', storage('destination'))
        a.href = product.href
      }
    }
  }
  const keepView = () => {
    storage('productScroll', scrollY)
  }
  for (const link of $$('.detailColumn .picksInfo a')) link.addEventListener('click', keepView)
  if (city)
    city.onchange = () => {
      storage('destination', city.value)
      keepView()
      city.form.requestSubmit()
    }
  if (document.body.dataset.page === 'product' && storage('productScroll') !== null) {
    const y = storage('productScroll')
    storage('productScroll', null)
    scrollTo(0, y)
  }
  for (const form of $$('form[action$="/do/like"]')) {
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault()
      if (form.hasAttribute('aria-busy')) return
      form.setAttribute('aria-busy', 'true')
      try {
        const r = await fetch(form.action, {
          method: 'POST',
          body: new URLSearchParams(new FormData(form)),
        })
        if (!r.ok) throw Error()
        const sku = form.elements.sku.value,
          saved = $('svg', form).getAttribute('fill') === 'none'
        for (const f of $$('form[action$="/do/like"]')) {
          if (f.elements.sku.value !== sku) continue
          $('svg', f).setAttribute('fill', saved ? 'currentColor' : 'none')
          $('button', f).setAttribute('aria-pressed', String(saved))
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
            $('svg', f).animate([{ scale: 1 }, { scale: 1.23 }, { scale: 1 }], { duration: 260 })
        }
        if (document.body.dataset.page === 'favorites') {
          location.reload()
          return
        }
        undo(
          saved
            ? t('Saved to favorites', 'انضاف للمفضلة')
            : t('Removed from favorites', 'انحذف من المفضلة'),
          () => form.requestSubmit(),
        )
        localStorage.setItem('021:sync', Date.now())
      } catch {
        message(failure)
      } finally {
        form.removeAttribute('aria-busy')
      }
    })
    $('button', form).setAttribute(
      'aria-pressed',
      String($('svg', form)?.getAttribute('fill') === 'currentColor'),
    )
  }
  document.addEventListener('submit', (ev) => {
    if (ev.defaultPrevented) return
    const f = ev.target
    if (f.matches('form[action$="/do/logout"],form[action$="/do/reset"]') && !ev.defaultPrevented) {
      storage('searches', [])
      storage('destination', null)
      storage('shopFilters', null)
      storage('bagTerms', null)
    }
    if (f.matches('form[action$="/do/add"]')) storage('justAdded', true)
    if (
      f.matches('form[action$="/do/bag"]') &&
      Number(f.elements.n.value) === -Number(f.closest('[data-qty]')?.dataset.qty)
    )
      storage('removed', { sku: f.elements.sku.value, n: -Number(f.elements.n.value) })
  })
  if (document.body.dataset.page === 'bag' && !$('.cartLine')) storage('bagTerms', null)
  if (document.body.dataset.page === 'bag') {
    if (storage('justAdded')) {
      message(t('Added to bag', 'أُضيف المنتج إلى السلة'))
      storage('justAdded', null)
    }
    const removed = storage('removed')
    if (removed) {
      storage('removed', null)
      undo(t('Removed from bag', 'حُذف المنتج من السلة'), async () => {
        try {
          const response = await fetch(path + 'do/bag', {
            method: 'POST',
            body: new URLSearchParams({
              ...removed,
              csrf: $('[data-bag-token],.cartLine [name=csrf]').value,
            }),
          })
          if (!response.ok) throw Error()
          location.reload()
        } catch {
          message(failure)
        }
      })
    }
  }

  const bag = $('header .bag'),
    mini = $('#miniBag')
  bag.onclick = async (ev) => {
    if (ev.ctrlKey || ev.shiftKey || ev.metaKey || !$('b', bag) || document.body.dataset.page === 'bag')
      return
    ev.preventDefault()
    const lines = $('[data-lines]', mini)
    lines.replaceChildren(el('p', 'muted', t('Loading…', 'جاري التحميل…')))
    open(mini, bag)
    try {
      const destination = storage('destination')
      const doc = await load(
        path + 'bag' + (destination ? '?city=' + encodeURIComponent(destination) : ''),
      )
      lines.replaceChildren()
      for (const line of $$('.cartLine', doc)) {
        const row = el('div', 'miniLine')
        row.append(
          $('a', line),
          $('b', line),
          $('small', line),
          el('span', '', '× ' + line.dataset.qty),
          $('bdi', line),
        )
        lines.append(row)
      }
      if ($('dl', doc)) lines.append($('dl', doc))
    } catch {
      lines.replaceChildren(failure)
    }
  }
  const options = $('.checkoutOptions'),
    confirm = $('#confirmOrder')
  if (options && $('[data-totals]')) {
    const saved = storage('bagTerms')
    if (!location.search && saved && Object.keys(saved).length && document.body.dataset.page === 'bag') {
      const restore = new URLSearchParams(saved)
      if (storage('destination')) restore.set('city', storage('destination'))
      location.replace(location.pathname + '?' + restore)
      return
    }
    if (
      !location.search &&
      storage('destination') &&
      options.elements.city.value !== storage('destination') &&
      ![...options.elements.city.options].some((x) => x.value === storage('destination'))
    )
      storage('destination', options.elements.city.value)
    const submit = confirm && $('button:last-child', confirm)
    let serial = 0
    const update = async (cityChange = false) => {
      const id = ++serial,
        params = new URLSearchParams(new FormData(options))
      let next = location.pathname + '?' + params
      if (submit) submit.disabled = true
      options.setAttribute('aria-busy', 'true')
      try {
        const doc = await load(next)
        if (id !== serial) return
        if (!$('[data-totals]', doc)) {
          message(
            $('[role=alert]', doc)?.textContent || t('Review your preferences.', 'راجع اختياراتك.'),
          )
          return
        }
        const focused = document.activeElement?.name
        for (const selector of ['[data-totals]', '.routeLabel', '.paymentFields']) {
          const node = $(selector, doc)
          if (node && $(selector)) $(selector).replaceWith(node)
        }
        if (['schedule', 'method', 'second', 'readyMethod'].includes(focused))
          $('input[name="' + focused + '"]:checked', options)?.focus({ preventScroll: true })
        next = location.pathname + '?' + new URLSearchParams(new FormData(options))
        if (cityChange) {
          const phone = $('[name=phone]')
          if (phone) phone.dataset.local = $('[name=phone]', doc)?.dataset.local
          $$('a[href*="addressId="]').forEach((link) => link.closest('details')?.remove())
        }
        const amounts = $$('.cartLine .between bdi', doc)
        $$('.cartLine .between bdi').forEach((amount, i) => {
          if (amounts[i]) amount.replaceWith(amounts[i])
        })
        if (confirm) {
          for (const child of $$('input[type=hidden]', confirm)) child.remove()
          confirm.prepend(...$$('#confirmOrder input[type=hidden]', doc))
          if ($('[name=confirmed]', confirm)) $('[name=confirmed]', confirm).checked = false
          submit.disabled = confirm.hasAttribute('data-preview-only')
        }
        storage(
          'bagTerms',
          Object.fromEntries(
            [...new FormData(options)].filter(([k]) =>
              ['method', 'schedule', 'second', 'readyMethod', 'plan'].includes(k),
            ),
          ),
        )
        history.replaceState(null, '', next)
        if (!cityChange) message(t('Total updated', 'تم تحديث الإجمالي'))
      } catch {
        message(failure)
      } finally {
        if (id === serial) options.removeAttribute('aria-busy')
      }
    }
    options.addEventListener('change', (ev) => {
      if (ev.target.name === 'city') storage('destination', ev.target.value)
      if (ev.target.name !== 'coupon') update(ev.target.name === 'city')
    })
    const destination = storage('destination')
    const chosen = options.elements.city
    if (
      !new URLSearchParams(location.search).has('city') &&
      destination &&
      chosen.value !== destination &&
      [...chosen.options].some((o) => o.value === destination)
    ) {
      chosen.value = destination
      chosen.dispatchEvent(new Event('change', { bubbles: true }))
    }
    if (confirm) {
      options.addEventListener('submit', (ev) => {
        ev.preventDefault()
        update()
      })
      options.elements.coupon.addEventListener('input', () => {
        submit.disabled = true
      })
    }
  }
  const sectionsToFold = $$('.step')
  for (const step of sectionsToFold) {
    step.addEventListener('toggle', () => {
      if (step.open)
        for (const other of sectionsToFold)
          if (step !== other && other.open && !other.matches(':focus-within')) other.open = false
    })
  }
  for (const btn of $$('[data-view]'))
    btn.addEventListener('click', () => {
      for (const b of $$('[data-view]')) b.classList.toggle('active', b === btn)
    })
  const focus = $('.focus[data-tools]')
  if (focus) {
    for (const form of $$('form', focus))
      form.addEventListener('submit', () => {
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
          focus.animate(
            [
              { opacity: 1 },
              {
                opacity: 0.15,
                translate: ($('button', form).classList.contains('pass') ? '-4%' : '4%') + ' 0',
              },
            ],
            { duration: 180 },
          )
      })
  }
  for (const b of $$('[data-rotate]'))
    b.addEventListener('click', () => {
      const shade = $('#spin select')
      if (shade) shade.dispatchEvent(new Event('change'))
    })
})()
