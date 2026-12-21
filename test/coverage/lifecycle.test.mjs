import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, symlinkSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, token, clearEnv } from './support.mjs'

for (const mode of ['detached', 'sandbox', 'stage', 'live']) {
  test('Startup and graceful shutdown in ' + mode, () => {
    const dir = mkdtempSync(join(tmpdir(), '021-session-'))
    try {
      const source = process.cwd()
      for (const k of ['public', 'sql', 'brand']) symlinkSync(join(source, k), join(dir, k))
      clearEnv()
      if (mode === 'sandbox') {
        mkdirSync(join(dir, 'runtime/test'), { recursive: true })
        writeFileSync(join(dir, 'runtime/test/session'), token(), { mode: 0o600 })
      }
      const child = spawnSync(
        process.execPath,
        [
          ...process.execArgv,
          '--input-type=module',
          '-e',
          `
 import {Server} from 'node:http'
 import {once} from 'node:events'
 import {Pool} from 'pg'
 import {assert,client,hosted,service,token} from './test/coverage/support.mjs'
 import {evolve} from './src/store.ts'
 const root=new URL('./src/server.ts',import.meta.url)
 process.chdir(process.env.TRIAL_DIR)
 const mode=process.env.TRIAL_MODE
 let srv
 const listen=Server.prototype.listen
 Server.prototype.listen=function(...args){return srv=listen.apply(this,args)}
 if(mode==='live'){
 hosted('live')
 delete process.env.VERCEL
 delete process.env.PORT
 delete process.env.HOST
 globalThis.fetch=async(url,init)=>{
 assert.equal(url,service+'/api/v1/cv021/operations')
 return Response.json(JSON.parse(init.body).action==='health'?{ok:true,mode:'live'}:{retry:0})
 }
 Server.prototype.listen=function(port,host,callback){
 assert.equal(port,3000)
 assert.equal(host,'0.0.0.0')
 return srv=listen.call(this,0,'127.0.0.1',callback)
 }
 }
 if(mode==='stage'){
 Object.assign(process.env,{CV021_STRIPE_TEST_KEY:'sk_test_'+token(),CV021_STRIPE_WEBHOOK:'whsec_'+token(),CV021_PAYMENT_ORIGIN:'https://example.invalid'})
 const cells=evolve([],()=>{},true).updates
 Pool.prototype.connect=async()=>({release(){},query:async sql=>{
 if(sql.includes('current_setting'))return {rows:[{ready:true,checked:true}]}
 if(sql.startsWith('select kind'))return {rows:cells}
 assert.match(sql,/^(BEGIN|COMMIT|ROLLBACK|SELECT pg_advisory_xact_lock)/)
 return {rows:[]}
 }})
 }
 await import(root)
 if(!srv.listening)await once(srv,'listening')
 const c=client('http://127.0.0.1:'+srv.address().port)
 if(mode==='detached'){
 assert.deepEqual((await c.request('/api/v1/health')).json(),{ready:true,mode:'prelaunch',connected:false})
 for(const path of ['/','/en/','/ar/']) assert.match((await c.request(path)).s,/class="launch"/)
 assert.match((await c.request('/robots.txt')).s,/Disallow/)
 await c.request('/en/shop',404)
 await c.request('/p/0.webp',404)
 await c.request('/en/do/hold',403,{})
 }else{
 await c.request('/',302)
 const health=await c.request('/api/v1/health')
 assert.equal(health.json().ready,true)
 if(mode==='stage')assert.match(health.res.headers.get('content-security-policy'),/checkout\.stripe\.com/)
 if(mode==='live')assert.equal(health.json().mode,'live')
 }
 console.log('verified '+mode)
 process.kill(process.pid,mode==='sandbox'?'SIGINT':'SIGTERM')
 `,
        ],
        {
          encoding: 'utf8',
          timeout: 30000,
          killSignal: 'SIGKILL',
          env: {
            ...process.env,
            HOST: '127.0.0.1',
            PORT: '0',
            TRIAL_MODE: mode,
            TRIAL_DIR: dir,
            ...(mode === 'detached'
              ? { NODE_ENV: 'production' }
              : mode === 'sandbox'
                ? { TEST_LAB: '1' }
                : {
                    CV021_STAGE_URL: 'postgresql://fixture@127.0.0.1:1/isolated',
                    CV021_SESSION_SECRET: token(),
                    CV021_HOOK_SECRET: token(),
                  }),
          },
        },
      )
      assert.equal(child.status, 0, child.stderr.slice(-500))
      assert.ok(child.stdout.includes('verified ' + mode))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}
