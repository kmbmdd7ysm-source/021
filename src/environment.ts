import { check } from './model.ts'

export const browseActions = new Set([
  'like',
  'compare',
  'taste',
  'add',
  'bag',
  'reselect',
  'later',
  'gift-bag',
  'restore-item',
  'prefer-size',
  'fit',
  'wardrobe',
  'settings',
  'reset',
  'watch',
  'remind',
  'remove',
  'join',
  'logout',
])

export function mode(env: NodeJS.ProcessEnv) {
  const hosted = !!env.VERCEL
  const production = hosted ? env.VERCEL_ENV === 'production' : env.NODE_ENV === 'production'
  const center = env.CV021_API_ORIGIN
  const edge = env.CV021_EDGE_URL
  const stage = env.CV021_STAGE_URL
  const live = env.CV021_MODE === 'live'
  const showcase = env.CV021_MODE === 'browse'
  const catalogOnly = env.CV021_MODE === 'catalog'
  check(!catalogOnly || (production && center && !env.CV021_RELEASE))
  check(!showcase || (production && center && !env.CV021_RELEASE))
  check(!hosted || ['preview', 'production'].includes(env.VERCEL_ENV || ''))
  check(!live || production)
  check([center, edge, stage].filter(Boolean).length <= 1)
  if (production) {
    check(
      !env.TEST_LAB &&
        !stage &&
        !edge &&
        !env.CV021_STRIPE_TEST_KEY &&
        !env.CV021_STRIPE_WEBHOOK &&
        !env.CV021_PAYMENT_ORIGIN &&
        !env.CV021_STORE_KEY,
      'Test credentials rejected',
    )
    check(!env.CV021_MODE || ['prelaunch', 'browse', 'catalog', 'live'].includes(env.CV021_MODE))
    check(
      !live ||
        (center &&
          env.CV021_RELEASE === 'approved' &&
          env.CV021_PASSPORT_ORIGIN &&
          env.CV021_PASSPORT_ORIGIN === env.CV021_STOREFRONT_ORIGIN),
    )
  } else if (hosted) check(edge && !env.TEST_LAB && !center)
  if (center) {
    const keys = [
      env.CV021_SESSION_SECRET,
      env.CV021_SERVICE_SECRET,
      env.CV021_BRIDGE_SECRET,
      env.CV021_HOOK_SECRET,
    ]
    check(
      keys.every((x) => x && /^[a-f0-9]{64,128}$/.test(x) && new Set(x).size > 8) &&
        new Set(keys).size === keys.length,
    )
    check(
      [center, env.CV021_ADMIN_ORIGIN, env.CV021_STOREFRONT_ORIGIN].every(
        (o) => o && /^https:\/\/[a-z0-9.-]+$/.test(o),
      ) ||
        (!production && !hosted && /^http:\/\/127\.0\.0\.1:\d+$/.test(center)),
    )
  }
  return {
    hosted,
    production,
    center,
    edge,
    live,
    showcase,
    catalogOnly,
    prelaunch: production && !live,
    remote: !!(production || center || stage || edge),
  }
}
export function launchPage(ar: boolean, maintenance = false) {
  const lang = ar ? 'ar' : 'en'
  return `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>021 · ${ar ? 'قريباً' : 'Coming soon'}</title><link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/style.css"></head><body class="launch"><header><a href="/${ar ? 'en' : 'ar'}/" lang="${ar ? 'en' : 'ar'}">${ar ? 'English' : 'العربية'}</a><span>021</span></header><main><div class="launchMark"><img src="/logo.png" alt="021" width="720" height="194"><h1>${ar ? 'ديما 021.' : 'IT’S ALWAYS 021.'}</h1></div><div class="launchLine"><span></span>${maintenance ? (ar ? 'صيانة قصيرة، بنرجعوا قريب' : 'Back soon after maintenance') : ar ? 'المتجر يفتح قريباً' : 'The store opens soon'}<span></span></div></main></body></html>`
}
