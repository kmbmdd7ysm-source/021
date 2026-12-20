import fs from 'node:fs'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
const base = 'node_modules/@mediapipe/tasks-vision/'
const s = fs.readFileSync(base + 'vision_bundle.mjs', 'utf8')
const start = s.indexOf('flush(t,e){if(this.error)e?.("net-send-failed")')
const end = s.indexOf('};class Sh', start)
assert.ok(start > 0 && end > start && s.slice(start, end).includes('odml.pa.googleapis.com'))
const patched =
  '/* Modified for 021. Telemetry queue discarded locally. See brand/mediapipe.txt. */\n' +
  s.slice(0, start) +
  'flush(t){this.j=[];t?.()}' +
  s.slice(end)
assert.ok(!patched.includes('odml.pa.googleapis.com'))
fs.writeFileSync('public/vendor/vision.mjs', patched)
fs.copyFileSync(base + 'NOTICE', 'brand/mediapipe-NOTICE.txt')
for (const f of fs.readdirSync(base + 'wasm'))
  if (f.startsWith('vision')) fs.copyFileSync(base + 'wasm/' + f, 'public/vendor/' + f)
await build({
  entryPoints: ['node_modules/three/build/three.module.js'],
  outfile: 'public/vendor/three.js',
  format: 'esm',
  bundle: true,
  minify: true,
})
