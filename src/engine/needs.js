// Which library files a project needs, so they can be loaded before play and packed into downloads.
import { behaviourAssets } from './behaviours.js';
import { ruleAssets } from './rules.js';
export const ASSET_RE = /^[msvpuiat]:[\w@.\/ -]+$/;
export const CORE_ASSETS = ['s:starter/click.wav', 's:starter/win.wav', 's:starter/lose.wav', 's:starter/beep.wav', 's:starter/hit.wav', 's:starter/hit.wav', 's:starter/coin.wav', 's:starter/power.wav'];
const walk = (o, out) => { if (typeof o === 'string') { if (o.length < 200 && ASSET_RE.test(o)) out.add(o); } else if (o && typeof o === 'object') for (const k in o) if (k !== 'code') walk(o[k], out); };
export function needs(project, scenes = project.scenes) {
  const out = new Set(CORE_ASSETS); walk([scenes, project.settings, project.hud, project.rules], out); let splash = false; for (const s of scenes) { for (const o of s.objects) for (const b of o.behaviours || []) { behaviourAssets(b, out); if (b.splash) splash = true; } for (const r of s.rules || []) ruleAssets(r, out); } for (const r of project.rules || []) ruleAssets(r, out); if (splash) { out.add('s:starter/boom.wav'); }
  for (const s of project.scripts || []) for (const m of s.code.match(/['"`][msvpuiat]:[\w@.\/-]+['"`]/g) || []) out.add(m.slice(1, -1)); return out;
}
