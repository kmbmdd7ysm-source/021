import {createHash as previewOriginHash} from 'node:crypto'
const previewTarget = value => previewOriginHash('sha256').update(value || '').digest('hex')
import { all, check, day } from '../src/model.ts'
import { balance, insight, notify, rewards, rotate } from '../src/operations.ts'
import { openStatement } from '../src/reconciliation.ts'
import { expire } from '../src/commerce.ts'
import { edgeAdapter } from '../src/remote.ts'

export function observe(d, now) {
  const report = insight(d, now),
    journal = balance(d)
  const overdue = all(d.orders)
    .filter((x) => x.at < now - 7 * day)
    .filter((x) => {
      const s = openStatement(d, x)
      return !!(s.bankToMatch || s.codToCollect || s.processor)
    }).length
  const failed = all(d.events).filter(
    (x) => x.kind === 'provider' && x.state === 'failed' && x.at > now - day,
  ).length
  const waiting = all(d.jobs).filter((x) => x.state === 'queued' && x.until <= now)
  const signals = {
    ...report.alerts,
    lateParcels: report.stuck.length,
    drift: report.drift.length,
    unbalanced: journal.check !== 0,
    unmatchedAfterSevenDays: overdue,
    failedPayments24h: failed,
    readyJobs: waiting.length,
    oldestJobMinutes: Math.max(0, ...waiting.map((x) => Math.ceil((now - x.at) / 60000))),
  }
  const alert = !!(
    signals.failedJobs ||
    signals.overdueHolds ||
    signals.drift ||
    signals.unbalanced ||
    signals.overdueRefunds ||
    signals.unmatchedAfterSevenDays ||
    signals.lateParcels ||
    signals.failedPayments24h ||
    signals.oldestJobMinutes > 1440
  )
  return { alert, signals }
}
export function maintain(d, now) {
  check(d.cfg.preview === 'isolated')
  expire(d, now)
  notify(d, now)
  rewards(d, now)
  rotate(d, now)
  return observe(d, now)
}
if (import.meta.main) {
  const t = performance.now()
  try {
    const { CV021_EDGE_URL: url, CV021_STORE_KEY: token } = process.env
    check(previewTarget(url) === 'a659617ac2b2625bad9633b2c214f2b49a558518173d3de174e212fbb4002067' && !process.env.CV021_STAGE_URL)
    const mode = process.argv[2] || 'inspect'
    check(['inspect', 'maintain'].includes(mode))
    const db = edgeAdapter(url, token,true)
    const result = await db.tx((d) => {
      check(d.cfg.preview === 'isolated')
      return (mode === 'maintain' ? maintain : observe)(d, Date.now())
    })
    const elapsedMs = Math.round(performance.now() - t)
    console.log(JSON.stringify({ scope: '021-preview', mode, elapsedMs, ...result }))
    if (result.alert) process.exitCode = 2
  } catch {
    console.error('021 preview check failed. Check target, authorization and private storage health.')
    process.exitCode = 1
  }
}
