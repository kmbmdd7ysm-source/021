import { store } from '../src/store.ts'
import { PGlite } from '@electric-sql/pglite'
import { post } from '../src/commerce.ts'
import assert from 'node:assert/strict'
const { db, tx } = await store()
await tx((d) => {
  post(d, 'restore', 'Bank', 'Opening', 250000)
  d.variants['C1-56'].available = 17
})
const data = await db.dumpDataDir('gzip')
await db.close()
const restored = new PGlite({ loadDataDir: data })
const query = await restored.query(
  "SELECT body->>'available' AS n FROM cv021.records WHERE tenant='021' and kind='variants' and id='C1-56'",
)
assert.deepEqual(query.rows, [{ n: '17' }])
assert.equal(
  (await restored.query("select body->>'amount' AS n from cv021.postings where tenant='021'")).rows
    .length,
  1,
)
await assert.rejects(restored.exec("update cv021.postings set body='{}'"))
await restored.close()
console.log('PASS · isolated gzip dump restored, stock count 17 and immutable posting checked')
