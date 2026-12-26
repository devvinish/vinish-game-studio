// Particles, effect sheets, bullets' light trails, skid marks and floating numbers.
import * as THREE from 'three';
import { softDot } from './textures.js';
import { clamp01, lerp } from './util.js';

class Dots { // one draw call for every particle of a kind
  constructor(scene, max, add) {
    this.max = max; this.n = 0; this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max); this.d = Array.from({ length: max }, () => ({}));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 1)); this.g = g; this.u = { map: { value: softDot() }, vh: { value: 700 } };
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: 'attribute vec4 col; attribute float sz; uniform float vh; varying vec4 vC; void main(){ vC=col; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(sz*vh*projectionMatrix[1][1]*.5/(projectionMatrix[2][3]<-.5?max(-m.z,.1):1.),1.,220.); }', fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ gl_FragColor=vec4(vC.rgb,vC.a*texture2D(map,gl_PointCoord).a); }' })); this.o.frustumCulled = false; this.o.renderOrder = 4; scene.add(this.o);
  }
  add(q) { const i = this.n < this.max ? this.n++ : Math.random() * this.max | 0; Object.assign(this.d[i], q); this.d[i].t = 0; }
  update(dt, vh) {
    this.u.vh.value = vh; for (let i = 0; i < this.n; i++) { const d = this.d[i]; d.t += dt; if (d.t >= d.life) { this.n--; const t = this.d[i]; this.d[i] = this.d[this.n]; this.d[this.n] = t; i--; continue; } const k = d.t / d.life, dr = Math.exp(-d.drag * dt); d.vx *= dr; d.vz *= dr; d.vy = d.vy * dr - d.g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.floor != null && d.y < d.floor) { d.y = d.floor; d.vy *= -.4; d.vx *= .6; d.vz *= .6; } const j = i * 3, c = i * 4; this.p[j] = d.x; this.p[j + 1] = d.y; this.p[j + 2] = d.z; this.c[c] = lerp(d.r, d.r2, k); this.c[c + 1] = lerp(d.gr, d.gr2, k); this.c[c + 2] = lerp(d.b, d.b2, k); this.c[c + 3] = d.a * Math.min(1, k * 8) * (1 - k * k); this.s[i] = lerp(d.s0, d.s1, k); }
    this.g.setDrawRange(0, this.n); for (const a of ['position', 'col', 'sz']) this.g.attributes[a].needsUpdate = true;
  }
}
const C = new THREE.Color(), C2 = new THREE.Color(), V = new THREE.Vector3(), W = new THREE.Vector3();
// bursts made from plain dots: count, speed, up, life, size from/to, colours, gravity, drag, glowing
export const BURSTS = {
  sparks: [16, 7, 3, .45, .13, .02, '#fff2b0', '#ff8a2a', 14, 1, 1], dust: [9, 1.6, 1.1, .8, .5, 1.5, '#cbb894', '#cbb894', -.3, 2, 0], smoke: [10, 1.4, 1.8, 1.1, .5, 1.8, '#8c8c8c', '#4a4a4a', -.8, 1.6, 0], coin: [12, 3.4, 2.6, .5, .16, .03, '#fff6c2', '#ffc02e', 4, 2, 1],
  hit: [10, 5, 2, .28, .22, .04, '#ffffff', '#ffb347', 6, 2, 1], blood: [10, 4, 2.4, .5, .16, .06, '#7ee05a', '#3c8f2a', 14, 1, 0], explosion: [46, 11, 5, .7, .8, 1.6, '#fff0b8', '#ff5a1c', 3, 3, 1], magic: [20, 4, 3, .7, .18, .03, '#c9b0ff', '#6a5cff', -1, 2, 1], heal: [16, 1.4, 3, .9, .2, .04, '#c4ffcf', '#3ddc84', -1.5, 1, 1],
  splash: [20, 4, 6, .6, .18, .1, '#e8f7ff', '#8cc8ea', 16, .6, 0], confetti: [60, 7, 9, 2.2, .17, .14, '#ff5d8f', '#ffd23f', 7, 1.4, 0], snow: [12, 2, 2, .7, .22, .3, '#ffffff', '#dbe8f5', 6, 2, 0], leaves: [12, 3, 3, 1, .2, .16, '#7fbf4a', '#4b7a2a', 4, 2, 0], ring: [26, 7, .2, .4, .22, .05, '#ffffff', '#8fd0ff', 0, 3, 1],
};
export class FX {
  constructor(scene, assets) { this.scene = scene; this.assets = assets; this.soft = new Dots(scene, 1400, false); this.glow = new Dots(scene, 1600, true); this.sheets = []; this.traces = []; this.floats = []; this.lights = []; this.skids = []; this.quality = 1; }
  dot(x, y, z, vx, vy, vz, life, s0, s1, c1, c2, { g = 0, drag = 1, a = 1, glow = false, floor = null } = {}) { C.set(c1); C2.set(c2 || c1); (glow ? this.glow : this.soft).add({ x, y, z, vx, vy, vz, life, s0, s1, r: C.r, gr: C.g, b: C.b, r2: C2.r, gr2: C2.g, b2: C2.b, g, drag, a, floor }); }
  burst(name, p, { size = 1, color, color2, count = 1, dir } = {}) {
    const b = BURSTS[name] || BURSTS.hit, n = Math.max(1, Math.round(b[0] * count * this.quality)), conf = name === 'confetti', pal = ['#ff5d8f', '#ffd23f', '#3ddc97', '#4cc3ff', '#b388ff'];
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = name === 'ring' ? 0 : Math.random() * 1.2 - .3, sp = b[1] * (name === 'ring' ? 1 : .35 + Math.random() * .75) * size, c = conf ? pal[i % 5] : color || b[6]; this.dot(p.x, p.y, p.z, Math.cos(a) * sp + (dir?.x || 0) * sp, this.side ? Math.sin(a) * sp * .8 + b[2] * size * .5 : u * sp * .6 + b[2] * size * Math.random(), this.side ? 0 : Math.sin(a) * sp + (dir?.z || 0) * sp, b[3] * (.6 + Math.random() * .6), b[4] * size, b[5] * size, c, conf ? c : color2 || color || b[7], { g: b[8], drag: b[9], glow: !!b[10], a: b[10] ? 1 : .85 }); }
  }
  // play an effect sheet from the library as a picture that faces the camera
  sheet(key, p, { size = 2, loop = false, follow = null, flat = false, tint, life, speed = 1, offset } = {}) {
    const f = this.assets.done.get(key); if (!f) { this.assets.vfx(key).catch(() => {}); return null; }
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: f.tex }, fr: { value: 0 }, grid: { value: new THREE.Vector2(f.cols, f.rows) }, tint: { value: new THREE.Color(tint || '#ffffff') }, op: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: f.add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D map; uniform float fr,op; uniform vec2 grid; uniform vec3 tint; varying vec2 vU; vec4 cell(float f){ f=floor(f); vec2 c=vec2(mod(f,grid.x),floor(f/grid.x)); return texture2D(map,vec2((c.x+clamp(vU.x,.004,.996))/grid.x,1.-(c.y+1.-clamp(vU.y,.004,.996))/grid.y)); } void main(){ vec4 c=cell(fr); c.rgb*=tint; c.a*=op; if(c.a<.004) discard; gl_FragColor=c; }' });
    const o = new THREE.Mesh(FX.quad || (FX.quad = new THREE.PlaneGeometry(1, 1)), m); o.scale.setScalar(size); o.position.copy(p); o.renderOrder = 6; if (flat) o.rotation.x = -Math.PI / 2; this.scene.add(o); const s = { o, m, f, t: 0, loop: loop || (f.loop && !life && !follow ? false : loop), follow, flat, life, speed, offset: offset ? new THREE.Vector3(...offset) : null, dead: false }; if (f.loop && !loop && !life) s.life = Math.min(1.2, f.frames / f.fps); this.sheets.push(s); return s;
  }
  stop(s) { if (s) s.dead = true; }
  // effect by name: "burst:sparks" for dots or a library key "v:pack/id"
  play(name, p, o = {}) { if (!name || name === 'none') return; if (name.startsWith('v:')) this.sheet(name, p, o); else this.burst(name.replace('burst:', ''), p, o); }
  tracer(a, b, color = '#ffe08a', w = .06, life = .09) {
    const g = FX.cyl || (FX.cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2)), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })), L = V.copy(b).sub(a).length() || .01; m.position.copy(a).add(b).multiplyScalar(.5); m.lookAt(b); m.scale.set(w, w, L); this.scene.add(m); this.traces.push({ m, t: 0, life, w });
  }
  flash(p, color = '#ffc070', power = 40, life = .12, range = 12) { let l = this.lights.find(l => l.t >= l.life); if (!l) { if (this.lights.length >= 3) return; l = { o: new THREE.PointLight(color, 0, range, 1.8), t: 1, life: 0 }; this.scene.add(l.o); this.lights.push(l); } l.o.color.set(color); l.o.position.copy(p); l.o.distance = range; l.power = power; l.life = life; l.t = 0; }
  warmLights() { while (this.lights.length < 2) { const o = new THREE.PointLight('#fff', 0, 10, 1.8); this.scene.add(o); this.lights.push({ o, t: 1, life: 0 }); } } // made before play so the first shot does not hitch
  float(text, p, color = '#fff', size = 1) { // small rising text such as +10
    let f = this.floats.find(f => f.t >= 1); if (!f) { if (this.floats.length > 24) return; const c = document.createElement('canvas'); c.width = 256; c.height = 80; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; f = { c, tex: t, o: new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })) }; f.o.renderOrder = 9; this.scene.add(f.o); this.floats.push(f); }
    const g = f.c.getContext('2d'); g.clearRect(0, 0, 256, 80); g.font = '800 54px "Avenir Next","Segoe UI",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#10141ccc'; g.strokeText(text, 128, 42, 240); g.fillStyle = color; g.fillText(text, 128, 42, 240); f.tex.needsUpdate = true; f.t = 0; f.x = p.x; f.y = p.y; f.z = p.z; f.size = size; f.o.visible = true;
  }
  skidLine(w = .26, color = '#141414') { // a growing dark ribbon behind a tyre
    const N = 160, p = new Float32Array(N * 6), a = new Float32Array(N * 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('al', new THREE.BufferAttribute(a, 1)); const idx = []; for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'attribute float al; varying float vA; void main(){ vA=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float vA; void main(){ gl_FragColor=vec4(c,vA*.55); }' })); m.frustumCulled = false; m.renderOrder = 1; this.scene.add(m);
    const s = { n: 0, on: false, add(x, y, z, nx, nz, al) { if (this.lx != null && Math.hypot(x - this.lx, z - this.lz) < .35 && al > 0) return; this.lx = x; this.lz = z; p.copyWithin(6, 0, (N - 1) * 6); a.copyWithin(2, 0, (N - 1) * 2); p[0] = x - nx * w / 2; p[1] = y + .03; p[2] = z - nz * w / 2; p[3] = x + nx * w / 2; p[4] = y + .03; p[5] = z + nz * w / 2; a[0] = a[1] = al; this.n = Math.min(N, this.n + 1); g.setDrawRange(0, Math.max(0, this.n - 1) * 6); g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true; } }; g.setDrawRange(0, 0); return s;
  }
  update(dt, cam, vh) {
    this.soft.update(dt, vh); this.glow.update(dt, vh);
    for (let i = this.sheets.length - 1; i >= 0; i--) { const s = this.sheets[i], f = s.f; s.t += dt * s.speed; let fr = s.t * f.fps; const end = s.life ? s.t >= s.life : !s.loop && fr >= f.frames; if (s.dead || end || (s.follow && s.follow.dead)) { this.scene.remove(s.o); s.m.dispose(); this.sheets.splice(i, 1); continue; } s.m.uniforms.fr.value = f.loop || s.loop ? fr % f.frames : Math.min(f.frames - 1, fr); if (s.life) s.m.uniforms.op.value = clamp01((s.life - s.t) / .25); if (s.follow) { s.o.position.copy(s.follow.root ? s.follow.root.position : s.follow.position); if (s.offset) s.o.position.add(s.offset); } if (!s.flat) s.o.quaternion.copy(cam.quaternion); }
    for (let i = this.traces.length - 1; i >= 0; i--) { const t = this.traces[i]; t.t += dt; const k = 1 - t.t / t.life; if (k <= 0) { this.scene.remove(t.m); t.m.material.dispose(); this.traces.splice(i, 1); } else { t.m.material.opacity = k; t.m.scale.x = t.m.scale.y = t.w * k; } }
    for (const l of this.lights) { l.t += dt; l.o.intensity = l.t < l.life ? l.power * (1 - l.t / l.life) : 0; }
    for (const f of this.floats) { if (f.t >= 1) continue; f.t += dt * 1.15; if (f.t >= 1) { f.o.visible = false; continue; } const k = f.t, s = f.size * (k < .15 ? k / .15 : 1) * 1.5; const q = this.unit || 1; this.top ? f.o.position.set(f.x, 5, f.z - (1 + k * 1.5) * q) : f.o.position.set(f.x, f.y + k * 1.5 * q, f.z); f.o.scale.set(s * q, s * q * .3125, 1); f.o.material.opacity = 1 - clamp01((k - .6) / .4); }
  }
}
