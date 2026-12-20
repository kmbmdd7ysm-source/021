import fs from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
const schema = process.argv[2]
  ? fs.readFileSync(process.argv[2], 'utf8')
  : execFileSync(
      '../../node_modules/.bin/prisma',
      [
        'migrate',
        'diff',
        '--from-empty',
        '--to-schema-datamodel',
        '../../packages/database/prisma/schema.prisma',
        '--script',
      ],
      { encoding: 'utf8', maxBuffer: 5000000 },
    )
const db = new PGlite()
await db.exec(schema)
await db.exec(`insert into "Currency"(code,name,"decimalPlaces","updatedAt") values('LYD','Trial',3,now());
insert into "LegalEntity"(id,"publicId",code,name,"legalName","countryCode","functionalCurrencyCode","updatedAt") values('trial','trial','TRIAL','Trial','Trial','LY','LYD',now());
insert into "BusinessUnit"(id,"publicId",code,name,"legalEntityId","updatedAt") values('sentinel','sentinel','SENTINEL','Sentinel','trial',now());
set cv021.entity='trial';`)
const run = (name) => db.exec(fs.readFileSync('sql/' + name + '.sql', 'utf8'))
const sentinel = () => db.query(`select * from "BusinessUnit" where code='SENTINEL'`)
const before = await sentinel()
await run('up')
await run('attach')
assert.equal((await db.query(`select * from "Role" where key like '021_%'`)).rows.length, 8)
assert.equal(
  (await db.query(`select * from "Brand" where code='021' and status='ACTIVE'`)).rows.length,
  1,
)
await run('detach')
await run('down')
await run('recover')
assert.deepEqual((await sentinel()).rows, before.rows)
assert.equal(
  (await db.query(`select * from "Brand" where code='021' and status='INACTIVE'`)).rows.length,
  1,
)
console.log(
  'PASS · CV Prisma schema applied in transient PostgreSQL · 8 scoped roles · brand activation and detach · schema archive and recovery · unrelated sentinel unchanged',
)
await db.close()
