// A thick line round the shape of everything that is selected, also where something stands in front of it.
import * as THREE from 'three';
const LAYER = 30;
export class Outline {
  constructor(r) {
    this.r = r; this.rt = new THREE.WebGLRenderTarget(4, 4); this.solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, toneMapped: false }); this.v = new THREE.Vector2();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { m: { value: this.rt.texture }, px: { value: this.v }, k: { value: 1 }, c: { value: new THREE.Vector3(1, .64, .12) } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
      // the bright line, then a thin dark one outside it, so it shows on any colour
      fragmentShader: 'uniform sampler2D m; uniform vec2 px; uniform float k; uniform vec3 c; varying vec2 vU; float ring(float r){ float a=0.; for(int i=0;i<16;i++){ float t=float(i)*.392699; a=max(a,texture2D(m,vU+vec2(cos(t),sin(t))*r*k/px).a); } return a; } void main(){ float s=smoothstep(.25,.75,texture2D(m,vU).a); float a=max(ring(1.4),ring(2.8)), b=ring(4.4); float line=smoothstep(.2,.7,a), edge=smoothstep(.2,.7,b)*.75; float o=max(line,edge)*(1.-s); if(o<.01) discard; gl_FragColor=vec4(mix(vec3(.03,.04,.07),c,line),o); }' }));
    this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
  }
  draw(scene, cam, roots, flat) {
    const r = this.r, list = [], lights = []; for (const root of roots) root.traverse(o => { if ((o.isMesh || o.isSprite) && !o.userData.helper) { const m = [].concat(o.material)[0]; list.push([o, o.material, o.layers.mask]); o.layers.enable(LAYER); if (!flat && o.isMesh && !m.transparent && !m.alphaTest) o.material = this.solid; } }); if (!list.length) return;
    r.getDrawingBufferSize(this.v); if (this.rt.width !== this.v.x || this.rt.height !== this.v.y) this.rt.setSize(this.v.x, this.v.y); this.quad.material.uniforms.k.value = r.getPixelRatio();
    scene.traverse(o => { if (o.isLight) { lights.push([o, o.layers.mask]); o.layers.enable(LAYER); } }); // same lights, so no material has to be made again
    const mask = cam.layers.mask, bg = scene.background, sh = r.shadowMap.autoUpdate, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), auto = r.autoClear;
    try { cam.layers.set(LAYER); scene.background = null; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.autoClear = true; r.clear(); r.render(scene, cam); }
    finally { r.setRenderTarget(null); r.setClearColor(cc, ca); scene.background = bg; r.shadowMap.autoUpdate = sh; cam.layers.mask = mask; for (const [o, m, l] of list) { o.material = m; o.layers.mask = l; } for (const [o, l] of lights) o.layers.mask = l; }
    r.autoClear = false; r.render(this.qs, this.qc); r.autoClear = auto;
  }
  dispose() { this.rt.dispose(); this.quad.material.dispose(); this.quad.geometry.dispose(); this.solid.dispose(); }
}
