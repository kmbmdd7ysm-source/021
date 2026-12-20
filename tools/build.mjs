import { build } from 'esbuild'
import fs from 'node:fs'
for (const name of fs.readdirSync('public').filter((n) => /\.(js|css)$/.test(n)))
  await build({ entryPoints: ['public/' + name], outdir: 'dist/public', minify: true, target: 'es2022' })
