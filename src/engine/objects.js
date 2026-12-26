// Turns one object of a project into something that can be drawn: shapes, models, lights, pictures, words, effects, zones.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { groundDetail } from './textures.js';
import { instance } from './models.js';
import { rad } from './util.js';
import { buildFlat } from './flat.js';

export const SHAPES = { box: 'Box', round: 'Rounded box', sphere: 'Ball', cylinder: 'Cylinder', cone: 'Cone', capsule: 'Capsule', ramp: 'Ramp', plane: 'Flat plane', ring: 'Ring', disc: 'Disc', pyramid: 'Pyramid', stairs: 'Stairs', tube: 'Tube', star: 'Star', heart: 'Heart', arrow: 'Arrow', gem: 'Gem' };
const geos = new Map();
const outline = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return s; };
const extrude = (s, d = .24) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 18 }); g.translate(0, .5, -d / 2); return g; };
export function shapeGeometry(k) { // every shape is 1 m big and stands on y = 0
  if (geos.has(k)) return geos.get(k); let g;
  if (k === 'round') g = new RoundedBoxGeometry(1, 1, 1, 4, .1).translate(0, .5, 0); else if (k === 'sphere') g = new THREE.SphereGeometry(.5, 40, 24).translate(0, .5, 0); else if (k === 'cylinder') g = new THREE.CylinderGeometry(.5, .5, 1, 40).translate(0, .5, 0);
  else if (k === 'cone') g = new THREE.ConeGeometry(.5, 1, 40).translate(0, .5, 0); else if (k === 'capsule') g = new THREE.CapsuleGeometry(.25, .5, 8, 24).translate(0, .5, 0); else if (k === 'plane') g = new THREE.BoxGeometry(1, .04, 1).translate(0, .02, 0);
  else if (k === 'ring') g = new THREE.TorusGeometry(.42, .08, 16, 48).translate(0, .5, 0); else if (k === 'disc') g = new THREE.CylinderGeometry(.5, .5, .12, 48).translate(0, .06, 0); else if (k === 'pyramid') g = new THREE.ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0);
  else if (k === 'tube') { const s = new THREE.Shape(); s.absarc(0, 0, .5, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, .4, 0, Math.PI * 2, true); s.holes.push(h); g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2); }
  else if (k === 'ramp') { const s = outline([[-.5, 0], [.5, 0], [.5, 1]]); g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5).rotateY(-Math.PI / 2); }
  else if (k === 'stairs') { const p = [[-.5, 0], [.5, 0], [.5, 1]]; for (let i = 5; i >= 0; i--) { p.push([i / 6 - .5 + 0, (i + 1) / 6]); if (i) p.push([i / 6 - .5, i / 6]); } g = new THREE.ExtrudeGeometry(outline(p), { depth: 1, bevelEnabled: false }).translate(0, 0, -.5).rotateY(-Math.PI / 2); }
  else if (k === 'star') { const p = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .22 : .5; p.push([Math.cos(a) * r, Math.sin(a) * r]); } g = extrude(outline(p)); }
  else if (k === 'heart') { const s = new THREE.Shape(); s.moveTo(0, -.45); s.bezierCurveTo(-.65, .02, -.5, .5, -.22, .46); s.bezierCurveTo(-.08, .44, 0, .32, 0, .24); s.bezierCurveTo(0, .32, .08, .44, .22, .46); s.bezierCurveTo(.5, .5, .65, .02, 0, -.45); g = extrude(s); }
  else if (k === 'arrow') { g = extrude(outline([[-.12, -.5], [.12, -.5], [.12, .05], [.35, .05], [0, .5], [-.35, .05], [-.12, .05]]), .16); g.translate(0, -.5, 0).rotateX(Math.PI / 2).translate(0, .1, 0); }
  else if (k === 'gem') g = new THREE.OctahedronGeometry(.5).translate(0, .5, 0); else g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  if (/star|gem/.test(k)) g = g.toNonIndexed(), g.computeVertexNormals(); geos.set(k, g); return g;
}
const mats = new Map(); let chev = new Map();
function chevron(color = '#26e0ff') { if (chev.has(color)) return chev.get(color); const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#0c1420'; g.fillRect(0, 0, 256, 512); g.strokeStyle = color; g.lineWidth = 34; g.lineJoin = 'miter'; for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(24, i * 128 + 100); g.lineTo(128, i * 128 + 10); g.lineTo(232, i * 128 + 100); g.stroke(); } g.fillStyle = color; g.fillRect(0, 0, 8, 512); g.fillRect(248, 0, 8, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; chev.set(color, t); return t; }
export function shapeMaterial(d) {
  const k = [d.color, d.look, d.rough, d.metal, d.glow, d.opacity, d.tile, d.scale?.join()].join('|'); if (mats.has(k)) return mats.get(k);
  const m = new THREE.MeshStandardMaterial({ color: d.color || '#7fa8c9', roughness: d.rough ?? .7, metalness: d.metal ?? 0 }); if (d.glow) { m.emissive.set(d.color || '#ffffff'); m.emissiveIntensity = d.glow; } if (d.opacity != null && d.opacity < 1) { m.transparent = true; m.opacity = d.opacity; m.depthWrite = d.opacity > .6; }
  if (d.look === 'chevron') { const t = chevron(d.color); m.map = t; m.color.set('#ffffff'); m.emissive.set('#ffffff'); m.emissiveMap = t; m.emissiveIntensity = d.glow || .6; m.userData.scroll = t; }
  else if (d.look && d.look !== 'plain') { // the texture is laid on in world size from three sides, so stretched blocks never smear
    const t = groundDetail(d.look), s = 1 / (d.tile || 3); m.onBeforeCompile = sh => { sh.uniforms.tDet = { value: t }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp; varying vec3 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 osc=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz)); vOp=position*osc; vOn=normal/osc;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp; varying vec3 vOn; uniform sampler2D tDet;').replace('#include <map_fragment>', `vec3 bw=pow(abs(normalize(vOn)),vec3(6.)); bw/=bw.x+bw.y+bw.z; vec3 op=vOp*${s.toFixed(4)}; float dt=texture2D(tDet,op.zy).r*bw.x+texture2D(tDet,op.xz).r*bw.y+texture2D(tDet,op.xy).r*bw.z; diffuseColor.rgb*=dt*1.75;`); }; m.customProgramCacheKey = () => 'tri' + s.toFixed(4);
  }
  mats.set(k, m); return m;
}

export function textTexture(d) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), px = 96, font = `${d.bold === false ? 500 : 800} ${px}px ${FONTS[d.font]?.css || FONTS.clean.css}`; g.font = font; const lines = String(d.text ?? 'Text').split('\n').slice(0, 12), w = Math.max(8, ...lines.map(l => g.measureText(l).width)) + 48, h = lines.length * px * 1.15 + 36; c.width = Math.min(2048, w); c.height = h;
  if (d.back) { g.fillStyle = d.back; g.beginPath(); g.roundRect(0, 0, c.width, h, 26); g.fill(); } g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => { const y = 18 + px * 1.15 * (i + .5); if (d.outline) { g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = d.outline; g.strokeText(l, c.width / 2, y, c.width - 24); } g.fillStyle = d.color || '#ffffff'; g.fillText(l, c.width / 2, y, c.width - 24); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, w: c.width / px, h: c.height / px };
}
export const FONTS = { clean: { label: 'Clean', css: '"Avenir Next","Segoe UI",system-ui,sans-serif' }, round: { label: 'Rounded', css: 'ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold","Nunito",system-ui,sans-serif' }, narrow: { label: 'Narrow', css: '"Avenir Next Condensed","Roboto Condensed","Arial Narrow",Impact,sans-serif' }, heavy: { label: 'Heavy', css: 'Impact,"Haettenschweiler","Anton","Arial Black",sans-serif' }, serif: { label: 'Book', css: 'Georgia,"Iowan Old Style","Times New Roman",serif' }, mono: { label: 'Computer', css: 'ui-monospace,"SF Mono",Menlo,Consolas,monospace' } };

export const LIGHTS = { point: 'Lamp', spot: 'Spotlight' };
// returns an Object3D whose own position, turn and size are set by the caller
export function buildObject(d, assets, { editor = false, flat = null } = {}) { // flat: 'side' or 'top' for 2D levels
  if (flat) { const f = buildFlat(d, assets, { editor, side: flat === 'side' }); if (f) return f; }
  const root = new THREE.Group(); root.name = d.name || d.type; const add = o => { root.add(o); return o; };
  const ghost = (color, geo, o = .22) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false })); m.userData.helper = true; const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .9 })); e.userData.helper = true; root.add(m, e); };
  if (d.type === 'shape') { const m = add(new THREE.Mesh(shapeGeometry(d.shape), shapeMaterial(d))); m.castShadow = d.shadow !== false && !(d.opacity < .6); m.receiveShadow = true; }
  else if (d.type === 'model') { const t = assets.peek(d.asset, d.mats); if (t) add(instance(t)); else if (editor) ghost('#8899aa', shapeGeometry('box')); }
  else if (d.type === 'light') {
    const c = d.color || '#ffd9a0', p = d.power ?? 30, r = d.range ?? 14; let l; if (d.light === 'spot') { l = new THREE.SpotLight(c, p * 2, r, rad(d.angle ?? 35), .5, 1.6); l.target.position.set(0, -1, 0); root.add(l.target); } else l = new THREE.PointLight(c, p, r, 1.7); root.add(l); root.userData.light = l;
    if (editor) { const m = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 12), new THREE.MeshBasicMaterial({ color: c })); m.userData.helper = true; root.add(m); }
  } else if (d.type === 'sprite') {
    const t = assets.done.get(d.asset), m = new THREE.MeshBasicMaterial({ map: t || null, transparent: true, alphaTest: .02, side: THREE.DoubleSide, color: d.color || '#ffffff', opacity: d.opacity ?? 1, depthWrite: d.flat !== true, toneMapped: false }), img = t?.image, a = img ? (img.naturalWidth || img.width) / (img.naturalHeight || img.height) : 1; const fr = Math.max(1, d.frames || 1);
    if (t && fr > 1) { m.map = t.clone(); m.map.repeat.set(1 / fr, 1); m.map.needsUpdate = true; } const g = new THREE.PlaneGeometry(a / fr, 1); if (d.flat) g.rotateX(-Math.PI / 2).rotateY(Math.PI); else g.translate(0, .5, 0); const s = add(new THREE.Mesh(g, m)); s.userData.sprite = d.flat ? 'flat' : d.face === false ? 'card' : 'face'; root.userData.sprite = s; root.userData.frames = fr;
  } else if (d.type === 'text') { const { t, w, h } = textTexture(d), s = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, toneMapped: false, alphaTest: .08 }))); s.userData.sprite = d.face && !flat ? 'face' : 'card'; root.userData.sprite = s; if (flat) { s.material.depthTest = false; s.material.depthWrite = false; if (flat === 'top') s.rotation.x = -Math.PI / 2; } }
  else if (d.type === 'vfx') { root.userData.vfx = d; if (editor) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.18), new THREE.MeshBasicMaterial({ color: '#ff8c3a', wireframe: true })); m.userData.helper = true; root.add(m); } }
  else if (editor) {
    if (d.type === 'zone') ghost('#35c98a', shapeGeometry('box'), .16); else if (d.type === 'sound') ghost('#5aa9ff', new THREE.SphereGeometry(.35, 12, 8)); else if (d.type === 'spawn') { ghost('#ffb84d', new THREE.CylinderGeometry(.5, .5, .1, 24)); const a = new THREE.Mesh(shapeGeometry('arrow'), new THREE.MeshBasicMaterial({ color: '#ffb84d' })); a.userData.helper = true; root.add(a); }
    else if (d.type === 'path') { const P = (d.points || []).map(p => new THREE.Vector3(...p)); if (P.length > 1) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: '#c98cff' })); l.userData.helper = true; root.add(l); } const m = new THREE.Mesh(new THREE.OctahedronGeometry(.3), new THREE.MeshBasicMaterial({ color: '#c98cff' })); m.userData.helper = true; root.add(m); } else if (d.type === 'group') ghost('#8f9aa8', new THREE.OctahedronGeometry(.25)); else ghost('#8f9aa8', new THREE.BoxGeometry(.4, .4, .4));
  }
  return root;
}
export const place = (o, d) => { const p = d.pos || [0, 0, 0], r = d.rot || [0, 0, 0], s = d.scale || [1, 1, 1]; o.position.set(p[0], p[1], p[2]); o.rotation.set(rad(r[0]), rad(r[1]), rad(r[2]), 'YXZ'); o.scale.set(s[0] || .001, s[1] || .001, s[2] || .001); };
