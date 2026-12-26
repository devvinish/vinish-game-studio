// "Copy for AI": a text that explains the project to any AI chat. Nothing is sent anywhere. The answer can be pasted back in.
import { DRAW } from '../engine/flat.js';
import { h, btn, dialog, toast, areaF, seg } from './dom.js';
import { WHEN, IF, DO } from '../engine/rules.js';
import { BEHAVIOURS } from '../engine/behaviours.js';
import { EVENTS } from '../engine/script.js';
import { HELP, check } from './scripts.js';
import { NUMBERS } from './fields.js';
import { newId } from './store.js';
import { tidy } from './exporter.js';
const P = defs => Object.entries(defs).map(([k, D]) => `- ${k}: ${D.label}. ${Object.entries(D.params || {}).map(([n, p]) => `${n}${p.o ? ' (' + Object.keys(p.o).join('|') + ')' : p.t === 'num' ? ' (number, usually ' + p.d + ')' : ' (' + p.t + ')'}`).join(', ')}`).join('\n');
export function slim(p, li) { const c = JSON.parse(JSON.stringify(p, (k, v) => k === 'heights' || k === 'paint' ? undefined : k === 'items' ? '(plants left out)' : v)); c.scenes = c.scenes.map((s, i) => i === li ? s : { id: s.id, name: s.name, goal: s.goal, note: 'other level, left out' }); return c; }
export function prompt(app, wish, kind) {
  const st = app.store, p = st.project, two = app.two, side = app.side, here = defs => Object.fromEntries(Object.entries(defs).filter(([, D]) => !D.dim || (two ? D.dim === '2d' || D.dim === (side ? 'side' : 'top') : false))); return `I am making a ${two ? '2D' : '3D'} browser game with a no-code game studio. Please help me change it.

WHAT I WANT
${wish || '(I will tell you in my next message.)'}

HOW TO ANSWER
${kind === 'script' ? 'Answer with ONE JavaScript code block that I can paste into the studio as a script. No imports, no HTML. Use only the commands below and THREE (three.js).' : `Answer with ONE JSON code block that I can paste into the studio. It may have any of these lists, and everything in them is ADDED to the open level:
{ "objects": [], "rules": [], "scripts": [{ "name": "", "code": "" }], "vars": [{ "name": "", "value": 0 }], "hud": [], "change": [{ "id": "id of an object that exists", "set": { "any setting": "new value" } }] }
Use new short ids for new objects so your rules can point at them. Only use behaviours, rule parts and model keys that are listed here.`}
Then explain in two or three simple sentences what it does and what I should check.

HOW THE WORLD WORKS
${!two ? 'Y is up, 1 unit is 1 metre, things look towards +Z.' : side ? 'This is a 2D level seen from the side: x goes right, y goes up, z is always 0. 1 unit is one square. pos is the middle of the feet. To look left use rot [0,-90,0].' : 'This is a 2D level seen from above: x goes right, z goes DOWN the screen, y is always 0. 1 unit is one square.'} rot is in degrees. An object: { id, name, type: ${two ? 'draw|sprite|light|text|zone|sound|spawn' : 'shape|model|light|sprite|text|vfx|zone|sound|spawn'}, pos: [x,y,z], rot: [x,y,z], scale: [x,y,z], tags: [], behaviours: [{ type, ...settings }], phys: fixed|dynamic|none, stamp: true if it is only a pattern for copies }.
${two ? `Drawn things (type draw) use "shape": ${Object.keys(DRAW).join('|')}, and "color": "#rrggbb". Pictures (type sprite) use "asset": only keys that are already in my project. Tile maps are painted by hand, do not send them.` : 'Shapes use "shape": box|round|sphere|cylinder|cone|ramp|plane|ring|disc|pyramid|stairs|star|heart|gem, and "color": "#rrggbb". Models use "asset": "m:pack/name".'}
A value in a rule may be a number, one of my numbers, a sum such as score * 2 + 1 or random(1, 6), or it.power for a number that belongs to one thing.
In rules, a thing is chosen with: player, it, other, @tag, #name, an object id, or any.
Numbers I can read: my own (${[...new Set([...p.vars.map(v => v.name), 'score', 'lives'])].join(', ')}) and ${Object.keys(NUMBERS).join(' ')}.
${kind === 'script' ? `
SCRIPT COMMANDS
${Object.entries(HELP).map(([k, d]) => k + '  // ' + d).join('\n')}

EVENTS: on(name, function)
${Object.entries(EVENTS).map(([k, d]) => `- ${k}${d ? ': ' + d : ''}`).join('\n')}
A script that runs on a thing also has "self". Keep "update" light: it runs 60 times a second.
` : `
A rule: { "name": "", "when": { "type": "", ...settings }, "if": [{ "type": "", ... }], "do": [{ "type": "", ... }] }
WHEN
${P(WHEN)}
IF
${P(IF)}
DO
${P(DO)}

BEHAVIOURS
${P(here(BEHAVIOURS))}
`}
MY PROJECT (level ${st.li + 1} is open; ground shapes and plants are left out)
${JSON.stringify(slim(p, st.li))}
`;
}
const block = t => { const m = /```[\w-]*\s*\n([\s\S]*?)```/.exec(t); return (m ? m[1] : t).trim(); };
export function takeAnswer(app, text) {
  const t = block(text); if (!t) throw new Error('Paste the answer first'); const st = app.store;
  if (t[0] === '{' || t[0] === '[') {
    let d; try { d = JSON.parse(t); } catch (e) { throw new Error('The answer is not complete JSON. Ask the AI to send the whole code block again. (' + e.message + ')'); } if (Array.isArray(d)) d = d[0]?.when ? { rules: d } : { objects: d }; const clean = tidy({ settings: {}, name: 'x', scenes: [{ objects: d.objects, rules: d.rules }], hud: d.hud, scripts: d.scripts, vars: d.vars }), s = clean.scenes[0], done = []; const bad = [...s.objects.flatMap(o => o.behaviours).filter(b => !BEHAVIOURS[b.type]).map(b => b.type), ...s.rules.filter(r => !WHEN[r.when.type]).map(r => r.when.type), ...s.rules.flatMap(r => r.do).filter(a => !DO[a.type]).map(a => a.type)];
    st.edit('Paste from AI', (sc, p) => { const have = new Set(sc.objects.map(o => o.id)); for (const o of s.objects) { if (have.has(o.id)) { const n = newId('o'), old = o.id; o.id = n; const fix = JSON.parse(JSON.stringify(s.rules).split(JSON.stringify(old)).join(JSON.stringify(n))); s.rules.splice(0, s.rules.length, ...fix); } sc.objects.push(o); } for (const r of s.rules) sc.rules.push(r); for (const x of clean.scripts) p.scripts.push({ id: newId('s'), name: x.name, code: x.code, on: x.on }); for (const v of clean.vars) if (/^[A-Za-z_]\w*$/.test(v.name) && !p.vars.some(x => x.name === v.name)) p.vars.push({ name: v.name, value: v.value ?? 0 }); for (const w of clean.hud) p.hud.push({ at: 'tl', ...w }); let n = 0; for (const c of Array.isArray(d.change) ? d.change : []) { const o = sc.objects.find(x => x.id === c.id || x.name === c.id); if (o && c.set && typeof c.set === 'object') { for (const k in c.set) if (k !== 'id' && k !== '__proto__') o[k] = c.set[k]; n++; } } if (n) done.push(n + ' changed'); }); st.end();
    for (const [n, l] of [['things', s.objects], ['rules', s.rules], ['scripts', clean.scripts], ['numbers', clean.vars], ['screen panels', clean.hud]]) if (l.length) done.push(l.length + ' ' + n); if (!done.length) throw new Error('There was nothing to add in this answer'); return 'Added: ' + done.join(', ') + (bad.length ? '. Unknown parts are ignored: ' + [...new Set(bad)].join(', ') : '');
  }
  const m = check(t); if (m) throw new Error('This code has a mistake: ' + m); app.newScript(null, 'From AI', t); return 'Added as a script';
}
export function aiDialog(app) {
  let wish = '', kind = 'json', text = ''; const say = h('p.hint', { role: 'status' });
  const d = dialog('Copy for AI', [h('p', 'Get free help from any AI chat you use. The studio itself sends nothing anywhere: you copy a text, paste it into the chat, and paste the answer back here.'), h('h3', '1. Say what you want'), areaF('What should change?', '', v => { wish = v; }, { rows: 3, ph: 'For example: add a boss at the end of the level that drops a key' }), h('div.f', h('span', 'Answer as'), seg(kind, { json: 'Things and rules', script: 'A script' }, v => { kind = v; }, 'Kind of answer')), btn('Copy the text', async () => { const t = prompt(app, wish, kind); try { await navigator.clipboard.writeText(t); } catch { const a = h('textarea', { value: t }); d.el.append(a); a.select(); document.execCommand('copy'); a.remove(); } window.__aiText = t; say.textContent = 'Copied (' + Math.ceil(t.length / 1000) + ' thousand letters). Paste it into your AI chat.'; }, { icon: 'copy', kind: 'main' }), say, h('h3', '2. Paste the answer'), areaF('The answer', '', v => { text = v; }, { rows: 5, ph: 'Paste the whole answer. The studio finds the code in it.' }), btn('Add to my game', () => { try { toast(takeAnswer(app, text)); d.close(); } catch (e) { toast(e.message, 'bad'); } }, { icon: 'plus' }), h('p.hint', 'You can undo it with one step. Code from an AI runs only inside the sealed game window.')], { wide: 640 });
}
