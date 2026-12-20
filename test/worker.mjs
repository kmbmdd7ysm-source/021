import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { store } from '../src/store.ts'
import { row, get, id, hash } from '../src/model.ts'
import { add, prices, hold, fingerprint } from '../src/commerce.ts'
import { batch } from '../dist/worker/tasks.js'
const { db, tx } = await store()
try {
  const buyer = id(),
    sku = 'C1-56'
  const order = await tx((d) => {
    d.cfg.preview = 'isolated'
    add(d, buyer, sku, 1)
    const o = hold(d, buyer, {
      key: id(),
      phone: '0911234567',
      address: 'Trial',
      quote: fingerprint(prices(d, {}, get(d, buyer).bag, buyer)),
    })
    return o.id
  })
  await db.exec(`create role cv021_runtime nologin;create table cv021.environment(id text);insert into cv021.environment values('isolated-preview');
 create schema net;create table net.trial(nonce text,endpoint text);
 create function net.http_post(url text,body jsonb,headers jsonb,timeout_milliseconds integer) returns bigint language plpgsql as $$ begin
 insert into net.trial values(headers->>'x-021-tick',url);return 100;end $$;`)
  await db.exec(readFileSync('sql/preview-requests.sql', 'utf8'))
  const endpoint = 'https://021.invalid'
  const sql = readFileSync('sql/preview-worker.sql', 'utf8')
    .replace(/^CREATE EXTENSION .*$/gm, '')
    .replace('a659617ac2b2625bad9633b2c214f2b49a558518173d3de174e212fbb4002067', hash(endpoint))
  await db.exec(sql)
  const tick = async () => (await db.query('select cv021.tick() as sent')).rows[0].sent
  assert.equal(await tick(), false)
  await assert.rejects(
    db.exec("update cv021.maintenance set active=true,origin='https://other.invalid'"),
    /violates check/,
  )
  await db.query('update cv021.maintenance set active=true,origin=$1', [endpoint])
  await tx((d) => {
    d.orders[order].expires = Date.now() - 100
    row(d, 'search', buyer, { q: 'test' }, 'miss', Date.now() - 1)
  })
  assert.equal(await tick(), true)
  assert.equal(await tick(), false)
  const { nonce, target, proof } = (
    await db.query(
      'select t.nonce,t.endpoint as target,m.proof from cv021.maintenance m cross join net.trial t',
    )
  ).rows[0]
  assert.match(nonce, /^[0-9a-f]{64}$/)
  assert.equal(target, endpoint + '/functions/v1/cv021-maintain')
  assert.equal(proof, hash(nonce))
  const cells = (
    await db.query(
      "select kind,id,body from cv021.records union all select 'posts',id,body from cv021.postings",
    )
  ).rows
  const output = batch(cells, Date.now())
  const getChange = (k, id) => output.updates.find((x) => x.kind === k && x.id === id).body
  assert.equal(getChange('orders', order).status, 'expired')
  assert.equal(getChange('variants', sku).held, 0)
  assert.equal(getChange('variants', sku).available, 5)
  assert.equal(output.deletes.length, 1)
  assert.equal(output.deletes[0].kind, 'rows')
  assert.equal(output.result.signals.drift, 0)
  assert(!JSON.stringify(output.result).includes(buyer))
  assert.throws(() =>
    batch(
      cells.filter((c) => c.kind !== 'cfg' || c.id !== 'preview'),
      Date.now(),
    ),
  )
  await db.exec('update cv021.maintenance set last_start=null,expires=null,failures=5')
  assert.equal(await tick(), false)
  console.log(
    'PASS · off by default, origin pinned, single use dispatch, replay throttled, five-failure stop, isolated worker bundle releases hold and erases expired search, ledger intact',
  )
} finally {
  await db.close()
}
