import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { requestBucket } from '../src/requests.ts'
import { id, hash, row, get } from '../src/model.ts'
import { store, type Cell } from '../src/store.ts'
import { allocate } from '../src/releases.ts'
import { catalogFromCells, catalog } from '../src/projection.ts'

test('Requests | group IPv6 addresses, separate auth writes, omit raw addresses and session data', () => {
  const key = id() + id()
  const auth = requestBucket('2001:db8:1234:5601::1', 'POST', '/ar/do/staff', key)
  assert.deepEqual(auth, requestBucket('2001:db8:1234:56ff::f', 'GET', '/en/cv/start', key))
  assert.equal(auth.category, 'auth')
  assert.match(auth.digest, /^[a-f0-9]{64}$/)
  assert.notEqual(auth.digest, requestBucket('2001:db8:1234:5601::1', 'GET', '/ar/', key).digest)
  assert.notEqual(auth.digest, requestBucket('2001:db8:1234:5701::1', 'GET', '/ar/cv/start', key).digest)
  assert.equal(requestBucket('127.0.0.1', 'POST', '/ar/do/add', key).category, 'write')
  assert.equal(requestBucket('127.0.0.1', 'GET', '/api/v1/catalog', key).category, 'read')
  assert.throws(() => requestBucket('fake', 'GET', '/', key))
})

test('Requests | isolated SQL gate, capped atomic windows, expiry, cleanup, privileges and rollback', async () => {
  const db = new PGlite()
  try {
    await db.exec(readFileSync('sql/up.sql', 'utf8'))
    await db.exec(
      "create role cv021_runtime nologin; grant usage on schema cv021 to cv021_runtime; create table cv021.environment (id text);insert into cv021.environment values ('isolated-preview')",
    )
    const migration = readFileSync('sql/preview-requests.sql', 'utf8')
    await assert.rejects(db.exec(migration), /preview required/)
    await db.query("insert into cv021.records (kind,id,body) values ('cfg','preview',$1)", [
      JSON.stringify('isolated'),
    ])
    await db.exec(migration)
    const h = hash(id())
    const call = async (category = 'auth', key = h) =>
      (await db.query<{ wait: number }>('select cv021.admit($1,$2) as wait', [key, category])).rows[0]
        .wait
    await db.exec('set role cv021_runtime')
    await assert.rejects(db.query('select * from cv021.request_limits'), /permission denied/)
    await assert.rejects(call('other'))
    await assert.rejects(call('auth', 'opaque'))
    const simultaneous = await Promise.all(Array.from({ length: 16 }, () => call()))
    assert.equal(simultaneous.filter((s) => s === 0).length, 12)
    assert.equal(simultaneous.filter((s) => s > 0 && s <= 60).length, 4)
    await db.exec('reset role')
    assert.equal(
      (await db.query<{ hits: number }>('select hits from cv021.request_limits')).rows[0].hits,
      13,
    )
    await db.exec("update cv021.request_limits set expires=now()-interval '1 second'")
    assert.equal(await call(), 0)
    await db.exec("update cv021.request_limits set expires=now()-interval '1 second'")
    assert.equal(await call('write', hash(id())), 0)
    assert.equal(
      (await db.query<{ n: number }>('select count(*)::int as n from cv021.request_limits')).rows[0].n,
      1,
    )
    await db.exec(readFileSync('sql/detach-requests.sql', 'utf8'))
    await assert.rejects(call())
    assert.equal(
      (await db.query<{ n: number }>('select count(*)::int as n from cv021.records')).rows[0].n,
      1,
    )
  } finally {
    await db.close()
  }
})

test('Catalog | single snapshot omits customer fields, private files and orders, retains drop authorization', async () => {
  const { db, tx } = await store()
  try {
    const owner = id(),
      other = id(),
      sku = 'C1-56'
    await tx((d) => {
      d.cfg.preview = 'isolated'
      get(d, owner).address = 'private-address'
      get(d, other).phone = 'private-telephone'
      row(d, 'private', owner, { body: 'private-upload' })
      row(d, 'points', other, { n: '3', notes: 'other-points' })
      const r = row(d, 'drop', id(), { sku, minimum: '-1', limit: '2' }, 'approved', Date.now() + 600000)
      allocate(d, owner, r)
    })
    await db.exec(
      "create role cv021_runtime nologin; grant usage on schema cv021 to cv021_runtime; grant select on cv021.records to cv021_runtime; create table cv021.environment (id text);insert into cv021.environment values ('isolated-preview')",
    )
    await db.exec(readFileSync('sql/preview-requests.sql', 'utf8'))
    for (const subject of [owner, other, id()]) {
      const baseline = await tx((d) => catalog(d, subject))
      await db.exec('set role cv021_runtime')
      const cells = (await db.query<Cell>('select * from cv021.catalog_cells($1)', [subject])).rows
      await db.exec('reset role')
      assert(
        !/private-address|private-telephone|private-upload|supplier|barcode|cost/.test(
          JSON.stringify(cells),
        ),
      )
      const projection = catalogFromCells(cells, subject)
      assert.equal(
        projection.variants.some((v) => v.id === sku),
        subject === owner,
      )
      const sorted = (r: typeof projection) => r.variants.sort((a, b) => a.id.localeCompare(b.id))
      assert.deepEqual(sorted(projection), sorted(baseline))
      assert.throws(() =>
        catalogFromCells(
          cells.filter((c) => c.id !== 'preview'),
          subject,
        ),
      )
      assert.throws(() => catalogFromCells([...cells, { kind: 'jobs', id: id(), body: {} }], subject))
    }
    assert.equal((await db.query("select * from cv021.catalog_cells('')")).rows.length, 0)
  } finally {
    await db.close()
  }
})
