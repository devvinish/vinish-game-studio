// The final look: glow, then exposure, contrast, colour strength and dark corners in one last pass.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
const GRADE = { uniforms: { tDiffuse: { value: null }, expo: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, vig: { value: .25 }, tint: { value: new THREE.Color('#fff') }, hurt: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D tDiffuse; uniform float expo,sat,con,vig,hurt; uniform vec3 tint; varying vec2 vU;
vec3 aces(vec3 v){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=a*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); return clamp(b*v,0.,1.); }
void main(){ vec3 c=texture2D(tDiffuse,vU).rgb*expo*tint*1.18; c=aces(c); c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),c)); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=(c-.5)*con+.5; vec2 q=vU-.5; float d=dot(q,q); c*=1.-vig*smoothstep(.12,.62,d*1.25); c=mix(c,vec3(.75,.05,.05),hurt*smoothstep(.08,.5,d)); gl_FragColor=vec4(c,1.); }` };
const CLEAN = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vU; void main(){ vec4 c=texture2D(tDiffuse,vU); bvec4 b=bvec4(c.r>=0.&&c.r<1e4,c.g>=0.&&c.g<1e4,c.b>=0.&&c.b<1e4,true); gl_FragColor=vec4(b.x?c.r:0.,b.y?c.g:0.,b.z?c.b:0.,1.); }' }; // a broken pixel (from a faulty model) would spread over the whole picture
export class Post {
  constructor(renderer, scene) { this.r = renderer; this.scene = scene; this.low = false; const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(renderer, rt); this.rp = new RenderPass(scene, null); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .5, 1); this.gr = new ShaderPass(GRADE); this.comp.addPass(this.rp); this.comp.addPass(new ShaderPass(CLEAN)); this.comp.addPass(this.bloom); this.comp.addPass(this.gr); renderer.toneMapping = THREE.NoToneMapping; }
  set(w) { const l = w?.look || {}, s = w?.sky || {}; this.bloom.enabled = !this.low && (l.bloom ?? .25) > 0; this.bloom.strength = l.bloom ?? .25; this.bloom.threshold = l.bloomFrom ?? 1; this.bloom.radius = .55; const u = this.gr.uniforms; u.expo.value = s.exposure ?? 1; u.sat.value = l.saturation ?? 1.08; u.con.value = l.contrast ?? 1.04; u.vig.value = l.vignette ?? .28; u.tint.value.set(l.tint || '#ffffff'); }
  size(w, h, pr) { this.comp.setPixelRatio(pr); this.comp.setSize(w, h); this.bloom.setSize(Math.max(2, w * pr / 2 | 0), Math.max(2, h * pr / 2 | 0)); }
  render(cam) { this.rp.camera = cam; this.comp.render(); }
  dispose() { this.comp.dispose(); }
}
