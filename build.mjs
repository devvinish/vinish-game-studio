// node build.mjs : bundles the engine, the studio and the templates into dist/
import { build } from 'esbuild'; import fs from 'node:fs';
fs.mkdirSync('dist', { recursive: true }); const common = { bundle: true, format: 'esm', target: 'es2021', logLevel: 'warning', loader: { '.css': 'text', '.svg': 'text' }, legalComments: 'none' }; const only = process.argv[2];
const jobs = { engine: { ...common, entryPoints: ['src/engine/main.js'], outfile: 'dist/engine.js', minify: true }, templates: { ...common, entryPoints: ['src/templates/index.js'], outfile: 'dist/templates.js', minify: true }, studio: { ...common, entryPoints: ['src/studio/main.js'], outfile: 'dist/studio.js', minify: true } };
for (const [k, j] of Object.entries(jobs)) if ((!only || only.split(',').includes(k)) && fs.existsSync(j.entryPoints[0])) { await build(j); console.log(k, (fs.statSync(j.outfile).size / 1024 | 0) + ' KB'); }
// the readable engine and the libraries it needs, for the "full source" download
if (!only || only.includes('source')) {
  const S = {}, seen = new Set(), addon = p => { if (seen.has(p)) return; seen.add(p); const t = fs.readFileSync('node_modules/three/examples/jsm/' + p, 'utf8'); S['vendor/three/addons/' + p] = t; for (const m of t.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) addon(new URL(m[1], 'http://x/' + p).pathname.slice(1)); };
  S['engine/LICENSE'] = fs.readFileSync('src/engine/LICENSE', 'utf8');
  for (const f of fs.readdirSync('src/engine').filter(f => f.endsWith('.js'))) { const t = fs.readFileSync('src/engine/' + f, 'utf8'); S['engine/' + f] = t; for (const m of t.matchAll(/from 'three\/addons\/([^']+)'/g)) addon(m[1]); }
  S['vendor/three/three.module.js'] = fs.readFileSync('node_modules/three/build/three.module.js', 'utf8'); S['vendor/three/LICENSE'] = fs.readFileSync('node_modules/three/LICENSE', 'utf8');
  const R = 'node_modules/@dimforge/rapier3d-compat/'; S['vendor/rapier/rapier.js'] = fs.readFileSync([R + 'dist/rapier.mjs', R + 'rapier.mjs', R + 'rapier.es.js', R + 'dist/rapier.es.js'].find(f => fs.existsSync(f)), 'utf8'); S['vendor/rapier/LICENSE'] = fs.readFileSync(R + 'LICENSE', 'utf8');
  fs.writeFileSync('dist/source.json', JSON.stringify(S)); console.log('source', (fs.statSync('dist/source.json').size / 1024 | 0) + ' KB', Object.keys(S).length + ' files');
}

if (!only || only === 'studio') await import('./tools/page.mjs'); // index.html with the About text
