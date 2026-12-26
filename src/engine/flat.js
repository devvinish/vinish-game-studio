// Everything flat: animated pictures, tile maps, layers and scrolling backgrounds for 2D levels.
// A side view level is drawn on the X-Y plane (up is up). A level seen from above lies on the X-Z plane.
import * as THREE from 'three';
import { clamp } from './util.js';
import { RoadPath } from './roads.js';
export const is2D = L => L?.dim === '2d';
export const isSide = L => is2D(L) && L.view !== 'top';
export const LAYERS = [{ id: 'back', name: 'Behind' }, { id: 'main', name: 'Main' }, { id: 'front', name: 'In front' }];
export const layersOf = L => L.layers?.length ? L.layers : LAYERS;

// ---- pictures with animations ----
const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
// info: { dirs: 1 | 8 | 16, clips: { name: { f: [frame numbers], fps, loop } }, frames: [[x, y, w, h]], pivot: [x, y from the top], ppu, pixel }
export function sheetFromJson(j) {
  const names = Object.keys(j.frames), no = new Map(names.map((n, i) => [n, i])), v = j.meta?.studio || {}, clips = {}, pv = v.pivot || Object.values(j.frames)[0]?.pivot || { x: .5, y: 1 };
  const out = { frames: names.map(n => { const f = j.frames[n].frame; return [f.x, f.y, f.w, f.h]; }), pivot: [pv.x, pv.y], pixel: !!v.pixelArt, ppu: v.pixelArt ? 16 : v.pixelsPerMetre || 128, dirs: 1, clips };
  if (v.headings) { out.dirs = 16; out.metres = v.metres; clips.drive = { f: out.frames.map((_, i) => i), fps: 1, loop: true }; return out; }
  if (v.directions) out.dirs = 8;
  for (const [n, l] of Object.entries(j.animations || {})) clips[n] = { f: l.map(x => no.get(x)), fps: v.fps?.[n] || v.fps?.[n.replace(/-(n|s)?(e|w)?$/, '')] || 10, loop: v.loop?.[n] !== false };
  if (!Object.keys(clips).length) clips.all = { f: out.frames.map((_, i) => i), fps: 10, loop: true }; return out;
}
// the user's own strip or grid of pictures: { cols, rows, count, clips: [{ name, from, count, fps, loop }], ppu, pixel }
export function sheetFromGrid(W, H, m = {}) {
  const c = Math.max(1, m.cols || 1), r = Math.max(1, m.rows || 1), n = Math.min(c * r, m.count || c * r), w = W / c, h = H / r, clips = {}; for (const k of m.clips || []) { const f = []; for (let i = 0; i < Math.max(1, k.count || 1); i++) f.push(Math.min(n - 1, Math.max(0, (k.from || 0) + i))); clips[k.name || 'idle'] = { f, fps: k.fps || 10, loop: k.loop !== false }; }
  const frames = Array.from({ length: n }, (_, i) => [i % c * w, Math.floor(i / c) * h, w, h]); if (!Object.keys(clips).length) clips.idle = { f: frames.map((_, i) => i), fps: m.fps || 10, loop: true }; return { frames, pivot: m.pivot || [.5, 1], pixel: !!m.pixel, ppu: m.ppu || 100, dirs: 1, clips, plain: n === 1 };
}
// the box round what is really drawn in a frame, in parts of the frame (0 to 1)
function tight(img, f) {
  const k = Math.min(1, 96 / Math.max(f[2], f[3])), w = Math.max(1, Math.round(f[2] * k)), h = Math.max(1, Math.round(f[3] * k)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, f[0], f[1], f[2], f[3], 0, 0, w, h); let a = w, b = h, p = -1, q = -1; const d = x.getImageData(0, 0, w, h).data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 40) { if (i < a) a = i; if (i > p) p = i; if (j < b) b = j; if (j > q) q = j; } return p < 0 ? [0, 0, 1, 1] : [a / w, b / h, (p + 1) / w, (q + 1) / h];
}
export class Sheet {
  constructor(tex, info) {
    this.tex = tex; this.img = tex.image; this.W = this.img.naturalWidth || this.img.width; this.H = this.img.naturalHeight || this.img.height; Object.assign(this, info); this.geos = new Map(); this.mats = new Map();
    tex.generateMipmaps = false; tex.minFilter = tex.magFilter = info.pixel ? THREE.NearestFilter : THREE.LinearFilter; tex.needsUpdate = true;
    const f0 = this.frames[(this.pick('idle') || Object.values(this.clips)[0]).f[0]] || this.frames[0]; this.tight = tight(this.img, f0); this.cell = [f0[2], f0[3]];
  }
  has(n) { return !!this.clips[n]; }
  pick(...L) { for (const n of L) { if (this.clips[n]) return this.clips[n]; if (this.dirs === 8 && this.clips[n + '-s']) return this.clips[n + '-s']; } return null; }
  names() { return this.dirs === 8 ? [...new Set(Object.keys(this.clips).map(n => n.replace(/-[nsew]+$/, '')))] : Object.keys(this.clips); }
  geo(i, piv, ppu) { // one frame as a flat card with its resting point at 0,0
    const k = i + '|' + piv + '|' + ppu; let g = this.geos.get(k); if (g) return g; const [x, y, w, h] = this.frames[i], e = this.pixel ? .01 : .5, u0 = (x + e) / this.W, u1 = (x + w - e) / this.W, v1 = 1 - (y + e) / this.H, v0 = 1 - (y + h - e) / this.H, a = -piv[0] * w / ppu, b = (piv[1] - 1) * h / ppu; g = new THREE.BufferGeometry(); const X = a + w / ppu, Y = b + h / ppu;
    g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, 0, X, b, 0, X, Y, 0, a, Y, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeBoundingSphere(); g.computeBoundingBox(); this.geos.set(k, g); return g;
  }
  mat(color = '#ffffff', opacity = 1, blend) { const k = color + opacity + (blend || ''); if (!this.mats.has(k)) this.mats.set(k, flatMat({ map: this.tex, color, opacity, blending: blend === 'glow' ? THREE.AdditiveBlending : blend === 'dark' ? THREE.MultiplyBlending : THREE.NormalBlending, premultipliedAlpha: blend === 'dark' })); return this.mats.get(k); }
}
export const flatMat = o => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...o });
const WHITE = flatMat({ color: '#ffffff' }); WHITE.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = vec3(1.);'); };

// a picture on screen that can change its frame, look left or right, or show the view for a direction
export class Pic {
  constructor(sheet, d, side) {
    this.s = sheet; this.d = d; this.side = side; this.ppu = d.ppu || sheet.ppu; this.piv = d.pivot === 'middle' ? [.5, .5] : d.pivot === 'feet' ? [.5, 1] : sheet.plain && !side ? [.5, .5] : sheet.pivot; this.mesh = new THREE.Mesh(sheet.geo(0, this.piv, this.ppu), sheet.mat(d.color || '#ffffff', d.opacity ?? 1, d.blend)); this.mesh.userData.pic = this; this.t = 0; this.i = 0; this.speed = d.speed ?? 1; this.dir = 0; this.flip = !!d.flip; this.frame = -1; this.play(d.anim || 'idle'); if (!side) this.mesh.rotation.x = -Math.PI / 2; this.set();
  }
  get anims() { return this.s; }
  has(n) { return this.s.has(n) || this.s.dirs === 8 && this.s.has(n + '-s'); }
  // o: once (do not repeat), hold (keep the last picture), then (next animation), again
  play(n, o = {}) { if (!this.has(n)) { if (this.name) return false; n = this.s.names()[0]; } if (this.name === n && !o.again) return true; if (this.lock && !o.force) return false; this.name = n; this.t = 0; this.over = false; this.once = o.once; this.then = o.then; this.done = o.done; this.lock = o.lock || false; this.rate = o.rate || 1; this.set(); return true; }
  clip() { return this.s.dirs === 8 ? this.s.clips[this.name + '-' + DIRS[this.dir]] || this.s.clips[this.name] : this.s.clips[this.name]; }
  face(yaw) { const a = Math.atan2(Math.cos(yaw), Math.sin(yaw)), n = this.s.dirs; if (n === 1) return false; this.dir = ((Math.round(a / (Math.PI * 2 / n)) % n) + n) % n; this.set(); return true; } // yaw 0 looks down the screen
  update(dt) { if (!this.name || this.s.dirs === 16) return; const c = this.clip(); if (!c) return; this.t += dt * c.fps * this.speed * (this.rate || 1); const n = c.f.length; if (this.t >= n) { if (c.loop && !this.once) this.t %= n; else if (!this.over) { this.over = true; this.t = n - .001; this.lock = false; const f = this.done; this.done = null; f?.(); if (this.then) this.play(this.then, { force: true }); } else this.t = n - .001; } this.set(); }
  set() { const c = this.clip(); if (!c) return; const f = this.s.dirs === 16 ? c.f[this.dir] : c.f[Math.min(c.f.length - 1, Math.floor(this.t))]; if (f !== this.frame) { this.frame = f; this.mesh.geometry = this.s.geo(f, this.piv, this.ppu); } this.mesh.scale.x = this.flip ? -1 : 1; }
  tint(color, opacity = this.d.opacity ?? 1) { this.mesh.material = this.s.mat(color || this.d.color || '#ffffff', opacity, this.d.blend); }
  white(on) { if (on) { this.old ||= this.mesh.material; const m = this.s.white || (this.s.white = WHITE.clone()); m.onBeforeCompile = WHITE.onBeforeCompile; m.map = this.s.tex; this.mesh.material = m; } else if (this.old) { this.mesh.material = this.old; this.old = null; } }
  // the drawn part, in metres, round the resting point: { x, y (middle), w, h }
  box() { const [w, h] = this.s.cell, T = this.s.tight, k = 1 / this.ppu, x0 = (T[0] - this.piv[0]) * w * k, x1 = (T[2] - this.piv[0]) * w * k, y1 = (this.piv[1] - T[1]) * h * k, y0 = (this.piv[1] - T[3]) * h * k, b = this.d.body || {}; let W = (x1 - x0) * (b.w ?? 1), H = (y1 - y0) * (b.h ?? 1); return { x: (x0 + x1) / 2 + (b.x || 0), y: y0 + H / 2 + (b.y || 0), w: W, h: H }; }
}

// ---- tiles ----
export const CH = 16; // tiles are kept in squares of 16 by 16, so a map can be any size
export const KINDS = { none: 'Only a picture', solid: 'Solid', oneway: 'Solid from above only', up: 'Slope up', down: 'Slope down', up1: 'Slope up, low half', up2: 'Slope up, high half', down1: 'Slope down, high half', down2: 'Slope down, low half', ladder: 'Ladder', water: 'Water (swim)', ice: 'Solid and slippery', slow: 'Slows down', break: 'Solid, breaks from below', coin: 'Collect (adds 1)', hurt: 'Hurts', deadly: 'Deadly' };
export function kindByName(n, sheet) {
  if (sheet !== 'platformer') return /^wang-(water|pond|sea|river|lake|moat|oasis|chasm|pit|shaft|coolant|lava)-15$/.test(n) || /^(lava|pit|chasm|shaft|murky-water|coolant)/.test(n) || /wall/.test(n) || /^(cave-rock|obsidian|dungeon-bricks)/.test(n) ? 'solid' : 'none';
  const m = { 'slope-up': 'up', 'slope-down': 'down', 'slope-up-1': 'up1', 'slope-up-2': 'up2', 'slope-down-1': 'down1', 'slope-down-2': 'down2' }[n]; if (m) return m;
  if (/^(platform|one-way|bridge)-/.test(n)) return 'oneway'; if (n === 'ladder') return 'ladder'; if (/^(lava|coolant)-(top|body)$/.test(n)) return 'deadly'; if (/-(top|body)$/.test(n)) return 'water'; if (/^ground-|-block$|crate|^hay-bale$/.test(n)) return 'solid'; return 'none';
}
export function tileInfo(key, tex, j) { // key t:pack/sheet with its tiles.json, or the user's own picture with { size }
  const W = tex.image.naturalWidth || tex.image.width, H = tex.image.naturalHeight || tex.image.height; if (j.sheets) { const s = j.sheets[key.split('/').pop()], names = []; for (const n in s.tiles) names[s.tiles[n]] = n; return new TileSet(tex, { W, H, px: j.tileSize, cols: s.columns, pixel: !!j.pixelArt, names, wang: s.wang?.sets, kind: n => kindByName(n, key.split('/').pop()) }); }
  const px = Math.max(4, j.size || 16), cols = Math.max(1, Math.floor(W / px)), rows = Math.max(1, Math.floor(H / px)); return new TileSet(tex, { W, H, px, cols, pixel: !!j.pixel, names: Array.from({ length: cols * rows }, (_, i) => 'tile-' + i), kind: () => 'none' });
}
export class TileSet {
  constructor(tex, o) {
    Object.assign(this, o); this.tex = tex; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = o.pixel ? THREE.NearestFilter : THREE.LinearFilter; tex.needsUpdate = true; this.mats = new Map(); this.no = new Map(); this.names.forEach((n, i) => n && this.no.set(n, i)); this.brushes = this.smart();
  }
  mat(color = '#ffffff', opacity = 1) { const k = color + opacity; if (!this.mats.has(k)) this.mats.set(k, flatMat({ map: this.tex, color, opacity })); return this.mats.get(k); }
  uv(i) { const e = this.pixel ? .02 : .5, x = i % this.cols * this.px, y = Math.floor(i / this.cols) * this.px; return [(x + e) / this.W, 1 - (y + this.px - e) / this.H, (x + this.px - e) / this.W, 1 - (y + e) / this.H]; }
  smart() { // brushes that choose the right edge piece by themselves
    const L = [], has = n => this.no.has(n), id = n => this.no.get(n); if (has('ground-t') && has('ground-c')) L.push({ id: 'ground', name: 'Ground', type: 'nine', p: 'ground', icon: id('ground-t'), set: new Set([...this.no].filter(([n]) => /^ground-/.test(n)).map(x => x[1])) });
    for (const [p, name] of [['platform', 'Platform'], ['one-way', 'Thin platform'], ['bridge', 'Bridge']]) if (has(p + '-m')) L.push({ id: p, name, type: 'row', p, icon: id(p + '-m'), set: new Set(['l', 'm', 'r'].map(x => id(p + '-' + x))) });
    const top = this.names.find(n => /-top$/.test(n || '')); if (top) { const b = top.replace(/-top$/, '-body'); if (has(b)) L.push({ id: 'liquid', name: top.replace(/-top$/, '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()), type: 'pool', a: id(top), b: id(b), icon: id(top), set: new Set([id(top), id(b)]) }); }
    for (const [k, w] of Object.entries(this.wang || {})) { const t = Object.entries(w.tiles).map(([a, i]) => [+a, i]), of = new Map(t.map(([a, i]) => [i, a])); L.push({ id: k, name: w.second + ' on ' + w.first.toLowerCase(), type: 'wang', tiles: Object.fromEntries(t), of, icon: w.tiles[15], set: new Set(t.map(x => x[1])) }); } return L;
  }
}
const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }, unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Uint16Array(u.buffer); };
export const FLIPX = 8192, FLIPY = 16384, TURN = 32768, IDX = 8191;
export class TileGrid { // the numbers of a map: 0 is empty, otherwise tile number + 1, plus flip marks
  constructor(cells = {}) { this.c = new Map(); for (const k in cells) this.c.set(k, unb64(cells[k])); this.src = new Map(Object.entries(cells)); this.dirty = new Set(); this.mod = new Set(); } // dirty: to draw again, mod: to save again
  get(x, y) { const a = this.c.get(Math.floor(x / CH) + ',' + Math.floor(y / CH)); return a ? a[(y - Math.floor(y / CH) * CH) * CH + x - Math.floor(x / CH) * CH] : 0; }
  set(x, y, v) { const cx = Math.floor(x / CH), cy = Math.floor(y / CH), k = cx + ',' + cy; let a = this.c.get(k); if (!a) { if (!v) return; this.c.set(k, a = new Uint16Array(CH * CH)); } const i = (y - cy * CH) * CH + x - cx * CH; if (a[i] === v) return; a[i] = v; this.dirty.add(k); this.mod.add(k); }
  tile(x, y) { return (this.get(x, y) & IDX) - 1; }
  pack() { const o = {}; for (const [k, a] of this.c) if (a.some(v => v)) o[k] = this.mod.has(k) || !this.src.has(k) ? b64(a) : this.src.get(k); return o; }
  each(fn) { for (const [k, a] of this.c) { const [cx, cy] = k.split(',').map(Number); for (let i = 0; i < a.length; i++) if (a[i]) fn(cx * CH + i % CH, cy * CH + Math.floor(i / CH), a[i]); } }
  bounds() { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; this.each((x, y) => { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }); return c < a ? null : [a, b, c + 1, d + 1]; }
  count() { let n = 0; for (const a of this.c.values()) for (const v of a) if (v) n++; return n; }
}
const same = (g, S, x, y) => S.set.has(g.tile(x, y));
// puts one square down with a smart brush, and corrects the squares round it. y goes up.
export function smartPaint(g, T, B, x, y, on = true) {
  if (B.type === 'wang') { // a square sets its four corners, and each neighbour shares some of them
    const bits = (i, j) => B.of.get(g.tile(i, j)) ?? 0, was = new Map(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) was.set(i + ',' + j, bits(x + i, y + j)); // corner bits: NW 1, NE 2, SW 4, SE 8
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { let v = was.get(i + ',' + j), m = 0; for (const [bit, cx, cy] of [[1, 0, 1], [2, 1, 1], [4, 0, 0], [8, 1, 0]]) { const X = i + cx, Y = j + cy; if (X >= 0 && X <= 1 && Y >= 0 && Y <= 1) m |= bit; } v = on ? v | m : v & ~m; const cur = g.tile(x + i, y + j); if (v || B.set.has(cur)) g.set(x + i, y + j, B.tiles[v] + 1); } return;
  }
  if (on) g.set(x, y, B.icon + 1); else if (same(g, B, x, y)) g.set(x, y, 0); for (const [i, j] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) fixTile(g, T, B, x + i, y + j);
}
export function fixTile(g, T, B, x, y) {
  if (!same(g, B, x, y)) return; const u = same(g, B, x, y + 1), d = same(g, B, x, y - 1), l = same(g, B, x - 1, y), r = same(g, B, x + 1, y), id = n => T.no.get(n); let i; if (B.type === 'pool') i = u ? B.b : B.a; else { const h = l && r ? 'm' : l ? 'r' : r ? 'l' : 'm'; if (B.type === 'row') i = id(B.p + '-' + h); else { if (!u && !d) i = l || r ? id('ground-strip-' + h) : id('ground-single') ?? id('ground-strip-m'); else if (!l && !r) i = u ? id('ground-pillar') : id('ground-single'); i ??= id('ground-' + ((u ? d ? '' : 'b' : 't') + (l ? r ? '' : 'r' : r ? 'l' : '') || 'c')); } } if (i != null) g.set(x, y, i + 1);
}
export class TileMap { // draws a map and knows what each square does
  constructor(d, set, side) { this.d = d; this.T = set; this.side = side; this.g = new TileGrid(d.cells); this.group = new THREE.Group(); this.parts = new Map(); this.mat = set.mat(d.color || '#ffffff', d.opacity ?? 1); if (!side) this.group.rotation.x = -Math.PI / 2; for (const k of this.g.c.keys()) this.part(k); }
  part(k) { // one 16 by 16 square as a single mesh
    const old = this.parts.get(k); if (old) { this.group.remove(old); old.geometry.dispose(); this.parts.delete(k); } const a = this.g.c.get(k); if (!a) return; const [cx, cy] = k.split(',').map(Number), P = [], U = [], I = [], e = .0015; let n = 0; for (let i = 0; i < a.length; i++) { const v = a[i]; if (!v) continue; const x = cx * CH + i % CH, y = cy * CH + Math.floor(i / CH), t = this.T.uv((v & IDX) - 1); let [u0, v0, u1, v1] = t; if (v & FLIPX) [u0, u1] = [u1, u0]; if (v & FLIPY) [v0, v1] = [v1, v0]; P.push(x - e, y - e, 0, x + 1 + e, y - e, 0, x + 1 + e, y + 1 + e, 0, x - e, y + 1 + e, 0); if (v & TURN) U.push(u1, v0, u1, v1, u0, v1, u0, v0); else U.push(u0, v0, u1, v0, u1, v1, u0, v1); I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; } if (!n) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox(); const m = new THREE.Mesh(g, this.mat); m.renderOrder = this.order || 0; m.userData.tiles = true; this.group.add(m); this.parts.set(k, m);
  }
  refresh() { for (const k of this.g.dirty) this.part(k); this.g.dirty.clear(); }
  kindOf(i) { if (i < 0) return 'none'; const n = this.T.names[i]; return this.d.kinds?.[n] ?? this.T.kind(n || ''); }
  kind(x, y) { return this.kindOf(this.g.tile(x, y)); }
  // the squares that block the way, joined into long boxes so nothing catches on the seams
  solids() {
    const S = new Map(), B = [], slopes = [], one = new Map(); this.g.each((x, y, v) => { const k = this.kindOf((v & IDX) - 1); if (k === 'solid' || k === 'break' || k === 'ice' && this.side) S.set(x + ',' + y, [x, y]); else if (k === 'oneway' || k === 'ladder' && this.side && this.kind(x, y + 1) !== 'ladder') one.set(x + ',' + y, [x, y]); else if (/^(up|down)/.test(k)) slopes.push([x, y, v & FLIPX ? k.replace(/up|down/, m => m === 'up' ? 'down' : 'up') : k]); });
    const join = (M, tall) => { const L = [...M.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]), rows = new Map(); let c = null; for (const [x, y] of L) { if (c && c.y === y && c.x + c.w === x) c.w++; else { c = { x, y, w: 1, h: 1 }; if (!rows.has(y)) rows.set(y, []); rows.get(y).push(c); } } const out = []; for (const y of [...rows.keys()].sort((a, b) => a - b)) for (const r of rows.get(y)) { const u = tall && out.find(o => o.x === r.x && o.w === r.w && o.y + o.h === r.y); if (u) u.h++; else out.push(r); } return out; };
    return { boxes: join(S, true), one: join(one, false), slopes };
  }
  dispose() { for (const m of this.parts.values()) m.geometry.dispose(); }
}

// ---- layers and the back ----
export function orderOf(L, d) { const l = layersOf(L), i = l.findIndex(x => x.id === (d.layer || 'main')); return ((i < 0 ? Math.max(0, l.findIndex(x => x.id === 'main')) : i) - l.length) * 100000 + (d.type === 'tiles' ? 5000 : 50000) + clamp(d.order || 0, -450, 450) * 100; } // always below 0, so shots, sparks and bars (0 and up) are drawn over the level
export const sortTop = (L, d, z) => orderOf(L, d) + clamp(z * 8, -4000, 4000) / 100;
export function setOrder(root, n) { root.traverse(o => { if (o.isMesh || o.isSprite || o.isLine) o.renderOrder = n; }); }
export class FlatWorld { // stands in for the 3D world: a colour, scrolling pictures, weather, and shade with lamps
  constructor(scene, renderer, assets) { this.scene = scene; this.assets = assets; this.roads = []; this.scatter = new Map(); this.water = {}; this.weather = {}; this.group = new THREE.Group(); scene.add(this.group); this.t = 0; this.list = []; const self = this; this.sky = { sun: { castShadow: false }, follow() { }, set() { }, update() { }, dispose() { } }; void self; this.lamps = new Set(); }
  heightAt() { return 0; }
  set(sc) {
    this.sc = sc; this.side = isSide(sc); const w = sc.world, b = w.back || {}; if (b !== this.prev) {
      this.prev = b; for (const l of this.list) { this.group.remove(l.m); l.m.geometry.dispose(); l.m.material.dispose(); l.m.material.map?.dispose?.(); } this.list = []; const c1 = new THREE.Color(b.color || '#87c5f2'), c2 = new THREE.Color(b.color2 || b.color || '#87c5f2'); const plane = new THREE.PlaneGeometry(1, 1), col = []; for (const y of [1, 1, 0, 0]) { const c = y ? c1 : c2; col.push(c.r, c.g, c.b); } plane.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Mesh(plane, flatMat({ vertexColors: true })); m.renderOrder = -9e6; m.frustumCulled = false; this.group.add(m); this.list.push({ m, sky: true });
      (b.layers || []).forEach((d, i) => { if (d.off || !d.asset) return; const go = t => { if (this.prev !== b) return; const T = t.clone(); T.wrapS = THREE.RepeatWrapping; T.wrapT = d.tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; T.generateMipmaps = false; const px = /pixel/.test(d.asset) || d.pixel; T.minFilter = T.magFilter = px ? THREE.NearestFilter : THREE.LinearFilter; T.needsUpdate = true; const im = T.image, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flatMat({ map: T, color: d.tint || '#ffffff', opacity: d.opacity ?? 1 })); m.renderOrder = -8e6 + i; m.frustumCulled = false; this.group.add(m); this.list.push({ m, d, T, a: (im.naturalWidth || im.width) / (im.naturalHeight || im.height) }); }; const t = this.assets.done.get(d.asset); t?.image ? go(t) : this.assets.texture(d.asset).then(go).then(() => this.ready?.()).catch(() => { }); });
    }
    if (sc.roads !== this.pr) { this.pr = sc.roads; for (const r of this.roads) { this.scene.remove(r.group); r.group.traverse(o => o.geometry?.dispose()); } this.roads = this.side ? [] : (sc.roads || []).filter(r => r.points?.length > 1).map(ribbon); for (const r of this.roads) this.scene.add(r.group); }
    if (w.weather !== this.pw) { this.pw = w.weather; this.rain(w.weather); } this.dark = w.dark?.on ? w.dark : null; this.home = sc.camera?.home ?? null;
  }
  rain(w) {
    if (this.drops) { this.group.remove(this.drops); this.drops.geometry.dispose(); this.drops.material.dispose(); this.drops = null; this.weather.obj = null; } const kind = w?.type || w?.kind; if (!kind || kind === 'none') return; const n = Math.round(260 * (w.amount ?? 1)), g = new THREE.PlaneGeometry(1, 1), c = { rain: '#bcd8f5', snow: '#ffffff', leaves: '#e79a3c', dust: '#e9d9b0', embers: '#ff8a3c' }[kind] || '#ffffff', m = new THREE.InstancedMesh(g, flatMat({ color: w.color || c, opacity: kind === 'rain' ? .5 : .85 }), n); m.frustumCulled = false; m.renderOrder = 5e6; this.drops = m; this.dk = kind; this.dp = Array.from({ length: n }, () => [Math.random(), Math.random(), .5 + Math.random() * .7, Math.random() * 6]); this.group.add(m); this.weather.obj = m;
  }
  update(dt, cam) { // the back always fills the view
    this.t += dt; const vw = (cam.right - cam.left) / (cam.zoom || 1) || 40, vh = (cam.top - cam.bottom) / (cam.zoom || 1) || 24, cx = cam.position.x, cy = this.side ? cam.position.y : -cam.position.z; this.group.position.set(cx, this.side ? cam.position.y : 0, this.side ? 0 : cam.position.z); this.group.rotation.x = this.side ? 0 : -Math.PI / 2;
    for (const l of this.list) { l.m.scale.set(vw, vh, 1); if (l.sky) continue; const d = l.d, T = l.T, par = d.par ?? .5; if (d.tile) { const s = d.size || 8; T.repeat.set(vw / (s * l.a), vh / s); T.offset.set(((cx * par + this.t * (d.speed || 0)) / (s * l.a) - T.repeat.x / 2), (cy * par / s - T.repeat.y / 2)); continue; } const H = d.size ? d.size : vh, W = H * l.a; T.repeat.set(vw / W, vh / H); const lift = (cy - (this.home ?? 4)) * par * .35 - (d.y || 0) + (H - vh) * 0; T.offset.set((cx * par + this.t * (d.speed || 0)) / W - T.repeat.x / 2, clamp(lift / H, -.5, .5)); }
    if (this.drops) { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), ax = new THREE.Vector3(0, 0, 1), k = this.dk, v = { rain: [-.06, -1.5], snow: [.03, -.12], leaves: [.12, -.13], dust: [.1, .01], embers: [.02, .14] }[k] || [0, -.2]; const mod = a => a - Math.floor(a); this.dp.forEach((d, i) => { const x = mod(d[0] + this.t * v[0] * d[2] - cx / vw * d[2] + (k === 'rain' ? 0 : Math.sin(this.t + d[3]) * .012)), y = mod(d[1] + this.t * v[1] * d[2] - cy / vh * d[2]), z = vh * .006 * d[2]; M.compose(p.set((x - .5) * vw * 1.04, (y - .5) * vh * 1.04, 0), q.setFromAxisAngle(ax, k === 'rain' ? -.05 : this.t * d[2] + d[3]), s.set(k === 'rain' ? z * .35 : k === 'leaves' ? z * 2.2 : z, k === 'rain' ? z * 9 : z, 1)); this.drops.setMatrixAt(i, M); }); this.drops.instanceMatrix.needsUpdate = true; }
  }
  dispose() { this.lamps.clear(); }
}

// ---- the last step of a 2D picture: shade with lamps, and screen looks ----
export const SCREENS = { none: 'Plain', crt: 'Old screen (CRT)', pixel: 'Big pixels', scan: 'Fine lines', film: 'Old film', dream: 'Soft dream', game: 'Four greens' };
const SH = { uniforms: { t: { value: null }, L: { value: null }, dark: { value: 0 }, mode: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, k: { value: 3 }, time: { value: 0 }, sat: { value: 1 }, con: { value: 1 }, bri: { value: 1 }, vig: { value: 0 }, hurt: { value: 0 }, tint: { value: new THREE.Color('#fff') }, split: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D t,L; vec3 S(vec2 q){ vec3 c=max(texture2D(t,q).rgb,vec3(0.)); return mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),c)); } uniform float dark,k,time,sat,con,bri,vig,hurt,split; uniform int mode; uniform vec2 res; uniform vec3 tint; varying vec2 u;
void main(){ vec2 q=u; if(mode==1){ vec2 c=q*2.-1.; c*=1.+dot(c.yx*c.yx,vec2(.028,.036)); q=c*.5+.5; } if(mode==2){ vec2 s=res/max(2.,k); q=(floor(q*s)+.5)/s; }
vec3 c=S(q); float sp=split+(mode==1?1.2:0.); if(sp>0.){ vec2 d=vec2(sp/res.x,0.); c.r=S(q+d).r; c.b=S(q-d).b; } if(mode==5){ vec3 b=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.785; b+=S(q+vec2(cos(a),sin(a))*7./res); } b/=8.; c=1.-(1.-c)*(1.-b*b*.55); }
if(dark>0.) c*=min(texture2D(L,q).rgb,vec3(1.6)); c*=tint*bri; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=(c-.5)*con+.5;
if(mode==1){ c*=.86+.14*sin(q.y*res.y*1.6); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) c=vec3(0.); } if(mode==3) c*=.88+.12*sin(u.y*res.y*3.14159/2.); if(mode==4){ l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l)*vec3(1.08,.98,.8),c,.25); float n=fract(sin(dot(u*res+time*60.,vec2(12.9,78.2)))*43758.5); c+=(n-.5)*.09; } if(mode==6){ l=dot(c,vec3(.3,.6,.1)); l=floor(l*3.999)/3.; c=mix(vec3(.06,.22,.12),vec3(.74,.86,.42),l); }
vec2 z=u-.5; float d=dot(z,z); c*=1.-vig*smoothstep(.12,.62,d*1.25); c=mix(c,vec3(.75,.05,.05),hurt*smoothstep(.08,.5,d)); gl_FragColor=vec4(c,1.); }` };
export class FlatPost {
  constructor(r, scene) { this.r = r; this.scene = scene; this.gr = { uniforms: THREE.UniformsUtils.clone(SH.uniforms) }; this.m = new THREE.ShaderMaterial({ ...SH, uniforms: this.gr.uniforms, depthTest: false, depthWrite: false, toneMapped: false }); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.s2 = new THREE.Scene(); this.s2.add(this.q); this.cam = new THREE.Camera(); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.lt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); this.ls = new THREE.Scene(); this.lamps = new Set(); }
  set(w) { const l = w?.look || {}, u = this.gr.uniforms; u.mode.value = Math.max(0, Object.keys(SCREENS).indexOf(l.screen || 'none')); u.k.value = l.pixels ?? 4; u.sat.value = l.saturation ?? 1; u.con.value = l.contrast ?? 1; u.bri.value = l.bright ?? 1; u.vig.value = l.vignette ?? 0; u.split.value = l.split ?? 0; u.tint.value.set(l.tint || '#ffffff').convertLinearToSRGB(); this.dark = w?.dark?.on ? w.dark : null; }
  size(w, h, pr) { this.pr = pr; this.W = Math.max(2, Math.round(w * pr)); this.H = Math.max(2, Math.round(h * pr)); this.rt.setSize(this.W, this.H); this.lt.setSize(Math.max(2, this.W >> 2), Math.max(2, this.H >> 2)); this.gr.uniforms.res.value.set(this.W, this.H); }
  render(cam) {
    const r = this.r, u = this.gr.uniforms; if (this.dark) { const bg = new THREE.Color(this.dark.color || '#2a2f55').convertLinearToSRGB(); this.ls.background = bg; r.setRenderTarget(this.lt); r.render(this.ls, cam); } u.dark.value = this.dark ? 1 : 0; u.L.value = this.lt.texture; r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, cam); r.setRenderTarget(null); u.t.value = this.rt.texture; u.time.value = (u.time.value + .016) % 10; r.render(this.s2, this.cam);
  }
  lamp(d, side) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(d.color || '#ffd9a0').convertLinearToSRGB() }, p: { value: clamp((d.power ?? 30) / 30, 0, 6) } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float p; varying vec2 u; void main(){ float d=clamp(1.-length(u),0.,1.); gl_FragColor=vec4(c*p*d*d,1.); }' })); m.scale.setScalar(d.range ?? 6); if (!side) m.rotation.x = -Math.PI / 2; this.ls.add(m); return m; }
  dispose() { this.rt.dispose(); this.lt.dispose(); this.m.dispose(); }
}

// ---- building the things of a 2D level ----
export function buildFlat(d, assets, { editor = false, side = true } = {}) { // returns a group, or null when this kind is the same as in 3D
  const root = new THREE.Group(); root.name = d.name || d.type; const wire = (w, h, x, y, color) => { const g = new THREE.Group(), P = new THREE.PlaneGeometry(w, h), m = new THREE.Mesh(P, flatMat({ color, opacity: .16 })), e = new THREE.LineSegments(new THREE.EdgesGeometry(P), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true })); g.add(m, e); g.position.set(x, side ? y : 0, side ? 0 : -y); if (!side) g.rotation.x = -Math.PI / 2; for (const o of [m, e]) o.userData.helper = true; root.add(g); };
  if (d.type === 'sprite') { const t = d.asset && assets.done.get(d.asset), S = t instanceof Sheet ? t : t?.image && assets.sheetOf(d.asset, t); if (S && d.fill) root.add(fillMesh(S, d, side)); else if (S) { const p = new Pic(S, d, side); root.userData.pic = p; root.add(p.mesh); } else if (editor) wire(1, 1, 0, side ? .5 : 0, '#8899aa'); return root; }
  if (d.type === 'tiles') { const T = d.tiles && assets.tileSet(d.tiles); if (T instanceof TileSet) { const m = new TileMap(d, T, side); root.userData.map = m; root.add(m.group); } return root; }
  if (d.type === 'zone') { if (editor) wire(1, 1, 0, side ? .5 : 0, '#35c98a'); return root; }
  if (d.type === 'light') { if (editor) wire(.5, .5, 0, 0, d.color || '#ffd9a0'); return root; }
  if (d.type === 'text' && !side) return undefined;
  if (d.type === 'draw') { root.add(drawing(d, side)); return root; }
  return null;
}
// a picture repeated or stretched over an area. fill: { how: 'tile' | 'nine', w, h, edge }
function fillMesh(S, d, side) {
  const f = d.fill, w = Math.max(.01, f.w || 4), h = Math.max(.01, f.h || 1), [x, y, fw, fh] = S.frames[0], ppu = d.ppu || S.ppu, P = [], U = [], I = []; let n = 0; const y0 = side && d.pivot !== 'middle' ? 0 : -h / 2, quad = (a, b, c, e, u0, v0, u1, v1) => { if (c - a < 1e-4 || e - b < 1e-4) return; P.push(a - w / 2, b + y0, 0, c - w / 2, b + y0, 0, c - w / 2, e + y0, 0, a - w / 2, e + y0, 0); const X = u => (x + u) / S.W, Y = v => 1 - (y + fh - v) / S.H; U.push(X(u0), Y(v0), X(u1), Y(v0), X(u1), Y(v1), X(u0), Y(v1)); I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  if (f.how === 'nine') { const e = Math.min(f.edge ?? Math.min(fw, fh) / 3, fw / 2 - .5, fh / 2 - .5), k = Math.min(e / ppu, w / 2, h / 2), X = [0, k, w - k, w], Y = [0, k, h - k, h], Q = [0, e, fw - e, fw], R = [0, e, fh - e, fh]; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) quad(X[i], Y[j], X[i + 1], Y[j + 1], Q[i], R[j], Q[i + 1], R[j + 1]); }
  else { const a = fw / ppu, b = fh / ppu, big = Math.max(1, Math.sqrt(w / a * (h / b) / 9000)); for (let j = 0; j < h; j += b * big) for (let i = 0; i < w; i += a * big) { const c = Math.min(w, i + a * big), e = Math.min(h, j + b * big); quad(i, j, c, e, 0, 0, (c - i) / (a * big) * fw, (e - j) / (b * big) * fh); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingBox(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, S.mat(d.color || '#ffffff', d.opacity ?? 1, d.blend)); if (!side) m.rotation.x = -Math.PI / 2; m.userData.fill = true; return m;
}
export const DRAW = { box: 'Box', round: 'Rounded box', circle: 'Circle', triangle: 'Triangle', slope: 'Slope', star: 'Star', heart: 'Heart', hex: 'Six sides', arrow: 'Arrow', ring: 'Ring' };
export function drawShape(k) { // every shape is 1 wide and 1 high, resting on 0
  const s = new THREE.Shape(), pt = L => L.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)), ring = (n, r, a0 = Math.PI / 2, r2) => pt(Array.from({ length: r2 ? n * 2 : n }, (_, i) => { const a = a0 + i / (r2 ? n * 2 : n) * 6.28319, q = r2 && i % 2 ? r2 : r; return [Math.cos(a) * q, .5 + Math.sin(a) * q]; }));
  if (k === 'circle') s.absarc(0, .5, .5, 0, 6.28319); else if (k === 'ring') { s.absarc(0, .5, .5, 0, 6.28319); const h = new THREE.Path(); h.absarc(0, .5, .36, 0, 6.28319, true); s.holes.push(h); } else if (k === 'triangle') pt([[-.5, 0], [.5, 0], [0, 1]]); else if (k === 'slope') pt([[-.5, 0], [.5, 0], [.5, 1]]); else if (k === 'star') ring(5, .5, Math.PI / 2, .22); else if (k === 'hex') ring(6, .5); else if (k === 'arrow') pt([[-.5, .32], [.05, .32], [.05, .05], [.5, .5], [.05, .95], [.05, .68], [-.5, .68]]);
  else if (k === 'heart') { s.moveTo(0, .05); s.bezierCurveTo(-.75, .5, -.48, 1.08, 0, .78); s.bezierCurveTo(.48, 1.08, .75, .5, 0, .05); } else if (k === 'round') { const r = .16; s.moveTo(-.5 + r, 0); s.lineTo(.5 - r, 0); s.quadraticCurveTo(.5, 0, .5, r); s.lineTo(.5, 1 - r); s.quadraticCurveTo(.5, 1, .5 - r, 1); s.lineTo(-.5 + r, 1); s.quadraticCurveTo(-.5, 1, -.5, 1 - r); s.lineTo(-.5, r); s.quadraticCurveTo(-.5, 0, -.5 + r, 0); } else pt([[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]); return s;
}
const DG = new Map(); function drawing(d, side) { const k = d.shape || 'box'; if (!DG.has(k)) { const g = new THREE.ShapeGeometry(drawShape(k), 20); g.computeBoundingBox(); DG.set(k, g); } const g = new THREE.Group(), geo = DG.get(k), m = new THREE.Mesh(geo, flatMat({ color: d.color || '#ff9d2e', opacity: d.opacity ?? 1, blending: d.blend === 'glow' ? THREE.AdditiveBlending : THREE.NormalBlending })); g.add(m); if (d.line) { const P = drawShape(k).getPoints(20), l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: d.line, transparent: true, depthTest: false, toneMapped: false })); g.add(l); } if (!side) { g.rotation.x = -Math.PI / 2; m.position.y = -.5; if (g.children[1]) g.children[1].position.y = -.5; } return g; }

// a road or river as a flat band, for levels seen from above
function ribbon(def) {
  const path = new RoadPath(def), group = new THREE.Group(), n = Math.max(8, Math.ceil(path.length / .5)), band = (w0, color, o, lift) => { const P = [], I = [], q = {}; for (let i = 0; i <= n; i++) { path.at(Math.min(path.length - .001, i / n * path.length), q); const w = (def.width || 8) / 2 + w0; P.push(q.x + q.nx * w, 0, q.z + q.nz * w, q.x - q.nx * w, 0, q.z - q.nz * w); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g, flatMat({ color, opacity: o })); m.renderOrder = -3.9e6 + lift; m.frustumCulled = false; group.add(m); }; const C = { asphalt: '#50555e', dirt: '#a27c50', gravel: '#9a958a', planks: '#a2764a', stone: '#8d9097', sand: '#d9bd84', snow: '#eef4fa', ice: '#bfe3f2' }; if (!def.invisible) { band(.35, def.edge || '#e9edf2', 1, 0); band(0, def.color || C[def.look] || C.asphalt, 1, 1); } group.userData.road = def.id; return { def, path, group, ground: [], solids: [] };
}
// ---- the animations of a picture, with the same names as the animations of a 3D model ----
const ALT = { idle: ['idle', 'sit', 'all', 'drive', 'fly', 'float', 'swim', 'spin', 'on'], walk: ['walk', 'run', 'trot', 'move', 'crawl', 'roll', 'hop', 'drive', 'fly'], run: ['run', 'trot', 'walk', 'move', 'drive'], jump: ['jump', 'hop', 'fly'], fall: ['fall', 'jump'], fly: ['fly', 'flying', 'float'], attack: ['attack', 'bite', 'shoot', 'throw', 'swing', 'bark', 'slam'], hit: ['hit', 'hurt'], die: ['die', 'death', 'vanish', 'explode'], dance: ['cheer', 'dance', 'win'], climb: ['climb'], swim: ['swim', 'fall', 'jump'], 'double-jump': ['double-jump', 'jump'], 'wall-slide': ['wall-slide'] };
export class FlatAnim {
  constructor(pic) { this.pic = pic; this.clips = pic.s.names(); this.hold = 0; this.memo = {}; }
  name(n) { if (!(n in this.memo)) this.memo[n] = this.pic.has(n) ? n : (ALT[n] || []).find(x => this.pic.has(x)) || this.clips.find(c => c.startsWith(n)) || null; return this.memo[n]; }
  has(n) { return !!this.name(n); }
  play(n, { speed = 1, loop = true, hold = 0, restart = false } = {}) { if (this.hold > 0 && !hold && !restart) return true; const c = this.name(n); if (!c) return false; this.pic.play(c, { once: !loop, again: restart, rate: speed }); this.pic.rate = speed; if (hold) this.hold = hold; return true; }
  swing(t = .3) { const c = this.name('attack'); if (c) { const k = this.pic.s.clips[c] || this.pic.s.clips[c + '-s'], d = k ? k.f.length / k.fps : t; this.play('attack', { loop: false, restart: true, hold: Math.max(.2, Math.min(d, t * 1.6)), speed: Math.max(1, d / (t * 1.6)) }); } }
  flinch() { if (this.has('hit')) this.play('hit', { loop: false, restart: true, hold: .3 }); }
  update(dt) { if (this.hold > 0) this.hold -= dt; this.pic.update(dt); }
}
