// Sound effects, loops, engine sound and a small music maker that composes from a style, a key and a number.
import { rng, clamp, lerp } from './util.js';

export const MUSIC = { none: 'No music', drive: 'Fast drive', action: 'Action', arcade: 'Arcade', adventure: 'Adventure', calm: 'Calm', puzzle: 'Thinking', spooky: 'Spooky', space: 'Deep space', boss: 'Boss fight', happy: 'Happy day' };
//            bpm, scale, chords, drums, bass, arp, pad, lead
const STYLE = {
  drive: [138, 'min', [0, 5, 2, 6], 'four', 'eight', 'fast', .5, 'saw'], action: [150, 'min', [0, 0, 5, 6], 'break', 'eight', 'mid', .35, 'square'], arcade: [132, 'maj', [0, 4, 5, 3], 'four', 'oct', 'fast', .3, 'square'],
  adventure: [104, 'maj', [0, 3, 5, 4], 'light', 'root', 'mid', .7, 'tri'], calm: [78, 'maj', [0, 5, 3, 4], 'none', 'root', 'slow', .9, 'tri'], puzzle: [96, 'maj', [0, 2, 3, 4], 'tick', 'root', 'slow', .6, 'bell'],
  spooky: [82, 'harm', [0, 5, 1, 4], 'tick', 'root', 'slow', .8, 'bell'], space: [90, 'min', [0, 2, 5, 3], 'light', 'root', 'mid', 1, 'bell'], boss: [160, 'harm', [0, 0, 1, 4], 'break', 'eight', 'fast', .4, 'saw'], happy: [120, 'maj', [0, 5, 3, 4], 'four', 'oct', 'mid', .4, 'bell'],
};
const SC = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11] }, PENTA = { maj: [0, 1, 2, 4, 5], min: [0, 2, 3, 4, 6], harm: [0, 2, 3, 4, 5] };

export class Sound {
  constructor(assets) { this.assets = assets; this.buf = new Map(); this.vol = { master: .9, music: .55, sfx: .9 }; this.loops = new Set(); this.last = new Map(); }
  start() { // browsers only allow sound after a click or key press
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(), g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    this.limit = c.createDynamicsCompressor(); this.limit.threshold.value = -8; this.limit.ratio.value = 12; this.limit.attack.value = .003; this.limit.release.value = .18; this.master = g(0); this.master.connect(this.limit).connect(c.destination); this.sfx = g(1); this.music = g(1); this.sfx.connect(this.master); this.music.connect(this.master);
    const len = c.sampleRate * 1.8 | 0, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch), r = rng(ch + 5); for (let i = 0; i < len; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / len, 3.2); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = g(.5); this.rev.connect(rg).connect(this.music); const nb = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0), r = rng(3); for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
    this.setVol(); if (this.want) this.playMusic(this.want); for (const q of this.queued || []) q(); this.queued = null;
  }
  setVol(v) { Object.assign(this.vol, v); if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, t, .03); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, .03); this.music.gain.setTargetAtTime(this.vol.music * (this.duck || 1), t, .08); }
  async load(key) { if (!key || this.buf.has(key)) return this.buf.get(key); const p = this.assets.read(key).then(b => this.decode(b)).then(b => { this.buf.set(key, b); return b; }).catch(e => { this.buf.delete(key); this.assets.onfail?.(key, e); return null; }); this.buf.set(key, p); return p; }
  decode(b) { const c = this.ctx || (this.off ||= new OfflineAudioContext(2, 2, 44100)); return c.decodeAudioData(b.slice(0)); }
  play(key, { vol = 1, rate = 1, vary = .05, gap = .035, loop = false, pan = 0, bus } = {}) {
    if (!key || !this.ctx) return null; const b = this.buf.get(key); if (!b) { this.load(key).then(x => x && loop === false && this.play(key, { vol, rate, vary, gap, pan })); return null; } if (!b.duration) return null; const t = this.ctx.currentTime; if (!loop && t - (this.last.get(key) || -1) < gap) return null; this.last.set(key, t);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol; let out = g; if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); out = p; } s.connect(g); out.connect(bus || this.sfx); s.start(); return { s, g, set: (v, r) => { const n = this.ctx.currentTime; if (v != null) g.gain.setTargetAtTime(v, n, .05); if (r != null) s.playbackRate.setTargetAtTime(r, n, .05); }, stop: (f = .1) => { const n = this.ctx.currentTime; g.gain.setTargetAtTime(0, n, f / 3); try { s.stop(n + f + .1); } catch { } } };
  }
  loop(key, vol = .5, rate = 1) { // a loop that starts as soon as it can and can be changed or stopped later
    const h = { v: vol, r: rate, dead: false, set(v, r) { if (v != null) this.v = v; if (r != null) this.r = r; this.p?.set(this.v, this.r); }, stop: f => { h.dead = true; h.p?.stop(f); this.loops.delete(h); } }; this.loops.add(h); const go = () => this.load(key).then(() => { if (!h.dead) h.p = this.play(key, { loop: true, vol: h.v, rate: h.r, vary: 0 }); }); if (this.ctx) go(); else (this.queued ||= []).push(go); return h;
  }
  stopLoops() { for (const h of [...this.loops]) h.stop(.15); }
  playMusic(m) { if (typeof m === 'string') m = m.includes(':') ? { track: m } : { style: m }; this.want = m; if (!this.ctx) return; this.stopMusic(true); this.want = m; if (!m || m.style === 'none') return; if (m.track) { this.load(m.track).then(b => { if (b && this.want === m) this.track = this.play(m.track, { loop: true, vol: m.vol ?? .8, vary: 0, bus: this.music }); }); return; } if (STYLE[m.style]) this.song = new Song(this, m); }
  stopMusic(quick) { this.song?.stop(quick ? .3 : 1.2); this.song = null; this.track?.stop(.6); this.track = null; this.want = null; }
  pause(on) { if (!this.ctx) return; on ? this.ctx.suspend() : this.ctx.resume(); }
  dispose() { this.song?.stop(0); try { this.ctx?.close(); } catch { } }
}

class Song {
  constructor(snd, m) {
    const c = this.c = snd.ctx, S = STYLE[m.style]; this.S = S; this.snd = snd; this.out = c.createGain(); this.out.gain.value = 0; this.out.gain.setTargetAtTime((m.vol ?? .8) * .5, c.currentTime, .4); this.out.connect(snd.music); this.wet = c.createGain(); this.wet.gain.value = .35; this.wet.connect(snd.rev); this.bpm = S[0] * (m.speed || 1); this.root = 45 + (m.key ?? 0); this.scale = SC[S[1]]; const r = this.r = rng(m.seed || 7);
    const P = PENTA[S[1]]; const phrase = () => { let q = r.int(0, 3); return Array.from({ length: 16 }, (_, i) => { if (r() > (i % 4 === 0 ? .85 : i % 2 === 0 ? .5 : .16)) return null; q = clamp(q + r.int(-2, 2), 0, 7); return P[q % 5] + 7 * Math.floor(q / 5); }); }; const a = phrase(), b = phrase(), d = phrase(); this.lead = [a, b, a, d]; this.arp = Array.from({ length: 8 }, () => r.int(0, 3)); this.step = 0; this.next = c.currentTime + .08; this.id = setInterval(() => this.tick(), 60);
  }
  hz(deg, oct = 0) { const n = this.scale.length, o = Math.floor(deg / n); return 440 * Math.pow(2, (this.root + this.scale[((deg % n) + n) % n] + 12 * (o + oct) - 69) / 12); }
  note(f, t, d, { type = 'triangle', v = .2, cut = 2400, q = .7, a = .008, wet = 0, det = 0 } = {}) { const c = this.c, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = type; o.frequency.value = f; o.detune.value = det; l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(180, cut * .35), t + d); l.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + d * .6, d * .22); o.connect(l).connect(g).connect(this.out); if (wet) g.connect(this.wet); o.start(t); o.stop(t + d * 2 + .1); }
  hit(kind, t, v) { const c = this.c, g = c.createGain(); g.connect(this.out); if (kind === 'k') { const o = c.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + .11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .26); o.connect(g); o.start(t); o.stop(t + .3); } else { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.snd.noise; f.type = kind === 's' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 's' ? 1900 : 8200; f.Q.value = .7; const d = kind === 's' ? .16 : kind === 'o' ? .16 : .045; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g); s.start(t, (this.step * .137) % .7, d + .05); if (kind === 's') this.note(190, t, .07, { v: v * .5, type: 'triangle' }); } }
  tick() { const c = this.c, d = 60 / this.bpm / 4; if (c.state !== 'running') return; if (this.next < c.currentTime) this.next = c.currentTime + .05; while (this.next < c.currentTime + .22) { this.play(this.step, this.next, d); this.next += d; this.step++; } }
  play(s, t, d) {
    const [, , ch, dr, ba, ar, pad, ld] = this.S, bar = Math.floor(s / 16), i = s % 16, sec = Math.floor(bar / 4) % 4, deg = ch[bar % ch.length], full = bar >= 4, sw = i % 2 ? d * .06 : 0; t += sw;
    if (dr === 'four') { if (i % 4 === 0) this.hit('k', t, .75); if (i % 8 === 4 && full) this.hit('s', t, .32); if (i % 4 === 2) this.hit('o', t, .1); else if (full) this.hit('h', t, .055); } else if (dr === 'break') { if (i === 0 || i === 6 || i === 10) this.hit('k', t, .78); if (i === 4 || i === 12) this.hit('s', t, .36); if (i % 2 === 0) this.hit('h', t, .08); } else if (dr === 'light') { if (i === 0 || i === 10) this.hit('k', t, .5); if (i === 8 && full) this.hit('s', t, .16); if (i % 4 === 2) this.hit('h', t, .05); } else if (dr === 'tick') { if (i % 4 === 0) this.hit('h', t, .06); if (i === 0) this.hit('k', t, .3); }
    if (bar % 8 === 7 && i >= 12 && dr !== 'none' && dr !== 'tick') this.hit('s', t, .12 + (i - 12) * .06);
    if (ba === 'eight' ? i % 2 === 0 : ba === 'oct' ? i % 4 === 0 || i % 4 === 2 : i === 0 || i === 10) this.note(this.hz(deg, ba === 'oct' && i % 4 === 2 ? 0 : -1), t, ba === 'root' ? d * 6 : d * 1.6, { type: 'sawtooth', v: .26, cut: ba === 'root' ? 420 : 760, q: 2 });
    if (i === 0) for (const k of [0, 2, 4]) for (const dt of [-6, 6]) this.note(this.hz(deg + k, 0), t, d * 15, { type: 'sawtooth', v: .034 * pad, cut: 900, a: .25, det: dt, wet: 1 });
    const every = ar === 'fast' ? 1 : ar === 'mid' ? 2 : 4; if (i % every === 0 && (sec !== 2 || ar !== 'fast')) this.note(this.hz(deg + [0, 2, 4, 7][this.arp[(i / every) % 8]], 1), t, d * 1.8, { type: ar === 'slow' ? 'triangle' : 'square', v: ar === 'slow' ? .1 : .042, cut: 1800, wet: 1 });
    if (full && sec !== 3) { const n = this.lead[bar % 4][i]; if (n != null) { const f = this.hz(n, ld === 'bell' ? 2 : 1); if (ld === 'bell') { this.note(f, t, d * 3.5, { type: 'sine', v: .13, cut: 6000, wet: 1 }); this.note(f * 2.76, t, d * 1.2, { type: 'sine', v: .03, cut: 9000 }); } else { this.note(f, t, d * 2.2, { type: ld === 'saw' ? 'sawtooth' : ld === 'square' ? 'square' : 'triangle', v: ld === 'tri' ? .17 : .062, cut: 2600, wet: 1 }); this.note(f, t, d * 2.2, { type: 'triangle', v: .07, det: 7 }); } } }
  }
  stop(f) { clearInterval(this.id); this.out.gain.setTargetAtTime(0, this.c.currentTime, Math.max(.02, f / 3)); this.wet.gain.setTargetAtTime(0, this.c.currentTime, .1); setTimeout(() => { try { this.out.disconnect(); this.wet.disconnect(); } catch { } }, f * 1000 + 600); }
}
export class EngineSound { // two loops cross-faded by revs
  constructor(snd, low, high, vol = .4) { this.vol = vol; this.a = snd.loop(low, 0, .8); this.b = snd.loop(high, 0, .8); this.rev = 0; }
  set(rev, load, mute) { this.rev = rev; const v = mute ? 0 : this.vol * (.55 + load * .45), k = clamp((rev - .15) / .45, 0, 1); this.a.set(v * (1 - k) * .9, lerp(.8, 1.35, rev)); this.b.set(v * k, lerp(.62, 1.5, rev)); }
  stop() { this.a.stop(.2); this.b.stop(.2); }
}
