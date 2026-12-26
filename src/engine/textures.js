// Every ground and road texture is painted here by code, so the studio needs no picture files for them.
import * as THREE from 'three';
import { fbm, rng, clamp, clamp01 } from './util.js';

const cache = new Map();
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function fromPixels(size, fn) {
  const c = canvas(size), g = c.getContext('2d'), d = g.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) { const v = fn(x / size, y / size); const l = clamp(v, 0, 1) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = l; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
export function toTexture(c, repeat = true, srgb = false) {
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// Ground looks: a grey detail picture that is multiplied by the layer's colour.
export const GROUND_LOOKS = {
  grass: { label: 'Grass', color: '#5f9a3c', scale: 6 }, meadow: { label: 'Lush meadow', color: '#6fb046', scale: 9 }, dirt: { label: 'Dirt', color: '#8a6a48', scale: 6 },
  sand: { label: 'Sand', color: '#dcc08a', scale: 8 }, rock: { label: 'Rock', color: '#8d8a84', scale: 10 }, snow: { label: 'Snow', color: '#eef3f8', scale: 9 },
  gravel: { label: 'Gravel', color: '#9a948a', scale: 4 }, asphalt: { label: 'Asphalt', color: '#4b4e54', scale: 5 }, tiles: { label: 'Stone tiles', color: '#a9a59b', scale: 6 },
  planks: { label: 'Wooden planks', color: '#9c7148', scale: 4 }, metal: { label: 'Metal plates', color: '#7d8791', scale: 6 }, cracked: { label: 'Cracked earth', color: '#b98a5c', scale: 8 },
  lava: { label: 'Dark lava rock', color: '#4a3a38', scale: 8 }, grid: { label: 'Grid lines', color: '#8fa0b5', scale: 8 }, plain: { label: 'Plain colour', color: '#7fa8c9', scale: 6 },
};
const S = 256;
const DRAW = {
  grass() {
    const n = fbm(3, 4, 6), c = fromPixels(S, (u, v) => .52 + (n(u * 6, v * 6) - .5) * .5), g = c.getContext('2d'), r = rng(5);
    for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, l = 4 + r() * 9, a = -Math.PI / 2 + (r() - .5) * 1.1, s = r() < .5 ? 255 : 0; g.strokeStyle = `rgba(${s},${s},${s},${.05 + r() * .16})`; g.lineWidth = .8 + r(); for (const ox of [0, S, -S]) for (const oy of [0, S]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
    return c;
  },
  meadow() {
    const c = DRAW.grass(), g = c.getContext('2d'), r = rng(8);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${.35 + r() * .5})`; g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 1.4, 0, 7); g.fill(); } return c;
  },
  dirt() { const n = fbm(11, 5, 5), p = fbm(12, 2, 24); return fromPixels(S, (u, v) => .52 + (n(u * 5, v * 5) - .5) * .75 + (p(u * 24, v * 24) > .72 ? .12 : 0)); },
  sand() { const n = fbm(21, 4, 4), m = fbm(22, 2, 40); return fromPixels(S, (u, v) => .58 + Math.sin((v * 12 + n(u * 4, v * 4) * 2.2) * 6.283) * .045 + (m(u * 40, v * 40) - .5) * .16); },
  rock() { const n = fbm(31, 5, 4), m = fbm(32, 4, 6); return fromPixels(S, (u, v) => { const r = Math.abs(n(u * 4, v * 4) - .5) * 2; return .3 + Math.pow(r, .5) * .42 + (m(u * 6, v * 6) - .5) * .5; }); },
  snow() { const n = fbm(41, 4, 4), m = fbm(42, 1, 90); return fromPixels(S, (u, v) => .74 + (n(u * 4, v * 4) - .5) * .28 + (m(u * 90, v * 90) > .9 ? .2 : 0)); },
  gravel() { const c = canvas(S), g = c.getContext('2d'), r = rng(9); g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, q = 1.5 + r() * 4, l = 70 + r() * 150 | 0; for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { if (x + ox < -8 || x + ox > S + 8 || y + oy < -8 || y + oy > S + 8) continue; g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.ellipse(x + ox, y + oy, q, q * .75, i, 0, 7); g.fill(); } } return c; },
  asphalt() { const n = fbm(51, 3, 5), m = rng(52); return fromPixels(S, (u, v) => .5 + (n(u * 5, v * 5) - .5) * .24 + (m() - .5) * .3); },
  tiles() { const n = fbm(61, 4, 6), r = rng(4), t = Array.from({ length: 16 }, () => r() * .2); return fromPixels(S, (u, v) => { const x = u * 4, y = v * 4, fx = x % 1, fy = y % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy); return (e < .035 ? .22 : .5 + t[(x | 0) + (y | 0) * 4]) + (n(u * 6, v * 6) - .5) * .3; }); },
  planks() { const n = fbm(71, 4, 4), r = rng(6), t = Array.from({ length: 8 }, () => r() * .24); return fromPixels(S, (u, v) => { const x = u * 6, k = x | 0, fx = x % 1, e = Math.min(fx, 1 - fx), cut = Math.abs(((v + k * .37) % 1) - .5) < .006; return (e < .03 || cut ? .2 : .44 + t[k]) + Math.sin(n(u * 20 % 4, v * 2) * 26) * .05 + (n(u * 4, v * 4) - .5) * .16; }); },
  metal() { const n = fbm(81, 3, 8); return fromPixels(S, (u, v) => { const x = u * 2 % 1, y = v * 2 % 1, e = Math.min(x, 1 - x, y, 1 - y); const bolt = Math.hypot(Math.min(x, 1 - x) - .08, Math.min(y, 1 - y) - .08) < .022; return e < .012 ? .18 : bolt ? .8 : .55 + (e < .03 ? .1 : 0) + (n(u * 8, v * 8) - .5) * .14; }); },
  cracked() { const r = rng(14), P = Array.from({ length: 34 }, () => [r(), r()]), n = fbm(91, 4, 5); return fromPixels(S, (u, v) => { let a = 9, b = 9; for (const [x, y] of P) { let dx = Math.abs(u - x), dy = Math.abs(v - y); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return (b - a < .011 ? .2 : .58) + (n(u * 5, v * 5) - .5) * .34; }); },
  lava() { const n = fbm(101, 5, 4); return fromPixels(S, (u, v) => .25 + Math.pow(Math.abs(n(u * 4, v * 4) - .5) * 2, .6) * .7); },
  grid() { return fromPixels(S, (u, v) => { const a = Math.min(u, 1 - u, v, 1 - v), x = u * 4 % 1, y = v * 4 % 1, b = Math.min(x, 1 - x, y, 1 - y); return a < .008 ? .95 : b < .012 ? .62 : .46; }); },
  plain() { return fromPixels(32, () => .55); },
};
export function groundDetail(look) { const k = DRAW[look] ? look : 'grass'; if (!cache.has(k)) cache.set(k, toTexture(DRAW[k]())); return cache.get(k); }
export function lookSwatch(look, color, px = 48) { // small preview for the studio
  const c = canvas(px), g = c.getContext('2d'), src = DRAW[look] ? groundDetail(look).image : null;
  if (src) g.drawImage(src, 0, 0, src.width, src.height, 0, 0, px, px); g.globalCompositeOperation = 'multiply'; g.fillStyle = color || GROUND_LOOKS[look]?.color || '#888'; g.fillRect(0, 0, px, px); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .25; g.fillRect(0, 0, px, px); return c;
}

// Road looks. u runs across the road, v along it (one picture = 12 m).
export const ROAD_LOOKS = { asphalt: 'Race asphalt', street: 'Street', dirt: 'Dirt track', cobble: 'Cobblestone', neon: 'Neon', snow: 'Packed snow', wood: 'Wooden deck', sand: 'Sand track', path: 'Garden path' };
export function roadTexture(look, color) {
  const k = 'road-' + look + (color || ''); if (cache.has(k)) return cache.get(k);
  const W = 512, H = 512, c = canvas(W, H), g = c.getContext('2d'), r = rng(77);
  const base = { asphalt: '#3d4046', street: '#4a4c50', dirt: '#8b6846', cobble: '#8c867c', neon: '#141428', snow: '#dfe8f0', wood: '#93683f', sand: '#cda96e', path: '#b9a27c' }[look] || '#444';
  g.fillStyle = color || base; g.fillRect(0, 0, W, H);
  const speck = (n, a, max = 2) => { for (let i = 0; i < n; i++) { const s = r() < .5 ? 0 : 255; g.fillStyle = `rgba(${s},${s},${s},${r() * a})`; const q = .6 + r() * max; g.fillRect(r() * W, r() * H, q, q); } };
  const vline = (x, w, col, dash) => { g.fillStyle = col; if (!dash) g.fillRect(x - w / 2, 0, w, H); else for (let y = 0; y < H; y += dash * 2) g.fillRect(x - w / 2, y, w, dash); };
  if (look === 'asphalt') { speck(16000, .13); for (const x of [.3, .7]) { const gr = g.createLinearGradient((x - .12) * W, 0, (x + .12) * W, 0); gr.addColorStop(0, '#0000'); gr.addColorStop(.5, '#0000002e'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.fillRect((x - .12) * W, 0, .24 * W, H); } vline(12, 9, '#f3f3f0'); vline(W - 12, 9, '#f3f3f0'); }
  else if (look === 'street') { speck(14000, .12); vline(14, 7, '#e8e8e2'); vline(W - 14, 7, '#e8e8e2'); vline(W / 2, 8, '#f2c23c', 128); }
  else if (look === 'neon') { speck(3000, .08); const glow = (x, col) => { g.shadowColor = col; g.shadowBlur = 24; vline(x, 9, col); vline(x, 5, '#fff'); g.shadowBlur = 0; }; glow(16, '#25e6ff'); glow(W - 16, '#ff3db8'); g.shadowColor = '#7a5cff'; g.shadowBlur = 14; vline(W / 2, 6, '#8f7bff', 64); g.shadowBlur = 0; g.fillStyle = '#5b52c433'; for (let y = 0; y < H; y += 64) g.fillRect(0, y, W, 2); }
  else if (look === 'cobble') { for (let y = 0; y < 16; y++) for (let x = -1; x < 12; x++) { const l = 105 + r() * 70 | 0; g.fillStyle = `rgb(${l + 6},${l},${l - 8})`; g.beginPath(); g.roundRect(x * 44 + (y % 2) * 22 + 2, y * 32 + 2, 40, 28, 9); g.fill(); } speck(5000, .1); }
  else if (look === 'wood') { for (let y = 0; y < 16; y++) { const l = r() * 26 - 13; g.fillStyle = `rgb(${147 + l},${104 + l},${63 + l})`; g.fillRect(0, y * 32, W, 30); g.fillStyle = '#0005'; g.fillRect(0, y * 32 + 30, W, 2); for (let i = 0; i < 6; i++) { g.fillStyle = '#0001'; g.fillRect(r() * W, y * 32 + r() * 28, 60 + r() * 180, 1); } g.fillStyle = '#2225'; g.fillRect(14, y * 32 + 12, 5, 5); g.fillRect(W - 19, y * 32 + 12, 5, 5); } }
  else { speck(9000, .13, 3); if (look !== 'path') for (const x of [.3, .7]) { const gr = g.createLinearGradient((x - .1) * W, 0, (x + .1) * W, 0); gr.addColorStop(0, '#0000'); gr.addColorStop(.5, look === 'snow' ? '#5a7ea833' : '#3a220b44'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.fillRect((x - .1) * W, 0, .2 * W, H); } }
  const t = toTexture(c, true, true); t.anisotropy = 16; cache.set(k, t); return t;
}
export function kerbTexture(a = '#d8342c', b = '#f4f4f0') { const k = 'kerb' + a + b; if (cache.has(k)) return cache.get(k); const c = canvas(8, 64), g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 8, 32); g.fillStyle = b; g.fillRect(0, 32, 8, 32); const t = toTexture(c, true, true); cache.set(k, t); return t; }
export function chequerTexture() { const k = 'chequer'; if (cache.has(k)) return cache.get(k); const c = canvas(256, 64), g = c.getContext('2d'); for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#141414' : '#f4f4f0'; g.fillRect(x * 16, y * 16, 16, 16); } const t = toTexture(c, false, true); cache.set(k, t); return t; }
export function wallTexture(kind) {
  const k = 'wall-' + kind; if (cache.has(k)) return cache.get(k);
  const c = canvas(256, 64), g = c.getContext('2d'), r = rng(3);
  if (kind === 'concrete') { g.fillStyle = '#c4c2bc'; g.fillRect(0, 0, 256, 64); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${r() * .1})`; g.fillRect(r() * 256, r() * 64, 2, 2); } g.fillStyle = '#c8332d'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 4, 32, 14); g.fillStyle = '#f4f4f0'; for (let x = 32; x < 256; x += 64) g.fillRect(x, 4, 32, 14); g.fillStyle = '#0003'; g.fillRect(0, 0, 2, 64); }
  else if (kind === 'rail') { const gr = g.createLinearGradient(0, 0, 0, 64); for (const [p, q] of [[0, '#8d949b'], [.2, '#eef1f3'], [.42, '#7e868e'], [.58, '#7e868e'], [.8, '#eef1f3'], [1, '#8d949b']]) gr.addColorStop(p, q); g.fillStyle = gr; g.fillRect(0, 0, 256, 64); g.fillStyle = '#555'; for (let x = 0; x < 256; x += 64) { g.fillRect(x, 28, 8, 8); } }
  else if (kind === 'neon') { g.fillStyle = '#1a1a3a'; g.fillRect(0, 0, 256, 64); g.shadowColor = '#25e6ff'; g.shadowBlur = 16; g.fillStyle = '#9ff6ff'; g.fillRect(0, 12, 256, 5); g.shadowColor = '#ff3db8'; g.fillStyle = '#ff9fdf'; g.fillRect(0, 46, 256, 5); }
  else if (kind === 'tyres') { g.fillStyle = '#1c1c1e'; g.fillRect(0, 0, 256, 64); for (let x = 0; x < 256; x += 32) for (let y = 0; y < 64; y += 16) { g.fillStyle = (x / 32 % 4 < 2) ? '#e9e9e4' : '#c8332d'; g.beginPath(); g.roundRect(x + 2, y + 2, 28, 12, 6); g.fill(); g.fillStyle = '#0004'; g.fillRect(x + 2, y + 10, 28, 4); } }
  else if (kind === 'wood') { for (let x = 0; x < 256; x += 32) { const l = r() * 30; g.fillStyle = `rgb(${140 + l},${98 + l},${58 + l})`; g.fillRect(x, 0, 30, 64); g.fillStyle = '#0006'; g.fillRect(x + 30, 0, 2, 64); } g.fillStyle = '#6b4526'; g.fillRect(0, 12, 256, 8); g.fillRect(0, 44, 256, 8); }
  else { g.fillStyle = '#cfd6cf'; g.fillRect(0, 0, 256, 64); }
  const t = toTexture(c, true, true); cache.set(k, t); return t;
}
export function softDot() { const k = 'dot'; if (cache.has(k)) return cache.get(k); const c = canvas(64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, '#ffffffb0'); gr.addColorStop(1, '#fff0'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = toTexture(c, false); cache.set(k, t); return t; }
export const SHAPE_LOOKS = { plain: 'Plain', chevron: 'Speed arrows', ...Object.fromEntries(Object.entries(GROUND_LOOKS).filter(([k]) => k !== 'plain').map(([k, v]) => [k, v.label])) };
