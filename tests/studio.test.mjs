// Run after "npm run build": npm test
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { filesOf } from '../src/engine/files.js';
import { needs } from '../src/engine/needs.js';
import { BEHAVIOURS } from '../src/engine/behaviours.js';
import { entries, search } from '../src/studio/finder.js';
import { MAKERS } from '../dist/templates.js';
const ROOT = path.resolve(import.meta.dirname, '..'), at = (...p) => path.join(ROOT, ...p);
const app = kind => ({ store: { project: kind ? {} : null, scene: kind === '2d' ? { dim: '2d', view: 'side' } : {} } });

test('the build made every file', () => { for (const f of ['engine.js', 'studio.js', 'templates.js', 'source.json']) assert.ok(fs.statSync(at('dist', f)).size > 1000, f); });
test('downloads carry the engine licence', () => { assert.match(JSON.parse(fs.readFileSync(at('dist/source.json'), 'utf8'))['engine/LICENSE'], /MIT License/); });
test('every file named in the catalog is there', () => {
  const cat = JSON.parse(fs.readFileSync(at('library/catalog.json'), 'utf8')); let n = 0;
  for (const [k, kind] of [['m', 'm'], ['s', 's'], ['p', 'p'], ['u', 'u'], ['a', 'a'], ['t', 't'], ['v_', 'v']]) for (const [pack, , , items] of cat[k] || []) for (const [id] of items) for (const f of filesOf(`${kind}:${pack}/${id}`)) { n++; assert.ok(fs.existsSync(at('library', f.site, f.path)), f.site + '/' + f.path); }
  assert.ok(n > 30);
});
for (const id of Object.keys(MAKERS)) test('example game: ' + id, () => {
  const p = MAKERS[id](); assert.ok(p.scenes.length > 0); JSON.parse(JSON.stringify(p));
  for (const s of p.scenes) { assert.equal(new Set(s.objects.map(o => o.id)).size, s.objects.length, 'ids are different'); for (const o of s.objects) for (const b of o.behaviours || []) assert.ok(BEHAVIOURS[b.type], b.type); }
  for (const key of needs(p)) for (const f of filesOf(key)) assert.ok(fs.existsSync(at('library', f.site, f.path)), key);
});
test('the settings search knows every behaviour', () => { const L = entries(); for (const k of Object.keys(BEHAVIOURS)) assert.ok(L.some(e => e.beh === k), k); assert.equal(new Set(L.map(e => e.group + e.name)).size, L.length, 'names are different'); });
test('the settings search finds what people type', () => {
  for (const [q, name, kind] of [['gravity', 'Gravity', '3d'], ['gravty', 'Gravity', '3d'], ['color sky', 'Colours of the sky', '3d'], ['reset view', 'Reset view', '2d'], ['fog', 'Fog', '3d'], ['tilemap', 'Paint tiles', '2d'], ['export', 'Download the game', null]]) assert.ok(search(q, app(kind)).slice(0, 3).some(e => e.name === name), q);
  assert.equal(search('zzzzqq', app('3d')).length, 0);
});
test('the page has one title, one description and the About text', () => { const t = fs.readFileSync(at('index.html'), 'utf8'); assert.equal(t.match(/<title>/g).length, 1); assert.match(t, /name="description" content=".{80,170}"/); assert.match(t, /What is Game Studio\?/); });
