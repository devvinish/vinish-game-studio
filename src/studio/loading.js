// Shows what is still on its way: a small bar where the thing will stand, or one bar for a whole level.
import { h, btn } from './dom.js';
import * as THREE from 'three';
const P = new THREE.Vector3(), got = new Map(); // key -> [bytes so far, bytes in all]
// like fetch(url).arrayBuffer(), but notes how far it is
export async function fetchBytes(url, key) {
  const r = await fetch(url); if (!r.ok) throw new Error('The library file did not load (' + r.status + ')'); const all = +r.headers.get('content-length') || 0; if (!r.body || !all) return r.arrayBuffer();
  const parts = [], rd = r.body.getReader(); let n = 0; try { for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got.set(key, [n, all]); } } finally { got.delete(key); } const out = new Uint8Array(n); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out.buffer;
}
export const progress = key => part(key);
const part = key => { const g = got.get(key); return g && g[0] <= g[1] ? g[0] / g[1] : null; }; // 0 to 1, or null when it cannot be known
const bar = () => h('div.lbar', h('i')), fill = (b, v) => { b.classList.toggle('wait', v == null); b.firstChild.style.width = v == null ? '' : Math.round(v * 100) + '%'; };
export class Loads {
  constructor(view) { this.view = view; this.list = new Map(); this.sum = 0; this.box = h('div.loads', { 'aria-live': 'polite' }); this.word = h('span'); this.bar = bar(); this.all = h('div.lall', { hidden: true }, this.word, this.bar); this.box.append(this.all); view.box.append(this.box); }
  start(d, key, wait, again) { // d: the thing, wait: the promise of its file, again: tries once more
    this.end(d.id); const L = { id: d.id, name: d.name || 'Thing', key, t: performance.now(), again }; this.list.set(d.id, L); this.sum = Math.max(this.sum + 1, this.list.size); wait.then(() => { if (this.list.get(d.id) === L) this.end(d.id); }, () => { if (this.list.get(d.id) === L) { L.bad = true; L.el?.remove(); L.el = null; } });
  }
  end(id) { const L = this.list.get(id); if (!L) return; L.el?.remove(); this.list.delete(id); if (!this.list.size) { this.sum = 0; this.all.hidden = true; } }
  chip(L) { const p = L.bar = bar(); L.word = h('span'); return h('div.lchip' + (L.bad ? '.bad' : ''), h('b', L.name), L.word, L.bad ? btn('Try again', () => { this.end(L.id); L.again(); }, { icon: 'restart', size: 13 }) : p); }
  tick() { // every frame while something is on its way
    if (!this.list.size) return; const v = this.view, now = performance.now(), L = [...this.list.values()].filter(l => { if (v.objs.has(l.id)) return true; this.end(l.id); return false; }), busy = L.filter(l => !l.bad), many = busy.length > 4;
    this.all.hidden = !many; if (many) { this.word.textContent = 'Loading ' + busy.length + ' things…'; fill(this.bar, 1 - busy.reduce((s, l) => s + 1 - (part(l.key) || 0), 0) / Math.max(1, this.sum)); }
    for (const l of L) {
      const sel = v.store.sel.has(l.id), show = l.bad || (now - l.t > 120 && (!many || sel)); if (!show) { l.el?.remove(); l.el = null; continue; } if (!l.el) { l.el = this.chip(l); this.box.append(l.el); }
      if (!l.bad) { const p = part(l.key); fill(l.bar, p); const t = p == null ? now - l.t > 2500 ? 'Waiting for the library…' : 'Loading…' : p < 1 ? 'Loading ' + Math.round(p * 100) + '%' : 'Almost ready…'; if (l.word.textContent !== t) l.word.textContent = t; } else l.word.textContent = 'did not load';
      if (l.id === v.held && !v.objs.get(l.id).root.visible) { l.el.hidden = true; continue; } P.copy(v.objs.get(l.id).root.position).project(v.cam); const out = P.z > 1 || Math.abs(P.x) > 1 || Math.abs(P.y) > 1; l.el.hidden = out && !sel; const x = out ? v.w / 2 : (P.x + 1) / 2 * v.w, y = out ? v.h - 110 : (1 - P.y) / 2 * v.h; l.el.style.transform = `translate(${Math.round(Math.max(90, Math.min(v.w - 90, x)))}px,${Math.round(Math.max(60, Math.min(v.h - 90, y)))}px) translate(-50%,22px)`;
    }
  }
}
