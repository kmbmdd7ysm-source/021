import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { hash, id, row, seed, type Row } from '../src/model.ts'

const original = readFileSync('public/p/0.webp').toString('base64')
const fingerprint = hash(original)
test('Private media | isolated bytes, hash, expiry, revision race, withdrawal, cascade and reversible recovery', async () => {
  const db = new PGlite()
  try {
    await db.exec(readFileSync('sql/up.sql', 'utf8'))
    await db.exec(
      "create role cv021_runtime nologin;grant usage on schema cv021 to cv021_runtime; grant select, insert,update,delete on cv021.records to cv021_runtime; create table cv021.environment(id text); insert into cv021.environment values('isolated-preview'); create table cv021.revision(tenant text primary key, version bigint);insert into cv021.revision values('021',9)",
    )
    const sql = readFileSync('sql/preview-assets.sql', 'utf8')
    await assert.rejects(db.exec(sql), /Requires empty/)
    await db.query("insert into cv021.records(kind,id,body) values ('cfg','preview',$1)", [
      JSON.stringify('isolated'),
    ])
    await db.exec(sql)
    const d = seed()
    const make = () => row(d, 'private', id(), { body: original }, 'private', Date.now() + 120000)
    async function put(r: Row) {
      await db.query(
        "insert into cv021.records(kind,id,body)values('rows',$1,$2) on conflict(tenant,kind,id) do update set body=excluded.body",
        [r.id, JSON.stringify(r)],
      )
    }
    async function read(r: Row) {
      return (await db.query<{ body: Row }>('select body from cv021.records where id=$1', [r.id]))
        .rows[0].body
    }
    async function fetch(r: Row, v = 9, digest = fingerprint) {
      return (
        await db.query<{ asset: string | null }>('select cv021.fetch_asset($1,$2,$3) as asset', [
          r.id,
          digest,
          v,
        ])
      ).rows[0].asset
    }
    await db.exec('set role cv021_runtime')
    const pic = make()
    await put(pic)
    await assert.rejects(db.exec('select * from cv021.private_assets'), /permission denied/)
    const ref = await read(pic)
    assert.equal(ref.data.assetHash, fingerprint)
    assert(!ref.data.body)
    assert.equal(await fetch(pic), original)
    assert.equal(await fetch(pic, 8), null)
    assert.equal(await fetch(pic, 9, hash('wrong')), null)
    await assert.rejects(put({ ...ref, id: id() }), /Unmatched/)
    const invalid = make()
    invalid.data.body = 'YWJjZA=='
    await assert.rejects(put(invalid), /Invalid normalized/)
    const expanded = (
      await db.query<{ body: Row }>('select body from cv021.recovery_cells() where id=$1', [pic.id])
    ).rows[0].body
    assert.deepEqual(expanded, pic)
    ref.until = Date.now() - 1
    await put(ref)
    assert.equal(await fetch(pic), null)
    ref.kind = 'catalog image'
    ref.state = 'approved'
    ref.until = 0
    await put(ref)
    assert.equal(await fetch(pic), original)
    ref.state = 'withdrawn'
    await put(ref)
    assert.equal(await fetch(pic), null)
    assert(!(await read(pic)).data.assetHash)
    const temp = make()
    temp.kind = 'packing'
    await put(temp)
    assert.equal(await fetch(temp), null)
    temp.state = 'published'
    await put(temp)
    assert.equal(await fetch(temp), original)
    await db.query("delete from cv021.records where kind='rows' and id=$1", [temp.id])
    await db.exec('reset role')
    assert.equal((await db.query('select id from cv021.private_assets')).rows.length, 0)
    const text = row(d, 'note', id(), { body: 'preserve this note' })
    await put(text)
    assert.deepEqual(await read(text), text)
    const recovered = make()
    await put(recovered)
    await db.exec(readFileSync('sql/detach-assets.sql', 'utf8'))
    assert.deepEqual(await read(recovered), recovered)
    await db.exec('set role cv021_runtime')
    await assert.rejects(fetch(recovered, 10), /permission denied/)
  } finally {
    await db.close()
  }
})
