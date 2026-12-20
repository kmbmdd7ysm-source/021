import fs from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
if (process.env.VERCEL)
  assert.equal(process.env.VERCEL_ENV, 'preview', 'This package is restricted to private preview')
fs.mkdirSync('public/vendor', { recursive: true })
fs.mkdirSync('brand', { recursive: true })
const face = 'public/vendor/face.task'
if (!fs.existsSync(face)) {
  const response = await fetch(
    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    { signal: AbortSignal.timeout(20000) },
  )
  assert(response.ok)
  fs.writeFileSync(face, Buffer.from(await response.arrayBuffer()))
}
assert.equal(
  createHash('sha256').update(fs.readFileSync(face)).digest('hex'),
  '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',
)
if (!fs.existsSync('public/vendor/vision.mjs')) await import('./vendor.mjs')
