import test from 'node:test'
import { assert, seed, get, all, ctx, row, user, day } from './support.mjs'
import { applyCollection } from '../../src/collection.ts'
import { search, customize } from '../../src/discovery.ts'
import { home } from '../../src/shop.ts'
import { extra, action } from '../../src/features.ts'
import { browser } from './browser.mjs'

function gallery() {
  const d = seed()
  d.cfg.authority = 'demo'
  applyCollection(d)
  const p = get(d, 'trial')
  const find = (q, filters = {}) =>
    search(d, p, { q, ...filters })
      .map((v) => v.model)
      .sort()
  return { d, find }
}

test('Every displayed English and Arabic name selects all matching models, with explicit filters intact', () => {
  const { d, find } = gallery()
  const models = new Map(all(d.variants).map((v) => [v.model, v.name]))
  assert.equal(models.size, 92)
  for (const names of models.values()) {
    for (const name of names) {
      const expected = [...models]
        .filter(([, labels]) => labels.includes(name))
        .map(([key]) => key)
        .sort()
      assert.deepEqual(find('  ' + name.toUpperCase() + ' '), expected, name)
    }
  }
  const [label] = d.variants['P85-56'].name
  assert.deepEqual(find(label, { size: '56' }), ['P85'])
  assert.deepEqual(find(label, { crown: 'red' }), [])
  assert.deepEqual(find(label, { max: '1' }), [])
  assert.equal(all(d.variants).length, 174)
})

test('Team names and decorations cannot be interpreted as unrelated colors or teams', () => {
  const { find } = gallery()
  assert.deepEqual(find('Blue Jays'), ['P85'])
  assert.deepEqual(find('Blue Jays black'), ['P85'])
  assert.deepEqual(find('Blue Jays blue'), [])
  assert.deepEqual(find('جاينتس'), ['P37'])
  assert.deepEqual(find('Rhinestone'), ['P21', 'P74'])
})

test('Arabic and English olive queries select the exact same olive crowns', () => {
  const { find, d } = gallery()
  const olive = [
    ...new Set(
      all(d.variants)
        .filter((v) => v.crown === 'olive')
        .map((v) => v.model),
    ),
  ].sort()
  assert.equal(olive.length, 2)
  assert.deepEqual(find('olive'), olive)
  assert.deepEqual(find('زيتي'), olive)
})

test('Full image and thumbnail sources stay separate, including unavailable photography', async () => {
  const { img } = await import('../../src/ui.ts')
  const src = '/p/caps/85-1.webp'
  assert.match(img(src, ''), /srcset="\/p\/small\/85-1\.webp 1x"/)
  for (const cls of ['primary', 'portrait']) {
    const html = img(src, 'Blue Jays', cls)
    assert.ok(html.includes('src="' + src + '"'))
    assert.doesNotMatch(html, /srcset/)
  }
  const fallback = img(undefined, 'Missing "photo"')
  assert.match(fallback, /i-cap/)
  assert.match(fallback, /aria-label="Missing &quot;photo&quot;"/)
  assert.doesNotMatch(fallback, /<img|undefined/)
})

test('Gallery codes, brand collaborations, silhouettes and white embroidery stay searchable', () => {
  const { find, d } = gallery()
  const variants = all(d.variants)
  for (const v of variants) {
    assert.deepEqual(find(v.sku), [v.model])
    assert.deepEqual(find(v.id), [v.model])
  }
  const matching = (predicate) => [...new Set(variants.filter(predicate).map((v) => v.model))].sort()
  assert.deepEqual(
    find('dad cap'),
    matching((v) => v.style === 'Dad Cap'),
  )
  assert.deepEqual(
    find('white logo'),
    matching((v) => ['white', 'cream'].includes(v.thread)),
  )
  assert.deepEqual(
    find('New Era'),
    matching((v) => v.brand === 'New Era' || /New Era|59FIFTY|9TWENTY/.test(v.name[0])),
  )
  assert.deepEqual(
    find('59FIFTY'),
    matching((v) => v.style === 'Fitted' || v.name[0].includes('59FIFTY')),
  )
})

test('The Edit presents both published truckers in each language and defers unknown routes', () => {
  const { d } = gallery()
  for (const lang of ['en', 'ar']) {
    const page = extra(ctx(d, 'edit', {}, '', lang))
    assert.match(page, lang === 'en' ? /Explore two AMIRI trucker caps/ : /قبعتان شبكيتان من أميري/)
    assert.deepEqual(
      [...page.matchAll(/data-product="([^"]+)"/g)].map((m) => m[1]),
      ['P75-OS', 'C5-OS'],
    )
  }
  assert.equal(extra(ctx(d, 'unlisted-page')), undefined)
})

test('Preview media and publishing actions are kept separate from public canonical links', () => {
  const { d } = gallery()
  const version = row(
    d,
    'layout',
    user,
    { slot: 'featured', image: 'look1.webp', en: 'Draft feature' },
    'draft',
    Date.now() + day,
  )
  const q = { preview: version.id }
  const draft = home(ctx(d, '', q, 'marketing'))
  assert.match(draft, /Preview · Back to publishing/)
  assert.match(draft, /src="\/p\/look1.webp"/)
  assert.match(draft, /Draft feature/)
  assert.doesNotMatch(home(ctx(d, '', q)), /Back to publishing|Draft feature/)
  const profile = get(d, user)
  profile.member = true
  const settings = extra(ctx(d, 'account', { view: 'settings' }))
  for (const key of ['address', 'birthday']) assert.ok(settings.includes('disabled name="' + key + '"'))
  const env = {
    CV021_MODE: 'live',
    CV021_RELEASE: 'approved',
    VERCEL: '1',
    VERCEL_ENV: 'production',
    CV021_STOREFRONT_ORIGIN: 'https://shop.example.invalid',
  }
  const previous = new Map(Object.keys(env).map((k) => [k, process.env[k]]))
  try {
    Object.assign(process.env, env)
    d.cfg.searchIndex = 'on'
    assert.doesNotMatch(home(ctx(d, '', {}, '', 'ar')), /rel="canonical"/)
    const catalog = seed()
    catalog.cfg.authority = 'center'
    catalog.cfg.searchIndex = 'on'
    assert.match(
      home(ctx(catalog, '', {}, '', 'ar')),
      /rel="canonical" href="https:\/\/shop\.example\.invalid\/ar\/"/,
    )
  } finally {
    for (const [key, value] of previous)
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
  }
})

test('Owner withdrawal preserves a revoked link and denies other users', () => {
  const d = seed()
  const vote = row(d, 'vote', user)
  assert.deepEqual(vote.data, {})
  assert.throws(() =>
    action(ctx(d, 'account', {}, '', 'en', 'another-user'), 'remove', { key: vote.id }, 'account'),
  )
  assert.equal(vote.state, 'open')
  action(ctx(d, 'account'), 'remove', { key: vote.id }, 'account')
  assert.equal(d.rows[vote.id].state, 'revoked')
})

test('Side embroidery counts digits against its nine character limit before quoting', () => {
  const d = seed()
  const design = {
    sku: 'C1-58',
    number: '21',
    placement: 'side',
    text: 'ABCDEFG',
    fabric: 'navy',
    thread: 'cream',
  }
  assert.equal(customize(d, design), d.variants[design.sku].price.LYD + 12000 + 9 * 1500)
  assert.throws(() => customize(d, { ...design, text: 'ABCDEFGH' }), /Embroidery limit/)
})

test('Interactive gallery and release timing', async (t) => {
  const { open } = await browser(t)
  await t.test(
    'Gallery rotation keeps photos, captions and product destinations together in both languages',
    async (t) => {
      const { d } = gallery()
      const { p, go } = await open(t, '/en/gallery', async (page) => {
        await page.route('**/p/small/*', (route) =>
          route.fulfill({
            path: 'public/p/caps/' + new URL(route.request().url()).pathname.split('/').pop(),
          }),
        )
        await page.route('**/gallery', (route) => {
          const lang = new URL(route.request().url()).pathname.split('/')[1]
          return route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: home(ctx(d, '', {}, '', lang)),
          })
        })
      })
      for (const [index, lang] of ['en', 'ar'].entries()) {
        if (index) await go('/ar/gallery')
        for (const [step, n] of [
          [0, 0],
          [1, 1],
          [1, 2],
          [1, 3],
          [1, 0],
          [-1, 3],
        ]) {
          if (step) await p.locator('[data-frame="' + step + '"]').click()
          const v = d.variants[n < 2 ? 'C1-58' : 'C9-58']
          assert.equal(await p.locator('#hero').getAttribute('src'), v.media[n % 2])
          assert.equal(await p.locator('#hero').getAttribute('alt'), v.name[index])
          assert.equal(await p.locator('[data-caption]').textContent(), v.name[index])
          assert.equal(
            await p.locator('[data-hero-link]').evaluate((a) => a.pathname),
            '/' + lang + '/product/' + v.id,
          )
        }
      }
    },
  )
  await t.test('Release countdown updates to the expired label at the actual boundary', async (t) => {
    const { d } = gallery()
    const now = Date.now()
    d.cfg.launch = String(now + 61000)
    const { p } = await open(t, '/ar/drops', async (page) => {
      await page.clock.install({ time: now - 60000 })
      await page.clock.pauseAt(now)
      await page.route('**/ar/drops', (route) =>
        route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: extra(ctx(d, 'drops', {}, '', 'ar')),
        }),
      )
    })
    const time = p.locator('[data-time]')
    assert.equal(await time.textContent(), '1m 1s')
    await p.clock.fastForward(61000)
    assert.equal(await time.textContent(), 'انتهى الوقت')
  })
})
