// Game cameras. Each one follows the player in its own way and stays out of walls.
import * as THREE from 'three';
import { clamp, damp, dampAng, lerp, rad, angDiff } from './util.js';
import { G } from './physics.js';
export const CAMERAS = {
  chase: { label: 'Behind a car', dist: 7.5, height: 2.9, fov: 62 }, third: { label: 'Third person (mouse looks)', dist: 6, height: 2.1, fov: 60 }, follow: { label: 'Follow from a fixed side', dist: 13, height: 7, fov: 48, yaw: 0 },
  top: { label: 'From above', dist: 20, tilt: 62, fov: 45, yaw: 0 }, side: { label: 'From the side', dist: 16, height: 2.5, fov: 45 }, first: { label: 'First person', fov: 74, height: 1.62 }, fixed: { label: 'Fixed place', fov: 50, pos: [0, 12, 20], look: [0, 0, 0] }, flat: { label: 'Flat 2D (no depth)', size: 24, yaw: 0 }, runner: { label: 'Behind a runner', dist: 6.5, height: 4, fov: 62 }, two: { label: '2D', size: 14, two: true },
};
const RC = new THREE.Raycaster(), V = new THREE.Vector3(), W = new THREE.Vector3();
export class GameCamera {
  constructor(g, def, aspect) {
    this.g = g; this.d = { ...CAMERAS[def?.type || 'third'], ...def, type: def?.type || 'third' }; this.persp = new THREE.PerspectiveCamera(this.d.fov || 60, aspect, .1, 2600); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 600); this.cam = /flat|two/.test(this.d.type) ? this.flat : this.persp; this.yaw = rad(this.d.yaw || 0); this.pitch = .16; this.pos = new THREE.Vector3(0, 10, 20); this.at = new THREE.Vector3(); this.trauma = 0; this.aspect = aspect; this.fov = this.d.fov || 60; this.dist = this.d.dist || 8; this.snap = true; this.t = 0; this.zoom = 1; this.resize(aspect);
  }
  get mouseLook() { return this.d.type === 'first' || (this.d.type === 'third' && this.d.mouse !== 'off'); }
  resize(a) { this.aspect = a; this.persp.aspect = a; this.persp.updateProjectionMatrix(); const s = (this.d.size || 24) / 2 * Math.max(1, (this.d.minAspect || 1.2) / a); this.flat.left = -s * a; this.flat.right = s * a; this.flat.top = s; this.flat.bottom = -s; this.flat.updateProjectionMatrix(); }
  // which way "forward" is on the ground for the keys, as a facing angle
  get forward() { const d = this.d; if (d.type === 'third' || d.type === 'first' || d.type === 'chase') return this.yaw; if (d.type === 'runner') return 0; if (d.type === 'fixed') return Math.atan2(this.at.x - this.pos.x, this.at.z - this.pos.z); return rad(d.yaw || 0) + Math.PI; }
  // where on the flat plane at height y the pointer is
  point(nx, ny, y, out) { const c = this.cam; RC.setFromCamera({ x: nx, y: ny }, c); if (this.g.side) return out.set(RC.ray.origin.x, RC.ray.origin.y, 0); const o = RC.ray.origin, d = RC.ray.direction; if (Math.abs(d.y) < .001) return null; const t = (y - o.y) / d.y; if (t < 0) return null; return out.copy(o).addScaledVector(d, t); }
  shake(a) { this.trauma = Math.min(1, this.trauma + a); }
  look(dx, dy, k = 1) { const s = .0024 * (this.d.sense || 1) * (this.g.sense || 1) * k; this.yaw -= dx * s; this.pitch = clamp(this.pitch + dy * s, this.d.type === 'first' ? -1.4 : -.5, 1.35); }
  // e: the player as drawn this frame (p = place, yaw)
  update(dt, e) {
    const d = this.d, c = this.cam, k = this.snap ? 1e3 : 1; this.t += dt; const pull = this.g.phys;
    if (d.type === 'two') this.two(dt, e, k);
    else if (d.type === 'fixed') { this.pos.fromArray(d.pos || [0, 12, 20]); this.at.fromArray(d.look || [0, 0, 0]); if (d.track && e) this.at.lerp(e.p, .6); }
    else if (e) {
      const p = e.p;
      if (d.type === 'chase') {
        const sp = Math.min(1, (e.speed || 0) / 60), want = e.camYaw ?? e.yaw; this.yaw = this.snap ? want : dampAng(this.yaw, want, 6.5, dt); const back = this.view === 1 ? 4.6 : this.view === 2 ? .2 : d.dist, up = this.view === 1 ? 1.9 : this.view === 2 ? 1.05 : d.height, D = back + sp * (this.view === 2 ? 0 : 1.6); this.fov = damp(this.fov, (d.fov || 62) + sp * 13 + (e.boosting ? 9 : 0), 4 * k, dt); this.yy = this.snap ? p.y : damp(this.yy, p.y, 9, dt);
        this.pos.set(p.x - Math.sin(this.yaw) * D, this.yy + up, p.z - Math.cos(this.yaw) * D); this.at.set(p.x + Math.sin(this.yaw) * (this.view === 2 ? 20 : 4), this.yy + (this.view === 2 ? .9 : 1.25), p.z + Math.cos(this.yaw) * (this.view === 2 ? 20 : 4)); const gy = this.g.groundAt(this.pos.x, this.pos.z, this.pos.y + 4) + .7; if (this.pos.y < gy) this.pos.y = gy;
      } else if (d.type === 'runner') { this.at.set(damp(this.at.x, p.x * .7, 8 * k, dt), 1.4, p.z + 7); this.pos.set(damp(this.pos.x, p.x * .7, 8 * k, dt), d.height + p.y * .3, p.z - d.dist); }
      else if (d.type === 'third' || d.type === 'first') {
        const first = d.type === 'first', cp = Math.cos(this.pitch), dir = V.set(Math.sin(this.yaw) * cp, -Math.sin(this.pitch), Math.cos(this.yaw) * cp), eye = W.set(p.x, p.y + (first ? (d.height || 1.62) * (e.crouch ? .6 : 1) : d.height), p.z);
        if (first) { const bob = e.grounded ? Math.sin(this.t * 11) * .035 * Math.min(1, (e.speed || 0) / 5) : 0; this.pos.copy(eye); this.pos.y += bob; this.at.copy(eye).add(dir); this.at.y += bob; }
        else { if (d.shoulder) { eye.x -= Math.cos(this.yaw) * d.shoulder; eye.z += Math.sin(this.yaw) * d.shoulder; } let D = d.dist; const h = pull?.ray(eye, { x: -dir.x, y: -dir.y, z: -dir.z }, D + .4, G.SOLID | G.GROUND); if (h) D = Math.max(.7, h.t - .35); this.dist = this.snap || D < this.dist ? D : damp(this.dist, D, 5, dt); this.pos.copy(eye).addScaledVector(dir, -this.dist); this.at.copy(eye).addScaledVector(dir, 8); }
      } else if (d.type === 'flat') { const f = rad(d.yaw || 0); if (d.follow !== false) { this.at.x = damp(this.at.x, p.x, 7 * k, dt); this.at.z = damp(this.at.z, p.z, 7 * k, dt); } else this.at.set(d.look?.[0] || 0, 0, d.look?.[2] || 0); this.pos.set(this.at.x, 200, this.at.z); c.up.set(-Math.sin(f), 0, -Math.cos(f)); }
      else { // follow, top, side
        const yaw = rad(d.yaw || 0), tilt = d.type === 'top' ? rad(d.tilt ?? 62) : Math.atan2(d.height, d.dist), D = (d.type === 'top' ? d.dist : Math.hypot(d.dist, d.height)) * this.zoom, lead = d.lead ?? (d.type === 'top' ? .12 : .18), a = this.look2 || (this.look2 = new THREE.Vector3()), v = e.vel || { x: 0, y: 0, z: 0 }; const tx = p.x + v.x * lead, tz = p.z + v.z * lead, ty = p.y + (d.lift ?? 1);
        if (this.snap) a.set(tx, ty, tz); else { a.x = damp(a.x, tx, 5.5, dt); a.z = damp(a.z, tz, 5.5, dt); a.y = damp(a.y, ty, e.grounded === false && v.y > 0 ? 2.2 : 6, dt); } if (d.bounds) { a.x = clamp(a.x, -d.bounds, d.bounds); a.z = clamp(a.z, -d.bounds, d.bounds); }
        this.at.copy(a); this.pos.set(a.x + Math.sin(yaw) * Math.cos(tilt) * D, a.y + Math.sin(tilt) * D, a.z + Math.cos(yaw) * Math.cos(tilt) * D);
      }
    }
    this.snap = false; c.position.copy(this.pos); this.trauma = Math.max(0, this.trauma - dt * 1.7); const s = this.trauma * this.trauma; if (s > 0) { const n = f => Math.sin(this.t * f) * Math.sin(this.t * f * .63 + 2); c.position.x += n(47) * s * .5; c.position.y += n(53) * s * .5; c.position.z += n(41) * s * .5; }
    c.lookAt(this.at); if (s > 0) c.rotateZ(Math.sin(this.t * 44) * s * .03); if (c.isPerspectiveCamera) { const f = this.fov * (this.aim ? .72 : 1); this.fv = this.fv ? damp(this.fv, f, 12, dt) : f; const v = this.aspect < 1 ? Math.min(96, this.fv * 1.28) : this.fv; if (Math.abs(c.fov - v) > .02) { c.fov = v; c.updateProjectionMatrix(); } } c.updateMatrixWorld();
  }
  // 2D: the picture slides along with the player. how: follow, rooms (jumps from screen to screen), scroll (goes by itself), still
  two(dt, e, k) {
    const d = this.d, g = this.g, c = this.flat, side = g.side, z = this.zoomK ?? 1; if (c.zoom !== z) { c.zoom = z; c.updateProjectionMatrix(); } const hw = (c.right - c.left) / 2 / z, hh = (c.top - c.bottom) / 2 / z, a = this.a2 ||= { x: d.look?.[0] || 0, y: (side ? d.look?.[1] : -d.look?.[2]) || 0 }, P = g.players?.filter(p => !p.dead && p.p) || []; let px = a.x, py = a.y;
    if (P.length) { px = P.reduce((s, p) => s + p.p.x, 0) / P.length; py = P.reduce((s, p) => s + (side ? p.p.y + p.height / 2 : -p.p.z), 0) / P.length; } else if (e) { px = e.p.x; py = side ? e.p.y + e.height / 2 : -e.p.z; }
    const how = d.how || 'follow'; if (how === 'rooms') { const w = d.roomW || hw * 2, h = d.roomH || hh * 2, ox = g.bounds?.[0] || 0, oy = g.bounds?.[1] || 0, tx = ox + (Math.floor((px - ox) / w) + .5) * w, ty = oy + (Math.floor((py - oy) / h) + .5) * h; a.x = damp(a.x, tx, 9 * k, dt); a.y = damp(a.y, ty, 9 * k, dt); }
    else if (how === 'scroll') { if (this.snap && !this.went) { a.x = px; a.y = py; this.went = true; } if (g.state === 'play') { a.x += (d.sx ?? 3) * dt; a.y += (d.sy ?? 0) * dt; } }
    else if (how === 'follow' && (P.length || e)) { const zx = (d.zoneX ?? .8), zy = (d.zoneY ?? (side ? 1.6 : .8)), lead = d.lead ?? .25, vx = e?.vel?.x || 0; this.ld = damp(this.ld || 0, clamp(vx * lead, -hw * .4, hw * .4), 2, dt); const tx = px + this.ld, ty = py + (d.lift ?? (side ? .8 : 0)); if (this.snap) { a.x = tx; a.y = ty; } const sm = d.smooth ?? 7; if (d.lockX !== true) { if (tx > a.x + zx) a.x = damp(a.x, tx - zx, sm, dt); else if (tx < a.x - zx) a.x = damp(a.x, tx + zx, sm, dt); } if (d.lockY !== true) { if (ty > a.y + zy) a.y = damp(a.y, ty - zy, sm, dt); else if (ty < a.y - zy) a.y = damp(a.y, ty + zy, sm * 1.4, dt); else if (side && e?.grounded) a.y = damp(a.y, ty, 1.6, dt); } }
    const B = d.limit === false ? null : g.bounds; let x = a.x, y = a.y; if (B) { x = B[2] - B[0] <= hw * 2 ? (B[0] + B[2]) / 2 : clamp(x, B[0] + hw, B[2] - hw); y = B[3] - B[1] <= hh * 2 ? (side ? B[1] + hh : (B[1] + B[3]) / 2) : clamp(y, B[1] + hh, B[3] - hh); if (how === 'follow') { a.x = x; a.y = y; } }
    if (side) { this.pos.set(x, y, 200); this.at.set(x, y, 0); c.up.set(0, 1, 0); } else { this.pos.set(x, 200, -y); this.at.set(x, 0, -y); c.up.set(0, 0, -1); }
  }
  // slow turn round the level behind the start menu
  attract(dt, focus, r = 16) { this.t += dt; const a = this.t * .12 + .6; this.at.copy(focus); this.at.y += 1; const up = /top|fixed|flat/.test(this.d.type) ? 1.15 : .42; this.pos.set(focus.x + Math.sin(a) * r, focus.y + r * up, focus.z + Math.cos(a) * r); const gy = this.g.groundAt(this.pos.x, this.pos.z, this.pos.y + 30) + 1.5; if (this.pos.y < gy) this.pos.y = gy; const c = this.persp; c.position.copy(this.pos); c.lookAt(this.at); c.updateMatrixWorld(); return c; }
}
