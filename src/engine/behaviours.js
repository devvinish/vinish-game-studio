// The list of everything an object can be told to do.
import { CARS, engineAssets } from './car.js';
import { ACTORS } from './actors.js';
import { THINGS } from './things.js';
import { TWO } from './two.js';
import { EXTRA } from './extra.js';
export const BEHAVIOURS = { ...CARS, ...ACTORS, ...THINGS, ...TWO, ...EXTRA };
// library files a behaviour needs even when its settings are left alone
export function behaviourAssets(b, out) {
  const B = BEHAVIOURS[b.type]; if (!B) return; for (const k of B.uses || []) out.add(k); for (const k in B.params) { const P = B.params[k], v = b[k] !== undefined ? b[k] : P.d; if (/^(sound|fx|model|pic)$/.test(P.t) && typeof v === 'string' && /^[msvipa]:/.test(v)) out.add(v); if (k === 'engine') for (const a of engineAssets(v)) out.add(a); }
}
