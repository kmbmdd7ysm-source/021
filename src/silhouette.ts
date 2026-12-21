import { displayShades as shades, taxonomy, type Variant } from './model.ts'
import { e, styles, type Ctx } from './ui.ts'

// Emit only fields already visible to this shopper. Never invent a worn image for a different SKU.
export function silhouettes(c: Ctx, field: 'cap' | 'shade', selected?: Variant) {
  const hats = c.models.filter(
    (v) => !v.equipment && taxonomy.styles.includes(v.style) && v.media.length,
  )
  if (!hats.length || (selected && !hats.some((v) => v.model === selected.model))) return ''
  const label = c.t('Style and color', 'النوع واللون')
  const choices = hats.map((v) => {
    const title = [v.name[c.L], c.t(v.style, styles[v.style]), c.ar ? shades[v.crown][1] : v.crown].join(
      ' · ',
    )
    const colors = [v.crown, v.brim, v.thread].map((k) => shades[k][0]).join(',')
    const worn = v.media.find(
      (path) =>
        /^\/p\/look[01]\.webp$/.test(path) &&
        v.brand === 'Studio sample' &&
        path === '/p/look' + (v.model === 'C1' ? 0 : v.model === 'C2' ? 1 : -1) + '.webp',
    )
    return `<option value="${e(v.model)}" data-style="${e(v.style)}" data-colors="${colors}" data-flat="${v.curve === 'Flat'}" data-example="${e(worn || v.media[0])}" data-badge="${v.frontLogo && v.brand === 'Studio sample'}" ${selected?.model === v.model ? 'selected' : ''}>${e(title)}</option>`
  })
  return `<label>${label}<select name="${field}">${choices.join('')}</select></label>`
}
