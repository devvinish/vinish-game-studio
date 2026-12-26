// The part of the game loop that only 2D levels need: layers, tile maps, who is under the pointer, solid shapes for pictures.
import * as THREE from 'three';
import { RAPIER, G } from './physics.js';
import { Sheet, Pic, TileMap, layersOf, orderOf, sortTop, setOrder, FLIPX } from './flat.js';
import { clamp } from './util.js';
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
export const TWO_D = {
  startFlat() { // before the things are made
    const L = this.level; this.maps = []; this.layerG = new Map(); for (const l of layersOf(L)) { const o = new THREE.Group(); o.visible = !l.hidden; o.userData.par = l.parallax ?? 1; this.scene.add(o); this.layerG.set(l.id, o); this.layerG.set('name:' + l.name, o); } this.half = null; this.fx.side = this.side; this.fx.top = !this.side; if (!this.side) this.phys.addBox({ x: 0, y: -.5, z: 0, hx: 5000, hy: .5, hz: 5000 }, { ground: true }, G.GROUND);
  },
  findBounds() { // how far the camera may look
    const b = this.level.bounds; if (b) { this.bounds = b; return; } let r = null; for (const e of this.maps) { if (e.def.free) continue; const q = e.map.g.bounds(); if (!q) continue; const y = this.side ? e.pos.y : -e.pos.z, m = [q[0] + e.pos.x, q[1] + y, q[2] + e.pos.x, q[3] + y]; r = r ? [Math.min(r[0], m[0]), Math.min(r[1], m[1]), Math.max(r[2], m[2]), Math.max(r[3], m[3])] : m; } if (r && this.side) r[3] += 6; this.bounds = r;
    if (this.side && r) { const h = (r[3] - r[1]) / 2 + 60; for (const [x, s] of [[r[0], -1], [r[2], 1]]) this.phys.addBox({ x: x + s * .5, y: r[1] + h - 20, z: 0, hx: .5, hy: h, hz: 2 }, { wall: true }); } else if (r) { const w = (r[2] - r[0]) / 2, h = (r[3] - r[1]) / 2, x = r[0] + w, y = r[1] + h; for (const [X, Y, a, b2] of [[r[0] - .5, y, .5, h + 1], [r[2] + .5, y, .5, h + 1], [x, r[1] - .5, w + 1, .5], [x, r[3] + .5, w + 1, .5]]) this.phys.addBox({ x: X, y: 1, z: -Y, hx: a, hy: 2, hz: b2 }, { wall: true }); }
  },
  layerOf(d) { return this.layerG.get(d.layer || 'main') || this.layerG.get('main') || this.scene; },
  showLayer(n, on) { const o = this.layerG?.get('name:' + n) || this.layerG?.get(n); if (o) o.visible = on; },
  flatEnt(e) { // called once for each new thing
    const u = e.inner.userData, d = e.def; e.order = orderOf(this.level, d); if (u.pic) { e.pic = u.pic; } if (u.map) { e.map = u.map; this.maps.push(e); } setOrder(e.inner, e.order); if (e.map) { e.map.order = e.order; for (const m of e.map.parts.values()) m.renderOrder = e.order; } if (d.type === 'light') { e.lamp = this.post.lamp(d, this.side); }
  },
  measureFlat(e) {
    const s = e.scale, d = e.def; let x = 0, y = this.side ? .5 : 0, w = 1, h = 1; if (e.inner.userData.pic) ({ x, y, w, h } = e.inner.userData.pic.box()); else if (d.fill) { w = d.fill.w || 4; h = d.fill.h || 1; y = this.side && d.pivot !== 'middle' ? h / 2 : 0; } else if (d.type === 'text') { const m = e.inner.children[0]; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; w = b.max.x - b.min.x; h = b.max.y - b.min.y; y = h / 2; }
    if (this.side) { e.bc = new THREE.Vector3(x * s.x, y * s.y, 0); e.bh = new THREE.Vector3(w * s.x / 2, h * s.y / 2, .5); e.height = Math.max(.1, e.bc.y + e.bh.y); e.radius = Math.max(.1, Math.min(e.bh.x, e.bh.y)); }
    else { if (e.inner.userData.pic?.s.dirs === 8) { const q = Math.min(h, w * .7); y = y - h / 2 + q / 2; h = q; } e.bc = new THREE.Vector3(x * s.x, .55, -y * s.z); e.bh = new THREE.Vector3(w * s.x / 2, .55, h * s.z / 2); e.height = 1; e.radius = Math.max(.1, Math.min(e.bh.x, e.bh.z)); }
  },
  solidFlat(e) {
    const d = e.def; if (e.map) return this.solidMap(e); let kind = d.phys || 'none'; if (kind === 'none' || !/sprite|draw/.test(d.type)) return; e.oneway = kind === 'oneway'; const h = e.bh, c = e.bc, side = this.side, S = d.shape, moves = kind === 'dynamic' ? 'dynamic' : (d.behaviours || []).some(b => /mover|spin|door|falling|bob|circle|straight|paddle|drag|pointer/.test(b.type)) ? 'kinematic' : 'fixed', hy = side ? h.y : 1, cy = side ? c.y : 1.02, hz = side ? .5 : h.z; let q;
    const pts = d.type === 'draw' && { triangle: [[-.5, 0], [.5, 0], [0, 1]], slope: [[-.5, 0], [.5, 0], [.5, 1]] }[S]; if (pts) { const v = []; for (const [x, y] of pts) for (const k of [-1, 1]) side ? v.push(x * h.x * 2, y * h.y * 2, k * .5) : v.push(x * h.x * 2, 1.02 + k, -(y - .5) * h.z * 2); q = RAPIER.ColliderDesc.convexHull(new Float32Array(v)); }
    else if ((d.hull === 'ball' || d.type === 'draw' && S === 'circle' || d.b === 'ball') && Math.abs(h.x - (side ? h.y : h.z)) < .1 * h.x) q = (side ? RAPIER.ColliderDesc.ball(h.x) : RAPIER.ColliderDesc.cylinder(1, h.x)).setTranslation(c.x, cy, c.z); q ||= RAPIER.ColliderDesc.cuboid(Math.max(.02, h.x), Math.max(.02, hy), Math.max(.02, hz)).setTranslation(c.x, cy, c.z);
    e.body = this.phys.body(moves, e.pos, e.quat); e.moves = moves; if (moves === 'dynamic') { q.setMass(d.mass || clamp(4 * h.x * hz * hy * 60, 2, 4000)).setRestitution(d.bounce ?? .15).setFriction(d.friction ?? .7); e.body.setLinearDamping(side ? .1 : 3); e.body.setAngularDamping(side ? .4 : 3); if (side) { e.body.setEnabledTranslations(true, true, false, true); e.body.setEnabledRotations(false, false, d.turns !== false, true); } else { e.body.setEnabledTranslations(true, false, true, true); e.body.setEnabledRotations(false, d.turns !== false, false, true); } e.actor = true; } else q.setFriction(d.friction ?? .8).setRestitution(d.bounce ?? 0); e.colliders = [this.phys.add(q, e.body, { ent: e }, moves === 'dynamic' ? G.PROP : G.SOLID)];
  },
  solidMap(e) { // the solid squares of a tile map
    this.phys.remove(e); e.remake = false; if (e.def.phys === 'none') return; const { boxes, one, slopes } = e.map.solids(), L = e.colliders = [], X = e.pos.x, side = this.side, Y = side ? e.pos.y : -e.pos.z; for (const b of boxes) L.push(this.phys.addBox(side ? { x: X + b.x + b.w / 2, y: Y + b.y + b.h / 2, z: 0, hx: b.w / 2, hy: b.h / 2, hz: 1 } : { x: X + b.x + b.w / 2, y: 1, z: -(Y + b.y + b.h / 2), hx: b.w / 2, hy: 1, hz: b.h / 2 }, { map: e })); if (!side) return;
    for (const b of one) L.push(this.phys.addBox({ x: X + b.x + b.w / 2, y: Y + b.y + .9, z: 0, hx: b.w / 2, hy: .1, hz: 1 }, { map: e, oneway: Y + b.y + 1 }));
    const S = { up: [0, 1], down: [1, 0], up1: [0, .5], up2: [.5, 1], down1: [1, .5], down2: [.5, 0] }; for (const [x, y, k] of slopes) { const [a, b] = S[k], v = []; for (const [px, py] of [[0, 0], [1, 0], [0, a], [1, b]]) for (const z of [-1, 1]) v.push(X + x + px, Y + y + py, z); const q = RAPIER.ColliderDesc.convexHull(new Float32Array(v)); if (q) L.push(this.phys.add(q, null, { map: e, slope: true }, G.SOLID)); }
  },
  // ---- squares of the tile maps, asked for by place ----
  tileAt(x, y) { for (let i = this.maps.length - 1; i >= 0; i--) { const e = this.maps[i]; if (e.dead || e.hidden) continue; const X = Math.floor(x - e.pos.x), Y = Math.floor(y - (this.side ? e.pos.y : -e.pos.z)), k = e.map.kind(X, Y); if (k !== 'none') return { k, e, x: X, y: Y }; } return null; },
  setTile(e, x, y, name) { const m = e.map, a = m.kind(x, y), n = name == null || name === '' ? 0 : (m.T.no.get(name) ?? -1) + 1; m.g.set(x, y, n); m.refresh(); const blocks = k => !/none|coin|water|hurt|deadly|slow/.test(k); if (blocks(a) || blocks(m.kind(x, y))) e.remake = true; },
  tileSet(x, y, name) { const e = this.maps.find(m => !m.dead); if (e) this.setTile(e, Math.floor(x - e.pos.x), Math.floor(y - (this.side ? e.pos.y : -e.pos.z)), name); },
  // ---- pictures ----
  picMesh(key, size) { const t = this.assets.done.get(key), S = t instanceof Sheet ? t : t?.image && this.assets.sheetOf(key, t); if (!S) return null; const p = new Pic(S, { pivot: 'middle' }, this.side), b = p.box(), g = new THREE.Group(); g.add(p.mesh); g.scale.setScalar(size * 4 / Math.max(b.w, b.h)); p.mesh.renderOrder = 2; g.userData.pic = p; return g; },
  aimPic(m, d) { if (this.side) m.rotation.z = Math.atan2(d.y, d.x); else m.rotation.y = Math.atan2(-d.z, d.x); m.userData.pic?.update(1 / 60); },
  turnQ(r) { return Q.setFromAxisAngle(this.side ? AZ : AY, r); },
  under(x, y) { let b = null, bo = -1e12; for (const e of this.ents) { if (e.dead || e.dying || e.hidden || e.map || !e.bc || /zone|sound|light|spawn|path/.test(e.type)) continue; const Y = this.side ? e.pos.y + e.bc.y : -(e.pos.z + e.bc.z), h = this.side ? e.bh.y : e.bh.z; if (Math.abs(x - e.pos.x - e.bc.x) <= e.bh.x && Math.abs(y - Y) <= h && e.order >= bo) { bo = e.order; b = e; } } return b; },
  drawFlat(e, dt) { // which way a picture looks, and what is in front of what
    if (e.lamp) { e.lamp.position.copy(e.root.position); e.lamp.visible = !e.hidden; } const p = e.pic; if (p) { if (e.yawed) { if (p.s.dirs > 1) p.face(e.yaw); else if (!e.spins) { const s = Math.sin(e.yaw); if (Math.abs(s) > .15) p.flip = (s < 0) !== !!e.def.left; } } if (e.anim) e.anim.update(dt); else p.update(dt); }
    if (!this.side && !e.map && e.sz !== e.root.position.z) { e.sz = e.root.position.z; setOrder(e.inner, sortTop(this.level, e.def, e.sz)); }
  },
  layersMove(cam) { for (const [k, o] of this.layerG) if (!k.startsWith('name:') && o.userData.par !== 1) { const q = 1 - o.userData.par; o.position.set(cam.position.x * q, this.side ? cam.position.y * q : 0, this.side ? 0 : cam.position.z * q); } },
};
void V; void FLIPX; void TileMap;
