// Keeps a race: starting grid, countdown, laps, places, finish times.
import { fmtTime, clamp } from './util.js';
import * as THREE from 'three';
export class Race {
  constructor(g, w) {
    this.g = g; this.laps = w.laps || 3; this.need = w.place || 3; this.road = g.world.roads.find(r => r.def.id === w.road) || g.world.roads[0]; this.path = this.road.path; this.len = this.path.length; this.time = 0; this.hold = true; this.start = this.road.def.startAt || 0; this.cars = g.ents.filter(e => e.isCar); if (!this.path.closed) this.laps = 1;
    const back = this.cars.filter(c => !c.isPlayer), me = this.cars.filter(c => c.isPlayer), slot = clamp((w.gridPlace || this.cars.length) - 1, 0, back.length); back.splice(slot, 0, ...me); this.cars = back; const start = this.path.closed ? this.start : Math.max(this.start, this.cars.length * 4 + 6); this.start = start;
    back.forEach((c, i) => { const s = start - 6 - Math.floor(i / 2) * 9 - (i % 2) * 4.5, p = this.path.at(s), off = (i % 2 ? -1 : 1) * p.w * .2; c.lane = off; const v = new THREE.Vector3(p.x + p.nx * off, 0, p.z + p.nz * off); v.y = p.y + off * Math.tan(p.bank) + .05; g.moveTo(c, v, Math.atan2(p.tx, p.tz)); c.rs = s; c.prog = s - start; c.done = 0; c.best = 0; c.lapT = 0; });
  }
  begin() { this.t = 3.4; this.n = 4; }
  step(dt) {
    const g = this.g; if (this.hold) { this.t -= dt; const n = Math.ceil(this.t); if (n < this.n && n >= 1 && n <= 3) { this.n = n; g.ui.bigText(String(n)); g.snd.play('s:starter/beep.wav', { vol: .8, vary: 0 }); } if (this.t <= 0) { this.hold = false; g.ui.bigText('GO!'); g.snd.play('s:starter/beep.wav', { vol: 1, rate: 1.6, vary: 0 }); g.emit('go'); } return; }
    this.time += dt; for (const c of this.cars) {
      if (c.dead) continue; const n = this.path.near(c.pos.x, c.pos.z, c.rs, c.pos.y); let ds = n.s - ((c.rs % this.len) + this.len) % this.len; if (this.path.closed) { if (ds > this.len / 2) ds -= this.len; if (ds < -this.len / 2) ds += this.len; } if (Math.abs(ds) < 40) { const lap = Math.floor(c.prog / this.len); c.prog += ds; c.rs = n.s; const now = Math.floor(c.prog / this.len); if (now > lap && now > (c.laps || 0) && c.prog > 0) { c.laps = now; if (now >= 1) { const t = this.time - c.lapT; c.lapT = this.time; if (!c.best || t < c.best) c.best = t; if (c.isPlayer && !c.done) { g.emit('lap', { it: c, lap: now, time: t }); if (now < this.laps) g.say(now === this.laps - 1 ? 'Final lap!' : 'Lap ' + now + ': ' + fmtTime(t)); } } } } c.off = n.off; c.offRoad = Math.abs(n.off) - n.p.w / 2; c.roadP = n.p;
      const goal = this.path.closed ? this.laps * this.len : this.len - this.start - 3; if (!c.done && c.prog >= goal) { c.done = this.time; g.emit('finished', { it: c, place: this.placeOf(c) }); if (c.isPlayer) { const p = this.placeOf(c); p <= this.need ? g.win() : g.lose('You needed the top ' + this.need); } }
      if (c.offRoad > 34 || c.pos.y < n.p.y - 14) this.reset(c);
    }
    this.sorted = [...this.cars].sort((a, b) => (a.done && b.done) ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog); this.sorted.forEach((c, i) => { if (c.isPlayer && c.place && c.place !== i + 1) { if (i + 1 < c.place && this.time > 3) g.sound('s:starter/power.wav', { vol: .25 }); } c.place = i + 1; });
  }
  reset(c) { const p = this.path.at(c.rs), v = new THREE.Vector3(p.x, p.y + .4, p.z); this.g.moveTo(c, v, Math.atan2(p.tx, p.tz)); c.safeT = this.g.time + 1; c.blinkT = this.g.time + 1; }
  lapOf(c) { return c ? clamp(Math.floor(c.prog / this.len) + 1, 1, this.laps) : 1; } placeOf(c) { return c?.place || Math.max(1, this.cars.indexOf(c) + 1); } timeOf(c) { return c?.done || this.time; }
  table() { const L = this.path.closed ? this.laps * this.len : this.len, me = this.g.player; return this.sorted.map((c, i) => ({ place: i + 1, name: c.isPlayer ? 'You' : c.name, me: c.isPlayer, time: c.done ? fmtTime(c.done) : c === me ? 'Did not finish' : fmtTime(this.time * L / Math.max(L * .2, c.prog)) })); }
}
