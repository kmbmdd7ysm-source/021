import { build } from 'esbuild'
import fs from 'node:fs'
await build({
  entryPoints: ['node_modules/three/examples/jsm/loaders/GLTFLoader.js'],
  outfile: 'dist/public/glb-loader.js',
  format: 'esm',
  bundle: true,
  minify: true,
  plugins: [
    {
      name: 'local-three',
      setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({ path: '/vendor/three.js', external: true }))
      },
    },
  ],
})
for (const name of fs.readdirSync('public').filter((n) => /\.(js|css)$/.test(n)))
  await build({ entryPoints: ['public/' + name], outdir: 'dist/public', minify: true, target: 'es2022' })
