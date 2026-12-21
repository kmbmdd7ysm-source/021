import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { assert, clearEnv, token } from './support.mjs'
import { evolve } from '../../src/store.ts'

// Supply the approved preview origin only to exercise the CLI's existing deployment binding.
// Fetch is intercepted before the CLI loads. The child receives no external credentials.
const origin = process.env.CV021_TEST_PREVIEW_ORIGIN
clearEnv()
test('CLI inspects and maintains a local snapshot, and exits nonzero on a stale job', () => {
  assert.match(origin, /^https:\/\/[a-z0-9]{20}\.supabase\.co$/)
  for (const mode of ['inspect', 'maintain', 'alert']) {
    const { updates } = evolve(
      [],
      (d) => {
        d.cfg.preview = 'isolated'
        if (mode === 'alert')
          d.jobs.trial = {
            kind: 'notice',
            id: 'trial',
            owner: 'trial',
            state: 'queued',
            data: {},
            at: Date.now() - 90000000,
            until: 0,
          }
      },
      true,
    )
    const hook = `
 import assert from 'node:assert/strict'
 const cells=JSON.parse(process.env.LOCAL_CELLS)
 globalThis.fetch=async(url,options)=>{
 assert.equal(url,process.env.CV021_EDGE_URL+'/functions/v1/cv021-store')
 const request=JSON.parse(options.body)
 if(request.action==='read')return Response.json({cells,version:'1'})
 assert.equal(request.action,'apply')
 assert.equal(request.version,'1')
 return Response.json({ok:true})
 }
 `
    const env = {
      PATH: process.env.PATH,
      SUITE: 'monitor-' + mode,
      LOCAL_CELLS: JSON.stringify(updates),
      CV021_EDGE_URL: origin,
      CV021_STORE_KEY: token(),
    }
    const child = spawnSync(
      process.execPath,
      [
        ...process.execArgv,
        '--import',
        'data:text/javascript,' + encodeURIComponent(hook),
        'tools/monitor.mjs',
        ...(mode === 'maintain' ? ['maintain'] : []),
      ],
      { encoding: 'utf8', env },
    )
    assert.equal(child.status, mode === 'alert' ? 2 : 0, child.stderr)
    const output = JSON.parse(child.stdout)
    assert.equal(output.alert, mode === 'alert')
    assert.equal(output.mode, mode === 'maintain' ? 'maintain' : 'inspect')
    assert.equal(output.scope, '021-preview')
  }
})
