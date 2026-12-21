import { createHash } from 'node:crypto'
import { entries } from './collection.ts'
import type { Data, Variant } from './model.ts'

// Only files in the approved, versioned collection can be resolved without a private media read.
export const edition = '021-caps-v1'
export const galleryActive = (d: Data) =>
  d.cfg.authority === 'demo' || (d.cfg.authority === 'center' && d.cfg.gallery === edition)
const paths = new Map<string, string>()
const refs = new Map<string, string>()
for (const [folder, , , , , , , , , count] of entries) {
  for (let n = 1; n <= count; n++) {
    const path = '/p/caps/' + folder + '-' + n + '.webp'
    const ref =
      '/catalog/' +
      createHash('sha256')
        .update(edition + path)
        .digest('base64url')
        .slice(0, 24)
    paths.set(ref, path)
    refs.set(path, ref)
  }
}
export const publishedPhoto = (ref: string) => paths.get(ref)
export const catalogRef = (path: string) => refs.get(path)
export function licensedPhoto(v: Variant, ref: string) {
  const path = paths.get(ref)
  return !!path && !!v.galleryFolder && path.startsWith('/p/caps/' + v.galleryFolder + '-')
}
