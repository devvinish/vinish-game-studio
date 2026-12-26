// Roads and race tracks: a smooth curve through the points, drawn as a strip with kerbs, walls and a start line.
import * as THREE from 'three';
import { clamp, lerp, rad } from './util.js';
import { roadTexture, kerbTexture, wallTexture, chequerTexture } from './textures.js';

const cr = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3); };

export class RoadPath {
  constructor(def, step = 2) {
    this.def = def; const P = def.points || [], n = P.length; this.closed = !!def.closed && n > 2; const S = []; this.samples = S; this.length = 0; if (n < 2) return;
    const seg = this.closed ? n : n - 1, get = i => this.closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)], raw = [];
    for (let i = 0; i < seg; i++) for (let k = 0; k < 24; k++) { const a = get(i - 1), b = get(i), c = get(i + 1), d = get(i + 2), t = k / 24; raw.push([cr(a.x, b.x, c.x, d.x, t), cr(a.y || 0, b.y || 0, c.y || 0, d.y || 0, t), cr(a.z, b.z, c.z, d.z, t), lerp(b.w || def.width || 12, c.w || def.width || 12, t), lerp(b.bank || 0, c.bank || 0, t)]); }
    if (!this.closed) { const e = P[n - 1]; raw.push([e.x, e.y || 0, e.z, e.w || def.width || 12, e.bank || 0]); } else raw.push(raw[0]);
    const acc = [0]; for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2]));
    this.length = acc[acc.length - 1]; const N = Math.max(2, Math.round(this.length / step)), count = this.closed ? N : N + 1; this.step = this.length / N;
    for (let i = 0, k = 0; i < count; i++) { const s = i * this.step; while (k < acc.length - 2 && acc[k + 1] < s) k++; const t = (s - acc[k]) / (acc[k + 1] - acc[k] || 1), a = raw[k], b = raw[k + 1]; S.push({ s, x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), z: lerp(a[2], b[2], t), w: lerp(a[3], b[3], t), bank: rad(lerp(a[4], b[4], t)) }); }
    const M = S.length, at = i => this.closed ? S[(i + M) % M] : S[clamp(i, 0, M - 1)];
    S.forEach((p, i) => { const a = at(i - 1), b = at(i + 1), dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; p.tx = dx / L; p.tz = dz / L; p.ty = (b.y - a.y) / L; p.nx = p.tz; p.nz = -p.tx; }); // n points to the left of travel
    S.forEach((p, i) => { const a = at(i - 3), b = at(i + 3); let d = Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz); while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; p.k = d / (6 * this.step); });
  }
  idx(s) { const M = this.samples.length; if (this.closed) return ((s / this.step) % M + M) % M; return clamp(s / this.step, 0, M - 1); }
  at(s, out = {}) {
    const S = this.samples, M = S.length, f = this.idx(s), i = Math.floor(f), t = f - i, a = S[i], b = S[this.closed ? (i + 1) % M : Math.min(i + 1, M - 1)];
    for (const k of ['x', 'y', 'z', 'w', 'bank', 'k', 'tx', 'ty', 'tz', 'nx', 'nz']) out[k] = lerp(a[k], b[k], t); return out;
  }
  // nearest place on the road: s = distance along it, off = metres to the left of the middle
  near(x, z, hint = -1, y = null) {
    const S = this.samples, M = S.length; let bi = 0, bd = 1e18; const test = i => { i = this.closed ? (i + M) % M : clamp(i, 0, M - 1); const p = S[i], dy = y === null ? 0 : (p.y - y) * 2, d = (p.x - x) ** 2 + (p.z - z) ** 2 + dy * dy; if (d < bd) { bd = d; bi = i; } };
    if (hint >= 0) { const c = Math.round(this.idx(hint)); for (let i = -14; i <= 14; i++) test(c + i); if (bd > 1600) { bd = 1e18; for (let i = 0; i < M; i++) test(i); } } else for (let i = 0; i < M; i++) test(i);
    const p = S[bi], along = (x - p.x) * p.tx + (z - p.z) * p.tz; let s = p.s + along; if (this.closed) s = (s + this.length) % this.length; else s = clamp(s, 0, this.length);
    return { s, i: bi, off: (x - p.x) * p.nx + (z - p.z) * p.nz, d: Math.sqrt(bd), p };
  }
}

const strip = (S, closed, len, fn, tileLen) => { // fn(sample) -> list of [x,y,z] across; builds a ribbon
  const pos = [], uv = [], idx = [], n = S.length, m = fn(S[0]).length, rows = closed ? n + 1 : n;
  const reps = closed ? Math.max(1, Math.round(len / tileLen)) / len : 1 / tileLen;
  for (let i = 0; i < rows; i++) { const p = S[i % n], s = i === n ? len : p.s; fn(p).forEach((v, j) => { pos.push(v[0], v[1], v[2]); uv.push(v[3] ?? j / (m - 1), s * reps); }); }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
export const WALLS = { none: 'None', rail: 'Steel guard rail', concrete: 'Concrete wall', tyres: 'Tyre wall', wood: 'Wooden fence', neon: 'Neon wall' };
const WALL_H = { rail: .75, concrete: .95, tyres: 1, wood: 1.1, neon: .9 };

export function buildRoad(def) {
  const path = new RoadPath(def), group = new THREE.Group(); group.name = '__road'; group.userData.road = def.id; const S = path.samples; if (S.length < 2) return { def, path, group, solids: [], ground: [] };
  const pt = (p, off, up = 0) => [p.x + p.nx * off, p.y + off * Math.tan(p.bank) + up, p.z + p.nz * off];
  const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.name = name; group.add(o); return o; };
  const neon = def.look === 'neon', tex = roadTexture(def.look || 'asphalt', def.color);
  const road = mesh(strip(S, path.closed, path.length, p => { const w = p.w / 2, r = []; for (let i = 0; i <= 4; i++) { const o = lerp(w, -w, i / 4); r.push([...pt(p, o), i / 4]); } return r; }, 12), new THREE.MeshStandardMaterial({ map: tex, roughness: neon ? .5 : def.look === 'asphalt' ? .82 : .95, emissive: neon ? 0xffffff : 0, emissiveMap: neon ? tex : null, emissiveIntensity: neon ? .9 : 0 }), '__roadtop');
  const ground = [road];
  // sides, so a raised road looks solid
  const side = new THREE.MeshStandardMaterial({ color: neon ? '#1c1c38' : '#6d6a64', roughness: .95, side: THREE.DoubleSide }), drop = def.flatten === false ? (def.thick ?? 1) : 1.6;
  for (const q of [1, -1]) mesh(strip(S, path.closed, path.length, p => { const a = pt(p, q * p.w / 2), b = [a[0], a[1] - drop, a[2]]; return q > 0 ? [b, a] : [a, b]; }, 6), side, '__roadside');
  if (def.flatten === false) mesh(strip(S, path.closed, path.length, p => [pt(p, -p.w / 2, -drop), pt(p, p.w / 2, -drop)], 6), side, '__roadside');
  if (def.kerbs !== false && def.kerbs !== 'none') {
    const km = new THREE.MeshStandardMaterial({ map: kerbTexture(def.kerbA, def.kerbB), roughness: .8, emissive: neon ? 0xffffff : 0, emissiveMap: neon ? kerbTexture(def.kerbA, def.kerbB) : null, emissiveIntensity: neon ? .6 : 0 }), all = def.kerbs === 'all', kw = 1.1;
    for (const q of [1, -1]) { // kerbs on the bends (or everywhere)
      let run = []; const flush = () => { if (run.length > 4) { const s0 = run[0].s, L = run.length * path.step, R = run.map((p, i) => ({ ...p, s: i * path.step })); mesh(strip(R, false, L, p => { const t = Math.min(1, Math.min(p.s, L - p.s) / 5), w = kw * t, e = p.w / 2; return q > 0 ? [pt(p, e + w * .5, .05), pt(p, e - w * .5, .05 * t + .015)] : [pt(p, -e + w * .5, .05 * t + .015), pt(p, -e - w * .5, .05)]; }, 3), km, '__kerb'); } run = []; };
      if (all && path.closed) mesh(strip(S, true, path.length, p => { const e = p.w / 2; return q > 0 ? [pt(p, e + .55, .05), pt(p, e - .55, .05)] : [pt(p, -e + .55, .05), pt(p, -e - .55, .05)]; }, 3), km, '__kerb');
      else { for (const p of S) Math.abs(p.k) > .008 || all ? run.push(p) : flush(); flush(); }
    }
  }
  const solids = [], W = def.walls && def.walls !== 'none' ? def.walls : null;
  if (W) {
    const wm = new THREE.MeshStandardMaterial({ map: wallTexture(W), roughness: W === 'rail' ? .4 : .85, metalness: W === 'rail' ? .6 : 0, side: THREE.DoubleSide, emissive: W === 'neon' ? 0xffffff : 0, emissiveMap: W === 'neon' ? wallTexture(W) : null, emissiveIntensity: 1.3 }), H = WALL_H[W] || .9, gap = def.wallGap ?? 1.6, th = W === 'rail' ? .12 : W === 'tyres' ? .8 : .35, lift = W === 'rail' ? .28 : 0;
    for (const q of [1, -1]) {
      const o = p => q * (p.w / 2 + gap);
      const w = mesh(strip(S, path.closed, path.length, p => { const a = o(p), b = a + q * th; const r = [[...pt(p, a, lift), 0], [...pt(p, a, H), 1], [...pt(p, b, H), 1], [...pt(p, b, lift), 0]]; return q > 0 ? r.reverse() : r; }, 8), wm, '__wall'); w.castShadow = true;
      // swap u and v: the picture runs along the wall
      const uv = w.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, v, u); } uv.needsUpdate = true;
      const n = path.closed ? S.length : S.length - 1; for (let i = 0; i < n; i += 2) { const a = S[i], b = S[path.closed ? (i + 2) % S.length : Math.min(i + 2, S.length - 1)], A = pt(a, o(a) + q * .5), B = pt(b, o(b) + q * .5), dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz); if (L > .1) solids.push({ x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2 + 1.2, z: (A[2] + B[2]) / 2, yaw: Math.atan2(dx, dz), hx: .5, hy: 2.4, hz: L / 2 + .15 }); }
    }
    if (W === 'rail') { // posts
      const pg = new THREE.BoxGeometry(.12, .8, .12), list = []; for (let i = 0; i < S.length; i += 2) for (const q of [1, -1]) list.push(pt(S[i], q * (S[i].w / 2 + gap + .14), .4)); const im = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: '#8a9097', roughness: .6 }), list.length), M = new THREE.Matrix4(); list.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(...p))); im.castShadow = true; im.name = '__posts'; group.add(im);
    }
  }
  if (def.startLine) { const p = path.at(def.startAt || 0), q = path.at((def.startAt || 0) + 2.4), w = p.w / 2 - .4, g = new THREE.BufferGeometry(), a = pt(p, w, .025), b = pt(p, -w, .025), c = pt(q, w, .025), d = pt(q, -w, .025); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.computeVertexNormals(); mesh(g, new THREE.MeshStandardMaterial({ map: chequerTexture(), roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }), '__start'); }
  return { def, path, group, solids, ground };
}
