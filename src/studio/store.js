// The open project, its undo history, the selection, and saving in this browser.
import { produce, Emitter, uid, deepClone } from '../engine/util.js';
const DB = 'vinish-game-studio'; let dbp;
const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { for (const s of ['projects', 'files', 'meta']) r.result.createObjectStore(s); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (s, mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(s, mode), q = fn(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('The browser could not save')); }); };
export const disk = { get: (s, k) => tx(s, 'readonly', o => o.get(k)), put: (s, k, v) => tx(s, 'readwrite', o => o.put(v, k)), del: (s, k) => tx(s, 'readwrite', o => o.delete(k)), keys: s => tx(s, 'readonly', o => o.getAllKeys()), all: s => tx(s, 'readonly', o => o.getAll()) };

export class Store extends Emitter {
  constructor() { super(); this.project = null; this.past = []; this.next = []; this.sel = new Set(); this.li = 0; this.saved = true; this.road = null; this.file = new Map(); }
  get scene() { return this.project.scenes[Math.min(this.li, this.project.scenes.length - 1)]; }
  get one() { return this.sel.size === 1 ? this.scene.objects.find(o => this.sel.has(o.id)) : null; }
  get picked() { return this.scene.objects.filter(o => this.sel.has(o.id)); }
  open(p, { fresh } = {}) { this.project = p; this.past = []; this.next = []; this.sel = new Set(); this.li = 0; this.road = null; this.saved = !fresh; this.key = null; this.emit('open'); this.emit('change', { all: true }); this.emit('select'); if (fresh) this.touch(); }
  // fn gets the scene draft and the project draft. Edits with the same key in a row become one undo step.
  edit(label, fn, key) { const old = this.project, li = this.li, now = produce(old, d => { fn(d.scenes[li], d); }); if (now === old) { if (!key && this.key) { this.key = null; this.emit('settled'); } return; } const same = (key && key === this.key) || (!key && this.key && this.past.at(-1)?.label === label); if (!same) { this.past.push({ p: old, li, sel: [...this.sel], label }); if (this.past.length > 150) this.past.shift(); } this.key = key || null; this.next = []; this.project = now; this.clean(); this.emit('change', { label, old }); this.touch(); }
  end() { this.key = null; }
  step(from, to) { const s = from.pop(); if (!s) return; to.push({ p: this.project, li: this.li, sel: [...this.sel], label: s.label }); const old = this.project; this.project = s.p; this.li = Math.min(s.li, s.p.scenes.length - 1); this.sel = new Set(s.sel); this.key = null; this.clean(); this.emit('change', { label: s.label, old, undo: true }); this.emit('select'); this.touch(); }
  undo() { this.step(this.past, this.next); } redo() { this.step(this.next, this.past); }
  clean() { const ids = new Set(this.scene.objects.map(o => o.id)); let ch = false; for (const i of this.sel) if (!ids.has(i)) { this.sel.delete(i); ch = true; } if (this.road && !this.scene.roads.some(r => r.id === this.road)) { this.road = null; ch = true; } if (ch) this.emit('select'); }
  select(ids, { add, toggle } = {}) { const L = this.scene.objects, full = new Set(); for (const i of [].concat(ids || [])) { full.add(i); const g = L.find(o => o.id === i)?.grp; if (g) for (const o of L) if (o.grp === g) full.add(o.id); } if (toggle) { for (const i of full) this.sel.has(i) ? this.sel.delete(i) : this.sel.add(i); this.sel = new Set(this.sel); } else this.sel = add ? new Set([...this.sel, ...full]) : full; this.road = null; this.emit('select'); }
  pickRoad(id) { this.road = id; this.sel = new Set(); this.emit('select'); }
  goScene(i) { this.li = i; this.sel = new Set(); this.road = null; this.emit('change', { all: true }); this.emit('select'); }
  touch() { this.saved = false; this.emit('saved'); clearTimeout(this.t); this.t = setTimeout(() => this.save(), 900); }
  async save() { clearTimeout(this.t); if (!this.project) return; const p = this.project; try { await disk.put('projects', p.id, p); const m = { id: p.id, name: p.name, at: Date.now(), size: JSON.stringify(p).length, thumb: await this.thumb?.() }; const old = await disk.get('meta', p.id); if (!m.thumb) m.thumb = old?.thumb; await disk.put('meta', p.id, m); if (this.project === p) this.saved = true; this.bad = null; } catch (e) { this.bad = e.message || 'Could not save'; } this.emit('saved'); }
  async putFile(name, buf, kind) { const clean = name.replace(/[^\w.-]+/g, '_').slice(-60), key = 'i:' + uid('f') + '-' + clean; await disk.put('files', key, buf); this.edit('Import ' + name, (s, p) => { p.assets[key] = { name, kind, size: buf.byteLength }; }); return key; }
}
export const newId = uid; export { deepClone };
