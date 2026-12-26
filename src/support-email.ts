import type { Data } from './model.ts'

// Center Vision projects the address only for the customer-facing 021 endpoint.
export function supportEmail(d: Data) {
  const address = d.cfg.supportEmail || ''
  if (
    d.cfg.authority !== 'center' ||
    address.length > 180 ||
    !/^[a-z0-9][a-z0-9._+-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(address) ||
    /\.invalid$/i.test(address)
  )
    return ''
  return address
}
