// Small pictures of 3D models, drawn here in the browser one after another, for models that come without a picture.
import * as THREE from 'three';
const S = 144, made = new Map(); let R, scene, cam, line = Promise.resolve();
const setup = () => { R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); R.setSize(S, S, false); R.toneMapping = THREE.ACESFilmicToneMapping; scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight('#ffffff', '#8a90a0', 2.2)); const l = new THREE.DirectionalLight('#fff4e0', 2.8); l.position.set(3, 5, 4); scene.add(l); cam = new THREE.PerspectiveCamera(28, 1, .01, 5000); };
export function modelPicture(assets, key) { // resolves to a picture address
  if (!made.has(key)) { const p = line.then(async () => { await assets.model(key); const o = assets.make(key), root = o.isObject3D ? o : o.root || o.scene; if (!R) setup(); scene.add(root); root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(root), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2 || 1; cam.position.set(.75, .5, 1).normalize().multiplyScalar(r / Math.sin(Math.PI / 180 * 14) * .92).add(c); cam.near = r / 50; cam.far = r * 30; cam.updateProjectionMatrix(); cam.lookAt(c); R.render(scene, cam); scene.remove(root); return R.domElement.toDataURL('image/webp', .85); }); made.set(key, p); p.catch(() => made.delete(key)); line = p.catch(() => { }).then(() => new Promise(r => setTimeout(r, 0))); }
  return made.get(key);
}
