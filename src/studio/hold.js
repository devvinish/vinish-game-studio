// A new thing sticks to the mouse pointer until it is placed with a click, so it never lands inside something else.
import * as THREE from 'three';
import { h, btn, clear, toast } from './dom.js';
import { place } from '../engine/objects.js';
import { progress } from './loading.js';
const ID = 'in-hand', RC = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0), N = new THREE.Vector3(), M3 = new THREE.Matrix3();
const r3 = v => +v.toFixed(3), long = v => v < 1 ? Math.max(1, Math.round(v * 100)) + ' cm' : +v.toFixed(1) + ' m';
export const TINY = .3; // models whose longest side is shorter than this are made about one metre big
export const boost = (size, tiny = TINY) => { const m = Math.max(size.x, size.y, size.z); return m > 0 && m < tiny ? (1 / m > 10 ? Math.round(1 / m) : Math.round(2 / m) / 2) : 1; };
export class Hold {
  constructor(app) {
    this.app = app; this.tip = h('div.htip', { hidden: true }); this.bar = h('div.hbar', { hidden: true, role: 'status' }); app.el.append(this.tip); app.mid.append(this.bar);
    app.el.addEventListener('pointermove', e => this.follow(e)); app.el.addEventListener('dragover', e => this.follow(e));
  }
  get on() { return !!this.d; }
  get view() { return this.app.view; }
  start(d, o = {}) {
    this.cancel(); const v = this.view, x = this.app.lastPointer; if (!/^(select|move|turn|size)$/.test(v.tool)) this.app.setTool('move'); this.app.store.select([]); this.o = o; this.k = 1; this.base = [...(d.pos || [0, 0, 0])]; this.d = { rot: [0, 0, 0], scale: [1, 1, 1], ...structuredClone(d), id: ID, pos: [0, 0, 0] }; this.p = null; this.fitted = !!o.again;
    v.held = ID; v.tc.enabled = false; v.add(this.d); this.show(false); this.fit(); this.app.el.classList.add('holding'); this.app.el.classList.remove('dl', 'dr'); this.bar.hidden = false; this.hint(); if (x) this.follow(x); this.touch = matchMedia('(pointer: coarse)').matches;
  }
  show(on) { const o = this.view.objs.get(ID); if (!o) return; this.d.eoff = on ? undefined : true; o.root.visible = on; if (o.lamp) o.lamp.visible = on; if (o.sheet) o.sheet.o.visible = on; this.view.redraw(4); }
  // called again when the model has arrived: only then its size is known
  fit() {
    if (!this.d) return; const v = this.view, flat = v.flat2 && this.d.type === 'sprite', t = this.d.type === 'model' ? v.assets.peek(this.d.asset, this.d.mats) : flat && !v.flatNeeds(this.d) ? { size: this.drawn(v) } : null; if (this.d.type !== 'model' && !flat) this.fitted = true; if (!t) return; if (!this.fitted) { this.fitted = true; this.k = boost(t.size, flat ? .5 : TINY); this.size = t.size; if (this.k !== 1) this.scale(this.k); }
    const m = Math.max(t.size.x, t.size.y, t.size.z) * this.d.scale[0]; if (m * 1.3 > v.dist && !v.flat2) { v.goal = { at: v.at.clone(), dist: m * 1.7 }; } this.move(); this.hint();
  }
  // the drawn part of a picture, without the empty space around it
  drawn(v) { const o = v.objs.get(ID), q = o.root.userData.pic, T = q?.s.tight; if (!T) return v.boxOf(ID).getSize(new THREE.Vector3()); return new THREE.Vector3((T[2] - T[0]) * q.s.cell[0] / q.ppu, (T[3] - T[1]) * q.s.cell[1] / q.ppu, 0); }
  scale(k) { this.d.scale = this.d.scale.map(s => Math.max(.01, +(s * k).toPrecision(4))); this.move(); }
  turn(k = 1) { const i = this.view.side ? 2 : 1, r = this.d.rot; r[i] = ((r[i] + 90 * k + 540) % 360) - 180; this.move(); }
  half(n) { const b = this.view.boxOf(ID); return b.isEmpty() ? .5 : (Math.abs(n.x) * (b.max.x - b.min.x) + Math.abs(n.z) * (b.max.z - b.min.z)) / 2; }
  // the place under the pointer: on the ground, on top of a thing, or beside it when the pointer is on its side
  spot(e) {
    const v = this.view, on = v.snap.on !== !!v.flip, s = v.snap.move, sn = x => on ? Math.round(x / s) * s : x; if (v.flat2) { const p = v.flatPoint(e); p.x = sn(p.x); if (v.side) p.y = sn(p.y); else p.z = sn(p.z); return p; }
    const H = v.hits(v.ray(e), ID)[0]; if (!H) { const p = v.ground(e); if (p) { p.x = sn(p.x); p.z = sn(p.z); } return p; }
    const p = H.point.clone(); if (H.face) { N.copy(H.face.normal).applyMatrix3(M3.getNormalMatrix(H.object.matrixWorld)).normalize(); if (N.y < .5) { N.y = 0; if (N.lengthSq() > .01) { N.normalize(); p.addScaledVector(N, this.half(N) + .02); if (Math.abs(N.x) < .5) p.x = sn(p.x); if (Math.abs(N.z) < .5) p.z = sn(p.z); } } else { p.x = sn(p.x); p.z = sn(p.z); } } else { p.x = sn(p.x); p.z = sn(p.z); }
    RC.set(new THREE.Vector3(p.x, H.point.y + .6, p.z), DOWN); const G = v.hits(RC, ID)[0]; p.y = G ? G.point.y : N.y < .5 ? 0 : H.point.y;
    const b = v.boxOf(ID), w = (b.max.x - b.min.x) * .4, l = (b.max.z - b.min.z) * .4, y = p.y; if (w > 0) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]]) { RC.set(new THREE.Vector3(p.x + i * w, y + .8, p.z + j * l), DOWN); const g = v.hits(RC, ID).find(h => h.object !== v.world.terrain?.mesh); if (g && g.point.y > p.y) p.y = g.point.y; } return p; // rest on the highest part below it
  }
  over(e) { const r = this.view.canvas.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && (e.composedPath?.()[0] || e.target) === this.view.canvas; }
  follow(e) {
    this.app.lastPointer = e; if (!this.d) return; if (this.d.asset) { const w = progress(this.d.asset), wait = this.view.loads.list.get(ID); clear(this.tip, h('b', this.d.name || 'Thing'), wait && h('span', w == null ? 'Loading…' : 'Loading ' + Math.round(w * 100) + '%')); } else clear(this.tip, h('b', this.d.name || 'Thing'));
    const over = this.over(e); this.tip.hidden = over || e.pointerType === 'touch'; this.tip.style.left = e.clientX + 14 + 'px'; this.tip.style.top = e.clientY + 16 + 'px'; if (over) { this.e = e; this.move(); } else if (this.p) { this.p = null; this.show(false); }
  }
  move() { if (!this.d || !this.e) return; const p = this.spot(this.e); this.p = p; if (!p) return this.show(false); this.put(p); this.show(true); }
  put(p) { const d = this.d, o = this.view.objs.get(ID); d.pos = [r3(p.x), r3(p.y + this.base[1]), r3(p.z)]; if (!o) return; place(o.root, d); o.lamp?.position.copy(o.root.position); o.sheet?.o.position.copy(o.root.position); o.root.updateMatrixWorld(true); if (this.view.flat2) this.view.order(o); this.view.redraw(4); }
  // e: the click, or nothing to place it in a free spot in the middle of the view
  drop(e, more) {
    if (!this.d) return; if (e) { this.e = e; const p = this.spot(e); if (!p) return toast('Point at the ground to place it there.'); this.p = p; } else this.p = this.view.free(this.view.spot());
    const { d, base, p, o, fitted } = this, out = structuredClone({ ...d, pos: base }), next = more && structuredClone({ ...d, pos: base }); delete out.eoff; delete out.id; this.clear(); const ob = this.app.put(out, p); if (!fitted && ob.type === 'model') this.later(ob); o.done?.(ob); if (next) { delete next.eoff; delete next.id; this.start(next, { ...o, again: fitted }); } else this.small(ob); return ob;
  }
  // placed before the model had arrived: its size is put right when it does
  later(ob) { const { store: st, view: v } = this.app, li = st.li, id = st.project.id; v.assets.model(ob.asset, ob.mats).then(t => { const k = boost(t.size); if (k !== 1 && st.project?.id === id && st.li === li && st.scene.objects.some(x => x.id === ob.id && x.scale.every(s => s === 1))) { st.edit('Add ' + ob.name, s => { s.objects.find(x => x.id === ob.id).scale = [k, k, k]; }, 'add' + ob.id); st.end(); this.app.refresh('right'); toast(ob.name + ' is really ' + long(Math.max(t.size.x, t.size.y, t.size.z)) + ' big. It was made ' + k + ' times bigger so that you can see it.'); } this.small(ob); }).catch(() => { }); }
  small(ob) { const v = this.view; if (v.flat2 || ob.type !== 'model' || !v.assets.peek(ob.asset, ob.mats)) return; const b = v.boxOf(ob.id); if (b.isEmpty()) return; const px = b.getSize(new THREE.Vector3()).length() / (2 * Math.tan(.436) * v.cam.position.distanceTo(b.getCenter(N))) * v.h; if (px < 26) toast(ob.name + ' looks small from here. Press F to go to it.'); }
  clear() { if (!this.d) return; const v = this.view; this.d = null; this.e = null; this.p = null; v.held = null; v.tc.enabled = true; v.takeOut(ID); this.tip.hidden = this.bar.hidden = true; this.app.el.classList.remove('holding'); v.redraw(4); }
  cancel() { this.clear(); }
  hint() {
    if (!this.d) return; const flat = this.d.type === 'sprite', t = this.size && this.k !== 1 && this.fitted, real = t && Math.max(this.size.x, this.size.y, this.size.z);
    clear(this.bar, h('b', this.d.name || 'Thing'), h('span', this.touch ? 'Tap where it should stand' : 'Click where it should stand'), t && h('span', (flat ? 'It is very small, so it was made ' : 'Really ' + long(real) + ' big, made ') + this.k + ' times bigger'), t && btn('Use real size', () => { this.scale(1 / this.k); this.k = 1; this.hint(); }), !this.touch && h('span.hkeys', h('kbd', 'R'), ' turn  ', h('kbd', 'Shift + wheel'), ' size  ', h('kbd', 'Shift + click'), ' place more'), btn('Cancel', () => this.cancel(), { icon: 'x', tip: 'Put it back (Esc)' }));
  }
  key(e) { // true when the key was for the thing in hand
    if (!this.d) return false; const k = e.key.toLowerCase(); if (k === 'escape') this.cancel(); else if (k === 'r' && !e.metaKey && !e.ctrlKey) this.turn(e.shiftKey ? -1 : 1); else if (k === 'enter' && !e.metaKey && !e.ctrlKey) this.drop(this.p && this.e); else return false; e.preventDefault(); return true;
  }
}
