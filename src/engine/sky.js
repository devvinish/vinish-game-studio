// Sky, sun, ambient light, clouds, stars, water and weather.
import * as THREE from 'three';
import { clamp, clamp01, lerp, rad, hexNum } from './util.js';

// Colours through the day: hour, sky top, sky at the horizon, sun colour, sun strength, ambient strength.
const DAY = [
  [0, '#060a1c', '#141d38', '#9db8ff', .55, .5], [4.8, '#0d1533', '#2b2f55', '#9db8ff', .5, .5], [6, '#3a4f8f', '#f0a070', '#ffb27a', 1.5, .7],
  [7.5, '#4f86cf', '#f6d3a8', '#ffd9a8', 2.6, .9], [10, '#3e86d8', '#bfdcf2', '#fff1da', 3.3, 1], [13, '#3a82d8', '#c4dff3', '#fff6e6', 3.5, 1.05],
  [16.5, '#4684cf', '#e6d9c0', '#ffe6bd', 3.2, 1], [18.3, '#45539b', '#ff9a5c', '#ff9d55', 2.4, .8], [19.6, '#232a5e', '#b0566a', '#ff8a6a', 1, .6], [21, '#0a1028', '#1d2746', '#9db8ff', .55, .5], [24, '#060a1c', '#141d38', '#9db8ff', .55, .5],
];
const A = new THREE.Color(), B = new THREE.Color();
export function dayColors(sky) {
  const t = ((+sky.time || 0) % 24 + 24) % 24; let i = 0; while (i < DAY.length - 2 && DAY[i + 1][0] <= t) i++;
  const a = DAY[i], b = DAY[i + 1], k = clamp01((t - a[0]) / (b[0] - a[0]));
  const mix = n => new THREE.Color().copy(A.set(a[n])).lerp(B.set(b[n]), k);
  const night = t < 5.3 || t > 20.2, h = night ? ((t + 12) % 24 - 12) : 0; // at night the light is the moon
  const el = night ? 52 : Math.max(9, Math.sin((t - 5.3) / 14.9 * Math.PI) * 62);
  return {
    top: sky.top ? new THREE.Color(sky.top) : mix(1), horizon: sky.horizon ? new THREE.Color(sky.horizon) : mix(2), sun: sky.sunColor ? new THREE.Color(sky.sunColor) : mix(3),
    sunI: lerp(a[4], b[4], k) * (sky.sunPower ?? 1), amb: lerp(a[5], b[5], k) * (sky.ambient ?? 1), elevation: sky.elevation ?? el, night: night || t < 6.2 || t > 19.4, stars: clamp01(night ? 1 : t < 6.3 ? (6.3 - t) : t > 19.3 ? (t - 19.3) : 0),
  };
}

const SKY_FS = `
uniform vec3 top, horizon, sunDir, sunCol, cloudCol; uniform float clouds, stars, space, t, disc, flatView, asp; varying vec3 vDir; varying vec2 vS;
float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float h3(vec3 p){ return h2(p.xy + p.z*17.13); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }
void main(){
  vec3 d = normalize(vDir); if (flatView > .5) { float a = space*t*.016 + .5; vec3 q = normalize(vec3(vS.x*asp*.55, vS.y*.55, -1.)); d = vec3(q.x, q.y*cos(a) - q.z*sin(a), q.y*sin(a) + q.z*cos(a)); if (space < .5) d = normalize(vec3(vS.x*asp*.5, .35 + vS.y*.3, -1.)); }
  float y = max(d.y, 0.);
  vec3 c = mix(horizon, top, pow(smoothstep(0., .75, y), .62));
  if (d.y < 0.) c = mix(horizon, horizon*.55, clamp(-d.y*2.5,0.,1.));
  float sd = max(dot(d, sunDir), 0.);
  c += sunCol * (pow(sd, 900.)*disc + pow(sd, 60.)*.28 + pow(sd, 7.)*.1);
  if (stars > .01) { vec3 q = floor(d*190.); float s = h3(q); vec3 f = fract(d*190.)-.5; float tw = .7+.3*sin(t*2.+s*90.); c += stars*step(.9965, s)*smoothstep(.45,.05,length(f))*tw*vec3(.9,.95,1.)*mix(smoothstep(-.05,.25,d.y),1.,space); }
  if (space > .5) { float nb = fb(d.xy*2.4+d.z*3.1); float n2b = fb(d.yz*3.+d.x*2.); c += (horizon*pow(nb,3.)*2.2 + top*pow(n2b,3.)*2.)*.8; }
  if (clouds > .01 && d.y > .015) { vec2 p = d.xz/(d.y+.12)*1.15 + t*.006; float n = fb(p); float cv = smoothstep(1.02-clouds*.72, 1.28-clouds*.6, n+.32); float sh = fb(p+sunDir.xz*.18); vec3 cc = mix(cloudCol*.72, cloudCol*1.08, clamp((n-sh)*2.4+.6,0.,1.)); c = mix(c, cc + sunCol*pow(sd,8.)*.12, cv*smoothstep(.015,.2,d.y)*.94); }
  gl_FragColor = vec4(c, 1.);
}`;
export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.u = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, cloudCol: { value: new THREE.Color() }, clouds: { value: .4 }, stars: { value: 0 }, space: { value: 0 }, t: { value: 0 }, disc: { value: 6 }, flatView: { value: 0 }, asp: { value: 1 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false, vertexShader: 'uniform float flatView; varying vec3 vDir; varying vec2 vS; void main(){ vS = position.xy; vDir = (modelMatrix*vec4(position,0.)).xyz; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = flatView > .5 ? vec4(position.xy, 1., 1.) : p.xyww; }', fragmentShader: SKY_FS });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1000; this.mesh.name = '__sky'; this.mesh.onBeforeRender = (r, s, cam) => { const f = cam.isOrthographicCamera ? 1 : 0; if (f) this.u.asp.value = (cam.right - cam.left) / (cam.top - cam.bottom); this.u.flatView.value = f; this.mat.uniformsNeedUpdate = true; }; /* a flat camera has no horizon, so the sky fills the screen */ scene.add(this.mesh);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .03; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(this.hemi);
    this.pmrem = new THREE.PMREMGenerator(renderer); this.shadowSize = 60; this.dir = new THREE.Vector3(0, 1, 0);
    this.envScene = new THREE.Scene(); this.envMesh = new THREE.Mesh(this.mesh.geometry, this.mat); this.envScene.add(this.envMesh);
  }
  set(world) {
    const s = world.sky || {}, f = world.fog || {}, c = dayColors(s), u = this.u; u.flatView.value = 0; this.def = s;
    const el = rad(c.elevation), az = rad(s.azimuth ?? 40); this.dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    u.top.value.copy(c.top); u.horizon.value.copy(c.horizon); u.sunDir.value.copy(this.dir); u.sunCol.value.copy(c.sun).multiplyScalar(c.night ? .25 : .9); u.disc.value = c.night ? 9 : 7;
    u.clouds.value = s.kind === 'space' || s.kind === 'plain' ? 0 : s.clouds ?? .45; u.cloudCol.value.set(s.cloudColor || '#ffffff').lerp(c.horizon, c.night ? .8 : .25); if (c.night) u.cloudCol.value.multiplyScalar(.6);
    u.stars.value = s.kind === 'space' ? 1 : s.kind === 'plain' ? 0 : c.stars * (s.starPower ?? 1); u.space.value = s.kind === 'space' ? 1 : 0;
    this.sun.color.copy(c.sun); this.sun.intensity = c.sunI; this.sun.castShadow = s.shadows !== false;
    this.hemi.color.copy(c.top).lerp(new THREE.Color('#ffffff'), .45); this.hemi.groundColor.copy(c.horizon).multiplyScalar(.45); this.hemi.intensity = c.amb * .85;
    this.fogColor = new THREE.Color(f.color || 0).copy(f.color ? new THREE.Color(f.color) : c.horizon);
    this.scene.fog = f.on === false ? null : new THREE.Fog(this.fogColor, f.near ?? 90, f.far ?? 420); this.scene.background = null;
    const old = this.env; this.envMesh.frustumCulled = false; this.env = this.pmrem.fromScene(this.envScene, 0, .1, 100); this.scene.environment = this.env.texture; this.scene.environmentIntensity = (s.reflect ?? 1) * (c.night ? .7 : .5); old?.dispose();
    this.follow(this.focus || new THREE.Vector3());
  }
  follow(p, size) { // the shadow follows the player so it stays sharp
    if (size) this.shadowSize = size; this.focus = (this.focus || new THREE.Vector3()).copy(p); const r = this.shadowSize, step = r * 2 / 2048 * 8, cam = this.sun.shadow.camera;
    const x = Math.round(p.x / step) * step, z = Math.round(p.z / step) * step;
    this.sun.target.position.set(x, p.y, z); this.sun.position.set(x, p.y, z).addScaledVector(this.dir, 160); this.sun.target.updateMatrixWorld();
    if (cam.right !== r) { cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 10; cam.far = 380; cam.updateProjectionMatrix(); }
  }
  update(dt) { this.u.t.value += dt; }
  dispose() { this.pmrem.dispose(); this.env?.dispose(); this.scene.remove(this.mesh, this.sun, this.sun.target, this.hemi); }
}

export class Water {
  constructor(scene) { this.scene = scene; this.u = { t: { value: 0 }, wave: { value: .3 } }; }
  set(w, size) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } this.def = w; if (!w?.on) return;
    const m = new THREE.MeshStandardMaterial({ color: w.color || '#2f86a8', roughness: .12, metalness: .05, transparent: true, opacity: w.opacity ?? .82 }); this.u.wave.value = w.waves ?? .3;
    m.onBeforeCompile = s => {
      s.uniforms.uT = this.u.t; s.uniforms.uWave = this.u.wave;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvWp = (modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; uniform float uT, uWave;
float wh(vec2 p){ p=fract(p*vec2(.1031,.103)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y); }
float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y); }
float wv(vec2 p){ return wn(p*.35+uT*.35)+wn(p*.8-uT*.5)*.5+wn(p*2.1+uT*.8)*.22; }`)
        .replace('#include <normal_fragment_maps>', `vec2 q=vWp.xz; float e=.12, h0=wv(q); vec3 wnm=normalize(vec3((h0-wv(q+vec2(e,0)))/e*uWave,1.,(h0-wv(q+vec2(0,e)))/e*uWave)); normal=normalize((viewMatrix*vec4(wnm,0.)).xyz);`)
        .replace('#include <opaque_fragment>', `outgoingLight += vec3(smoothstep(1.28,1.55,h0)*uWave*.6);\n#include <opaque_fragment>`);
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 7, size * 7).rotateX(-Math.PI / 2), m); this.mesh.position.y = w.level ?? 0; this.mesh.receiveShadow = true; this.mesh.renderOrder = 2; this.mesh.name = '__water'; this.scene.add(this.mesh);
  }
  update(dt) { this.u.t.value += dt; }
}

// Rain, snow, leaves, dust, embers: one cloud of points that wraps round the camera, moved on the graphics card.
export const WEATHER = { none: 'Clear', rain: 'Rain', snow: 'Snow', leaves: 'Falling leaves', petals: 'Falling petals', dust: 'Dust in the air', embers: 'Glowing embers', fireflies: 'Fireflies', bubbles: 'Bubbles' };
const WX = { rain: [2600, 26, 0, '#bcd4ec', 1], snow: [2200, 2.6, 1.2, '#ffffff', 2], leaves: [260, 1.7, 2.2, '#d98a32', 3], petals: [320, 1.3, 2, '#ffc2d8', 3], dust: [420, .12, .7, '#fff0cf', 1.1], embers: [340, -1.7, 1.6, '#ff8a3c', 1.6], fireflies: [120, .05, 1.8, '#d8ff7a', 2.6], bubbles: [260, -1.1, .9, '#d8f4ff', 2.4] };
export class Weather {
  constructor(scene) { this.scene = scene; this.u = { t: { value: 0 }, cam: { value: new THREE.Vector3() }, col: { value: new THREE.Color() }, fall: { value: 1 }, sway: { value: 0 }, wind: { value: new THREE.Vector2() }, sz: { value: 1 }, streak: { value: 0 }, box: { value: 44 }, glow: { value: 0 }, amt: { value: 1 }, vh: { value: 600 } }; }
  set(w) {
    if (this.obj) { this.scene.remove(this.obj); this.obj.geometry.dispose(); this.obj.material.dispose(); this.obj = null; } this.def = w; const k = WX[w?.type]; if (!k) return;
    const [n0, fall, sway, col, sz] = k, n = Math.round(n0 * clamp(w.amount ?? 1, .05, 3)), rain = w.type === 'rain', u = this.u;
    u.fall.value = fall; u.sway.value = sway; u.col.value.set(w.color || col); u.sz.value = sz; u.streak.value = rain ? 1 : 0; u.wind.value.set(w.windX ?? 1, w.windZ ?? .4); u.glow.value = /embers|fireflies/.test(w.type) ? 1 : 0;
    const g = new THREE.BufferGeometry(), v = rain ? 2 : 1, a = new Float32Array(n * v * 3), s = new Float32Array(n * v * 2);
    for (let i = 0; i < n; i++) { const p = [Math.random(), Math.random(), Math.random()], r = Math.random(); for (let j = 0; j < v; j++) { a.set(p, (i * v + j) * 3); s[(i * v + j) * 2] = r; s[(i * v + j) * 2 + 1] = j; } }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('sd', new THREE.BufferAttribute(s, 2));
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: u.glow.value ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: `uniform float t,fall,sway,sz,streak,box,vh; uniform vec2 wind; uniform vec3 cam; attribute vec2 sd; varying float vA; varying float vS;
      void main(){ float r=sd.x; vec3 p=position*box; float f=fall*(.75+.5*r); p.y-=t*f; p.xz+=wind*t*(.4+r*.6); p.x+=sin(t*(.6+r)+r*40.)*sway*.6; p.z+=cos(t*(.5+r*.8)+r*70.)*sway*.6; p=mod(p-cam,box)-box*.5+cam; if(streak>.5) { p.y+=sd.y*.75; p.xz-=wind*sd.y*.03; }
      vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float d=-mv.z; vA=smoothstep(box*.5,box*.32,d)*smoothstep(.4,1.6,d); vS=r; gl_PointSize=clamp(sz*(.6+r*.8)*vh*.045/max(d,.5),1.5,26.); }`,
      fragmentShader: `uniform vec3 col; uniform float glow,streak,t; varying float vA,vS; void main(){ float a=vA; if(streak<.5){ float d=length(gl_PointCoord-.5)*2.; a*=smoothstep(1.,glow>.5?0.:.55,d); } else a*=.36; if(glow>.5) a*=.55+.45*sin(t*3.+vS*50.); gl_FragColor=vec4(col*(1.+glow),a); }` });
    this.obj = rain ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); this.obj.frustumCulled = false; this.obj.renderOrder = 5; this.obj.name = '__weather'; this.scene.add(this.obj);
  }
  update(dt, cam, vh) { this.u.t.value += dt; this.u.cam.value.copy(cam.position); this.u.vh.value = vh || 600; }
}
