import { Client } from 'pg'
import fs from 'node:fs'
const db = new Client({
  host: '127.0.0.1',
  port: +process.env.CV021_TEST_PG_PORT,
  user: 'trial',
  database: 'postgres',
  password: fs.readFileSync(process.env.CV021_TEST_PG_PASSWORD_FILE, 'utf8').trim(),
})
await db.connect()
try {
  await db.query(
    "BEGIN; SET LOCAL cv021.isolated='empty-preview';" +
      fs.readFileSync(process.argv[2], 'utf8') +
      fs.readFileSync('sql/stage-role.sql', 'utf8'),
  )
  await db.query(
    'SET LOCAL ROLE cv021_runtime;select * from cv021.active_grants;select id from cv021.environment; RESET ROLE;',
  )
  for (const k of ['down', 'recover']) await db.query(fs.readFileSync('sql/' + k + '.sql', 'utf8'))
  console.log('PASS local isolated staging bootstrap, scoped role, archive and recovery')
} finally {
  await db.query('rollback')
  await db.end()
}
