// Thin layer over the Rapier physics engine: solid shapes, rays and character movement.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
export { RAPIER };
let ready = null;
export const initPhysics = () => ready || (ready = RAPIER.init());

// what a thing is, for "who bumps into whom"
export const G = { GROUND: 1, SOLID: 2, PLAYER: 4, ENEMY: 8, PROP: 16, CAR: 32, ALL: 0xffff };
export const groups = (is, hits) => (is << 16) | hits;
const HIT = { [G.GROUND]: G.ALL, [G.SOLID]: G.ALL, [G.PLAYER]: G.ALL & ~G.PLAYER, [G.ENEMY]: G.ALL, [G.PROP]: G.ALL, [G.CAR]: G.ALL & ~G.GROUND };

export class Physics {
  constructor(gravity = 22) { this.world = new RAPIER.World({ x: 0, y: -gravity, z: 0 }); this.world.timestep = 1 / 60; this.byHandle = new Map(); this.ray_ = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }); this.fixed = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()); }
  addGround(t) { // the terrain grid
    const n = t.res, h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[i * n + j] = t.h[j * n + i];
    const c = RAPIER.ColliderDesc.heightfield(n - 1, n - 1, h, { x: t.size, y: 1, z: t.size }).setFriction(.9).setCollisionGroups(groups(G.GROUND, HIT[G.GROUND])); const col = this.world.createCollider(c, this.fixed); this.byHandle.set(col.handle, { ground: true }); return col;
  }
  addMesh(v, i, info, is = G.GROUND, body) { const c = RAPIER.ColliderDesc.trimesh(v, i).setFriction(.9).setCollisionGroups(groups(is, HIT[is])); const col = this.world.createCollider(c, body || this.fixed); this.byHandle.set(col.handle, info); return col; }
  addBox(b, info, is = G.SOLID) { const c = RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z).setRotation({ x: 0, y: Math.sin((b.yaw || 0) / 2), z: 0, w: Math.cos((b.yaw || 0) / 2) }).setFriction(.2).setCollisionGroups(groups(is, HIT[is])); const col = this.world.createCollider(c, this.fixed); this.byHandle.set(col.handle, info || {}); return col; }
  add(desc, body, info, is) { desc.setCollisionGroups(groups(is, HIT[is])); const col = this.world.createCollider(desc, body || this.fixed); this.byHandle.set(col.handle, info); return col; }
  body(kind, p, q) { const d = kind === 'dynamic' ? RAPIER.RigidBodyDesc.dynamic() : kind === 'fixed' ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.kinematicPositionBased(); d.setTranslation(p.x, p.y, p.z); if (q) d.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }); return this.world.createRigidBody(d); }
  remove(ent) { if (ent.body && ent.body !== this.fixed) { for (let i = 0; i < ent.body.numColliders(); i++) this.byHandle.delete(ent.body.collider(i).handle); this.world.removeRigidBody(ent.body); } else for (const c of ent.colliders || []) { this.byHandle.delete(c.handle); this.world.removeCollider(c, false); } ent.body = null; ent.colliders = []; }
  // first thing a ray meets: { t, x, y, z, nx, ny, nz, info }
  ray(o, d, len, mask = G.ALL, skip) {
    const r = this.ray_; r.origin = o; r.dir = d; const f = skip ? c => { const i = this.byHandle.get(c.handle); return !(i && (i === skip || i.ent === skip)); } : undefined;
    const h = this.world.castRayAndGetNormal(r, len, true, undefined, groups(G.ALL, mask), undefined, undefined, f); if (!h) return null; const t = h.timeOfImpact;
    return { t, x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t, nx: h.normal.x, ny: h.normal.y, nz: h.normal.z, info: this.byHandle.get(h.collider.handle) || {}, col: h.collider };
  }
  sweep(p, d, radius, len, mask, skip) { // a ball flying along a line, for bullets with some thickness
    const f = c => { const i = this.byHandle.get(c.handle); return !(i && (i === skip || i.ent === skip)); }; const h = this.world.castShape(p, { x: 0, y: 0, z: 0, w: 1 }, d, new RAPIER.Ball(radius), 0, len, true, undefined, groups(G.ALL, mask), undefined, undefined, f); if (!h) return null; const t = h.time_of_impact ?? h.timeOfImpact ?? h.toi ?? 0; return { t, x: p.x + d.x * t, y: p.y + d.y * t, z: p.z + d.z * t, nx: h.normal1?.x || 0, ny: h.normal1?.y || 1, nz: h.normal1?.z || 0, info: this.byHandle.get(h.collider.handle) || {} };
  }
  boxHits(x, y, z, hx, hy, hz, mask, yaw = 0) { return !!this.world.intersectionWithShape({ x, y, z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, new RAPIER.Cuboid(hx, hy, hz), undefined, groups(G.ALL, mask)); }
  step() { this.world.step(); }
  dispose() { this.world.free(); this.byHandle.clear(); }
}

// points and triangles of an object, scaled, for exact collision with scenery
export function meshData(root, scale) {
  const pos = [], idx = []; const inv = new THREE.Matrix4(), v = new THREE.Vector3(); root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert(); const m = new THREE.Matrix4();
  root.traverse(o => { if (!o.isMesh || o.userData.noHit) return; const g = o.geometry, a = g.attributes.position, base = pos.length / 3; m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); pos.push(v.x * scale.x, v.y * scale.y, v.z * scale.z); } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < a.count; i++) idx.push(base + i); });
  return { v: new Float32Array(pos), i: new Uint32Array(idx) };
}
