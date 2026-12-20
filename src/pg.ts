import { Pool } from 'pg'
import { check } from './model.ts'
import { adapter, type Query } from './store.ts'
// Attach only to a prepared 021 staging database. Never create fixtures there.
export function pgAdapter(uri: string) {
  const pool = new Pool({
    connectionString: uri,
    max: 5,
    statement_timeout: 8000,
    application_name: 'cv021-stage',
  })
  const tx = adapter(async (work) => {
    const connection = await pool.connect()
    try {
      await connection.query('BEGIN')
      const checkDB = await connection.query(
        "select current_setting('cv021.environment',true)='stage' as checked, exists(select 1 from cv021.records where tenant='021' and kind='cfg') as ready",
      )
      check(checkDB.rows[0].checked && checkDB.rows[0].ready)
      const result = await work(connection as Query)
      await connection.query('COMMIT')
      return result
    } catch (err) {
      await connection.query('ROLLBACK')
      throw err
    } finally {
      connection.release()
    }
  }, false)
  return { tx, close: () => pool.end() }
}
