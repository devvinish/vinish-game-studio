// Loads models, sounds and pictures by their short key, and prepares models so many of them can be drawn quickly.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { lerp } from './util.js';
import { Sheet, sheetFromJson, sheetFromGrid, tileInfo } from './flat.js';

// One material draws every plain-coloured part of every model: colour, roughness and metal are stored per point.
const patchBaked = m => {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMR; varying vec2 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = aMR;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMR;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vMR.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vMR.y;');
  };
  m.customProgramCacheKey = () => 'baked'; return m;
};
const BAKED = patchBaked(new THREE.MeshStandardMaterial({ vertexColors: true })), BAKED2 = patchBaked(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }));
BAKED.name = 'baked'; BAKED2.name = 'baked2';

export class Assets {
  // read(key, ext) must return a Promise of an ArrayBuffer. The studio, the sandbox and downloads each supply their own.
  constructor(read) { this.read = read; this.raw = new Map(); this.models = new Map(); this.done = new Map(); this.tex = new Map(); this.fxs = new Map(); this.loader = new GLTFLoader(); this.onfail = null; }
  gltf(key) { if (!this.raw.has(key)) this.raw.set(key, this.read(key).then(b => this.loader.parseAsync(b, '')).then(g => { g.scene.traverse(o => { for (const a of Object.values(o.geometry?.attributes || {})) { const d = a.array || a.data?.array; if (d instanceof Float32Array) for (let i = 0; i < d.length; i++) if (d[i] - d[i] !== 0) d[i] = 0; } const w = o.geometry?.attributes.skinWeight; if (w) for (let i = 0; i < w.count; i++) if (!(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) > 0)) w.setX(i, 1); const c = o.geometry?.attributes.color; if (c?.itemSize === 4 && !o.material.transparent) { let z = 0; for (let i = 0; i < c.count; i++) if (!c.getW(i) && !c.getX(i)) z++; if (z > c.count * .2) { o.geometry.deleteAttribute('color'); o.material.vertexColors = false; } } /* paint that is only a mask would draw the model black */ }); return g; }).catch(e => { this.raw.delete(key); throw e; })); return this.raw.get(key); }
  static id(key, mats) { return key + (mats && Object.keys(mats).length ? '|' + JSON.stringify(mats) : ''); }
  peek(key, mats) { return this.done.get(Assets.id(key, mats)); }
  model(key, mats) {
    const id = Assets.id(key, mats);
    if (!this.models.has(id)) this.models.set(id, this.gltf(key).then(g => { const t = prepare(g, mats, key); this.done.set(id, t); return t; }).catch(e => { this.models.delete(id); this.onfail?.(key, e); throw e; }));
    return this.models.get(id);
  }
  make(key, mats) { const t = this.peek(key, mats); return t ? instance(t) : null; } // needs the model to be loaded already
  async texture(key, pixel) {
    if (!this.tex.has(key)) this.tex.set(key, this.read(key).then(b => bufferToImage(b, key)).then(img => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; }).catch(e => { this.tex.delete(key); this.onfail?.(key, e); throw e; }));
    const t = await this.tex.get(key); if (pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } this.done.set(key, t); return t;
  }
  // a picture as a sheet of frames. meta(key) gives the cutting of the user's own pictures
  sheetOf(key, tex) { const m = this.meta?.(key), id = key + '|' + JSON.stringify(m || 0); this.sheets ||= new Map(); if (!this.sheets.has(id)) { const t = tex.clone(), i = tex.image; t.needsUpdate = true; this.sheets.set(id, new Sheet(t, sheetFromGrid(i.naturalWidth || i.width, i.naturalHeight || i.height, m || { pixel: /pixel/.test(key), ppu: /pixel/.test(key) ? 16 : 128 }))); } return this.sheets.get(id); }
  async json(key) { return JSON.parse(new TextDecoder().decode(await this.read(key, 'json'))); }
  flatFile(key, make) { this.flats ||= new Map(); if (!this.flats.has(key)) this.flats.set(key, Promise.all([this.json(key), this.read(key, 'png').then(b => bufferToImage(b, 'x.png'))]).then(([j, img]) => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; const r = make(t, j); this.done.set(key, r); return r; }).catch(e => { this.flats.delete(key); this.onfail?.(key, e); throw e; })); return this.flats.get(key); }
  sprite(key) { return this.flatFile(key, (t, j) => new Sheet(t, sheetFromJson(j))); }
  tiles(key) { if (key[0] !== 'i') return this.flatFile(key, (t, j) => tileInfo(key, t, j)); return this.texture(key).then(t => this.done.get(key)); }
  tileSet(key) { const d = this.done.get(key); if (!d || key[0] !== 'i') return d; const m = this.meta?.(key)?.tiles || { size: 16 }, id = 'T' + key + JSON.stringify(m); this.sheets ||= new Map(); if (!this.sheets.has(id)) { const t = d.clone(); t.needsUpdate = true; this.sheets.set(id, tileInfo(key, t, m)); } return this.sheets.get(id); }
  async vfx(key) { // an effect = a sheet of pictures and its timing
    if (!this.fxs.has(key)) this.fxs.set(key, Promise.all([this.read(key, 'json'), this.read(key, 'png')]).then(async ([j, p]) => { const info = JSON.parse(new TextDecoder().decode(j)), t = new THREE.Texture(await bufferToImage(p, 'x.png')); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; const r = { info, tex: t, cols: info.columns, rows: info.rows, frames: info.frames, fps: info.fps || 30, loop: !!info.loop, add: /add/i.test(info.blending || '') }; this.done.set(key, r); return r; }).catch(e => { this.fxs.delete(key); this.onfail?.(key, e); throw e; }));
    return this.fxs.get(key);
  }
}
export function bufferToImage(buf, name = '') {
  const b = new Uint8Array(buf), svg = /\.svg$|^u:/.test(name) || b[0] === 60; const url = URL.createObjectURL(new Blob([buf], { type: svg ? 'image/svg+xml' : b[0] === 0x89 ? 'image/png' : b[0] === 0xff ? 'image/jpeg' : 'image/webp' }));
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('not a picture: ' + name)); i.src = url; });
}

// Lists the named materials of a loaded model, so the studio can offer them for recolouring.
export async function materialList(assets, key) { const g = await assets.gltf(key), seen = new Map(); g.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!seen.has(m.name)) seen.set(m.name, { name: m.name, color: '#' + m.color.getHexString(), metal: m.metalness ?? 0, rough: m.roughness ?? 1, map: !!m.map, glow: m.emissive?.getHex() ? m.emissiveIntensity : 0 }); }); return [...seen.values()]; }

function prepare(g, mats, key) {
  const root = new THREE.Group(), src = g.scene, copy = cloneSkinned(src); root.add(copy); root.updateMatrixWorld(true);
  const changed = new Map(), change = m => { const o = mats?.[m.name] || mats?.['*']; if (!o) return m; if (!changed.has(m)) { const c = m.clone(); c.name = m.name; if (o.color) c.color.set(o.color); if (o.metal != null) c.metalness = o.metal; if (o.rough != null) c.roughness = o.rough; if (o.glow != null) { c.emissive = new THREE.Color(o.glowColor || o.color || '#' + m.color.getHexString()); c.emissiveIntensity = o.glow; } if (o.opacity != null && o.opacity < 1) { c.transparent = true; c.opacity = o.opacity; } if (o.noTexture) c.map = null; changed.set(m, c); } return changed.get(m); };
  let tris = 0; const parents = new Set();
  copy.traverse(o => { if (o.isMesh) { o.material = change(o.material); o.castShadow = o.receiveShadow = true; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; if (o.isSkinnedMesh) o.frustumCulled = false; parents.add(o.parent); } });
  for (const p of parents) bakeSiblings(p);
  // glTF turns a single-part node into the mesh itself; bake those too
  copy.traverse(o => { if (o.isMesh && canBake(o) && o.material !== BAKED && o.material !== BAKED2) bakeOne(o); });
  root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root, true); if (box.isEmpty()) box.set(new THREE.Vector3(-.5, 0, -.5), new THREE.Vector3(.5, 1, .5));
  return { key, scene: root, clips: g.animations || [], skinned: hasSkin(root), tris, box, size: box.getSize(new THREE.Vector3()), center: box.getCenter(new THREE.Vector3()) };
}
const hasSkin = r => { let s = false; r.traverse(o => { if (o.isSkinnedMesh) s = true; }); return s; };
const canBake = o => { const m = o.material, g = o.geometry; return !!m && m.isMeshStandardMaterial && !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.emissiveMap && !m.alphaMap && !m.transparent && !m.alphaTest && !(m.transmission > 0) && !(m.emissive && m.emissive.getHex() && m.emissiveIntensity) && !g.morphAttributes.position && !g.attributes.color; };
function bakedGeo(o) {
  const g = new THREE.BufferGeometry(), s = o.geometry, n = s.attributes.position.count, m = o.material, c = new Float32Array(n * 3), mr = new Float32Array(n * 2);
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) if (s.attributes[k]) { let a = s.attributes[k]; if (a.isInterleavedBufferAttribute) a = a.clone(); g.setAttribute(k, a); }
  if (!g.attributes.normal) { g.setIndex(s.index); g.computeVertexNormals(); }
  for (let i = 0; i < n; i++) { c[i * 3] = m.color.r; c[i * 3 + 1] = m.color.g; c[i * 3 + 2] = m.color.b; mr[i * 2] = Math.max(.04, m.roughness); mr[i * 2 + 1] = m.metalness; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aMR', new THREE.BufferAttribute(mr, 2)); g.setIndex(s.index || new THREE.BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1)); return g;
}
function bakeOne(o) { const two = o.material.side === THREE.DoubleSide; o.geometry = bakedGeo(o); o.material = two ? BAKED2 : BAKED; }
function bakeSiblings(p) {
  const sets = new Map(); for (const o of p.children) if (o.isMesh && !o.children.length && canBake(o)) { o.updateMatrix(); const k = [o.material.side === THREE.DoubleSide, o.isSkinnedMesh ? o.skeleton.uuid : '', o.matrix.elements.map(v => v.toFixed(5)).join(), !!o.geometry.attributes.skinIndex, o.geometry.attributes.position.constructor.name, o.geometry.attributes.skinIndex?.array.constructor.name, o.geometry.attributes.skinWeight?.array.constructor.name, o.geometry.attributes.skinWeight?.normalized].join('|'); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); }
  for (const l of sets.values()) { if (l.length < 2) continue; let g = null; try { g = mergeGeometries(l.map(bakedGeo)); } catch { } if (!g) continue; const f = l[0], two = f.material.side === THREE.DoubleSide; f.geometry = g; f.material = two ? BAKED2 : BAKED; for (const o of l.slice(1)) p.remove(o); }
}
export function instance(t) { const o = t.skinned ? cloneSkinned(t.scene) : t.scene.clone(true); o.userData.tpl = t; return o; }

// ---- animation ----
const CLIPS = { idle: [/^idle$/i, /idle/i], walk: [/^walk$/i, /walk/i], run: [/^run$/i, /run|gallop|trot/i, /walk/i], jump: [/^jump$/i, /jump|hop/i], attack: [/^attack$/i, /punch|attack|slash|bite|swing|kick/i], hit: [/hit|hurt/i], die: [/die|death/i], roar: [/roar|scream/i], dance: [/dance|cheer/i], wave: [/wave/i], throw: [/throw/i], fly: [/fly/i], crouch: [/crouch|sneak/i], block: [/block/i] };
export const clipFor = (clips, want) => { for (const c of clips) if (c.name === want) return c; for (const re of CLIPS[want] || []) { const c = clips.find(c => re.test(c.name)); if (c) return c; } return null; };
const BONES = { hips: /(^|:)hips$|^root$/i, chest: /(^|:)(chest|spine2)$/i, spine: /(^|:)(spine1|spine)$/i, head: /(^|:)head$/i, armR: /UpperArm_R$|:?RightArm$/i, foreR: /LowerArm_R$|:?RightForeArm$/i, handR: /^Hand_R$|:?RightHand$/i, armL: /UpperArm_L$|:?LeftArm$/i, foreL: /LowerArm_L$|:?LeftForeArm$/i, handL: /^Hand_L$|:?LeftHand$/i, legR: /Thigh_R$|UpperLeg_R$|:?RightUpLeg$/i, legL: /Thigh_L$|UpperLeg_L$|:?LeftUpLeg$/i };
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0);

export class Animator {
  constructor(root, clips) {
    this.root = root; this.clips = clips || []; this.mixer = this.clips.length ? new THREE.AnimationMixer(root) : null; this.acts = new Map(); this.now = null; this.hold = 0; this.over = []; this.bones = {};
    root.traverse(o => { if (o.isBone) for (const k in BONES) if (!this.bones[k] && BONES[k].test(o.name)) this.bones[k] = o; });
  }
  has(n) { return !!clipFor(this.clips, n); }
  play(name, { fade = .18, speed = 1, loop = true, hold = 0, restart = false } = {}) {
    if (!this.mixer || (this.hold > 0 && !hold && !restart)) return false; const c = clipFor(this.clips, name); if (!c) return false;
    let a = this.acts.get(c); if (!a) { a = this.mixer.clipAction(c); this.acts.set(c, a); }
    a.timeScale = speed; if (this.now === a && !restart) return true;
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.enabled = true; a.setEffectiveWeight(1); if (this.now && this.now !== a) a.crossFadeFrom(this.now, fade, false); a.play(); this.now = a; this.nowName = name; if (hold) this.hold = hold; return true;
  }
  speed(v) { if (this.now) this.now.timeScale = v; }
  // models without their own attack clip still swing an arm
  swing(time = .32) { if (this.has('attack')) { const c = clipFor(this.clips, 'attack'); this.play('attack', { loop: false, restart: true, speed: Math.max(1, c.duration / Math.max(.25, time * 1.7)), hold: time * 1.4, fade: .06 }); } else this.over.push({ k: 'swing', t: 0, d: time }); }
  flinch() { if (this.has('hit')) { this.play('hit', { loop: false, restart: true, hold: .28, fade: .05, speed: 1.6 }); } else this.over.push({ k: 'flinch', t: 0, d: .25 }); }
  aimGun(on) { this.gun = on; }
  update(dt) {
    if (this.hold > 0) this.hold -= dt; this.mixer?.update(dt); const b = this.bones;
    for (let i = this.over.length - 1; i >= 0; i--) { const o = this.over[i]; o.t += dt; const k = o.t / o.d; if (k >= 1) { this.over.splice(i, 1); continue; } if (o.k === 'swing' && b.armR) { const a = k < .3 ? lerp(0, -2.6, k / .3) : lerp(-2.6, .5, (k - .3) / .7); turnWorld(b.armR, this.root, a); if (b.chest) turnWorld(b.chest, this.root, Math.sin(k * 3.14) * .25); } else if (o.k === 'flinch' && (b.chest || b.spine)) turnWorld(b.chest || b.spine, this.root, -Math.sin(k * 3.14) * .5); }
    if (this.airPose > 0 && !this.has('jump')) { const a = this.airPose; if (b.legL) turnWorld(b.legL, this.root, -.9 * a); if (b.legR) turnWorld(b.legR, this.root, .35 * a); if (b.armL) turnWorld(b.armL, this.root, -1.2 * a); if (b.armR) turnWorld(b.armR, this.root, -.9 * a); }
    if (this.grips) { this.root.updateMatrixWorld(true); reach(b.armR, b.foreR, b.handR, this.grips.r); reach(b.armL, b.foreL, b.handL, this.grips.l); }
  }
}
// turn a bone about the model's own left-right axis
function turnWorld(bone, root, a) { bone.parent.getWorldQuaternion(Q1); root.getWorldQuaternion(Q2); V1.copy(AX).applyQuaternion(Q2).applyQuaternion(Q1.invert()); Q3.setFromAxisAngle(V1.normalize(), a); bone.quaternion.premultiply(Q3); }
// two-bone reach: puts the hand on a point (used to hold weapons)
function reach(A, B, C, target) {
  if (!A || !B || !C || !target) return; const t = target.getWorldPosition(new THREE.Vector3());
  for (let it = 0; it < 3; it++) for (const j of [B, A]) { j.updateWorldMatrix(true, true); j.getWorldPosition(V1); C.getWorldPosition(V2); V3.copy(V2).sub(V1); V4.copy(t).sub(V1); if (V3.lengthSq() < 1e-8 || V4.lengthSq() < 1e-8) continue; Q1.setFromUnitVectors(V3.normalize(), V4.normalize()); j.parent.getWorldQuaternion(Q2); Q3.copy(Q2).invert().multiply(Q1).multiply(Q2); j.quaternion.premultiply(Q3); if (it === 0 && j === B) { /* elbows bend first */ } }
  A.updateWorldMatrix(false, true);
}
