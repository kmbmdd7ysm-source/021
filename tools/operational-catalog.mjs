import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { all, check, seed } from '../src/model.ts'
import { applyCollection } from '../src/collection.ts'
import { catalogRef, edition, publishedPhoto } from '../src/gallery.ts'

export function approvedCatalog() {
  const snapshot = seed()
  applyCollection(snapshot)
  const files = new Set()
  const models = new Set()
  const variants = all(snapshot.variants).map((v) => {
    const folder = v.media[0].split('/').pop().split('-')[0]
    const media = v.media.map((path) => {
      const ref = catalogRef(path)
      check(ref && publishedPhoto(ref) === path)
      if (!files.has(path)) {
        const image = readFileSync(new URL('../public' + path, import.meta.url))
        check(image.toString('ascii', 8, 12) === 'WEBP')
        files.add(path)
      }
      return ref
    })
    models.add(v.model)
    check(v.brand !== 'Studio sample' && v.price.LYD > 0 && v.price.USD > 0)
    // The source has no assigned scanner codes. This is an internal Code 128 identifier only.
    const barcode = '02101' + folder + (v.size === 'OS' ? '00' : v.size)
    return {
      ...v,
      media,
      barcode,
      galleryFolder: folder,
      publication: 'display',
      cost: 0,
      supplier: '',
      batch: '',
      chart: '',
      location: '021',
      available: 0,
      incoming: 0,
      allocated: 0,
      held: 0,
      damaged: 0,
      returned: 0,
      threshold: 0,
    }
  })
  check(variants.length === 174 && models.size === 92 && files.size === 343)
  for (const field of ['id', 'barcode', 'sku'])
    check(new Set(variants.map((v) => v[field])).size === 174)
  return variants
}

// Run once through the existing 021 procedure. A retry never refreshes a changed SKU.
export function catalogMigration() {
  const variants = approvedCatalog()
  const digest = createHash('sha256').update(JSON.stringify(variants)).digest('hex')
  const updates = variants.map((body) => ({ kind: 'variants', id: body.id, body }))
  updates.push({ kind: 'cfg', id: 'gallery', body: edition })
  const id = 'catalog-' + edition
  updates.push({
    kind: 'audit',
    id,
    body: {
      id,
      link: '',
      kind: 'catalog import',
      state: 'display',
      owner: '021',
      at: Date.now(),
      until: 0,
      data: { digest, models: '92', variants: '174', photos: '343' },
    },
  })
  const data = JSON.stringify(updates)
  check(!data.includes('$catalog$') && !data.includes('$migration$'))
  return `DO $migration$
 DECLARE ver bigint; result jsonb; batch jsonb := $catalog$${data}$catalog$;
 BEGIN
 SELECT revision INTO STRICT ver FROM cv021.business WHERE tenant='021' AND mode='prelaunch' FOR UPDATE;
 IF NOT EXISTS(SELECT FROM cv021.records WHERE tenant='021' AND kind='cfg' AND id='authority' AND body='"center"')
 THEN RAISE EXCEPTION 'Unverified authority'; END IF;
 IF EXISTS(SELECT FROM cv021.records WHERE tenant='021' AND kind='audit' AND id='${id}' AND body#>>'{data,digest}'='${digest}') THEN RETURN; END IF;
 IF EXISTS(SELECT FROM cv021.records r JOIN jsonb_array_elements(batch) x ON r.kind=x->>'kind' AND r.id=x->>'id' WHERE r.tenant='021')
 THEN RAISE EXCEPTION 'Catalog record conflict'; END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(batch) x WHERE x->>'kind'='variants' AND
   (x#>>'{body,publication}' IS DISTINCT FROM 'display' OR (x#>>'{body,available}')::int<>0 OR (x#>>'{body,incoming}')::int<>0))
 THEN RAISE EXCEPTION 'Invalid display batch'; END IF;
 SELECT cv021.dispatch(jsonb_build_object('tenant','021','action','apply','version',ver::text,'updates',batch,'deletes','[]'::jsonb),gen_random_uuid()) INTO result;
 IF result->>'ok' IS DISTINCT FROM 'true' OR (SELECT count(*) FROM cv021.records r JOIN jsonb_array_elements(batch) x ON r.kind=x->>'kind' AND r.id=x->>'id' AND r.body=x->'body' WHERE r.tenant='021')<>176
 THEN RAISE EXCEPTION 'Incomplete catalog transaction'; END IF;
 END $migration$;`
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  process.stdout.write(catalogMigration())
