// The ground: a grid of heights with four painted layers, shaped to fit the roads that run over it.
import * as THREE from 'three';
import { clamp, clamp01, lerp, smooth, unpackHeights, unpackBytes, packBytes, packHeights, fbm } from './util.js';
import { groundDetail, GROUND_LOOKS } from './textures.js';

export const PAINT = 256; // the paint map is PAINT x PAINT, one byte per layer
export const defaultLayers = () => [{ look: 'grass', color: '#5f9a3c' }, { look: 'dirt', color: '#8a6a48' }, { look: 'sand', color: '#dcc08a' }, { look: 'rock', color: '#8d8a84' }];

export class Terrain {
  constructor(def) { this.res = def.res || 129; this.size = def.size || 240; this.def = def; this.base = unpackHeights(def.heights, this.res * this.res); this.h = this.base.slice(); this.paint = def.paint ? unpackBytes(def.paint) : blankPaint(); }
  get cell() { return this.size / (this.res - 1); }
  // height at a world position, on the same triangles that are drawn
  at(x, z, arr = this.h) {
    const n = this.res - 1, u = clamp((x / this.size + .5) * n, 0, n - 1e-4), v = clamp((z / this.size + .5) * n, 0, n - 1e-4), i = u | 0, j = v | 0, fx = u - i, fz = v - j, r = this.res;
    const a = arr[j * r + i], b = arr[j * r + i + 1], c = arr[(j + 1) * r + i], d = arr[(j + 1) * r + i + 1];
    return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }
  baseAt(x, z) { return this.at(x, z, this.base); }
  normal(x, z, out = new THREE.Vector3()) { const e = this.cell * .6; return out.set(this.at(x - e, z) - this.at(x + e, z), 2 * e, this.at(x, z - e) - this.at(x, z + e)).normalize(); }
  // push the ground under (or up to) each road so the road never floats or sinks
  conform(paths) {
    const { res, size, cell } = this, h = this.h; h.set(this.base); const best = this._best || (this._best = new Float32Array(res * res)); best.fill(1e9);
    const hit = this._hit || (this._hit = new Float32Array(res * res)), half = this._half || (this._half = new Float32Array(res * res)), sh = this._sh || (this._sh = new Float32Array(res * res));
    for (const p of paths) {
      if (p.def.flatten === false) continue; const S = p.samples, shoulder = p.def.shoulder ?? 12, n = S.length - (p.closed ? 0 : 1);
      for (let k = 0; k < n; k++) {
        const a = S[k], b = S[(k + 1) % S.length], w = Math.max(a.w, b.w) / 2 + cell * 1.5 + 1.2, R = w + shoulder;
        const x0 = Math.max(0, Math.floor(((Math.min(a.x, b.x) - R) / size + .5) * (res - 1))), x1 = Math.min(res - 1, Math.ceil(((Math.max(a.x, b.x) + R) / size + .5) * (res - 1)));
        const z0 = Math.max(0, Math.floor(((Math.min(a.z, b.z) - R) / size + .5) * (res - 1))), z1 = Math.min(res - 1, Math.ceil(((Math.max(a.z, b.z) + R) / size + .5) * (res - 1)));
        const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1;
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
          const x = (i / (res - 1) - .5) * size, z = (j / (res - 1) - .5) * size, t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / L), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz), q = j * res + i;
          if (d < R && d - w < best[q]) { best[q] = d - w; half[q] = w; sh[q] = shoulder; const side = (x - px) * a.nx + (z - pz) * a.nz, bank = lerp(a.bank, b.bank, t); hit[q] = lerp(a.y, b.y, t) + clamp(side, -w, w) * Math.tan(bank) - .14; }
        }
      }
    }
    for (let q = 0; q < h.length; q++) if (best[q] < 1e8) h[q] = lerp(hit[q], this.base[q], smooth(best[q] / Math.max(.01, sh[q])));
  }
  build() {
    const { res, size } = this, g = new THREE.BufferGeometry(), n = res * res, pos = new Float32Array(n * 3), idx = new (n > 65535 ? Uint32Array : Uint16Array)((res - 1) * (res - 1) * 6);
    for (let j = 0, k = 0; j < res; j++) for (let i = 0; i < res; i++, k += 3) { pos[k] = (i / (res - 1) - .5) * size; pos[k + 2] = (j / (res - 1) - .5) * size; }
    for (let j = 0, k = 0; j < res - 1; j++) for (let i = 0; i < res - 1; i++) { const a = j * res + i, b = a + 1, c = a + res, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = b; idx[k++] = c; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo = g; this.paintTex = new THREE.DataTexture(this.paint, PAINT, PAINT, THREE.RGBAFormat); this.paintTex.magFilter = this.paintTex.minFilter = THREE.LinearFilter; this.paintTex.needsUpdate = true;
    this.mat = groundMaterial(this); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.receiveShadow = true; this.mesh.name = '__ground';
    this.group = new THREE.Group(); this.group.name = '__terrain'; this.group.add(this.mesh); this.refresh();
    if (this.def.horizon !== false) this.addHorizon();
    return this.group;
  }
  refresh() {
    const { res, h } = this, p = this.geo.attributes.position, nn = this.geo.attributes.normal, c2 = this.cell * 2;
    for (let q = 0; q < h.length; q++) p.array[q * 3 + 1] = h[q];
    for (let j = 0, q = 0; j < res; j++) for (let i = 0; i < res; i++, q++) {
      const l = h[i ? q - 1 : q], r = h[i < res - 1 ? q + 1 : q], u = h[j ? q - res : q], d = h[j < res - 1 ? q + res : q], x = l - r, z = u - d, L = 1 / Math.hypot(x, c2, z);
      nn.array[q * 3] = x * L; nn.array[q * 3 + 1] = c2 * L; nn.array[q * 3 + 2] = z * L;
    }
    p.needsUpdate = nn.needsUpdate = true; this.geo.computeBoundingSphere(); this.geo.computeBoundingBox();
  }
  addHorizon() { // land beyond the edge, so the world never ends in a hard line
    const { res, size, h } = this, ring = []; for (let i = 0; i < res; i++) ring.push([i, 0]); for (let j = 1; j < res; j++) ring.push([res - 1, j]); for (let i = res - 2; i >= 0; i--) ring.push([i, res - 1]); for (let j = res - 2; j > 0; j--) ring.push([0, j]);
    const avg = ring.reduce((s, [i, j]) => s + h[j * res + i], 0) / ring.length, steps = [0, 12, 40, 110, 320, 1100], n = ring.length, pos = [], idx = [], hill = this.def.hills ?? 0, ns = fbm(9, 3);
    steps.forEach((s, k) => ring.forEach(([i, j]) => { const x = (i / (res - 1) - .5) * size, z = (j / (res - 1) - .5) * size, L = Math.hypot(x, z) || 1, t = smooth(k / 3), y = lerp(h[j * res + i], avg, t); pos.push(x + x / L * s * 1.2, y - (k ? .02 : 0) + (k > 1 ? hill * ns(x * .02 + k * 3, z * .02) * (k - 1) * .55 : 0), z + z / L * s * 1.2); }));
    for (let k = 0; k < steps.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.horizon = new THREE.Mesh(g, this.mat); this.horizon.name = '__horizon'; this.horizon.receiveShadow = false; this.group.add(this.horizon);
  }
  packed() { return { heights: packHeights(this.base), paint: packBytes(this.paint) }; }
  dispose() { this.geo?.dispose(); this.horizon?.geometry.dispose(); this.mat?.dispose(); this.paintTex?.dispose(); }
}
export function blankPaint() { const p = new Uint8Array(PAINT * PAINT * 4); for (let i = 0; i < p.length; i += 4) p[i] = 255; return p; }

function groundMaterial(t) {
  const L = [...(t.def.layers || []), ...defaultLayers()].slice(0, 4), m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .96, metalness: 0 });
  const u = { gPaint: { value: t.paintTex }, gSize: { value: t.size }, gScale: { value: new THREE.Vector4(...L.map(l => 1 / (l.scale || GROUND_LOOKS[l.look]?.scale || 6))) }, gSteep: { value: t.def.steepRock === false ? 9 : t.def.steep ?? .42 } };
  L.forEach((l, i) => { u['gT' + i] = { value: groundDetail(l.look) }; u['gC' + i] = { value: new THREE.Color(l.color || GROUND_LOOKS[l.look]?.color) }; }); t.uniforms = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp; varying vec3 vGn;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvGp = (modelMatrix*vec4(transformed,1.)).xyz; vGn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGp; varying vec3 vGn; uniform sampler2D gPaint,gT0,gT1,gT2,gT3; uniform vec3 gC0,gC1,gC2,gC3; uniform float gSize,gSteep; uniform vec4 gScale;
float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 k=vec2(12.9898,78.233); return mix(mix(fract(sin(dot(i,k))*43758.5),fract(sin(dot(i+vec2(1,0),k))*43758.5),f.x),mix(fract(sin(dot(i+vec2(0,1),k))*43758.5),fract(sin(dot(i+1.,k))*43758.5),f.x),f.y); }
float gd(sampler2D t, float s){ vec2 p=vGp.xz*s; float a=texture2D(t,p).r, b=texture2D(t,p*.27+.37).r; return a*.68+b*.32; }`)
      .replace('#include <map_fragment>', `vec4 gp=texture2D(gPaint, vGp.xz/gSize+.5); float rk=smoothstep(gSteep, gSteep+.14, 1.-normalize(vGn).y); gp.rgb*=1.-rk; gp.a=max(gp.a,rk);
vec4 dt=vec4(gd(gT0,gScale.x),gd(gT1,gScale.y),gd(gT2,gScale.z),gd(gT3,gScale.w)); vec4 gw=gp*(dt*.9+.25); gw=pow(gw,vec4(2.2)); gw/=dot(gw,vec4(1.))+1e-5;
float mac=.84+.32*gn(vGp.xz*.035)+.12*(gn(vGp.xz*.21)-.5); vec3 gc=gC0*dt.x*gw.x+gC1*dt.y*gw.y+gC2*dt.z*gw.z+gC3*dt.w*gw.w; diffuseColor.rgb*=gc*1.85*mac;`);
  };
  return m;
}

// Ready-made ground shapes for the World panel.
export const LANDFORMS = { flat: 'Flat', rolling: 'Rolling hills', mountains: 'Mountains', valley: 'Valley', island: 'Island', crater: 'Crater', dunes: 'Dunes', plateau: 'Plateaus', bowl: 'Bowl arena' };
export function landform(kind, res, size, amount = 1, seed = 1) {
  const out = new Float32Array(res * res), n = fbm(seed, 5), m = fbm(seed + 50, 3), S = size / 240;
  for (let j = 0, q = 0; j < res; j++) for (let i = 0; i < res; i++, q++) {
    const u = i / (res - 1) - .5, v = j / (res - 1) - .5, x = u * 5 * S, z = v * 5 * S, r = Math.hypot(u, v) * 2, a = n(x + 9, z + 4); let h = 0;
    if (kind === 'rolling') h = (a - .5) * 26; else if (kind === 'mountains') h = Math.pow(1 - Math.abs(a - .5) * 2, 3) * 60 * smooth((r - .1) / .5) + (a - .5) * 6;
    else if (kind === 'valley') h = smooth((Math.abs(u) - .1) / .32) * 38 * (.6 + a * .8); else if (kind === 'island') h = lerp(9, -14, smooth((r + (a - .5) * .5 - .35) / .55)) + (a - .5) * 9 * (1 - clamp01(r));
    else if (kind === 'crater') h = Math.exp(-Math.pow((r - .62) / .13, 2)) * 24 - (r < .62 ? 4 : 0) + (a - .5) * 5; else if (kind === 'dunes') h = Math.pow(.5 + .5 * Math.sin((x * 1.6 + z * .7 + a * 4) * 2), 2) * 7 + (a - .5) * 6;
    else if (kind === 'plateau') h = smooth((m(x * .9, z * .9) - .5) * 9 + .5) * 14 + (a - .5) * 2; else if (kind === 'bowl') h = smooth((r - .45) / .4) * 22 + (a - .5) * 2 * r;
    out[q] = h * amount;
  }
  return out;
}
