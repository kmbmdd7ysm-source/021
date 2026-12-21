import { ipKeyGenerator } from 'express-rate-limit'
import { isIP } from 'node:net'
import { sign } from './commerce.ts'
import { check } from './model.ts'
export type AccessClass = 'auth' | 'read' | 'write'

export function requestBucket(address: string, method: string, path: string, secret: string) {
  check(isIP(address) && secret.length >= 32)
  const category: AccessClass =
    /^\/(en|ar)\/(do\/(ticket|staff|login|merge|join|recover|backup|register-account|change-password|reset-password|close-account|verify-email|send-code|forgot)|cv\/start)\/?$/i.test(
      path,
    )
      ? 'auth'
      : ['GET', 'HEAD', 'OPTIONS'].includes(method)
        ? 'read'
        : 'write'
  const normalized = ipKeyGenerator(address, 56)
  return { category, digest: sign('021-rate/' + category + '/' + normalized, secret) }
}
