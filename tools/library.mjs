// Looks through library/ and writes library/catalog.json, the list the studio shows. Run it after adding files: npm run library
import fs from 'node:fs'; import path from 'node:path';
const LIB = path.resolve(import.meta.dirname, '../library'), nice = s => s.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').trim().replace(/^./, c => c.toUpperCase());
const KINDS = { models: ['m', /\.glb$/i], sounds: ['s', /\.(mp3|ogg|wav|m4a)$/i], effects: ['v_', /\.json$/i], sprites: ['a', /\.png$/i], tiles: ['t', /\.png$/i], pictures: ['p', /\.(png|webp|jpe?g|svg)$/i], interface: ['u', /\.svg$/i] };
const out = { v: 1, credits: {}, bad: [] }, said = [], warn = t => said.push(t);
for (const [dir, [k, re]] of Object.entries(KINDS)) {
  out[k] = []; const D = path.join(LIB, dir); if (!fs.existsSync(D)) continue;
  for (const pack of fs.readdirSync(D).sort()) {
    const P = path.join(D, pack); if (!fs.statSync(P).isDirectory()) { if (!pack.startsWith('.')) warn(`${dir}/${pack}: put files in a pack folder, such as ${dir}/my-pack/${pack}`); continue; }
    let info = {}; try { if (fs.existsSync(path.join(P, 'pack.json'))) info = JSON.parse(fs.readFileSync(path.join(P, 'pack.json'), 'utf8')); } catch (e) { warn(`${dir}/${pack}/pack.json: ${e.message}`); }
    const all = fs.readdirSync(P), items = []; if (!/^[\w-]+$/.test(pack)) { warn(`${dir}/${pack}: use only letters, numbers, - and _ in folder names`); continue; }
    for (const f of all.filter(f => re.test(f) && f !== 'pack.json').sort()) {
      const id = f.replace(/\.\w+$/, ''), has = x => all.includes(id + x); if (!/^[\w-]+$/.test(id)) { warn(`${dir}/${pack}/${f}: use only letters, numbers, - and _ in file names`); continue; }
      if (dir === 'effects' && !has('.png')) { warn(`${dir}/${pack}/${f}: the picture ${id}.png is missing`); continue; } if (dir === 'sprites' && !has('.json')) { warn(`${dir}/${pack}/${f}: the list ${id}.json is missing`); continue; } if (dir === 'tiles' && !all.includes('tiles.json')) { warn(`${dir}/${pack}: tiles.json is missing`); continue; }
      const pic = /models|effects/.test(dir) && ['.webp', '.jpg', ...(dir === 'models' ? ['.png'] : [])].find(has); items.push([/models|effects|sprites|tiles/.test(dir) ? id : f, info.names?.[id] || nice(f), ...(pic ? [pic] : [])]);
    }
    if (!items.length) continue; out[k].push([pack, info.name || nice(pack), info.group || 'My library', items]); const c = [info.credit, info.licence || info.license].filter(Boolean).join(', '); if (c) out.credits[dir + '/' + pack] = c; else warn(`${dir}/${pack}: no licence given. Add a pack.json so your games can credit it.`);
  }
}
delete out.bad; fs.mkdirSync(LIB, { recursive: true }); fs.writeFileSync(path.join(LIB, 'catalog.json'), JSON.stringify(out)); console.log(Object.entries(KINDS).map(([d, [k]]) => out[k].reduce((n, p) => n + p[3].length, 0) + ' ' + d).join(', ')); for (const s of said) console.log('  note: ' + s);
