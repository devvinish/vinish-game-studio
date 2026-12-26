// Where each library file lives, by its short key. m: model, s: sound, v: effect, p: picture, a: picture with animations, t: set of tiles, u: interface piece, i: a file of the user.
// "m:starter/robot" is library/models/starter/robot.glb. See docs/LIBRARY.md.
export function filesOf(key) { // [{ ext, site, path }]
  const k = key[0], r = key.slice(2), end = r.split('.').pop().toLowerCase(); switch (k) {
    case 'm': return [{ ext: 'glb', site: 'models', path: r + '.glb' }]; case 's': return [{ ext: end, site: 'sounds', path: r }]; case 'p': return [{ ext: end, site: 'pictures', path: r }]; case 'u': return [{ ext: 'svg', site: 'interface', path: r }];
    case 'v': return [{ ext: 'json', site: 'effects', path: r + '.json' }, { ext: 'png', site: 'effects', path: r + '.png' }]; case 'a': return [{ ext: 'png', site: 'sprites', path: r + '.png' }, { ext: 'json', site: 'sprites', path: r + '.json' }]; case 't': return [{ ext: 'png', site: 'tiles', path: r + '.png' }, { ext: 'json', site: 'tiles', path: r.split('/')[0] + '/tiles.json' }];
  } return [];
}
export const pictures = new Map(); // key -> ending of its preview picture, filled from the catalog
export const thumbOf = key => { const k = key[0], r = key.slice(2); if (k === 'm' || k === 'v') return pictures.has(key) ? [k === 'm' ? 'models' : 'effects', r + pictures.get(key)] : null; if (k === 's') return null; const f = filesOf(key)[0]; return f && [f.site, f.path]; };
// the path used inside downloads
export const packedPath = (key, ext) => { const f = key[0] === 'i' ? null : filesOf(key).find(f => f.ext === ext) || filesOf(key)[0]; const dir = { m: 'models', s: 'sounds', v: 'effects', p: 'pictures', a: 'sprites', t: 'tiles', u: 'interface', i: 'own' }[key[0]]; const base = key.slice(2).replace(/\.\w+$/, '').replace(/[^\w/-]+/g, '_'); return `assets/${dir}/${base}.${f ? f.ext : ext}`; };
