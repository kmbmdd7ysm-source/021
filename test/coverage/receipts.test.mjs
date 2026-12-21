import test from 'node:test'
import { readFileSync } from 'node:fs'
import { assert, ready, pre, checkout, all } from './support.mjs'
import { adapter } from '../../src/store.ts'
import { lab } from './lab.mjs'
test('Sandbox bag, barcode and split-payment receipts', async (t) => {
  const { client, db } = await lab(t)
  await t.test('Gift wrapping preserves saved quantities and supports explicit removal', async () => {
    const c = client()
    await c.open()
    await c.post('add', { sku: ready })
    await c.post('gift-bag', { sku: ready, wrap: 'gift', message: 'Sample gift' })
    await c.post('gift-bag', { sku: ready, wrap: 'standard' })
    await c.post('add', { sku: pre })
    await c.post('later', { sku: pre })
    await c.post('later', { sku: ready })
    await c.post('restore-item', { sku: ready })
    await c.post('add', { sku: pre })
    await c.post('gift-bag', { sku: ready, wrap: 'gift', save: 'yes' })
    const profile = async () => (await c.request('/en/account/export.json')).json().profile
    assert.equal((await profile()).later.find((x) => x.sku === pre).qty, 2)
    await c.post('restore-item', { sku: pre })
    await c.post('restore-item', { sku: ready, remove: 'yes' })
    assert.equal((await profile()).later.length, 0)
  })

  await t.test(
    'Owner can change an installment method and attach a normalized transfer receipt',
    async () => {
      const c = client()
      await c.open('/en/')
      await c.post('ticket', { ticket: 'unsigned' }, 400)
      const u = c.cookies.cv021.split('.')[0]
      const tx = adapter((fn) => db.transaction(fn), true)
      await tx((d) => {
        d.variants[ready].chart = ''
        d.variants[ready].cm = []
      })
      await c.post('prefer-size', { sku: ready })
      const o = await tx((d) =>
        checkout(
          d,
          [ready, pre],
          { method: 'bank', schedule: 'split', second: 'bank', readyMethod: 'card' },
          u,
        ),
      )
      const p = o.installments.find((i) => i.method === 'card')
      await c.post('payment-method', { order: o.id, installment: p.id, method: 'local' })
      const initial = o.installments.find((i) => i.method === 'bank' && i.when === 'now')
      const receipt = {
        order: o.id,
        installment: initial.id,
        photo: 'data:image/webp;base64,' + readFileSync('public/p/0.webp').toString('base64'),
      }
      await c.post('proof', receipt)
      const file = await tx((d) =>
        all(d.rows).find((x) => x.kind === 'private' && x.data.order === o.id),
      )
      assert.equal(file.data.role, 'finance')
      assert.match(file.data.receipt, /^[a-f0-9]{64}$/)
      assert.ok((await c.request('/private/' + file.id)).bytes.length > 0)
      await client().request('/private/' + file.id, 400)
      await c.post('proof', receipt, 400)
      assert.match((await c.request('/qr/' + file.link)).res.headers.get('content-type'), /png/)
      assert.match((await c.request('/barcode/02112345')).s, /<svg/)
      await c.request('/barcode/not-a-number', 400)
    },
  )
})
