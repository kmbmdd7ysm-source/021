import { mkdtempSync, symlinkSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { Server } from 'node:http'
import { TOTP } from 'otpauth'
import { clearEnv, loopback, client } from './support.mjs'
export async function lab(t) {
  clearEnv()
  const root = process.cwd(),
    dir = mkdtempSync(join(tmpdir(), 'trial-021-'))
  for (const k of ['brand', 'public', 'sql', 'dist'])
    if (existsSync(join(root, k))) symlinkSync(join(root, k), join(dir, k))
  process.chdir(dir)
  Object.assign(process.env, { TEST_LAB: '1', PORT: '0', HOST: '127.0.0.1' })
  const listen = Server.prototype.listen
  let internal, db
  const execute = PGlite.prototype.exec
  const connect = t.mock.method(PGlite.prototype, 'exec', function (...args) {
    db = this
    return execute.apply(this, args)
  })
  const timers = globalThis.setInterval
  let worker
  const timer = t.mock.method(globalThis, 'setInterval', (fn, n, ...args) => {
    if (n === 30000) {
      worker = fn
      return timers(() => {}, n)
    }
    return timers(fn, n, ...args)
  })
  const patch = t.mock.method(Server.prototype, 'listen', function (...args) {
    return (internal = listen.apply(this, args))
  })
  const mod = await import('../../src/server.ts')
  patch.mock.restore()
  connect.mock.restore()
  timer.mock.restore()
  if (!internal.listening) await new Promise((r) => internal.once('listening', r))
  const secret = (name) => readFileSync('runtime/test/' + name, 'utf8').trim()
  const url = 'http://127.0.0.1:' + internal.address().port
  t.after(async () => {
    internal.closeAllConnections()
    internal.close()
    await db.close()
    process.chdir(root)
    rmSync(dir, { recursive: true, force: true })
  })
  return {
    url,
    db,
    worker,
    client: () => client(url),
    otp: () => new TOTP({ secret: secret('otp') }).generate(),
    secret,
    safeImage: mod.safeImage,
    app: mod.default,
  }
}
