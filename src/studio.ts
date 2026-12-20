import { check, type Variant, type Dict } from './model.ts'

// Asset paths are confined to the approved 021 media directory. No server-side URL fetch.
export function mediaOrigin(env = process.env) {
  const value = env.CV021_MEDIA_ORIGIN || ''
  return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(value) ? value : ''
}
export function asset(v: Variant | undefined, kind: 'mesh' | 'film') {
  const src = v?.studio?.[kind]
  if (!src || !v?.studio?.rights || !mediaOrigin() || !src.startsWith(mediaOrigin() + '/021/')) return ''
  const name = src.slice(mediaOrigin().length + 5)
  if (name.length > 220 || !/^([\w-]+\/)*[\w-]+\.(glb|webm|mp4)$/.test(name)) return ''
  return (kind === 'mesh') === name.endsWith('.glb') ? src : ''
}
export function setStudio(v: Variant, b: Dict<string>) {
  check(v)
  if (b.remove === 'yes') {
    delete v.studio
    return
  }
  const entry = {
    mesh: b.mesh?.trim() || '',
    film: b.film?.trim() || '',
    rights: b.rights?.trim() || '',
  }
  const candidate = { ...v, studio: entry }
  check(
    (entry.mesh || entry.film) &&
      entry.rights.length >= 3 &&
      entry.rights.length <= 180 &&
      (!entry.mesh || asset(candidate, 'mesh')) &&
      (!entry.film || asset(candidate, 'film')),
    'Use approved 021 media and a license reference / استخدم رابط وسائط 021 مع مرجع الترخيص',
  )
  v.studio = entry
}
