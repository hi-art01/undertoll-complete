// Small vector, quaternion and easing helpers. Vectors are [x,y,z], rotations are [x,y,z,w].
export const TAU = Math.PI * 2, ID = [0, 0, 0, 1]
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t) }, span = (t, a, b) => clamp((t - a) / (b - a)), ss = (a, b, x) => ease((x - a) / (b - a))
export const easeIn = t => clamp(t) ** 3, easeOut = t => 1 - (1 - clamp(t)) ** 3, lin = t => clamp(t), snap = t => 1 - (1 - clamp(t)) ** 5
export const v = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], had: (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]), dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
}
export const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
export const inv = q => [-q[0], -q[1], -q[2], q[3]]
export const spin = (q, p) => { const x = q[0], y = q[1], z = q[2], w = q[3], a = 2 * (y * p[2] - z * p[1]), b = 2 * (z * p[0] - x * p[2]), c = 2 * (x * p[1] - y * p[0]); return [p[0] + w * a + y * c - z * b, p[1] + w * b + z * a - x * c, p[2] + w * c + x * b - y * a] }
export const slerp = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1 }
  let p = 1 - t, q = t; if (d < 0.9995) { const o = Math.acos(d), i = Math.sin(o); p = Math.sin((1 - t) * o) / i; q = Math.sin(t * o) / i } q *= s
  const x = a[0] * p + b[0] * q, y = a[1] * p + b[1] * q, z = a[2] * p + b[2] * q, w = a[3] * p + b[3] * q, l = Math.hypot(x, y, z, w) || 1; return [x / l, y / l, z / l, w / l]
}
const ax = (i, d) => { const a = d * Math.PI / 360, q = [0, 0, 0, Math.cos(a)]; q[i] = Math.sin(a); return q }
export const rx = d => ax(0, d), ry = d => ax(1, d), rz = d => ax(2, d)
export const about = (n, d) => { const a = d * Math.PI / 360, s = Math.sin(a); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a)] }
/** degrees about x, then y, then z, in the parent's frame */
export const euler = (x = 0, y = 0, z = 0) => mul(rz(z), mul(ry(y), rx(x)))
/** shortest turn taking direction a onto direction b */
export const turn = (a, b) => { const c = v.cross(a, b), w = 1 + v.dot(a, b); if (w < 1e-6) return Math.abs(a[0]) < 0.9 ? about(v.norm(v.cross(a, [1, 0, 0])), 180) : about(v.norm(v.cross(a, [0, 1, 0])), 180); const l = Math.hypot(c[0], c[1], c[2], w); return [c[0] / l, c[1] / l, c[2] / l, w / l] }
/** rotation whose columns are the given unit axes */
export const fromAxes = (x, y, z) => {
  const t = x[0] + y[1] + z[2]
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4] }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (x[1] + y[0]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s] }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(x[1] + y[0]) / s, s / 4, (y[2] + z[1]) / s, (z[0] - x[2]) / s] }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (y[2] + z[1]) / s, s / 4, (x[1] - y[0]) / s]
}
/** frame with +Y along dir and +Z as close as possible to edge */
export const aim = (dir, edge = [0, 0, 1]) => { const y = v.norm(dir); let z = v.sub(edge, v.mul(y, v.dot(edge, y))); if (v.len(z) < 1e-4) z = Math.abs(y[1]) < 0.9 ? v.cross(v.cross(y, [0, 1, 0]), y) : [0, 0, 1]; z = v.norm(z); return fromAxes(v.cross(y, z), y, z) }
/** keyframes [[time, value, ease?], ...]; values may be numbers or arrays */
export const keys = (t, k) => {
  if (t <= k[0][0]) return k[0][1]
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [t0, a] = k[i - 1], [t1, b, e = ease] = k[i], u = e((t - t0) / (t1 - t0)); return Array.isArray(a) ? a.map((x, j) => lerp(x, b[j], u)) : lerp(a, b, u) }
  return k[k.length - 1][1]
}
export const qkeys = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return slerp(k[i - 1][1], k[i][1], (k[i][2] || ease)((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1] }
export const wave = (t, L, k = 1, o = 0) => Math.sin(TAU * (t / L * k + o))
export const angle = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d }
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt)
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }