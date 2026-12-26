// Helpers for writing templates as code: ground, painted layers, scattered plants, things placed along a road.
import { landform, PAINT, defaultLayers } from '../engine/terrain.js';
import { RoadPath } from '../engine/roads.js';
import { packHeights, packBytes, packF32, rng, clamp, clamp01, smooth, deg, fbm, unpackHeights } from '../engine/util.js';
let N = 0; export const id = p => p + (++N).toString(36); export const resetIds = () => { N = 0; };
export const obj = (type, o) => ({ id: id('o'), type, name: '', pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1], ...o });
export const model = (asset, name, pos, o = {}) => obj('model', { asset: 'm:' + asset, name, pos, ...o });
export const shape = (shape, name, pos, scale, o = {}) => obj('shape', { shape, name, pos, scale, color: '#c8ccd2', look: 'plain', ...o });
export const b = (type, o = {}) => ({ type, ...o });
export const v = (name, value = 0, o = {}) => ({ name, value, ...o });
export const w = (type, at, o = {}) => ({ id: id('h'), type, at, ...o });
export const rule = (name, when, ifs, dos) => ({ id: id('r'), name, when, if: ifs, do: dos });
export function ground({ size = 240, res = 129, form = 'flat', amount = 1, seed = 1, layers, paint, ...rest }) {
  const h = landform(form, res, size, amount, seed), g = { on: true, size, res, layers: layers || defaultLayers(), ...rest }; if (form !== 'flat') g.heights = packHeights(h);
  if (paint) { const P = new Uint8Array(PAINT * PAINT * 4), at = (x, z) => { const i = Math.round((x / size + .5) * (res - 1)), j = Math.round((z / size + .5) * (res - 1)); return h[clamp(j, 0, res - 1) * res + clamp(i, 0, res - 1)]; }; for (let j = 0, q = 0; j < PAINT; j++) for (let i = 0; i < PAINT; i++, q += 4) { const x = (i / (PAINT - 1) - .5) * size, z = (j / (PAINT - 1) - .5) * size, w = paint(x, z, at(x, z)), s = w[0] + w[1] + w[2] + w[3] || 1; for (let k = 0; k < 4; k++) P[q + k] = w[k] / s * 255; } g.paint = packBytes(P); }
  return g;
}
export const pathOf = def => new RoadPath(def);
// plants: n tries inside the area, kept when far enough from every road and from each other
export function scatter(asset, n, { size = 200, seed = 1, roads = [], gap = 5, min = .8, max = 1.3, near = 3, keep, sway = 0, solid = 0, lift = 0, blobs = 0, shadow = true, far = 1e9 } = {}) {
  const r = rng(seed), out = [], ns = fbm(seed + 3, 3), cell = new Map(), paths = roads.map(d => pathOf(d)); const key = (x, z) => Math.floor(x / near) + ',' + Math.floor(z / near);
  for (let t = 0; t < n * 14 && out.length < n * 4; t++) { const x = (r() - .5) * size, z = (r() - .5) * size; if (blobs && ns(x * .02 + 5, z * .02 + 5) < .5 + blobs * .12) continue; if (keep && !keep(x, z)) continue; let bad = false, close = 1e9; for (const p of paths) { const q = p.near(x, z); const d = Math.abs(q.off) > q.d ? Math.abs(q.off) : q.d; if (d < q.p.w / 2 + gap) { bad = true; break; } close = Math.min(close, d); } if (bad || (paths.length && close > far)) continue; const i = Math.floor(x / near), j = Math.floor(z / near); for (let a = -1; a <= 1 && !bad; a++) for (let c = -1; c <= 1; c++) if ((cell.get((i + a) + ',' + (j + c)) || []).some(q => Math.hypot(q[0] - x, q[1] - z) < near)) { bad = true; break; } if (bad) continue; const k = key(x, z); if (!cell.has(k)) cell.set(k, []); cell.get(k).push([x, z]); out.push(x, z, r() * 6.283, min + (max - min) * r()); }
  return { id: id('c'), name: asset.split('/').pop().replace(/-/g, ' '), asset: 'm:' + asset, items: packF32(out), sway, solid, lift, shadow };
}
// a place beside a road: s metres along, off metres to the left of the middle
export function beside(path, s, off, up = 0, face = 0) { const p = path.at(s); return { pos: [+(p.x + p.nx * off).toFixed(2), +(p.y + off * Math.tan(p.bank) + up).toFixed(2), +(p.z + p.nz * off).toFixed(2)], rot: [0, +(deg(Math.atan2(p.tx, p.tz)) + face).toFixed(1), 0] }; }
export const project = o => ({ format: 'vinish-game-studio', v: 1, id: 'p' + Math.random().toString(36).slice(2, 10), scripts: [], assets: {}, rules: [], hud: [], vars: [], ...o });
export const scene = o => ({ id: id('l'), name: 'Level', world: {}, camera: { type: 'third' }, roads: [], scatter: [], objects: [], rules: [], goal: { win: { type: 'none' }, lose: {} }, ...o });
