import { existsSync, mkdirSync, renameSync, writeFileSync, readFileSync } from 'node:fs'
import { store } from '../src/store.ts'
import { check } from '../src/model.ts'
import { PGlite } from '@electric-sql/pglite'
const root = 'runtime/test',
  mode = process.argv[2],
  archive = 'runtime/archive-' + Date.now()
check(!process.env.CV021_STAGE_URL)
mkdirSync('runtime', { recursive: true, mode: 0o700 })
if (mode === 'cleanup') {
  check(
    existsSync(root + '/data') && !existsSync(root + '/data/postmaster.pid'),
    'Only archive a stopped test database',
  )
  renameSync(root, archive)
  console.log('Archived isolated test instance', archive)
} else if (mode === 'restore') {
  const path = process.argv[3]
  check(/^runtime\/backup-\d+\.gz$/.test(path))
  const fresh = new PGlite(archive, { loadDataDir: new Blob([new Uint8Array(readFileSync(path))]) })
  console.log(archive, (await fresh.query("select count(*) from cv021.records where tenant='021'")).rows)
  await fresh.close()
} else {
  check(['backup', 'seed'].includes(mode))
  const path = mode === 'seed' ? root + '/data' : 'runtime/021/data'
  check(
    !existsSync(path + '/postmaster.pid') && (mode === 'seed' || existsSync(path)),
    'Stop the matching service before maintenance',
  )
  mkdirSync(mode === 'seed' ? root : 'runtime/021', { recursive: true, mode: 0o700 })
  const { db, tx } = await store(path)
  await tx((d) => console.log('021 variants', Object.keys(d.variants).length))
  if (mode === 'backup') {
    const file = 'runtime/backup-' + Date.now() + '.gz'
    writeFileSync(file, new Uint8Array(await (await db.dumpDataDir('gzip')).arrayBuffer()), {
      mode: 0o600,
    })
    console.log(file)
  }
  await db.close()
}
