import {createHash as previewOriginHash} from 'node:crypto'
const previewTarget = value => previewOriginHash('sha256').update(value || '').digest('hex')
// Read the isolated 021 commerce snapshot. No writes or restoration to a network target.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { edgeAdapter } from '../src/remote.ts'
import { store } from '../src/store.ts'
import { balance } from '../src/operations.ts'
import { drift } from '../src/commerce.ts'
const { CV021_EDGE_URL: url, CV021_STORE_KEY: key } = process.env
assert.equal(previewTarget(url), 'a659617ac2b2625bad9633b2c214f2b49a558518173d3de174e212fbb4002067')
const source = await edgeAdapter(url, key).tx((d) => {
  assert.equal(d.cfg.preview, 'isolated')
  assert.deepEqual(drift(d), [])
  assert.equal(balance(d).check, 0)
  return structuredClone(d)
})
const snapshot = await store()
try {
  await snapshot.tx((d) => Object.assign(d, source))
  const dump = await snapshot.db.dumpDataDir('gzip')
  const restored = new PGlite({ loadDataDir: dump })
  try {
    const result = await restored.query(
      "select kind,id,body from cv021.records where tenant='021' union all select 'posts',id,body from cv021.postings where tenant='021'",
    )
    const canonical = (v) =>
      v && typeof v === 'object'
        ? Array.isArray(v)
          ? v.map(canonical)
          : Object.fromEntries(
              Object.keys(v)
                .sort()
                .filter((k) => v[k] !== undefined)
                .map((k) => [k, canonical(v[k])]),
            )
        : v
    const digest = (v) =>
      createHash('sha256')
        .update(JSON.stringify(canonical(v)))
        .digest('hex')
    const rebuilt = Object.fromEntries(Object.keys(source).map((k) => [k, {}]))
    for (const cell of result.rows) rebuilt[cell.kind][cell.id] = cell.body
    assert.equal(digest(rebuilt), digest(source))
    assert.deepEqual(drift(rebuilt), [])
    assert.equal(balance(rebuilt).check, 0)
    console.log(
      'PASS · isolated Supabase commerce snapshot, gzip, restore to second in-memory PostgreSQL engine and canonical equality. No remote write, secret export or durable dump. Identity and provider recovery are outside this rehearsal.',
    )
  } finally {
    await restored.close()
  }
} finally {
  await snapshot.db.close()
}
