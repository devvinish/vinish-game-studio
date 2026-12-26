// Starts a finished game on a web page: reads game.json (or data packed into the page) and the files in assets/.
import { Game } from './game.js';
export { Game } from './game.js';
export async function startGame({ mount = document.getElementById('game') || document.body, project, base = '', data, files, ...rest } = {}) {
  if (!project) project = data ? data.project : await fetch(base + 'game.json').then(r => r.json()); files ||= project.files || {}; const mem = new Map();
  const read = (key, ext) => { const f = files[key], p = f && (typeof f === 'string' ? f : f[ext] || Object.values(f)[0]); if (!p) return Promise.reject(new Error('not packed')); if (!mem.has(p)) mem.set(p, (async () => { if (data?.bytes) { const s = atob(data.bytes[p]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; } const r = await fetch(base + p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.arrayBuffer(); })()); return mem.get(p); };
  if (getComputedStyle(mount).position === 'static') mount.style.position = 'relative'; const g = new Game({ mount, project, read, ...rest }); await g.boot(); return g;
}
if (typeof window !== 'undefined') window.VinishGame = { startGame, Game };
