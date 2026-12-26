// Search every setting: what it is, where it is, and a button that goes there.
import { h, btn, icon, dialog, toast, menuOpen, closeMenu, inView } from './dom.js';
import { GROUPS } from './finderlist.js';
import { BEHAVIOURS } from '../engine/behaviours.js';
import { WHEN, IF, DO } from '../engine/rules.js';
import { WIDGETS } from '../engine/ui.js';
import { is2D, isSide } from '../engine/flat.js';
import { PLAIN } from './presets.js';
import { PLAIN2 } from './presets2d.js';
import { TYPES } from './inspector.js';
import { allItems, nameOf } from './library.js';
import { newLevelMenu } from './levels.js';

const names = P => Object.values(P || {}).map(p => p.l).filter(Boolean), low = s => String(s || '').toLowerCase();
let list; export function entries() {
  if (list) return list; list = [];
  for (const [group, L] of GROUPS) for (const [name, words, text, d3, d2, first, kind] of L) list.push({ group, name, words, text, d3, d2, first, kind });
  for (const [k, B] of Object.entries(BEHAVIOURS)) list.push({ group: 'Behaviours', name: B.label, words: 'behaviour ' + k + ' ' + names(B.params).join(' '), text: B.tip || 'A behaviour that you give to a thing.', set: names(B.params), beh: k, d3: B.dim ? null : 'beh', d2: /^(car|racer|character|runner|strafe)$/.test(k) ? null : 'beh', kind: B.dim && B.dim !== '2d' ? B.dim : null });
  for (const [part, defs, word] of [['when', WHEN, 'When'], ['if', IF, 'If'], ['do', DO, 'Do']]) for (const [k, D] of Object.entries(defs)) list.push({ group: 'In rules', name: word + ': ' + D.label.charAt(0).toLowerCase() + D.label.slice(1), words: 'rule ' + k + ' ' + names(D.params).join(' '), text: { when: 'Something that can start a rule. Press New rule, then choose it from the list.', if: 'Something a rule can check before it does its work. Add it in the "If" part of a rule.', do: 'Something a rule can do. Add it in the "Do" part of a rule.' }[part], set: names(D.params), d3: 'rules/New rule', d2: 'rules/New rule' });
  for (const D of Object.values(WIDGETS)) list.push({ group: 'On the screen', name: D.label, words: 'hud panel show screen', text: 'A panel that players see while they play. Press Add a panel, then choose it from the list.', d3: 'screens:play/Add a panel', d2: 'screens:play/Add a panel' });
  for (const e of list) { e.n = low(e.name); e.all = low([e.name, e.words, e.group, ...(e.set || [])].join(' ')); e.w = e.all.split(/[^a-z0-9]+/); e.t = low(e.text); } return list;
}
const near = (a, b) => { // the same word with one letter wrong, missing or swapped
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
};
const SKIP = new Set('the a an of to in on my how do i can is it for and change set setting settings option where make'.split(' '));
export function search(q, app) {
  q = low(q).trim().replace(/colour/g, 'color'); const all = q.split(/[^a-z0-9]+/).filter(Boolean), W = all.filter(w => !SKIP.has(w)); if (!all.length) return []; const use = W.length ? W : all, two = app.store.project && is2D(app.store.scene), out = [];
  for (const e of entries()) {
    let s = 0, miss = 0; const n = e.n.replace(/colour/g, 'color'); for (const w of use) { let b = 0; const nw = n.split(/[^a-z0-9]+/); if (nw.includes(w)) b = 12; else if (nw.some(x => x.startsWith(w))) b = 9; else if (e.w.includes(w)) b = 6; else if (e.w.some(x => x.replace('colour', 'color').startsWith(w))) b = 4; else if (e.t.replace(/colour/g, 'color').includes(w)) b = 2; else if (nw.some(x => near(w, x))) b = 5; else if (e.w.some(x => near(w, x))) b = 1.5; if (!b) miss++; s += b; }
    if (!s || miss === use.length) continue; if (miss) s -= 100 * miss; if (n === q) s += 20; else if (n.startsWith(use.join(' '))) s += 8; if (/^In rules|On the/.test(e.group)) s -= 3; if (e.beh) s -= 1; if (app.store.project && !(two ? e.d2 : e.d3)) s -= 5; out.push([s, e]);
  }
  out.sort((a, b) => b[0] - a[0]); const full = out.filter(x => x[0] > -50); return (full.length > 3 ? full : out.slice(0, Math.max(full.length, 8))).map(x => x[1]); // too few: also what fits only some of the words
}
const TAB = { world: 'World', sel: 'Scene', beh: 'Scene', bar: 'Tools over the level', view: 'View menu', head: 'Top bar', project: 'Project menu (folder button)', lib: 'Scene', add: 'Scene › Add', thing: 'Right click on a thing', rules: 'Rules', screens: 'Screens', game: 'Game', scripts: 'Scripts' };
const SCR = { play: 'While playing', start: 'Start menu', win: 'Won', lose: 'Lost' };
const split = p => { const [a, ...r] = p.split('/'), [area, arg] = a.split(':'); return { area, arg, path: r }; };
function where(e, two) { const p = two ? e.d2 || e.d3 : e.d3 || e.d2; if (e.beh) return 'Scene › click a thing › Behaviours'; const { area, arg, path } = split(p); const L = [TAB[area]]; if (area === 'sel') L.push(arg === 'any' || arg === 'pic' ? 'click a thing' : arg === 'many' ? 'select more than one thing' : arg === 'road' ? 'click a road' : arg === 'own' ? 'click your own picture' : 'click a ' + low(TYPES[arg])); if (area === 'screens') L.push(SCR[arg]); return [...L, ...path.map(x => x.split('|')[0])].filter((x, i, a) => x !== a[i - 1]).join(' › '); }

// ---- going there ----
const text = n => (n.textContent || '').trim(), starts = (n, L) => L.some(w => low(text(n)).startsWith(low(w)) || low(n.title).startsWith(low(w)) || low(n.getAttribute?.('aria-label')).startsWith(low(w)));
const wait = async (f, ms = 1500) => { const t = performance.now(); for (;;) { const r = f(); if (r) return r; if (performance.now() - t > ms) return null; await new Promise(r => setTimeout(r, 40)); } };
export function flash(n) { if (!n) return; inView(n, true); n.classList.remove('found'); void n.offsetWidth; n.classList.add('found'); const f = n.matches('button,input,select,summary') ? n : n.querySelector('input:not([type=range]),select,button,summary'); f?.focus({ preventScroll: true }); setTimeout(() => n.classList.remove('found'), 4200); }
function look(box, path) { // the best match inside a panel: { n, whole } - whole is false when only its section was found
  let sec = null, L = path.map(p => p.split('|')); const secs = () => [...box.querySelectorAll('details')]; if (L.length > 1 || secs().some(d => starts(d.querySelector('summary span'), L[0]))) { sec = secs().find(d => starts(d.querySelector('summary span'), L[0])); if (sec) { for (let d = sec; d; d = d.parentElement?.closest('details')) d.open = true; L = L.slice(1); } }
  const root = sec || box; if (!L.length) return { n: sec.querySelector('summary'), whole: true }; const words = L.at(-1); const f = [...root.querySelectorAll('.f>span,.mh,button,h2,h3')].filter(n => n.offsetParent).find(n => starts(n, words)); if (f) return { n: f.closest('.f') || f, whole: true }; return sec && { n: sec.querySelector('summary'), whole: false };
}
const hasBody = (o, t) => t === 'any' ? true : t === 'pic' ? /sprite|draw/.test(o.type) : t === 'own' ? o.type === 'sprite' && o.asset?.[0] === 'i' : o.type === t;
function need(app, t) { // what has to be selected, and how to get it
  const st = app.store, sc = st.scene, two = is2D(sc), L = sc.objects.filter(o => !o.stamp && !o.elock), pick = ids => () => st.select(ids);
  if (t === 'road') { if (st.road) return { ok: true }; const r = sc.roads[0]; return r ? { say: 'Your road "' + (r.name || 'Road') + '" will be selected.', go: () => { st.pickRoad(r.id); } } : { say: 'This level has no road yet.', yes: 'Add a road and show me', go: () => app.newRoad(true) }; }
  if (t === 'many') { if (st.sel.size > 1) return { ok: true }; const a = L.slice(0, 2); return a.length > 1 ? { say: 'This needs more than one thing. "' + a.map(o => o.name).join('" and "') + '" will be selected.', go: pick(a.map(o => o.id)) } : { say: 'This needs two things in the level. Add one more first.', no: true }; }
  if (st.picked.length && st.picked.every(o => hasBody(o, t))) return { ok: true }; const o = L.find(o => hasBody(o, t) && (t !== 'any' || !two || o.type !== 'tiles')); if (o) return { say: '"' + (o.name || TYPES[o.type]) + '" will be selected, so you can see the setting.', go: pick([o.id]) };
  if (t === 'own') return { say: 'This works on a picture of your own. Bring one in first: Add, My own file.', no: true }; const kind = t === 'any' ? 'shape' : t === 'pic' ? 'draw' : t, P = kind === 'shape' && !two ? { type: 'shape', shape: 'box', name: 'Box', color: '#7fa8c9', look: 'plain', scale: [2, 2, 2], pos: [0, 1, 0] } : kind === 'draw' || (two && kind === 'shape') ? { type: 'draw', shape: 'box', name: 'Box', color: '#4cb3ff', scale: [2, 2, 2], phys: 'fixed' } : (two ? PLAIN2 : PLAIN).find(p => p[2].type === kind)?.[2], m = kind === 'model' && allItems().m[0];
  const d = m ? { type: 'model', asset: m.key, name: nameOf(m.key) } : P; if (!d) return { say: 'There is nothing of this kind in the level yet.', no: true }; const n = low(d.name || TYPES[d.type]); return { say: 'There is no ' + low(TYPES[kind] || 'thing') + ' in this level yet.', yes: 'Add one and show me', go: () => app.put({ ...d, name: d.name || n.charAt(0).toUpperCase() + n.slice(1) }) };
}
async function openAt(app, e, spec) { // go to the place and mark it. Returns the marked part, or null
  const { area, arg, path } = split(spec), menuItem = async () => { const m = await wait(() => menuOpen(), 600), b = m && [...m.querySelectorAll('button')].find(b => starts(b, path)); if (b) { inView(b); b.classList.add('found'); b.focus({ preventScroll: true }); } return b; }; const settle = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  closeMenu(); app.panels?.(true); if (app.player.el) app.stop();
  if (area === 'head') { const n = [...app.head.querySelectorAll('button')].filter(b => !b.closest('.modes')).find(b => starts(b, path) || path.some(p => low(b.title).includes(low(p)))); flash(n); return n; }
  if (area === 'project') { app.fileMenu(app.head.querySelector('[title="Project menu"]')); return menuItem(); }
  if (/^(world|rules|screens|game|scripts)$/.test(area)) { if (area === 'screens') app.screen = arg; app.go(area); await settle(); const box = area === 'world' ? app.left : app.full; if (area === 'world') app.el.classList.add('dl'); const r = await wait(() => look(box, path)); if (!r) return null; flash(r.n); if (!r.whole) toast('"' + path.at(-1).split('|')[0] + '" shows up here once ' + (e.first || 'it is switched on') + '.'); return r.n; }
  if (app.mode !== 'scene') { app.go('scene'); await settle(); }
  if (area === 'bar') { const n = [...app.mid.querySelectorAll('.vbar button,.vback button')].find(b => starts(b, path)); flash(n); return n; }
  if (area === 'view') { app.viewMenu([...app.bar.querySelectorAll('button')].find(b => text(b) === 'View')); return menuItem(); }
  if (area === 'lib') { app.showTab('lib'); app.el.classList.add('dl'); const n = app.libPanel; flash(n); return n; }
  if (area === 'add') { app.showTab('things'); app.el.classList.add('dl'); app.addMenu([...app.left.querySelectorAll('.ltop button')].at(-1)); return menuItem(); }
  if (area === 'thing') { await settle(); await wait(() => app.right.querySelector('[title="More"]')); app.thingMenu(app.right.querySelector('[title="More"]')); return menuItem(); }
  app.el.classList.add('dr'); await settle(); const r = await wait(() => { const r = look(app.right, path); return r?.whole && r; }, 900) || look(app.right, path); if (!r) return null; flash(r.n); if (!r.whole) toast('It shows up here once ' + (e.first || 'it is switched on') + '.'); return r.n;
}
// what stands between the user and the setting: { say, buttons }
export function plan(app, e) {
  const st = app.store; if (!st.project) { const two = !e.d3; return { say: 'Open one of your projects first, or start a blank game.', yes: 'Start a blank ' + (two ? '2D' : '3D') + ' game and show me', go: async () => { await app.open(app.makers[two ? 'empty2d' : 'empty'](), true); await new Promise(r => setTimeout(r, 500)); return follow(app, e); } }; }
  const fits = s => { const t = is2D(s); if (!(t ? e.d2 : e.d3)) return false; return !t || !e.kind || (e.kind === 'side') === isSide(s); };
  if (!fits(st.scene)) { const kind = e.d3 && !(is2D(st.scene) && e.d2) ? 'a 3D level' : e.kind === 'side' ? 'a 2D level seen from the side' : e.kind === 'top' ? 'a 2D level seen from above' : 'a 2D level', i = st.project.scenes.findIndex(fits); return i >= 0 ? { say: 'This is for ' + kind + '. "' + st.project.scenes[i].name + '" is one.', yes: 'Go to "' + st.project.scenes[i].name + '"', go: async () => { st.goScene(i); await new Promise(r => setTimeout(r, 400)); return follow(app, e); } } : { say: 'This is for ' + kind + '. Your game has none yet, but you can add one.', yes: 'Add a level', go: () => { app.go('game'); setTimeout(() => { const b = [...app.full.querySelectorAll('button')].find(b => text(b) === 'New level'); newLevelMenu(app, b); }, 150); } }; }
  const spec = is2D(st.scene) ? e.d2 : e.d3;
  if (e.beh) { const has = st.scene.objects.find(o => !o.elock && (st.sel.size ? st.sel.has(o.id) : true) && (o.behaviours || []).some(b => b.type === e.beh)) || st.scene.objects.find(o => (o.behaviours || []).some(b => b.type === e.beh)), show = () => openAt(app, e, 'sel:any/' + BEHAVIOURS[e.beh].label), one = st.one; if (has) return { say: '"' + has.name + '" has it.', yes: 'Show me', go: () => { st.select(has.id); return show(); } }; if (one && one.type !== 'tiles') return { say: '"' + one.name + '" is selected. It does not have this behaviour yet.', yes: 'Add it to "' + one.name + '"', go: () => { st.edit('Add ' + e.name, s => { (s.objects.find(o => o.id === one.id).behaviours ||= []).push({ type: e.beh }); }); return show(); } }; return { say: 'Click a thing in the level first. Then press Add a behaviour and choose "' + e.name + '".', yes: 'Show me where', go: () => { const n = need(app, is2D(st.scene) ? 'pic' : 'any'); n.go?.(); return openAt(app, e, 'sel:any/Behaviours/Add a behaviour'); } }; }
  const { area, arg } = split(spec); if (area === 'sel' || area === 'thing') { const n = need(app, arg); if (n.no) return { say: n.say }; if (!n.ok) return { say: n.say, yes: n.yes, go: () => { n.go(); return openAt(app, e, spec); } }; } return { go: () => openAt(app, e, spec) };
}
async function follow(app, e) { const p = plan(app, e); return p.go ? p.go() : (tell(app, e), null); }
export const goTo = (app, name) => { const e = entries().find(x => x.name === name); return e && follow(app, e); };

// ---- what a setting is, with the button that goes there ----
export function tell(app, e, back) {
  const p = plan(app, e), two = app.store.project ? is2D(app.store.scene) : !e.d3; const d = dialog(e.name, [h('p', e.text), e.set?.length ? h('p.hint', 'You can set: ' + e.set.map(low).join(', ') + '.') : null, h('div.wherebox', h('small', 'Where it is'), h('b', where(e, two && !!e.d2 || !e.d3))), p.say && h('p.hint', p.say)].filter(Boolean), { wide: 500, foot: [btn('Back to search', () => { d.close(); finder(app, back); }, { icon: 'search' }), p.go ? btn(p.yes || 'Take me there', async () => { d.close(); const n = await p.go(); if (n === null) toast('This setting could not be found here', 'bad'); }, { kind: 'main' }) : btn('OK', () => d.close(), { kind: 'main' })] }); setTimeout(() => d.el.querySelector('footer button:last-child')?.focus(), 20); return d;
}
export function finder(app, q = '') {
  if (app.el.querySelector('.dlgw')) return; closeMenu(); let L = [], at = 0; const box = h('div.finds', { role: 'listbox', 'aria-label': 'Settings' }), input = h('input.in', { type: 'search', value: q, placeholder: 'For example: gravity, colour, zoom, enemy, music', 'aria-label': 'Search settings', autofocus: true, spellcheck: 'false', oninput: () => draw(), onkeydown: e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark(at + (e.key === 'ArrowDown' ? 1 : -1)); } else if (e.key === 'Enter' && L[at]) { e.preventDefault(); open(L[at]); } } });
  const open = e => { d.close(); tell(app, e, input.value); }, mark = i => { const B = [...box.querySelectorAll('[role=option]')]; if (!B.length) return; at = (i + B.length) % B.length; B.forEach((b, k) => b.setAttribute('aria-selected', String(k === at))); inView(B[at]); };
  const two = app.store.project && is2D(app.store.scene), row = e => h('button.find', { type: 'button', role: 'option', 'aria-selected': 'false', onclick: () => open(e) }, h('b', e.name), h('span', e.text), h('small', where(e, two)));
  const draw = () => { const v = input.value.trim(); at = 0; if (v) { L = search(v, app).slice(0, 60); box.replaceChildren(...(L.length ? L.map(row) : [h('p.hint', 'Nothing found for "' + v + '". Try one simple word, such as light, jump or sound.')])); } else { L = []; box.replaceChildren(...[...new Set(entries().map(e => e.group))].flatMap(g => { const G = entries().filter(e => e.group === g); L.push(...G); return [h('div.mh', g), ...G.map(row)]; })); } box.scrollTop = 0; mark(0); };
  const d = dialog('Find a setting', [h('div.lsearch', icon('search', 16), input), box], { wide: 640 }); d.el.querySelector('.dlg').classList.add('tall', 'finder'); draw(); setTimeout(() => { input.focus(); input.select(); }, 20); return d;
}
if (typeof window !== 'undefined') window.__finder = { entries, search, plan, goTo };
