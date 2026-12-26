// Keyboard, mouse, touch and gamepad, all turned into named actions so a game never asks for a raw key.
import { clamp } from './util.js';
export const ACTIONS = { up: 'Up / forward', down: 'Down / back', left: 'Left', right: 'Right', jump: 'Jump / drift', fire: 'Fire / attack', alt: 'Second action', boost: 'Boost / run', use: 'Use / talk', reload: 'Reset / reload', camera: 'Change view', pause: 'Pause', restart: 'Restart level', undo: 'Undo a step' };
export const DEFAULT_KEYS = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['Space'], fire: ['Mouse0', 'KeyJ', 'KeyX'], alt: ['Mouse2', 'KeyK'], boost: ['ShiftLeft', 'ShiftRight'], use: ['KeyE', 'Enter'], reload: ['KeyR'], camera: ['KeyC'], pause: ['Escape', 'KeyP'], restart: ['Backspace'], undo: ['KeyU', 'KeyZ'] };
const PAD = { up: 12, down: 13, left: 14, right: 15, jump: 0, fire: 2, alt: 1, boost: 5, use: 3, reload: 8, pause: 9, camera: 4 };
export const keyName = c => c === 'Mouse0' ? 'Left click' : c === 'Mouse2' ? 'Right click' : c.replace(/^Key|^Digit/, '').replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('ArrowLeft', '←').replace('ArrowRight', '→').replace(/(Shift|Control|Alt|Meta).*/, '$1').replace('Control', 'Ctrl').replace('Escape', 'Esc').replace('Backspace', '⌫');

export class Input {
  constructor(el, keys = {}) {
    this.el = el; this.keys = { ...DEFAULT_KEYS, ...keys }; this.map = new Map(); for (const a in this.keys) for (const k of [].concat(this.keys[a])) { if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(a); }
    this.down = new Set(); this.act = {}; this.last = {}; this.rel = {}; this.t = 0; this.mouse = { x: 0, y: 0, nx: 0, ny: 0, dx: 0, dy: 0, wheel: 0, in: false, moved: 0 }; this.stick = { x: 0, y: 0 }; this.touchHeld = new Set(); this.pad = null; this.padHeld = new Set(); this.on = false; this.anyKey = null; this.listeners = [];
    const L = (t, e, f, o) => { t.addEventListener(e, f, o); this.listeners.push([t, e, f, o]); };
    L(window, 'keydown', e => { if (this.capture) { this.capture(e); return; } if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return; if (e.metaKey || (e.ctrlKey && !/Control/.test(e.code))) return; const used = this.map.has(e.code); if (used && (this.on || /Escape|KeyP/.test(e.code))) e.preventDefault(); else if (this.on && /Space|Arrow|Tab|Page|Home|End/.test(e.code)) e.preventDefault(); if (!e.repeat) { this.press(e.code); this.anyKey?.(e.code); } });
    L(window, 'keyup', e => this.release(e.code)); L(window, 'blur', () => { if (!this.keepOnBlur) this.clear(); }); L(document, 'visibilitychange', () => document.hidden && this.clear());
    L(el, 'mousedown', e => { if (e.target.closest?.('button,input,a')) return; if (e.button === 2 || e.button === 1) e.preventDefault(); this.pos(e); if (this.on) this.press('Mouse' + e.button); }); L(window, 'mouseup', e => this.release('Mouse' + e.button)); L(el, 'contextmenu', e => e.preventDefault());
    L(window, 'mousemove', e => { this.pos(e); this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; this.mouse.moved = this.t; }); L(el, 'wheel', e => { if (this.on) { e.preventDefault(); this.mouse.wheel += Math.sign(e.deltaY); } }, { passive: false });
    L(window, 'gamepadconnected', () => { this.pad = true; });
  }
  // the keys of one player. The second player gets the arrow keys; the first keeps W A S D
  split() { if (this.two) return; this.two = true; for (const a in this.keys) this.keys[a] = [].concat(this.keys[a]).filter(c => !/^Arrow|ShiftRight/.test(c)); const K = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['Period', 'Numpad0'], fire: ['Slash', 'Numpad1', 'NumpadEnter'], boost: ['ShiftRight', 'Numpad2'], use: ['Comma', 'Numpad3'], alt: ['Semicolon'], reload: ['Quote'] }; for (const a in K) this.keys['p2' + a] = K[a]; this.map.clear(); for (const a in this.keys) for (const k of this.keys[a]) { if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(a); } }
  of(n) { const I = this; if (+n !== 2) return I; this.split(); const q = a => 'p2' + a, h = a => I.held(q(a)) ? 1 : 0; return { k: q, last: I.last, down: I.down, mouse: { in: false }, get t() { return I.t; }, get x() { return h('right') - h('left'); }, get y() { return h('up') - h('down'); }, held: a => I.held(q(a)), pressed: (a, w) => I.pressed(q(a), w), peek: (a, w) => I.peek(q(a), w), released: a => I.released(q(a)) }; }
  k(a) { return a; }
  pos(e) { const r = this.el.getBoundingClientRect(), m = this.mouse; m.x = e.clientX - r.left; m.y = e.clientY - r.top; m.nx = m.x / r.width * 2 - 1; m.ny = 1 - m.y / r.height * 2; m.in = true; }
  press(code) { this.down.add(code); for (const a of this.map.get(code) || []) this.fire_(a); }
  fire_(a) { this.last[a] = this.t; this.onact?.(a); }
  release(code) { if (!this.down.delete(code)) return; for (const a of this.map.get(code) || []) if (!this.held(a)) this.rel[a] = this.t; }
  held(a) { for (const k of [].concat(this.keys[a] || [])) if (this.down.has(k)) return true; return this.touchHeld.has(a) || this.padHeld.has(a); }
  // true once if the action was pressed within the last moments (a little early still counts)
  pressed(a, within = .1) { const t = this.last[a]; if (t != null && this.t - t <= within) { this.last[a] = null; return true; } return false; }
  peek(a, within = .1) { const t = this.last[a]; return t != null && this.t - t <= within; }
  released(a) { const t = this.rel[a]; if (t != null && this.t - t < .1) { this.rel[a] = null; return true; } return false; }
  get x() { return clamp((this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0) + this.stick.x + (this.padX || 0), -1, 1); }
  get y() { return clamp((this.held('up') ? 1 : 0) - (this.held('down') ? 1 : 0) + this.stick.y + (this.padY || 0), -1, 1); }
  touch(a, on) { if (on) { this.touchHeld.add(a); this.fire_(a); } else { this.touchHeld.delete(a); this.rel[a] = this.t; } }
  poll(dt) {
    this.t += dt; if (!this.pad) return; let g = null; try { g = [...navigator.getGamepads()].find(p => p && p.connected); } catch { } if (!g) { this.padX = this.padY = this.padRX = this.padRY = 0; this.padHeld.clear(); return; } const dz = v => Math.abs(v) < .16 ? 0 : v; this.padX = dz(g.axes[0] || 0); this.padY = -dz(g.axes[1] || 0); this.padRX = dz(g.axes[2] || 0); this.padRY = dz(g.axes[3] || 0);
    this.trig = (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0); for (const a in PAD) { const on = g.buttons[PAD[a]]?.pressed || (a === 'fire' && g.buttons[7]?.pressed); if (on && !this.padHeld.has(a)) { this.padHeld.add(a); this.fire_(a); } else if (!on && this.padHeld.has(a)) { this.padHeld.delete(a); this.rel[a] = this.t; } }
  }
  endFrame() { this.mouse.dx = this.mouse.dy = this.mouse.wheel = 0; }
  clear() { for (const k of [...this.down]) this.release(k); this.touchHeld.clear(); this.stick.x = this.stick.y = 0; }
  dispose() { for (const [t, e, f, o] of this.listeners) t.removeEventListener(e, f, o); }
}
