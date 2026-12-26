// What you can stand on and what stops you: a height grid for open ground, finer grids for built places, and simple shapes for props.
import { clamp, lerp, v } from './vec.js'
import { grab } from './pak.js'
export const NO = -900
/** a walkable-height grid placed in the world */
export class Patch {
  constructor(d, o) { Object.assign(this, d); const a = (o.yaw || 0); this.c = Math.cos(a); this.s = Math.sin(a); this.x = o.x || 0; this.y = o.y || 0; this.z = o.z || 0; this.r = Math.hypot(this.nx, this.nz) * this.cell; this.top = d.top }
  static async load(url) {
    const b = await grab(url), f = new Float32Array(b, 0, 6), nx = f[3], nz = f[4], h = new Int16Array(b, 24, nx * nz), wall = new Int16Array(b, 24 + nx * nz * 2, nx * nz), m = Math.round(.9 / f[2])
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (h[k] === -32768 && wall[k] < 60 && (i < m || j < m || i >= nx - m || j >= nz - m)) h[k] = -32767 } // the open rim belongs to the ground around it
    // a hole or two in open floor, with nothing standing there, is only noise and would be a post nobody can see
    for (let t = 0; t < 2; t++) { const fill = []; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (h[k] !== -32768) continue; let n = 0, s = 0, lo = 1e5, hi = -1e5; for (const d of [-1, 1, -nx, nx, -nx - 1, 1 - nx, nx - 1, nx + 1]) { const y = h[k + d]; if (y > -32767) { n++; s += y; lo = Math.min(lo, y); hi = Math.max(hi, y) } } if (n >= 6 && hi - lo < 90 && wall[k] < hi + 60) fill.push([k, Math.round(s / n)]) } for (const [k, y] of fill) h[k] = y }
    return { x0: f[0], z0: f[1], cell: f[2], nx, nz, h, wall }
  }
  local(x, z) { const dx = x - this.x, dz = z - this.z; return [(dx * this.c - dz * this.s - this.x0) / this.cell, (dx * this.s + dz * this.c - this.z0) / this.cell] }
  /** undefined outside the grid, NO where nothing can stand */
  at(x, z) { const [u, w] = this.local(x, z); if (u < 0 || w < 0 || u >= this.nx - 1 || w >= this.nz - 1) return undefined; const i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, H = this.h, n = this.nx, k = j * n + i, p = H[k], q = H[k + 1], r = H[k + n], s = H[k + n + 1]; if (p === -32767 || q === -32767 || r === -32767 || s === -32767) return undefined; if (p === -32768 || q === -32768 || r === -32768 || s === -32768) { const c = H[(b > .5 ? j + 1 : j) * n + (a > .5 ? i + 1 : i)]; return c === -32768 ? NO : c / 100 + this.y } return ((p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b) / 100 + this.y }
  wallAt(x, z) { const [u, w] = this.local(x, z); const i = Math.round(u), j = Math.round(w); if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return NO; const h = this.wall[j * this.nx + i]; return h === -32768 ? NO : h / 100 + this.y }
}
export class Solid {
  constructor() { this.patches = []; this.cells = new Map(); this.all = []; this.ter = null; this.water = NO; this.maxSlope = 1.05; this.gates = [] }
  /** open ground: heights on a square grid */
  terrain(x0, z0, cell, n, h, edge, lim) { this.ter = { x0, z0, cell, n, h, edge, lim } }
  /** past the banks of the paths, where nobody walks */
  out(x, z) { const t = this.ter; if (!t?.edge) return 0; const i = Math.round((x - t.x0) / t.cell), j = Math.round((z - t.z0) / t.cell); if (i < 1 || j < 1 || i >= t.n - 1 || j >= t.n - 1) return 99; return t.edge[j * t.n + i] - (t.lim ? t.lim(x, z) : 1.4) }
  land(x, z) { const t = this.ter; if (!t) return NO; const u = (x - t.x0) / t.cell, w = (z - t.z0) / t.cell; if (u < 0 || w < 0 || u >= t.n - 1 || w >= t.n - 1) return NO; const i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, k = j * t.n + i, H = t.h; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + t.n] - H[k]) * b : H[k + t.n + 1] + (H[k + t.n] - H[k + t.n + 1]) * (1 - a) + (H[k + 1] - H[k + t.n + 1]) * (1 - b) }
  floor(x, z) { for (const p of this.patches) { const h = p.at(x, z); if (h !== undefined && h !== NO) return h; if (h === NO) return NO } return this.land(x, z) }
  add(o) { o.on = true; this.all.push(o); const R = (o.r ?? Math.hypot(o.hx, o.hz)) + 1.5, S = 6; for (let i = Math.floor((o.x - R) / S); i <= Math.floor((o.x + R) / S); i++) for (let j = Math.floor((o.z - R) / S); j <= Math.floor((o.z + R) / S); j++) { const k = i + ',' + j; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(o) } return o }
  round(x, z, r, y0 = -9, y1 = 99, o = {}) { return this.add({ x, z, r, y0, y1, ...o }) }
  box(x, z, hx, hz, yaw = 0, y0 = -9, y1 = 99, o = {}) { return this.add({ x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), y0, y1, ...o }) }
  near(x, z) { return this.cells.get(Math.floor(x / 6) + ',' + Math.floor(z / 6)) || [] }
  /** push a standing circle out of whatever it touches */
  push(p, r) {
    let hit = null; for (let it = 0; it < 2; it++) for (const o of this.near(p[0], p[2])) {
      if (!o.on || p[1] > o.y1 - .35 || p[1] + 1.6 < o.y0) continue; const dx = p[0] - o.x, dz = p[2] - o.z
      if (o.r !== undefined) { const d = Math.hypot(dx, dz), m = o.r + r; if (d < m) { const k = d > 1e-4 ? (m - d) / d : 1; p[0] += dx * k; p[2] += dz * k; hit = o } }
      else { const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, qx = clamp(lx, -o.hx, o.hx), qz = clamp(lz, -o.hz, o.hz); let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez); if (d < r) { if (d < 1e-5) { const ax = o.hx - Math.abs(lx), az = o.hz - Math.abs(lz); if (ax < az) { ex = (Math.sign(lx) || 1) * (ax + r); ez = 0 } else { ez = (Math.sign(lz) || 1) * (az + r); ex = 0 } } else { ex *= (r - d) / d; ez *= (r - d) / d } p[0] += ex * o.c + ez * o.s; p[2] += -ex * o.s + ez * o.c; hit = o } }
    } return hit
  }
  ok(x, z, y) { const h = this.floor(x, z); return h !== NO && h - y < .62 && h > this.water - 1.05 }
  /** walk from p by (dx, dz): slides along walls, refuses deep water and any bank too steep to climb back up, but a lump underfoot is not a cliff */
  walk(p, dx, dz, r = .35, air = false) {
    const L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / (r * .8))); let hit = null; dx /= n; dz /= n
    for (let i = 0; i < n; i++) {
      const x0 = p[0], z0 = p[2], y = p[1], q = Math.max(.15, r * .6), f0 = this.floor(x0, z0), fits = (x, z) => { const h = this.floor(x, z); if (h === NO || h < this.water - 1.05) return false; const o = this.out(x, z); if (o > 0 && !this.inPatch(x, z) && (this.inPatch(x0, z0) || o >= this.out(x0, z0))) return false; if (h - y > (air ? .9 : .62) || y - h > 1.2) return false; if (Math.abs(h - f0) > .02 && !this.inPatch(x, z) && !this.inPatch(x0, z0)) { const k = (h - f0) / Math.max(.02, Math.hypot(x - x0, z - z0)); if (Math.abs(k) > this.maxSlope) { const l = .9 / Math.max(1e-6, Math.hypot(x - x0, z - z0)); if (!(Math.abs(this.floor(x0 + (x - x0) * l, z0 + (z - z0) * l) - f0) < .6) && !(k < 0 && Math.abs(this.floor(x - (x - x0) * l, z - (z - z0) * l) - h) < .6)) return false } } const hx = this.floor(x + q, z), hz = this.floor(x, z + q), hX = this.floor(x - q, z), hZ = this.floor(x, z - q), lim = y + .95; return !(hx === NO || hz === NO || hX === NO || hZ === NO || hx > lim || hz > lim || hX > lim || hZ > lim) }
      let nx = x0 + dx, nz = z0 + dz; if (!fits(nx, nz)) { const a = Math.atan2(dx, dz), l = Math.hypot(dx, dz); nx = x0; nz = z0; for (const t of [.3, -.3, .6, -.6, .9, -.9, 1.25, -1.25]) { const k = l * Math.cos(t), ex = x0 + Math.sin(a + t) * k, ez = z0 + Math.cos(a + t) * k; if (fits(ex, ez)) { nx = ex; nz = ez; break } } hit = hit || 'land' }
      p[0] = nx; p[2] = nz; const h = this.push(p, r); if (h) { hit = h; if (!fits(p[0], p[2])) { const f = this.floor(p[0], p[2]), o = this.out(p[0], p[2]); if (f === NO || f < this.water - 1.05 || Math.abs(f - f0) > .05 + this.maxSlope * Math.hypot(p[0] - x0, p[2] - z0) || o > 0 && !this.inPatch(p[0], p[2]) && o > this.out(x0, z0)) { p[0] = x0; p[2] = z0 } } }
      // wedged where nobody should stand: step to the nearest proper footing
      if (p[0] === x0 && p[2] === z0 && (!fits(x0, z0) || this.push([x0, y, z0], r))) out: for (let l = .08; l < .8; l += .08) for (let t = 0; t < 20; t++) { const ex = x0 + Math.sin(t * .31416) * l, ez = z0 + Math.cos(t * .31416) * l; if (fits(ex, ez) && !this.push([ex, y, ez], r) && [.2, .4, .6, .8].every(s => { const f = this.floor(x0 + (ex - x0) * s, z0 + (ez - z0) * s); return f !== NO && Math.abs(f - y) < .62 })) { p[0] = ex; p[2] = ez; break out } }
    } return hit
  }
  /** can someone standing at p get anywhere? false in a small pocket with every way out closed */
  open(p, r = .35, n = 60) { const K = q => Math.round(q[0] * 2) + ',' + Math.round(q[2] * 2), todo = [p.slice()], seen = new Set([K(p)]); while (todo.length && seen.size < n) { const a = todo.pop(); for (let k = 0; k < 10; k++) { const q = a.slice(); this.walk(q, Math.sin(k * .6283) * .6, Math.cos(k * .6283) * .6, r); q[1] = this.floor(q[0], q[2]); const id = K(q); if (!seen.has(id)) { seen.add(id); todo.push(q) } } } return seen.size >= n }
  /** how far along a -> b before something is in the way (0..1) */
  ray(a, b, pad = 0, see = false) {
    const d = v.sub(b, a), L = v.len(d); if (L < 1e-3) return 1; let best = 1; const seen = new Set(), n = Math.ceil(L / .35)
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = a[0] + d[0] * t, y = a[1] + d[1] * t, z = a[2] + d[2] * t; if (t >= best) break
      let blocked = false; for (const p of this.patches) { const h = p.at(x, z); if (h === undefined) continue; if (y < (h === NO ? -99 : h) + pad) blocked = true; const w = p.wallAt(x, z); if (w !== NO && y < w + pad) blocked = true } if (!blocked) { const l = this.land(x, z); if (l !== NO && y < l + pad && !this.inPatch(x, z)) blocked = true }
      if (blocked) { let lo = (i - 1) / n, hi = t; for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (this.sunk(a[0] + d[0] * m, a[1] + d[1] * m, a[2] + d[2] * m, pad)) hi = m; else lo = m } best = Math.min(best, lo); break }
      for (const o of this.near(x, z)) { if (seen.has(o) || !o.on || (see && o.low)) continue; seen.add(o); const h = o.r !== undefined ? circ(a, d, o, pad) : obb(a, d, o, pad); if (h < best) { const y2 = a[1] + d[1] * h; if (y2 > o.y0 - pad && y2 < o.y1 + pad) best = h } }
    } return Math.max(0, best)
  }
  /** is this point under the ground, or in a wall of it? */
  sunk(x, y, z, pad) { for (const p of this.patches) { const h = p.at(x, z); if (h === undefined) continue; if (y < (h === NO ? -99 : h) + pad) return true; const w = p.wallAt(x, z); if (w !== NO && y < w + pad) return true } const l = this.land(x, z); return l !== NO && y < l + pad && !this.inPatch(x, z) }
  inPatch(x, z) { for (const p of this.patches) if (p.at(x, z) !== undefined) return true; return false }
}
const circ = (a, d, o, pad) => { const x = a[0] - o.x, z = a[2] - o.z, r = o.r + pad, A = d[0] * d[0] + d[2] * d[2], B = x * d[0] + z * d[2], C = x * x + z * z - r * r; if (C < 0) return 1; if (A < 1e-9) return 1; const D = B * B - A * C; if (D < 0) return 1; const t = (-B - Math.sqrt(D)) / A; return t >= 0 && t <= 1 ? t : 1 }
const obb = (a, d, o, pad) => { const x = a[0] - o.x, z = a[2] - o.z, px = x * o.c - z * o.s, pz = x * o.s + z * o.c, dx = d[0] * o.c - d[2] * o.s, dz = d[0] * o.s + d[2] * o.c, hx = o.hx + pad, hz = o.hz + pad; if (Math.abs(px) < hx && Math.abs(pz) < hz) return 1; let t0 = 0, t1 = 1; for (const [p, q, h] of [[px, dx, hx], [pz, dz, hz]]) { if (Math.abs(q) < 1e-9) { if (Math.abs(p) > h) return 1; continue } let u = (-h - p) / q, w = (h - p) / q; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) return 1 } return t0 }
/** closest distance between two line pieces, with the point on the second */
export function segseg(a, b, c, d) {
  const u = v.sub(b, a), w = v.sub(d, c), r = v.sub(a, c), A = v.dot(u, u), E = v.dot(w, w), F = v.dot(w, r); let s, t; if (A < 1e-8 && E < 1e-8) return [v.len(r), c, a]; if (A < 1e-8) { s = 0; t = clamp(F / E) } else { const C = v.dot(u, r); if (E < 1e-8) { t = 0; s = clamp(-C / A) } else { const B = v.dot(u, w), D = A * E - B * B; s = D > 1e-8 ? clamp((B * F - C * E) / D) : 0; t = (B * s + F) / E; if (t < 0) { t = 0; s = clamp(-C / A) } else if (t > 1) { t = 1; s = clamp((B - C) / A) } } }
  const p = v.mad(a, u, s), q = v.mad(c, w, t); return [v.dist(p, q), q, p]
}
export { lerp }
