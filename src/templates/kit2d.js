// Helpers for writing 2D templates as code: tile maps from drawings made of letters, sprites, enemies and pickups.
import SETS from './tiles2d.json';
import { TileSet, TileGrid, smartPaint } from '../engine/flat.js';
import { obj, b } from './kit.js';
const set = k => { const t = Object.create(TileSet.prototype), S = SETS[k]; t.names = S.names; t.wang = S.wang; t.no = new Map(); S.names.forEach((n, i) => n && t.no.set(n, i)); t.brushes = t.smart(); return t; };
export const layers = (...more) => [{ id: 'back', name: 'Behind' }, { id: 'main', name: 'Main' }, { id: 'front', name: 'In front' }, ...more];
// rows: text lines, the top one first. smart: letter -> brush id, plain: letter -> tile name. Other letters are handed to put(letter, x, y).
export function tiles(key, rows, { smart = {}, plain = {}, put, name = 'Ground', y0 = 0, ...o } = {}) {
  const T = set(key), g = new TileGrid(), H = rows.length, at = new Map(); rows.forEach((r, j) => [...r].forEach((c, x) => { if (c !== ' ' && c !== '.') at.set(x + ',' + (H - 1 - j), c); }));
  for (const [q, c] of at) { const [x, y] = q.split(',').map(Number); if (smart[c]) smartPaint(g, T, T.brushes.find(B => B.id === smart[c]), x, y); } for (const [q, c] of at) { const [x, y] = q.split(',').map(Number); if (plain[c]) g.set(x, y, T.no.get(plain[c]) + 1); else if (!smart[c]) put?.(c, x + .5, y + y0); }
  return obj('tiles', { name, tiles: 't:' + key, pos: [0, y0, 0], cells: g.pack(), ...o });
}
export const spr = (asset, name, x, y, o = {}) => obj('sprite', { asset, name, pos: [x, y, 0], ...o });
export const top = (asset, name, x, y, o = {}) => obj('sprite', { asset, name, pos: [x, 0, -y], ...o }); // for levels seen from above
export const back = (pack, names, par, o = {}) => ({ color: o.color || '#87c5f2', color2: o.color2 || o.color || '#87c5f2', layers: names.map((n, i) => ({ asset: `p:${pack}/${n}.png`, par: par[i] })) });
export const hurt = (hp = 3) => b('health', { hp, safe: 1.3, bar: false, numbers: false, hitSound: 's:starter/hurt.wav', dieSound: 's:starter/hurt.wav', hitFx: 'burst:hit', dieFx: 'burst:dust' });
export const foe = (hp = 1, score = 5, o = {}) => b('health', { hp, bar: hp > 2, numbers: false, score, safe: 0, dieSound: 's:starter/hit.wav', dieFx: 'burst:dust', hitFx: 'burst:hit', ...o });
