// Path finding for enemies: a grid over the level that always knows the way to the player, round every wall.
import { G } from './physics.js';
export class Nav {
  constructor(g, size, cell = 1.25, cx = 0, cz = 0) {
    this.cx = cx; this.cz = cz;
    this.g = g; this.cell = cell; const n = this.n = Math.min(cx || cz || g.flat ? 260 : 180, Math.ceil(size / cell)); this.cell = size / n; this.size = size; this.block = new Uint8Array(n * n); this.cost = new Float32Array(n * n); this.t = 0; const c = this.cell;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * c - size / 2 + cx, z = (j + .5) * c - size / 2 + cz, y = g.groundAt(x, z), e = i < 1 || j < 1 || i >= n - 1 || j >= n - 1; const wet = g.waterY != null && y < g.waterY - .6; this.block[j * n + i] = e || wet || g.phys.boxHits(x, y + 1.1, z, c * .62, .55, c * .62, G.SOLID) ? 1 : 0; }
    if (g.flat) { this.tight = new Uint8Array(n * n); this.inq = new Uint8Array(n * n); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { let b = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) b |= this.block[(j + y) * n + i + x]; this.tight[j * n + i] = b; } }
    this.q = new Int32Array(n * n); this.goal = -1; this.cost.fill(1e9);
  }
  at(x, z) { x -= this.cx; z -= this.cz; const n = this.n, i = Math.floor((x + this.size / 2) / this.cell), j = Math.floor((z + this.size / 2) / this.cell); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; }
  free(x, z) { const k = this.at(x, z); return k >= 0 && !this.block[k] && (this.goal < 0 || this.cost[k] < 1e8); } // open ground that a walker can reach the player from
  aim(x, z) { // spread outwards from the target; called a few times a second
    let k = this.at(x, z); if (k < 0) return; const n = this.n, C = this.cost, B = this.block, Q = this.q; if (B[k]) { let b = -1, bd = 1e9; for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const m = k + dj * n + di; if (m > 0 && m < n * n && !B[m] && di * di + dj * dj < bd) { bd = di * di + dj * dj; b = m; } } if (b < 0) return; k = b; } if (k === this.goal) return; this.goal = k;
    if (this.tight) return this.flood(k); C.fill(1e9); C[k] = 0; let h = 0, t = 0; Q[t++] = k; while (h < t) { const c = Q[h++], v = C[c] + 1; for (const d of [1, -1, n, -n]) { const m = c + d; if (!B[m] && C[m] > v) { C[m] = v; Q[t++] = m; } } }
  }
  flood(k) { // the same, but squares beside a wall cost more, so walkers keep away from corners
    const n = this.n, C = this.cost, B = this.block, Q = this.q, I = this.inq, T = this.tight, N = n * n; C.fill(1e9); C[k] = 0; let h = 0, len = 1; Q[0] = k; while (len) { const c = Q[h]; h = (h + 1) % N; len--; I[c] = 0; for (const d of [1, -1, n, -n]) { const m = c + d, v = C[c] + 1 + T[m] * 3; if (!B[m] && C[m] > v) { C[m] = v; if (!I[m]) { I[m] = 1; Q[(h + len++) % N] = m; } } } }
  }
  dir(x, z, out) { // which way to walk from here; false when already there or no way is known
    const k = this.at(x, z), n = this.n, C = this.cost; if (k < 0) return false; let best = C[k], bx = 0, bz = 0; if (best < 1.5) return false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const m = k + j * n + i; if (this.block[m]) continue; if (i && j && (this.block[k + i] || this.block[k + j * n])) continue; const v = C[m] + (i && j ? .41 : 0) - (i && j ? 0 : .05); if (v < best) { best = v; bx = i; bz = j; } }
    if (!bx && !bz) return false; x -= this.cx; z -= this.cz; const c = this.cell, tx = (Math.floor((x + this.size / 2) / c) + bx + .5) * c - this.size / 2 - x, tz = (Math.floor((z + this.size / 2) / c) + bz + .5) * c - this.size / 2 - z, L = Math.hypot(tx, tz) || 1; out.x = tx / L; out.z = tz / L; return true;
  }
  clear(ax, az, bx, bz) { const L = Math.hypot(bx - ax, bz - az), s = Math.ceil(L / (this.cell * .5)); for (let i = 1; i < s; i++) { const k = this.at(ax + (bx - ax) * i / s, az + (bz - az) * i / s); if (k < 0 || this.block[k]) return false; } return true; }
}
