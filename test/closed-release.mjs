import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
assert(!existsSync('.deployment/p'))
const child = spawn(process.execPath, ['dist/src/server.js'], {
  env: { PATH: process.env.PATH, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: '3168' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
try {
  await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(() => {
      throw Error('Failed to start production')
    }),
  ])
  const get = (path) => fetch('http://127.0.0.1:3168' + path, { redirect: 'manual' })
  for (const path of ['/', '/ar/', '/en/', '/logo.png', '/style.css', '/robots.txt'])
    assert.equal((await get(path)).status, 200, path)
  for (const path of [
    '/ar/shop',
    '/en/do/sandbox',
    '/en/cv',
    '/api/v1/catalog',
    '/p/0.webp',
    '/pack/black.png',
    '/private/test',
    '/api/v1/events',
  ])
    assert.equal((await get(path)).status, 404, path)
  assert.deepEqual(await (await get('/api/v1/health')).json(), {
    ready: true,
    mode: 'prelaunch',
    connected: false,
  })
  console.log(
    'PASS production starts, prelaunch assets and language routes serve, test catalog, credentials, checkout and uploads are inaccessible',
  )
} finally {
  child.kill()
}
