// Produce a small, reproducible Deno module using the same tested domain code as the storefront.
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { resolve } from 'node:path'
const entry = {
  contents: `import {evolve} from './src/store.ts'
import {maintain} from './tools/monitor.mjs'
export function batch(rows,now){return evolve(rows,d=>maintain(d,now),false)}`,
  resolveDir: process.cwd(),
}
const result = await build({
  stdin: entry,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'es2022',
  define: { 'import.meta.main': 'false' },
  treeShaking: true,
  plugins: [
    {
      name: 'omit-unused-storefront-index',
      setup(b) {
        b.onResolve({ filter: /\/content\.ts$/ }, (args) => ({
          path: resolve(args.resolveDir, args.path),
          sideEffects: false,
        }))
      },
    },
  ],
  packages: 'external',
  minify: true,
  legalComments: 'inline',
  write: false,
})
const text = result.outputFiles[0].text
assert(
  !/https:\/\/|process\.env|import\(|fetch\(|CV021_STORE_KEY|Deno\.|public\/p|readdirSync|readFileSync|writeFileSync/.test(
    text,
  ),
  'worker must not initiate any network requests or require other services',
)
fs.mkdirSync('dist/worker', { recursive: true })
fs.writeFileSync('dist/worker/tasks.js', text)
console.log('021 Edge worker domain bundle, bytes', text.length)
