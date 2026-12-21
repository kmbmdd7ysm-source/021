import type { Data } from './model.ts'

// The production merchant is intentionally independent of preview credentials.
export function liveMerchant(env = process.env) {
  const key = env.CV021_STRIPE_LIVE_KEY,
    webhook = env.CV021_STRIPE_LIVE_WEBHOOK,
    origin = env.CV021_STOREFRONT_ORIGIN
  if (
    env.CV021_ONLINE_PAYMENTS !== 'enabled' ||
    env.CV021_MODE !== 'live' ||
    env.CV021_RELEASE !== 'approved' ||
    (env.VERCEL ? env.VERCEL_ENV !== 'production' : env.NODE_ENV !== 'production') ||
    !origin ||
    origin !== env.CV021_PASSPORT_ORIGIN ||
    !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
    !key ||
    !/^sk_live_[\w]{24,}$/.test(key) ||
    !webhook ||
    !/^whsec_[\w]{24,}$/.test(webhook)
  )
    return
  return { key, webhook, origin, live: true }
}
export function canHost(d: Data, method: string) {
  return method === 'card' && d.cfg.usdCheckout === 'stripe-v1' && !!liveMerchant()
}

// Each processor must certify the 021 hosted checkout contract before enrollment.
// No default merchant, service URL, key or fallback to the sandbox.
export function dinarMerchant(method: string, env = process.env) {
  if (
    !['local', 'jawwal'].includes(method) ||
    env.CV021_ONLINE_PAYMENTS !== 'enabled' ||
    env.CV021_MODE !== 'live' ||
    env.CV021_RELEASE !== 'approved' ||
    (env.VERCEL ? env.VERCEL_ENV !== 'production' : env.NODE_ENV !== 'production')
  )
    return
  const prefix = 'CV021_' + method.toUpperCase() + '_LIVE_'
  const api = env[prefix + 'ENDPOINT'],
    checkout = env[prefix + 'ORIGIN'],
    merchant = env[prefix + 'MERCHANT']
  const key = env[prefix + 'KEY'],
    hook = env[prefix + 'WEBHOOK'],
    origin = env.CV021_STOREFRONT_ORIGIN
  if (
    !origin ||
    origin !== env.CV021_PASSPORT_ORIGIN ||
    !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
    !api ||
    !checkout ||
    !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[\w./-]*)?$/.test(api) ||
    !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(checkout) ||
    !merchant ||
    !/^[\w-]{2,90}$/.test(merchant) ||
    !key ||
    !hook ||
    [key, hook].some(
      (k) =>
        !/^[a-f0-9]{64,128}$/.test(k) ||
        new Set(k).size < 10 ||
        [
          env.CV021_SERVICE_SECRET,
          env.CV021_SESSION_SECRET,
          env.CV021_BRIDGE_SECRET,
          env.CV021_HOOK_SECRET,
        ].includes(k),
    ) ||
    key === hook ||
    origin === checkout ||
    new URL(api).origin === origin
  )
    return
  return { method, merchant, api, checkout, key, hook, origin }
}
export function dinarEnabled(d: Data, method: string) {
  return (
    d.cfg.authority === 'center' &&
    !!dinarMerchant(method) &&
    d.cfg[method + 'Checkout'] === method + '-v1'
  )
}
