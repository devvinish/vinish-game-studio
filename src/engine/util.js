// Small helpers used everywhere: maths, random numbers, noise, packing numbers into text, and immutable edits.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)); // frame-rate independent smoothing
export const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const angDiff = (from, to) => { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dampAng = (a, b, rate, dt) => a + angDiff(a, b) * (1 - Math.exp(-rate * dt));
export const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
export const uid = (p = 'o') => p + Math.random().toString(36).slice(2, 8) + (uid.n = (uid.n || 0) + 1).toString(36);
export const deepClone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));

export function rng(seed = 1) { // the same seed always gives the same numbers
  let a = (seed >>> 0) || 1;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f(); f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f()); f.pick = l => l[Math.floor(f() * l.length)];
  return f;
}

// Smooth value noise, optionally repeating every `period` cells so textures tile.
export function noise2(seed = 1, period = 0) {
  const r = rng(seed), N = 256, p = new Float32Array(N * N); for (let i = 0; i < p.length; i++) p[i] = r();
  const wrap = (v, m) => ((v % m) + m) % m, m = period || N;
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
    const x0 = wrap(xi, m), x1 = wrap(xi + 1, m), y0 = wrap(yi, m) * N, y1 = wrap(yi + 1, m) * N;
    return lerp(lerp(p[y0 + x0], p[y0 + x1], u), lerp(p[y1 + x0], p[y1 + x1], u), v);
  };
}
export function fbm(seed, oct = 4, period = 0) {
  const n = Array.from({ length: oct }, (_, i) => noise2(seed + i * 17, period ? period << i : 0));
  return (x, y) => { let s = 0, a = .5, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n[i](x * f, y * f); t += a; a *= .5; f *= 2; } return s / t; };
}

// Number arrays travel inside the project file as base64 text.
export function packBytes(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
export function unpackBytes(str) { const b = atob(str), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
export const packF32 = a => packBytes(new Uint8Array(Float32Array.from(a).buffer));
export const unpackF32 = s => s ? new Float32Array(unpackBytes(s).buffer) : new Float32Array(0);
export function packHeights(f32) { const i16 = new Int16Array(f32.length); for (let i = 0; i < f32.length; i++) i16[i] = clamp(Math.round(f32[i] * 100), -32000, 32000); return packBytes(new Uint8Array(i16.buffer)); }
export function unpackHeights(str, count) {
  const out = new Float32Array(count); if (!str) return out;
  const i16 = new Int16Array(unpackBytes(str).buffer); for (let i = 0; i < Math.min(count, i16.length); i++) out[i] = i16[i] / 100; return out;
}

// produce(tree, draft => { draft.a.b = 1 }) returns a new tree and leaves the old one alone; unchanged branches are shared.
// The studio's undo list is simply a list of such trees.
export function produce(base, fn) {
  const TARGET = Symbol('t'), drafts = new Map();
  const plain = v => v && typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
  function draft(src, parent, key) {
    const st = { src, copy: null, parent, key, touched: false };
    const touch = () => { if (!st.touched) { st.touched = true; st.copy = Array.isArray(src) ? src.slice() : { ...src }; for (let p = st.parent; p; p = p.st.parent) p.touch(); } };
    const kids = new Map();
    const cur = () => st.copy || src;
    const proxy = new Proxy(Array.isArray(src) ? [] : {}, {
      get(_, k) {
        if (k === TARGET) return st;
        const v = cur()[k];
        if (typeof k === 'symbol' || !plain(v)) return v;
        if (kids.has(v)) return kids.get(v);
        const d = draft(v, { st, touch }, k); kids.set(v, d); return d;
      },
      set(_, k, v) { if (k !== 'length' && k in cur() && Object.is(cur()[k], v)) return true; touch(); if (k === 'length') st.copy.length = v; else st.copy[k] = v; return true; },
      deleteProperty(_, k) { if (k in cur()) { touch(); delete st.copy[k]; } return true; },
      has: (_, k) => k in cur(),
      ownKeys: () => Reflect.ownKeys(cur()),
      getOwnPropertyDescriptor: (_, k) => { const d = Object.getOwnPropertyDescriptor(cur(), k); if (d && !(Array.isArray(src) && k === 'length')) d.configurable = true; return d; },
      getPrototypeOf: () => Object.getPrototypeOf(src),
    });
    st.kids = kids; drafts.set(proxy, st); return proxy;
  }
  const seen = new Map();
  const finish = v => {
    if (!plain(v)) return v;
    const st = drafts.get(v);
    if (!st) { // a new plain value put in by fn: it may hold drafts inside
      for (const k of Object.keys(v)) { const f = finish(v[k]); if (f !== v[k]) v[k] = f; } return v;
    }
    if (!st.touched) return st.src;
    if (seen.has(st)) return seen.get(st);
    seen.set(st, st.copy);
    const old = new Set(Object.values(st.src));
    for (const k of Object.keys(st.copy)) {
      const c = st.copy[k]; if (!plain(c)) continue;
      const kid = drafts.has(c) ? c : st.kids.get(c);
      if (!kid && old.has(c)) continue; // never looked at, so it cannot have changed
      const f = finish(kid || c);
      if (f !== c) st.copy[k] = f;
    }
    return st.copy;
  };
  const root = draft(base, null, null);
  fn(root);
  return finish(root);
}

export class Emitter {
  constructor() { this.m = new Map(); }
  on(k, f) { if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push(f); return () => { const l = this.m.get(k), i = l.indexOf(f); if (i >= 0) l.splice(i, 1); }; }
  emit(k, ...a) { const l = this.m.get(k); if (l) for (const f of l.slice()) f(...a); }
}
export const fmtTime = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); return m + ':' + (s % 60).toFixed(1).padStart(4, '0'); };
export const hexNum = c => typeof c === 'number' ? c : parseInt(String(c || '#ffffff').replace('#', '').slice(0, 6), 16) || 0;
