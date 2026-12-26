// Puts a level's world on screen: ground, roads, sky, water, weather and scattered plants. Used by the studio and by games.
import * as THREE from 'three';
import { Terrain } from './terrain.js';
import { buildRoad } from './roads.js';
import { Sky, Water, Weather } from './sky.js';
import { unpackF32 } from './util.js';

export class WorldView {
  constructor(scene, renderer, assets) { this.scene = scene; this.assets = assets; this.sky = new Sky(scene, renderer); this.water = new Water(scene); this.weather = new Weather(scene); this.roads = []; this.scatter = new Map(); this.time = { value: 0 }; }
  heightAt(x, z) { return this.terrain ? this.terrain.at(x, z) : 0; }
  // Call with the level; only what changed since the last call is rebuilt.
  set(sc) {
    const w = sc.world, p = this.prev || {}, g = w.ground, groundNew = g !== p.ground, roadsNew = sc.roads !== p.roads;
    if (roadsNew || groundNew) {
      if (roadsNew) { for (const r of this.roads) { this.scene.remove(r.group); disposeTree(r.group); } this.roads = (sc.roads || []).filter(r => r.points?.length > 1).map(buildRoad); for (const r of this.roads) this.scene.add(r.group); }
      if (groundNew) { if (this.terrain) { this.scene.remove(this.terrain.group); this.terrain.dispose(); this.terrain = null; } if (g?.on !== false && g) { this.terrain = new Terrain(g); this.terrain.conform(this.roads.map(r => r.path)); this.scene.add(this.terrain.build()); } }
      else if (this.terrain) { this.terrain.conform(this.roads.map(r => r.path)); this.terrain.refresh(); }
    }
    if (w.sky !== p.sky || w.fog !== p.fog) this.sky.set(w);
    if (w.water !== p.water || groundNew) this.water.set(w.water, g?.size || 240);
    if (w.weather !== p.weather) this.weather.set(w.weather);
    const keep = new Set();
    for (const s of sc.scatter || []) { keep.add(s.id); const old = this.scatter.get(s.id); if (!old || old.def !== s || groundNew || roadsNew) this.setScatter(s); }
    for (const [id, o] of this.scatter) if (!keep.has(id)) { this.scene.remove(o.group); o.free(); this.scatter.delete(id); }
    this.prev = { ground: g, roads: sc.roads, sky: w.sky, fog: w.fog, water: w.water, weather: w.weather };
  }
  setScatter(s) {
    const old = this.scatter.get(s.id); if (old) { this.scene.remove(old.group); old.free(); }
    const group = new THREE.Group(); group.name = '__scatter'; const rec = { def: s, group, items: unpackF32(s.items), meshes: [], free() { this.dead = true; for (const m of this.meshes) m.dispose(); } }; this.scatter.set(s.id, rec); this.scene.add(group);
    const tpl = this.assets.peek(s.asset); if (tpl) this.fillScatter(rec, tpl); else rec.wait = this.assets.model(s.asset).then(t => { if (!rec.dead) this.fillScatter(rec, t); }).catch(() => {});
    return rec;
  }
  fillScatter(rec, tpl) { // plants are grouped in 48 m squares, so squares out of view cost nothing
    const it = rec.items, cells = new Map(), C = 48; for (let i = 0; i + 3 < it.length; i += 4) { const k = Math.floor(it[i] / C) + ',' + Math.floor(it[i + 1] / C); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), parts = []; tpl.scene.updateMatrixWorld(true);
    tpl.scene.traverse(o => { if (o.isMesh) parts.push({ geo: o.geometry, mat: rec.def.sway ? this.swayMat(o.material, rec.def.sway) : o.material, mx: o.matrixWorld.clone() }); });
    for (const list of cells.values()) for (const part of parts) {
      const im = new THREE.InstancedMesh(part.geo, part.mat, list.length); im.castShadow = rec.def.shadow !== false; im.receiveShadow = true; im.name = '__plants';
      list.forEach((i, n) => { const y = this.heightAt(it[i], it[i + 1]) + (rec.def.lift || 0); M.compose(p.set(it[i], y, it[i + 1]), q.setFromAxisAngle(up, it[i + 2]), sc.setScalar(it[i + 3])).multiply(part.mx); im.setMatrixAt(n, M); });
      im.computeBoundingSphere(); im.computeBoundingBox(); rec.group.add(im); rec.meshes.push(im);
    }
  }
  swayMat(mat, amt) {
    const key = 'sway' + amt; if (mat.userData[key]) return mat.userData[key]; const m = mat.clone(), prev = mat.onBeforeCompile; mat.userData[key] = m; const T = this.time;
    m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.uniforms.uSwT = T; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSwT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n float swp=instanceMatrix[3][0]*.4+instanceMatrix[3][2]*.3; float swh=max(transformed.y,0.); transformed.x+=sin(uSwT*1.7+swp)*swh*${(amt * .03).toFixed(4)}; transformed.z+=cos(uSwT*1.3+swp)*swh*${(amt * .02).toFixed(4)};\n#endif`); };
    m.customProgramCacheKey = () => key + (mat.customProgramCacheKey ? mat.customProgramCacheKey() : ''); return m;
  }
  update(dt, cam, vh) { this.time.value += dt; this.sky.update(dt); this.water.update(dt); this.weather.update(dt, cam, vh); }
  dispose() { for (const r of this.roads) disposeTree(r.group); this.terrain?.dispose(); for (const s of this.scatter.values()) s.free(); this.sky.dispose(); }
}
export function disposeTree(o) { o.traverse(c => { if (c.isMesh) { c.geometry.dispose(); } }); }
