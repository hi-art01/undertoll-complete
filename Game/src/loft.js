// Lofted shapes: a cross-section carried along a curve, changing as it goes. Wrecked boats, driftwood, roots, rock spires and urns are made here when first needed.
import * as T from 'three'
import { v, lerp, TAU } from './vec.js'

const bump = (a, b, c) => Math.sin(a * 3.1 + c) * .5 + Math.sin(a * 5 + b * 7.3 + c * 2.1) * .3 + Math.sin(a * 9 - b * 13.7 + c) * .2
/** a smooth curve through points, t from 0 to 1 */
const along = (P, t) => { const n = P.length - 1, f = Math.min(t * n, n - 1e-6), i = Math.floor(f), u = f - i, g = k => P[Math.min(n, Math.max(0, k))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)) }

/** path: points the shape follows. shape(t, a): the outline at t along the path, a once around (0..1), as [side, up]. n: steps along, m: steps around */
export function loft(path, shape, n = 16, m = 10, up = [0, 1, 0]) {
  const P = [], I = [], C = [], F = []; for (let i = 0; i <= n; i++) C.push(along(path, i / n))
  // the frame is carried along the curve, so the skin never twists by itself
  let side = null; for (let i = 0; i <= n; i++) { const d = v.norm(v.sub(C[Math.min(n, i + 1)], C[Math.max(0, i - 1)])); if (!side) { side = v.cross(up, d); if (v.len(side) < .05) side = v.cross([1, 0, 0], d) } side = v.norm(v.sub(side, v.mul(d, v.dot(side, d)))); F.push([side, v.cross(d, side)]) }
  for (let i = 0; i <= n; i++) for (let k = 0; k < m; k++) { const [x, y] = shape(i / n, k / m), [s, u] = F[i]; P.push(...v.add(C[i], v.add(v.mul(s, x), v.mul(u, y)))) }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + (k + 1) % m, c = a + m, d = b + m; I.push(a, b, c, b, d, c) }
  for (const [i, turn] of [[0, 1], [n, 0]]) { const mid = [0, 0, 0], at = P.length / 3; for (let k = 0; k < m; k++) for (let c = 0; c < 3; c++) mid[c] += P[(i * m + k) * 3 + c] / m; P.push(...mid); for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + (k + 1) % m; turn ? I.push(at, b, a) : I.push(at, a, b) } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g
}
/** several pieces as one, so they cost one draw */
function join(L) {
  const P = [], N = [], I = []; for (const g of L) { const at = P.length / 3; for (const x of g.attributes.position.array) P.push(x); for (const x of g.attributes.normal.array) N.push(x); for (const i of g.index.array) I.push(i + at); g.dispose() }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); g.computeBoundingBox(); g.computeBoundingSphere(); return g
}
const ring = (a, r) => [Math.cos(a * TAU) * r, Math.sin(a * TAU) * r]
/** a branch: round, knotted, thinner toward its end */
const limb = (path, r0, r1, s = 0, n = 12, m = 8, rough = .22) => loft(path, (t, a) => ring(a, lerp(r0, r1, t ** .8) * (1 + rough * bump(a * TAU, t, s)) * (t > .97 ? .6 : 1)), n, m)

const MAKE = {
  hull() {
    // the outside goes down one flank and up the other, then comes back along the inside
    const beam = t => .05 + .78 * Math.max(0, 1 - Math.abs(2 * t - 1.06) ** 2.7), rise = t => .30 * Math.abs(2 * t - 1) ** 2.2, deep = t => .62 - .16 * Math.abs(2 * t - 1) ** 3, torn = t => .10 * Math.max(0, Math.sin(t * 19) * Math.sin(t * 7 + 1))
    const skin = loft([[0, .62, -2.2], [0, .62, 0], [0, .62, 2.2]], (t, a) => { const out = a < .5, k = out ? a * 2 : 2 - a * 2, th = Math.PI * k, w = out ? 0 : .055, b = Math.max(.012, beam(t) - w), top = rise(t) - (k < .1 || k > .9 ? torn(t + (k > .5 ? .3 : 0)) : 0); return [-Math.cos(th) * b, top - Math.sin(th) ** .72 * (deep(t) + rise(t) * .6 - w)] }, 26, 26)
    const parts = [skin]; for (const t of [.2, .34, .48, .62, .76]) { const b = beam(t) - .05, d = deep(t) - .06, z = -2.2 + 4.4 * t, y = .62 + rise(t); parts.push(loft([[-b, y + .05, z], [-b * .72, y - d * .78, z], [0, y - d, z], [b * .72, y - d * .78, z], [b, y + (t === .48 ? -.2 : .07), z]], (u, a) => ring(a + .125, .048), 12, 4, [0, 0, 1])) }
    for (const t of [.3, .66]) { const b = beam(t) - .03, z = -2.2 + 4.4 * t; parts.push(loft([[-b, .53, z], [b, t > .5 ? .34 : .53, z + .05]], (u, a) => { const [x, y] = ring(a + .125, 1); return [x * .035, y * .19] }, 2, 4, [0, 0, 1])) } return join(parts)
  },
  drift() { return join([limb([[-1.5, .10, .2], [-.7, .20, -.1], [.2, .15, .08], [1.0, .30, -.1], [1.7, .52, .1]], .19, .05, 1, 18, 10), limb([[-.5, .2, 0], [-.3, .5, .25], [-.25, .72, .62]], .09, .02, 4, 8, 7), limb([[.45, .2, 0], [.75, .34, -.4], [.85, .3, -.8]], .08, .02, 7, 8, 7)]) },
  root() { const L = []; for (let i = 0; i < 7; i++) { const a = i * .8976 + Math.sin(i * 5) * .3, l = 1.0 + .7 * Math.abs(Math.sin(i * 2.7)), h = .16 + .22 * Math.abs(Math.cos(i * 1.9)), s = Math.sin(a), c = Math.cos(a), w = .3 * Math.sin(i * 3.3); L.push(limb([[s * .16, .62, c * .16], [s * .40, h + .10, c * .40], [s * l * .7 + c * w, h * .6, c * l * .7 - s * w], [s * l, .04, c * l], [s * l * 1.3, -.30, c * l * 1.3]], .21, .05, i * 2, 12, 7, .3)) } L.push(loft([[0, -.2, 0], [.02, .35, .02], [.05, .8, .03], [0, 1.15, .08]], (t, a) => { const q = ring(a, lerp(.50, .30, t ** .5) * (1 + .25 * bump(a * TAU, t, 3))); return q }, 8, 14)); return join(L) },
  spire() { const up = (x, z, h, r, s) => loft([[x, -.6, z], [x * 1.1, h * .35, z * 1.1], [x * 1.1 + .12 * h * .4, h * .72, z * 1.1], [x * 1.1 + .05 * h, h, z * 1.1 - .1 * h]], (t, a) => { const q = a + t * .22; return ring(a, r * (1 - t) ** .75 * (1 + .20 * Math.sin(q * TAU * 3 + s) + .13 * Math.sin(q * TAU * 5 + t * 9 + s * 2)) * (1 + .12 * Math.sin(t * 21 + s)) + .015) }, 18, 15); return join([up(0, 0, 3.1, .72, 0), up(.72, .3, 1.7, .44, 2), up(-.42, .62, 1.1, .36, 5)]) },
  urn() {
    const R = [[0, .15], [.04, .17], [.10, .13], [.30, .31], [.52, .38], [.70, .31], [.84, .14], [.94, .12], [.97, .18], [1, .17]], r = t => { for (let i = 1; i < R.length; i++) if (t <= R[i][0]) { const k = (t - R[i - 1][0]) / (R[i][0] - R[i - 1][0]); return lerp(R[i - 1][1], R[i][1], k * k * (3 - 2 * k)) } return .17 }
    const parts = [loft([[0, 0, 0], [0, .5, 0], [0, 1.0, 0]], (t, a) => ring(a, r(t) * (1 + .025 * Math.cos(a * TAU * 12) * Math.sin(Math.PI * t))), 30, 24)]; for (const s of [-1, 1]) parts.push(loft([[s * .11, .92, 0], [s * .30, .95, 0], [s * .38, .80, 0], [s * .31, .68, 0]], (t, a) => ring(a, .032), 10, 6, [0, 0, 1])); return join(parts)
  },
}
/** every lofted piece and what it is made of */
export const LOFTED = { hull: 'wood', drift: 'wood', root: 'wood', spire: 'rock', urn: 'stone' }
const made = new Map()
export const lofted = n => { if (!made.has(n)) made.set(n, MAKE[n]()); return made.get(n) }

/** the sea's own mesh: rings packed close around the eye and wide far off, so its swell can really rise and fall */
export function seaGrid(R = 640, seg = 72) {
  const P = [0, 0, 0], I = [], rs = []; for (let r = .6; r < R; r *= 1.095) rs.push(r); rs.push(R); rs.forEach((r, j) => { for (let i = 0; i < seg; i++) { const a = (i + (j % 2) * .5) / seg * TAU; P.push(Math.sin(a) * r, 0, Math.cos(a) * r) } })
  const at = (j, i) => 1 + j * seg + (i + seg) % seg; for (let i = 0; i < seg; i++) I.push(0, at(0, i), at(0, i + 1)); for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < seg; i++) { const o = j % 2; I.push(at(j, i), at(j + 1, i + o), at(j, i + 1), at(j, i + 1), at(j + 1, i + o), at(j + 1, i + 1 + o)); } const n = new Float32Array(P.length); for (let i = 1; i < n.length; i += 3) n[i] = 1
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setIndex(I); return g
}
